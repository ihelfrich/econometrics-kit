import test from "node:test";
import assert from "node:assert/strict";
import { createConsoleSession } from "../src/console-session.js";
import { readProjectZip } from "../src/console-project.js";
import { parseDelimited } from "../src/csv.js";
import { toCSV } from "../src/datasets.js";
import { dataReferenceCases } from "../tools/data-reference-cases.mjs";
import {
  mergeScenario,
  mergeData,
  reshapeScenario,
  reshapeData,
} from "../src/labs/data-model.js";
import { dataConsoleProjectBytes } from "../src/labs/data-console-project.js";
import { inferenceSample } from "../src/labs/inference-model.js";
import { inferenceConsoleProjectBytes } from "../src/labs/inference-console-project.js";

function runProject(bytes) {
  const project = readProjectZip(bytes);
  const session = createConsoleSession();
  for (const file of project.files) session.addFile(file.name, file.data);
  const run = session.run(project.scripts[0].text);
  assert.equal(
    run.rc,
    0,
    run.output.map((entry) => entry.lines?.join("\n")).join("\n"),
  );
  return { project, run, session };
}

function normalizedCSV(text) {
  const [head, ...rows] = parseDelimited(text).records;
  return rows
    .map((row) =>
      Object.fromEntries(
        head.map((name, i) => [
          name,
          name === "_merge"
            ? (row[i].match(/\((\d)\)$/)?.[1] ?? row[i])
            : row[i],
        ]),
      ),
    )
    .map((row) =>
      JSON.stringify(
        Object.fromEntries(
          Object.entries(row).sort(([a], [b]) => a.localeCompare(b)),
        ),
      ),
    )
    .sort();
}

test("Data lab merge and reshape projects open and run in Console", () => {
  const sources = mergeScenario("orders");
  const merged = mergeData(sources.master, sources.using, {
    keys: sources.keys,
    type: sources.type,
    keep: "all",
    overlap: "master",
  });
  const merge = runProject(dataConsoleProjectBytes("merge", sources, merged));
  assert.equal(merge.run.memory.observations, merged.data.rows.length);
  assert.ok(
    merge.project.files.some((file) => file.name === "workspace-result.csv"),
  );
  const source = reshapeScenario({ direction: "long", issue: "none" });
  const shaped = reshapeData(source, {
    direction: "long",
    i: ["id"],
    j: "term",
    stubs: ["score", "hours"],
  });
  const reshape = runProject(
    dataConsoleProjectBytes("reshape", source, shaped),
  );
  assert.equal(reshape.run.memory.observations, shaped.data.rows.length);
});

test("every successful Data reference operation reproduces its displayed rows in Console", () => {
  for (const entry of dataReferenceCases()) {
    let result;
    try {
      result =
        entry.mode === "merge"
          ? mergeData(entry.sources.master, entry.sources.using, entry.options)
          : reshapeData(entry.sources, entry.options);
    } catch {
      continue;
    }
    const { session } = runProject(
      dataConsoleProjectBytes(entry.mode, entry.sources, result),
    );
    const exported = session.readFile("native-result.csv");
    assert.ok(exported?.text, entry.id);
    assert.deepEqual(
      normalizedCSV(exported.text),
      normalizedCSV(toCSV(result.data)),
      entry.id,
    );
  }
});

test("Inference lab project opens the exact selected sample and runs three covariance choices", () => {
  const sample = inferenceSample(
    { groups: 6, perGroup: 30, errorICC: 0.6, xICC: 0.7 },
    7,
  );
  const { project, run } = runProject(inferenceConsoleProjectBytes(sample));
  assert.equal(run.memory.observations, sample.n);
  assert.deepEqual(
    JSON.parse(
      new TextDecoder().decode(
        project.files.find((f) => f.name === "settings.json").data,
      ),
    ).sampleNumber,
    8,
  );
  const fit = run.memory.modelAudit.models.find(
    (model) => model.command === "regress",
  );
  assert.ok(fit);
  const slope = fit.coefficients.find((term) => term.term === "x");
  assert.ok(Math.abs(slope.estimate - sample.b) < 1e-10);
  assert.ok(Math.abs(slope.standardError - sample.methods.cluster.se) < 1e-10);
  assert.match(project.scripts[0].text, /regress y x, vce\(robust\)/);
  assert.match(project.scripts[0].text, /regress y x, vce\(cluster cluster\)/);
  for (const [method, command] of [
    ["conventional", "regress y x"],
    ["hc1", "regress y x, vce(robust)"],
    ["cluster", "regress y x, vce(cluster cluster)"],
  ]) {
    const session = createConsoleSession();
    session.addFile(
      "inference-sample.csv",
      project.files.find((f) => f.name === "inference-sample.csv").data,
    );
    assert.equal(
      session.run(
        'import delimited using "inference-sample.csv", clear asdouble',
      ).rc,
      0,
    );
    const result = session.run(command);
    assert.equal(result.rc, 0, method);
    const slope = result.memory.modelAudit.models[0].coefficients.find(
      (term) => term.term === "x",
    );
    assert.ok(Math.abs(slope.estimate - sample.b) < 1e-10, method);
    assert.ok(
      Math.abs(slope.standardError - sample.methods[method].se) < 1e-10,
      method,
    );
  }
});
