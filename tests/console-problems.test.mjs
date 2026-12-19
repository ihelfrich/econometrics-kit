import test from "node:test";
import assert from "node:assert/strict";
import { createConsoleSession } from "../src/console-session.js";
import { PROBLEMS, PROBLEM_SETS } from "../src/console-problems/index.js";
import { problemErrors } from "../src/console-problems/schema.js";
import {
  answerPart,
  checkPart,
  referenceFor,
  solutionThrough,
} from "../src/console-problems/evaluate.js";
import { LIBRARY } from "../src/console-datasets.js";

// Every problem must hold together: its solution runs, a session that ran
// the solution passes every check and answers every question, and a
// session that ran only the starter does not.

test("problem ids are unique and each problem sits in its set", () => {
  const ids = PROBLEMS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const set of PROBLEM_SETS)
    for (const p of set.problems) assert.equal(p.set, set.id, p.id);
});

for (const problem of PROBLEMS)
  test(`Console problem "${problem.id}" is consistent`, () => {
    assert.deepEqual(problemErrors(problem), []);
    assert.ok(LIBRARY[problem.dataset], `unknown dataset ${problem.dataset}`);
    assert.ok(
      problem.starter.includes("____"),
      "the starter leaves blanks for the student",
    );
    problem.parts.forEach((part, i) => {
      const reference = referenceFor(problem, i);
      assert.equal(reference.rc, 0, `part ${part.id}: ${reference.error}`);
      for (const [j, fact] of reference.checks.entries()) {
        const check = part.checks[j];
        assert.ok(
          !("value" in fact) || fact.value !== null,
          `part ${part.id} check ${check.id}: the solution gives no value for ${check.expr ?? check.if}`,
        );
        assert.ok(
          !("text" in fact) || fact.text !== null,
          `part ${part.id} check ${check.id}: the solution gives no text for ${check.expr}`,
        );
      }

      // A session that ran the solution through this part passes.
      const solved = createConsoleSession();
      solved.reset("");
      assert.equal(solved.run(solutionThrough(problem, i)).rc, 0);
      const verdict = checkPart(solved, problem, i);
      assert.ok(
        verdict.passed,
        `part ${part.id}: ${verdict.results
          .filter((r) => !r.passed)
          .map((r) => r.id)
          .join(", ")} fail on the worked solution`,
      );

      // Its question can be answered from that session, at the precision asked.
      const q = part.question;
      if (q?.kind === "number") {
        assert.ok(
          reference.answer !== null,
          `part ${part.id}: the question's expr gives no number`,
        );
        const shown = reference.answer.toFixed(q.decimals ?? 2);
        assert.ok(
          answerPart(problem, i, shown).passed,
          `part ${part.id}: ${shown}`,
        );
        const wrong = reference.answer + 10 ** -(q.decimals ?? 2) * 7 + 1;
        assert.equal(
          answerPart(problem, i, wrong.toFixed(q.decimals ?? 2)).passed,
          false,
          `part ${part.id}: a distant answer passes`,
        );
        assert.equal(answerPart(problem, i, "1/2").passed, false);
        for (const [k, value] of reference.mistakes.entries())
          assert.ok(
            value !== null &&
              Math.abs(value - reference.answer) >
                0.5 * 10 ** -(q.decimals ?? 2),
            `part ${part.id}: mistake ${k} is missing or equals the answer`,
          );
      } else if (q?.kind === "choice") {
        q.answers.forEach((_, k) =>
          assert.equal(answerPart(problem, i, k).passed, k === q.correct),
        );
      }
    });

    // The starter alone, blanks removed, leaves at least one check failing
    // in every part: the student has work to do.
    const fresh = createConsoleSession();
    fresh.reset("");
    fresh.run(problem.starter.replaceAll("____", ""));
    problem.parts.forEach((part, i) =>
      assert.equal(
        checkPart(fresh, problem, i).passed,
        false,
        `part ${part.id} passes without any work`,
      ),
    );
  });
