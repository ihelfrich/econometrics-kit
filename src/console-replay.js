// Portable input snapshots for a clean rerun. A replay is separate from the
// audit trail: it needs the bytes of every earlier file version, not merely a
// fingerprint of them. Identical final project files are referenced once.
const encoder = new TextEncoder();

export async function sha256(data) {
  const bytes = data instanceof Uint8Array ? data : encoder.encode(data);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

const bytesOf = async (value) =>
  value instanceof Uint8Array
    ? value
    : value instanceof Blob
      ? new Uint8Array(await value.arrayBuffer())
      : null;

/**
 * Build a replay of the current session. `added` is the set of files already
 * placed at the root of the project ZIP. Earlier versions live in one binary
 * payload, with offsets in the manifest. Returns a reason when a stopped or
 * faulted run cannot be replayed faithfully.
 */
export async function captureReplay(
  journal,
  base,
  added,
  classify,
  modelAudit,
  finalState = null,
) {
  if (!journal.some((step) => step.kind === "run"))
    return { reason: "No analysis commands have run since the last Clear." };
  if (
    journal.some(
      (step) =>
        step.kind === "run" && (step.faulted || step.stopAfter !== undefined),
    )
  )
    return {
      reason: "A stopped or faulted run cannot be replayed from this project.",
    };
  if (
    journal.some(
      (step) =>
        step.kind === "run" &&
        (step.rc === undefined ||
          step.records === undefined ||
          !/^[a-f0-9]{64}$/.test(step.outputHash ?? "")),
    )
  )
    return { reason: "A run has no complete saved outcome to verify." };
  const final = new Map();
  for (const file of added) {
    const bytes = await bytesOf(file.data);
    if (!bytes) throw Error(`Could not read ${file.name} for replay.`);
    final.set(file.name, { bytes, sha256: await sha256(bytes) });
  }
  const payloads = [];
  const payloadByHash = new Map();
  let length = 0;
  async function reference(name, value) {
    const bytes = await bytesOf(value);
    if (!bytes) throw Error(`Could not read the earlier version of ${name}.`);
    const hash = await sha256(bytes);
    if (final.get(name)?.sha256 === hash)
      return { source: "project", name, bytes: bytes.length, sha256: hash };
    if (!payloadByHash.has(hash)) {
      payloadByHash.set(hash, {
        offset: length,
        bytes: bytes.length,
        sha256: hash,
      });
      payloads.push(bytes);
      length += bytes.length;
    }
    return { source: "payload", ...payloadByHash.get(hash) };
  }
  const startingFiles = [];
  for (const [name, file] of base)
    startingFiles.push({
      name,
      kind: file.made ? "binary" : "take",
      ...(file.made ? {} : { as: classify(name) }),
      ref: await reference(name, file.blob),
    });
  const steps = [];
  for (const step of journal) {
    if (step.kind === "file")
      steps.push({ kind: "file", name: step.name, text: step.text });
    else if (step.kind === "take" || step.kind === "binary")
      steps.push({
        kind: step.kind,
        name: step.name,
        ...(step.kind === "take" ? { as: step.as } : {}),
        ref: await reference(
          step.name,
          step.kind === "take" ? step.file : step.bytes,
        ),
      });
    else if (step.kind === "remove")
      steps.push({ kind: "remove", name: step.name });
    else if (step.kind === "run")
      steps.push({
        kind: "run",
        source: step.source,
        doFile: !!step.doFile,
        expectedRc: step.rc ?? null,
        expectedRecords: step.records ?? null,
        expectedOutputHash: step.outputHash ?? null,
      });
  }
  const payload = new Uint8Array(length);
  let at = 0;
  for (const bytes of payloads) {
    payload.set(bytes, at);
    at += bytes.length;
  }
  return {
    manifest: {
      format: "econometrics-kit-replay",
      formatVersion: 1,
      startingFiles,
      steps,
      expectedModelAudit: modelAudit ?? null,
      expectedDataSha256: finalState?.dataSha256 ?? null,
      expectedMemorySha256: finalState?.memorySha256 ?? null,
    },
    payload,
  };
}

/** Resolve a file reference from an opened ZIP and verify its SHA-256. */
export async function replayFile(ref, files, payload) {
  const bytes =
    ref.source === "project"
      ? files.find((file) => file.name === ref.name)?.data
      : payload.subarray(ref.offset, ref.offset + ref.bytes);
  if (
    !(bytes instanceof Uint8Array) ||
    bytes.length !== ref.bytes ||
    (await sha256(bytes)) !== ref.sha256
  )
    throw Error(
      `The saved file ${ref.name ?? ref.sha256} differs from its replay fingerprint.`,
    );
  return bytes;
}

/** Rebuild the Stop/recovery journal from a verified portable manifest. */
export async function replayJournal(replay, files) {
  const { manifest, payload } = replay;
  const base = new Map();
  for (const step of manifest.startingFiles) {
    const bytes = await replayFile(step.ref, files, payload);
    base.set(step.name, {
      blob: new Blob([bytes]),
      made: step.kind === "binary",
    });
  }
  const steps = [];
  for (const step of manifest.steps) {
    if (step.kind === "take")
      steps.push({
        kind: "take",
        name: step.name,
        as: step.as,
        file: new Blob([await replayFile(step.ref, files, payload)]),
      });
    else if (step.kind === "binary")
      steps.push({
        kind: "binary",
        name: step.name,
        bytes: await replayFile(step.ref, files, payload),
      });
    else if (step.kind === "run")
      steps.push({
        kind: "run",
        source: step.source,
        doFile: step.doFile,
        rc: step.expectedRc,
        records: step.expectedRecords,
        outputHash: step.expectedOutputHash,
      });
    else if (step.kind === "file")
      steps.push({ kind: "file", name: step.name, text: step.text });
    else if (step.kind === "remove")
      steps.push({ kind: "remove", name: step.name });
  }
  return { base, steps };
}

/**
 * Recreate a project in an isolated session. Verify every archived input
 * before sending anything, then check each run and the final model audit.
 * The caller owns the session and can discard it on any mismatch.
 */
export async function runReplay(replay, files, send, progress = () => {}) {
  const { manifest, payload } = replay;
  const prepared = new Map();
  const fileSteps = [...manifest.startingFiles, ...manifest.steps].filter(
    (step) => step.ref,
  );
  for (const step of fileSteps) {
    prepared.set(step, await replayFile(step.ref, files, payload));
  }
  let reply = await send({ kind: "reset", dataset: "" });
  for (const step of manifest.startingFiles) {
    reply = await send(
      step.kind === "take"
        ? {
            kind: "take",
            name: step.name,
            as: step.as,
            file: new Blob([prepared.get(step)]),
          }
        : { kind: "binary", name: step.name, bytes: prepared.get(step) },
    );
  }
  reply = await send({ kind: "reset", dataset: "" });
  let run = 0;
  const total = manifest.steps.filter((step) => step.kind === "run").length;
  const outcomes = [];
  const displayRecords = [];
  let recordBytes = 0,
    truncated = false;
  for (const step of manifest.steps) {
    if (step.kind === "run") {
      run++;
      progress({ run, total });
      reply = await send({
        kind: "run",
        source: step.source,
        doFile: step.doFile,
        quiet: true,
      });
      const records = reply.output?.length ?? 0;
      if (
        step.expectedRc === null ||
        step.expectedRecords === null ||
        step.expectedOutputHash === null
      )
        throw Error(`Run ${run} has no saved outcome to verify.`);
      if (reply.rc !== step.expectedRc || records !== step.expectedRecords)
        throw Error(
          `Run ${run} ended differently: return code ${reply.rc} and ${records} result records; expected ${step.expectedRc} and ${step.expectedRecords}.`,
        );
      if (
        (await sha256(JSON.stringify(reply.output ?? []))) !==
        step.expectedOutputHash
      )
        throw Error(
          `Run ${run} produced different results from the saved analysis.`,
        );
      outcomes.push({ rc: reply.rc, records });
      for (const record of reply.output ?? []) {
        const size = JSON.stringify(record).length;
        displayRecords.push(record);
        recordBytes += size;
        while (recordBytes > 400_000 && displayRecords.length > 1) {
          recordBytes -= JSON.stringify(displayRecords.shift()).length;
          truncated = true;
        }
      }
    } else if (step.kind === "file")
      reply = await send({ kind: "file", name: step.name, text: step.text });
    else if (step.kind === "remove")
      reply = await send({ kind: "remove", name: step.name });
    else if (step.kind === "take")
      reply = await send({
        kind: "take",
        name: step.name,
        as: step.as,
        file: new Blob([prepared.get(step)]),
      });
    else if (step.kind === "binary")
      reply = await send({
        kind: "binary",
        name: step.name,
        bytes: prepared.get(step),
      });
  }
  if (
    manifest.expectedModelAudit !== null &&
    JSON.stringify(reply.memory?.modelAudit ?? null) !==
      JSON.stringify(manifest.expectedModelAudit)
  )
    throw Error("The recreated model audit differs from the saved result.");
  if (
    manifest.expectedMemorySha256 &&
    (await sha256(JSON.stringify(reply.memory))) !==
      manifest.expectedMemorySha256
  )
    throw Error("The recreated session summary differs from the saved result.");
  if (manifest.expectedDataSha256) {
    const data = await send({ kind: "export", canonical: true });
    if ((await sha256(data.bytes)) !== manifest.expectedDataSha256)
      throw Error("The recreated data differ from the saved dataset.");
  }
  return { memory: reply.memory, outcomes, records: displayRecords, truncated };
}
