import assert from "node:assert/strict";
import test from "node:test";
import {
  compareMapFits,
  fitFromMemory,
  portableMapFits,
  rowFlow,
  sampleRoute,
  validPortableMapFits,
} from "../src/console-map-evidence.js";
import { build } from "../src/console-map-model.js";
import { createConsoleSession } from "../src/console-session.js";

test("Map accepts only the unstored current fit from a successful model step", () => {
  assert.equal(
    fitFromMemory({ modelAudit: { models: [{ name: "old" }] } }),
    null,
  );
  const fit = { name: "Current", outcome: "y" };
  assert.equal(fitFromMemory({ modelAudit: { models: [fit] } }), fit);
  assert.equal(
    fitFromMemory({ modelAudit: { models: [fit] } }, "regress"),
    null,
  );
  assert.equal(
    fitFromMemory({ modelAudit: { models: [{ name: "Current (unstored)" }] } })
      .name,
    "Current (unstored)",
  );
});

test("Map sample route reconciles fit-time losses and rejects inconsistent counts", () => {
  const fit = {
    sampleAudit: {
      kind: "regress",
      rowsInMemory: 12,
      selectedByCommand: 11,
      completeCases: 9,
      afterCluster: 8,
      afterWeight: 7,
      distinctUsed: 7,
    },
  };
  assert.deepEqual(
    sampleRoute(fit).stages.map(([n]) => n),
    [1, 2, 1, 1],
  );
  fit.sampleAudit.distinctUsed = 6;
  assert.equal(sampleRoute(fit), null);
});

test("Map row flow distinguishes data changes from fit-time sample use", () => {
  assert.equal(
    rowFlow({ observations: 480, root: true }).label,
    "480 rows in memory after this step",
  );
  assert.equal(
    rowFlow({ observations: 468, parentObservations: 480 }).label,
    "468 rows in memory after this step (12 fewer than parent step)",
  );
  assert.equal(rowFlow({ observations: 480, parentObservations: 480 }), null);
  const fit = {
    sampleAudit: {
      kind: "regress",
      rowsInMemory: 480,
      selectedByCommand: 480,
      completeCases: 468,
      afterCluster: 468,
      afterWeight: 468,
      distinctUsed: 468,
    },
  };
  assert.deepEqual(
    rowFlow({ fit, observations: 480, parentObservations: 480 }),
    {
      kind: "fit",
      label: "468 of 480 distinct rows used at fit",
      used: 468,
      total: 480,
    },
  );
  assert.equal(rowFlow({ observations: NaN, root: true }), null);
  assert.equal(rowFlow({ observations: 480, parentObservations: -1 }), null);
  fit.sampleAudit.distinctUsed = 467;
  assert.equal(
    rowFlow({ fit, observations: 480, parentObservations: 480 }),
    null,
  );
});

test("Map comparison uses fit identities and respects coefficient scales", () => {
  const left = {
    sample: new Set([10, 11, 12]),
    outcome: "y",
    coefficientScale: "outcome units",
    covariance: "clustered by school",
    reference: "t(12)",
    weight: null,
    weightExpression: null,
    coefficients: [{ term: "x", status: "estimated", estimate: 2 }],
  };
  const right = {
    ...left,
    sample: new Set([11, 12, 13]),
    covariance: "robust",
    coefficients: [{ term: "x", status: "estimated", estimate: 3 }],
  };
  assert.deepEqual(compareMapFits(left, right).overlap, {
    shared: 2,
    onlyLeft: 1,
    onlyRight: 1,
  });
  assert.equal(compareMapFits(left, right).changes[0].right, 3);
  assert.equal(compareMapFits(left, right).inferenceChanged, true);
  assert.deepEqual(
    compareMapFits(left, { ...right, coefficientScale: "log odds" }).changes,
    [],
  );
});

test("Map comparison carries each fit's intervals and like-for-like fit measures", () => {
  const left = {
    outcome: "y",
    coefficientScale: "outcome units",
    covariance: "clustered",
    clusters: 4,
    reference: "t(3)",
    fit: { rSquared: 0.4, rootMse: 2 },
    coefficients: [
      {
        term: "treatment",
        status: "estimated",
        estimate: 2,
        interval: { lower: 0.5, upper: 3.5 },
      },
    ],
  };
  const right = {
    ...left,
    clusters: 5,
    fit: { rSquared: 0.5, rootMse: null },
    coefficients: [
      {
        term: "treatment",
        status: "estimated",
        estimate: 3,
        interval: { lower: 4, upper: 2 },
      },
    ],
  };
  const compared = compareMapFits(left, right);
  assert.deepEqual(compared.coefficientRows, [
    {
      term: "treatment",
      left: { estimate: 2, interval: { lower: 0.5, upper: 3.5 } },
      right: { estimate: 3, interval: null },
    },
  ]);
  assert.deepEqual(compared.fitMeasures, [
    { key: "rSquared", label: "R²", left: 0.4, right: 0.5 },
  ]);
  assert.equal(compared.inferenceChanged, true);
});

test("portable Map evidence is tied to exact model steps and labels truncated coefficients", () => {
  const map = build([
    "data",
    { dataset: "schools" },
    [
      "model",
      { command: "regress", outcome: "posttest", predictors: "treated" },
    ],
  ]);
  const fit = {
    command: "regress",
    estimator: "regress",
    outcome: "posttest",
    observations: 480,
    covariance: "conventional",
    clusters: null,
    reference: "t(478)",
    weight: null,
    weightExpression: null,
    coefficientScale: "outcome units",
    warnings: Array.from({ length: 25 }, (_, k) => `warning ${k}`),
    fit: null,
    convergence: null,
    sampleAudit: {
      kind: "regress",
      rowsInMemory: 480,
      selectedByCommand: 480,
      completeCases: 480,
      afterCluster: 480,
      afterWeight: 480,
      distinctUsed: 480,
    },
    coefficients: Array.from({ length: 70 }, (_, k) => ({
      term: `x${k}`,
      status: "estimated",
      estimate: k,
      standardError: 1,
      interval: { lower: k - 2, upper: k + 2 },
    })),
  };
  const evidence = portableMapFits(
    map,
    new Map([[2, fit]]),
    new Map([[2, "done"]]),
  );
  assert.equal(evidence[0].fit.coefficientCount, 70);
  assert.equal(evidence[0].fit.coefficients.length, 64);
  assert.equal(evidence[0].fit.warningCount, 25);
  assert.equal(evidence[0].fit.warnings.length, 20);
  assert.equal(validPortableMapFits(evidence, map), true);
  assert.equal(
    portableMapFits(map, new Map([[2, fit]]), new Map([[2, "error"]])).length,
    0,
  );
  assert.equal(
    validPortableMapFits([{ ...evidence[0], mapCommand: "regress y x" }], map),
    false,
  );
  assert.equal(
    validPortableMapFits(
      [{ ...evidence[0], fit: { ...evidence[0].fit, outcome: "other" } }],
      map,
    ),
    false,
  );
  assert.equal(
    validPortableMapFits(
      [
        {
          ...evidence[0],
          fit: {
            ...evidence[0].fit,
            sampleAudit: { ...fit.sampleAudit, distinctUsed: 479 },
          },
        },
      ],
      map,
    ),
    false,
  );
});

test("portable Map evidence accepts a panel route and an IV fit without one", () => {
  for (const example of [
    {
      map: build([
        "data",
        { dataset: "firms" },
        [
          "model",
          {
            command: "xtreg, fe",
            outcome: "sales",
            predictors: "policy",
            extra: "firm year",
            options: "vce(cluster firm)",
          },
        ],
      ]),
      script:
        "sysuse firms, clear\nxtset firm year\nxtreg sales policy, fe vce(cluster firm)",
      route: true,
    },
    {
      map: build([
        "data",
        { dataset: "labor" },
        [
          "model",
          {
            command: "ivregress 2sls",
            outcome: "wage",
            predictors: "experience",
            extra: "education = near_college",
            options: "vce(robust)",
          },
        ],
      ]),
      script:
        "sysuse labor, clear\nivregress 2sls wage experience (education = near_college), vce(robust)",
      route: false,
    },
  ]) {
    const result = createConsoleSession().run(example.script);
    assert.equal(result.rc, 0);
    const id = example.map.steps[1].id;
    const records = portableMapFits(
      example.map,
      new Map([[id, result.memory.modelAudit.models.at(-1)]]),
      new Map([[id, "done"]]),
    );
    assert.equal(validPortableMapFits(records, example.map), true);
    assert.equal(!!sampleRoute(records[0].fit), example.route);
  }
});
