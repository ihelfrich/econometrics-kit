import test from "node:test";
import assert from "node:assert/strict";
import { createDataset } from "../src/datasets.js";
import { PracticeSession } from "../src/engine.js";
import { practiceConsoleProjectBytes } from "../src/practice-console-project-ui.js";
import { readProjectZip } from "../src/console-project.js";
import { createConsoleSession } from "../src/console-session.js";
import { readDta } from "../src/console-dta.js";

test("Practice current data and draft survive a Console project round trip", () => {
  const practice = new PracticeSession("study");
  practice.run("keep if hours >= 4");
  practice.run("generate double twice = 2 * hours");
  assert.equal(practice.data.rows.length, 18);
  const draft = "regress score hours attendance";
  practice.run(draft);
  const practiceFit = practice.model;
  const archive = practiceConsoleProjectBytes({
    currentData: practice.data,
    originalData: createDataset("study"),
    originalFile: "study.csv",
    historyScript:
      'import delimited using "study.csv", clear\nkeep if hours >= 4\ngenerate double twice = 2 * hours\n',
    editorDraft: draft,
    notes: "A saved interpretation",
  });
  const opened = readProjectZip(archive);
  assert.deepEqual(
    opened.scripts.map(({ name }) => name),
    ["main.do", "practice-replay.do", "editor-draft.do"],
  );
  assert.match(
    opened.scripts[0].text,
    /import delimited using "current-data.csv"/,
  );
  assert.match(opened.scripts[2].text, /regress score hours attendance/);
  const consoleSession = createConsoleSession();
  for (const file of opened.files) consoleSession.addFile(file.name, file.data);
  const run = consoleSession.run(opened.scripts[0].text, { doFile: true });
  assert.equal(run.rc, 0, run.output);
  assert.equal(run.memory.observations, practice.data.rows.length);
  assert.equal(run.memory.modelAudit.models.length, 0);
  const refit = consoleSession.run(draft, { doFile: true });
  assert.equal(refit.rc, 0, refit.output);
  const consoleFit = refit.memory.modelAudit.models[0];
  assert.equal(consoleFit.observations, practiceFit.n);
  for (const coefficient of practiceFit.coefficients) {
    const match = consoleFit.coefficients.find(
      (item) => item.term === coefficient.name,
    );
    assert.ok(match, coefficient.name);
    assert.ok(Math.abs(match.estimate - coefficient.b) < 1e-9);
    assert.ok(Math.abs(match.standardError - coefficient.se) < 1e-9);
  }
  const copied = readDta(consoleSession.exportData().bytes);
  for (const column of practice.data.columns) {
    const actual = copied.variables.find(
      (variable) => variable.name === column.name,
    );
    assert.ok(actual, column.name);
    assert.deepEqual(
      Array.from(actual.data, (value) =>
        typeof value === "number" && value > 1e300 ? null : value,
      ),
      practice.data.rows.map((row) => row[column.name]),
      column.name,
    );
  }
  assert.equal(
    new TextDecoder().decode(
      opened.files.find((file) => file.name === "practice-notes.txt").data,
    ),
    "A saved interpretation",
  );
});
