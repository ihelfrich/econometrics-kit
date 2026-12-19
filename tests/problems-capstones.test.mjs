import test from "node:test";
import assert from "node:assert/strict";
import { createConsoleSession } from "../src/console-session.js";
import { CAPSTONES_PROBLEMS } from "../src/console-problems/sets/capstones.js";
import { asker, solutionThrough } from "../src/console-problems/evaluate.js";

// The investigations follow a contract beyond the general problem shape:
// they open by committing to an estimand, carry at least two predictions,
// and end with a choice among licensed claims. A choice prediction is only
// useful if its marked answer is true of the reference run, so each one is
// recomputed here from the worked solution rather than trusted.

const values = new Map();
/** The value of a display expression after the worked solution through a part. */
function at(problem, partId, expr) {
  const index = problem.parts.findIndex((part) => part.id === partId);
  const key = `${problem.id}#${index}`;
  if (!values.has(key)) {
    const session = createConsoleSession();
    session.reset("");
    assert.equal(session.run(solutionThrough(problem, index)).rc, 0);
    values.set(key, asker(session));
  }
  const value = values.get(key).number(expr);
  assert.ok(value !== null, `${problem.id} part ${partId}: ${expr}`);
  return value;
}

// For each choice prediction, the index of the answer the data support.
const TRUTH = {
  "capstone-tutoring-lottery": {
    c: (v) => {
      const ratio = v("c", "_se[treated]") / v("c", "scalar(se_raw)");
      return ratio < 2 / 3
        ? 0
        : Math.abs(ratio - 1) < 0.1
          ? 1
          : ratio > 1
            ? 2
            : -1;
    },
    d: (v) => {
      const ratio = v("d", "scalar(se_school)") / v("c", "_se[treated]");
      return ratio >= 1.5 ? 0 : ratio <= 0.5 ? 2 : 1;
    },
    e: (v) => {
      const ratio = v("e", "_se[1.treated#1.female]") / v("c", "_se[treated]");
      return ratio > 1.1 ? 2 : ratio < 0.9 ? 0 : 1;
    },
  },
  "capstone-returns-to-schooling": {
    b: (v) => {
      const b = v("b", "_b[education]");
      return b > 0.085 ? 0 : b < 0.065 ? 2 : 1;
    },
    c: (v) => {
      const F = v("c", "r(F)");
      return F < 10 ? 0 : F < 30 ? 1 : 2;
    },
    d: (v) => {
      const ratio = v("d", "_se[education]") / v("b", "_se[education]");
      return ratio < 1.5 ? 0 : ratio < 4 ? 1 : 2;
    },
    e: (v) => (v("e", "r(p_regF)") < 0.05 ? 0 : 1),
    f: (v) => {
      const before = v("f", "scalar(b_ols)");
      const after = v("f", "scalar(b_ols2)");
      if (Math.abs(after - before) < 0.002) return 1;
      return Math.abs(after - 0.075) < Math.abs(before - 0.075) ? 0 : 2;
    },
  },
  "capstone-firm-policy-trends": {
    b: (v) => {
      const fe = v("b", "_b[policy]");
      return Math.abs(fe - 0.09) < 0.03 ? 0 : fe > 0.12 ? 1 : 2;
    },
    d: (v) =>
      v("d", "2 * ttail(e(df_r), abs(_b[trend16] / _se[trend16]))") < 0.05
        ? 0
        : 1,
    e: (v) =>
      Math.abs(v("e", "scalar(b_never)") - v("e", "_b[policy]")) >
      v("e", "_se[policy]")
        ? 0
        : 1,
  },
  "capstone-records-against-trial": {
    c: (v) => {
      const naive = v("c", "scalar(b_naive)");
      return naive > 0 ? 2 : naive < -6 ? 0 : 1;
    },
    e: (v) =>
      Math.abs(v("e", "scalar(bench)") - v("d", "_b[treated]")) <
      v("d", "_se[treated]")
        ? 0
        : 1,
    f: (v) => (v("f", "_se[treated]") > v("d", "_se[treated]") ? 1 : 0),
  },
};

for (const problem of CAPSTONES_PROBLEMS)
  test(`investigation "${problem.id}" keeps the contract`, () => {
    const { parts } = problem;
    assert.ok(parts.length >= 6 && parts.length <= 8, "6 to 8 parts");
    assert.ok(
      problem.minutes >= 45 && problem.minutes <= 75,
      "45 to 75 minutes",
    );
    assert.notEqual(problem.level, "Introductory");
    assert.equal(
      parts[0].question?.kind,
      "choice",
      "part a commits to an estimand",
    );
    const last = parts.at(-1).question;
    assert.equal(
      last?.kind,
      "choice",
      "the last part asks for a licensed claim",
    );
    assert.ok(
      last.answers.length >= 5,
      "the claim question offers the five kinds of claim",
    );
    const predicted = parts.filter((part) => part.predict);
    assert.ok(predicted.length >= 2, "at least two predictions");
    const v = (partId, expr) => at(problem, partId, expr);
    for (const part of predicted) {
      const p = part.predict;
      assert.ok(
        p.prompt?.trim() && p.reveal?.trim(),
        `part ${part.id}: prompt and reveal`,
      );
      if (p.kind === "number") {
        assert.ok(Number.isInteger(p.decimals), `part ${part.id}: decimals`);
        v(part.id, p.expr);
      } else {
        assert.equal(p.kind, "choice", `part ${part.id}: predict kind`);
        const truth = TRUTH[problem.id]?.[part.id];
        assert.ok(truth, `part ${part.id}: no truth rule for its prediction`);
        assert.equal(
          truth(v),
          p.correct,
          `part ${part.id}: marked prediction is not what the data give`,
        );
      }
    }
  });
