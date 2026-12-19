import test from "node:test";
import assert from "node:assert/strict";
import { createConsoleSession } from "../src/console-session.js";
import { KNOWN_TRUTH_PROBLEMS } from "../src/console-problems/sets/known-truth.js";
import { asker, solutionThrough } from "../src/console-problems/evaluate.js";

// Every known-truth problem asks the learner to commit to at least one
// prediction, and each prediction can be set beside what the worked
// solution's data give.
for (const problem of KNOWN_TRUTH_PROBLEMS)
  test(`predictions in "${problem.id}" are well formed`, () => {
    const predicted = problem.parts.filter((part) => part.predict);
    assert.ok(predicted.length > 0, "at least one part has a prediction");
    problem.parts.forEach((part, i) => {
      const p = part.predict;
      if (!p) return;
      assert.ok(p.prompt?.trim(), `part ${part.id}: prompt`);
      assert.ok(p.reveal?.length > 40, `part ${part.id}: reveal`);
      if (p.kind === "choice") {
        assert.ok(Array.isArray(p.answers) && p.answers.length >= 2);
        assert.ok(Number.isInteger(p.correct) && p.answers[p.correct]);
      } else {
        assert.equal(p.kind, "number", `part ${part.id}: kind`);
        assert.ok(Number.isInteger(p.decimals), `part ${part.id}: decimals`);
        const session = createConsoleSession();
        session.reset("");
        assert.equal(session.run(solutionThrough(problem, i)).rc, 0);
        assert.notEqual(
          asker(session).number(p.expr),
          null,
          `part ${part.id}: ${p.expr} gives no number`,
        );
      }
    });
  });
