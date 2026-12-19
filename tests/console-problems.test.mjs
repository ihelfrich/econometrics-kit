import test from "node:test";
import assert from "node:assert/strict";
import { createConsoleSession } from "../src/console-session.js";
import { PROBLEMS, PROBLEM_SETS } from "../src/console-problems/index.js";
import { problemErrors } from "../src/console-problems/schema.js";
import {
  answerPart,
  checkPart,
  predictionOutcome,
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

// Students run the whole do-file and then check earlier parts, after later
// models have replaced e() and r(). Checks given the do-file run it through
// the part in a fresh session, so every part of a complete do-file passes,
// whatever ran last in the live session.
for (const problem of PROBLEMS)
  test(`each part of "${problem.id}" passes in a complete do-file`, () => {
    const complete = problem.parts
      .map((part) => `* Part ${part.id}: ${part.title}\n${part.solution}`)
      .join("\n\n");
    const live = createConsoleSession();
    live.reset("");
    live.run(complete);
    problem.parts.forEach((part, i) => {
      const verdict = checkPart(live, problem, i, { source: complete });
      assert.ok(verdict.replayed, `part ${part.id} was not replayed`);
      assert.equal(verdict.stopped, null, `part ${part.id} stopped`);
      assert.ok(
        verdict.passed,
        `part ${part.id}: ${verdict.results
          .filter((r) => !r.passed)
          .map((r) => r.id)
          .join(", ")}`,
      );
      // The starter, as given, does not pass the part.
      assert.equal(
        checkPart(live, problem, i, { source: problem.starter }).passed,
        false,
        `part ${part.id} passes on the starter`,
      );
    });
  });

test("a do-file without part comments is checked in the live session", () => {
  const problem = PROBLEMS[0];
  const live = createConsoleSession();
  live.reset("");
  live.run(solutionThrough(problem, 0));
  const verdict = checkPart(live, problem, 0, {
    source: solutionThrough(problem, 0),
  });
  assert.equal(verdict.replayed, false);
  assert.ok(verdict.passed);
});

test("a do-file that stops inside the part reports where", () => {
  const problem = PROBLEMS[0];
  const verdict = checkPart(createConsoleSession(), problem, 0, {
    source: "* Part a\nsysuse study, clear\nsumarize score\n* Part b\n",
  });
  assert.equal(verdict.passed, false);
  assert.ok(verdict.stopped && verdict.stopped.rc > 0);
});

// Predictions: a part may ask the student to commit to a guess before
// checking. The value it is compared with comes from the reference session,
// and a choice prediction's "correct" must be what the data really show.
const predicted = PROBLEMS.flatMap((problem) =>
  problem.parts
    .map((part, index) => ({ problem, part, index }))
    .filter(({ part }) => part.predict),
);

test("at least five parts ask for a prediction", () => {
  assert.ok(predicted.length >= 5, `only ${predicted.length}`);
  assert.ok(predicted.some(({ part }) => part.predict.kind === "number"));
  assert.ok(predicted.some(({ part }) => part.predict.kind === "choice"));
});

for (const { problem, part, index } of predicted)
  test(`the prediction in "${problem.id}" part ${part.id} is computable and honest`, () => {
    const predict = part.predict;
    const reference = referenceFor(problem, index);
    if (predict.kind === "number") {
      assert.ok(
        Number.isFinite(reference.predict),
        `${predict.expr} gives no number`,
      );
      const exact = reference.predict.toFixed(predict.decimals);
      const hit = predictionOutcome(problem, index, exact);
      assert.equal(hit.matched, true);
      assert.match(hit.message, /^You predicted .+; your data give .+\./);
      assert.ok(hit.message.includes(exact), hit.message);
      assert.equal(hit.reveal, predict.reveal);
      const far = predictionOutcome(
        problem,
        index,
        String(reference.predict * 3 + 10),
      );
      assert.equal(far.matched, false);
    } else {
      if (predict.expr !== undefined)
        assert.equal(
          reference.predict,
          predict.correct,
          `${predict.expr} gives answer ${reference.predict}, but correct is ${predict.correct}`,
        );
      predict.answers.forEach((answer, k) => {
        const outcome = predictionOutcome(problem, index, String(k));
        assert.equal(outcome.matched, k === predict.correct, answer);
        assert.equal(outcome.actual, predict.answers[predict.correct]);
        assert.ok(outcome.message.includes(answer), outcome.message);
      });
    }
    const skipped = predictionOutcome(problem, index, null);
    assert.equal(skipped.matched, false);
    assert.equal(skipped.skipped, true);
    assert.match(skipped.message, /^You skipped the prediction/);
  });

test("a part without a prediction has no outcome", () => {
  const problem = PROBLEMS[0];
  assert.equal(problem.parts[0].predict, undefined);
  assert.equal(predictionOutcome(problem, 0, "1"), null);
});

test("the schema rejects malformed predictions", () => {
  const { problem, index } = predicted[0];
  const withPredict = (predict) => ({
    ...problem,
    parts: problem.parts.map((part, i) =>
      i === index ? { ...part, predict } : part,
    ),
  });
  const reveal = "What the comparison teaches, in a full sentence.";
  const bad = [
    { kind: "choice", prompt: "?", answers: ["only one"], correct: 0, reveal },
    { kind: "choice", prompt: "?", answers: ["a", "b"], correct: 2, reveal },
    { kind: "choice", prompt: "?", answers: ["a", "a"], correct: 0, reveal },
    {
      kind: "choice",
      prompt: "?",
      answers: ["a", "b"],
      correct: 0,
      reveal: "short",
    },
    { kind: "number", prompt: "?", decimals: 2, reveal },
    { kind: "number", prompt: "?", expr: "e(N)", decimals: -1, reveal },
    { kind: "guess", prompt: "?", reveal },
  ];
  for (const predict of bad)
    assert.ok(
      problemErrors(withPredict(predict)).some((e) => /predict/.test(e)),
      JSON.stringify(predict),
    );
  assert.deepEqual(
    problemErrors(
      withPredict({
        kind: "number",
        prompt: "How many?",
        expr: "e(N)",
        decimals: 0,
        reveal,
      }),
    ),
    [],
  );
});

test("stored progress from before predictions still loads", async () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
  };
  try {
    const { PROGRESS_KEY, partRecord, partDone, readProgress, updateProblem } =
      await import("../src/problems-progress.js");
    store.set(
      PROGRESS_KEY,
      JSON.stringify({
        "some-problem": { started: true, parts: { a: { checked: true } } },
      }),
    );
    const entry = readProgress()["some-problem"];
    assert.deepEqual(partRecord(entry, "a"), {
      checked: true,
      answered: false,
      prediction: null,
    });
    assert.equal(partDone({ id: "a" }, entry), true);
    const after = updateProblem("some-problem", (e) => {
      e.parts.b = {
        ...partRecord(e, "b"),
        prediction: { response: "1", skipped: false },
      };
    });
    assert.deepEqual(partRecord(after, "b").prediction, {
      response: "1",
      skipped: false,
    });
    assert.equal(partRecord(after, "a").checked, true);
    // A later check keeps the prediction.
    const checked = updateProblem("some-problem", (e) => {
      e.parts.b = { ...partRecord(e, "b"), checked: true };
    });
    assert.equal(partRecord(checked, "b").prediction.response, "1");
    assert.equal(
      partRecord({ parts: { c: { prediction: { response: {} } } } }, "c")
        .prediction,
      null,
    );
  } finally {
    delete globalThis.localStorage;
  }
});
