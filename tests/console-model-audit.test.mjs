import assert from "node:assert/strict";
import test from "node:test";
import { createConsoleSession } from "../src/console-session.js";
import { modelAudit } from "../src/console-model-audit.js";

test("Map compares two unstored fit-time samples after data are sorted", () => {
  const session = createConsoleSession();
  const first = session.run(`clear
set obs 8
generate x = _n
generate y = 2*x
generate z = x
replace z = . in 7
quietly regress y x`);
  assert.equal(first.rc, 0);
  const broad = session.captureMapSample({
    modelIndex: 0,
    modelName: "Current",
  });
  assert.deepEqual([broad.total, broad.used], [8, 8]);
  assert.ok(broad.token);
  assert.equal(broad.hasDiagnostic, true);
  const firstPlot = session.mapDiagnosticRows({ token: broad.token });
  const firstPoint = session.mapDiagnosticPoint({ token: broad.token, at: 0 });
  assert.equal(firstPlot.total, 8);
  assert.equal(firstPoint.fitObservation, 1);
  assert.ok(
    Math.abs(firstPoint.observed - firstPoint.fitted - firstPoint.residual) <
      1e-12,
  );
  assert.equal(session.run("gsort -x\nquietly regress y x z if _n<=7").rc, 0);
  const narrow = session.captureMapSample({
    modelIndex: 0,
    modelName: "Current",
  });
  assert.deepEqual([narrow.total, narrow.used], [8, 6]);
  assert.equal(narrow.hasDiagnostic, true);
  const comparison = session.compareMapSamples({
    leftToken: broad.token,
    rightToken: narrow.token,
  });
  assert.deepEqual(comparison, {
    shared: 6,
    onlyLeft: {
      total: 2,
      rows: [
        {
          fitObservation: 1,
          reason: "outside this command's if, in, or by selection",
        },
        { fitObservation: 7, reason: "missing outcome or predictor value" },
      ],
    },
    onlyRight: { total: 0, rows: [] },
  });
  assert.equal(session.run("drop in 1").rc, 0);
  const retained = session.mapDiagnosticPoint({ token: broad.token, at: 0 });
  assert.equal(retained.observed, firstPoint.observed);
  assert.equal(retained.fitted, firstPoint.fitted);
  assert.equal(retained.residual, firstPoint.residual);
  assert.notEqual(retained.currentObservation, firstPoint.currentObservation);
  assert.deepEqual(
    session.mapDiagnosticRows({ token: broad.token }),
    firstPlot,
  );
  assert.deepEqual(
    session.compareMapSamples({
      leftToken: broad.token,
      rightToken: narrow.token,
    }),
    comparison,
  );
  session.forgetMapSample({ token: broad.token });
  assert.throws(
    () => session.mapDiagnosticRows({ token: broad.token }),
    /unavailable/,
  );
  assert.throws(
    () =>
      session.compareMapSamples({
        leftToken: broad.token,
        rightToken: narrow.token,
      }),
    /rerun the Map/,
  );
});

test("Map can inspect a fit observation outside the bounded diagnostic plot", () => {
  const session = createConsoleSession();
  assert.equal(
    session.run(`clear
set obs 800
generate x = _n
generate y = x + mod(_n, 7)
quietly regress y x`).rc,
    0,
  );
  const snapshot = session.captureMapSample({
    modelIndex: 0,
    modelName: "Current",
  });
  const ordinary = session.mapDiagnosticRows({ token: snapshot.token });
  assert.equal(ordinary.total, 800);
  assert.ok(ordinary.points.length <= 500);
  const missing = Array.from({ length: 800 }, (_, at) => at + 1).find(
    (fitObservation) =>
      !ordinary.points.some((point) => point.fitObservation === fitObservation),
  );
  assert.ok(missing);
  const selected = session.mapDiagnosticRows({
    token: snapshot.token,
    fitObservation: missing,
  });
  assert.equal(selected.points.length, ordinary.points.length + 1);
  const point = selected.points.find((row) => row.fitObservation === missing);
  assert.ok(point);
  const detail = session.mapDiagnosticPoint({
    token: snapshot.token,
    at: point.at,
  });
  assert.equal(detail.fitObservation, missing);
  assert.ok(Math.abs(detail.observed - detail.fitted - detail.residual) < 1e-9);
  session.clearMapSamples();
  assert.throws(
    () => session.mapDiagnosticPoint({ token: snapshot.token, at: point.at }),
    /unavailable/,
  );
});

test("OLS conditional variation matches independent weighted projections and stays with the fit", () => {
  // R reference: weighted.mean, then lm(x ~ z, weights=w) and lm(z ~ x,
  // weights=w), each on these 24 rows. aw, pw, and fw share this fitted
  // design when their positive weights are proportional.
  const expected = [
    ["x", 1.75865125438414, 0.8703246345345496, 0.2449080726200672],
    ["z", 1.387576705280948, 0.6866865650035874, 0.2449080726200672],
  ];
  for (const weight of ["aw", "pw", "fw"]) {
    const session = createConsoleSession();
    const fit = session.run(`clear
set obs 24
generate double x = _n/4 + sin(_n)
generate double z = .7*x + cos(_n/2)
generate byte w = 1 + mod(_n,3)
generate double y = 1 + .8*x - .4*z + sin(2*_n)
quietly regress y x z [${weight}=w]
estimates store weighted`);
    assert.equal(fit.rc, 0, weight);
    const original = fit.memory.modelAudit.models[0];
    assert.equal(original.hasConstant, true);
    assert.equal(original.conditionalVariation.length, 2);
    for (const [index, [term, raw, conditional, share]] of expected.entries()) {
      const held = original.conditionalVariation[index];
      assert.equal(held.term, term);
      assert.ok(
        Math.abs(held.rawRms - raw) < 1e-10,
        `${weight} ${term} raw RMS`,
      );
      assert.ok(
        Math.abs(held.conditionalRms - conditional) < 1e-10,
        `${weight} ${term} conditional RMS`,
      );
      assert.ok(
        Math.abs(held.retainedShare - share) < 1e-10,
        `${weight} ${term} retained share`,
      );
    }
    assert.equal(session.run("gsort -x\nreplace z = z + 100 in 1").rc, 0);
    assert.deepEqual(
      session.run("display 1").memory.modelAudit.models[0].conditionalVariation,
      original.conditionalVariation,
    );
  }
});

test("OLS without a constant uses uncentered design and omits nonestimated terms", () => {
  const session = createConsoleSession();
  const fit = session.run(`clear
set obs 24
generate double x = _n/4 + sin(_n)
generate double z = .7*x + cos(_n/2)
generate byte w = 1 + mod(_n,3)
generate double y = 1 + .8*x - .4*z + sin(2*_n)
quietly regress y x z x [fw=w], nocons`);
  assert.equal(fit.rc, 0);
  const model = fit.memory.modelAudit.models[0];
  assert.equal(model.hasConstant, false);
  assert.deepEqual(
    model.conditionalVariation.map((row) => row.term),
    ["x", "z"],
  );
  // R reference: weighted residuals from lm(x ~ 0 + z, weights=w).
  assert.ok(
    Math.abs(model.conditionalVariation[0].rawRms - 3.560781814945674) < 1e-10,
  );
  assert.ok(
    Math.abs(
      model.conditionalVariation[0].conditionalRms - 0.9652370726711541,
    ) < 1e-10,
  );
  assert.ok(
    Math.abs(
      model.conditionalVariation[0].retainedShare - 0.07348137276196098,
    ) < 1e-10,
  );
});

test("preparation trail belongs to each fit and records only completed commands", () => {
  const session = createConsoleSession();
  const first = session.run(`clear
set obs 8
generate x = _n
generate y = 1 + x
regress y x
estimates store first`);
  assert.equal(first.rc, 0);
  const original = first.memory.modelAudit.models[0].preparationTrail;
  assert.deepEqual(
    original.commands.map((entry) => entry.text),
    ["clear", "set obs 8", "generate x = _n", "generate y = 1 + x"],
  );
  assert.equal(original.omitted, 0);
  assert.equal(
    session.run("capture replace missing = 1\nreplace x = 20 in 1").rc,
    0,
  );
  const second = session.run("regress y x\nestimates store second");
  assert.equal(second.rc, 0);
  const [oldFit, newFit] = second.memory.modelAudit.models;
  assert.deepEqual(oldFit.preparationTrail, original);
  assert.equal(newFit.preparationTrail.total, original.total + 1);
  assert.equal(
    newFit.preparationTrail.commands.at(-1).text,
    "replace x = 20 in 1",
  );
  assert.ok(
    !newFit.preparationTrail.commands.some((entry) =>
      entry.text.includes("missing = 1"),
    ),
  );
});

test("preparation view reports its bounded command history", () => {
  const session = createConsoleSession();
  const commands = ["clear", "set obs 4", "generate x = _n", "generate y = x"];
  for (let i = 0; i < 68; i++) commands.push(`replace x = ${i} in 1`);
  const fit = session.run(`${commands.join("\n")}\nregress y x`);
  assert.equal(fit.rc, 0);
  const trail = fit.memory.modelAudit.models[0].preparationTrail;
  assert.equal(trail.total, commands.length);
  assert.equal(trail.commands.length, 60);
  assert.equal(trail.omitted, commands.length - 60);
  assert.equal(trail.commands.at(-1).text, "replace x = 67 in 1");
});

test("term recipes preserve fit-time factors and interactions after source variables change", () => {
  const session = createConsoleSession();
  const fit = session.run(`clear
set obs 24
generate double x = _n/4
generate byte g = mod(_n,3)
generate double y = 1 + .6*x + .2*g + sin(_n)
quietly regress y x i.g c.x#i.g
estimates store original`);
  assert.equal(fit.rc, 0);
  const model = fit.memory.modelAudit.models[0],
    construction = model.termConstruction;
  assert.equal(construction.unavailable, 0);
  assert.deepEqual(
    construction.terms.filter((row) =>
      ["x", "0b.g", "1.g#c.x", "_cons"].includes(row.term),
    ),
    [
      { term: "x", construction: "the value of x", status: "estimated" },
      {
        term: "0b.g",
        construction: "an indicator that g equals 0",
        status: "base",
      },
      {
        term: "1.g#c.x",
        construction:
          "an indicator that g equals 1 multiplied by the value of x",
        status: "estimated",
      },
      {
        term: "_cons",
        construction: "A constant equal to 1",
        status: "estimated",
      },
    ],
  );
  assert.equal(session.run("rename x z\nreplace g = 2 in 1").rc, 0);
  assert.deepEqual(
    session.run("display 1").memory.modelAudit.models[0].termConstruction,
    construction,
  );
});

test("term recipes leave unsupported lag construction unavailable", () => {
  const session = createConsoleSession();
  const fit = session.run(`clear
set obs 12
generate t = _n
generate x = _n
generate y = 1 + x + sin(_n)
tsset t
quietly regress y L.x`);
  assert.equal(fit.rc, 0);
  assert.deepEqual(fit.memory.modelAudit.models[0].termConstruction, {
    terms: [
      {
        term: "_cons",
        construction: "A constant equal to 1",
        status: "estimated",
      },
    ],
    unavailable: 1,
  });
});

test("nonlinear diagnostics retain outcome-scale predictions from the fitted data", () => {
  const session = createConsoleSession();
  const fit = session.run(`clear
set obs 30
generate double x = (_n-15)/6
generate yb = mod(_n,3)==0 | (x>0 & mod(_n,5)==0)
generate yc = mod(_n,4)
quietly logit yb x
estimates store logit_fit
quietly probit yb x
estimates store probit_fit
quietly poisson yc x
estimates store poisson_fit`);
  assert.equal(fit.rc, 0);
  // Independent R 4.6 glm references, using the same double x values and
  // binomial(logit), binomial(probit), and poisson(log) families.
  for (const [index, name, expected] of [
    [0, "logit_fit", [0.253298490198171, 0.262006770261742, 0.270905818379459]],
    [
      1,
      "probit_fit",
      [0.251137067435715, 0.260219894970932, 0.269469108836285],
    ],
    [2, "poisson_fit", [1.54231478821964, 1.53934379928345, 1.53637853341712]],
  ]) {
    const request = { modelIndex: index, modelName: name },
      plotted = session.modelDiagnosticRows(request);
    assert.equal(plotted.total, 30);
    for (let i = 0; i < expected.length; i++) {
      assert.ok(Math.abs(plotted.points[i].fitted - expected[i]) < 1e-7);
      const point = session.modelDiagnosticPoint({ ...request, at: i });
      assert.ok(
        Math.abs(point.observed - point.fitted - point.residual) < 1e-12,
      );
    }
  }
  const retained = session.modelDiagnosticPoint({
    modelIndex: 0,
    modelName: "logit_fit",
    at: 0,
  });
  assert.equal(session.run("gsort -x\nreplace yb = 1 in 1\ndrop in 2").rc, 0);
  const after = session.modelDiagnosticPoint({
    modelIndex: 0,
    modelName: "logit_fit",
    at: 0,
  });
  assert.equal(after.observed, retained.observed);
  assert.equal(after.fitted, retained.fitted);
  assert.equal(after.residual, retained.residual);
  assert.notEqual(after.currentObservation, retained.currentObservation);
});

test("fit-time diagnostic points retain the computed regression after edits and row loss", () => {
  const session = createConsoleSession();
  const fit = session.run(`clear
set obs 4
generate x = _n
generate y = 2 in 1
replace y = 4 in 2
replace y = 5 in 3
replace y = 8 in 4
regress y x
estimates store initial`);
  assert.equal(fit.rc, 0);
  const request = { modelIndex: 0, modelName: "initial" };
  const plotted = session.modelDiagnosticRows(request);
  assert.equal(plotted.total, 4);
  for (const [i, expected] of [1.9, 3.8, 5.7, 7.6].entries())
    assert.ok(Math.abs(plotted.points[i].fitted - expected) < 1e-12);
  for (const [i, expected] of [0.1, 0.2, -0.7, 0.4].entries())
    assert.ok(Math.abs(plotted.points[i].residual - expected) < 1e-12);
  assert.ok(
    Math.abs(
      plotted.points.reduce((sum, point) => sum + point.residual ** 2, 0) - 0.7,
    ) < 1e-12,
  );
  const changed = session.run("gsort -x\nreplace y = 100 in 2\ndrop in 1");
  assert.equal(changed.rc, 0);
  assert.equal(
    session.modelDiagnosticPoint({ ...request, at: 1 }).currentObservation,
    2,
  );
  assert.equal(session.modelDiagnosticPoint({ ...request, at: 1 }).observed, 4);
  assert.equal(session.modelDiagnosticPoint({ ...request, at: 2 }).observed, 5);
  assert.equal(
    session.modelDiagnosticPoint({ ...request, at: 3 }).currentObservation,
    null,
  );
  assert.equal(
    session.modelDiagnosticRows(request).points[2].residual,
    plotted.points[2].residual,
  );
});

test("panel diagnostics retain conditional fitted values and outcomes after data edits", () => {
  const session = createConsoleSession();
  const fit = session.run(`clear
set obs 8
generate id = ceil(_n/4)
generate t = mod(_n-1,4)+1
generate x = t + id/10
generate y = 2 + .5*x + .3*id + .1*sin(_n)
xtset id t
xtreg y x, fe
estimates store panel`);
  assert.equal(fit.rc, 0);
  const request = { modelIndex: 0, modelName: "panel" };
  const before = session.modelDiagnosticPoint({ ...request, at: 0 });
  assert.ok(
    Math.abs(before.observed - (2 + 0.5 * 1.1 + 0.3 + 0.1 * Math.sin(1))) <
      1e-5,
  );
  assert.ok(
    Math.abs(before.observed - before.fitted - before.residual) < 1e-12,
  );
  assert.equal(session.modelDiagnosticRows(request).total, 8);
  assert.equal(session.run("gsort -x\nreplace y = 100 in 2\ndrop in 1").rc, 0);
  const after = session.modelDiagnosticPoint({ ...request, at: 0 });
  assert.equal(after.observed, before.observed);
  assert.equal(after.fitted, before.fitted);
  assert.equal(after.residual, before.residual);
  assert.notEqual(after.currentObservation, before.currentObservation);
});

test("frequency-weight diagnostics show distinct source rows and exact expanded-fit values", () => {
  const session = createConsoleSession();
  const fit = session.run(`clear
set obs 4
generate x = _n
generate y = x*x
generate w = 1
replace w = 3 in 2
regress y x [fw=w]`);
  assert.equal(fit.rc, 0);
  const modelName = fit.memory.modelAudit.models[0].name;
  const plotted = session.modelDiagnosticRows({ modelIndex: 0, modelName });
  assert.equal(plotted.total, 4);
  assert.equal(fit.memory.modelAudit.models[0].observations, 6);
  for (const [i, expected] of [-0.5, 4.625, 9.75, 14.875].entries())
    assert.ok(Math.abs(plotted.points[i].fitted - expected) < 1e-12);
});

test("large fit diagnostic plots keep the extreme residual among at most 500 points", () => {
  const session = createConsoleSession();
  const fit = session.run(`clear
set obs 600
generate x = _n
generate y = x + (x==599)*100
regress y x`);
  assert.equal(fit.rc, 0);
  const modelName = fit.memory.modelAudit.models[0].name;
  const plotted = session.modelDiagnosticRows({ modelIndex: 0, modelName });
  assert.equal(plotted.total, 600);
  assert.ok(plotted.points.length <= 500);
  assert.ok(plotted.points.some((point) => point.fitObservation === 599));
  assert.equal(plotted.range.maxFitted > plotted.range.minFitted, true);
});

test("an unstored current fit has a distinct name beside a stored Current fit", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 6
generate x = _n
generate y = 2*x
quietly regress y x
estimates store Current
quietly regress y x if x<=4`);
  assert.equal(result.rc, 0);
  const audit = result.memory.modelAudit;
  assert.deepEqual(
    audit.models.map(({ name }) => name),
    ["Current", "Current (unstored)"],
  );
  assert.deepEqual(
    [audit.comparisons[0].a, audit.comparisons[0].b],
    ["Current", "Current (unstored)"],
  );
  assert.deepEqual(
    [audit.comparisons[0].overlap, audit.comparisons[0].onlyA],
    [4, 2],
  );
});

test("pairwise sample differences retain each later fit's actual exclusion reason", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 8
generate x = _n
generate y = 2*x
generate z = x
replace z = . in 7
quietly regress y x
estimates store broad
quietly regress y x z if _n<=7
estimates store narrow`);
  assert.equal(result.rc, 0);
  const pair = result.memory.modelAudit.comparisons[0];
  assert.deepEqual([pair.overlap, pair.onlyA, pair.onlyB], [6, 2, 0]);
  assert.deepEqual(pair.onlyAReasons, [
    {
      stage: 1,
      reason: "outside this command's if, in, or by selection",
      count: 1,
    },
    { stage: 2, reason: "missing outcome or predictor value", count: 1 },
  ]);
  assert.deepEqual(pair.onlyBReasons, []);
  const after = session.run("gsort -x\nreplace z = 4 in 7\ndrop in 8");
  assert.equal(after.rc, 0);
  assert.deepEqual(
    after.memory.modelAudit.comparisons[0].onlyAReasons,
    pair.onlyAReasons,
  );
});

test("pairwise row drill-down keeps fit-time reasons after sorting and dropping data", () => {
  const session = createConsoleSession();
  const fitted = session.run(`clear
set obs 8
generate x = _n
generate y = 2*x
generate z = x
replace z = . in 7
quietly regress y x
estimates store broad
quietly regress y x z if _n<=7
estimates store narrow`);
  assert.equal(fitted.rc, 0);
  const request = {
    modelIndex: 0,
    modelName: "broad",
    otherIndex: 1,
    otherName: "narrow",
  };
  assert.deepEqual(session.pairSampleRows({ ...request, count: 1 }), {
    total: 2,
    from: 0,
    rows: [
      {
        fitObservation: 7,
        currentObservation: 7,
        reason: "missing outcome or predictor value",
      },
    ],
  });
  const changed = session.run("gsort -x\ndrop in 1");
  assert.equal(changed.rc, 0);
  assert.deepEqual(session.pairSampleRows({ ...request, from: 1 }), {
    total: 2,
    from: 1,
    rows: [
      {
        fitObservation: 8,
        currentObservation: null,
        reason: "outside this command's if, in, or by selection",
      },
    ],
  });
  assert.deepEqual(session.pairSampleRows({ ...request, count: 1 }).rows[0], {
    fitObservation: 7,
    currentObservation: 1,
    reason: "missing outcome or predictor value",
  });
  assert.throws(
    () => session.pairSampleRows({ ...request, otherName: "changed" }),
    /model pair is unavailable/,
  );
});

test("pairwise panel attrition distinguishes missing IDs from a different source dataset", () => {
  const session = createConsoleSession();
  const panel = session.run(`clear
set obs 12
generate id = ceil(_n/3)
generate t = mod(_n-1,3)+1
generate x = _n
generate y = 2*x+id
replace id = . in 5
quietly regress y x
estimates store pooled
xtset id t
quietly xtreg y x, fe
estimates store panel`);
  assert.equal(panel.rc, 0);
  assert.deepEqual(panel.memory.modelAudit.comparisons[0].onlyAReasons, [
    { stage: 2, reason: "missing panel ID id", count: 1 },
  ]);
  const different = session.run(`clear
set obs 5
generate x = _n
generate y = 2*x
quietly regress y x
estimates store other_data`);
  assert.equal(different.rc, 0);
  const pair = different.memory.modelAudit.comparisons.find(
    ({ a, b }) => a === "pooled" && b === "other_data",
  );
  assert.equal(pair.overlap, 0);
  assert.deepEqual(pair.onlyBReasons, [
    {
      stage: null,
      reason: "not present in the other fit's source data",
      count: 5,
    },
  ]);
  assert.deepEqual(
    session.pairSampleRows({
      modelIndex: 2,
      modelName: "other_data",
      otherIndex: 0,
      otherName: "pooled",
      count: 1,
    }),
    {
      total: 5,
      from: 0,
      rows: [
        {
          fitObservation: 1,
          currentObservation: 1,
          reason: "not present in the other fit's source data",
        },
      ],
    },
  );
});

test("nonlinear fits retain convergence, separation, and coefficient scale", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 100
generate x = (_n-50)/10
generate y = mod(_n,3) == 0 | (x > 0 & mod(_n,5) == 0)
generate z = _n == 1
replace y = 1 in 1
quietly logit y x z
estimates store separated
quietly logit y x, iterate(1)
estimates store stopped
quietly poisson y x
estimates store count
quietly logistic y x
estimates store odds`);
  assert.equal(result.rc, 0);
  const [separated, stopped, count, odds] = result.memory.modelAudit.models;
  assert.deepEqual(
    [
      separated.coefficientScale,
      stopped.coefficientScale,
      count.coefficientScale,
    ],
    ["log odds", "log odds", "log mean"],
  );
  assert.deepEqual(
    [
      separated.convergence.converged,
      separated.convergence.perfectExcluded,
      separated.observations,
    ],
    [true, 1, 99],
  );
  assert.equal(stopped.convergence.converged, false);
  assert.equal(stopped.convergence.iterations, 1);
  assert.equal(
    stopped.coefficients.find((entry) => entry.term === "y:x").interval,
    null,
  );
  const slope = separated.coefficients.find((entry) => entry.term === "y:x");
  assert.ok(
    Math.abs(
      slope.interval.lower -
        (slope.estimate - 1.959963984540054 * slope.standardError),
    ) < 1e-12,
  );
  assert.ok(
    Math.abs(
      slope.interval.upper -
        (slope.estimate + 1.959963984540054 * slope.standardError),
    ) < 1e-12,
  );
  assert.equal(separated.reference, "normal");
  assert.equal(count.reference, "normal");
  assert.equal(odds.command, "logistic");
  assert.equal(odds.estimator, "logit");
  assert.equal(odds.coefficientScale, "log odds");
  const mixed = result.memory.modelAudit.comparisons.find(
    (pair) => pair.a === "separated" && pair.b === "count",
  );
  assert.equal(mixed.sameEstimator, false);
  assert.equal(mixed.sameCoefficientScale, false);
  const alias = result.memory.modelAudit.comparisons.find(
    (pair) => pair.a === "stopped" && pair.b === "odds",
  );
  assert.equal(alias.sameEstimator, true);
  assert.equal(alias.sameCoefficientScale, true);
  const after = session.run("replace y = 0 in 1");
  assert.equal(after.rc, 0);
  assert.deepEqual(
    after.memory.modelAudit.models,
    result.memory.modelAudit.models,
  );
});

test("nonlinear sample routes retain fit-time exclusions and fitted inputs", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 30
generate x = (_n-15)/5
generate y = 2*(mod(_n,3)==0)
generate z = _n==7
replace y = 2 in 7
generate w = 1
generate g = ceil(_n/5)
replace w = . in 2
replace g = . in 3
replace y = . in 4
replace x = . in 5
replace w = 0 in 6
quietly logit y x z if _n<=25 [pw=w], vce(cluster g)
estimates store binary
quietly probit y x z if _n<=25 [pw=w], vce(cluster g)
estimates store probit_fit
quietly poisson y x z if _n<=25 [pw=w], vce(cluster g)
estimates store count`);
  assert.equal(result.rc, 0);
  const [binary, probit, count] = result.memory.modelAudit.models;
  assert.deepEqual(binary.sampleAudit, {
    kind: "likelihood",
    rowsInMemory: 30,
    selectedByCommand: 25,
    afterWeight: 23,
    afterCluster: 22,
    completeCases: 20,
    distinctUsed: 19,
    missingVariables: [
      { name: "y", role: "outcome", missingRows: 1 },
      { name: "x", role: "predictor", missingRows: 1 },
    ],
    clusterVariable: "g",
  });
  assert.deepEqual(probit.sampleAudit, binary.sampleAudit);
  assert.equal(count.sampleAudit.distinctUsed, 20);
  assert.equal(binary.observations, 19);
  assert.deepEqual(binary.inputWeightSummary, {
    distinctRows: 19,
    minimum: 1,
    maximum: 1,
  });
  assert.deepEqual(binary.outcomeValueSummary, {
    distinctRows: 19,
    minimum: 0,
    maximum: 1,
  });
  assert.equal(count.outcomeValueSummary.maximum, 2);
  assert.equal(result.memory.modelAudit.comparisons[1].differentOutcomeRows, 6);
  assert.equal("exclusionReason" in binary.sampleAudit, false);
  for (const [stage, observations] of [
    [1, [26, 27, 28, 29, 30]],
    [2, [2, 6]],
    [3, [3]],
    [4, [4, 5]],
    [5, [7]],
  ])
    assert.deepEqual(
      session
        .sampleExclusions({ modelIndex: 0, modelName: "binary", stage })
        .rows.map((row) => row.fitObservation),
      observations,
    );
  assert.deepEqual(
    session.sampleExclusions({ modelIndex: 2, modelName: "count", stage: 5 })
      .rows,
    [],
  );
  const preserved = binary.sampleAudit;
  assert.equal(session.run("gsort -x\nreplace y = 0 in 1").rc, 0);
  assert.deepEqual(
    session.run("display 1").memory.modelAudit.models[0].sampleAudit,
    preserved,
  );
  const moved = session.sampleExclusions({
    modelIndex: 0,
    modelName: "binary",
    stage: 5,
  }).rows[0];
  assert.equal(moved.fitObservation, 7);
  assert.notEqual(moved.currentObservation, 7);
  assert.equal(session.run("drop if z == 1").rc, 0);
  assert.deepEqual(
    session.sampleExclusions({ modelIndex: 0, modelName: "binary", stage: 5 })
      .rows,
    [{ fitObservation: 7, currentObservation: null }],
  );
});

test("nonlinear frequency-weighted N stays separate from distinct source rows", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 20
generate x = (_n-10)/5
generate y = mod(_n,3)==0
generate w = 2
quietly logit y x [fw=w]
estimates store weighted`);
  assert.equal(result.rc, 0);
  const model = result.memory.modelAudit.models[0];
  assert.equal(model.observations, 40);
  assert.equal(model.sampleAudit.distinctUsed, 20);
  assert.deepEqual(model.inputWeightSummary, {
    distinctRows: 20,
    minimum: 2,
    maximum: 2,
  });
});

test("stored model comparison uses fit-time observation identities after sorting", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 6
generate x = _n
generate y = 2 * x
quietly regress y x if x <= 4
estimates store early
gsort -x
quietly regress y x if x >= 3
estimates store late`);
  assert.equal(result.rc, 0);
  const audit = result.memory.modelAudit;
  assert.deepEqual(
    audit.models.map((model) => [model.name, model.observations]),
    [
      ["early", 4],
      ["late", 4],
    ],
  );
  assert.deepEqual(audit.comparisons, [
    {
      a: "early",
      b: "late",
      overlap: 2,
      onlyA: 2,
      onlyB: 2,
      onlyAReasons: [
        {
          stage: 1,
          reason: "outside this command's if, in, or by selection",
          count: 2,
        },
      ],
      onlyBReasons: [
        {
          stage: 1,
          reason: "outside this command's if, in, or by selection",
          count: 2,
        },
      ],
      sameEstimator: true,
      sameCoefficientScale: true,
      sameTerms: true,
      sameCovarianceAndWeightType: true,
      sameReference: true,
      sameWeightExpression: true,
      sameInputWeights: true,
      inputWeightRowsCompared: 2,
      differentInputWeightRows: 0,
      sameOutcome: true,
      sameOutcomeValues: true,
      outcomeRowsCompared: 2,
      differentOutcomeRows: 0,
      sameDesignFingerprint: true,
      designFingerprintRowsCompared: 2,
      differentDesignFingerprintRows: 0,
    },
  ]);
  const changed = consoleSession.run("replace y = y + 1");
  assert.equal(changed.rc, 0);
  assert.deepEqual(changed.memory.modelAudit.comparisons, audit.comparisons);
  assert.deepEqual(changed.memory.modelAudit.models, audit.models);
});

test("absorbed and panel fits compare their fit-time outcomes and input weights", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 12
generate id = ceil(_n/3)
generate t = mod(_n-1,3)+1
generate x = _n
generate y = 2*x + id + t + mod(_n,2)
generate w = id + 1
quietly areg y x [aw=w], absorb(id)
estimates store absorbed
xtset id t
replace y = y + 4 if t == 2
replace w = w + 1 if id == 1
quietly xtreg y x [aw=w], fe
estimates store panel`);
  assert.equal(result.rc, 0);
  const audit = result.memory.modelAudit;
  assert.deepEqual(
    audit.models.map((model) => [
      model.command,
      model.reference,
      model.inputWeightSummary?.distinctRows,
      model.outcomeValueSummary?.distinctRows,
    ]),
    [
      ["areg", "t(7)", 12, 12],
      ["xtreg", "t(7)", 12, 12],
    ],
  );
  assert.ok(
    audit.models[0].coefficients.find((entry) => entry.term === "x")?.interval,
  );
  assert.equal(audit.models[0].fit.rSquared !== null, true);
  assert.equal(audit.comparisons[0].sameInputWeights, false);
  assert.equal(audit.comparisons[0].differentInputWeightRows, 3);
  assert.equal(audit.comparisons[0].sameOutcomeValues, false);
  assert.equal(audit.comparisons[0].differentOutcomeRows, 4);
  assert.equal(audit.comparisons[0].sameDesignFingerprint, null);
  const later = session.run("gsort -x\nreplace y = y + 10\nreplace w = w + 10");
  assert.equal(later.rc, 0);
  assert.deepEqual(later.memory.modelAudit, audit);
});

test("absorbed and panel input summaries include only complete weighted rows", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 12
generate id = ceil(_n/3)
generate t = mod(_n-1,3)+1
generate x = _n
generate y = x + id + mod(_n,2)
generate w = id + 1
replace y = . if t == 3
replace w = . if id == 4
quietly areg y x [aw=w], absorb(id)
estimates store absorbed
xtset id t
quietly xtreg y x [aw=w], fe
estimates store panel`);
  assert.equal(result.rc, 0);
  for (const model of result.memory.modelAudit.models) {
    assert.equal(model.observations, 6);
    assert.deepEqual(model.inputWeightSummary, {
      distinctRows: 6,
      minimum: 2,
      maximum: 4,
    });
    assert.deepEqual(model.outcomeValueSummary, {
      distinctRows: 6,
      minimum: 3,
      maximum: 11,
    });
    assert.equal("inputWeightSource" in model, false);
    assert.equal("outcomeSource" in model, false);
  }
  assert.equal(result.memory.modelAudit.comparisons[0].overlap, 6);
  assert.equal(result.memory.modelAudit.comparisons[0].sameInputWeights, true);
  assert.equal(result.memory.modelAudit.comparisons[0].sameOutcomeValues, true);
});

test("absorbed fit retains each exclusion stage and pages fit-time observations", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 24
generate group = ceil(_n/4)
generate year = mod(_n-1,4)+1
generate region = ceil(group/2)
generate x = year + group/3
generate y = 1 + 0.8*x + mod(_n,3) + group/5
generate w = 1
replace y = . if _n == 3
replace x = . if _n == 4
replace group = . if _n == 5
replace region = . if _n == 6
replace w = 0 if _n == 7
quietly areg y x [aw=w] if _n >= 2, absorb(group) vce(cluster region)
estimates store absorbed`);
  assert.equal(result.rc, 0);
  const model = result.memory.modelAudit.models[0];
  assert.deepEqual(model.sampleAudit, {
    kind: "areg",
    rowsInMemory: 24,
    selectedByCommand: 23,
    completeCases: 21,
    afterAbsorb: 20,
    afterCluster: 19,
    afterWeight: 18,
    missingVariables: [
      { name: "y", role: "outcome", missingRows: 1 },
      { name: "x", role: "predictor", missingRows: 1 },
    ],
    absorbVariable: "group",
    clusterVariable: "region",
    distinctUsed: 18,
  });
  assert.equal("exclusionReason" in model.sampleAudit, false);
  for (const [stage, expected] of [
    [1, [1]],
    [2, [3, 4]],
    [3, [5]],
    [4, [6]],
    [5, [7]],
  ])
    assert.deepEqual(
      session
        .sampleExclusions({ modelIndex: 0, modelName: "absorbed", stage })
        .rows.map((row) => row.fitObservation),
      expected,
    );
  assert.equal(session.run("gsort -year\nreplace y = y + 1").rc, 0);
  assert.deepEqual(session.run("display 1").memory.modelAudit.models[0], model);
  const request = { modelIndex: 0, modelName: "absorbed", stage: 4 };
  const moved = session.sampleExclusions(request).rows[0];
  assert.equal(moved.fitObservation, 6);
  assert.notEqual(moved.currentObservation, 6);
  assert.equal(session.run(`drop in ${moved.currentObservation}`).rc, 0);
  assert.deepEqual(session.sampleExclusions(request).rows, [
    { fitObservation: 6, currentObservation: null },
  ]);
  assert.throws(
    () => session.sampleExclusions({ ...request, stage: 6 }),
    /exclusion list is unavailable/,
  );
});

test("separate datasets never acquire false shared sample identities", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 4
generate x = _n
generate y = x
quietly regress y x
estimates store before
clear
set obs 4
generate x = _n
generate y = x
quietly regress y x
estimates store after`);
  assert.equal(result.rc, 0);
  assert.equal(result.memory.modelAudit.comparisons[0].overlap, 0);
});

test("comparison separates changes in terms and inference from sample overlap", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 12
generate x = _n
generate z = mod(_n, 2)
generate y = 1 + x + z
quietly regress y x
estimates store simple
quietly regress y x z, vce(robust)
estimates store adjusted`);
  assert.equal(result.rc, 0);
  assert.deepEqual(result.memory.modelAudit.comparisons[0], {
    a: "simple",
    b: "adjusted",
    overlap: 12,
    onlyA: 0,
    onlyB: 0,
    onlyAReasons: [],
    onlyBReasons: [],
    sameEstimator: true,
    sameCoefficientScale: true,
    sameTerms: false,
    sameCovarianceAndWeightType: false,
    sameReference: false,
    sameWeightExpression: true,
    sameInputWeights: true,
    inputWeightRowsCompared: 12,
    differentInputWeightRows: 0,
    sameOutcome: true,
    sameOutcomeValues: true,
    outcomeRowsCompared: 12,
    differentOutcomeRows: 0,
    sameDesignFingerprint: null,
    designFingerprintRowsCompared: null,
    differentDesignFingerprintRows: null,
  });
  const adjusted = result.memory.modelAudit.models[1].coefficients;
  assert.ok(
    adjusted.some((entry) => entry.term === "z" && entry.estimate !== null),
  );
  assert.ok(
    adjusted.some(
      (entry) => entry.term === "x" && entry.standardError !== null,
    ),
  );
});

test("model comparison names different weight expressions on the same observations", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 12
generate x = _n
generate y = 1 + x + mod(_n, 2)
generate w1 = 1 + _n
generate w2 = 2 + _n
quietly regress y x [aw=w1]
estimates store first
quietly regress y x [aw=w2]
estimates store second`);
  assert.equal(result.rc, 0);
  const [first, second] = result.memory.modelAudit.models;
  assert.equal(first.specification, "regress y x [aw=w1]");
  assert.equal(second.specification, "regress y x [aw=w2]");
  assert.equal(first.weightExpression, "w1");
  assert.equal(second.weightExpression, "w2");
  assert.deepEqual(result.memory.modelAudit.comparisons[0], {
    a: "first",
    b: "second",
    overlap: 12,
    onlyA: 0,
    onlyB: 0,
    onlyAReasons: [],
    onlyBReasons: [],
    sameEstimator: true,
    sameCoefficientScale: true,
    sameTerms: true,
    sameCovarianceAndWeightType: true,
    sameReference: true,
    sameWeightExpression: false,
    sameInputWeights: false,
    inputWeightRowsCompared: 12,
    differentInputWeightRows: 12,
    sameOutcome: true,
    sameOutcomeValues: true,
    outcomeRowsCompared: 12,
    differentOutcomeRows: 0,
    sameDesignFingerprint: true,
    designFingerprintRowsCompared: 12,
    differentDesignFingerprintRows: 0,
  });
  const changed = session.run("replace w1 = 100");
  assert.equal(changed.rc, 0);
  assert.deepEqual(
    changed.memory.modelAudit.models,
    result.memory.modelAudit.models,
  );
});

test("the same weight expression exposes changed input values at fit", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 8
generate x = _n
generate y = x + mod(_n, 2)
generate w = _n + 1
quietly regress y x [aw=w]
estimates store first
replace w = w + 1 if _n <= 3
quietly regress y x [aw=w]
estimates store second`);
  assert.equal(result.rc, 0);
  const audit = result.memory.modelAudit;
  assert.deepEqual(
    audit.models.map((model) => model.inputWeightSummary),
    [
      { distinctRows: 8, minimum: 2, maximum: 9 },
      { distinctRows: 8, minimum: 3, maximum: 9 },
    ],
  );
  assert.equal("inputWeightSource" in audit.models[0], false);
  assert.equal(audit.comparisons[0].sameWeightExpression, true);
  assert.equal(audit.comparisons[0].sameInputWeights, false);
  assert.equal(audit.comparisons[0].inputWeightRowsCompared, 8);
  assert.equal(audit.comparisons[0].differentInputWeightRows, 3);
  assert.equal(session.run("gsort -x").rc, 0);
  assert.equal(session.run("replace w = 100").rc, 0);
  assert.deepEqual(session.run("drop in 1").memory.modelAudit, audit);
});

test("the same outcome name exposes changed fit-time values on shared rows", () => {
  const session = createConsoleSession();
  const result = session.run(
    `clear\nset obs 8\ngenerate x = _n\ngenerate y = x + mod(_n, 2)\nquietly regress y x\nestimates store first\nreplace y = y + 2 if _n <= 3\nquietly regress y x\nestimates store second`,
  );
  assert.equal(result.rc, 0);
  const audit = result.memory.modelAudit;
  assert.deepEqual(
    audit.models.map((model) => model.outcomeValueSummary),
    [
      { distinctRows: 8, minimum: 2, maximum: 8 },
      { distinctRows: 8, minimum: 4, maximum: 8 },
    ],
  );
  assert.equal("outcomeSource" in audit.models[0], false);
  const pair = audit.comparisons[0];
  assert.equal(pair.sameOutcome, true);
  assert.equal(pair.sameTerms, true);
  assert.equal(pair.sameOutcomeValues, false);
  assert.equal(pair.outcomeRowsCompared, 8);
  assert.equal(pair.differentOutcomeRows, 3);
  assert.equal(session.run("gsort -x").rc, 0);
  assert.equal(session.run("replace y = 100").rc, 0);
  assert.deepEqual(session.run("drop in 1").memory.modelAudit, audit);
});

test("cached fit comparisons update for new estimates and dropped names", () => {
  const session = createConsoleSession();
  const initial = session.run(
    `clear\nset obs 8\ngenerate x = _n\ngenerate y = x + mod(_n, 2)\nquietly regress y x\nestimates store first\nquietly regress y x\nestimates store second`,
  );
  assert.equal(initial.rc, 0);
  const firstAudit = initial.memory.modelAudit;
  const warm = session.run("display 1");
  assert.equal(warm.rc, 0);
  assert.deepEqual(warm.memory.modelAudit, firstAudit);
  const changed = session.run(
    "replace y = y + 1 if _n <= 2\nquietly regress y x\nestimates store third",
  );
  assert.equal(changed.rc, 0);
  assert.deepEqual(
    changed.memory.modelAudit.models.map((model) => model.name),
    ["first", "second", "third"],
  );
  assert.equal(
    changed.memory.modelAudit.comparisons.find(
      (pair) => pair.a === "second" && pair.b === "third",
    ).differentOutcomeRows,
    2,
  );
  const dropped = session.run("estimates drop first");
  assert.equal(dropped.rc, 0);
  assert.deepEqual(
    dropped.memory.modelAudit.models.map((model) => model.name),
    ["second", "third"],
  );
  assert.equal(
    dropped.memory.modelAudit.comparisons[0].differentOutcomeRows,
    2,
  );
});

test("changed predictor values alter fit-time design fingerprints", () => {
  const session = createConsoleSession();
  const result = session.run(
    `clear\nset obs 8\ngenerate x = _n\ngenerate y = x + mod(_n, 2)\nquietly regress y x\nestimates store first\nreplace x = x + 2 if _n <= 3\nquietly regress y x\nestimates store second`,
  );
  assert.equal(result.rc, 0);
  const audit = result.memory.modelAudit;
  assert.equal(audit.models[0].designFingerprintColumns, 1);
  assert.equal("designFingerprintSource" in audit.models[0], false);
  assert.equal(audit.comparisons[0].sameOutcomeValues, true);
  assert.equal(audit.comparisons[0].sameTerms, true);
  assert.equal(audit.comparisons[0].sameDesignFingerprint, false);
  assert.equal(audit.comparisons[0].differentDesignFingerprintRows, 3);
  assert.equal(session.run("gsort -x").rc, 0);
  assert.equal(session.run("replace x = 100").rc, 0);
  assert.deepEqual(session.run("drop in 1").memory.modelAudit, audit);
});

test("fingerprints follow factor interactions and column order, not command order", () => {
  const session = createConsoleSession();
  const result = session.run(
    `clear\nset obs 12\ngenerate x = _n\ngenerate group = mod(_n, 2)\ngenerate y = x + group + mod(_n, 3)\nquietly regress y x group\nestimates store first\nquietly regress y group x\nestimates store reordered\nquietly regress y c.x##i.group\nestimates store interaction\nreplace x = x + 1 if _n <= 2\nquietly regress y c.x##i.group\nestimates store changed`,
  );
  assert.equal(result.rc, 0);
  const pair = result.memory.modelAudit.comparisons;
  assert.equal(
    pair.find((p) => p.a === "first" && p.b === "reordered")
      .sameDesignFingerprint,
    true,
  );
  assert.equal(
    pair.find((p) => p.a === "interaction" && p.b === "changed")
      .differentDesignFingerprintRows,
    2,
  );
});

test("frequency weights compare distinct fitted outcome rows after sorting", () => {
  const session = createConsoleSession();
  const result = session.run(
    `clear\nset obs 8\ngenerate x = _n\ngenerate y = x + mod(_n, 2)\ngenerate w = 2\nquietly regress y x [fw=w]\nestimates store first\ngsort -x\nreplace y = y + 1 if x == 3\nquietly regress y x [fw=w] if x >= 3\nestimates store second`,
  );
  assert.equal(result.rc, 0);
  const pair = result.memory.modelAudit.comparisons[0];
  assert.equal(pair.overlap, 6);
  assert.equal(pair.outcomeRowsCompared, 6);
  assert.equal(pair.differentOutcomeRows, 1);
  assert.equal(pair.sameOutcomeValues, false);
  assert.equal(pair.sameDesignFingerprint, true);
  assert.equal(pair.designFingerprintRowsCompared, 6);
  assert.equal(result.memory.modelAudit.models[0].observations, 16);
  assert.equal(
    result.memory.modelAudit.models[0].outcomeValueSummary.distinctRows,
    8,
  );
});

test("input-weight comparison follows row identities after sorting and restriction", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 8
generate x = _n
generate y = x + mod(_n, 2)
generate w = _n + 1
quietly regress y x [aw=w]
estimates store first
gsort -x
replace w = w + 1 if x <= 3
quietly regress y x [aw=w] if x >= 3
estimates store second`);
  assert.equal(result.rc, 0);
  const comparison = result.memory.modelAudit.comparisons[0];
  assert.equal(comparison.overlap, 6);
  assert.equal(comparison.sameWeightExpression, true);
  assert.equal(comparison.sameInputWeights, false);
  assert.equal(comparison.inputWeightRowsCompared, 6);
  assert.equal(comparison.differentInputWeightRows, 1);
});

test("a collinear term becoming estimable is shown as a model change", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 12
generate x = _n
generate z = 2*x
generate y = x + mod(_n, 2)
quietly regress y x z
estimates store collinear
replace z = z + mod(_n, 3)
quietly regress y x z
estimates store identified`);
  assert.equal(result.rc, 0);
  const [before, after] = result.memory.modelAudit.models;
  assert.equal(
    before.coefficients.find((entry) => entry.status === "omitted").term,
    "o.x",
  );
  assert.equal(
    after.coefficients.find((entry) => entry.term === "x").status,
    "estimated",
  );
  assert.equal(result.memory.modelAudit.comparisons[0].sameTerms, false);
  assert.equal(result.memory.modelAudit.comparisons[0].onlyA, 0);
  assert.equal(result.memory.modelAudit.comparisons[0].onlyB, 0);
});

test("the audit identifies the requested cluster variable", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 12
generate group = ceil(_n / 3)
generate x = _n
generate y = 1 + x + group
quietly regress y x, vce(cluster group)`);
  assert.equal(result.rc, 0);
  assert.equal(
    result.memory.modelAudit.models[0].covariance,
    "clustered by group",
  );
});

test("panel model audit retains higher-level clusters and fit-time intervals", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 24
generate firm = ceil(_n / 4)
generate year = mod(_n - 1, 4) + 1
generate region = ceil(firm / 2)
generate x = year + firm / 3
generate y = 1 + 0.8*x + mod(_n, 3) + firm / 5
xtset firm year
quietly xtreg y x, fe vce(cluster region)
estimates store within
quietly xtreg y x, re vce(cluster region)`);
  assert.equal(result.rc, 0);
  const [within, random] = result.memory.modelAudit.models;
  assert.equal(within.covariance, "clustered by region");
  assert.equal(random.covariance, "clustered by region");
  assert.equal(within.clusters, 3);
  assert.equal(random.clusters, 3);
  assert.equal(within.reference, "t(2)");
  assert.equal(random.reference, "normal");
  assert.equal(
    result.memory.modelAudit.comparisons[0].sameCovarianceAndWeightType,
    true,
  );
  assert.equal(result.memory.modelAudit.comparisons[0].sameReference, false);
  assert.match(within.warnings[0], /Only 3 independent clusters/);
  assert.match(random.warnings[0], /Only 3 independent clusters/);
  assert.ok(within.coefficients.find((entry) => entry.term === "x").interval);
  assert.ok(random.coefficients.find((entry) => entry.term === "x").interval);
});

test("panel sample audit follows fit-time panel, time, cluster, weight, and model-variable filters", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 24
generate firm = ceil(_n / 4)
generate year = mod(_n - 1, 4) + 1
generate region = ceil(firm / 2)
generate x = year + firm / 3
generate y = 1 + 0.8*x + mod(_n, 3) + firm / 5
generate w = 1
replace firm = . if _n == 3
replace year = . if _n == 4
replace region = . if _n == 5
replace w = 0 if _n == 6
replace y = . if _n == 7
replace x = . if _n == 8
xtset firm year
quietly xtreg y x [aw=w] if _n >= 2, fe vce(cluster region)
estimates store within
quietly xtreg y x, re vce(cluster region)
estimates store random
replace y = y + 1`);
  assert.equal(result.rc, 0);
  const [within, random] = result.memory.modelAudit.models;
  assert.deepEqual(within.sampleAudit, {
    kind: "xtreg",
    rowsInMemory: 24,
    selectedByCommand: 23,
    afterPanelId: 22,
    afterTime: 21,
    afterCluster: 20,
    afterWeight: 19,
    completeCases: 17,
    missingVariables: [
      { name: "y", role: "outcome", missingRows: 1 },
      { name: "x", role: "predictor", missingRows: 1 },
    ],
    panelVariable: "firm",
    timeVariable: "year",
    clusterVariable: "region",
    distinctUsed: 17,
  });
  assert.equal(within.observations, 17);
  assert.equal(within.sampleKnown, true);
  assert.equal(random.sampleAudit.afterTime, random.sampleAudit.afterPanelId);
  assert.equal(random.sampleAudit.timeVariable, null);
  assert.equal(random.sampleAudit.afterWeight, random.sampleAudit.afterCluster);
  assert.equal(random.sampleAudit.completeCases, 20);
  assert.equal(random.observations, 20);
  assert.equal(within.sampleMarkerChanged, null);
  assert.equal("exclusionReason" in within.sampleAudit, false);
  for (const [index, total] of [1, 1, 1, 1, 1, 2].entries())
    assert.equal(
      consoleSession.sampleExclusions({
        modelIndex: 0,
        modelName: "within",
        stage: index + 1,
      }).total,
      total,
    );
  const request = { modelIndex: 0, modelName: "within", stage: 4 };
  assert.deepEqual(consoleSession.sampleExclusions(request), {
    total: 1,
    from: 0,
    rows: [{ fitObservation: 4, currentObservation: 4 }],
  });
  assert.equal(consoleSession.run("gsort -x").rc, 0);
  const moved = consoleSession.sampleExclusions(request).rows[0];
  assert.equal(moved.fitObservation, 4);
  assert.notEqual(moved.currentObservation, 4);
  assert.equal(consoleSession.run(`drop in ${moved.currentObservation}`).rc, 0);
  assert.deepEqual(consoleSession.sampleExclusions(request).rows, [
    { fitObservation: 4, currentObservation: null },
  ]);
});

test("panel fit summaries agree with e() and stay with stored estimates", () => {
  const session = createConsoleSession();
  assert.equal(
    session.run(`clear
set obs 24
generate id = ceil(_n/4)
generate t = mod(_n-1,4)+1
generate x = t + id/3
generate y = 1 + 0.8*x + mod(_n,3) + id/5
xtset id t`).rc,
    0,
  );
  const fitAtEstimate = new Map();
  for (const mode of ["fe", "re", "be"]) {
    const result = session.run(
      `quietly xtreg y x, ${mode}\nestimates store ${mode}`,
    );
    assert.equal(result.rc, 0);
    const fit = result.memory.modelAudit.models.find(
      (model) => model.name === mode,
    ).fit;
    assert.equal(fit.panelEstimator, mode);
    assert.equal(fit.panels, 6);
    for (const [field, scalar] of [
      ["withinRSquared", "r2_w"],
      ["betweenRSquared", "r2_b"],
      ["overallRSquared", "r2_o"],
    ]) {
      const read = session.run(`display e(${scalar})`);
      assert.equal(read.rc, 0);
      const printed = Number(read.output.at(-1).lines[0]);
      assert.ok(Math.abs(fit[field] - printed) < 1e-7, `${mode} ${scalar}`);
    }
    fitAtEstimate.set(mode, fit);
  }
  const changed = session.run("replace y = y + 10 if id == 1\ngsort -x");
  assert.equal(changed.rc, 0);
  for (const model of changed.memory.modelAudit.models)
    assert.deepEqual(model.fit, fitAtEstimate.get(model.name));
  const refit = session.run("quietly xtreg y x, fe");
  assert.equal(refit.rc, 0);
  assert.notDeepEqual(
    refit.memory.modelAudit.models.at(-1).fit,
    fitAtEstimate.get("fe"),
  );
  for (const model of refit.memory.modelAudit.models.filter(
    (model) => model.name !== "Current",
  ))
    assert.deepEqual(model.fit, fitAtEstimate.get(model.name));
});

test("FE conditional within variation matches an independent weighted projection", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 24
generate id = ceil(_n/4)
generate t = mod(_n-1,4)+1
generate x = t + id/3 + mod(_n,3)/5
generate z = 0.7*t + sin(_n) + id/4
generate w = 1 + mod(id,3)
generate y = 1 + 0.8*x - 0.4*z + id/5 + mod(_n,3)
xtset id t
quietly xtreg y x z [aw=w], fe
estimates store weighted`);
  assert.equal(result.rc, 0, JSON.stringify(result.output));
  const held = result.memory.modelAudit.models.find(
    (model) => model.name === "weighted",
  );
  const terms = new Map(held.withinVariation.map((term) => [term.term, term]));
  assert.deepEqual([...terms.keys()], ["x", "z"]);
  // Reference: R lm(x_within ~ z_within - 1, weights=w), then weighted
  // residual SS divided by raw weighted within SS. R uses unscaled weights;
  // analytic-weight normalization does not change these ratios or RMS values.
  for (const [name, rawSs, conditionalSs] of [
    ["x", 61.200000000000017, 20.955825098808724],
    ["z", 61.808100276046524, 21.164048024092516],
  ]) {
    const term = terms.get(name);
    // Generated variables use the Console's Stata-style float storage;
    // the R reference above uses double precision throughout.
    assert.ok(Math.abs(term.retainedShare - conditionalSs / rawSs) < 1e-7);
    assert.ok(Math.abs(term.rawWithinRms - Math.sqrt(rawSs / 48)) < 1e-7);
    assert.ok(
      Math.abs(term.conditionalWithinRms - Math.sqrt(conditionalSs / 48)) <
        1e-7,
    );
  }
  const after = session.run("replace y = y + 10 if id == 1\ngsort -t");
  assert.equal(after.rc, 0);
  assert.deepEqual(
    after.memory.modelAudit.models.find((model) => model.name === "weighted")
      .withinVariation,
    held.withinVariation,
  );
  assert.equal(
    session.run("quietly xtreg y x z, re").memory.modelAudit.models.at(-1)
      .withinVariation,
    null,
  );
});

test("an unavailable panel R-squared stays unavailable in the model card", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set seed 2
set obs 30
generate id = ceil(_n/6)
generate t = mod(_n-1,6)+1
generate y = rnormal() + id
xtset id t
quietly xtreg y, fe`);
  assert.equal(result.rc, 0);
  assert.deepEqual(result.memory.modelAudit.models[0].fit, {
    panelEstimator: "fe",
    panels: 5,
    withinRSquared: null,
    betweenRSquared: null,
    overallRSquared: null,
  });
});

test("excluded observation pages are bounded and preserve fit order", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 80
generate firm = ceil(_n / 8)
generate year = mod(_n - 1, 8) + 1
generate x = year + firm / 3
generate y = 1 + 0.8*x + mod(_n, 3)
xtset firm year
quietly xtreg y x if _n >= 70, fe`);
  assert.equal(result.rc, 0);
  const request = { modelIndex: 0, modelName: "Current", stage: 1 };
  const first = consoleSession.sampleExclusions({ ...request, count: 1000 });
  assert.equal(first.total, 69);
  assert.equal(first.rows.length, 50);
  assert.equal(first.rows[0].fitObservation, 1);
  const second = consoleSession.sampleExclusions({ ...request, from: 50 });
  assert.equal(second.rows.length, 19);
  assert.equal(second.rows[0].fitObservation, 51);
  assert.equal(second.rows.at(-1).fitObservation, 69);
  assert.throws(
    () => consoleSession.sampleExclusions({ ...request, stage: 9 }),
    /exclusion list is unavailable/,
  );
});

test("Map sample route snapshot agrees with exclusions and survives later data changes", () => {
  const session = createConsoleSession();
  const result = session.run(`clear
set obs 8
generate x = _n
generate y = 2*x
replace y = . in 5
quietly regress y x if _n >= 4`);
  assert.equal(result.rc, 0);
  const request = { modelIndex: 0, modelName: "Current", limit: 2 };
  const snapshot = session.sampleRouteRows(request);
  assert.deepEqual(snapshot, {
    total: 8,
    used: 4,
    stages: [
      {
        stage: 1,
        reason: "outside this command's if, in, or by selection",
        total: 3,
        fitObservations: [1, 2],
      },
      {
        stage: 2,
        reason: "missing outcome or predictor value",
        total: 1,
        fitObservations: [5],
      },
    ],
  });
  assert.throws(
    () => session.sampleRouteRows({ ...request, modelName: "Other" }),
    /sample route is unavailable/,
  );
  assert.throws(
    () => session.sampleRouteRows({ ...request, limit: 51 }),
    /sample route is unavailable/,
  );
  assert.equal(session.run("gsort -x").rc, 0);
  assert.deepEqual(snapshot.stages[0].fitObservations, [1, 2]);
});

test("panel frequency-weight audit counts source rows separately from reported N", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 20
generate firm = ceil(_n / 4)
generate year = mod(_n - 1, 4) + 1
generate x = year + firm / 3
generate y = 2 + 0.8*x + mod(_n, 3)
generate w = firm
xtset firm year
quietly xtreg y x [fw=w], fe`);
  assert.equal(result.rc, 0);
  const model = result.memory.modelAudit.models[0];
  assert.equal(model.observations, 60);
  assert.equal(model.sampleAudit.distinctUsed, 20);
  assert.equal(model.sampleAudit.afterWeight, 20);
  assert.equal(model.sampleAudit.clusterVariable, null);
});

test("fit-time intervals use each regression's covariance and t reference", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 12
generate x = _n
generate group = ceil(_n / 3)
generate double y = 1 + 0.7*x + mod(_n, 3)
quietly regress y x
estimates store conventional
quietly regress y x, vce(cluster group)
estimates store clustered`);
  assert.equal(result.rc, 0);
  const models = result.memory.modelAudit.models;
  const expected = [
    ["conventional", "t(10)", 0.50654216057571888, 0.83751378348022454],
    ["clustered", "t(3)", 0.63131728120598318, 0.71273866284996024],
  ];
  // Independent R lm/vcov and sandwich::vcovCL(type="HC1") references.
  for (const [index, [name, reference, lower, upper]] of expected.entries()) {
    const model = models[index];
    assert.equal(model.name, name);
    assert.equal(model.reference, reference);
    const x = model.coefficients.find((entry) => entry.term === "x");
    assert.equal(x.status, "estimated");
    assert.ok(Math.abs(x.interval.lower - lower) < 1e-12);
    assert.ok(Math.abs(x.interval.upper - upper) < 1e-12);
  }
  const changed = consoleSession.run("replace y = 0");
  assert.equal(changed.rc, 0);
  assert.deepEqual(changed.memory.modelAudit.models, models);
});

test("omitted terms have no interval while converged logit uses normal reference", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 8
generate x = _n
generate z = 2*x
generate y = x + mod(_n, 2)
quietly regress y x z`);
  assert.equal(result.rc, 0);
  const omitted = result.memory.modelAudit.models[0].coefficients.find(
    (entry) => entry.status === "omitted",
  );
  assert.equal(omitted.interval, null);
  const nonLinear = consoleSession.run(
    "generate t = mod(_n, 2)\nquietly logit t x",
  );
  assert.equal(nonLinear.rc, 0);
  assert.equal(nonLinear.memory.modelAudit.models[0].reference, "normal");
  assert.ok(
    nonLinear.memory.modelAudit.models[0].coefficients.some(
      (entry) => entry.status === "estimated" && entry.interval !== null,
    ),
  );
});

test("a fitted regression retains each sample-exclusion stage after later data edits", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 12
generate x = _n
generate y = 2 * x
generate g = ceil(_n / 3)
generate w = 1
replace y = . if _n == 3
replace x = . if _n == 4
replace g = . if _n == 5
replace w = 0 if _n == 6
quietly regress y x [aw=w] if _n >= 2, vce(cluster g)
estimates store checked`);
  assert.equal(result.rc, 0);
  const model = result.memory.modelAudit.models[0];
  assert.deepEqual(model.sampleAudit, {
    kind: "regress",
    rowsInMemory: 12,
    selectedByCommand: 11,
    completeCases: 9,
    missingVariables: [
      { name: "y", role: "outcome", missingRows: 1 },
      { name: "x", role: "predictor", missingRows: 1 },
    ],
    afterCluster: 8,
    afterWeight: 7,
    distinctUsed: 7,
  });
  assert.equal(model.observations, 7);
  assert.equal(model.clusters, 3);
  assert.equal(model.reference, "t(2)");
  assert.equal(model.fit.rSquared, 1);
  assert.equal("exclusionReason" in model.sampleAudit, false);
  for (const [stage, observations] of [
    [1, [1]],
    [2, [3, 4]],
    [3, [5]],
    [4, [6]],
  ])
    assert.deepEqual(
      consoleSession
        .sampleExclusions({ modelIndex: 0, modelName: "checked", stage })
        .rows.map((row) => row.fitObservation),
      observations,
    );
  const changed = consoleSession.run("replace y = y + 1");
  assert.equal(changed.rc, 0);
  assert.deepEqual(changed.memory.modelAudit.models[0], model);
  const request = { modelIndex: 0, modelName: "checked", stage: 3 };
  assert.equal(consoleSession.run("gsort -x").rc, 0);
  const moved = consoleSession.sampleExclusions(request).rows[0];
  assert.equal(moved.fitObservation, 5);
  assert.notEqual(moved.currentObservation, 5);
  assert.equal(consoleSession.run(`drop in ${moved.currentObservation}`).rc, 0);
  assert.deepEqual(consoleSession.sampleExclusions(request).rows, [
    { fitObservation: 5, currentObservation: null },
  ]);
  assert.throws(
    () => consoleSession.sampleExclusions({ ...request, stage: 5 }),
    /exclusion list is unavailable/,
  );
});

test("missing-variable counts expose overlapping exclusions without double-counting an interaction", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 8
generate x = _n
generate z = _n * _n
generate y = x + z
replace x = . if _n == 2
replace z = . if _n == 2
replace y = . if _n == 3
quietly regress y c.x##c.z`);
  assert.equal(result.rc, 0);
  const audit = result.memory.modelAudit.models[0].sampleAudit;
  assert.equal(audit.selectedByCommand - audit.completeCases, 2);
  assert.deepEqual(audit.missingVariables, [
    { name: "y", role: "outcome", missingRows: 1 },
    { name: "x", role: "predictor", missingRows: 1 },
    { name: "z", role: "predictor", missingRows: 1 },
  ]);
});

test("frequency-weighted N does not masquerade as distinct fitted rows", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 4
generate x = _n
generate y = x + mod(_n, 2)
generate w = _n
quietly regress y x [fw=w]`);
  assert.equal(result.rc, 0);
  const model = result.memory.modelAudit.models[0];
  assert.equal(model.observations, 10);
  assert.equal(model.sampleAudit.distinctUsed, 4);
  assert.equal(model.sampleAudit.afterWeight, 4);
});

test("regression exclusion drilldown keeps frequency weights at source-row scale", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 5
generate x = _n
generate y = x + mod(_n, 2)
generate w = _n
replace w = 0 if _n == 4
quietly regress y x [fw=w]`);
  assert.equal(result.rc, 0);
  const model = result.memory.modelAudit.models[0];
  assert.equal(model.observations, 11);
  assert.equal(model.sampleAudit.distinctUsed, 4);
  assert.deepEqual(
    consoleSession.sampleExclusions({
      modelIndex: 0,
      modelName: "Current",
      stage: 4,
    }).rows,
    [{ fitObservation: 4, currentObservation: 4 }],
  );
});

test("the audit flags a failed fit's changed e(sample) without blaming a sort or drop", () => {
  const consoleSession = createConsoleSession();
  const initial = consoleSession.run(`clear
set obs 8
generate x = _n
generate y = 2 * x
quietly regress y x
estimates store good`);
  assert.equal(initial.rc, 0);
  const fit = initial.memory.modelAudit.models[0];
  assert.equal(fit.sampleMarkerChanged, false);
  const sorted = consoleSession.run("gsort -x");
  assert.equal(sorted.rc, 0);
  assert.equal(sorted.memory.modelAudit.models[0].sampleMarkerChanged, false);
  const reduced = consoleSession.run("keep if x >= 3");
  assert.equal(reduced.rc, 0);
  assert.equal(reduced.memory.modelAudit.models[0].sampleMarkerChanged, false);
  const failed = consoleSession.run("regress y x if _n == 1");
  assert.equal(failed.rc, 2001);
  assert.equal(failed.memory.modelAudit.models[0].sampleMarkerChanged, true);
  assert.deepEqual(
    failed.memory.modelAudit.models[0].sampleAudit,
    fit.sampleAudit,
  );
  const restored = consoleSession.run("estimates restore good");
  assert.equal(restored.rc, 0);
  assert.equal(restored.memory.modelAudit.models[0].sampleMarkerChanged, false);
});

test("an oversized frequency weight fails before expansion and keeps the preceding fit", () => {
  const consoleSession = createConsoleSession();
  const initial = consoleSession.run(`clear
set obs 4
generate x = _n
generate y = x + mod(_n, 2)
generate w = 1
quietly regress y x
estimates store good`);
  assert.equal(initial.rc, 0);
  const before = initial.memory.modelAudit;
  const failed = consoleSession.run(
    "replace w = 500001 if _n == 1\nregress y x [fw=w]",
  );
  assert.equal(failed.rc, 909);
  assert.match(
    failed.output.at(-1).lines.join("\n"),
    /frequency weights exceed 500,000 expanded rows in browser regress/,
  );
  assert.deepEqual(failed.memory.modelAudit, before);
  const sample = consoleSession.run("count if e(sample)");
  assert.equal(sample.rc, 0);
  assert.deepEqual(sample.output.at(-1).lines, ["  4"]);
});

test("the documented frequency-weight expansion boundary still fits", () => {
  const consoleSession = createConsoleSession();
  const result = consoleSession.run(`clear
set obs 4
generate x = _n
generate y = x + mod(_n, 2)
generate w = 125000
quietly regress y x [fw=w]`);
  assert.equal(result.rc, 0);
  const model = result.memory.modelAudit.models[0];
  assert.equal(model.observations, 500000);
  assert.equal(model.sampleAudit.distinctUsed, 4);
});

test("a long model history bounds the visible comparison without discarding stored fits", () => {
  const storedEstimates = new Map();
  for (let i = 0; i < 22; i++)
    storedEstimates.set(`m${i}`, {
      model: {
        command: "regress",
        depvar: "y",
        N: 2,
        vce: "ols",
        ...(i === 0 ? { shownFit: { command: "regress" } } : {}),
        names: ["x"],
        b: [i],
        V: [[1]],
        sample: [0, 1],
        fitRowIds: Float64Array.from([1, 2]),
      },
    });
  const audit = modelAudit({ storedEstimates, estimates: null });
  assert.equal(audit.olderModels, 2);
  assert.equal(audit.models.length, 20);
  assert.equal(audit.models[0].name, "m2");
  assert.equal(audit.comparisons.length, 190);
  assert.equal(storedEstimates.size, 22);
  const restored = modelAudit({
    storedEstimates,
    estimates: storedEstimates.get("m0").model,
  });
  assert.equal(restored.olderModels, 1);
  assert.equal(restored.models.at(-1).name, "m0");
  assert.equal(restored.models.at(-1).specification, null);
  assert.equal(restored.models.length, 21);
});
