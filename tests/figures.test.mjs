import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { FIGURES, figureById } from "../src/figures/index.js";
import {
  cooksDistance,
  fitWithout,
  histogram,
  hoursPopulation,
  leverage,
  leveragePoints,
  mean,
  olsFit,
  populationSD,
  runningMoments,
  sampleMeans,
  sampleSD,
  slopeShift,
} from "../src/figures/math.js";
import { fmt, niceTicks } from "../src/figures/support.js";
import {
  POPULATION_SEED,
  REPLICATIONS,
  SAMPLING_SEED,
} from "../src/figures/sampling-se.js";
import { LEVERAGE_SEED } from "../src/figures/leverage-drag.js";

const IDS = [
  "sampling-se",
  "ci-coverage",
  "scrub-t",
  "leverage-drag",
  "fwl-panels",
  "ovb-sliders",
  "attenuation",
  "logit-curve",
  "did-rd-pictures",
  "weak-iv",
];
const close = (actual, expected, tolerance = 1e-9, label = "") =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label} ${actual} is not within ${tolerance} of ${expected}`,
  );

test("the registry holds exactly the ten figures, each in its own file", () => {
  assert.deepEqual(
    FIGURES.map((f) => f.id),
    IDS,
  );
  for (const id of IDS) {
    assert.ok(fs.existsSync(`src/figures/${id}.js`), id);
    assert.equal(figureById(id).id, id);
  }
  assert.equal(figureById("no-such-figure"), null);
});

test("every figure module honours the contract", () => {
  for (const figure of FIGURES) {
    assert.equal(typeof figure.id, "string");
    assert.ok(figure.title.length > 5, figure.id);
    assert.ok(Number.isInteger(figure.stage), figure.id);
    assert.ok(figure.stage >= 0 && figure.stage <= 7, figure.id);
    // One sentence: a capital letter, no inner full stop, a full stop at the end.
    assert.match(figure.summary, /^[A-Z][^.!?]*\.$/, figure.id);
    assert.equal(typeof figure.mount, "function", figure.id);
  }
  const stages = Object.fromEntries(FIGURES.map((f) => [f.id, f.stage]));
  assert.deepEqual(stages, {
    "sampling-se": 1,
    "ci-coverage": 1,
    "scrub-t": 1,
    "leverage-drag": 2,
    "fwl-panels": 2,
    "ovb-sliders": 4,
    attenuation: 4,
    "logit-curve": 3,
    "did-rd-pictures": 5,
    "weak-iv": 5,
  });
  const built = FIGURES.filter((f) => !f.stub).map((f) => f.id);
  assert.equal(built.length, 10, "every figure is built");
});

// A small stand-in for the DOM, enough for a stub's mount and destroy.
function fakeNode(tag) {
  const node = {
    tagName: tag,
    children: [],
    className: "",
    dataset: {},
    classList: {
      added: new Set(),
      add(name) {
        this.added.add(name);
      },
    },
    _text: "",
    get textContent() {
      return (
        this._text + this.children.map((child) => child.textContent).join(" ")
      );
    },
    set textContent(value) {
      this._text = value;
      this.children = [];
    },
    append(...nodes) {
      this.children.push(...nodes);
    },
  };
  return node;
}

test("a stub mounts a note that the figure is being built, and destroys it", () => {
  const saved = globalThis.document;
  globalThis.document = { createElement: fakeNode };
  try {
    for (const figure of FIGURES.filter((f) => f.stub)) {
      const root = fakeNode("div");
      const handle = figure.mount(root, { seed: 1 });
      assert.equal(typeof handle.destroy, "function", figure.id);
      assert.equal(root.dataset.figure, figure.id);
      assert.match(root.textContent, /This figure is being built/);
      assert.ok(root.textContent.includes(figure.title));
      handle.destroy();
      assert.equal(root.textContent, "");
    }
  } finally {
    if (saved === undefined) delete globalThis.document;
    else globalThis.document = saved;
  }
});

test("least squares matches a fit worked by hand", () => {
  // x̄ = 2.5, ȳ = 3.5, Sxx = 5, Sxy = 4.
  const fit = olsFit([1, 2, 3, 4], [2, 3, 5, 4]);
  close(fit.slope, 0.8);
  close(fit.intercept, 1.5);
  fit.residuals.forEach((e, i) => close(e, [-0.3, -0.1, 1.1, -0.7][i], 1e-12));
  close(fit.s2, 0.9); // SSR 1.8 over n − 2 = 2
  close(fit.slopeSE, Math.sqrt(0.9 / 5));
  assert.throws(() => olsFit([1, 1, 1], [1, 2, 3]), /does not vary/);
});

test("leverage and Cook's distance match the hand values and their definitions", () => {
  const xs = [1, 2, 3, 4];
  const ys = [2, 3, 5, 4];
  const h = leverage(xs);
  h.forEach((value, i) => close(value, [0.7, 0.3, 0.3, 0.7][i], 1e-12));
  close(
    h.reduce((a, b) => a + b, 0),
    2,
    1e-12,
    "leverages sum to the number of coefficients",
  );
  const d = cooksDistance(xs, ys);
  // e² / (2 s²) · h / (1 − h)², with s² = 0.9.
  [0.388889, 0.003401, 0.411565, 2.117284].forEach((value, i) =>
    close(d[i], value, 1e-6, `D_${i + 1}`),
  );
  // The same distances from their definition: how far all fitted values
  // move when point i is left out.
  const full = olsFit(xs, ys);
  for (let i = 0; i < xs.length; i++) {
    const without = fitWithout(xs, ys, i);
    const moved = xs.reduce(
      (total, x, j) =>
        total + (full.fitted[j] - (without.intercept + without.slope * x)) ** 2,
      0,
    );
    close(d[i], moved / (2 * full.s2), 1e-9, `D_${i + 1} by deletion`);
  }
  close(fitWithout(xs, ys, 3).slope, 1.5, 1e-12);
});

test("moving a point shifts the slope by Δy (x_i − x̄) / Sxx", () => {
  const points = leveragePoints(LEVERAGE_SEED);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const before = olsFit(xs, ys).slope;
  for (const i of [0, 7, 19]) {
    const moved = ys.slice();
    moved[i] += 5;
    close(olsFit(xs, moved).slope - before, slopeShift(xs, i, 5), 1e-12);
  }
});

test("the leverage figure's seeded scatter gives the numbers its prose quotes", () => {
  const points = leveragePoints(LEVERAGE_SEED);
  assert.equal(points.length, 20);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const fit = olsFit(xs, ys);
  const last = xs.indexOf(Math.max(...xs));
  assert.equal(last, 19);
  assert.equal(fmt(fit.slope, 2), "0.50");
  assert.equal(fmt(xs[last], 1), "13.4");
  assert.equal(fmt(mean(xs), 1), "5.2");
  assert.equal(fmt(leverage(xs)[last], 2), "0.42");
  assert.equal(fmt(cooksDistance(xs, ys)[last], 2), "1.53");
  assert.equal(fmt(-fit.residuals[last], 1), "1.6");
  assert.equal(fmt(fitWithout(xs, ys, last).slope, 2), "0.63");
  assert.equal(fmt(2 / 20, 2), "0.10");
  // Same seed, same points; another seed, other points.
  assert.deepEqual(leveragePoints(LEVERAGE_SEED), points);
  assert.notDeepEqual(leveragePoints(LEVERAGE_SEED + 7919), points);
});

test("the sampling figure's seeded draw gives the numbers its prose quotes", () => {
  const population = hoursPopulation(2000, POPULATION_SEED);
  assert.equal(population.length, 2000);
  const sigma = populationSD(population);
  assert.equal(fmt(mean(population), 1), "30.0");
  assert.equal(fmt(sigma, 1), "13.2");
  assert.ok(Math.max(...population) <= 80);
  const at25 = sampleMeans(population, 25, REPLICATIONS, SAMPLING_SEED);
  const at100 = sampleMeans(population, 100, REPLICATIONS, SAMPLING_SEED);
  assert.equal(fmt(sampleSD(at25), 2), "2.71");
  assert.equal(fmt(sigma / Math.sqrt(25), 2), "2.65");
  assert.equal(fmt(sampleSD(at100), 2), "1.27");
  // Quadrupling n halves the spread, within Monte Carlo error.
  close(sampleSD(at100) / sampleSD(at25), 0.5, 0.05);
  assert.deepEqual(
    sampleMeans(population, 25, 10, SAMPLING_SEED),
    at25.slice(0, 10),
  );
});

test("running moments match a direct calculation", () => {
  const values = [1, 2, 3, 4];
  const moments = runningMoments();
  values.forEach((v) => moments.add(v));
  assert.equal(moments.count, 4);
  close(moments.mean, 2.5);
  close(moments.sd, Math.sqrt(5 / 3)); // Σ(x − 2.5)² = 5, over n − 1
  close(moments.se, Math.sqrt(5 / 3 / 4));
  close(moments.sd, sampleSD(values));
  assert.ok(Number.isNaN(runningMoments().mean));
});

test("histogram bins and ticks are what a reader would draw", () => {
  const hist = histogram([0, 0.5, 1, 1.5, 9.99, 12, -3], 0, 10, 10);
  assert.deepEqual(hist.counts, [3, 2, 0, 0, 0, 0, 0, 0, 0, 2]);
  assert.deepEqual(niceTicks(0, 90, 6), [0, 20, 40, 60, 80]);
  assert.deepEqual(niceTicks(-2, 14, 5), [0, 5, 10]);
  assert.equal(fmt(-0.001, 2), "0.00");
  assert.equal(fmt(-1.5, 1), "−1.5");
});

// ------------------------------------------------ ci-coverage, scrub-t,
// fwl-panels and ovb-sliders

import {
  criticalValue,
  correlation,
  olsTwo,
  residualize,
  tDensity,
  twoSidedP,
} from "../src/figures/math.js";
import {
  COVERAGE_SEED,
  PUPILS_PER_SCHOOL,
  coverageRun,
  criticalValues,
  designEffect,
  simulateStudy,
} from "../src/figures/ci-coverage.js";
import { OPENING, workedT } from "../src/figures/scrub-t.js";
import {
  FWL_SEED,
  FWL_START,
  fwlBase,
  fwlData,
  fwlFit,
} from "../src/figures/fwl-panels.js";
import {
  OVB_NEXT,
  OVB_SEED,
  OVB_START,
  ovbBase,
  ovbFit,
  ovbWorld,
} from "../src/figures/ovb-sliders.js";

test("critical values, p-values and densities match published tables", () => {
  close(criticalValue(0.95), 1.959964, 1e-6);
  close(criticalValue(0.95, 15), 2.13145, 1e-5);
  close(criticalValue(0.95, 63), 1.99834, 1e-5);
  close(criticalValue(0.99, 10), 3.16927, 1e-5);
  close(twoSidedP(1.959964), 0.05, 1e-6);
  close(twoSidedP(-2.13145, 15), 0.05, 1e-5);
  close(twoSidedP(1.6, 15), 0.130445, 1e-6);
  close(tDensity(0), 1 / Math.sqrt(2 * Math.PI), 1e-12);
  // The t density approaches the normal as df grows.
  close(tDensity(1, 1e6), tDensity(1), 1e-6);
  assert.ok(tDensity(3, 5) > tDensity(3), "t has heavier tails");
});

test("least squares on two regressors recovers an exact plane and agrees with partialling out", () => {
  const xs = [1, 2, 3, 4, 5];
  const zs = [2, 1, 4, 3, 6];
  const ys = xs.map((x, i) => 1 + 2 * x - zs[i]);
  const fit = olsTwo(xs, zs, ys);
  close(fit.intercept, 1, 1e-12);
  close(fit.bx, 2, 1e-12);
  close(fit.bz, -1, 1e-12);
  const noisy = ys.map((y, i) => y + [0.3, -0.2, 0.1, 0.4, -0.6][i]);
  const xt = residualize(xs, zs);
  const yt = residualize(noisy, zs);
  const fwl =
    xt.reduce((t, x, i) => t + x * yt[i], 0) /
    xt.reduce((t, x) => t + x * x, 0);
  close(olsTwo(xs, zs, noisy).bx, fwl, 1e-12);
  close(
    correlation(
      xs,
      xs.map((x) => 3 - 2 * x),
    ),
    -1,
    1e-12,
  );
  assert.throws(() => olsTwo(xs, xs, ys), /move together exactly/);
});

test("a simulated study's standard errors match their textbook formulas", () => {
  // Replay the same normal draws to rebuild the pupils' scores.
  const settings = { schools: 6, icc: 0.3 };
  const draws = [];
  const stream = normalStreamFrom(11);
  const recording = () => {
    const v = stream();
    draws.push(v);
    return v;
  };
  const study = simulateStudy(recording, settings);
  const m = PUPILS_PER_SCHOOL;
  const xs = [];
  const ys = [];
  const school = [];
  let k = 0;
  for (let s = 0; s < settings.schools; s++) {
    const shock = Math.sqrt(settings.icc) * draws[k++];
    for (let i = 0; i < m; i++) {
      const x = s < settings.schools / 2 ? 1 : 0;
      xs.push(x);
      ys.push(0.2 * x + shock + Math.sqrt(1 - settings.icc) * draws[k++]);
      school.push(s);
    }
  }
  const fit = olsFit(xs, ys);
  close(study.estimate, fit.slope, 1e-12);
  close(study.conventional, fit.slopeSE, 1e-12);
  // CR1 by brute force: school sums of (x − x̄)·e.
  const n = xs.length;
  const g = settings.schools;
  const sums = new Array(g).fill(0);
  xs.forEach((x, i) => (sums[school[i]] += (x - fit.xBar) * fit.residuals[i]));
  const meat = sums.reduce((t, v) => t + v * v, 0);
  const cr1 = Math.sqrt(
    ((g / (g - 1)) * ((n - 1) / (n - 2)) * meat) / fit.sxx ** 2,
  );
  close(study.clustered, cr1, 1e-12);
  close(designEffect(0.1), 2.9, 1e-12);
  const crit = criticalValues(30);
  close(crit.clustered, criticalValue(0.95, 29), 1e-12);
  close(crit.conventional, criticalValue(0.95, 598), 1e-12);
});

function normalStreamFrom(seed) {
  // A small, self-contained stream for the replay test.
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    const u1 = state / 2147483647;
    state = (state * 16807) % 2147483647;
    const u2 = state / 2147483647;
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
}

test("the coverage figure's seeded runs give the numbers its prose quotes", () => {
  const pct = (r) => fmt(100 * r.coverage, 1);
  const independent = coverageRun({ clustered: false });
  assert.equal(independent.studies.length, 2000);
  assert.equal(pct(independent.conventional), "95.4");
  assert.equal(fmt(100 * independent.conventional.se, 1), "0.5");
  const clustered = coverageRun({ clustered: true, icc: 0.1 });
  assert.equal(pct(clustered.conventional), "73.0");
  assert.equal(pct(clustered.clustered), "94.8");
  const few = coverageRun({ clustered: true, icc: 0.1, schools: 6 });
  assert.equal(pct(few.clustered), "92.7");
  const fewIndependent = coverageRun({ clustered: false, schools: 6 });
  assert.equal(pct(fewIndependent.clustered), "91.3");
  assert.equal(Math.round(600 / designEffect(0.1)), 207);
  // Same seed, same run.
  assert.deepEqual(
    coverageRun({ clustered: true, reps: 5 }).studies,
    clustered.studies.slice(0, 5),
  );
  assert.equal(COVERAGE_SEED, 2026);
  // Conventional coverage falls further as the shared shock grows.
  const heavier = coverageRun({ clustered: true, icc: 0.3, reps: 500 });
  assert.ok(heavier.conventional.coverage < clustered.conventional.coverage);
});

test("the worked t example gives the numbers its prose and prediction quote", () => {
  const w = workedT(OPENING);
  assert.equal(fmt(w.se, 2), "2.50");
  assert.equal(fmt(w.t, 2), "1.60");
  assert.equal(w.df, 15);
  assert.equal(fmt(w.tCrit, 3), "2.131");
  assert.equal(fmt(w.zCrit, 3), "1.960");
  assert.equal(`[${fmt(w.lower, 2)}, ${fmt(w.upper, 2)}]`, "[−1.33, 9.33]");
  assert.equal(fmt(w.p, 3), "0.130");
  assert.equal(w.excludesZero, false);
  assert.equal(fmt(100 * w.zShortfall, 1), "8.0");
  const big = workedT({ ...OPENING, n: 64 });
  assert.equal(`[${fmt(big.lower, 2)}, ${fmt(big.upper, 2)}]`, "[1.50, 6.50]");
  assert.equal(fmt(big.se, 2), "1.25");
  assert.equal(fmt(big.tCrit, 3), "1.998");
  assert.equal(fmt((big.upper - big.lower) / (w.upper - w.lower), 2), "0.47");
  assert.equal(big.excludesZero, true);
  assert.equal(big.sd, w.sd);
  // At n = 100 the t and normal critical values differ by about 1 percent.
  close(workedT({ ...OPENING, n: 100 }).zShortfall, 0.012, 0.001);
  // The interval excludes zero exactly when p is below α.
  for (const estimate of [-6, -2.5, 0, 1, 3.9, 4.1, 8])
    for (const n of [4, 16, 30, 200])
      for (const level of [80, 90, 95, 99]) {
        const v = workedT({ estimate, sd: 10, n, level });
        assert.equal(v.excludesZero, v.p < 1 - level / 100);
      }
});

test("the FWL figure's residual slope equals the multiple-regression coefficient", () => {
  for (const seed of [FWL_SEED, 7, 99])
    for (const rho of [-0.9, -0.3, 0, 0.6, 0.9])
      for (const gamma of [-3, 0, 2]) {
        const fit = fwlFit(fwlData(fwlBase(seed), { rho, gamma }));
        close(fit.fwl, fit.multiple, 1e-10, `seed ${seed} ρ ${rho} γ ${gamma}`);
      }
  const opening = fwlFit(fwlData(fwlBase(FWL_SEED), FWL_START));
  assert.equal(fmt(opening.raw.slope, 2), "1.81");
  assert.equal(fmt(opening.fwl, 2), "1.11");
  assert.equal(fmt(opening.multiple, 6), fmt(opening.fwl, 6));
  assert.equal(fmt(opening.corrXZ, 2), "0.42");
  assert.ok(Math.abs(opening.multiple) < Math.abs(opening.raw.slope));
  // The gap between raw and adjusted is γ̂ · δ̂ from the long regression.
  const data = fwlData(fwlBase(FWL_SEED), FWL_START);
  close(
    opening.raw.slope - opening.multiple,
    opening.long.bz * olsFit(data.xs, data.zs).slope,
    1e-12,
  );
});

test("the OVB figure's identity holds to the last digit and its two worlds share records", () => {
  for (const seed of [OVB_SEED, 3, 41])
    for (const gamma of [-3, -1, 0, 2])
      for (const delta of [-1.5, -0.5, 0, 0.5, 1.5])
        for (const world of ["A", "B"]) {
          const fit = ovbFit(ovbWorld(ovbBase(seed), { gamma, delta }, world));
          if (world === "B" && gamma === 0) {
            // z′ is x rescaled, so the long regression is undefined.
            assert.equal(fit.long, null);
            assert.ok(Number.isNaN(fit.difference));
          } else close(fit.product, fit.difference, 1e-12);
        }
  const base = ovbBase(OVB_SEED);
  const opening = ovbFit(ovbWorld(base, OVB_START));
  assert.equal(fmt(opening.short.slope, 2), "1.70");
  assert.equal(fmt(opening.long.bx, 2), "0.88");
  assert.equal(fmt(opening.gammaHat, 3), "2.052");
  assert.equal(fmt(opening.deltaHat, 3), "0.400");
  assert.equal(fmt(opening.product, 6), "0.820305");
  assert.equal(fmt(opening.difference, 6), "0.820305");
  const next = ovbFit(ovbWorld(base, OVB_NEXT));
  assert.equal(fmt(next.short.slope, 2), "−0.30");
  assert.ok(next.short.slope < 1);
  // World B: the same y for every observation, no effect of x, and a bias
  // that accounts for the whole population slope.
  for (const setting of [OVB_START, OVB_NEXT, { gamma: -2, delta: 1.2 }]) {
    const a = ovbWorld(base, setting, "A");
    const b = ovbWorld(base, setting, "B");
    assert.deepEqual(b.xs, a.xs);
    a.ys.forEach((y, i) => close(b.ys[i], y, 1e-12));
    assert.equal(b.beta, 0);
    close(b.gamma * b.delta, 1 + setting.gamma * setting.delta, 1e-12);
    close(ovbFit(b).short.slope, ovbFit(a).short.slope, 1e-12);
  }
  // In a large sample the short slope tends to β + γδ.
  const large = ovbFit(ovbWorld(ovbBase(5, 200000), { gamma: 2, delta: -0.5 }));
  close(large.short.slope, 0, 0.02);
  close(large.long.bx, 1, 0.02);
});

// ------------------------------------------------ figures built in round b

import {
  ATTENUATION_SEED,
  attenuationData,
  attenuationDraw,
  attenuationFit,
  reliability,
} from "../src/figures/attenuation.js";
import {
  LOGIT_SEED,
  logistic,
  logitAt,
  logitSample,
  marginalEffects,
  oddsStep,
} from "../src/figures/logit-curve.js";
import {
  DID_RD_SEED,
  didDraw,
  didMeans,
  didOutcomes,
  didRegression,
  rdDraw,
  rdFit,
  rdOutcomes,
} from "../src/figures/did-rd-pictures.js";
import {
  IV_START,
  WEAK_IV_SEED,
  ivReplication,
  ivSummary,
  medianInterval,
  olsLimit,
  quantile,
  simulateIV,
} from "../src/figures/weak-iv.js";

/** Least squares by the normal equations, for checking saturated models. */
function leastSquares(rows, ys) {
  const k = rows[0].length;
  const a = Array.from({ length: k }, () => new Array(k + 1).fill(0));
  rows.forEach((row, i) => {
    for (let r = 0; r < k; r++) {
      for (let c = 0; c < k; c++) a[r][c] += row[r] * row[c];
      a[r][k] += row[r] * ys[i];
    }
  });
  for (let col = 0; col < k; col++) {
    let pivot = col;
    for (let r = col + 1; r < k; r++)
      if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    for (let r = 0; r < k; r++) {
      if (r === col) continue;
      const factor = a[r][col] / a[col][col];
      for (let c = col; c <= k; c++) a[r][c] -= factor * a[col][c];
    }
  }
  return a.map((row, r) => row[k] / row[r]);
}

test("attenuation: the reliability ratio and the slope's large-sample limit", () => {
  close(reliability(0), 1);
  close(reliability(1), 0.5);
  close(reliability(3), 0.25);
  // With many points the slope settles at λβ, and noise in y leaves it at β.
  const big = attenuationDraw(7, 40000);
  for (const noiseVariance of [1, 3]) {
    for (const sign of [1, -1]) {
      const { fit, limit } = attenuationFit(big, {
        noiseVariance,
        where: "x",
        sign,
      });
      close(limit, sign * 2 * reliability(noiseVariance), 1e-12);
      close(fit.slope, limit, 0.03, `noise ${noiseVariance}, sign ${sign}`);
      assert.ok(Math.abs(fit.slope) < 2, "the bias is toward zero");
    }
  }
  const inY = attenuationFit(big, { noiseVariance: 1, where: "y", sign: 1 });
  close(inY.fit.slope, 2, 0.03, "noise in y");
  close(inY.residualSD, Math.SQRT2, 0.02, "residual SD with noise in y");
  // Noise in x leaves y alone; noise in y leaves x alone.
  const small = attenuationDraw(ATTENUATION_SEED);
  const clean = attenuationData(small, { noiseVariance: 0 });
  assert.deepEqual(attenuationData(small, { noiseVariance: 2 }).ys, clean.ys);
  assert.deepEqual(
    attenuationData(small, { noiseVariance: 2, where: "y" }).xs,
    clean.xs,
  );
});

test("attenuation: the seeded scatter gives the numbers its prose quotes", () => {
  const draw = attenuationDraw(ATTENUATION_SEED);
  assert.equal(draw.xStar.length, 200);
  const at = (setting) =>
    attenuationFit(draw, { where: "x", sign: 1, ...setting });
  assert.equal(fmt(at({ noiseVariance: 0 }).fit.slope, 2), "2.00");
  assert.equal(fmt(at({ noiseVariance: 0 }).residualSD, 2), "0.99");
  assert.equal(fmt(at({ noiseVariance: 1 }).fit.slope, 2), "0.99");
  assert.equal(fmt(at({ noiseVariance: 1, sign: -1 }).fit.slope, 2), "−0.99");
  assert.equal(fmt(at({ noiseVariance: 1, where: "y" }).fit.slope, 2), "1.98");
  assert.equal(fmt(at({ noiseVariance: 1, where: "y" }).residualSD, 2), "1.38");
  assert.deepEqual(attenuationDraw(ATTENUATION_SEED), draw);
  assert.notDeepEqual(attenuationDraw(ATTENUATION_SEED + 7919), draw);
});

test("logit: probability, odds, log-odds and the marginal effect agree", () => {
  close(logistic(0), 0.5);
  close(logistic(2) + logistic(-2), 1, 1e-12);
  for (const x of [0, 2, 3.8, 5, 6, 10]) {
    const at = logitAt(x);
    close(Math.log(at.odds), at.logOdds, 1e-12);
    close(at.odds, at.p / (1 - at.p), 1e-9);
    // The marginal effect is the derivative of the curve.
    const h = 1e-5;
    close(at.me, (logitAt(x + h).p - logitAt(x - h).p) / (2 * h), 1e-8);
  }
  close(logitAt(5).p, 0.5);
  close(logitAt(5).me, 0.15, 1e-12);
  for (const x of [0, 1, 2.5, 4, 6, 8, 10])
    assert.ok(logitAt(x).me < logitAt(5).me, `x = ${x}`);
  assert.equal(fmt(logitAt(2).me, 3), "0.073");
  assert.equal(fmt(logitAt(10).me, 3), "0.027");
});

test("logit: an odds ratio multiplies the odds, not the probability", () => {
  for (const x of [0, 2, 6]) {
    const step = oddsStep(x, 1);
    close(step.factor, Math.exp(0.6), 1e-12);
    close(step.oddsAfter / step.oddsBefore, step.factor, 1e-12);
    close(step.pAfter, logitAt(x + 1).p, 1e-12);
  }
  const two = oddsStep(2, 1);
  assert.equal(fmt(two.oddsBefore, 2), "0.17");
  assert.equal(fmt(two.oddsAfter, 2), "0.30");
  assert.equal(fmt(two.pBefore, 2), "0.14");
  assert.equal(fmt(two.pAfter, 2), "0.23");
  assert.equal(fmt(two.slip, 2), "0.26");
  assert.equal(fmt(oddsStep(6, 1).slip, 2), "1.18");
  // The classic slip from a 20% baseline: tripling the odds gives 43%, not 60%.
  const classic = oddsStep(0, 1, Math.log(0.25), Math.log(3));
  close(classic.pBefore, 0.2, 1e-12);
  close(classic.pAfter, 0.75 / 1.75, 1e-12);
  close(classic.slip, 0.6, 1e-12);
});

test("logit: the seeded sample's average marginal effect and effect at the mean", () => {
  const xs = logitSample(LOGIT_SEED);
  assert.equal(xs.length, 500);
  assert.ok(xs.every((x) => x >= 0 && x <= 10));
  const { ame, mem, xBar } = marginalEffects(xs);
  close(ame, mean(xs.map((x) => logitAt(x).me)), 1e-12);
  close(mem, logitAt(xBar).me, 1e-12);
  assert.equal(fmt(ame, 3), "0.110");
  assert.equal(fmt(mem, 3), "0.132");
  assert.equal(fmt(xBar, 1), "3.8");
  assert.deepEqual(logitSample(LOGIT_SEED), xs);
});

test("difference-in-differences: the coefficients are least squares on four dummies", () => {
  const draw = didDraw(DID_RD_SEED);
  for (const delta of [0, 1, -0.7]) {
    const outcomes = didOutcomes(draw, delta);
    const rows = [];
    const ys = [];
    for (const [group, treat] of [
      ["control", 0],
      ["treated", 1],
    ])
      for (const [period, post] of [
        ["before", 0],
        ["after", 1],
      ])
        for (const y of outcomes[group][period]) {
          rows.push([1, treat, post, treat * post]);
          ys.push(y);
        }
    const [a, b, c, d] = leastSquares(rows, ys);
    const fit = didRegression(outcomes);
    close(fit.a, a, 1e-9, "a");
    close(fit.b, b, 1e-9, "b");
    close(fit.c, c, 1e-9, "c");
    close(fit.d, d, 1e-9, "d");
  }
  // A differential trend δ moves the estimate by exactly δ on the same noise.
  const base = didRegression(didOutcomes(draw, 0)).d;
  close(didRegression(didOutcomes(draw, 1)).d - base, 1, 1e-9);
  const truth = didMeans(0);
  close(
    truth.treated.after -
      truth.treated.before -
      (truth.control.after - truth.control.before),
    2,
  );
  // Across many samples the estimate centers on 2 + δ.
  let total = 0;
  for (let s = 0; s < 300; s++)
    total += didRegression(didOutcomes(didDraw(s), 0.5)).d;
  close(total / 300, 2.5, 0.06, "mean of d with δ = 0.5");
});

test("difference-in-differences: the seeded sample gives the numbers its prose quotes", () => {
  const draw = didDraw(DID_RD_SEED);
  const fit = didRegression(didOutcomes(draw, 0));
  assert.equal(fmt(fit.a, 2), "10.03");
  assert.equal(fmt(fit.cells.c1, 2), "11.00");
  assert.equal(fmt(fit.b, 2), "1.94");
  assert.equal(fmt(fit.c, 2), "0.97");
  assert.equal(fmt(fit.d, 2), "1.99");
  assert.equal(fmt(didRegression(didOutcomes(draw, 1)).d, 2), "2.99");
});

test("discontinuity: the jump is the coefficient on D in the interacted regression", () => {
  const points = rdOutcomes(rdDraw(DID_RD_SEED), true);
  for (const h of [1, 0.5, 0.25]) {
    const used = points.filter((p) => Math.abs(p.r) <= h);
    const coef = leastSquares(
      used.map(({ r }) => {
        const d = r >= 0 ? 1 : 0;
        return [1, d, r, d * r];
      }),
      used.map((p) => p.y),
    );
    const fit = rdFit(points, h);
    close(fit.jump, coef[1], 1e-9, `h = ${h}`);
    close(fit.left.intercept, coef[0], 1e-9);
    close(fit.right.slope - fit.left.slope, coef[3], 1e-9);
  }
  // Without noise a straight truth gives the true jump at any bandwidth.
  const exact = rdDraw(DID_RD_SEED).map(({ r }) => ({ r, noise: 0 }));
  for (const h of [1, 0.3])
    close(rdFit(rdOutcomes(exact, false), h).jump, 1, 1e-9);
});

test("discontinuity: the seeded sample gives the numbers its prose quotes", () => {
  const draw = rdDraw(DID_RD_SEED);
  assert.equal(draw.length, 400);
  const straight = rdFit(rdOutcomes(draw, false), 1);
  const wide = rdFit(rdOutcomes(draw, true), 1);
  const narrow = rdFit(rdOutcomes(draw, true), 0.25);
  assert.equal(fmt(straight.jump, 2), "0.96");
  assert.equal(fmt(wide.jump, 2), "0.19");
  assert.equal(fmt(narrow.jump, 2), "1.11");
  assert.equal(fmt(wide.se, 2), "0.11");
  assert.equal(fmt(narrow.se, 2), "0.18");
  assert.equal(narrow.nLeft + narrow.nRight, 102);
});

test("weak instruments: one replication matches estimators computed directly", () => {
  // Feed a fixed stream of normals and rebuild the sample by hand.
  const values = Array.from(
    { length: 3 * 12 },
    (_, i) => Math.sin(1.7 * i + 0.3) * 1.4,
  );
  const stream = () => {
    let k = 0;
    return () => values[k++];
  };
  const params = { pi: 0.4, rho: 0.6, n: 12 };
  const result = ivReplication(stream(), params);
  const next = stream();
  const z = [];
  const x = [];
  const y = [];
  for (let i = 0; i < params.n; i++) {
    const zi = next();
    const v = next();
    const u = params.rho * v + Math.sqrt(1 - params.rho ** 2) * next();
    z.push(zi);
    x.push(params.pi * zi + v);
    y.push(x[i] + u);
  }
  close(result.ols, olsFit(x, y).slope, 1e-9, "OLS");
  const zBar = mean(z);
  const cov = (a, b) => {
    const aBar = mean(a);
    const bBar = mean(b);
    return a.reduce((t, ai, i) => t + (ai - aBar) * (b[i] - bBar), 0);
  };
  close(result.tsls, cov(z, y) / cov(z, x), 1e-9, "IV");
  // 2SLS by its two stages: regress y on the first-stage fitted values.
  const first = olsFit(z, x);
  close(olsFit(first.fitted, y).slope, result.tsls, 1e-9, "2SLS");
  close(result.F, (first.slope / first.slopeSE) ** 2, 1e-9, "first-stage F");
  assert.ok(zBar !== 0);
});

test("weak instruments: quantiles, the median interval and the OLS limit", () => {
  const sorted = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  close(quantile(sorted, 0.5), 5.5);
  close(quantile(sorted, 0.25), 3.25);
  close(quantile(sorted, 0), 1);
  close(quantile(sorted, 1), 10);
  const many = Array.from({ length: 1000 }, (_, i) => i);
  const [lo, hi] = medianInterval(many);
  // Ranks 500 ∓ 1.96·√1000/2, rounded outward: 469 and 531, counted from
  // one, which hold the values 468 and 530.
  assert.deepEqual([lo, hi], [468, 530]);
  close(olsLimit(0, 0.5), 1.5);
  close(olsLimit(0.5, 0.5), 1.4);
  // With a strong instrument and many observations, 2SLS centers on the
  // truth and OLS on its limit.
  const strong = ivSummary(simulateIV({ pi: 0.5, rho: 0.5, n: 1000 }, 300, 11));
  close(strong.tslsMedian, 1, 0.02, "2SLS median");
  close(strong.olsMedian, olsLimit(0.5, 0.5), 0.01, "OLS median");
  // With π = 0, 2SLS centers on the OLS limit instead.
  const none = ivSummary(simulateIV({ pi: 0, rho: 0.5, n: 1000 }, 1000, 11));
  close(none.tslsMedian, 1.5, 0.12, "2SLS median with π = 0");
  assert.ok(none.weakShare > 0.95);
});

test("weak instruments: the seeded run gives the numbers its prose quotes", () => {
  const strong = ivSummary(simulateIV(IV_START, 1000, WEAK_IV_SEED));
  assert.equal(strong.count, 1000);
  assert.equal(fmt(strong.olsMedian, 2), "1.40");
  assert.equal(fmt(strong.tslsMedian, 2), "1.00");
  assert.equal(fmt(strong.medianF, 1), "49.9");
  assert.equal(strong.weakShare, 0);
  const none = ivSummary(
    simulateIV({ ...IV_START, pi: 0 }, 1000, WEAK_IV_SEED),
  );
  assert.equal(fmt(none.tslsMedian, 2), "1.48");
  assert.equal(fmt(none.olsMedian, 2), "1.50");
  assert.ok(none.farShare > 0.45 && none.farShare < 0.5, "nearly half");
  const tenth = ivSummary(
    simulateIV({ ...IV_START, pi: 0.1 }, 1000, WEAK_IV_SEED),
  );
  assert.equal(fmt(tenth.medianF, 1), "2.1");
  assert.equal(fmt(tenth.tslsMedian, 2), "1.12");
  assert.equal(Math.round(tenth.farShare * 100), 24);
  // The chunked run and the one-shot run use the same stream in the same order.
  assert.deepEqual(
    simulateIV(IV_START, 5, WEAK_IV_SEED),
    simulateIV(IV_START, 1000, WEAK_IV_SEED).slice(0, 5),
  );
});
