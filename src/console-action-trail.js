// A record of what the Console was asked to do, in order. This is an audit
// trail, not a replay plan: file digests identify historical inputs, but an
// earlier version of a file may no longer be in the exported project.
async function fileRecord(name, data) {
  const bytes =
    data instanceof Blob
      ? new Uint8Array(await data.arrayBuffer())
      : data instanceof Uint8Array
        ? data
        : null;
  if (!bytes)
    throw Error(`The earlier version of ${name} could not be recorded.`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return {
    name,
    bytes: bytes.byteLength,
    sha256: [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join(""),
  };
}

export async function actionTrail(journal, base, previous = []) {
  const startingFiles = [];
  for (const [name, file] of base)
    startingFiles.push(await fileRecord(name, file.blob));
  const events = [];
  for (const step of journal) {
    if (step.kind === "file")
      events.push({ kind: "script", name: step.name, text: step.text });
    else if (step.kind === "take" || step.kind === "binary")
      events.push({
        kind: "file",
        ...(await fileRecord(
          step.name,
          step.kind === "take" ? step.file : step.bytes,
        )),
      });
    else if (step.kind === "remove")
      events.push({ kind: "remove", name: step.name });
    else if (step.kind === "run")
      events.push({
        kind: "run",
        source: step.source,
        doFile: !!step.doFile,
        outcome: step.faulted
          ? "interpreter fault"
          : step.stopAfter !== undefined
            ? `stopped after ${step.stopAfter} commands`
            : step.rc === undefined
              ? "outcome not recorded"
              : `return code ${step.rc}`,
      });
  }
  return {
    format: "econometrics-kit-action-trail",
    formatVersion: 1,
    replayable: false,
    sessions: [...previous, { startingFiles, events }],
  };
}

export function describeActionTrail(trail, limit = 1_000_000) {
  const lines = [
    "Saved analysis trail",
    "Commands and file changes are listed in the order the Console received them.",
    "The current session starts after the last Clear; clearing discards its unsaved trail.",
    "This record does not rerun the session. Earlier file contents may be absent from the ZIP.",
    "",
  ];
  let length = lines.reduce((n, line) => n + line.length + 1, 0),
    truncated = false;
  const add = (line) => {
    if (length + line.length + 1 > limit) {
      lines.push(line.slice(0, Math.max(0, limit - length)));
      truncated = true;
      return false;
    }
    lines.push(line);
    length += line.length + 1;
    return true;
  };
  outer: for (const [sessionIndex, session] of trail.sessions.entries()) {
    if (!add(`Session ${sessionIndex + 1}`)) break;
    for (const file of session.startingFiles)
      if (
        !add(
          `Starting file: ${file.name} (${file.bytes} bytes; SHA-256 ${file.sha256})`,
        )
      )
        break outer;
    if (session.startingFiles.length && !add("")) break;
    for (const [index, event] of session.events.entries()) {
      const number = index + 1;
      let line = "";
      if (event.kind === "script")
        line = `${number}. Script available to the session: ${event.name}\n${event.text}`;
      else if (event.kind === "file")
        line = `${number}. File supplied: ${event.name} (${event.bytes} bytes; SHA-256 ${event.sha256})`;
      else if (event.kind === "remove")
        line = `${number}. File removed: ${event.name}`;
      else if (event.kind === "run")
        line = `${number}. ${event.doFile ? "Do-file run" : "Command run"} (${event.outcome}):\n${event.source}`;
      if (!add(line) || !add("")) break outer;
    }
  }
  return (
    lines.join("\n") +
    (truncated
      ? "\n\nDisplay limited to one million characters. The ZIP holds the complete trail."
      : "")
  );
}
