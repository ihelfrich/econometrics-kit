import test from "node:test";
import assert from "node:assert/strict";
import { createConsoleSession } from "../src/console-session.js";
import { DEBUGGING_PROBLEMS } from "../src/console-problems/sets/debugging.js";
import { asker, solutionThrough } from "../src/console-problems/evaluate.js";

// The shared tests check that each problem holds together. These check what
// the shared tests cannot: that every prediction's answer is true of the
// reference run, and that each planted fault changes the result it is said
// to change, so the repair is worth making.

const byId = Object.fromEntries(DEBUGGING_PROBLEMS.map((p) => [p.id, p]));

/** A function that evaluates expressions after the solution through a part. */
function after(problemId, partId) {
  const problem = byId[problemId];
  const index = problem.parts.findIndex((part) => part.id === partId);
  const session = createConsoleSession();
  session.reset("");
  assert.equal(session.run(solutionThrough(problem, index)).rc, 0);
  const ask = asker(session);
  return (expr) => {
    const value = ask.number(expr);
    assert.notEqual(value, null, `${problemId} ${partId}: ${expr}`);
    return value;
  };
}

/** The answer a choice prediction marks as correct. */
const predicted = (problemId, partId) => {
  const part = byId[problemId].parts.find((p) => p.id === partId);
  return part.predict.answers[part.predict.correct];
};

test("every debugging problem asks for at least one prediction", () => {
  for (const problem of DEBUGGING_PROBLEMS) {
    const predicts = problem.parts.filter((part) => part.predict);
    assert.ok(predicts.length > 0, problem.id);
    for (const part of predicts) {
      const p = part.predict;
      assert.ok(p.prompt && p.reveal, `${problem.id} ${part.id}`);
      if (p.kind === "choice")
        assert.ok(p.answers?.[p.correct], `${problem.id} ${part.id}`);
      else {
        assert.equal(p.kind, "number");
        after(problem.id, part.id)(p.expr);
      }
    }
  }
});

test("a schooling code flattens the slope and raises the mean", () => {
  const at = after("repair-missing-code", "c");
  assert.ok(at("scalar(mean_fix)") < at("scalar(mean_raw)"));
  assert.ok(at("scalar(b_fix)") > 10 * at("scalar(b_raw)"));
  assert.equal(predicted("repair-missing-code", "c"), "Much steeper");
});

test("force drops the large figures, and restoring them steepens the slope", () => {
  const at = after("repair-string-numbers", "c");
  assert.equal(at("scalar(n_force)"), 19);
  assert.ok(at("scalar(mean_fix)") > at("scalar(mean_force)"));
  assert.ok(at("scalar(b_fix)") > at("scalar(b_force)"));
  assert.equal(predicted("repair-string-numbers", "c"), "Steeper");
});

test("a duplicated key adds rows and inflates the effect", () => {
  assert.ok(after("repair-duplicate-merge-key", "a")("scalar(n_rows)") > 480);
  assert.equal(predicted("repair-duplicate-merge-key", "a"), "More than 480");
  const at = after("repair-duplicate-merge-key", "d");
  assert.ok(at("scalar(b_fix)") < at("scalar(b_dup)"));
  assert.equal(predicted("repair-duplicate-merge-key", "d"), "Fall");
});

test("the sample and the control move the coefficient in opposite directions", () => {
  const at = after("repair-nested-samples", "d");
  assert.ok(at("scalar(b1c)") < at("scalar(b1)"));
  assert.equal(predicted("repair-nested-samples", "c"), "Lower");
  assert.ok(at("scalar(d_control)") > 0);
  assert.equal(predicted("repair-nested-samples", "d"), "Raise it");
  const total = at("scalar(b2)") - at("scalar(b1)");
  assert.ok(
    Math.abs(at("scalar(d_sample)") + at("scalar(d_control)") - total) < 1e-12,
  );
});

test("clustering on the row equals robust; on the school it grows, as do school means", () => {
  const a = after("repair-cluster-unit", "a");
  assert.ok(Math.abs(a("_se[treated]") - a("scalar(se_row)")) < 1e-9);
  assert.equal(predicted("repair-cluster-unit", "a"), "The same");
  const c = after("repair-cluster-unit", "c");
  const seSchool = c("_se[treated]");
  assert.ok(seSchool > 1.5 * c("scalar(se_row)"));
  assert.equal(predicted("repair-cluster-unit", "c"), "Grow");
  const d = after("repair-cluster-unit", "d");
  const seMeans = d("_se[treated]");
  assert.ok(
    Math.abs(seMeans - seSchool) < Math.abs(seMeans - d("scalar(se_row)")),
  );
  assert.equal(predicted("repair-cluster-unit", "d"), "Close to 1.91");
});
