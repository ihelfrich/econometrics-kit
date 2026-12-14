// Turns the do-files of a Console project into a folder that runs in Stata
// on the student's own computer: the do-files, the data they use, and a
// note on how to run them.
import { Dataset } from "./runtime/store.js";
import { LIBRARY } from "./console-datasets.js";
import { writeDta } from "./console-dta.js";
import { zip } from "./console-zip.js";
import { crc32 } from "./console-zip.js";
import {
  files as mapFiles,
  restore as restoreMap,
} from "./console-map-model.js";
import { validPortableMapFits } from "./console-map-evidence.js";
import packageInfo from "../package.json" with { type: "json" };

// These are the command prefixes accepted by the Console runtime. Keep the
// prefix on the portable line so a quiet or captured load keeps its meaning.
const PREFIX =
  "(?:(?:cap(?:t(?:u(?:re?)?)?)?|qui(?:e(?:t(?:ly?)?)?)?|n(?:o(?:i(?:s(?:i(?:ly?)?)?)?)?)?)\\s+)*";
const SYSUSE = new RegExp(
  `^(\\s*)(${PREFIX})sysuse\\s+("?)([A-Za-z_]\\w*)(?:\\.dta)?\\3\\s*(,.*)?$`,
);
export const PROJECT_ZIP_LIMIT = 60_000_000;
const PROJECT_ENTRY_LIMIT = 100;
const encoder = new TextEncoder();

/**
 * A do-file as it should read on the student's computer: sysuse of one of
 * this site's datasets becomes use of the copy in the data folder. The names
 * of the datasets used are added to `used`.
 */
export function localise(text, used = new Set()) {
  return text
    .split("\n")
    .map((line) => {
      const m = SYSUSE.exec(line);
      if (!m || !LIBRARY[m[4]]) return line;
      used.add(m[4]);
      return `${m[1]}${m[2]}use "data/${m[4]}.dta"${m[5] ?? ""}`;
    })
    .join("\n");
}
/** One of the site's datasets as a .dta file, with its labels and types. */
export function datasetFile(id, now) {
  const data = Dataset.fromRows(LIBRARY[id].data).snapshot();
  data.label = LIBRARY[id].title.slice(0, 80);
  return writeDta(data, now);
}
const enteredNote = [
  "* Command-line entries from the exported Console session.",
  "* Review before running: these can include failed commands, and they do not",
  "* record when editor do-files ran between entries.",
  "",
].join("\r\n");
function readme(
  files,
  used,
  added,
  hasResults,
  hasEntered,
  hasTrail,
  hasReplay,
  hasModelAudit,
  hasMap,
  hasMapEvidence,
) {
  const main = files.some((file) => file.name === "main.do")
    ? "main.do"
    : files[0].name;
  return [
    "An Econometrics Kit analysis project",
    "===========================================",
    "",
    `Made with Econometrics Kit ${packageInfo.version}. Open this ZIP in the Console to restore its original do-files and all added files. Run the do-file again to recreate results; stored fits and live memory are not in this archive.`,
    "",
    "To run it in a full desktop installation:",
    "",
    "  1. Unzip this folder.",
    "  2. Change to the folder. For example:",
    '       cd "C:/Users/you/Downloads/analysis-project"',
    `  3. Type:  do ${main}`,
    "",
    "What is here",
    "------------",
    ...files.map((file) => `  ${file.name}`),
    ...[...used].map(
      (id) =>
        `  data/${id}.dta    ${LIBRARY[id].title} (invented for teaching)`,
    ),
    ...added.map(
      (file) =>
        `  ${file.name}    ${file.made ? "a graph the do-file exported" : file.written ? "a file the do-file wrote (save, export or log)" : "a file you added"}`,
    ),
    ...(hasEntered
      ? [
          "  session/entered-commands.do    command-line entries in the order entered",
        ]
      : []),
    ...(hasTrail
      ? [
          "  session/action-trail.json     ordered runs, script snapshots, and file fingerprints",
        ]
      : []),
    ...(hasReplay
      ? [
          "  session/replay.json           exact inputs and expected outcomes for a clean rerun",
        ]
      : []),
    ...(hasModelAudit
      ? [
          "  session/model-audit.json      fit-time model records and comparisons",
        ]
      : []),
    ...(hasMap
      ? ["  session/map.json              linked Map steps and their layout"]
      : []),
    ...(hasMapEvidence
      ? [
          "  session/map-evidence.json     read-only fit summaries tied to Map steps",
        ]
      : []),
    ...(hasResults
      ? ["  session/results.log    results from the exported session"]
      : []),
    "",
    used.size
      ? 'In the Console these datasets are loaded with sysuse. They are included in\nthe data folder, so each sysuse line was rewritten as\nuse "data/name.dta".'
      : "",
    hasEntered
      ? "The entered-commands file preserves commands typed or loaded in the Console.\nIt can include commands that failed. It does not reconstruct when editor\ndo-files ran between entries, so review the order before rerunning it."
      : "",
    hasTrail
      ? "The action trail records the order of runs, script snapshots, file changes,\nand return codes when available. The current session starts after the last\nClear; clearing discards its unsaved trail. It is an audit record and not a replay plan.\nEarlier file contents may no longer be in this ZIP; their SHA-256 fingerprints\nidentify them but cannot reconstruct them."
      : "",
    hasReplay
      ? "The replay manifest preserves the inputs of the current session. In the Console,\nchoose Verify clean rerun to check the results, model audit, and final data in\na separate interpreter. Verification leaves the open session unchanged. If\nthe checks pass, choose Use verified session to work with the recreated data\nand models; Return to previous session is available in that browser tab.\nEarlier file versions absent from the main project folder are in\nsession/replay-data.bin."
      : "",
    hasModelAudit
      ? "The model audit is a read-only snapshot of saved fit-time records. Opening\nthe ZIP does not restore live estimates. Verify and use a clean rerun to\nrecreate them."
      : "",
    hasMap
      ? "The ZIP keeps the linked Map steps and layout. After importing it in\nConsole, choose Open saved Map to work with them. Run the Map to recreate\nfit-time diagnostic details. The previous browser Map remains in More."
      : "",
    hasMapEvidence
      ? "The Map shows saved fit summaries from this export until you edit or run\nit. These are read-only records, not live estimates. Only the first 64\ncoefficient rows and 20 warnings per fit are included; the Results log may\nhold more. Rerun to recover exact row comparisons and observation diagnostics."
      : "",
    "",
    "The Console implements a documented subset of commands. It is designed",
    "for practice and does not replace a full installation. Numerical results",
    "may differ, and random-number commands can draw different samples.",
    "",
  ]
    .filter((line, k, all) => line !== "" || all[k - 1] !== "")
    .join("\r\n");
}
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/**
 * Whether commands name a file: by its whole name, or without its suffix,
 * as `use left` names left.dta and `import delimited using sales` names
 * sales.csv. Names are matched without regard to case, as on Windows and
 * macOS.
 */
export function mentions(text, name) {
  const stem = name.replace(/\.[^.]+$/, ""),
    edge = "(^|[^\\w.])",
    whole = new RegExp(`${edge}${escape(name)}(?![\\w])`, "i"),
    bare = new RegExp(`${edge}${escape(stem)}(?![\\w.])`, "i");
  return (
    whole.test(text) ||
    (!!stem && bare.test(text)) ||
    patterns(text).some(
      ({ pattern, suffix }) =>
        pattern.test(name) || (!suffix && pattern.test(stem)),
    )
  );
}
// A macro in a name: `y', `"..."', $name or ${name}.
const MACRO = /`[^`']*'|\$\{\w+\}|\$\w+/g;
/**
 * Names built from macros, as `use wave`w'` or `import delimited using
 * sales`y'.csv` in a loop, as patterns in which each macro stands for any
 * text. A name must keep some letters or digits of its own, so that a
 * display of `v' alone does not match every file.
 */
function patterns(text) {
  const found = [];
  for (const raw of text.match(/[^\s,"]*(?:`[^`'\s]*'|\$\{?\w+\}?)[^\s,"]*/g) ??
    []) {
    // The file's own name, after any folder.
    const token = raw.replace(/^.*[\\/]/, "");
    if (!/[A-Za-z0-9]/.test(token.replace(MACRO, ""))) continue;
    const source = token.split(MACRO).map(escape).join(".*");
    found.push({
      pattern: new RegExp(`^${source}$`, "i"),
      suffix: /\.[A-Za-z0-9]+$/.test(token),
    });
  }
  return found;
}
/**
 * The project as the bytes of a .zip file. files: [{ name, text }]; added:
 * the student's own files as [{ name, data, made }] with text or bytes;
 * typed: entered command-line text, kept in original form in the manifest
 * and as a portable do-file in session/. Every added file is carried.
 */
export function projectZip(
  files,
  added = [],
  now = new Date(),
  typed = "",
  results = "",
  trail = null,
  replay = null,
  modelAudit = null,
  mapDefinition = null,
  mapEvidence = null,
) {
  if (typeof typed !== "string" || typed.includes("\0"))
    throw Error("Entered command history is not valid text.");
  const used = new Set(),
    entries = files.map((file) => ({
      name: file.name,
      data: localise(file.text, used).replace(/\r?\n/g, "\r\n"),
    })),
    hasEntered = !!typed.trim(),
    portableEntered = hasEntered
      ? enteredNote + localise(typed, used).replace(/\r?\n/g, "\r\n") + "\r\n"
      : "";
  for (const id of used)
    entries.push({ name: `data/${id}.dta`, data: datasetFile(id, now) });
  for (const file of added) entries.push({ name: file.name, data: file.data });
  if (results.trim())
    entries.push({ name: "session/results.log", data: results });
  if (hasEntered)
    entries.push({
      name: "session/entered-commands.do",
      data: portableEntered,
    });
  if (trail?.sessions?.length)
    entries.push({
      name: "session/action-trail.json",
      data: JSON.stringify(trail, null, 2),
    });
  if (replay?.manifest) {
    entries.push({
      name: "session/replay.json",
      data: JSON.stringify(replay.manifest),
    });
    if (replay.payload?.length)
      entries.push({ name: "session/replay-data.bin", data: replay.payload });
  }
  const savedModelAudit = modelAudit?.models?.length
    ? {
        format: "econometrics-kit-model-audit",
        formatVersion: 1,
        engineVersion: packageInfo.version,
        capturedAt: now.toISOString(),
        audit: {
          olderModels: modelAudit.olderModels ?? 0,
          models: modelAudit.models.map(
            ({ sampleMarkerChanged, ...fit }) => fit,
          ),
          comparisons: modelAudit.comparisons ?? [],
        },
      }
    : null;
  if (savedModelAudit)
    entries.push({
      name: "session/model-audit.json",
      data: JSON.stringify(savedModelAudit, null, 2),
    });
  const savedMap = mapDefinition === null ? null : restoreMap(mapDefinition);
  if (mapDefinition !== null && !savedMap)
    throw Error(
      "The Map cannot be saved because its linked steps are invalid.",
    );
  if (savedMap) {
    const generated = mapFiles(savedMap).map((file) => ({
      name: file.name,
      text: file.lines.map((line) => line.text).join("\n") + "\n",
    }));
    if (JSON.stringify(generated) !== JSON.stringify(files))
      throw Error(
        "The Map and its do-files disagree. Download the current Map again.",
      );
    entries.push({
      name: "session/map.json",
      data: JSON.stringify({
        format: "econometrics-kit-map",
        formatVersion: 1,
        map: savedMap,
      }),
    });
  }
  if (mapEvidence !== null) {
    if (!savedMap || !validPortableMapFits(mapEvidence, savedMap))
      throw Error("The saved Map fit summaries do not match its linked steps.");
    if (mapEvidence.length)
      entries.push({
        name: "session/map-evidence.json",
        data: JSON.stringify({
          format: "econometrics-kit-map-evidence",
          formatVersion: 1,
          engineVersion: packageInfo.version,
          capturedAt: now.toISOString(),
          fits: mapEvidence,
        }),
      });
  }
  entries.push({
    name: "session/project.json",
    data: JSON.stringify(
      {
        format: "econometrics-kit-project",
        formatVersion: 1,
        engineVersion: packageInfo.version,
        scripts: files,
        ...(hasEntered ? { enteredCommands: typed } : {}),
        files: added.map(({ name, made, written }) => ({
          name,
          made: !!made,
          written: !!written,
        })),
      },
      null,
      2,
    ),
  });
  entries.push({
    name: added.some((file) => /^README\.txt$/i.test(file.name))
      ? "session/README.txt"
      : "README.txt",
    data: readme(
      files,
      used,
      added,
      !!results.trim(),
      hasEntered,
      !!trail?.sessions?.length,
      !!replay?.manifest,
      !!savedModelAudit,
      !!savedMap,
      !!mapEvidence?.length,
    ),
  });
  const archiveEntries = entries.map((entry) => ({
    ...entry,
    name: `analysis-project/${entry.name}`,
  }));
  if (archiveEntries.length > PROJECT_ENTRY_LIMIT)
    throw Error(
      `This project has more than ${PROJECT_ENTRY_LIMIT} ZIP entries. Download files individually from Data, then remove enough files to export a project.`,
    );
  if (
    new Set(archiveEntries.map((entry) => entry.name)).size !==
    archiveEntries.length
  )
    throw Error(
      "The project has duplicate ZIP names. Download the conflicting file individually from Data and rename or remove it before exporting.",
    );
  const size = archiveEntries.reduce((total, entry) => {
    const nameBytes = encoder.encode(entry.name).length;
    const dataBytes =
      typeof entry.data === "string"
        ? encoder.encode(entry.data).length
        : entry.data.byteLength;
    return total + 76 + 2 * nameBytes + dataBytes;
  }, 22);
  if (size > PROJECT_ZIP_LIMIT)
    throw Error(
      "This project exceeds the 60 MB reopen limit. Download files individually from Data, then remove enough files to export a project.",
    );
  const bytes = zip(archiveEntries, now);
  readProjectZip(bytes);
  return bytes;
}

/** Read only the bounded, uncompressed ZIP format this Console writes. */
export function readProjectZip(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length > PROJECT_ZIP_LIMIT)
    throw Error("This project is larger than the 60 MB reopen limit.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    contents = new Map(),
    decoder = new TextDecoder("utf-8", { fatal: true });
  let at = 0;
  while (at + 4 <= bytes.length && view.getUint32(at, true) === 0x04034b50) {
    if (contents.size >= PROJECT_ENTRY_LIMIT || at + 30 > bytes.length)
      throw Error("The project archive has too many or incomplete files.");
    const flags = view.getUint16(at + 6, true),
      method = view.getUint16(at + 8, true),
      checksum = view.getUint32(at + 14, true),
      size = view.getUint32(at + 18, true),
      packed = view.getUint32(at + 22, true),
      nameLength = view.getUint16(at + 26, true),
      extraLength = view.getUint16(at + 28, true),
      start = at + 30 + nameLength + extraLength,
      end = start + size;
    if (
      flags !== 0x0800 ||
      method !== 0 ||
      size !== packed ||
      end > bytes.length
    )
      throw Error("This archive is not a complete Console project ZIP.");
    const name = decoder.decode(bytes.subarray(at + 30, at + 30 + nameLength)),
      data = bytes.subarray(start, end);
    if (
      !/^analysis-project\/(?:data\/|session\/)?[^/\\\x00-\x1f]{1,150}$/.test(
        name,
      ) ||
      contents.has(name)
    )
      throw Error("The project archive contains an unsafe or duplicate name.");
    if (crc32(data) !== checksum)
      throw Error(`The project file ${name} did not pass its checksum.`);
    contents.set(name, data);
    at = end;
  }
  const end = bytes.length - 22;
  if (
    at + 4 > bytes.length ||
    view.getUint32(at, true) !== 0x02014b50 ||
    end < at ||
    view.getUint32(end, true) !== 0x06054b50 ||
    view.getUint16(end + 8, true) !== contents.size ||
    view.getUint32(end + 16, true) !== at ||
    view.getUint32(end + 12, true) !== end - at
  )
    throw Error("The project ZIP has no complete directory.");
  const raw = contents.get("analysis-project/session/project.json");
  if (!raw) throw Error("This ZIP has no Econometrics Kit project manifest.");
  let manifest;
  try {
    manifest = JSON.parse(decoder.decode(raw));
  } catch {
    throw Error("The project manifest is unreadable.");
  }
  if (
    manifest.format !== "econometrics-kit-project" ||
    manifest.formatVersion !== 1 ||
    !Array.isArray(manifest.scripts) ||
    !manifest.scripts.length ||
    !Array.isArray(manifest.files)
  )
    throw Error("This project's format is not supported here.");
  const enteredCommands = manifest.enteredCommands ?? "";
  if (
    typeof enteredCommands !== "string" ||
    enteredCommands.includes("\0") ||
    !!enteredCommands.trim() !==
      contents.has("analysis-project/session/entered-commands.do")
  )
    throw Error("The project command history is invalid or missing.");
  if (enteredCommands.trim()) {
    const expected =
      enteredNote +
      localise(enteredCommands).replace(/\r?\n/g, "\r\n") +
      "\r\n";
    if (
      decoder.decode(
        contents.get("analysis-project/session/entered-commands.do"),
      ) !== expected
    )
      throw Error("The project command history differs from its do-file.");
  }
  const scripts = manifest.scripts.map((script) => {
    if (
      !script ||
      !/^[A-Za-z0-9_-]{1,60}\.do$/.test(script.name) ||
      typeof script.text !== "string" ||
      script.text.length >= 200_000 ||
      script.text.includes("\0")
    )
      throw Error("A project do-file has an invalid name or content.");
    const archived = contents.get(`analysis-project/${script.name}`);
    if (
      !archived ||
      decoder.decode(archived) !==
        localise(script.text).replace(/\r?\n/g, "\r\n")
    )
      throw Error(
        `The project do-file ${script.name} differs from its manifest.`,
      );
    return { name: script.name, text: script.text };
  });
  if (new Set(scripts.map((script) => script.name)).size !== scripts.length)
    throw Error("The project has duplicate do-file names.");
  const files = manifest.files.map((file) => {
    if (
      !file ||
      !/^[^/\\\x00-\x1f]{1,120}$/.test(file.name) ||
      /^(?:\.\.?)$/.test(file.name)
    )
      throw Error("A project data file has an invalid name.");
    const data = contents.get(`analysis-project/${file.name}`);
    if (!data) throw Error(`The project is missing ${file.name}.`);
    return {
      name: file.name,
      data,
      made: !!file.made,
      written: !!file.written,
    };
  });
  if (new Set(files.map((file) => file.name)).size !== files.length)
    throw Error("The project has duplicate data-file names.");
  let actionHistory = null;
  const trailBytes = contents.get("analysis-project/session/action-trail.json");
  if (trailBytes) {
    try {
      actionHistory = JSON.parse(decoder.decode(trailBytes));
    } catch {
      throw Error("The project action trail is unreadable.");
    }
    if (
      actionHistory?.format !== "econometrics-kit-action-trail" ||
      actionHistory.formatVersion !== 1 ||
      actionHistory.replayable !== false ||
      !Array.isArray(actionHistory.sessions) ||
      !actionHistory.sessions.length ||
      actionHistory.sessions.length > 50 ||
      !actionHistory.sessions.every(validTrailSession)
    )
      throw Error("The project action trail has invalid entries.");
  }
  let replay = null;
  const replayBytes = contents.get("analysis-project/session/replay.json"),
    payload =
      contents.get("analysis-project/session/replay-data.bin") ??
      new Uint8Array();
  if (replayBytes) {
    try {
      replay = { manifest: JSON.parse(decoder.decode(replayBytes)), payload };
    } catch {
      throw Error("The project replay manifest is unreadable.");
    }
    const plan = replay.manifest;
    if (
      plan?.format !== "econometrics-kit-replay" ||
      plan.formatVersion !== 1 ||
      !Array.isArray(plan.startingFiles) ||
      !Array.isArray(plan.steps) ||
      plan.startingFiles.length > 100 ||
      plan.steps.length > 20_000 ||
      !plan.steps.some((step) => step.kind === "run") ||
      ![plan.expectedDataSha256, plan.expectedMemorySha256].every(
        (hash) =>
          hash === null || hash === undefined || /^[a-f0-9]{64}$/.test(hash),
      ) ||
      !plan.startingFiles.every((step) =>
        validReplayFile(step, files, payload.length),
      ) ||
      !plan.steps.every((step) => validReplayStep(step, files, payload.length))
    )
      throw Error("The project replay manifest has invalid entries.");
  } else if (payload.length)
    throw Error("The project has replay data without its manifest.");
  let savedModelAudit = null;
  const auditBytes = contents.get("analysis-project/session/model-audit.json");
  if (auditBytes) {
    try {
      savedModelAudit = JSON.parse(decoder.decode(auditBytes));
    } catch {
      throw Error("The saved model audit is unreadable.");
    }
    const audit = savedModelAudit.audit;
    if (
      savedModelAudit.format !== "econometrics-kit-model-audit" ||
      savedModelAudit.formatVersion !== 1 ||
      typeof savedModelAudit.engineVersion !== "string" ||
      !Number.isFinite(Date.parse(savedModelAudit.capturedAt)) ||
      !Array.isArray(audit?.models) ||
      !audit.models.length ||
      audit.models.length > 21 ||
      !Array.isArray(audit.comparisons) ||
      audit.comparisons.length > 210 ||
      !audit.models.every(
        (model) =>
          model &&
          typeof model.name === "string" &&
          model.name.length <= 120 &&
          typeof (model.specification ?? model.command) === "string",
      )
    )
      throw Error("The saved model audit has invalid entries.");
  }
  let savedMap = null;
  const mapBytes = contents.get("analysis-project/session/map.json");
  if (mapBytes) {
    let record;
    try {
      record = JSON.parse(decoder.decode(mapBytes));
    } catch {
      throw Error("The saved Map is unreadable.");
    }
    savedMap =
      record?.format === "econometrics-kit-map" && record.formatVersion === 1
        ? restoreMap(record.map)
        : null;
    if (!savedMap) throw Error("The saved Map has invalid linked steps.");
    const generated = mapFiles(savedMap).map((file) => ({
      name: file.name,
      text: file.lines.map((line) => line.text).join("\n") + "\n",
    }));
    if (JSON.stringify(generated) !== JSON.stringify(scripts))
      throw Error("The saved Map disagrees with the project's do-files.");
  }
  let savedMapEvidence = null;
  const mapEvidenceBytes = contents.get(
    "analysis-project/session/map-evidence.json",
  );
  if (mapEvidenceBytes) {
    try {
      savedMapEvidence = JSON.parse(decoder.decode(mapEvidenceBytes));
    } catch {
      throw Error("The saved Map fit summaries are unreadable.");
    }
    if (
      !savedMap ||
      savedMapEvidence?.format !== "econometrics-kit-map-evidence" ||
      savedMapEvidence.formatVersion !== 1 ||
      savedMapEvidence.engineVersion !== manifest.engineVersion ||
      typeof savedMapEvidence.capturedAt !== "string" ||
      savedMapEvidence.capturedAt.length > 40 ||
      !Number.isFinite(Date.parse(savedMapEvidence.capturedAt)) ||
      !validPortableMapFits(savedMapEvidence.fits, savedMap)
    )
      throw Error("The saved Map fit summaries have invalid entries.");
  }
  return {
    scripts,
    files,
    enteredCommands,
    actionHistory,
    replay,
    savedModelAudit,
    savedMap,
    savedMapEvidence,
    engineVersion: manifest.engineVersion,
  };
}

const validTrailName = (name) =>
  typeof name === "string" &&
  /^[^/\\\x00-\x1f]{1,120}$/.test(name) &&
  !/^(?:\.\.?)$/.test(name);
const validTrailFile = (item) =>
  item &&
  validTrailName(item.name) &&
  Number.isSafeInteger(item.bytes) &&
  item.bytes >= 0 &&
  typeof item.sha256 === "string" &&
  /^[a-f0-9]{64}$/.test(item.sha256);
const validTrailEvent = (event) =>
  event &&
  ((event.kind === "file" && validTrailFile(event)) ||
    (event.kind === "remove" && validTrailName(event.name)) ||
    (event.kind === "script" &&
      validTrailName(event.name) &&
      typeof event.text === "string" &&
      !event.text.includes("\0")) ||
    (event.kind === "run" &&
      typeof event.source === "string" &&
      !event.source.includes("\0") &&
      typeof event.doFile === "boolean" &&
      typeof event.outcome === "string" &&
      event.outcome.length < 100));
const validTrailSession = (session) =>
  session &&
  Array.isArray(session.startingFiles) &&
  Array.isArray(session.events) &&
  session.startingFiles.length <= 100 &&
  session.events.length <= 20_000 &&
  session.startingFiles.every(validTrailFile) &&
  session.events.every(validTrailEvent);

const validReplayRef = (ref, files, size) =>
  ref &&
  Number.isSafeInteger(ref.bytes) &&
  ref.bytes >= 0 &&
  typeof ref.sha256 === "string" &&
  /^[a-f0-9]{64}$/.test(ref.sha256) &&
  (ref.source === "project"
    ? validTrailName(ref.name) &&
      files.some(
        (file) => file.name === ref.name && file.data.length === ref.bytes,
      )
    : ref.source === "payload" &&
      Number.isSafeInteger(ref.offset) &&
      ref.offset >= 0 &&
      ref.offset + ref.bytes <= size);
const validReplayFile = (step, files, size) =>
  step &&
  validTrailName(step.name) &&
  ["take", "binary"].includes(step.kind) &&
  (step.kind === "binary" ||
    ["dta", "do", "binary", "text"].includes(step.as)) &&
  validReplayRef(step.ref, files, size);
const validReplayStep = (step, files, size) =>
  step &&
  ((step.kind === "file" &&
    validTrailName(step.name) &&
    typeof step.text === "string" &&
    !step.text.includes("\0")) ||
    ((step.kind === "take" || step.kind === "binary") &&
      validReplayFile(step, files, size)) ||
    (step.kind === "remove" && validTrailName(step.name)) ||
    (step.kind === "run" &&
      typeof step.source === "string" &&
      !step.source.includes("\0") &&
      typeof step.doFile === "boolean" &&
      Number.isInteger(step.expectedRc) &&
      step.expectedRc >= 0 &&
      Number.isInteger(step.expectedRecords) &&
      step.expectedRecords >= 0 &&
      typeof step.expectedOutputHash === "string" &&
      /^[a-f0-9]{64}$/.test(step.expectedOutputHash)));
