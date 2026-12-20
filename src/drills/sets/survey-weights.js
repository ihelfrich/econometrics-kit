// Sampling weights. A weight is the number of population units a sampled
// unit stands for, the inverse of its chance of selection; weighted means
// recover population figures from a sample that over- or under-represents
// groups; and whether a regression needs weights depends on whether the
// relationship differs across the groups sampled at different rates.
import {
  bind,
  choiceFields,
  fixed,
  keepMistakes,
  prose,
  round,
  shuffleChoices,
} from "../generate.js";

const SURVEYS = [
  {
    a: "rural",
    b: "urban",
    unit: "households",
    y: "monthly income",
    unitText: " (hundreds of dollars)",
    lo: [14, 22],
    hi: [26, 38],
  },
  {
    a: "small",
    b: "large",
    unit: "firms",
    y: "the share of workers on temporary contracts",
    unitText: " (percent)",
    lo: [18, 30],
    hi: [8, 16],
  },
  {
    a: "remote",
    b: "central",
    unit: "schools",
    y: "the pupil–teacher ratio",
    unitText: "",
    lo: [14, 20],
    hi: [22, 30],
  },
  {
    a: "low-income",
    b: "other",
    unit: "neighborhoods",
    y: "the eviction filing rate",
    unitText: " (filings per 100 rentals)",
    lo: [4, 9],
    hi: [1, 3.5],
  },
];

const weightedMean = {
  id: "weighted-mean",
  contrast: "weights",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(SURVEYS);
    const popShare = r.pick([0.1, 0.15, 0.2, 0.25]);
    const sampleShare = r.pick([0.4, 0.5]);
    const ma = round(r.uniform(...s.lo), 1);
    const mb = round(r.uniform(...s.hi), 1);
    const answer = round(popShare * ma + (1 - popShare) * mb, 2);
    const naive = round(sampleShare * ma + (1 - sampleShare) * mb, 2);
    return {
      prompt: `A survey of ${s.unit} oversampled ${s.a} ones: they are ${prose(popShare * 100, 0)} percent of the population but ${prose(sampleShare * 100, 0)} percent of the sample. The mean of ${s.y}${s.unitText} is ${prose(ma, 1)} among ${s.a} ${s.unit} and ${prose(mb, 1)} among ${s.b} ${s.unit}.\n\nWhat is the population mean? Give two decimals.`,
      kind: "number",
      answer,
      decimals: 2,
      feedback: {
        correct: `Right: ${prose(popShare, 2)} × ${prose(ma, 1)} + ${prose(1 - popShare, 2)} × ${prose(mb, 1)} = ${fixed(answer, 2)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: naive,
              message: `${fixed(naive, 2)} is the sample mean, which gives the ${s.a} ${s.unit} their sample share of ${prose(sampleShare * 100, 0)} percent. The population mean weights each group by its population share.`,
            },
            {
              value: round((ma + mb) / 2, 2),
              message:
                "An equal average of the two groups ignores how large each is in the population.",
            },
          ],
          2,
        ),
        default:
          "Weight each group's mean by its share of the population, not of the sample.",
      },
      explanation: `Each group's mean is right for that group; only their mix in the sample is wrong. Weighting by population shares gives ${fixed(answer, 2)}, while the unweighted sample mean, ${fixed(naive, 2)}, describes the sample the survey chose to draw.`,
    };
  },
};

const weightValue = {
  id: "weight-value",
  contrast: "weights",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(SURVEYS);
    const n = r.pick([200, 300, 400, 600, 800]);
    const answer = r.pick([25, 40, 50, 75, 120, 150, 200]);
    const pop = n * answer;
    return {
      prompt: `In one stratum of a survey there are ${pop.toLocaleString("en-US")} ${s.unit}, and ${n} of them were drawn at random.\n\nWhat sampling weight should each sampled unit in this stratum carry?`,
      kind: "number",
      answer,
      decimals: 0,
      feedback: {
        correct: `Right: ${pop.toLocaleString("en-US")} / ${n} = ${prose(answer, 0)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: round(n / pop, 4),
              message:
                "That is the probability of selection. The weight is its inverse: how many population units each sampled unit stands for.",
            },
          ],
          0,
        ),
        default:
          "The weight is the population count divided by the sample count.",
      },
      explanation: `Each sampled unit had a ${n} in ${pop.toLocaleString("en-US")} chance of selection and so stands for ${prose(answer, 0)} units of the population. Summing the weights recovers the population count, ${pop.toLocaleString("en-US")}.`,
    };
  },
};

const whenWeight = {
  id: "when-weight",
  contrast: "weight-or-not",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(SURVEYS);
    const cases = [
      {
        question: `the national average of ${s.y}`,
        correct: 0,
        why: "A population average is a description of the population, and the sample over-represents one group, so only the weighted estimate is aimed at it.",
      },
      {
        question: `the relationship between ${s.y} and a regressor, in a model that already lets the relationship differ between ${s.a} and ${s.b} ${s.unit}`,
        correct: 1,
        why: `The weights differ only between ${s.a} and ${s.b} ${s.unit}, and the model fits each group separately, so weighting leaves the coefficients unchanged and only costs precision. The standard errors should still follow the survey's clusters and strata.`,
      },
      {
        question: `a single slope for the whole population, when the slope differs between ${s.a} and ${s.b} ${s.unit}`,
        correct: 0,
        why: `With a slope that differs by group, the unweighted fit gives the oversampled ${s.a} ${s.unit} too much say. Weighting recovers the slope a census would give; reporting the two group slopes would say more.`,
      },
    ];
    const c = r.pick(cases);
    const options = [
      "Use the weights",
      "Weights are not needed for the estimate",
      "Use the weights only for the standard errors, not for the estimate",
    ];
    const feedback = {
      0: "Weights are needed when the target is a population quantity that the sample's mix would distort. Here the model has already absorbed the difference the weights correct.",
      1: "Leaving the weights out here estimates a quantity for the sample, not for the population the question is about.",
      2: "Weights change estimates, not only standard errors; the design's clusters and strata are what the standard errors must follow.",
    };
    delete feedback[c.correct];
    return {
      prompt: `A survey oversampled ${s.a} ${s.unit}, and each unit carries a weight equal to the number it represents. An analyst wants ${c.question}.\n\nShould the estimate use the weights?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, c.correct, rng, feedback), {
        correct: `Right. ${c.why}`,
      }),
      explanation: `${c.why} The rule of thumb, from Solon, Haider and Wooldridge (2015): weight to describe a population; for effects, model the heterogeneity that makes weighting matter, and read a gap between weighted and unweighted estimates as a sign of it.`,
    };
  },
};

const pweightAweight = {
  id: "weight-kinds",
  contrast: "weight-or-not",
  generate(rng) {
    const r = bind(rng);
    const cases = [
      {
        setting:
          "Each household in a survey carries the inverse of its probability of being sampled.",
        answer: 0,
        why: "Probability weights adjust for unequal chances of selection; they belong with standard errors that follow the design.",
      },
      {
        setting:
          "Each row is a county's average outcome, and the county averages are based on very different numbers of people.",
        answer: 1,
        why: "Analytic weights give rows with more underlying observations, and so less noisy averages, more weight.",
      },
      {
        setting:
          "Each row stands for several identical observations, and a count column says how many.",
        answer: 2,
        why: "Frequency weights expand each row into the number of identical observations it records.",
      },
    ];
    const c = r.pick(cases);
    const options = [
      "Probability weights, [pweight = ]",
      "Analytic weights, [aweight = ]",
      "Frequency weights, [fweight = ]",
    ];
    const what = [
      "Probability weights correct for unequal chances of selection into a sample.",
      "Analytic weights reflect how many observations stand behind a row's average.",
      "Frequency weights count identical rows that were collapsed into one.",
    ];
    const feedback = Object.fromEntries(
      [0, 1, 2]
        .filter((i) => i !== c.answer)
        .map((i) => [i, `${what[i]} ${c.why}`]),
    );
    return {
      prompt: `${c.setting}\n\nWhich kind of weight fits?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, c.answer, rng, feedback), {
        correct: `Right. ${c.why}`,
      }),
      explanation: `${c.why} The three kinds can give the same point estimate and very different standard errors, so the choice says what the weight means, not just how to compute an average.`,
    };
  },
};

export default {
  id: "survey-weights",
  title: "Sampling weights",
  stage: 4,
  level: "Intermediate",
  summary:
    "Compute a weight and a weighted mean, tell probability from analytic and frequency weights, and decide when a regression needs weights.",
  skills: [
    "sampling weights",
    "weighted means",
    "kinds of weight",
    "when to weight a regression",
  ],
  items: [weightValue, weightedMean, pweightAweight, whenWeight],
};
