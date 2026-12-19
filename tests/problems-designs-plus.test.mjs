import test from "node:test";
import assert from "node:assert/strict";
import { createConsoleSession } from "../src/console-session.js";
import { DESIGNS_PLUS_PROBLEMS } from "../src/console-problems/sets/designs-plus.js";
import { asker, solutionThrough } from "../src/console-problems/evaluate.js";

// The set's prose quotes numbers from the worked solutions, and its
// predictions name a correct answer. Both are claims about the reference
// run, so they are checked here against it: if the runtime's draws or an
// estimator change, the prose has to change with them.

const byId = Object.fromEntries(DESIGNS_PLUS_PROBLEMS.map((p) => [p.id, p]));

/** A session that has run the worked solution through a part. */
function through(problemId, partId) {
  const problem = byId[problemId];
  const index = problem.parts.findIndex((p) => p.id === partId);
  const session = createConsoleSession();
  session.reset("");
  const ran = session.run(solutionThrough(problem, index));
  assert.equal(ran.rc, 0, `${problemId} ${partId} does not run`);
  return { session, ask: asker(session), part: problem.parts[index] };
}

const near = (value, target, tol, what) =>
  assert.ok(
    value !== null && Math.abs(value - target) <= tol,
    `${what}: ${value} is not within ${tol} of ${target}`,
  );

// Each entry: problem, part, quoted facts [expression, value, tolerance],
// and for a choice prediction a check that its correct answer is true.
const FACTS = [
  {
    problem: "designs-weighting-training",
    part: "a",
    facts: [
      ["scalar(naive)", 1.5, 0.005],
      ["_se[train]", 0.87, 0.005],
    ],
    predict: (ask) => ask.number("scalar(naive)") < 4 - 1,
  },
  {
    problem: "designs-weighting-training",
    part: "b",
    facts: [
      ["scalar(wmax)", 35.0, 0.05],
      ["1/scalar(wmax)", 0.029, 0.0005],
    ],
  },
  {
    problem: "designs-weighting-training",
    part: "c",
    facts: [
      ["scalar(b_ra)", 6.37, 0.005],
      ["_se[ATE:r1vs0.train]", 0.63, 0.005],
    ],
  },
  {
    problem: "designs-weighting-training",
    part: "d",
    facts: [
      ["scalar(b_ipw)", 5.94, 0.005],
      ["scalar(b_aipw)", 6.2, 0.005],
    ],
    // Both land within one standard error of RA (0.63).
    predict: (ask) =>
      Math.abs(ask.number("scalar(b_ipw)") - ask.number("scalar(b_ra)")) <
        0.63 &&
      Math.abs(ask.number("scalar(b_aipw)") - ask.number("scalar(b_ra)")) <
        0.63,
  },
  {
    problem: "designs-weighting-training",
    part: "e",
    facts: [
      ["scalar(b_full)", 4.02, 0.005],
      ["scalar(b_aipw) - scalar(b_full)", 2.19, 0.005],
    ],
    predict: (ask) =>
      ask.number("scalar(b_full)") < ask.number("scalar(b_aipw)") - 1,
  },
  {
    problem: "designs-rd-scholarship",
    part: "a",
    facts: [
      ["scalar(b_raw)", -0.13, 0.0005],
      ["scalar(b_full)", -0.006, 0.0005],
    ],
    predict: (ask) =>
      Math.abs(ask.number("scalar(b_raw)") - ask.number("scalar(b_full)")) >
      0.05,
  },
  {
    problem: "designs-rd-scholarship",
    part: "b",
    facts: [
      ["scalar(b10)", 0.24, 0.005],
      ["scalar(se10)", 0.077, 0.0005],
      ["scalar(b5)", 0.34, 0.005],
      ["scalar(se5)", 0.105, 0.0005],
      ["e(N)", 184, 0],
    ],
    predict: (ask) => ask.number("scalar(se5)") > ask.number("scalar(se10)"),
  },
  {
    problem: "designs-rd-scholarship",
    part: "c",
    facts: [
      ["scalar(b_placebo)", -0.03, 0.005],
      ["_se[1.fake]", 0.078, 0.0005],
    ],
  },
  {
    problem: "designs-rd-scholarship",
    part: "d",
    facts: [["scalar(far)", 0.04, 0.005]],
  },
  {
    problem: "designs-did-by-hand",
    part: "a",
    facts: [
      ["scalar(cross)", -5.93, 0.005],
      ["scalar(ba)", 4.65, 0.005],
      ["scalar(did)", 2.7, 0.005],
      ["scalar(m10) - scalar(m00)", -8.63, 0.005],
    ],
    predict: (ask) => ask.number("scalar(cross)") < 0,
  },
  {
    problem: "designs-did-by-hand",
    part: "b",
    facts: [["_se[1.treat#1.post]", 0.68, 0.005]],
  },
  {
    problem: "designs-did-by-hand",
    part: "c",
    facts: [
      ["scalar(did_low)", 3.06, 0.005],
      ["_se[1.low#1.post]", 0.69, 0.005],
    ],
    predict: (ask) => ask.number("scalar(did_low)") > 1.5,
  },
  {
    problem: "designs-did-by-hand",
    part: "d",
    facts: [
      ["scalar(b_lag)", -1.49, 0.005],
      ["_se[1.treat]", 0.81, 0.005],
      ["_b[pre]", -0.49, 0.005],
    ],
    predict: (ask) => ask.number("scalar(b_lag)") < 3 - 1.5,
  },
  {
    problem: "designs-event-study",
    part: "b",
    facts: [
      ["scalar(pooled)", 2.0, 0.005],
      ["_se[treat_post]", 0.168, 0.0005],
    ],
  },
  {
    problem: "designs-event-study",
    part: "c",
    facts: [
      ["r(p)", 0.835, 0.0005],
      ["_b[lag0]", 1.04, 0.005],
      ["_b[lag4]", 3.17, 0.005],
    ],
  },
  {
    problem: "designs-event-study",
    part: "d",
    facts: [
      ["scalar(pooled_b)", 2.0, 0.005],
      ["scalar(pooled_b) - scalar(pooled)", 0, 1e-6],
      ["_b[lead5]", -1.36, 0.005],
      ["_b[lag4]", 2.17, 0.005],
      ["r(p)", 0.012, 0.0005],
    ],
    predict: (ask) =>
      Math.abs(ask.number("scalar(pooled_b)") - ask.number("scalar(pooled)")) <
      1e-6,
  },
  {
    problem: "designs-event-study",
    part: "e",
    facts: [
      ["_b[trend]", 0.35, 0.005],
      ["_b[lag0]", 0.1, 0.005],
      ["_b[lag4]", 0.4, 0.005],
    ],
  },
  {
    problem: "designs-panel-fe-re-known",
    part: "a",
    facts: [
      ["scalar(r_c)", 0.76, 0.005],
      ["scalar(b_pool)", 3.67, 0.005],
      ["_se[hours_c]", 0.089, 0.0005],
    ],
    predict: (ask) => ask.number("scalar(b_pool)") > 3,
  },
  {
    problem: "designs-panel-fe-re-known",
    part: "b",
    facts: [
      ["scalar(b_fe)", 2.028, 0.0005],
      ["scalar(se_fe)", 0.0882, 0.00005],
    ],
    predict: (ask) =>
      Math.abs(ask.number("scalar(b_fd) - scalar(b_fe)")) < 1e-6 &&
      Math.abs(ask.number("scalar(se_fd) - scalar(se_fe)")) < 1e-6,
  },
  {
    problem: "designs-panel-fe-re-known",
    part: "c",
    facts: [
      ["scalar(se_fe_a)", 0.057, 0.0005],
      ["scalar(se_re_a)", 0.054, 0.0005],
      ["r(p)", 0.806, 0.0005],
    ],
    predict: (ask) =>
      ask.number("scalar(se_re_a)") < ask.number("scalar(se_fe_a)"),
  },
  {
    problem: "designs-panel-fe-re-known",
    part: "d",
    facts: [
      ["scalar(b_re_c)", 3.11, 0.005],
      ["r(chi2)", 517, 0.5],
    ],
    predict: (ask) =>
      ask.number("scalar(b_re_c)") > 2.1 && ask.number("scalar(b_re_c)") < 3.6,
  },
];

for (const entry of FACTS)
  test(`${entry.problem} part ${entry.part}: quoted numbers and prediction`, () => {
    const { ask, part } = through(entry.problem, entry.part);
    for (const [expr, value, tol] of entry.facts)
      near(ask.number(expr), value, tol, `${entry.part} ${expr}`);
    if (part.predict?.kind === "choice") {
      assert.ok(
        entry.predict,
        `part ${part.id} has no check of its prediction`,
      );
      assert.ok(
        entry.predict(ask),
        `part ${part.id}: the prediction's answer is false`,
      );
    }
  });

test("every problem in the set asks for at least one prediction", () => {
  for (const problem of DESIGNS_PLUS_PROBLEMS) {
    assert.ok(
      problem.parts.some((p) => p.predict),
      `${problem.id} has no prediction`,
    );
    for (const part of problem.parts.filter((p) => p.predict)) {
      const pr = part.predict;
      assert.ok(pr.prompt && pr.reveal, `${problem.id} ${part.id}`);
      if (pr.kind === "choice")
        assert.ok(pr.answers?.[pr.correct], `${problem.id} ${part.id}`);
      else {
        assert.equal(pr.kind, "number");
        const { ask } = through(problem.id, part.id);
        assert.notEqual(ask.number(pr.expr), null, `${problem.id} ${part.id}`);
      }
    }
  }
});
