import assert from "node:assert/strict";
import test from "node:test";
import {
  compareMapFits,
  fitFromMemory,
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
