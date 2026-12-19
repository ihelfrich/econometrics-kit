// Where the intercept means something. Each story pairs a fitted line with
// the summary of its regressor, so the learner checks where the data lie
// before reading the intercept or a prediction. In some stories zero lies
// inside the data and the intercept is a usable prediction; in most it lies
// far outside, and the intercept only sets the height of the line.
import {
  bind,
  choiceFields,
  fakeSummarizeOutput,
  fixed,
  keepMistakes,
  prose,
  round,
  shuffleChoices,
} from "../generate.js";

// `yd` and `bd` are the decimals of the intercept and slope as reported;
// `centers` are round values inside the data to center on; `zeroWho` names
// whoever sits at x = 0.
const STORIES = [
  {
    y: "net worth",
    yUnits: "thousand dollars",
    x: "age",
    xVar: "age",
    xUnits: "years",
    xUnit: "year of age",
    units: "adults",
    min: [23, 27],
    max: [62, 66],
    mean: [42, 47],
    sd: [10, 13],
    b: [5, 9],
    atMean: [160, 260],
    yd: 1,
    bd: 2,
    centers: [35, 40, 50],
    zeroWho: "a newborn",
    zeroInside: false,
  },
  {
    y: "weight",
    yUnits: "kilograms",
    x: "height",
    xVar: "height",
    xUnits: "centimeters",
    xUnit: "centimeter of height",
    units: "adults",
    min: [150, 156],
    max: [190, 198],
    mean: [169, 174],
    sd: [8, 10],
    b: [0.8, 1.1],
    atMean: [70, 80],
    yd: 1,
    bd: 3,
    centers: [160, 170, 180],
    zeroWho: "a person no centimeters tall",
    zeroInside: false,
  },
  {
    y: "sale price",
    yUnits: "thousand dollars",
    x: "floor area",
    xVar: "sqft",
    xUnits: "square feet",
    xUnit: "square foot",
    units: "houses",
    min: [700, 900],
    max: [3400, 3900],
    mean: [1800, 2100],
    sd: [500, 650],
    b: [0.12, 0.2],
    atMean: [280, 360],
    yd: 1,
    bd: 4,
    centers: [1500, 2000, 2500],
    zeroWho: "a house with no floor area",
    zeroInside: false,
  },
  {
    y: "fuel economy",
    yUnits: "miles per gallon",
    x: "vehicle weight",
    xVar: "weight",
    xUnits: "thousand pounds",
    xUnit: "thousand pounds of weight",
    units: "cars",
    min: [1.9, 2.3],
    max: [4.8, 5.4],
    mean: [3.1, 3.5],
    sd: [0.7, 0.9],
    b: [-7, -5],
    atMean: [22, 28],
    yd: 2,
    bd: 3,
    centers: [3, 4],
    zeroWho: "a car that weighs nothing",
    zeroInside: false,
  },
  {
    y: "exam score",
    yUnits: "points",
    x: "hours studied",
    xVar: "hours",
    xUnits: "hours",
    xUnit: "hour of study",
    units: "students",
    min: [0, 0],
    max: [18, 25],
    mean: [7, 10],
    sd: [4, 6],
    b: [1.2, 2.8],
    atMean: [65, 75],
    yd: 2,
    bd: 3,
    centers: [5, 10, 15],
    zeroWho: "students who did not study at all",
    zeroInside: true,
  },
  {
    y: "hourly wage",
    yUnits: "dollars",
    x: "years of experience",
    xVar: "exper",
    xUnits: "years",
    xUnit: "year of experience",
    units: "workers",
    min: [0, 0],
    max: [38, 45],
    mean: [15, 20],
    sd: [9, 12],
    b: [0.25, 0.6],
    atMean: [22, 30],
    yd: 2,
    bd: 3,
    centers: [10, 20, 30],
    zeroWho: "new entrants with no experience",
    zeroInside: true,
  },
];

const WORDS = { 1: "one", 2: "two", 3: "three", 4: "four" };

/** A story, a fitted line and a summary of x that agree with each other. */
function draw(r, { outside } = {}) {
  const pool =
    outside === undefined
      ? STORIES
      : STORIES.filter((s) => s.zeroInside === !outside);
  const s = r.pick(pool);
  const xd = s.xVar === "weight" ? 2 : 0;
  const min = round(r.uniform(...s.min), xd);
  const max = round(r.uniform(...s.max), xd);
  const mean = round(r.uniform(...s.mean), xd + 2);
  const sd = round(r.uniform(...s.sd), xd + 2);
  const b = round(r.uniform(...s.b), s.bd);
  const a = round(r.uniform(...s.atMean) - b * mean, s.yd);
  const n = r.int(180, 2400);
  const summary = fakeSummarizeOutput([
    { name: s.xVar, n, mean, sd, min, max },
  ]);
  return { s, min, max, mean, sd, a, b, n, xd, summary };
}

const line = ({ s, a, b }) =>
  `predicted ${s.y} = ${prose(a, s.yd)} ${b < 0 ? "−" : "+"} ${prose(Math.abs(b), s.bd)} × ${s.xVar}`;

const intro = (d) =>
  `A regression of ${d.s.y} (${d.s.yUnits}) on ${d.s.x} (${d.s.xUnits}) across ${d.n} ${d.s.units} gives the fitted line\n\n${line(d)}\n\nThe summary of ${d.s.xVar} is shown below.`;

const xText = (d, v) => `${prose(v, d.xd)} ${d.s.xUnits}`;

const interceptMeaning = {
  id: "intercept-meaning",
  contrast: "intercept-zero",
  generate(rng) {
    const r = bind(rng);
    const d = draw(r, { outside: rng() < 0.65 });
    const { s, a, min } = d;
    const inside = s.zeroInside;
    const options = [
      `A prediction for ${s.zeroWho}: ${s.xVar} = 0 lies inside the data, so ${prose(a, s.yd)} can be read as the predicted ${s.y} there`,
      `Only the height of the line: ${s.xVar} = 0 lies outside the data, so as a prediction ${prose(a, s.yd)} is an extrapolation`,
      `The average ${s.y} in the sample`,
      `The change in ${s.y} for each ${s.xUnit}`,
    ];
    const correct = inside ? 0 : 1;
    const feedback = inside
      ? {
          1: `Check the Min column: the smallest ${s.xVar} in the data is ${xText(d, min)}. Some ${s.units} really are at zero, so the line's value there is a prediction the data support.`,
          2: `The line passes through the sample means, so the average ${s.y} is the prediction at the mean ${s.xVar}, ${prose(d.mean, d.xd + 1)}, not at zero.`,
          3: `That is the slope, ${prose(d.b, s.bd)}. The intercept is the line's value where ${s.xVar} is zero.`,
        }
      : {
          0: `Check the Min column: the smallest ${s.xVar} in the data is ${xText(d, min)}. No ${s.units.replace(/s$/, "")} is anywhere near zero, so the data say nothing about ${s.zeroWho}.`,
          2: `The line passes through the sample means, so the average ${s.y} is the prediction at the mean ${s.xVar}, ${prose(d.mean, d.xd + 1)}, not at zero.`,
          3: `That is the slope, ${prose(d.b, s.bd)}. The intercept is the line's value where ${s.xVar} is zero.`,
        };
    return {
      prompt: `${intro(d)}\n\nWhat does the intercept, ${prose(a, s.yd)}, tell you?`,
      display: { kind: "output", text: d.summary },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, correct, rng, feedback), {
        correct: inside
          ? "Right: zero is inside the data, so the intercept is a usable prediction."
          : "Right: zero is outside the data, so the intercept only places the line.",
      }),
      explanation: inside
        ? `The ${s.xVar} values run from ${xText(d, min)} to ${xText(d, d.max)}, so zero is part of the data and ${prose(a, s.yd)} ${s.yUnits} is the line's prediction for ${s.zeroWho}. That is still a prediction from a straight line, as good as the line is near the low end.`
        : `The ${s.xVar} values run from ${xText(d, min)} to ${xText(d, d.max)}. The intercept is where the line would cross ${s.xVar} = 0, about ${xText(d, min)} below the nearest observation. It is the number that lets the line fit the data it has, not a claim about ${s.zeroWho}.`,
    };
  },
};

const usefulRange = {
  id: "useful-range",
  contrast: "extrapolation",
  generate(rng) {
    const r = bind(rng);
    const d = draw(r, { outside: true });
    const { s, min, max, mean, sd } = d;
    const options = [
      `From ${xText(d, min)} to ${xText(d, max)}, the range the data cover`,
      `From 0 to ${xText(d, max)}`,
      `Any ${s.x} at all: the line is straight, so it extends in both directions`,
      `Only from ${xText(d, mean - sd)} to ${xText(d, mean + sd)}, within one standard deviation of the mean`,
    ];
    const feedback = {
      1: `Nothing in the data lies below ${xText(d, min)}. The stretch from 0 to the minimum is extrapolation, and the intercept sits at its far end.`,
      2: `The line is straight because a straight line was fitted, not because ${s.y} behaves that way outside the data. Beyond the observed ${s.x}, nothing checks it.`,
      3: `Predictions are most precise near the mean, but the data reach from ${xText(d, min)} to ${xText(d, max)}, and the whole of that range supports the fit.`,
    };
    return {
      prompt: `${intro(d)}\n\nOver what range of ${s.x} does the data support using this line for prediction?`,
      display: { kind: "output", text: d.summary },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: "Right: the line is supported where the data are.",
      }),
      explanation: `A fitted line summarizes how ${s.y} varied with ${s.x} among the ${s.units} observed, whose ${s.xVar} ran from ${xText(d, min)} to ${xText(d, max)}. Inside that range the data check the line; outside it the line continues only because it was drawn straight.`,
      tool: "the observed range of x, read from Min and Max",
    };
  },
};

const extrapolation = {
  id: "extrapolation",
  contrast: "extrapolation",
  generate(rng) {
    const r = bind(rng);
    const d = draw(r, { outside: true });
    const { s, min, max, a, b } = d;
    const span = max - min;
    const pickIn = round(min + r.uniform(0.2, 0.8) * span, d.xd);
    const below = round(min - r.uniform(0.25, 0.45) * min, d.xd);
    const above = round(max + r.uniform(0.3, 0.6) * span, d.xd);
    const at = (x) => a + b * x;
    const say = (x) =>
      `At ${xText(d, x)}, the line predicts ${prose(at(x), s.yd)} ${s.yUnits}`;
    const options = [say(pickIn), say(below), say(above), say(0)];
    const feedback = {
      1: `${xText(d, below)} is below the smallest ${s.xVar} in the data, ${xText(d, min)}. The line has not been checked there.`,
      2: `${xText(d, above)} is beyond the largest ${s.xVar} in the data, ${xText(d, max)}. The line has not been checked there.`,
      3: `That is the intercept, the line's value at zero, which lies outside the data altogether.`,
    };
    return {
      prompt: `${intro(d)}\n\nWhich of these predictions does the data support?`,
      display: { kind: "output", text: d.summary },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: `Right: ${xText(d, pickIn)} lies inside the data.`,
      }),
      explanation: `Only ${xText(d, pickIn)} falls between the minimum, ${xText(d, min)}, and the maximum, ${xText(d, max)}. The other predictions are computed the same way, but each extends the line into a region where no ${s.units.replace(/s$/, "")} was observed, so the data cannot say whether the straight line still holds there.`,
    };
  },
};

const absurdIntercept = {
  id: "absurd-intercept",
  contrast: "intercept-zero",
  generate(rng) {
    const r = bind(rng);
    // An intercept that looks absurd: negative where the outcome cannot be,
    // or, for fuel economy, a weightless car's mileage.
    let d = draw(r, { outside: true });
    for (let tries = 0; tries < 20 && d.a >= 0 && d.s.b[0] > 0; tries += 1)
      d = draw(r, { outside: true });
    const { s, a, min } = d;
    const options = [
      `Nothing is wrong: no ${s.units.replace(/s$/, "")} is near ${s.xVar} = 0, and ${prose(a, s.yd)} is simply where a line that fits the observed range must cross zero`,
      `The model is wrong and should be dropped`,
      `Refit the line through the origin, without a constant, so the intercept is zero`,
      `Some ${s.units} in the data must have a ${s.y} near ${prose(a, s.yd)} ${s.yUnits}`,
    ];
    const feedback = {
      1: `An odd intercept says nothing about how well the line fits from ${xText(d, min)} to ${xText(d, d.max)}, where the data are. Judge the fit there.`,
      2: `Forcing the line through zero bends the slope to pass a point no ${s.units.replace(/s$/, "")} is near, which spoils the fit inside the data, the only part the data can check.`,
      3: `The intercept is a point on the line, not an observation. It can lie far from every data point, and here it lies ${xText(d, min)} below the nearest one.`,
    };
    return {
      prompt: `${intro(d)}\n\nA reader objects that the intercept says ${s.zeroWho} would have a ${s.y} of ${prose(a, s.yd)} ${s.yUnits}, which is absurd. What is the right response?`,
      display: { kind: "output", text: d.summary },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: the intercept is an extrapolation, and an absurd one is no evidence against the fit.",
      }),
      explanation: `The data begin at ${xText(d, min)}, so the intercept is the line carried well beyond the data. It is needed to place the line, and it can take any value, absurd or not, without saying anything about the ${s.units} in the data. If a meaningful constant is wanted, center ${s.xVar} at a value inside the data instead.`,
    };
  },
};

const centerIntercept = {
  id: "center-intercept",
  contrast: "centering",
  generate(rng) {
    const r = bind(rng);
    const d = draw(r);
    const { s, a, b } = d;
    const c = r.pick(s.centers);
    const answer = round(a + b * c, 6);
    const decimals = Math.min(3, Math.max(s.yd, 2));
    return {
      prompt: `${intro(d)}\n\nThe variable ${s.xVar}_c = ${s.xVar} − ${prose(c, d.xd)} is created, and ${s.y} is regressed on ${s.xVar}_c instead. What is the new intercept? Give ${WORDS[decimals]} decimals.`,
      display: { kind: "output", text: d.summary },
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: `Right: ${prose(a, s.yd)} + ${prose(b, s.bd)} × ${prose(c, d.xd)} = ${fixed(answer, decimals)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: a,
              message: `That is the old intercept, the line's value at ${s.xVar} = 0. After centering, zero on the new variable means ${s.xVar} = ${prose(c, d.xd)}, so the new intercept is the line's value there.`,
            },
            {
              value: a - b * c,
              message: `The line's value at ${s.xVar} = ${prose(c, d.xd)} is a + b × ${prose(c, d.xd)}, so the slope term is added, sign and all.`,
            },
            {
              value: b * c,
              message: `That leaves out the old intercept. The line's value at ${s.xVar} = ${prose(c, d.xd)} is ${prose(a, s.yd)} + ${prose(b, s.bd)} × ${prose(c, d.xd)}.`,
            },
          ],
          decimals,
        ),
        default: `Centering moves zero to ${s.xVar} = ${prose(c, d.xd)}. The new intercept is the old line's value there.`,
      },
      explanation: `Shifting ${s.xVar} by a constant moves the origin, not the line: the slope stays ${prose(b, s.bd)}, and the new intercept is the fitted ${s.y} at ${s.xVar} = ${prose(c, d.xd)}, ${prose(a, s.yd)} + ${prose(b, s.bd)} × ${prose(c, d.xd)} = ${fixed(answer, decimals)}. Unlike the old intercept, it describes ${s.units} the data contain.`,
    };
  },
};

const centeredMeaning = {
  id: "centered-meaning",
  contrast: "centering",
  generate(rng) {
    const r = bind(rng);
    const d = draw(r);
    const { s, b, mean } = d;
    const c = r.pick(s.centers);
    const options = [
      `The predicted ${s.y} at ${s.xVar} = ${prose(c, d.xd)}; the slope is unchanged`,
      `The predicted ${s.y} at ${s.xVar} = 0, as before; only the slope changes`,
      `The average ${s.y} in the sample; the slope is unchanged`,
      `The predicted ${s.y} at ${s.xVar} = ${prose(c, d.xd)}; the slope is divided by ${prose(c, d.xd)}`,
    ];
    const feedback = {
      1: `Subtracting ${prose(c, d.xd)} from every ${s.xVar} shifts where zero is, so the intercept moves. The slope, a change per ${s.xUnit}, does not.`,
      2: `The average ${s.y} is the prediction at the mean ${s.xVar}, ${prose(mean, d.xd + 2)}, because the line passes through the means. Centering at ${prose(c, d.xd)} gives the prediction there instead; only centering at the sample mean would give the average.`,
      3: `A one-unit change in ${s.xVar} − ${prose(c, d.xd)} is still one ${s.xUnit}, so the slope stays ${prose(b, s.bd)}. Dividing would be rescaling, not centering.`,
    };
    return {
      prompt: `${intro(d)}\n\nThe regression is run again on ${s.xVar} − ${prose(c, d.xd)} in place of ${s.xVar}. What does the new intercept mean, and what happens to the slope?`,
      display: { kind: "output", text: d.summary },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: centering moves the origin and leaves the slope alone.",
      }),
      explanation: `On the new variable, zero means ${s.xVar} = ${prose(c, d.xd)}, so the intercept becomes the fitted ${s.y} there; the slope is still ${prose(b, s.bd)} per ${s.xUnit}. Centering at the sample mean, ${prose(mean, d.xd + 2)}, would make the intercept the average ${s.y}.`,
    };
  },
};

const fittedAtMin = {
  id: "fitted-at-min",
  contrast: "extrapolation",
  generate(rng) {
    const r = bind(rng);
    const d = draw(r, { outside: true });
    const { s, a, b, min } = d;
    const answer = a + b * min;
    const decimals = Math.min(3, Math.max(s.yd, 2));
    return {
      prompt: `${intro(d)}\n\nWhat ${s.y} does the line predict for the ${s.units} with the smallest ${s.x} in the data? Give ${WORDS[decimals]} decimals.`,
      display: { kind: "output", text: d.summary },
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: `Right: ${prose(a, s.yd)} + ${prose(b, s.bd)} × ${prose(min, d.xd)} = ${fixed(answer, decimals)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: a,
              message: `That is the intercept, the line at ${s.xVar} = 0. The smallest ${s.xVar} in the data, in the Min column, is ${xText(d, min)}.`,
            },
            {
              value: b * min,
              message: `That leaves out the intercept: ${prose(a, s.yd)} + ${prose(b, s.bd)} × ${prose(min, d.xd)}.`,
            },
            {
              value: a + b * d.max,
              message: `That uses the largest ${s.xVar}, ${xText(d, d.max)}. The question asks about the smallest, in the Min column.`,
            },
            {
              value: a + b * d.mean,
              message: `That is the prediction at the mean ${s.xVar}. The question asks about the smallest, in the Min column.`,
            },
          ],
          decimals,
        ),
        default: `Read the smallest ${s.xVar} from the Min column and put it into the line.`,
      },
      explanation: `The data begin at ${xText(d, min)}, where the line gives ${fixed(answer, decimals)} ${s.yUnits}. That is the lowest point the data support; the intercept, ${prose(a, s.yd)}, is the same line carried on to ${s.xVar} = 0, where there are no ${s.units}.`,
    };
  },
};

export default {
  id: "intercept-range",
  title: "Where the intercept means something",
  stage: 2,
  level: "Introductory",
  summary:
    "Ask whether zero lies inside the data before reading an intercept, name the range over which a fitted line is useful, and center a regressor so the intercept describes someone in the data.",
  skills: ["intercept", "range of the data", "extrapolation", "centering"],
  items: [
    interceptMeaning,
    usefulRange,
    extrapolation,
    absurdIntercept,
    centerIntercept,
    centeredMeaning,
    fittedAtMin,
  ],
};
