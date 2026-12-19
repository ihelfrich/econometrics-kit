// Logs and levels. The three log forms share one coefficient and four
// readings, so each reading item offers the others' readings as its wrong
// choices, and the unit of the answer (percent, units, percentage points) is
// part of what is graded. The numeric items separate the exact percent change
// from its approximation, and percent from percentage points when the outcome
// is itself a rate.
import {
  bind,
  choiceFields,
  fixed,
  keepMistakes,
  prose,
  round,
  shuffleChoices,
} from "../generate.js";

// Each story names its variables in levels. `yName` carries its article;
// `yUnits(v)` writes an amount of y; `xOne` is a one-unit rise in x and
// `xPct` a one-percent rise. `b` is the range of the coefficient.
const STORIES = {
  "log-level": [
    {
      model: "ln(hourly wage) on years of schooling",
      yName: "an hourly wage",
      yUnits: (v) => `${v} dollars an hour`,
      xOne: "One more year of schooling",
      xPct: "A 1 percent rise in years of schooling",
      steps: (k) => `${k} more years of schooling`,
      ks: [3, 4, 5],
      b: [0.04, 0.12],
    },
    {
      model: "ln(sale price) on the number of bedrooms",
      yName: "a sale price",
      yUnits: (v) => `${v} dollars`,
      xOne: "One more bedroom",
      xPct: "A 1 percent rise in the number of bedrooms",
      steps: (k) => `${k} more bedrooms`,
      ks: [2, 3],
      b: [0.05, 0.16],
    },
    {
      model: "ln(monthly sales) on advertising spending (thousands of dollars)",
      yName: "monthly sales",
      yUnits: (v) => `${v} dollars`,
      xOne: "One thousand dollars more of advertising",
      xPct: "A 1 percent rise in advertising spending",
      steps: (k) => `${k} thousand dollars more of advertising`,
      ks: [5, 10, 20],
      b: [0.01, 0.05],
    },
  ],
  "level-log": [
    {
      model: "life expectancy (years) on ln(GDP per capita)",
      yName: "a life expectancy",
      yUnits: (v) => `${v} years`,
      xOne: "One more dollar of GDP per capita",
      xPct: "A 1 percent rise in GDP per capita",
      b: [3, 7],
    },
    {
      model: "weekly hours worked on ln(hourly wage)",
      yName: "weekly hours",
      yUnits: (v) => `${v} hours`,
      xOne: "One more dollar an hour of wage",
      xPct: "A 1 percent rise in the hourly wage",
      b: [2, 8],
    },
    {
      model:
        "a district's average test score (points) on ln(spending per pupil)",
      yName: "an average score",
      yUnits: (v) => `${v} points`,
      xOne: "One more dollar of spending per pupil",
      xPct: "A 1 percent rise in spending per pupil",
      b: [4, 12],
    },
  ],
  "log-log": [
    {
      model: "ln(gallons of gasoline bought) on ln(price per gallon)",
      yName: "gasoline purchases",
      yUnits: (v) => `${v} gallons`,
      xOne: "One more dollar on the price per gallon",
      xPct: "A 1 percent rise in the price per gallon",
      b: [-0.6, -0.2],
    },
    {
      model: "ln(output) on ln(hours of labor) in a sample of plants",
      yName: "output",
      yUnits: (v) => `${v} units of output`,
      xOne: "One more hour of labor",
      xPct: "A 1 percent rise in hours of labor",
      b: [0.5, 0.85],
    },
    {
      model:
        "ln(packs of cigarettes sold) on ln(price per pack) in a sample of states",
      yName: "cigarette sales",
      yUnits: (v) => `${v} packs`,
      xOne: "One more dollar on the price per pack",
      xPct: "A 1 percent rise in the price per pack",
      b: [-0.7, -0.3],
    },
  ],
};

const FORM_NAMES = {
  "log-level": "log-level (only the outcome in logs)",
  "level-log": "level-log (only the regressor in logs)",
  "log-log": "log-log (both in logs)",
  "level-level": "level-level (neither in logs)",
};

const way = (b) => (b < 0 ? "lower" : "higher");

/**
 * The four readings of one coefficient, one per functional form, plus the
 * percentage-point slip for a log outcome that is not a rate.
 */
function readings(story, b) {
  const a = Math.abs(b);
  return {
    "log-level": `${story.xOne} goes with ${story.yName} about ${prose(100 * a, 2)} percent ${way(b)}`,
    "level-log": `${story.xPct} goes with ${story.yName} about ${story.yUnits(prose(a / 100, 4))} ${way(b)}`,
    "log-log": `${story.xPct} goes with ${story.yName} about ${prose(a, 3)} percent ${way(b)}`,
    "level-level": `${story.xOne} goes with ${story.yName} about ${story.yUnits(prose(a, 3))} ${way(b)}`,
    points: `${story.xOne} goes with ${story.yName} about ${prose(100 * a, 2)} percentage points ${way(b)}`,
  };
}

// Why a reading belongs to another form, written for the form in hand.
const WHY = {
  "log-level": {
    "level-log":
      "That reading puts the log on the regressor. Here the outcome is logged and the regressor is not, so a one-unit rise in x moves ln(y) by b, which is about 100b percent.",
    "log-log":
      "That reading treats both sides as logged, an elasticity. Here x is in levels, so the change in x is one unit, not one percent.",
    "level-level":
      "That reads b in the outcome's own units. The outcome is ln(y), so b is a change in log points: 100b is about a percent change.",
    points:
      "Percentage points measure changes in something that is already a percentage, such as a rate or a share. This outcome is not a rate; a change in its log is a percent change.",
  },
  "level-log": {
    "log-level":
      "That reading puts the log on the outcome. Here the regressor is logged and the outcome is in its own units, so the answer is in those units, not in percent.",
    "log-log":
      "That reading treats the outcome as logged too. It is in levels, so the change is in its own units: b/100 of them per 1 percent rise in x.",
    "level-level":
      "That treats x as being in levels. It is logged, so a one-unit change in ln(x) is not one unit of x; a 1 percent rise in x changes ln(x) by about 0.01, and y by b/100.",
  },
  "log-log": {
    "log-level":
      "That reading treats x as being in levels. It is logged, so the change in x is 1 percent, and with y also logged the coefficient is an elasticity: b percent.",
    "level-log":
      "That reading treats y as being in levels. It is logged too, so the change in y is in percent: b percent per 1 percent rise in x.",
    "level-level":
      "That reads b in the variables' own units, but both sides are logged. In a log-log model b is an elasticity: the percent change in y per 1 percent change in x.",
  },
};

function readingItem(form) {
  return {
    id: `${form}-reading`,
    contrast: "log-form",
    generate(rng) {
      const r = bind(rng);
      const story = r.pick(STORIES[form]);
      const b = round(r.uniform(...story.b), form === "level-log" ? 2 : 3);
      const all = readings(story, b);
      const keys = [
        form,
        ...["log-level", "level-log", "log-log", "level-level"].filter(
          (k) => k !== form,
        ),
        ...(form === "log-level" ? ["points"] : []),
      ];
      const options = keys.map((k) => all[k]);
      const feedback = Object.fromEntries(
        keys.slice(1).map((k, i) => [i + 1, WHY[form][k]]),
      );
      return {
        prompt: `A regression of ${story.model} gives a slope coefficient of ${prose(b, 3)}.\n\nWhich reading of the coefficient is right, number and unit together?`,
        kind: "choice",
        ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
          correct: `Right: this is a ${FORM_NAMES[form]} model.`,
        }),
        explanation:
          form === "log-level"
            ? `Only the outcome is logged, so one more unit of x adds ${prose(b, 3)} to ln(y), about ${prose(100 * b, 2)} percent. The approximation is close for a coefficient this small; the exact change is 100(e^b − 1) = ${prose(100 * (Math.exp(b) - 1), 2)} percent.`
            : form === "level-log"
              ? `Only the regressor is logged. A 1 percent rise in x raises ln(x) by about 0.01, so y changes by ${prose(b, 2)} × 0.01 = ${prose(b / 100, 4)} in its own units. The answer is in y's units, not in percent.`
              : `Both sides are logged, so the coefficient is an elasticity: a 1 percent rise in x goes with about a ${prose(b, 3)} percent change in y. Neither side's units enter.`,
      };
    },
  };
}

const exactPercent = {
  id: "exact-percent",
  contrast: "exact-approx",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES["log-level"]);
    const b = round(r.uniform(...story.b), 3);
    const k = r.pick(story.ks);
    const step = story.steps(k);
    const answer = 100 * (Math.exp(k * b) - 1);
    return {
      prompt: `A regression of ${story.model} gives a slope coefficient of ${prose(b, 3)}.\n\nBy exactly what percent does the predicted value of the outcome (in levels) change with ${step}? Give one decimal.`,
      kind: "number",
      answer,
      decimals: 1,
      unit: "%",
      feedback: {
        correct: `Right: 100 × (e^(${k} × ${prose(b, 3)}) − 1) = ${fixed(answer, 1)}%.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: 100 * k * b,
              message: `100 × ${k} × ${prose(b, 3)} = ${prose(100 * k * b, 1)} is the change in log points, the approximation. Over ${k} units the change in ln(y) is ${prose(k * b, 3)}, too large for the approximation to hold; the exact percent change is 100(e^(${prose(k * b, 3)}) − 1).`,
            },
            {
              value: 100 * k * (Math.exp(b) - 1),
              message: `That multiplies the exact one-unit change by ${k}. Percent changes compound: ${k} steps of ${prose(100 * (Math.exp(b) - 1), 2)}% multiply the level by e^(${k}b), not add ${k} times.`,
            },
            {
              value: 100 * Math.exp(k * b),
              message: `e^(${prose(k * b, 3)}) is the ratio of the new level to the old. The percent change subtracts one first: 100(e^(${prose(k * b, 3)}) − 1).`,
            },
            {
              value: 100 * b,
              message: `That is roughly the change for one unit. The question asks about ${k} units.`,
            },
          ],
          1,
        ),
        default: `The change in ln(y) is ${k} × b; the exact percent change in y is 100 × (e^(${k}b) − 1).`,
      },
      explanation: `${k} units change ln(y) by ${k} × ${prose(b, 3)} = ${prose(k * b, 3)}, so y is multiplied by e^(${prose(k * b, 3)}) = ${prose(Math.exp(k * b), 4)}: a change of ${fixed(answer, 1)}%. The shortcut 100 × ${prose(k * b, 3)} = ${prose(100 * k * b, 1)}% understates it, and the gap widens as the change in logs grows.`,
    };
  },
};

const DUMMIES = [
  {
    model: "ln(weekly earnings) on a union-membership dummy and controls",
    group: "union members",
    base: "otherwise similar workers who are not members",
    baseShort: "non-members",
    groupShort: "members",
    outcome: "weekly earnings",
    verb: "are",
    b: [0.1, 0.3],
  },
  {
    model: "ln(annual earnings) on a dummy for a college degree and controls",
    group: "workers with a college degree",
    base: "otherwise similar workers without one",
    baseShort: "workers without a degree",
    groupShort: "graduates",
    outcome: "annual earnings",
    verb: "are",
    b: [0.3, 0.65],
  },
  {
    model: "ln(sale price) on a dummy for a renovated kitchen and controls",
    group: "houses with a renovated kitchen",
    base: "otherwise similar houses without one",
    baseShort: "houses without a renovated kitchen",
    groupShort: "renovated houses",
    outcome: "the sale price",
    verb: "is",
    b: [0.06, 0.25],
  },
];

const dummyInLog = {
  id: "dummy-in-log",
  contrast: "exact-approx",
  generate(rng) {
    const r = bind(rng);
    const d = r.pick(DUMMIES);
    const b = round(r.uniform(...d.b), 3);
    const forward = rng() < 0.6;
    const up = 100 * (Math.exp(b) - 1);
    const down = 100 * (1 - Math.exp(-b));
    const answer = forward ? up : down;
    const question = forward
      ? `By what percent ${d.verb} ${d.outcome} for ${d.group} higher than for ${d.base}? Give one decimal.`
      : `By what percent ${d.verb} ${d.outcome} for ${d.baseShort} lower than for ${d.groupShort}, other things equal? Give a positive number to one decimal.`;
    return {
      prompt: `A regression of ${d.model} gives a coefficient of ${prose(b, 3)} on the dummy.\n\n${question}`,
      kind: "number",
      answer,
      decimals: 1,
      unit: "%",
      feedback: {
        correct: forward
          ? `Right: 100 × (e^${prose(b, 3)} − 1) = ${fixed(answer, 1)}%.`
          : `Right: 100 × (1 − e^(−${prose(b, 3)})) = ${fixed(answer, 1)}%.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: 100 * b,
              message: `100 × ${prose(b, 3)} is the gap in log points. A dummy switches all at once, so there is no small change to justify the approximation; the exact gap is ${forward ? "100(e^b − 1)" : "100(1 − e^(−b))"}.`,
            },
            forward
              ? {
                  value: down,
                  message: `That is the gap measured from the level for ${d.groupShort}: how much lower ${d.baseShort} are. The question measures from the level for ${d.baseShort}: 100(e^b − 1).`,
                }
              : {
                  value: up,
                  message: `That is how much higher ${d.groupShort} are, measured from the level for ${d.baseShort}. Measured from the level for ${d.groupShort}, the gap is smaller: 100(1 − e^(−b)).`,
                },
            {
              value: 100 * Math.exp(b),
              message: `e^b is the ratio of the two groups' levels. The percent gap subtracts one first.`,
            },
          ],
          1,
        ),
        default: forward
          ? "The ratio of the two groups' predicted levels is e^b; the percent gap is 100(e^b − 1)."
          : "The ratio of the base group's level to the dummy group's is e^(−b); the percent gap is 100(1 − e^(−b)).",
      },
      explanation: `The dummy shifts the log of ${d.outcome.replace(/^the /, "")} by ${prose(b, 3)}, so the predicted level for ${d.groupShort} is e^${prose(b, 3)} = ${prose(Math.exp(b), 4)} times that for ${d.baseShort}. That is ${prose(up, 1)}% higher, or, measured the other way, ${prose(down, 1)}% lower. A percent gap depends on which group it is measured from; a gap in logs does not.`,
    };
  },
};

const elasticityChange = {
  id: "elasticity-change",
  contrast: "log-form",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES["log-log"]);
    const b = round(r.uniform(...story.b), 2);
    const k = r.pick([2, 5, 10]);
    const answer = k * b;
    const exact = 100 * ((1 + k / 100) ** b - 1);
    const tolerance = round(Math.abs(exact - answer) + 0.05, 3);
    const xName = story.xPct.replace("A 1 percent rise in ", "");
    return {
      prompt: `A regression of ${story.model} gives a slope coefficient of ${prose(b, 2)}.\n\nAbout what percent change in ${story.yName} goes with a ${k} percent rise in ${xName}? Give one decimal; use a minus sign for a fall.`,
      kind: "number",
      answer,
      decimals: 1,
      tolerance,
      unit: "%",
      feedback: {
        correct: `Right: ${k} × ${prose(b, 2)} = ${fixed(answer, 1)}%.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: b,
              message: `${prose(b, 2)} is the percent change for a 1 percent rise. A ${k} percent rise gives about ${k} times as much.`,
            },
            {
              value: 100 * b,
              message: `100b is the log-level reading, a percent change per unit of x. Here x is logged too, so b is an elasticity: b percent per 1 percent.`,
            },
            {
              value: -answer,
              message: `Check the sign: a coefficient of ${prose(b, 2)} means the outcome moves ${b < 0 ? "against" : "with"} ${xName}.`,
            },
          ],
          1,
          tolerance,
        ),
        default: `In a log-log model b is an elasticity: a k percent change in x goes with about k × b percent in y.`,
      },
      explanation: `With both sides logged, ${prose(b, 2)} is an elasticity, so ${k} percent more ${xName} goes with about ${k} × ${prose(b, 2)} = ${fixed(answer, 1)} percent in ${story.yName}. The exact figure, 100(1.${String(k).padStart(2, "0")}^b − 1) = ${prose(exact, 2)}%, is close for changes this size.`,
    };
  },
};

const RATES = [
  {
    rate: "unemployment rate",
    unit: "counties",
    model:
      "the county unemployment rate (percent) on a dummy for a job-training program and controls",
    logModel:
      "ln(county unemployment rate) on a dummy for a job-training program and controls",
    groupText: "counties with the program",
    b: [-2.0, -0.6],
    base: [6, 12],
  },
  {
    rate: "pass rate",
    unit: "schools",
    model:
      "a school's pass rate on the state exam (percent) on a dummy for a reading coach and controls",
    logModel:
      "ln(pass rate on the state exam) on a dummy for a reading coach and controls",
    groupText: "schools with a coach",
    b: [1.5, 6],
    base: [55, 80],
  },
  {
    rate: "turnout rate",
    unit: "precincts",
    model:
      "precinct turnout (percent) on a dummy for a mailed reminder and controls",
    logModel:
      "ln(precinct turnout rate) on a dummy for a mailed reminder and controls",
    groupText: "precincts sent a reminder",
    b: [0.8, 3.5],
    base: [38, 62],
  },
];

const rateLevel = {
  id: "rate-level",
  contrast: "pct-pp",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(RATES);
    const b = round(r.uniform(...s.b), 1);
    const base = round(r.uniform(...s.base), 1);
    const after = base + b;
    const a = Math.abs(b);
    const intro = `A regression of ${s.model} gives a coefficient of ${prose(b, 1)} on the dummy. Among comparable ${s.unit} without it, the ${s.rate} averages ${prose(base, 1)}%.`;
    if (rng() < 0.5) {
      const options = [
        `${capital(s.groupText)} have a ${s.rate} about ${prose(a, 1)} percentage points ${way(b)}: about ${prose(after, 1)}% instead of ${prose(base, 1)}%`,
        `${capital(s.groupText)} have a ${s.rate} about ${prose(a, 1)} percent ${way(b)}: about ${prose(base * (1 + b / 100), 2)}% instead of ${prose(base, 1)}%`,
        `${capital(s.groupText)} have a ${s.rate} about ${prose(100 * a, 0)} percent ${way(b)}`,
      ];
      const feedback = {
        1: `The outcome is already a percentage, and in levels, so the coefficient is in its units: percentage points. ${prose(a, 1)} percent of ${prose(base, 1)}% would be only ${prose((a * base) / 100, 3)} points.`,
        2: `Multiplying by 100 is the reading for a logged outcome. This outcome is in levels, so ${prose(b, 1)} is a change of ${prose(a, 1)} in the rate itself.`,
      };
      return {
        prompt: `${intro}\n\nWhat does the coefficient say?`,
        kind: "choice",
        ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
          correct:
            "Right: a level coefficient on a rate is a change in percentage points.",
        }),
        explanation: `The outcome is measured in percent, so a coefficient of ${prose(b, 1)} moves it by ${prose(a, 1)} percentage points, from ${prose(base, 1)}% to ${prose(after, 1)}%. As a share of the starting rate that is ${prose((100 * a) / base, 1)} percent, a different number for the same change.`,
      };
    }
    const answer = (100 * b) / base;
    return {
      prompt: `${intro}\n\nRelative to that average, by what percent is the ${s.rate} ${way(b)} in ${s.groupText}? Give one decimal; use a minus sign for a fall.`,
      kind: "number",
      answer,
      decimals: 1,
      unit: "%",
      feedback: {
        correct: `Right: ${prose(b, 1)}/${prose(base, 1)} × 100 = ${fixed(answer, 1)}%.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: b,
              message: `${prose(b, 1)} is the change in percentage points. As a percent of the starting rate it is ${prose(b, 1)}/${prose(base, 1)} × 100.`,
            },
            {
              value: b / base,
              message: `That is the proportional change. Multiply by 100 for a percent.`,
            },
            {
              value: (100 * b) / after,
              message: `That measures the change from the new rate, ${prose(after, 1)}%. The question measures it from the starting average, ${prose(base, 1)}%.`,
            },
          ],
          1,
        ),
        default: `Divide the change in points by the starting rate and multiply by 100.`,
      },
      explanation: `A change of ${prose(b, 1)} percentage points from a base of ${prose(base, 1)}% is ${fixed(answer, 1)} percent of that base. Both numbers describe the same change; reports should say which one they mean, because "${prose(Math.abs(b), 1)} percent" and "${prose(Math.abs(answer), 1)} percent" sound alike and are not.`,
    };
  },
};

const rateLog = {
  id: "rate-log",
  contrast: "pct-pp",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(RATES);
    const sign = s.b[0] < 0 ? -1 : 1;
    const b = round(sign * r.uniform(0.04, 0.2), 3);
    const base = round(r.uniform(...s.base), 1);
    const answer = base * (Math.exp(b) - 1);
    const approx = base * b;
    return {
      prompt: `A regression of ${s.logModel}, with the rate in percent before the log is taken, gives a coefficient of ${prose(b, 3)} on the dummy. Among comparable ${s.unit} without it, the ${s.rate} averages ${prose(base, 1)}%.\n\nBy how many percentage points does the ${s.rate} differ in ${s.groupText}? Use the exact percent change, and give two decimals; use a minus sign for a fall.`,
      kind: "number",
      answer,
      decimals: 2,
      feedback: {
        correct: `Right: the rate changes by ${prose(100 * (Math.exp(b) - 1), 1)} percent of ${prose(base, 1)}%, which is ${fixed(answer, 2)} points.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: 100 * b,
              message: `${prose(100 * b, 1)} is roughly the change in percent, because the outcome is logged. In points it is that share of the base rate: ${prose(base, 1)} × (e^${prose(b, 3)} − 1).`,
            },
            {
              value: b,
              message: `${prose(b, 3)} is the change in the log of the rate, not in the rate. The rate itself changes by ${prose(base, 1)} × (e^${prose(b, 3)} − 1) points.`,
            },
            {
              value: approx,
              message: `${prose(base, 1)} × ${prose(b, 3)} uses the log-point approximation. It is in the right units, percentage points, but the question asks for the exact change, ${prose(base, 1)} × (e^${prose(b, 3)} − 1).`,
            },
            {
              value: -answer,
              message: `Check the sign: a coefficient of ${prose(b, 3)} moves the rate ${way(b)}.`,
            },
          ],
          2,
        ),
        default: `With a logged outcome, e^b − 1 is the proportional change. Multiply it by the base rate to get points.`,
      },
      explanation: `A logged rate turns the coefficient into a percent change: about ${prose(100 * b, 1)} percent of the rate (exactly ${prose(100 * (Math.exp(b) - 1), 2)} percent). Applied to a base of ${prose(base, 1)}%, that is ${fixed(answer, 2)} percentage points. The same model would imply a different number of points at a different base rate.`,
    };
  },
};

const capital = (text) => text[0].toUpperCase() + text.slice(1);

export default {
  id: "logs-levels",
  title: "Logs and levels",
  stage: 3,
  level: "Intermediate",
  summary:
    "Read a coefficient when the outcome, the regressor or both are in logs, with the unit of the answer part of the reading; compute exact percent changes, including for a dummy; and keep percent apart from percentage points.",
  skills: [
    "log-level",
    "level-log",
    "log-log",
    "exact percent change",
    "dummies in log models",
    "percent and percentage points",
  ],
  items: [
    readingItem("log-level"),
    readingItem("level-log"),
    readingItem("log-log"),
    exactPercent,
    dummyInLog,
    elasticityChange,
    rateLevel,
    rateLog,
  ],
};
