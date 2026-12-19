// Series that remember their past. Whether shocks fade decides whether a
// series is stationary; differencing removes a unit root but over-corrects
// a trend; two wandering series line up by chance unless their gap is
// stationary; autocorrelated errors make conventional standard errors too
// small, and with a lagged outcome they bias the slope; a lag's coefficient
// answers a question about timing; and a forecast is scored on periods that
// come after the ones it was fitted to.
import {
  bind,
  choiceFields,
  fakeRegressOutput,
  fixed,
  keepMistakes,
  prose,
  round,
  shuffleChoices,
} from "../generate.js";

const capital = (text) => text[0].toUpperCase() + text.slice(1);
const signed = (x, d) => (x < 0 ? `−${prose(-x, d)}` : prose(x, d));

const stationaryOrNot = {
  id: "stationary-or-not",
  contrast: "stationarity",
  generate(rng) {
    const r = bind(rng);
    const kind = r.pick(["ar", "ar", "walk", "drift", "trend"]);
    const c = round(r.uniform(0.5, 3), 1);
    const rho = r.pick([0.3, 0.5, 0.7, 0.9, 0.95, -0.4]);
    const mu = round(r.uniform(0.1, 0.6), 2);
    const b = round(r.uniform(0.05, 0.4), 2);
    const process = {
      ar: `y_t = ${prose(c, 1)} ${rho < 0 ? "−" : "+"} ${prose(Math.abs(rho), 2)}·y_(t−1) + e_t`,
      walk: "y_t = y_(t−1) + e_t",
      drift: `y_t = ${prose(mu, 2)} + y_(t−1) + e_t`,
      trend: `y_t = ${prose(c, 1)} + ${prose(b, 2)}·t + e_t`,
    }[kind];
    const options = [
      "Stationary: shocks fade, and it keeps returning to a fixed mean",
      "Trend-stationary: shocks fade around a deterministic trend",
      "A unit root: every shock is permanent, and the variance grows with time",
      "Stationary, because its expected change per period is constant",
    ];
    const correct = { ar: 0, walk: 2, drift: 2, trend: 1 }[kind];
    const feedback = {
      ar: {
        1: `There is no t in this equation, so no trend. With |ρ| = ${prose(Math.abs(rho), 2)} below one, each shock shrinks by that factor every period and the series returns to its mean, ${prose(c / (1 - rho), 2)}.`,
        2: `A unit root needs the coefficient on y_(t−1) to be one. At ${signed(rho, 2)}, a shock shrinks every period${Math.abs(rho) >= 0.9 ? ", slowly here, which can look like a unit root in a short sample" : ""}.`,
        3: `The reason is the wrong one: what makes it stationary is that |ρ| < 1, so shocks fade. A constant expected change would describe a series with drift, which is not stationary.`,
      },
      walk: {
        0: "With a coefficient of one on y_(t−1), nothing pulls the series back: each shock stays in the level forever, and the variance grows with t.",
        1: "There is no deterministic trend here, and shocks do not fade. Each one stays in the level forever.",
        3: "The expected change is zero, but that does not make the level stationary: every shock is permanent, and the variance of y_t grows with t.",
      },
      drift: {
        0: `The constant ${prose(mu, 2)} is a drift: it adds to the level every period, and with a coefficient of one on y_(t−1) every shock stays in the level forever.`,
        1: `This series does rise by ${prose(mu, 2)} a period on average, like a trend, but its shocks never fade: the coefficient on y_(t−1) is one. Trend-stationary series return to their trend; this one does not.`,
        3: `A constant expected change, ${prose(mu, 2)}, is what drift means. It says nothing about whether shocks fade, and here they do not: the coefficient on y_(t−1) is one.`,
      },
      trend: {
        0: `The mean, ${prose(c, 1)} + ${prose(b, 2)}t, changes with time, so the series is not stationary around a fixed mean. It is stationary around its trend.`,
        2: "Here a shock e_t affects only y_t and is gone the next period. The series drifts up because of the deterministic term in t, not because shocks accumulate.",
        3: "The reason is the wrong one: the trend makes the mean change with time, so the series is not stationary; it is stationary around its trend.",
      },
    }[kind];
    return {
      prompt: `A series follows\n\n${process}\n\nwhere e_t is independent noise with mean zero and constant variance. Which describes it?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, correct, rng, feedback), {
        correct: {
          ar: "Right: with |ρ| < 1, shocks fade.",
          walk: "Right: a random walk keeps every shock.",
          drift: "Right: a random walk with drift keeps every shock.",
          trend: "Right: shocks fade around the trend line.",
        }[kind],
      }),
      explanation: {
        ar: `A shock to y_t shows up as (${signed(rho, 2)})^k times itself k periods later, which dies out because |ρ| < 1. The series keeps returning to c/(1 − ρ) = ${prose(c / (1 - rho), 2)}, and its variance does not grow.`,
        walk: "Substituting backward, y_t is y_0 plus the sum of every shock so far, so shocks never fade and the variance grows in proportion to t. Differencing gives e_t, which is stationary.",
        drift: `Substituting backward, y_t = y_0 + ${prose(mu, 2)}t + the sum of every shock so far. The drift makes it trend upward, and the accumulated shocks make it wander away from any line; differencing gives ${prose(mu, 2)} + e_t, which is stationary.`,
        trend: `The series is a straight line, ${prose(c, 1)} + ${prose(b, 2)}t, plus noise that does not accumulate. Take out the trend and what is left is stationary; difference it and you over-correct.`,
      }[kind],
    };
  },
};

const acfTable = {
  id: "acf-table",
  contrast: "stationarity",
  generate(rng) {
    const r = bind(rng);
    const kind = r.pick(["geometric", "slow", "flat"]);
    const T = r.pick([120, 200, 300, 500]);
    let acf;
    let rho = 0;
    if (kind === "geometric") {
      rho = r.pick([0.4, 0.5, 0.6, 0.7]);
      acf = [1, 2, 3, 4, 5].map((k) => rho ** k + r.uniform(-0.03, 0.03));
    } else if (kind === "slow") {
      const start = r.uniform(0.96, 0.99);
      const step = r.uniform(0.012, 0.025);
      acf = [1, 2, 3, 4, 5].map((k) => start - step * (k - 1));
    } else acf = [1, 2, 3, 4, 5].map(() => r.uniform(-0.07, 0.07));
    const options = [
      "Stationary with short memory: clearly nonzero at lag 1, then dying out within a few lags",
      "Probably a unit root: the autocorrelations stay near one and barely decline",
      "No autocorrelation at all: the values look like independent noise",
      ...(kind === "slow"
        ? ["Stationary, because every autocorrelation is below one"]
        : []),
    ];
    const correct = { geometric: 0, slow: 1, flat: 2 }[kind];
    const feedback = {
      geometric: {
        1: `These fall roughly by a factor of ${prose(rho, 1)} each lag, to near zero by lag 5. A unit root shows autocorrelations that stay near one.`,
        2: `The first autocorrelation, ${fixed(acf[0], 2)}, is far from zero for ${T} observations, where noise alone would rarely exceed about ${prose(2 / Math.sqrt(T), 2)}.`,
      },
      slow: {
        0: "These do not die out: after five lags they are still above 0.85. A stationary series with short memory loses most of its autocorrelation within a few lags.",
        2: "These are near one, the opposite of independent noise.",
        3: "Sample autocorrelations of a random walk are below one too. What marks a unit root is that they stay near one and fall off slowly, roughly in a straight line. A unit-root test is the next step.",
      },
      flat: {
        0: `None of these is far from zero: with ${T} observations, noise alone produces autocorrelations of about ±${prose(2 / Math.sqrt(T), 2)}.`,
        1: "A unit root shows autocorrelations near one. These are all close to zero.",
      },
    }[kind];
    return {
      prompt: `The table gives the sample autocorrelations of a series of ${T} observations at lags 1 to 5.\n\nWhat do they suggest?`,
      display: {
        kind: "table",
        columns: ["Lag", "1", "2", "3", "4", "5"],
        rows: [["Autocorrelation", ...acf.map((a) => fixed(a, 2))]],
      },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, correct, rng, feedback), {
        correct: {
          geometric:
            "Right: geometric decay is the signature of a stationary AR(1).",
          slow: "Right: autocorrelations that hug one suggest a unit root.",
          flat: "Right: nothing here is beyond what noise produces.",
        }[kind],
      }),
      explanation: {
        geometric: `A stationary AR(1) with coefficient ρ has autocorrelation ρ^k at lag k. These fall roughly as ${prose(rho, 1)}^k, so shocks fade within a few periods.`,
        slow: "A random walk's sample autocorrelations start near one and decline slowly and almost linearly, because every shock stays in the level. Differencing such a series, or a unit-root test, is the next step.",
        flat: `With ${T} observations, autocorrelations of independent noise fall within about ±2/√${T} = ±${prose(2 / Math.sqrt(T), 2)} of zero most of the time. All five do, so there is no sign of memory.`,
      }[kind],
    };
  },
};

const differencing = {
  id: "differencing",
  contrast: "differencing",
  generate(rng) {
    const r = bind(rng);
    if (rng() < 0.5) {
      const drift = rng() < 0.5;
      const k = round(r.uniform(0.1, 0.8), 2);
      const a = round(r.uniform(1, 5), 1);
      const process = drift
        ? `y_t = ${prose(k, 2)} + y_(t−1) + e_t`
        : `y_t = ${prose(a, 1)} + ${prose(k, 2)}·t + e_t`;
      const options = [
        `${prose(k, 2)} + e_t: independent noise around ${prose(k, 2)}, stationary`,
        `${prose(k, 2)} + e_t − e_(t−1): stationary, but with a lag-one autocorrelation of −0.5`,
        "Still a random walk: differencing changes nothing",
        "Zero plus noise: differencing removes the constant as well",
      ];
      const feedback = drift
        ? {
            1: `The shock enters once: y_t − y_(t−1) = ${prose(k, 2)} + e_t, because the lagged level cancels exactly. Two shocks would appear only if the noise were not accumulating, as in a trend plus noise.`,
            2: `Differencing a random walk removes its unit root: y_t − y_(t−1) = ${prose(k, 2)} + e_t, which does not wander.`,
            3: `The drift survives differencing: it is the average change per period, ${prose(k, 2)}.`,
          }
        : {
            0: `The noise enters twice: y_t − y_(t−1) = ${prose(k, 2)} + e_t − e_(t−1). Neighboring differences share a shock with opposite signs, so they are negatively correlated.`,
            2: "This series has no unit root to begin with; its shocks do not accumulate. Differencing gives the trend slope plus a difference of two shocks.",
            3: `The trend slope survives differencing: it is the average change per period, ${prose(k, 2)}.`,
          };
      return {
        prompt: `A series follows\n\n${process}\n\nwhere e_t is independent noise with constant variance. What is its first difference, y_t − y_(t−1)?`,
        kind: "choice",
        ...choiceFields(shuffleChoices(options, drift ? 0 : 1, rng, feedback), {
          correct: drift
            ? "Right: differencing a random walk with drift leaves the drift plus noise."
            : "Right: differencing a trend plus noise over-corrects.",
        }),
        explanation: drift
          ? `The lagged level cancels, leaving ${prose(k, 2)} + e_t: stationary, with mean ${prose(k, 2)}. Differencing is the right way to make a unit-root series stationary.`
          : `The trend term differences to ${prose(k, 2)}, and the noise to e_t − e_(t−1), whose lag-one autocorrelation is −0.5. The differenced series is stationary but over-differenced: removing the trend by regression would have been the better choice.`,
      };
    }
    const T = r.pick([6, 7, 8]);
    const start = round(r.uniform(50, 120), 1);
    const steps = Array.from({ length: T - 1 }, () =>
      round(r.normalish(1.2, 1.5), 1),
    );
    const levels = [start];
    for (const s of steps) levels.push(round(levels.at(-1) + s, 1));
    const answer = (levels.at(-1) - levels[0]) / (T - 1);
    const mean = levels.reduce((s, v) => s + v, 0) / T;
    const decimals = 2;
    return {
      prompt: `The table gives a series over ${T} periods. What is the average of its first differences, y_t − y_(t−1)? Give ${decimals} decimals.`,
      display: {
        kind: "table",
        columns: ["Period", ...levels.map((_, i) => String(i + 1))],
        rows: [["y", ...levels.map((v) => fixed(v, 1))]],
      },
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: `Right: the differences add up to the last value minus the first, so the average is (${fixed(levels.at(-1), 1)} − ${fixed(levels[0], 1)})/${T - 1} = ${fixed(answer, decimals)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: levels.at(-1) - levels[0],
              message: `That is the total change. There are ${T - 1} differences, so divide by ${T - 1}.`,
            },
            {
              value: (levels.at(-1) - levels[0]) / T,
              message: `${T} levels give ${T - 1} differences, not ${T}.`,
            },
            {
              value: mean,
              message:
                "That is the mean of the levels. The question asks for the mean of the changes.",
            },
          ],
          decimals,
        ),
        default:
          "Take each period's value minus the one before, then average those differences.",
      },
      explanation: `The ${T - 1} differences telescope: their sum is the last level minus the first. Their mean, ${fixed(answer, decimals)}, estimates the drift of a random walk with drift, the one number differencing keeps from the level.`,
    };
  },
};

const PAIRS = [
  {
    y: "cheese",
    x: "phd",
    yText: "per-person cheese consumption",
    xText: "the number of doctorates awarded in engineering",
  },
  {
    y: "sales",
    x: "rainfall",
    yText: "a city's cumulative software sales",
    xText: "cumulative rainfall in a distant country",
  },
  {
    y: "gdp",
    x: "storks",
    yText: "a country's real GDP",
    xText: "the number of nesting storks counted in a national park",
  },
];

const spurious = {
  id: "spurious",
  contrast: "spurious",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(PAIRS);
    const T = r.int(40, 80);
    const b = r.uniform(0.6, 3);
    const t = r.uniform(10, 20);
    const dw = round(r.uniform(0.12, 0.35), 2);
    const output = fakeRegressOutput({
      depvar: s.y,
      coefficients: [
        { name: s.x, b, se: b / t },
        { name: "_cons", b: r.uniform(5, 40), se: r.uniform(1, 4) },
      ],
      n: T,
      // With one regressor, F = t², which pins down R-squared.
      r2: (t * t) / (t * t + T - 2),
      rmse: r.uniform(2, 8),
    });
    const options = [
      "A spurious regression: two wandering series line up by chance, and the t statistic does not have its usual distribution",
      `Strong evidence of a link: the t statistic is far above 2`,
      "Heteroskedasticity: robust standard errors would make the inference valid",
      "A cointegrating relation, since the R-squared is high",
    ];
    const feedback = {
      1: `Between two independent random walks, the usual 5% test rejects “no relation” most of the time, and the t statistic grows with the length of the series. Its usual critical values do not apply when the residuals wander like this.`,
      2: "Robust standard errors allow for unequal variances, not for residuals that behave like a random walk. The t statistic still grows with the sample size even when there is no relation.",
      3: `Cointegration needs residuals that are stationary. A Durbin–Watson statistic of ${prose(dw, 2)} means the residuals are close to a random walk themselves, the mark of a spurious regression.`,
    };
    return {
      prompt: `Over ${T} years, ${s.yText} (${s.y}) and ${s.xText} (${s.x}) both drift upward with no obvious link. A regression of one on the other gives the output below, and the Durbin–Watson statistic of its residuals is ${prose(dw, 2)}.\n\nWhat is going on?`,
      display: { kind: "output", text: output.text },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: high R-squared, a huge t and a tiny Durbin–Watson are the classic signs of a spurious regression.",
      }),
      explanation: `When both series have unit roots and no real link, the residuals inherit a unit root, so the t statistic diverges and R-squared stays high in any sample. An R-squared well above the Durbin–Watson statistic is the warning sign. Regress differences on differences, or test the residuals for a unit root, before reading anything into the slope.`,
    };
  },
};

const COINT = [
  {
    y: "consumption",
    x: "income",
    text: "quarterly log consumption and log disposable income",
  },
  {
    y: "long rate",
    x: "short rate",
    text: "the ten-year and the three-month interest rate",
  },
  {
    y: "price A",
    x: "price B",
    text: "the prices of two grades of crude oil",
  },
  {
    y: "series A",
    x: "series B",
    text: "two unrelated price indexes from different countries",
  },
];

const spuriousOrCointegrated = {
  id: "spurious-or-cointegrated",
  contrast: "spurious",
  generate(rng) {
    const r = bind(rng);
    const coint = rng() < 0.5;
    const s = coint ? r.pick(COINT.slice(0, 3)) : r.pick(COINT);
    const T = r.pick([120, 160, 200, 240]);
    const stat = coint ? r.uniform(-6.5, -4.2) : r.uniform(-2.3, -0.8);
    const acf = coint ? r.uniform(0.3, 0.6) : r.uniform(0.93, 0.98);
    const r2 = r.uniform(0.85, 0.98);
    const options = [
      "Cointegrated: the residuals are stationary, so the levels share a long-run relation",
      "Spurious: the residuals wander like a random walk, so the fit means nothing",
      "Nothing can be said without differencing both series first",
      "Cointegrated, because the R-squared is above 0.8",
    ];
    const feedback = coint
      ? {
          1: `A spurious regression leaves residuals with a unit root. These have a lag-one autocorrelation of ${prose(acf, 2)}, and the residual test rejects a unit root.`,
          2: "Differencing first throws away exactly what is interesting here: the long-run relation in levels. With stationary residuals, the levels regression is meaningful, and an error-correction model uses both.",
          3: "R-squared is high in spurious regressions too. The evidence for cointegration is the residual test, which rejects a unit root here.",
        }
      : {
          0: `Stationary residuals would be the evidence for cointegration, and these are not: their lag-one autocorrelation is ${prose(acf, 2)}, and the test statistic ${signed(stat, 2)} is nowhere near the critical value.`,
          2: "Something can be said from the levels regression: its residuals fail the unit-root test, which marks the relation as spurious. Differences are the next step, not a prerequisite.",
          3: `R-squared is high in spurious regressions too. The evidence is in the residuals, and here they do not reject a unit root.`,
        };
    return {
      prompt: `${capital(s.text)} each have a unit root. A regression of ${s.y} on ${s.x} over ${T} periods has an R-squared of ${prose(r2, 2)}. Its residuals have a lag-one autocorrelation of ${prose(acf, 2)}, and an Engle–Granger test on them gives ${signed(stat, 2)}; the 5% critical value is −3.34.\n\nWhat do you conclude?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, coint ? 0 : 1, rng, feedback), {
        correct: coint
          ? "Right: stationary residuals between two unit-root series mean cointegration."
          : "Right: residuals with a unit root mean the relation is spurious.",
      }),
      explanation: coint
        ? `The test statistic, ${signed(stat, 2)}, is below −3.34, so the residuals reject a unit root: the two series wander together and their gap is stationary. That is cointegration, and the levels regression estimates a real long-run relation.`
        : `The test statistic, ${signed(stat, 2)}, is above −3.34, so a unit root in the residuals cannot be rejected: the gap between the series wanders too. The high R-squared is the spurious kind. The critical value is more negative than the usual −2.86 because the residuals come from an estimated regression.`,
    };
  },
};

const autocorrelationSe = {
  id: "autocorrelation-se",
  contrast: "autocorrelation",
  generate(rng) {
    const r = bind(rng);
    const lagged = rng() < 0.4;
    const s = r.pick([
      { y: "monthly electricity demand", x: "temperature" },
      { y: "quarterly retail sales", x: "consumer confidence" },
      { y: "weekly ticket sales", x: "the team's winning percentage" },
    ]);
    const options = [
      "The slope is unbiased, but conventional standard errors are too small; use Newey–West (HAC) standard errors",
      "The slope is biased, because the lagged outcome is correlated with the autocorrelated error",
      "Nothing important: autocorrelation matters only for forecasting",
      "Heteroskedasticity-robust standard errors fix it",
    ];
    const feedback = lagged
      ? {
          0: `That holds when the regressors are strictly exogenous. Here y_(t−1) contains u_(t−1), and with autocorrelated errors u_(t−1) is correlated with u_t, so the lagged outcome is correlated with the error and the slope is biased, even in large samples.`,
          2: "With a lagged outcome among the regressors, autocorrelated errors bias the estimates themselves, not just the forecasts.",
          3: "Robust standard errors allow for unequal variances, not for correlation over time, and no standard error fixes a biased slope.",
        }
      : {
          1: `There is no lagged outcome here, and ${s.x} is unrelated to the errors at every date, so the slope is unbiased. What the autocorrelation breaks is the standard error.`,
          2: `With ${s.x} and the errors both positively autocorrelated, the conventional formula understates the slope's sampling variation, so t statistics are too large and intervals too narrow.`,
          3: "Robust standard errors allow for unequal variances but still treat periods as independent. Newey–West standard errors allow for correlation across nearby periods.",
        };
    return {
      prompt: `You regress ${s.y} on ${lagged ? `its own value last period and on ${s.x}` : s.x}, using ten years of data. ${capital(s.x)} moves slowly${lagged ? "" : " and is unrelated to the errors at every date"}, and the residuals are strongly positively autocorrelated: this period's error resembles last period's.\n\nWhat does the autocorrelation do?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, lagged ? 1 : 0, rng, feedback), {
        correct: lagged
          ? "Right: a lagged outcome plus autocorrelated errors means endogeneity."
          : "Right: the slope survives; the standard error does not.",
      }),
      explanation: lagged
        ? "The lagged outcome y_(t−1) was built from last period's error, and last period's error predicts this period's, so a regressor is correlated with the error. That is endogeneity, and it biases the slopes in samples of any size."
        : `With a strictly exogenous regressor, autocorrelated errors leave least squares unbiased. But when ${s.x} and the errors are both positively autocorrelated, each period carries less new information than the conventional formula assumes, so that formula's standard errors are too small. Newey–West standard errors correct them.`,
      tool: lagged
        ? "a model that removes the autocorrelation, or an instrument for the lagged outcome"
        : "Newey–West (HAC) standard errors",
    };
  },
};

const LAG_STORIES = [
  {
    y: "housing starts in thousands",
    x: "the mortgage rate in percentage points",
    sign: -1,
    b: [8, 20],
  },
  {
    y: "weekly sales in thousands of dollars",
    x: "advertising spending in thousands of dollars",
    sign: 1,
    b: [0.5, 2.5],
  },
];

const lagEffects = {
  id: "lag-effects",
  contrast: "lags",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(LAG_STORIES);
    const decimals = 2;
    if (rng() < 0.35) {
      // A lagged outcome: the long-run effect of a permanent change.
      const rho = r.pick([0.3, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8]);
      const beta = s.sign * round(r.uniform(...s.b), 2);
      const answer = beta / (1 - rho);
      return {
        prompt: `A model relates y, ${s.y}, to x, ${s.x}:\n\ny_t = α + ${prose(rho, 2)}·y_(t−1) ${beta < 0 ? "−" : "+"} ${prose(Math.abs(beta), 2)}·x_t + u_t\n\nIf x rises by one unit and stays there, by how much does y eventually change? Give ${decimals} decimals.`,
        kind: "number",
        answer,
        decimals,
        feedback: {
          correct: `Right: ${signed(beta, 2)}/(1 − ${prose(rho, 2)}) = ${fixed(answer, decimals)}.`,
          mistakes: keepMistakes(
            answer,
            [
              {
                value: beta,
                message: `That is the effect in the first period. Each period's change in y feeds into the next through the lagged outcome, so the effect builds up to ${signed(beta, 2)}/(1 − ${prose(rho, 2)}).`,
              },
              {
                value: beta / (1 + rho),
                message:
                  "The sum is β(1 + ρ + ρ² + …) = β/(1 − ρ), not β/(1 + ρ).",
              },
              {
                value: beta * (1 + rho),
                message:
                  "That counts only the first two periods. The feedback through y_(t−1) continues: β(1 + ρ + ρ² + …) = β/(1 − ρ).",
              },
              {
                value: beta * rho,
                message:
                  "That is the second period's extra effect from the first period's change in y. The eventual change adds up every period's contribution.",
              },
            ],
            decimals,
          ),
          default:
            "In the new steady state y is the same every period: solve y = α + ρy + β(x + 1).",
        },
        explanation: `In the first period y moves by ${signed(beta, 2)}; the next period it moves again because y_(t−1) moved, and so on, adding β(1 + ρ + ρ² + …) = β/(1 − ρ) = ${fixed(answer, decimals)}. The same answer comes from the steady state, where y_t = y_(t−1).`,
      };
    }
    const b0 = round(r.uniform(...s.b), 2);
    const b1 = round(b0 * r.uniform(0.4, 0.9), 2);
    const b2 = round(b0 * r.uniform(0.1, 0.4), 2);
    const [c0, c1, c2] = [b0, b1, b2].map((v) => s.sign * v);
    const ask = r.pick(["impact", "temporary", "permanent1", "longrun"]);
    const answer = {
      impact: c0,
      temporary: c2,
      permanent1: c0 + c1,
      longrun: c0 + c1 + c2,
    }[ask];
    const question = {
      impact: `Suppose x rises by one unit this period. By how much does y change this period?`,
      temporary: `Suppose x rises by one unit for a single period, then returns to its old value. By how much is y higher (or lower) two periods after the rise?`,
      permanent1: `Suppose x rises by one unit and stays there. By how much has y changed one period after the rise?`,
      longrun: `Suppose x rises by one unit and stays there. By how much has y changed once all the lags have worked through?`,
    }[ask];
    const all = [
      {
        key: "impact",
        value: c0,
        message: `That is β0, the effect in the period of the change.`,
      },
      {
        key: "temporary",
        value: c2,
        message:
          "That is β2, the effect two periods after a one-time change. A lasting change keeps contributing through every lag.",
      },
      {
        key: "permanent1",
        value: c0 + c1,
        message:
          "That is β0 + β1, the effect one period after a lasting change.",
      },
      {
        key: "longrun",
        value: c0 + c1 + c2,
        message:
          "That is β0 + β1 + β2, the long-run effect of a lasting change. A one-time change contributes through one lag at a time.",
      },
      {
        key: "b1",
        value: c1,
        message: "That is β1, the effect one period after a one-time change.",
      },
    ];
    return {
      prompt: `A distributed-lag model relates y, ${s.y}, to x, ${s.x}. The table gives its coefficients, each per one-unit rise in x.\n\n${question} Give ${decimals} decimals.`,
      display: {
        kind: "table",
        columns: ["x_t (β0)", "x_(t−1) (β1)", "x_(t−2) (β2)"],
        rows: [[fixed(c0, 2), fixed(c1, 2), fixed(c2, 2)]],
      },
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: {
          impact: `Right: β0 = ${fixed(c0, 2)}.`,
          temporary: `Right: two periods after a one-time change, only β2 = ${fixed(c2, 2)} is at work.`,
          permanent1: `Right: β0 + β1 = ${fixed(c0, 2)} + ${fixed(c1, 2)} = ${fixed(answer, decimals)}.`,
          longrun: `Right: β0 + β1 + β2 = ${fixed(answer, decimals)}.`,
        }[ask],
        mistakes: keepMistakes(
          answer,
          all
            .filter((m) => m.key !== ask)
            .map(({ value, message }) => ({ value, message })),
          decimals,
        ),
        default:
          "A one-time change shows up in y through one coefficient at a time; a lasting change adds the coefficients up to the lag in question.",
      },
      explanation: `A change in x_t reaches y through β0 at once, β1 a period later and β2 two periods later. A one-time change contributes one coefficient at each date; a lasting change keeps contributing, so its effect after k periods is β0 + … + βk, and in the long run ${fixed(c0 + c1 + c2, 2)}.`,
    };
  },
};

const forecastEval = {
  id: "forecast-eval",
  contrast: "forecast-eval",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick([
      {
        what: "monthly sales for a chain of stores",
        span: "2015 to 2024",
        unit: "months",
      },
      { what: "daily electricity demand", span: "five years", unit: "days" },
      {
        what: "weekly flu hospitalizations",
        span: "ten seasons",
        unit: "weeks",
      },
    ]);
    if (rng() < 0.5) {
      const options = [
        `Fit on the earlier ${s.unit} and score forecasts of later ones, moving the forecast origin forward each time`,
        `Hold out a random 20% of the ${s.unit} and score the model on them`,
        "Report the R-squared of the model fitted to all the data",
        `Ten-fold cross-validation with the ${s.unit} shuffled`,
      ];
      const feedback = {
        1: `A random holdout puts ${s.unit} from the middle of the series in the test set, with their neighbors on both sides in the training set. The model is then scored on interpolating, with information from the future, which a real forecast never has.`,
        2: "In-sample fit rewards a model for describing data it has already seen, so a model that overfits looks best. A forecast is judged on data it has not seen.",
        3: `Shuffling ${s.unit} before splitting leaks the future into training, just as a random holdout does, and nearby ${s.unit} are correlated, so the test folds are not independent of the training folds.`,
      };
      return {
        prompt: `You are building a model to forecast ${s.what} one period ahead, with data covering ${s.span}.\n\nHow should you estimate how well it will forecast?`,
        kind: "choice",
        ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
          correct:
            "Right: score the model only on periods after the ones it was fitted to.",
        }),
        explanation: `A forecast uses the past to predict the future, so its evaluation must do the same: fit on data up to a date, forecast the next period, move the date forward and repeat. Any split that lets later data into the fit reports an error the forecaster will never achieve.`,
        tool: "a rolling-origin evaluation, fitting on the past and scoring on later periods",
      };
    }
    const rolling = round(r.uniform(9, 16), 1);
    const random = round(rolling * r.uniform(0.45, 0.7), 1);
    const inSample = round(random * r.uniform(0.7, 0.9), 1);
    const options = [
      `${prose(rolling, 1)}, from forecasting each later period with a model fitted to the earlier ones`,
      `${prose(random, 1)}, from a random 20% holdout`,
      `${prose(inSample, 1)}, the in-sample root mean squared error`,
      `The average of the three, ${prose((rolling + random + inSample) / 3, 1)}`,
    ];
    const feedback = {
      1: `The random holdout scored the model on ${s.unit} surrounded by training data on both sides, an easier task than forecasting. Its error, ${prose(random, 1)}, understates what the forecasts will miss by.`,
      2: "In-sample error measures fit to data the model has already seen, and it is the most optimistic of the three.",
      3: "Averaging a valid estimate with two optimistic ones gives an optimistic estimate. Only the chronological evaluation mimics the real task.",
    };
    return {
      prompt: `A model to forecast ${s.what} one period ahead was evaluated three ways, giving the root mean squared errors in the table.\n\nWhich number should you report as the error to expect from its forecasts?`,
      display: {
        kind: "table",
        columns: ["Evaluation", "Root mean squared error"],
        rows: [
          ["Rolling origin, later periods", fixed(rolling, 1)],
          ["Random 20% holdout", fixed(random, 1)],
          ["In sample", fixed(inSample, 1)],
        ],
      },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: only the chronological evaluation forecasts the way the model will be used.",
      }),
      explanation: `The rolling-origin error, ${prose(rolling, 1)}, comes from the task the model will face: predicting periods it has not seen from the periods before them. The other two let the model see the future or the test data, so they are smaller and wrong for this purpose.`,
    };
  },
};

export default {
  id: "time-series",
  title: "Time, trends and forecasts",
  stage: 6,
  level: "Intermediate",
  summary:
    "Tell stationary series from unit roots and trends, say what differencing does, recognize spurious regressions and cointegration, see what autocorrelation does to standard errors, read a lag, and score forecasts in time order.",
  skills: [
    "stationarity",
    "differencing",
    "spurious regression",
    "autocorrelation",
    "distributed lags",
    "chronological evaluation",
  ],
  items: [
    stationaryOrNot,
    acfTable,
    differencing,
    spurious,
    spuriousOrCointegrated,
    autocorrelationSe,
    lagEffects,
    forecastEval,
  ],
};
