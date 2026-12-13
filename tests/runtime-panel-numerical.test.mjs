import assert from "node:assert/strict";
import test from "node:test";
import { Session } from "../src/runtime/session.js";
import { modelAudit } from "../src/console-model-audit.js";

test("near-collinear weighted FE slopes agree with an independent R QR fit", () => {
  const session = new Session();
  const result = session.run(`clear
set obs 240
generate id = ceil(_n/6)
generate t = mod(_n-1,6)+1
generate double x = t + sin(_n)
generate double z = x + 1e-5*cos(2*_n)
generate double y = 1 + 0.5*x - 0.3*z + id/5 + sin(3*_n)
generate w = 1 + mod(id,3)
xtset id t
quietly xtreg y x z [aw=w], fe
estimates store narrow`);
  assert.equal(result.rc, 0);
  const fit = session.estimates;
  // Reproduce with tests/fixtures/panel-near-collinear-reference.R.
  assert.ok(Math.abs(fit.b[0] - -255.89481075310573) < 1e-6);
  assert.ok(Math.abs(fit.b[1] - 256.08719972403702) < 1e-6);
  assert.ok(Math.abs(Math.sqrt(fit.V[0][0]) - 7112.093545795695) < 1e-6);
  assert.ok(Math.abs(Math.sqrt(fit.V[1][1]) - 7112.094335110754) < 1e-6);
  assert.equal(fit.numericalSolve, "reorthogonalized QR");
  const audit = modelAudit(session).models.find(
    (model) => model.name === "narrow",
  );
  assert.match(
    audit.warnings.join(" "),
    /Very little conditional within-panel variation/,
  );
  for (const [term, raw, conditional, share] of [
    ["x", 1.871471179695229, 7.055238802594678e-6, 1.4212063831526143e-11],
    ["z", 1.8714709719954565, 7.055238019486669e-6, 1.421206383111158e-11],
  ]) {
    const held = audit.withinVariation.find((entry) => entry.term === term);
    assert.ok(Math.abs(held.rawWithinRms - raw) < 1e-10);
    assert.ok(Math.abs(held.conditionalWithinRms - conditional) < 1e-10);
    assert.ok(Math.abs(held.retainedShare - share) < 1e-14);
  }
  const earlier = structuredClone(audit);
  assert.equal(session.run("replace y = y + 4 if id == 1\ngsort -t").rc, 0);
  assert.deepEqual(
    modelAudit(session).models.find((model) => model.name === "narrow"),
    earlier,
  );
});

test("clustered uncertainty stays stable for nearly collinear weighted FE slopes", () => {
  const session = new Session();
  const result = session.run(`clear
set obs 240
generate id = ceil(_n/6)
generate t = mod(_n-1,6)+1
generate double x = t + sin(_n)
generate double z = x + 1e-5*cos(2*_n)
generate double y = 1 + 0.5*x - 0.3*z + id/5 + sin(3*_n)
generate w = 1 + mod(id,3)
xtset id t
quietly xtreg y x z [aw=w], fe vce(cluster id)`);
  assert.equal(result.rc, 0);
  const fit = session.estimates;
  assert.equal(fit.numericalSolve, "reorthogonalized QR");
  assert.equal(fit.clusters, 40);
  // R computes cluster scores in QR coordinates, then the same documented
  // finite-sample factor: C/(C-1) * (N-1)/(N-K-1).
  assert.ok(Math.abs(Math.sqrt(fit.V[0][0]) - 2299.5240616580822) < 1e-6);
  assert.ok(Math.abs(Math.sqrt(fit.V[1][1]) - 2299.5256384632662) < 1e-6);
  assert.ok(
    fit.warnings.some((message) => message.includes("Very little conditional")),
  );
});
