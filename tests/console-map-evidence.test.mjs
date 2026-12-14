import assert from "node:assert/strict";
import test from "node:test";
import {
  compareMapFits,
  fitFromMemory,
  rowFlow,
  sampleRoute,
} from "../src/console-map-evidence.js";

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
