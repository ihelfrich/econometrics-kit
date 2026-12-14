import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { inflateRawSync } from "node:zlib";
import { createConsoleSession } from "../src/console-session.js";
import { Dataset } from "../src/runtime/store.js";
import { MISSING } from "../src/runtime/values.js";
import { readDta, writeDta } from "../src/console-dta.js";
import { crc32, zip } from "../src/console-zip.js";
import {
  actionTrail,
  describeActionTrail,
} from "../src/console-action-trail.js";
import {
  captureReplay,
  replayFile,
  replayJournal,
  runReplay,
  sha256,
} from "../src/console-replay.js";
import {
  localise,
  projectZip,
  readProjectZip,
} from "../src/console-project.js";
import {
  build as buildMap,
  files as mapFiles,
} from "../src/console-map-model.js";
import { portableMapFits } from "../src/console-map-evidence.js";

test("an exported project reopens with original commands and referenced data", () => {
  const csv = new TextEncoder().encode(
    "year,mortality_rate\n2013,400\n2014,395\n",
  );
  const script =
    'import delimited using "panel.csv", clear asdouble\nregress mortality_rate year\n';
  const archive = projectZip(
    [{ name: "main.do", text: script }],
    [{ name: "panel.csv", data: csv }],
    new Date(),
    "",
    ". regress mortality_rate year\nNumber of obs = 2\n",
  );
  assert.match(
    new TextDecoder().decode(
      unzip(archive).get("analysis-project/session/results.log"),
    ),
    /Number of obs = 2/,
  );
  const reopened = readProjectZip(archive);
  assert.deepEqual(reopened.scripts, [{ name: "main.do", text: script }]);
  assert.deepEqual([...reopened.files[0].data], [...csv]);
  assert.equal(reopened.files[0].name, "panel.csv");
  assert.equal(reopened.engineVersion, "2.0.0");
  assert.equal(reopened.enteredCommands, "");
  assert.equal(reopened.actionHistory, null);
  assert.equal(reopened.replay, null);
  assert.equal(reopened.savedModelAudit, null);
  assert.equal(reopened.savedMap, null);
  const broken = archive.slice();
  broken[80] ^= 1;
  assert.throws(() => readProjectZip(broken), /checksum|complete|directory/);
  assert.throws(() => readProjectZip(archive.subarray(0, -10)), /directory/);
  assert.throws(
    () =>
      readProjectZip(
        zip([{ name: "analysis-project/../unsafe.do", data: "x" }]),
      ),
    /unsafe or duplicate name/,
  );
});

test("project ZIP preserves linked Map steps and rejects a Map that disagrees with its do-files", () => {
  const map = buildMap([
    "data",
    { dataset: "schools" },
    [
      "model",
      {
        command: "regress",
        outcome: "posttest",
        predictors: "treated pretest",
        options: "vce(cluster school)",
      },
    ],
  ]);
  map.steps[1].x = 372;
  map.steps[1].y = 45;
  const scripts = mapFiles(map).map((file) => ({
    name: file.name,
    text: file.lines.map((line) => line.text).join("\n") + "\n",
  }));
  const archive = projectZip(
    scripts,
    [],
    new Date("2026-12-14T12:00:00Z"),
    "",
    "",
    null,
    null,
    null,
    map,
  );
  const reopened = readProjectZip(archive);
  assert.deepEqual(reopened.savedMap.steps, map.steps);
  assert.ok(unzip(archive).has("analysis-project/session/map.json"));
  assert.match(
    new TextDecoder().decode(unzip(archive).get("analysis-project/README.txt")),
    /ZIP keeps the linked Map steps and layout/,
  );
  assert.throws(
    () =>
      projectZip(
        [{ name: "main.do", text: "display 1\n" }],
        [],
        new Date(),
        "",
        "",
        null,
        null,
        null,
        map,
      ),
    /Map and its do-files disagree/,
  );
  const archiveFiles = unzip(archive),
    alteredMap = structuredClone(map);
  alteredMap.steps[1].fields.predictors = "treated";
  const altered = zip(
    [...archiveFiles].map(([name, data]) => ({
      name,
      data:
        name === "analysis-project/session/map.json"
          ? JSON.stringify({
              format: "econometrics-kit-map",
              formatVersion: 1,
              map: alteredMap,
            })
          : data,
    })),
  );
  assert.throws(
    () => readProjectZip(altered),
    /saved Map disagrees with the project's do-files/,
  );
  const invalidMap = structuredClone(map);
  invalidMap.steps[1].kind = "__proto__";
  const invalid = zip(
    [...archiveFiles].map(([name, data]) => ({
      name,
      data:
        name === "analysis-project/session/map.json"
          ? JSON.stringify({
              format: "econometrics-kit-map",
              formatVersion: 1,
              map: invalidMap,
            })
          : data,
    })),
  );
  assert.throws(() => readProjectZip(invalid), /invalid linked steps/);
});

test("project ZIP preserves step-specific fit summaries and rejects mismatched evidence", () => {
  const map = buildMap([
    "data",
    { dataset: "schools" },
    [
      "model",
      {
        command: "regress",
        outcome: "posttest",
        predictors: "treated pretest",
        options: "vce(cluster school)",
      },
    ],
  ]);
  const scripts = mapFiles(map).map((file) => ({
    name: file.name,
    text: file.lines.map((line) => line.text).join("\n") + "\n",
  }));
  const session = createConsoleSession();
  const run = session.run(
    "sysuse schools, clear\nregress posttest treated pretest, vce(cluster school)",
  );
  assert.equal(run.rc, 0);
  const evidence = portableMapFits(
    map,
    new Map([[map.steps[1].id, run.memory.modelAudit.models.at(-1)]]),
    new Map([[map.steps[1].id, "done"]]),
  );
  const archive = projectZip(
    scripts,
    [],
    new Date("2026-12-14T12:00:00Z"),
    "",
    "",
    null,
    null,
    run.memory.modelAudit,
    map,
    evidence,
  );
  const reopened = readProjectZip(archive);
  assert.equal(
    reopened.savedMapEvidence.fits[0].fit.sampleAudit.distinctUsed,
    480,
  );
  assert.equal(
    reopened.savedMapEvidence.fits[0].fit.covariance,
    "clustered by school",
  );
  assert.equal(reopened.savedMapEvidence.engineVersion, "2.0.0");
  assert.match(
    new TextDecoder().decode(unzip(archive).get("analysis-project/README.txt")),
    /read-only fit summaries tied to Map steps/,
  );
  const contents = unzip(archive);
  const changed = structuredClone(reopened.savedMapEvidence);
  changed.fits[0].mapCommand = "regress posttest treated";
  const tampered = zip(
    [...contents].map(([name, data]) => ({
      name,
      data:
        name === "analysis-project/session/map-evidence.json"
          ? JSON.stringify(changed)
          : data,
    })),
  );
  assert.throws(() => readProjectZip(tampered), /invalid entries/);
  changed.fits[0].mapCommand = evidence[0].mapCommand;
  changed.engineVersion = "unrelated-build";
  const wrongVersion = zip(
    [...contents].map(([name, data]) => ({
      name,
      data:
        name === "analysis-project/session/map-evidence.json"
          ? JSON.stringify(changed)
          : data,
    })),
  );
  assert.throws(() => readProjectZip(wrongVersion), /invalid entries/);
});

test("reopening rejects commands that disagree with the archived do-files", () => {
  const archive = projectZip(
    [{ name: "main.do", text: "display 1\n" }],
    [],
    new Date("2026-12-12T12:00:00Z"),
    "display 2\n",
  );
  const original = unzip(archive);
  const changed = (name, data) =>
    zip(
      [...original].map(([entry, bytes]) => ({
        name: entry,
        data: entry === name ? data : bytes,
      })),
    );
  assert.throws(
    () => readProjectZip(changed("analysis-project/main.do", "display 9\r\n")),
    /do-file main\.do differs from its manifest/,
  );
  assert.throws(
    () =>
      readProjectZip(
        changed(
          "analysis-project/session/entered-commands.do",
          "display 9\r\n",
        ),
      ),
    /command history differs from its do-file/,
  );
});

test("project ZIP preserves fit-time model audit without restoring a live fit", () => {
  const session = createConsoleSession();
  const fitted = session.run(
    "clear\nset obs 8\ngenerate x = _n\ngenerate y = x + mod(_n, 2)\nquietly regress y x\nestimates store first\nquietly regress y x if x <= 5\nestimates store second",
  );
  assert.equal(fitted.rc, 0);
  const audit = fitted.memory.modelAudit;
  assert.equal(audit.models.length, 2);
  assert.equal(audit.models[0].conditionalVariation[0].term, "x");
  assert.ok(audit.models[0].conditionalVariation[0].retainedShare > 0);
  const archive = projectZip(
    [{ name: "main.do", text: "display 1" }],
    [],
    new Date("2026-12-12T12:00:00Z"),
    "",
    "",
    null,
    null,
    audit,
  );
  const reopened = readProjectZip(archive);
  assert.deepEqual(
    reopened.savedModelAudit.audit.models,
    audit.models.map(({ sampleMarkerChanged, ...fit }) => fit),
  );
  assert.deepEqual(
    reopened.savedModelAudit.audit.models[0].conditionalVariation,
    audit.models[0].conditionalVariation,
  );
  assert.deepEqual(
    reopened.savedModelAudit.audit.comparisons,
    audit.comparisons,
  );
  assert.equal(reopened.savedModelAudit.engineVersion, reopened.engineVersion);
  assert.match(
    new TextDecoder().decode(unzip(archive).get("analysis-project/README.txt")),
    /read-only snapshot/,
  );
  assert.equal(reopened.replay, null);
  const invalid = zip([
    {
      name: "analysis-project/session/project.json",
      data: JSON.stringify({
        format: "econometrics-kit-project",
        formatVersion: 1,
        scripts: [{ name: "main.do", text: "display 1" }],
        files: [],
      }),
    },
    { name: "analysis-project/main.do", data: "display 1" },
    { name: "analysis-project/session/model-audit.json", data: "{}" },
  ]);
  assert.throws(
    () => readProjectZip(invalid),
    /model audit has invalid entries/,
  );
});

test("replay archive keeps an earlier removed file and reuses the current file", async () => {
  const old = new TextEncoder().encode("x\n1\n"),
    current = new TextEncoder().encode("x\n2\n"),
    added = [{ name: "current.csv", data: current }];
  const captured = await captureReplay(
    [
      {
        kind: "run",
        source: "import delimited using old.csv, clear",
        doFile: true,
        rc: 0,
        records: 1,
        outputHash: "0".repeat(64),
      },
      { kind: "remove", name: "old.csv" },
      {
        kind: "take",
        name: "current.csv",
        file: new Blob([current]),
        as: "text",
      },
      {
        kind: "run",
        source: "import delimited using current.csv, clear",
        doFile: true,
        rc: 0,
        records: 1,
        outputHash: "0".repeat(64),
      },
    ],
    new Map([["old.csv", { blob: new Blob([old]), made: false }]]),
    added,
    () => "text",
    { models: [], comparisons: [] },
  );
  assert.equal(captured.manifest.startingFiles[0].ref.source, "payload");
  assert.equal(captured.manifest.steps[2].ref.source, "project");
  const archive = projectZip(
    [{ name: "main.do", text: "display 1" }],
    added,
    new Date(),
    "",
    "",
    null,
    captured,
  );
  const reopened = readProjectZip(archive);
  assert.deepEqual(
    await replayFile(
      reopened.replay.manifest.startingFiles[0].ref,
      reopened.files,
      reopened.replay.payload,
    ),
    old,
  );
  assert.deepEqual(
    await replayFile(
      reopened.replay.manifest.steps[2].ref,
      reopened.files,
      reopened.replay.payload,
    ),
    current,
  );
  const altered = reopened.replay.payload.slice();
  altered[0] ^= 1;
  await assert.rejects(
    () =>
      replayFile(
        reopened.replay.manifest.startingFiles[0].ref,
        reopened.files,
        altered,
      ),
    /differs from its replay fingerprint/,
  );
});

test("a clean replay checks output and preserves the active session on mismatch", async () => {
  const active = createConsoleSession();
  active.run("display 84");
  const original = createConsoleSession();
  const first = original.run("display 42");
  const finalData = original.exportData(new Date(0));
  const journal = [
    {
      kind: "run",
      source: "display 42",
      doFile: false,
      rc: first.rc,
      records: first.output.length,
      outputHash: await sha256(JSON.stringify(first.output)),
    },
  ];
  const saved = await captureReplay(
    journal,
    new Map(),
    [],
    () => "text",
    first.memory.modelAudit,
    {
      dataSha256: await sha256(finalData.bytes),
      memorySha256: await sha256(JSON.stringify(finalData.memory)),
    },
  );
  const archive = projectZip(
    [{ name: "main.do", text: "display 42" }],
    [],
    new Date(),
    "",
    "",
    null,
    saved,
  );
  const opened = readProjectZip(archive);
  const scratch = createConsoleSession();
  const send = async (message) => {
    if (message.kind === "reset") return scratch.reset(message.dataset);
    if (message.kind === "run")
      return scratch.run(message.source, { doFile: message.doFile });
    if (message.kind === "export") return scratch.exportData(new Date(0));
    throw Error(`Unexpected ${message.kind}`);
  };
  const checked = await runReplay(opened.replay, opened.files, send);
  assert.equal(checked.outcomes.length, 1);
  assert.deepEqual(checked.memory.modelAudit, first.memory.modelAudit);
  const savedDataHash = opened.replay.manifest.expectedDataSha256;
  opened.replay.manifest.expectedDataSha256 = "0".repeat(64);
  await assert.rejects(
    () => runReplay(opened.replay, opened.files, send),
    /recreated data differ/,
  );
  opened.replay.manifest.expectedDataSha256 = savedDataHash;
  opened.replay.manifest.steps[0].expectedOutputHash = "0".repeat(64);
  await assert.rejects(
    () => runReplay(opened.replay, opened.files, send),
    /different results/,
  );
  assert.match(active.run("display 7").output.at(-1).lines.join(" "), /7/);
});

test("a clean replay reads an earlier removed file version in order", async () => {
  const old = new TextEncoder().encode("x,y\n1,3\n2,5\n"),
    current = new TextEncoder().encode("x,y\n1,10\n2,20\n");
  const firstSession = createConsoleSession();
  firstSession.addFile("panel.csv", old);
  firstSession.reset("");
  const first = firstSession.run(
    "import delimited using panel.csv, clear\nregress y x",
  );
  firstSession.removeFile("panel.csv");
  firstSession.addFile("panel.csv", current);
  const second = firstSession.run(
    "import delimited using panel.csv, clear\nregress y x",
  );
  const ran = async (source, result) => ({
    kind: "run",
    source,
    doFile: false,
    rc: result.rc,
    records: result.output.length,
    outputHash: await sha256(JSON.stringify(result.output)),
  });
  const captured = await captureReplay(
    [
      await ran("import delimited using panel.csv, clear\nregress y x", first),
      { kind: "remove", name: "panel.csv" },
      {
        kind: "take",
        name: "panel.csv",
        as: "text",
        file: new Blob([current]),
      },
      await ran("import delimited using panel.csv, clear\nregress y x", second),
    ],
    new Map([["panel.csv", { blob: new Blob([old]), made: false }]]),
    [{ name: "panel.csv", data: current }],
    () => "text",
    second.memory.modelAudit,
  );
  const opened = readProjectZip(
    projectZip(
      [{ name: "main.do", text: "regress y x" }],
      [{ name: "panel.csv", data: current }],
      new Date(),
      "",
      "",
      null,
      captured,
    ),
  );
  assert.equal(opened.replay.manifest.startingFiles[0].ref.source, "payload");
  const restored = await replayJournal(opened.replay, opened.files);
  assert.deepEqual(
    new Uint8Array(await restored.base.get("panel.csv").blob.arrayBuffer()),
    old,
  );
  assert.deepEqual(
    new Uint8Array(await restored.steps[2].file.arrayBuffer()),
    current,
  );
  const scratch = createConsoleSession();
  const send = async (message) => {
    if (message.kind === "reset") return scratch.reset(message.dataset);
    if (message.kind === "run")
      return scratch.run(message.source, { doFile: message.doFile });
    if (message.kind === "take")
      return scratch.addFile(
        message.name,
        new Uint8Array(await message.file.arrayBuffer()),
      );
    if (message.kind === "remove") return scratch.removeFile(message.name);
    throw Error(`Unexpected ${message.kind}`);
  };
  const checked = await runReplay(opened.replay, opened.files, send);
  assert.equal(checked.outcomes.length, 2);
  assert.deepEqual(checked.memory.modelAudit, second.memory.modelAudit);
});

test("project ZIP keeps entered commands and their referenced dataset", () => {
  const typed = "sysuse wages, clear\ndisplay 6 * 7\nsummarize absent";
  const archive = projectZip(
    [{ name: "main.do", text: "display 1" }],
    [],
    new Date(),
    typed,
  );
  const entries = unzip(archive);
  const portable = new TextDecoder().decode(
    entries.get("analysis-project/session/entered-commands.do"),
  );
  assert.match(portable, /use "data\/wages\.dta", clear/);
  assert.match(portable, /summarize absent/);
  assert.ok(entries.has("analysis-project/data/wages.dta"));
  assert.equal(readProjectZip(archive).enteredCommands, typed);
  assert.match(
    new TextDecoder().decode(entries.get("analysis-project/README.txt")),
    /failed/,
  );
});

test("prefixed bundled-data loads remain portable and reproduce the fitted model", () => {
  const script = "quietly sysuse wages, clear\nregress wage education\n";
  const typed = "capture noisily sysuse study, clear";
  const archive = projectZip(
    [{ name: "main.do", text: script }],
    [],
    new Date("2026-12-13T12:00:00Z"),
    typed,
  );
  const entries = unzip(archive);
  const portable = new TextDecoder().decode(
    entries.get("analysis-project/main.do"),
  );
  const entered = new TextDecoder().decode(
    entries.get("analysis-project/session/entered-commands.do"),
  );
  assert.match(portable, /^quietly use "data\/wages\.dta", clear/);
  assert.match(entered, /capture noisily use "data\/study\.dta", clear/);
  assert.ok(entries.has("analysis-project/data/wages.dta"));
  assert.ok(entries.has("analysis-project/data/study.dta"));
  assert.equal(readProjectZip(archive).scripts[0].text, script);
  assert.equal(readProjectZip(archive).enteredCommands, typed);

  const original = createConsoleSession();
  const expected = original.run(script);
  const reopened = createConsoleSession();
  reopened.addData(
    "data/wages.dta",
    entries.get("analysis-project/data/wages.dta"),
  );
  const actual = reopened.run(portable);
  assert.equal(expected.rc, 0);
  assert.equal(actual.rc, 0);
  assert.equal(actual.memory.observations, expected.memory.observations);
  assert.deepEqual(
    actual.memory.modelAudit.models[0].coefficients.map(
      ({ term, estimate, standardError }) => ({
        term,
        estimate,
        standardError,
      }),
    ),
    expected.memory.modelAudit.models[0].coefficients.map(
      ({ term, estimate, standardError }) => ({
        term,
        estimate,
        standardError,
      }),
    ),
  );
  assert.equal(localise('display "sysuse wages"'), 'display "sysuse wages"');
  assert.equal(
    localise("capture noisily sysuse auto, clear"),
    "capture noisily sysuse auto, clear",
  );
});

test("project ZIP preserves the ordered analysis trail and earlier file fingerprints", async () => {
  const bytes = new TextEncoder().encode("x,y\n1,2\n");
  const trail = await actionTrail(
    [
      { kind: "take", name: "old.csv", file: new Blob([bytes]) },
      {
        kind: "file",
        name: "main.do",
        text: "import delimited using old.csv, clear",
      },
      { kind: "run", source: "do main.do", doFile: false, rc: 0 },
      { kind: "remove", name: "old.csv" },
      { kind: "run", source: "summarize absent", doFile: false, rc: 111 },
    ],
    new Map(),
  );
  const archive = projectZip(
    [{ name: "main.do", text: "display 1" }],
    [],
    new Date(),
    "",
    "",
    trail,
  );
  const reopened = readProjectZip(archive);
  assert.deepEqual(reopened.actionHistory, trail);
  assert.deepEqual(
    reopened.actionHistory.sessions[0].events.map((event) => event.kind),
    ["file", "script", "run", "remove", "run"],
  );
  assert.equal(
    reopened.actionHistory.sessions[0].events[0].sha256,
    "81bf9fa83c6f7f151bd491a98cd7d933de3965289e3ebd77c6c425f7eaa16392",
  );
  assert.match(describeActionTrail(reopened.actionHistory), /return code 111/);
  assert.match(
    describeActionTrail(reopened.actionHistory, 300),
    /Display limited/,
  );
  assert.match(
    new TextDecoder().decode(unzip(archive).get("analysis-project/README.txt")),
    /not a replay plan/,
  );
  assert.throws(
    () =>
      projectZip(
        [{ name: "main.do", text: "display 1" }],
        [],
        new Date(),
        "",
        "",
        {
          ...trail,
          sessions: [
            {
              startingFiles: [],
              events: [
                {
                  kind: "file",
                  name: "../outside",
                  bytes: 1,
                  sha256: "0".repeat(64),
                },
              ],
            },
          ],
        },
      ),
    /action trail has invalid entries/,
  );
});
import { build, doName, files } from "../src/console-map-model.js";

const fixture = (name) =>
  new Uint8Array(
    fs.readFileSync(new URL(`./fixtures/dta/${name}`, import.meta.url)),
  );
/** The entries of a stored zip: name -> bytes. */
function unzip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    out = new Map();
  let at = 0;
  while (view.getUint32(at, true) === 0x04034b50) {
    const method = view.getUint16(at + 8, true),
      crc = view.getUint32(at + 14, true),
      size = view.getUint32(at + 18, true),
      nameLength = view.getUint16(at + 26, true),
      name = new TextDecoder().decode(
        bytes.subarray(at + 30, at + 30 + nameLength),
      ),
      start = at + 30 + nameLength + view.getUint16(at + 28, true),
      raw = bytes.subarray(start, start + size),
      data = method ? new Uint8Array(inflateRawSync(raw)) : raw;
    assert.equal(crc32(data), crc, `${name}: checksum`);
    out.set(name, data);
    at = start + size;
  }
  assert.equal(view.getUint32(at, true), 0x02014b50, "central directory");
  return out;
}

// These two files were written by installed Stata: the same three rows as
// format 118 (save) and format 117 (saveold, version(13)).
for (const name of ["fromstata118.dta", "fromstata117.dta"])
  test(`a .dta file written by Stata is read as Stata describes it: ${name}`, () => {
    const data = readDta(fixture(name)),
      by = Object.fromEntries(data.variables.map((v) => [v.name, v]));
    assert.equal(data.n, 3);
    assert.equal(data.label, "From Stata");
    assert.deepEqual(data.sortedBy, ["i"]);
    assert.deepEqual(
      data.variables.map((v) => [v.name, v.type, v.format]),
      [
        ["b", "byte", "%8.0g"],
        ["i", "int", "%8.0g"],
        ["l", "long", "%12.0g"],
        ["f", "float", "%9.0g"],
        ["d", "double", "%12.3f"],
        ["s", "str6", "%9s"],
        ["g", "byte", "%10.0g"],
      ],
    );
    assert.equal(by.d.label, "A double, with a long label");
    assert.equal(by.g.valueLabel, "g");
    assert.deepEqual(
      [...data.valueLabels.get("g")],
      [
        [-5, "minus five"],
        [1, "one"],
      ],
    );
    // Sorted by i: the row of -300, the row of 100, then the missing row.
    assert.deepEqual([...by.i.data.slice(0, 2)], [-300, 100]);
    assert.deepEqual(by.s.data, ["é ü", "apple", ""]);
    assert.deepEqual([...by.d.data.slice(0, 2)], [1e300, 3.25]);
    assert.deepEqual([...by.f.data.slice(0, 2)], [-2.5, 1.5]);
    // Each kind of missing value keeps its letter: .a . .b .c .z
    const step = 2 ** 1011;
    assert.equal(by.b.data[2], MISSING + step);
    assert.equal(by.i.data[2], MISSING);
    assert.equal(by.l.data[2], MISSING + 2 * step);
    assert.equal(by.f.data[2], MISSING + 3 * step);
    assert.equal(by.d.data[2], MISSING + 26 * step);
  });

test("a dataset written as .dta reads back the same", () => {
  const session = createConsoleSession();
  session.run(
    'sysuse labor, clear\ngenerate float half = wage / 3\ngenerate long big = id * 100000\nreplace half = .c in 3\nreplace education = .a in 4\nlabel define yn 0 "No" 1 "Yes, a member"\nlabel values union yn\nsort region id',
  );
  const { bytes } = session.exportData(),
    back = readDta(bytes),
    again = readDta(writeDta(back));
  assert.equal(back.n, 600);
  assert.deepEqual(back.sortedBy, ["region", "id"]);
  assert.deepEqual(
    [...back.valueLabels.get("yn")],
    [
      [0, "No"],
      [1, "Yes, a member"],
    ],
  );
  for (const [k, v] of back.variables.entries()) {
    assert.deepEqual(
      [v.name, v.type, v.format, v.label, v.valueLabel],
      ["name", "type", "format", "label", "valueLabel"].map(
        (key) => again.variables[k][key],
      ),
    );
    assert.deepEqual(v.data, again.variables[k].data, v.name);
  }
  // Added to a session, it is there for use.
  const other = createConsoleSession();
  assert.deepEqual(
    { rows: 600, variables: 13 },
    (({ rows, variables }) => ({ rows, variables }))(
      other.addData("workers.dta", bytes),
    ),
  );
  const result = other.run(
    'use "workers.dta", clear\nquietly count if half == .c\nassert r(N) == 1\nquietly count if education == .a\nassert r(N) == 1\nquietly summarize wage\nassert r(N) == 586\ndescribe union',
  );
  assert.equal(result.rc, 0, result.output.at(-1).lines.join(" "));
  assert.match(result.output.at(-1).lines.join("\n"), /yn\s+In a union/);
});

test("files that are not a readable .dta are refused with a reason", () => {
  const bytes = (text) => new TextEncoder().encode(text);
  assert.throws(() => readDta(bytes("not a dataset")), /not a \.dta file/);
  // Formats 105 to 115 are read; a header cut short is damaged, and the
  // formats of Stata 4 and earlier are refused.
  assert.throws(
    () => readDta(new Uint8Array([114, 2, 1, 0, 9, 0, 0, 0])),
    /damaged or cut short/,
  );
  assert.throws(
    () => readDta(new Uint8Array([104, 2, 1, 0, 9, 0, 0, 0])),
    /\.dta format 104 is not supported here/,
  );
  assert.throws(
    () => readDta(bytes("<stata_dta><header><release>121</release>")),
    /format 121 is not read here/,
  );
  // A file cut short is damaged, not a crash.
  assert.throws(() => readDta(fixture("fromstata118.dta").slice(0, 400)));
});

test("a zip written here is one any unzip program reads", () => {
  const made = zip(
      [
        { name: "a.do", data: "display 1\n" },
        { name: "data/é.bin", data: new Uint8Array([0, 255, 7]) },
        { name: "empty.txt", data: "" },
      ],
      new Date(2026, 10, 11, 9, 30, 0),
    ),
    back = unzip(made);
  assert.deepEqual([...back.keys()], ["a.do", "data/é.bin", "empty.txt"]);
  assert.equal(new TextDecoder().decode(back.get("a.do")), "display 1\n");
  assert.deepEqual([...back.get("data/é.bin")], [0, 255, 7]);
  // The end record counts the entries and points at the directory.
  const end = new DataView(made.buffer, made.length - 22);
  assert.equal(end.getUint32(0, true), 0x06054b50);
  assert.equal(end.getUint16(10, true), 3);
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

test("a downloaded project keeps unreferenced files and localises sysuse", () => {
  const used = new Set();
  assert.equal(
    localise(
      '  sysuse labor, clear\nsysuse "study.dta"\nsysuse auto, clear\n* sysuse labor\ndisplay "sysuse labor"',
      used,
    ),
    '  use "data/labor.dta", clear\nuse "data/study.dta"\nsysuse auto, clear\n* sysuse labor\ndisplay "sysuse labor"',
  );
  assert.deepEqual([...used], ["labor", "study"]);

  const back = unzip(
      projectZip(
        [
          { name: "main.do", text: 'sysuse trade, clear\ndo "more.do"\n' },
          {
            name: "more.do",
            text: 'import delimited using "mine.csv", clear\n',
          },
        ],
        [
          { name: "mine.csv", data: "a,b\n1,2\n" },
          { name: "unused.csv", data: "x\n1\n" },
        ],
      ),
    ),
    text = (name) => new TextDecoder().decode(back.get(name));
  assert.deepEqual(
    [...back.keys()],
    [
      "analysis-project/main.do",
      "analysis-project/more.do",
      "analysis-project/data/trade.dta",
      "analysis-project/mine.csv",
      "analysis-project/unused.csv",
      "analysis-project/session/project.json",
      "analysis-project/README.txt",
    ],
  );
  assert.equal(
    text("analysis-project/main.do"),
    'use "data/trade.dta", clear\r\ndo "more.do"\r\n',
  );
  assert.match(text("analysis-project/README.txt"), /do main\.do/);
  assert.equal(text("analysis-project/unused.csv"), "x\n1\n");
  assert.deepEqual(
    readProjectZip(
      projectZip(
        [{ name: "main.do", text: "display 1" }],
        [{ name: "unused.csv", data: "x\n1\n" }],
      ),
    ).files.map((file) => file.name),
    ["unused.csv"],
  );
  // The dataset in the folder is the one sysuse loads here.
  const trade = readDta(back.get("analysis-project/data/trade.dta")),
    data = new Dataset();
  data.restore({ defaultType: "float", ...trade });
  assert.equal(data.n, 240);
  assert.equal(trade.variables[2].label, "Exports (millions)");
});

test("project export refuses archives that cannot reopen and keeps a user's README", () => {
  const scripts = [{ name: "main.do", text: "display 1" }];
  assert.throws(
    () =>
      projectZip(
        scripts,
        Array.from({ length: 98 }, (_, i) => ({
          name: `extra-${i}.txt`,
          data: "x",
        })),
      ),
    /more than 100 ZIP entries/,
  );
  assert.throws(
    () =>
      projectZip(scripts, [
        { name: "large.csv", data: new Uint8Array(60_000_000) },
      ]),
    /60 MB reopen limit/,
  );
  const archive = projectZip(scripts, [
    { name: "README.txt", data: "my own notes\n" },
  ]);
  const contents = unzip(archive);
  assert.equal(
    new TextDecoder().decode(contents.get("analysis-project/README.txt")),
    "my own notes\n",
  );
  assert.ok(contents.has("analysis-project/session/README.txt"));
  assert.equal(
    new TextDecoder().decode(readProjectZip(archive).files[0].data),
    "my own notes\n",
  );
});

test("a map with Start a do-file steps writes several files that run together", () => {
  const map = build([
      "data",
      { dataset: "labor" },
      [
        "generate",
        { name: "lwage", expression: "ln(wage)" },
        [
          "file",
          { name: "describe it" },
          ["look", { how: "summarize", variables: "lwage" }],
        ],
        [
          "file",
          { name: "models" },
          [
            "keep",
            { condition: "female == 1" },
            [
              "model",
              { command: "regress", outcome: "lwage", predictors: "education" },
            ],
          ],
          [
            "model",
            { command: "regress", outcome: "lwage", predictors: "education" },
          ],
        ],
        ["file", { name: "models" }],
        ["file", {}],
      ],
    ]),
    written = files(map),
    text = (file) => file.lines.map((line) => line.text).join("\n");
  assert.deepEqual(
    written.map((file) => file.name),
    ["main.do", "describe_it.do", "models.do", "models_2.do"],
  );
  assert.equal(
    text(written[0]),
    'sysuse labor, clear\ngenerate lwage = ln(wage)\ndo "describe_it.do"\npreserve\ndo "models.do"\nrestore\ndo "models_2.do"\n* (the step "Start a do-file" is not filled in)',
  );
  assert.equal(
    text(written[2]),
    // Inside the preserved branch a second copy is kept in a file, because
    // Stata holds one preserved copy at a time.
    'save "_branch_6", replace\nkeep if female == 1\nregress lwage education\nuse "_branch_6", clear\nregress lwage education',
  );
  // Every line knows the step that wrote it.
  assert.ok(written.every((file) => file.lines.every((line) => line.step > 0)));
  const session = createConsoleSession();
  for (const file of written) session.addFile(file.name, text(file) + "\n");
  const result = session.run("do main.do");
  assert.equal(result.rc, 0, result.output.at(-1).lines.join(" "));
  assert.equal(result.memory.observations, 600);
  assert.equal(doName("My File!.do"), "My_File.do");
  assert.equal(doName("  "), "part.do");
});

test("a dataset choice that is one of the student's files loads it by its kind", () => {
  const line = (dataset) =>
    files(build(["data", { dataset }]))[0].lines[0].text;
  assert.equal(
    line("file:my wages.csv"),
    'import delimited using "my wages.csv", clear',
  );
  assert.equal(line("file:Panel.DTA"), 'use "Panel.DTA", clear');
  assert.equal(line("labor"), "sysuse labor, clear");
  assert.equal(line(""), "clear");
});
