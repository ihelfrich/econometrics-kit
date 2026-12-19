// Standard deviation against standard error, and z against t. The items
// share a handful of fixed stories so that the setting carries meaning, and
// pairs of items ask different questions of the same kind of summary.
import {
  bind,
  choiceFields,
  fakeSummarizeOutput,
  fixed,
  keepMistakes,
  prose,
  round,
  shuffleChoices,
  softwareNumber,
  tCritical,
} from "../generate.js";

const STORIES = [
  {
    units: "precincts",
    unit: "precinct",
    what: "turnout",
    meanOf: (x) => `a mean turnout of ${x} percent`,
    measure: "turnout, in percent",
    name: "turnout",
    mean: [42, 68],
    sd: [6, 14],
    d: 1,
  },
  {
    units: "households",
    unit: "household",
    what: "monthly bill",
    meanOf: (x) => `a mean monthly bill of ${x} dollars`,
    measure: "the monthly electricity bill, in dollars",
    name: "bill",
    mean: [90, 180],
    sd: [20, 60],
    d: 1,
  },
  {
    units: "players",
    unit: "player",
    what: "points per game",
    meanOf: (x) => `an average of ${x} points per game`,
    measure: "points per game",
    name: "points",
    mean: [8, 20],
    sd: [3, 7],
    d: 2,
  },
  {
    units: "clinics",
    unit: "clinic",
    what: "wait",
    meanOf: (x) => `a mean wait of ${x} minutes`,
    measure: "the average wait, in minutes",
    name: "wait",
    mean: [15, 45],
    sd: [5, 15],
    d: 1,
  },
  {
    units: "students",
    unit: "student",
    what: "exam score",
    meanOf: (x) => `a mean exam score of ${x}`,
    measure: "the exam score, out of 100",
    name: "score",
    mean: [58, 80],
    sd: [8, 15],
    d: 1,
  },
];

/** A story with a mean and an SD drawn for it, rounded as it would be reported. */
function draw(r) {
  const story = r.pick(STORIES);
  const mean = round(r.uniform(...story.mean), story.d);
  const sd = round(r.uniform(...story.sd), story.d);
  return { story, mean, sd };
}

const which = {
  id: "which-spread",
  contrast: "sd-se",
  generate(rng) {
    const r = bind(rng);
    const { story, mean, sd } = draw(r);
    const n = r.pick([25, 36, 49, 64, 100, 144, 225, 400]);
    const se = sd / Math.sqrt(n);
    const seText = prose(se, 2);
    const aboutIndividuals = rng() < 0.5;
    const question = aboutIndividuals
      ? `How far does a typical ${story.unit} sit from the average ${story.unit}?`
      : `If another ${n} ${story.units} were drawn the same way, by about how much would their sample mean typically differ from the population mean?`;
    const options = [
      `The standard deviation, ${prose(sd, story.d)}`,
      `The standard error, ${seText}`,
      `The mean, ${prose(mean, story.d)}`,
      `The variance, ${prose(sd ** 2, 1)}`,
    ];
    const correct = aboutIndividuals ? 0 : 1;
    const feedback = aboutIndividuals
      ? {
          1: `The standard error says how much the mean of ${n} ${story.units} would move from one sample to another. The question is about single ${story.units}, and their spread is the standard deviation.`,
          2: `The mean says where the ${story.units} are centred, not how far a typical one sits from that centre.`,
          3: `The variance is the squared standard deviation, so it is in squared units. Its square root, the standard deviation, is the typical distance in the original units.`,
        }
      : {
          0: `The standard deviation describes single ${story.units}. The mean of ${n} of them moves much less than any one ${story.unit} does: by about the standard deviation divided by √${n}, the standard error.`,
          2: `The mean is the estimate itself. The question asks how much that estimate would move from sample to sample.`,
          3: `The variance describes single ${story.units}, in squared units. The sampling variation of the mean is the standard error, s/√n.`,
        };
    return {
      prompt: `A survey of ${n} ${story.units} records ${story.measure}. The sample mean is ${prose(mean, story.d)}, the standard deviation is ${prose(sd, story.d)} and the standard error of the mean is ${seText}.\n\n${question}`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, correct, rng, feedback), {
        correct: aboutIndividuals
          ? "Right: the spread of single units is the standard deviation."
          : "Right: the sampling variation of the mean is the standard error.",
      }),
      explanation: aboutIndividuals
        ? `The standard deviation, ${prose(sd, story.d)}, is the typical distance of a single ${story.unit} from the mean. The standard error, ${seText} = ${prose(sd, story.d)}/√${n}, describes the mean, not the ${story.units}.`
        : `The standard error, ${prose(sd, story.d)}/√${n} = ${seText}, is the standard deviation of the sample mean across repeated samples of ${n}. Averaging ${n} ${story.units} cancels much of their individual variation, which is why it is far smaller than the standard deviation.`,
      tool: aboutIndividuals
        ? "the standard deviation, which describes single units"
        : "the standard error, which describes the mean",
    };
  },
};

const fromSummary = {
  id: "se-from-summary",
  contrast: "sd-se",
  generate(rng) {
    const r = bind(rng);
    const { story, mean } = draw(r);
    const n = r.pick([25, 30, 40, 50, 64, 80, 100, 120, 150, 200, 400]);
    // Printed output carries seven significant digits; the learner reads those.
    const sd = Number(softwareNumber(r.uniform(...story.sd)));
    const shownMean = Number(softwareNumber(mean + r.uniform(-0.5, 0.5)));
    const low = Math.max(0, Math.floor(shownMean - r.uniform(2, 2.6) * sd));
    const high = Math.ceil(shownMean + r.uniform(2, 2.8) * sd);
    const answer = sd / Math.sqrt(n);
    const decimals = answer < 1 ? 3 : 2;
    const mistakes = keepMistakes(
      answer,
      [
        {
          value: sd,
          message: `That is the standard deviation, the spread of single ${story.units}. The standard error of the mean divides it by the square root of the number of observations.`,
        },
        {
          value: sd / n,
          message: `That divides by n. The standard error divides by the square root of n: ${softwareNumber(sd)}/√${n}.`,
        },
        {
          value: sd ** 2 / n,
          message:
            "That is the variance of the mean, s²/n. The standard error is its square root, s/√n.",
        },
      ],
      decimals,
    );
    return {
      prompt: `Here is summarize output for ${story.name} (${story.measure}) in a sample of ${n} ${story.units}. What is the standard error of the mean? Give ${decimals} decimals.`,
      display: {
        kind: "output",
        text: fakeSummarizeOutput([
          { name: story.name, n, mean: shownMean, sd, min: low, max: high },
        ]),
      },
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: `Right: ${softwareNumber(sd)}/√${n} = ${fixed(answer, decimals)}.`,
        mistakes,
        default:
          "Find the Std. dev. column and the Obs column. The standard error of the mean is the standard deviation divided by the square root of the number of observations.",
      },
      explanation: `summarize reports the standard deviation of the data, not the standard error of the mean. Dividing ${softwareNumber(sd)} by √${n} = ${prose(Math.sqrt(n), 3)} gives ${fixed(answer, decimals)}, the typical distance between a sample mean of ${n} ${story.units} and the population mean.`,
    };
  },
};

const sqrtN = {
  id: "sqrt-n",
  contrast: "sqrt-n",
  generate(rng) {
    const r = bind(rng);
    const { story, sd } = draw(r);
    const n = r.pick([20, 25, 40, 50, 60, 80, 100, 150]);
    const se = round(sd / Math.sqrt(n), 2);
    if (rng() < 0.5) {
      const k = r.pick([4, 9, 16, 25, 100]);
      const answer = se / Math.sqrt(k);
      const decimals = answer < 0.5 ? 3 : 2;
      return {
        prompt: `With ${n} ${story.units}, the standard error of mean ${story.what} is ${prose(se, 2)}. If the sample had ${k * n} ${story.units} instead, drawn the same way, about what would the standard error be? Give ${decimals} decimals.`,
        kind: "number",
        answer,
        decimals,
        feedback: {
          correct: `Right: ${k} times the data gives 1/√${k} = 1/${Math.sqrt(k)} of the standard error.`,
          mistakes: keepMistakes(
            answer,
            [
              {
                value: se / k,
                message: `That divides by ${k}. The standard error is s/√n, so it falls with the square root of the sample size: ${k} times as many ${story.units} divide it by √${k} = ${Math.sqrt(k)}.`,
              },
              {
                value: se,
                message: `The standard deviation of the data would stay about the same, but the standard error of the mean shrinks as n grows.`,
              },
              {
                value: se * Math.sqrt(k),
                message: `More data make the mean more precise, so the standard error falls, by a factor of √${k}.`,
              },
            ],
            decimals,
          ),
          default: `The standard error is s/√n. Multiplying n by ${k} divides it by √${k}.`,
        },
        explanation: `The standard deviation of ${story.what} does not depend on how many ${story.units} are sampled, so the standard error moves only through √n. Going from ${n} to ${k * n} divides it by √${k} = ${Math.sqrt(k)}: ${prose(se, 2)}/${Math.sqrt(k)} = ${fixed(answer, decimals)}.`,
      };
    }
    const c = r.pick([2, 3, 4, 5, 10]);
    const answer = n * c * c;
    return {
      prompt: `With ${n} ${story.units}, the standard error of mean ${story.what} is ${prose(se, 2)}. How many ${story.units} would a sample need, drawn the same way, for the standard error to be 1/${c} as large, about ${prose(se / c, 3)}?`,
      kind: "number",
      answer,
      decimals: 0,
      feedback: {
        correct: `Right: cutting the standard error to 1/${c} takes ${c}² = ${c * c} times the data.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: n * c,
              message: `${c} times the data divides the standard error by √${c}, not by ${c}. Because the standard error is s/√n, dividing it by ${c} needs ${c}² = ${c * c} times as many ${story.units}.`,
            },
            {
              value: n * Math.sqrt(c),
              message: `That runs the square root the wrong way. The sample size has to grow by the square of the factor: ${c}² = ${c * c}.`,
            },
          ],
          0,
        ),
        default: `Set s/√n′ = (s/√${n})/${c} and solve for n′.`,
      },
      explanation: `Since the standard error is s/√n, dividing it by ${c} means multiplying √n by ${c}, and so n by ${c * c}: ${n} × ${c * c} = ${answer}. Precision is expensive; each halving of the standard error costs four times the data.`,
    };
  },
};

const zOrT = {
  id: "z-or-t",
  contrast: "z-t",
  generate(rng) {
    const r = bind(rng);
    const { story, mean, sd } = draw(r);
    const n = r.pick([8, 12, 15, 20, 25, 40, 60, 120, 400]);
    const known = rng() < 0.4;
    const t = fixed(tCritical(n - 1), 3);
    const large = n >= 40;
    const options = [
      "The standard normal (z), because the population standard deviation is known",
      `t with ${n - 1} degrees of freedom, because the standard deviation is estimated from the sample`,
      `t with ${n} degrees of freedom`,
      ...(large
        ? ["The standard normal (z), because the sample is large"]
        : []),
    ];
    const correct = known ? 0 : 1;
    const feedback = known
      ? {
          1: `Nothing in this standard error is estimated: σ is known, so the standardized mean is exactly normal and the reference is z. t is the reference when the sample's s stands in for σ.`,
          2: `σ is known, so no t is needed at all. And a t would have n − 1 = ${n - 1} degrees of freedom, not n.`,
          3: `z is the right reference here, but not because of the sample size: it is right because σ is known. With s in its place, t would be the reference at any n.`,
        }
      : {
          0: `z treats the standard error as known exactly. Here it is built from the sample standard deviation, which varies from sample to sample, and t with n − 1 degrees of freedom allows for that.`,
          2: `The degrees of freedom are n − 1 = ${n - 1}: one is used up by estimating the mean before the deviations are measured around it.`,
          3: `With n = ${n}, t's critical value (${t}) is close to z's 1.960, which is why some courses switch to z for large samples. The exact reference is still t with n − 1 degrees of freedom, because s is estimated.`,
        };
    const spread = known
      ? `Years of records put the population standard deviation at σ = ${prose(sd, story.d)}.`
      : `The sample standard deviation is ${prose(sd, story.d)}.`;
    return {
      prompt: `A sample of ${n} ${story.units} gives ${story.meanOf(prose(mean, story.d))}. ${spread}\n\nWhich reference distribution should a 95% confidence interval for the mean use?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, correct, rng, feedback), {
        correct: known
          ? "Right: with σ known, nothing in the standard error is estimated."
          : `Right: s is estimated, so t with ${n - 1} degrees of freedom.`,
      }),
      explanation: known
        ? `With σ known, (mean − μ)/(σ/√n) is standard normal, so the interval is mean ± 1.960 × σ/√${n}. Had the standard deviation come from the sample, the critical value would be t's ${t}.`
        : `Replacing σ with s adds uncertainty, and (mean − μ)/(s/√n) follows t with n − 1 = ${n - 1} degrees of freedom. Its 95% critical value is ${t}, against z's 1.960; the gap matters in small samples and fades in large ones.`,
      tool: known
        ? "a z interval, since σ is known"
        : `a t interval with ${n - 1} degrees of freedom, since s is estimated`,
    };
  },
};

const ciWidth = {
  id: "ci-width",
  contrast: "z-t",
  generate(rng) {
    const r = bind(rng);
    const { story, mean, sd } = draw(r);
    const n = r.pick([8, 10, 12, 15, 20, 25]);
    const t = round(tCritical(n - 1), 3);
    const se = sd / Math.sqrt(n);
    const answer = 2 * t * se;
    const decimals = 2;
    // Rounding the standard error before multiplying is reasonable, so a
    // one-percent band is accepted.
    const tolerance = Math.max(0.005, round(answer * 0.01, 3));
    return {
      prompt: `A sample of ${story.units} gives the summary below for ${story.measure}. The 95% critical value of t with ${n - 1} degrees of freedom is ${fixed(t, 3)}.\n\nHow wide is the 95% confidence interval for the mean, from its lower limit to its upper limit? Give ${decimals} decimals.`,
      display: {
        kind: "table",
        columns: ["n", "Mean", "Standard deviation"],
        rows: [[n, prose(mean, story.d), prose(sd, story.d)]],
      },
      kind: "number",
      answer,
      decimals,
      tolerance,
      feedback: {
        correct: `Right: 2 × ${fixed(t, 3)} × ${prose(sd, story.d)}/√${n} = ${fixed(answer, 2)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: t * se,
              message:
                "That is the margin of error, the distance from the mean to one end of the interval. The width runs from end to end, twice the margin.",
            },
            {
              value: 2 * t * sd,
              message:
                "That uses the standard deviation where the standard error belongs. The interval is for the mean, so its half-width is t × s/√n.",
            },
            {
              value: 2 * 1.96 * se,
              message: `That uses z's 1.96. With ${n} observations and s estimated from them, the critical value is t's ${fixed(t, 3)}, which makes the interval wider.`,
            },
            {
              value: (2 * t * sd) / n,
              message:
                "That divides the standard deviation by n. The standard error divides by √n.",
            },
          ],
          decimals,
          tolerance,
        ),
        default:
          "The interval is mean ± t × s/√n. Its width is the distance between the two ends.",
      },
      explanation: `The standard error is ${prose(sd, story.d)}/√${n} = ${prose(se, 3)}, the margin is ${fixed(t, 3)} × ${prose(se, 3)} = ${prose(t * se, 3)}, and the interval runs that far either side of ${prose(mean, story.d)}, so its width is ${fixed(answer, 2)}. The mean does not enter the width at all.`,
    };
  },
};

const whichRange = {
  id: "which-range",
  contrast: "sd-se",
  generate(rng) {
    const r = bind(rng);
    const { story, mean, sd } = draw(r);
    const n = r.pick([16, 25, 36, 50, 64, 100]);
    const t = fixed(tCritical(n - 1), 3);
    const d = story.d;
    const span = (half) =>
      `${prose(mean - half, d)} to ${prose(mean + half, d)}`;
    const individuals = rng() < 0.5;
    const options = [
      `${prose(mean, d)} ± 1.96 × ${prose(sd, d)}, that is ${span(1.96 * sd)}`,
      `${prose(mean, d)} ± ${t} × ${prose(sd, d)}/√${n}, that is ${span((Number(t) * sd) / Math.sqrt(n))}`,
      `${prose(mean, d)} ± ${t} × ${prose(sd, d)}/${n}, that is ${span((Number(t) * sd) / n)}`,
    ];
    const correct = individuals ? 0 : 1;
    const feedback = {
      0: `That range describes single ${story.units}: about 95% of them fall inside it. The average is known far more precisely than any one ${story.unit}, so its interval uses the standard error, s/√n.`,
      1: `That interval is for the mean. Single ${story.units} spread much more widely than the average of ${n} of them: about 95% of individuals sit within roughly two standard deviations of the mean, if the values are roughly normal.`,
      2: `The standard error divides by √n, not n. Dividing by n makes the interval √${n} = ${Math.sqrt(n)} times too narrow.`,
    };
    return {
      prompt: `A sample of ${n} ${story.units} gives ${story.meanOf(prose(mean, d))}, with a standard deviation of ${prose(sd, d)}; the values look roughly normal.\n\n${
        individuals
          ? `You want a range that should hold about 95% of individual ${story.units}. Which is it?`
          : `You want a 95% confidence interval for the average ${story.what} of all such ${story.units}. Which is it?`
      }`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, correct, rng, feedback), {
        correct: individuals
          ? "Right: single units spread by the standard deviation."
          : "Right: the mean's interval uses the standard error.",
      }),
      explanation: individuals
        ? `A range for individuals uses the standard deviation: roughly normal values put about 95% of ${story.units} within 1.96 standard deviations of the mean. It does not narrow as the sample grows.`
        : `A confidence interval for the mean uses the standard error, ${prose(sd, d)}/√${n}, with t's ${t} for ${n - 1} degrees of freedom. It narrows as the sample grows, because the mean is pinned down better.`,
      tool: individuals
        ? "a reference range built from the standard deviation"
        : "a confidence interval built from the standard error",
    };
  },
};

const sdAndN = {
  id: "sd-and-n",
  contrast: "sqrt-n",
  generate(rng) {
    const r = bind(rng);
    const { story, sd } = draw(r);
    const n = r.pick([20, 30, 40, 50]);
    const k = r.pick([4, 9, 16, 25]);
    const root = Math.sqrt(k);
    const options = [
      `The standard deviation stays near ${prose(sd, story.d)}; the standard error falls to about 1/${root} of the pilot's`,
      `Both fall to about 1/${root} of the pilot's`,
      `The standard deviation falls to about 1/${root} of the pilot's; the standard error stays about the same`,
      `Both fall to about 1/${k} of the pilot's`,
    ];
    const feedback = {
      1: `The standard deviation estimates how much single ${story.units} vary, which is a fact about the population. More data estimate it better but do not shrink it. Only the standard error, s/√n, falls with n.`,
      2: `That has the two the wrong way round. The spread of single ${story.units} does not depend on how many you sample; the precision of their mean does.`,
      3: `Neither falls by a factor of ${k}. The standard deviation does not fall at all, and the standard error falls with the square root of n, to 1/${root}.`,
    };
    return {
      prompt: `A pilot survey of ${n} ${story.units} gave a standard deviation of ${prose(sd, story.d)} for ${story.measure}. The full survey will draw ${k * n} ${story.units} the same way, ${k} times as many.\n\nWhat should you expect of the full survey's standard deviation and its standard error of the mean?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: the spread of the data stays put, and the precision of the mean improves with √n.",
      }),
      explanation: `The standard deviation is an estimate of the population's spread, so with more data it settles near the same value. The standard error is s/√n, so ${k} times the data divides it by √${k} = ${root}.`,
    };
  },
};

export default {
  id: "sd-se",
  title: "Standard deviation or standard error",
  stage: 1,
  level: "Introductory",
  summary:
    "Tell the spread of single values from the precision of a mean, see how both respond to the sample size, and choose between z and t.",
  skills: [
    "standard deviation",
    "standard error of the mean",
    "√n scaling",
    "z or t",
    "confidence interval width",
  ],
  items: [which, fromSummary, whichRange, sqrtN, sdAndN, zOrT, ciWidth],
};
