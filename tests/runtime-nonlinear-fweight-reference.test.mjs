// Independent R reference: tests/reference/nonlinear-fweight.R. The reference
// expands the source rows, optimizes each likelihood, and builds an observed-
// information sandwich from the expanded observation scores. The stated
// tolerance allows the reference's numerical Hessian error, not a change in
// the covariance convention.
import assert from "node:assert/strict";
import test from "node:test";
import { Session } from "../src/runtime/session.js";

const SETUP = `clear
set obs 24
generate double x = (_n-12)/6
generate byte y = mod(_n*7+floor(_n/3),5)<2
generate int c = mod(_n*3+floor(_n/4),5)
generate byte w = 1+mod(_n,4)`;

const REFERENCE = [
  {
    kind: "logit",
    outcome: "y",
    b: [0.09634861254803402, -0.48327529046600504],
    se: [0.21612675661985456, 0.2684251833238255],
  },
  {
    kind: "probit",
    outcome: "y",
    b: [0.06136187900741904, -0.301764217067893],
    se: [0.13778455371727533, 0.16613065815570432],
  },
  {
    kind: "poisson",
    outcome: "c",
    b: [-0.054509229677207546, 0.7593599462646455],
    se: [0.07537914808134159, 0.08624154317886383],
  },
];

function fit(setup, command) {
  const session = new Session();
  assert.equal(session.run(setup).rc, 0);
  const result = session.run(command);
  assert.equal(result.rc, 0, command);
  return session;
}

function close(actual, expected, relative = 1e-6) {
  assert.ok(
    Math.abs(actual - expected) <=
      relative * Math.max(1e-30, Math.abs(expected)),
    `${actual} differs from ${expected}`,
  );
}

for (const { kind, outcome, b, se } of REFERENCE)
  test(`${kind} frequency-weighted robust inference agrees with expanded R likelihood`, () => {
    const command = `${kind} ${outcome} x, vce(robust) nolog`;
    const weighted = fit(
      SETUP,
      `${kind} ${outcome} x [fw=w], vce(robust) nolog`,
    );
    const expanded = fit(`${SETUP}\nexpand w`, command);
    assert.equal(weighted.results.e.N, 60);
    assert.equal(expanded.results.e.N, 60);
    assert.deepEqual(weighted.estimates.names, ["x", "_cons"]);
    for (let j = 0; j < b.length; j++) {
      close(weighted.estimates.b[j], b[j]);
      close(Math.sqrt(weighted.estimates.V[j][j]), se[j]);
      close(weighted.estimates.b[j], expanded.estimates.b[j], 1e-10);
      for (let k = 0; k < b.length; k++)
        close(weighted.estimates.V[j][k], expanded.estimates.V[j][k], 1e-10);
    }
  });

test("large frequency counts preserve the robust covariance scaling", () => {
  const scale = 1e9;
  for (const { kind, outcome } of REFERENCE) {
    const command = `${kind} ${outcome} x [fw=w], vce(robust) nolog`;
    const small = fit(SETUP, command);
    const large = fit(`${SETUP}\nreplace w = w*${scale}`, command);
    assert.equal(large.results.e.N, 60 * scale);
    const correction =
      (60 * scale) / (60 * scale - 1) / (60 / (60 - 1)) / scale;
    for (let j = 0; j < 2; j++) {
      close(large.estimates.b[j], small.estimates.b[j], 1e-8);
      for (let k = 0; k < 2; k++)
        close(
          large.estimates.V[j][k],
          small.estimates.V[j][k] * correction,
          1e-8,
        );
    }
  }
});
