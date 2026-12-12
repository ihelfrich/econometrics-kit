import assert from "node:assert/strict";
import test from "node:test";
import { createConsoleSession } from "../src/console-session.js";

test("stored model comparison uses fit-time observation identities after sorting", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 6
generate x = _n
generate y = 2 * x
quietly regress y x if x <= 4
estimates store early
gsort -x
quietly regress y x if x >= 3
estimates store late`);
  assert.equal(result.rc, 0);
  const audit = result.memory.modelAudit;
  assert.deepEqual(
    audit.models.map((model) => [model.name, model.observations]),
    [
      ["early", 4],
      ["late", 4],
    ],
  );
  assert.deepEqual(audit.comparisons, [
    {
      a: "early",
      b: "late",
      overlap: 2,
      onlyA: 2,
      onlyB: 2,
    },
  ]);
  const changed = consoleSession.run("replace y = y + 1");
  assert.equal(changed.rc, 0);
  assert.deepEqual(changed.memory.modelAudit.comparisons, audit.comparisons);
});

test("separate datasets never acquire false shared sample identities", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 4
generate x = _n
generate y = x
quietly regress y x
estimates store before
clear
set obs 4
generate x = _n
generate y = x
quietly regress y x
estimates store after`);
  assert.equal(result.rc, 0);
  assert.equal(result.memory.modelAudit.comparisons[0].overlap, 0);
});

test("the audit identifies the requested cluster variable", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 12
generate group = ceil(_n / 3)
generate x = _n
generate y = 1 + x + group
quietly regress y x, vce(cluster group)`);
  assert.equal(result.rc, 0);
  assert.equal(
    result.memory.modelAudit.models[0].covariance,
    "clustered by group",
  );
});
