// Reading regression output in a fixed order: the number of observations
// and the outcome first, then the coefficient the question is about and its
// units, then its standard error, t, p and interval, and R² last. The output
// is generated, so every column agrees with every other, and a model is
// drawn fresh for each item.
import {
  bind,
  choiceFields,
  fakeRegressOutput,
  fixed,
  keepMistakes,
  prose,
  round,
  shuffleChoices,
  softwareNumber,
} from "../generate.js";

// An outcome with a focal regressor and a control. `per` names the focal
// variable's unit; `b` ranges are for the coefficients.
const MODELS = [
  {
    depvar: "wage",
    outcome: "hourly wage",
    yUnits: "dollars an hour",
    rows: "workers",
    focal: {
      name: "educ",
      what: "years of schooling",
      one: "One more year of schooling",
      per: "year of schooling",
      b: [0.8, 2.2],
    },
    control: {
      name: "exper",
      what: "years of experience",
      held: "experience",
      b: [0.05, 0.4],
    },
    cons: [-8, 2],
    rmse: [6, 10],
  },
  {
    depvar: "score",
    outcome: "exam score",
    yUnits: "points",
    rows: "students",
    focal: {
      name: "hours",
      what: "hours studied",
      one: "One more hour of study",
      per: "hour of study",
      b: [0.8, 2.5],
    },
    control: {
      name: "classsize",
      what: "class size",
      held: "class size",
      b: [-0.4, 0.1],
    },
    cons: [45, 60],
    rmse: [9, 14],
  },
  {
    depvar: "price",
    outcome: "sale price",
    yUnits: "thousand dollars",
    rows: "houses",
    focal: {
      name: "sqft100",
      what: "floor area (hundreds of square feet)",
      one: "One hundred more square feet",
      per: "hundred square feet",
      b: [8, 16],
    },
    control: {
      name: "age",
      what: "house age (years)",
      held: "house age",
      b: [-1.2, 0.3],
    },
    cons: [20, 80],
    rmse: [40, 70],
  },
  {
    depvar: "turnout",
    outcome: "turnout",
    yUnits: "percentage points",
    rows: "precincts",
    focal: {
      name: "rain",
      what: "election-day rainfall (inches)",
      one: "One more inch of rain",
      per: "inch of rain",
      b: [-3, -0.8],
    },
    control: {
      name: "income",
      what: "median income (thousands of dollars)",
      held: "median income",
      b: [0.05, 0.3],
    },
    cons: [35, 50],
    rmse: [6, 10],
  },
];

/** x to four significant digits, so the printed output shows it exactly. */
const sig = (x) => Number(x.toPrecision(4));

/**
 * A model and its output. `clear` keeps every |t| away from 2, so whether
 * an interval excludes zero is never a near thing.
 */
function drawModel(r, { robust = false, clear = false } = {}) {
  const m = r.pick(MODELS);
  const n = r.int(150, 3000);
  const missing = r.int(18, 340);
  const tFor = (lo, hi) => {
    let t;
    do t = r.uniform(lo, hi);
    while (clear && Math.abs(t) > 1.6 && Math.abs(t) < 2.5);
    return t;
  };
  const bFocal = sig(r.uniform(...m.focal.b));
  const bControl = sig(r.uniform(...m.control.b));
  const cons = sig(r.uniform(...m.cons));
  const coefficients = [
    { name: m.focal.name, b: bFocal, se: sig(Math.abs(bFocal) / tFor(1.1, 7)) },
    {
      name: m.control.name,
      b: bControl,
      se: sig(Math.abs(bControl) / tFor(0.3, 4.5)),
    },
    {
      name: "_cons",
      b: cons,
      se: sig(r.uniform(0.6, 3) * (1 + Math.abs(cons) / 20)),
    },
  ];
  const r2 = r.uniform(0.04, 0.5);
  const rmse = r.uniform(...m.rmse);
  const command = `. regress ${m.depvar} ${m.focal.name} ${m.control.name}`;
  const out = fakeRegressOutput({
    depvar: m.depvar,
    coefficients,
    n,
    r2,
    rmse,
  });
  const result = {
    m,
    n,
    rowsInFile: n + missing,
    r2,
    coefficients,
    rows: out.rows,
    text: `${command}\n\n${out.text}`,
  };
  if (robust) {
    const robustCoefficients = coefficients.map((c) => ({
      ...c,
      se: sig(c.se * r.uniform(0.75, 1.55)),
    }));
    const rob = fakeRegressOutput({
      depvar: m.depvar,
      coefficients: robustCoefficients,
      n,
      r2,
      rmse,
      robust: true,
    });
    result.robustRows = rob.rows;
    result.text = `${command}\n\n${out.text}\n\n${command}, vce(robust)\n\n${rob.text}`;
  }
  return result;
}

const capital = (text) => text[0].toUpperCase() + text.slice(1);
const article = (word) => (/^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`);
const way = (v) => (v < 0 ? "lower" : "higher");

const howMany = {
  id: "how-many",
  contrast: "sample-accounting",
  generate(rng) {
    const r = bind(rng);
    const d = drawModel(r);
    const { m, n } = d;
    const answer = n;
    return {
      prompt: `The data file holds ${prose(d.rowsInFile, 0)} ${m.rows}. Here is a regression of ${m.outcome} on ${m.focal.what} and ${m.control.what}.\n\nHow many observations did the regression use?`,
      display: { kind: "output", text: d.text },
      kind: "number",
      answer,
      decimals: 0,
      feedback: {
        correct: `Right: Number of obs = ${n}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: d.rowsInFile,
              message: `That is the size of the file. The regression uses only rows with every variable present; its own count is Number of obs, top right.`,
            },
            {
              value: n - 3,
              message: `That is the residual degrees of freedom, n − k − 1. The number of observations is Number of obs, top right.`,
            },
            {
              value: n - 1,
              message: `That is the total degrees of freedom, n − 1, in the Total row. The number of observations is Number of obs, top right.`,
            },
          ],
          0,
        ),
        default: "Read Number of obs, at the top right of the output.",
      },
      explanation: `Number of obs is ${n}, ${d.rowsInFile - n} fewer than the ${prose(d.rowsInFile, 0)} rows in the file: rows missing ${m.depvar}, ${m.focal.name} or ${m.control.name} were left out. Every number below it describes those ${n} ${m.rows}, so it is the first thing to read.`,
    };
  },
};

const whyFewer = {
  id: "why-fewer",
  contrast: "sample-accounting",
  generate(rng) {
    const r = bind(rng);
    const d = drawModel(r);
    const { m, n } = d;
    const gone = d.rowsInFile - n;
    const options = [
      `Rows missing ${m.depvar}, ${m.focal.name} or ${m.control.name} were left out, so the regression uses only complete rows`,
      `regress drops outliers before it fits the line`,
      `The ${gone} missing rows are the degrees of freedom the coefficients used up`,
      `regress fits a random subsample to save time`,
    ];
    const feedback = {
      1: `regress drops nothing for being unusual. Every complete row is used, outliers included; only rows with a missing value in a model variable are left out.`,
      2: `Three coefficients use three degrees of freedom, which shows in the Residual row (${n - 3} = ${n} − 3), not in the number of observations.`,
      3: `regress uses every complete row. Nothing is sampled.`,
    };
    return {
      prompt: `The data file holds ${prose(d.rowsInFile, 0)} ${m.rows}, but this regression reports ${prose(n, 0)} observations.\n\nWhy are ${gone} rows missing from it?`,
      display: { kind: "output", text: d.text },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: regress keeps only rows with every model variable present.",
      }),
      explanation: `A row with any of ${m.depvar}, ${m.focal.name} or ${m.control.name} missing cannot enter the regression, so N counts complete rows only. Add a variable with more gaps and N falls again, which is why two models are comparable only when they are fitted on the same rows.`,
    };
  },
};

const scanFirst = {
  id: "scan-first",
  contrast: "scan-order",
  generate(rng) {
    const r = bind(rng);
    const d = drawModel(r);
    const { m } = d;
    if (rng() < 0.55) {
      const options = [
        `Number of obs and the outcome variable: how many ${m.rows} the numbers describe, and what is being explained`,
        `The P>|t| column, to see what is significant`,
        `R-squared, to judge whether the model is any good`,
        `The _cons row`,
      ];
      const feedback = {
        1: `A p-value read before you know the sample and the outcome is a number without a subject. It comes later, after the coefficient and its standard error.`,
        2: `R² describes fit to individual outcomes, and it comes last. It cannot be read sensibly before you know what is being explained and for whom.`,
        3: `The constant is a prediction at zero on every regressor, often far outside the data. It is rarely the first thing worth reading.`,
      };
      return {
        prompt: `Here is regression output with no question attached. Before reading any coefficient, what do you look at first?`,
        display: { kind: "output", text: d.text },
        kind: "choice",
        ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
          correct: "Right: who, and what, before how much.",
        }),
        explanation: `Here that is ${d.n} ${m.rows} and ${m.depvar}, the ${m.outcome} in ${m.yUnits}. After that come the coefficient the question is about and its units, then its standard error, t, p and interval, and R² last.`,
      };
    }
    const options = [
      `The coefficient on the regressor the question is about, ${m.focal.name}, with its units: ${m.yUnits} per ${m.focal.per}`,
      `The F statistic, to see whether the model as a whole is significant`,
      `R-squared`,
      `The smallest p-value in the table`,
    ];
    const feedback = {
      1: `The F test asks whether all the slopes are zero together, which is rarely the question. Read the coefficient you care about first.`,
      2: `R² comes last: it describes how well the model fits individual outcomes, not what the coefficient you care about says.`,
      3: `Hunting for the smallest p-value lets the table choose the question. The question chooses the coefficient; its p-value comes after its size and units.`,
    };
    return {
      prompt: `Here is a regression of ${m.outcome} on ${m.focal.what} and ${m.control.what}, run to learn how ${m.outcome} varies with ${m.focal.what}. You have read Number of obs (${d.n}) and the outcome (${m.depvar}).\n\nWhat do you read next?`,
      display: { kind: "output", text: d.text },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: "Right: the focal coefficient, with its units, comes next.",
      }),
      explanation: `The scan runs: observations and outcome, then the focal coefficient (${prose(d.coefficients[0].b, 4)} ${m.yUnits} per ${m.focal.per}), then its standard error, t, p and interval, and R² last. Each step gives the next one its meaning.`,
    };
  },
};

const coefUnits = {
  id: "coef-units",
  contrast: "scan-order",
  generate(rng) {
    const r = bind(rng);
    const d = drawModel(r);
    const { m } = d;
    const b = d.coefficients[0].b;
    const a = Math.abs(b);
    const options = [
      `${m.focal.one} goes with ${m.outcome} about ${prose(a, 4)} ${m.yUnits} ${way(b)}, holding ${m.control.held} fixed`,
      `${m.focal.one} goes with ${m.outcome} about ${prose(100 * a, 2)} percent ${way(b)}, holding ${m.control.held} fixed`,
      `${capital(m.rows)} with ${m.focal.one.toLowerCase()} have ${article(m.outcome)} of about ${prose(a, 4)} ${m.yUnits}`,
      `${m.focal.one} causes ${m.outcome} to ${b < 0 ? "fall" : "rise"} by ${prose(a, 4)} ${m.yUnits}`,
    ];
    const feedback = {
      1: `Multiplying by 100 for a percent is the reading for a logged outcome. The outcome, ${m.depvar}, is in levels, ${m.yUnits}, so the coefficient is in those units.`,
      2: `That reads the coefficient as a level of ${m.outcome}. It is a difference: how much higher or lower ${m.outcome} is, on average, for ${m.rows} one ${m.focal.per} apart.`,
      3: `The output reports how ${m.outcome} differs across ${m.rows} with different ${m.focal.what}, holding ${m.control.held} fixed. Reading it as an effect needs a design that rules out other reasons for the difference; the table cannot supply one.`,
    };
    return {
      prompt: `Here is a regression of ${m.outcome} (${m.yUnits}) on ${m.focal.what} and ${m.control.what}.\n\nWhat does the coefficient on ${m.focal.name} say?`,
      display: { kind: "output", text: d.text },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: outcome units per unit of the regressor, other regressors held fixed.",
      }),
      explanation: `The outcome is ${m.outcome} in ${m.yUnits}, so ${prose(b, 4)} is in ${m.yUnits} per ${m.focal.per}, comparing ${m.rows} with the same ${m.control.held}. It describes the data; whether it is an effect depends on how the data arose.`,
    };
  },
};

const tFromBSe = {
  id: "t-from-b-se",
  contrast: "uncertainty",
  generate(rng) {
    const r = bind(rng);
    const d = drawModel(r);
    const { m } = d;
    const which = rng() < 0.6 ? 0 : 1;
    const c = d.coefficients[which];
    const answer = c.b / c.se;
    const other = d.coefficients[1 - which];
    return {
      prompt: `A paper reports this regression of ${m.outcome} as a table, with standard errors in parentheses below each coefficient.\n\nWhat is the t statistic for the coefficient on ${c.name}? Give two decimals; use a minus sign for a negative number.`,
      display: {
        kind: "table",
        columns: ["Variable", `${m.depvar}`],
        rows: [
          [m.focal.name, softwareNumber(d.coefficients[0].b)],
          ["", `(${softwareNumber(d.coefficients[0].se)})`],
          [m.control.name, softwareNumber(d.coefficients[1].b)],
          ["", `(${softwareNumber(d.coefficients[1].se)})`],
          ["Constant", softwareNumber(d.coefficients[2].b)],
          ["", `(${softwareNumber(d.coefficients[2].se)})`],
          ["Observations", String(d.n)],
          ["R-squared", fixed(d.r2, 3)],
        ],
      },
      kind: "number",
      answer,
      decimals: 2,
      feedback: {
        correct: `Right: ${softwareNumber(c.b)}/${softwareNumber(c.se)} = ${fixed(answer, 2)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: c.se / c.b,
              message: `That is upside down. t is the coefficient divided by its standard error: ${softwareNumber(c.b)}/${softwareNumber(c.se)}.`,
            },
            {
              value: c.b * c.se,
              message: `t divides the coefficient by its standard error; it does not multiply them.`,
            },
            {
              value: other.b / other.se,
              message: `That is the t for ${other.name}. The question asks about ${c.name}.`,
            },
            {
              value: -answer,
              message: `Check the sign: t carries the sign of the coefficient.`,
            },
          ],
          2,
        ),
        default:
          "t is the coefficient over its standard error, the number in parentheses below it.",
      },
      explanation: `The t statistic for H0: β = 0 is the estimate divided by its standard error, ${softwareNumber(c.b)}/${softwareNumber(c.se)} = ${fixed(answer, 2)}: the estimate is ${prose(Math.abs(answer), 2)} standard errors from zero. Software prints it in the t column; a table in a paper leaves the division to the reader.`,
    };
  },
};

const ciExcludesZero = {
  id: "ci-excludes-zero",
  contrast: "uncertainty",
  generate(rng) {
    const r = bind(rng);
    const d = drawModel(r, { clear: true });
    const { m } = d;
    const which = rng() < 0.5 ? 0 : 1;
    const row = d.rows[which];
    const excludes = row.lo > 0 || row.hi < 0;
    const options = [
      "It excludes zero, and P>|t| is below 0.05",
      "It includes zero, and P>|t| is above 0.05",
      "It excludes zero, but P>|t| is above 0.05",
      "It includes zero, but P>|t| is below 0.05",
    ];
    const correct = excludes ? 0 : 1;
    const bounds = `${softwareNumber(row.lo)} to ${softwareNumber(row.hi)}`;
    const feedback = excludes
      ? {
          1: `Both ends, ${bounds}, are on the same side of zero, so zero is outside the interval.`,
          2: `A 95% interval that excludes zero always comes with a two-sided p below 0.05: they are the same test, written two ways.`,
          3: `Both ends, ${bounds}, are on the same side of zero. And the interval and the p-value always agree: an interval containing zero has p above 0.05.`,
        }
      : {
          0: `The interval runs from ${bounds}, from one side of zero to the other, so zero is inside it.`,
          2: `The interval runs from ${bounds}, across zero. And the two always agree: excluding zero would mean p below 0.05.`,
          3: `A 95% interval that contains zero always comes with a two-sided p above 0.05: they are the same test, written two ways.`,
        };
    return {
      prompt: `Here is a regression of ${m.outcome} on ${m.focal.what} and ${m.control.what}.\n\nLook at the 95% confidence interval for the coefficient on ${row.name}. Which statement is right?`,
      display: { kind: "output", text: d.text },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, correct, rng, feedback), {
        correct: "Right: the interval and the two-sided test always agree.",
      }),
      explanation: `The interval for ${row.name} runs from ${bounds}, so it ${excludes ? "excludes" : "contains"} zero, and P>|t| is ${fixed(row.p, 3)}. A 95% interval is the set of values a two-sided 5% test would not reject, so zero lies outside it exactly when p is below 0.05.`,
    };
  },
};

const r2Meaning = {
  id: "r2-meaning",
  contrast: "r2",
  generate(rng) {
    const r = bind(rng);
    let d = drawModel(r);
    const low = rng() < 0.55;
    // Redraw R² to make the point: a low one beside a precise coefficient,
    // or a high one.
    const r2 = low ? r.uniform(0.03, 0.09) : r.uniform(0.62, 0.88);
    const coefficients = d.coefficients.map((c, i) =>
      i === 0 ? { ...c, se: sig(Math.abs(c.b) / r.uniform(5, 11)) } : c,
    );
    const out = fakeRegressOutput({
      depvar: d.m.depvar,
      coefficients,
      n: d.n,
      r2,
      rmse: r.uniform(...d.m.rmse),
    });
    d = {
      ...d,
      text: `. regress ${d.m.depvar} ${d.m.focal.name} ${d.m.control.name}\n\n${out.text}`,
    };
    const { m } = d;
    const pct = prose(100 * r2, 1);
    const options = [
      `${m.focal.name} and ${m.control.name} together account for about ${pct}% of the variation in ${m.depvar} across these ${m.rows}; R² says nothing about whether the coefficient on ${m.focal.name} is precise or causal`,
      low
        ? `The model is too weak for the coefficient on ${m.focal.name} to be trusted`
        : `With R² this high, the coefficient on ${m.focal.name} can be read as a causal effect`,
      `${m.focal.name} has a ${low ? "small" : "large"} effect on ${m.depvar}`,
      `About ${pct}% of the ${m.rows} have their ${m.outcome} predicted correctly`,
    ];
    const feedback = {
      1: low
        ? `The coefficient on ${m.focal.name} has t = ${fixed(out.rows[0].t, 2)}: it is precisely estimated even though most of the variation in ${m.depvar} comes from things not in the model. Precision depends on the standard error, not on R².`
        : `R² measures how much of the variation the regressors track, not why. A regressor that only proxies for a cause can produce a high R²; a causal reading needs a design.`,
      2: `The size of a relationship is the coefficient, in ${m.yUnits} per ${m.focal.per}. R² mixes in how much ${m.depvar} varies for other reasons, which says nothing about the size of the slope.`,
      3: `R² is the share of the variance of ${m.depvar} the fitted values account for. With a continuous outcome no prediction is exactly right; R² is not a hit rate.`,
    };
    return {
      prompt: `Here is a regression of ${m.outcome} on ${m.focal.what} and ${m.control.what}. R-squared is ${fixed(r2, 4)}.\n\nWhat does that R² say?`,
      display: { kind: "output", text: d.text },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: R² describes fit to individual outcomes, and nothing else.",
      }),
      explanation: `R² = ${fixed(r2, 4)} is the share of the sample variance of ${m.depvar} that the fitted values account for. It is read last in the scan because it answers a narrow question. A ${low ? "low" : "high"} R² does not ${low ? "undermine" : "certify"} the coefficient on ${m.focal.name}: its precision is in its standard error, and its meaning depends on the design.`,
    };
  },
};

const robustVsConventional = {
  id: "robust-vs-conventional",
  contrast: "robust",
  generate(rng) {
    const r = bind(rng);
    const d = drawModel(r, { robust: true });
    const { m } = d;
    const conv = d.rows[0];
    const rob = d.robustRows[0];
    const options = [
      `Only the standard errors and what is built from them (t, p, the interval); the coefficients, N and R² are the same`,
      `The coefficients, because robust standard errors correct them for bias`,
      `N, because the robust option drops outliers`,
      `Nothing of substance: robust standard errors are always smaller, so they only sharpen the same answer`,
    ];
    const feedback = {
      1: `The coefficient on ${m.focal.name} is ${softwareNumber(conv.b)} in both. vce(robust) changes how the uncertainty is estimated, not the estimates; it allows the error variance to differ across ${m.rows}.`,
      2: `Number of obs is ${d.n} in both. Downweighting outliers is a different estimator (robust regression, rreg); vce(robust) keeps ordinary least squares and changes only the standard errors.`,
      3: `Here the robust standard error on ${m.focal.name} is ${softwareNumber(rob.se)} against ${softwareNumber(conv.se)}. Robust errors can be larger or smaller; they are more credible when the error variance is not constant, not necessarily smaller.`,
    };
    return {
      prompt: `The same regression of ${m.outcome} was run twice, first with conventional standard errors and then with vce(robust).\n\nWhat differs between the two outputs?`,
      display: { kind: "output", text: d.text },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: same estimates, different estimate of their uncertainty.",
      }),
      explanation: `Both runs are ordinary least squares on the same ${d.n} ${m.rows}, so the coefficients and R² agree. The robust standard errors drop the assumption that every ${m.rows.replace(/s$/, "")} has the same error variance; t, p and the interval follow from them, which is why the coefficient on ${m.focal.name} has t = ${fixed(conv.t, 2)} in one and ${fixed(rob.t, 2)} in the other.`,
      tool: "heteroskedasticity-robust standard errors, vce(robust)",
    };
  },
};

export default {
  id: "read-output",
  title: "Reading regression output",
  stage: 2,
  level: "Introductory",
  summary:
    "Scan regression output in a fixed order: the sample size and the outcome, then the coefficient and its units, its standard error, t, p and interval, and R² last; and say what robust standard errors change.",
  skills: [
    "regress output",
    "sample size",
    "coefficients and their units",
    "t, p and confidence intervals",
    "R-squared",
    "robust standard errors",
  ],
  items: [
    scanFirst,
    howMany,
    whyFewer,
    coefUnits,
    tFromBSe,
    ciExcludesZero,
    r2Meaning,
    robustVsConventional,
  ],
};
