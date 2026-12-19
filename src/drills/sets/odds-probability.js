// Odds against probability, odds ratios applied to a baseline, logit
// coefficients read as odds ratios, and why a marginal effect depends on
// where it is evaluated. The commonest slip, multiplying a probability by an
// odds ratio, is a listed mistake wherever it can be made.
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

const STORIES = [
  {
    group: "voters contacted by a canvasser",
    base: "voters who were not contacted",
    one: "voter",
    verb: "vote",
    gerund: "voting",
  },
  {
    group: "patients sent a reminder",
    base: "patients not sent a reminder",
    one: "patient",
    verb: "keep the appointment",
    gerund: "keeping the appointment",
  },
  {
    group: "home teams",
    base: "away teams",
    one: "team",
    verb: "win",
    gerund: "winning",
  },
  {
    group: "applicants with a referral",
    base: "applicants without a referral",
    one: "applicant",
    verb: "get an interview",
    gerund: "getting an interview",
  },
  {
    group: "households offered a rebate",
    base: "households not offered a rebate",
    one: "household",
    verb: "install solar panels",
    gerund: "installing solar panels",
  },
];

// Logit models for output-reading items: an outcome, a dummy and a
// continuous regressor, each with the words for a one-unit change.
const MODELS = [
  {
    depvar: "voted",
    outcome: "voting",
    one: "voter",
    vars: [
      { name: "contacted", change: "being contacted by a canvasser" },
      { name: "age10", change: "ten more years of age" },
    ],
  },
  {
    depvar: "kept",
    outcome: "keeping the appointment",
    one: "patient",
    vars: [
      { name: "reminder", change: "being sent a reminder" },
      { name: "distance", change: "living one more kilometre from the clinic" },
    ],
  },
  {
    depvar: "interview",
    outcome: "getting an interview",
    one: "applicant",
    vars: [
      { name: "referral", change: "having a referral" },
      { name: "years", change: "one more year of experience" },
    ],
  },
];

const capital = (text) => text[0].toUpperCase() + text.slice(1);
const article = (word) => (/^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`);
const pct = (p, d = 1) => `${prose(100 * p, d)}%`;

const probToOdds = {
  id: "prob-to-odds",
  contrast: "odds-prob",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES);
    const p = r.pick([
      0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.6, 0.7, 0.75, 0.8, 0.9,
    ]);
    const answer = p / (1 - p);
    return {
      prompt: `Among ${story.base}, the probability of ${story.gerund} is ${prose(p, 2)}.\n\nWhat are the odds of ${story.gerund}? Give a single number to two decimals: odds of 3 to 1 are written 3.`,
      kind: "number",
      answer,
      decimals: 2,
      feedback: {
        correct: `Right: ${prose(p, 2)}/(1 − ${prose(p, 2)}) = ${fixed(answer, 2)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: (1 - p) / p,
              message: `Those are the odds against ${story.gerund}. The odds of an event put its probability on top: p/(1 − p).`,
            },
            {
              value: p,
              message:
                "That is the probability itself. Odds compare the chance it happens with the chance it does not: p/(1 − p).",
            },
            {
              value: 1 - p,
              message: `That is the probability of not ${story.gerund}. Odds divide the probability of the event by that number.`,
            },
          ],
          2,
        ),
        default:
          "Odds are p/(1 − p): the chance it happens over the chance it does not.",
      },
      explanation: `Odds compare the two outcomes: ${prose(p, 2)} against ${prose(1 - p, 2)}, so ${fixed(answer, 2)} to 1. Odds and probability agree only near zero; at a probability of 0.5 the odds are already 1.`,
    };
  },
};

const oddsToProb = {
  id: "odds-to-prob",
  contrast: "odds-prob",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES);
    const [a, b] = r.pick([
      [1, 4],
      [1, 3],
      [2, 3],
      [3, 2],
      [3, 1],
      [4, 1],
      [1, 9],
      [3, 7],
      [7, 3],
      [5, 2],
    ]);
    const answer = a / (a + b);
    return {
      prompt: `The odds that one of the ${story.group} will ${story.verb} are ${a} to ${b}.\n\nWhat is the probability? Give it as a proportion between 0 and 1, to three decimals.`,
      kind: "number",
      answer,
      decimals: 3,
      feedback: {
        correct: `Right: ${a} chances in ${a + b}, so ${a}/${a + b} = ${fixed(answer, 3)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: a / b,
              message: `That is the odds written as one number, ${a}/${b}. A probability divides the chances for by all the chances: ${a}/(${a} + ${b}).`,
            },
            {
              value: b / (a + b),
              message: `That is the probability of the other outcome. Odds of ${a} to ${b} put ${a} chances for the event.`,
            },
            {
              value: b / a,
              message: `That inverts the odds. Odds of ${a} to ${b} mean ${a} chances for and ${b} against; the probability is ${a}/(${a} + ${b}).`,
            },
          ],
          3,
        ),
        default: "With odds of a to b, the probability is a/(a + b).",
      },
      explanation: `Odds of ${a} to ${b} describe ${a + b} equally likely chances, ${a} of them for the event. Written as one number the odds are ${prose(a / b, 3)}, and p = odds/(1 + odds) gives the same ${fixed(answer, 3)}.`,
    };
  },
};

const oddsRatioBaseline = {
  id: "odds-ratio-baseline",
  contrast: "odds-ratio",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES);
    const p0 = r.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5]);
    const or = r.pick([0.5, 0.6, 0.75, 1.5, 2, 2.5, 3, 4]);
    const odds0 = p0 / (1 - p0);
    const odds1 = or * odds0;
    const p1 = odds1 / (1 + odds1);
    const answer = 100 * p1;
    const slip = 100 * p0 * or;
    return {
      prompt: `Among ${story.base}, ${pct(p0, 0)} ${story.verb}. A logit model gives an odds ratio of ${prose(or, 2)} for ${story.group} against ${story.base}.\n\nWhat probability of ${story.gerund} does that imply for ${story.group}? Give a percentage to one decimal.`,
      kind: "number",
      answer,
      decimals: 1,
      unit: "%",
      feedback: {
        correct: `Right: the odds go from ${prose(odds0, 3)} to ${prose(odds1, 3)}, which is a probability of ${fixed(answer, 1)}%.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: slip,
              message: `That multiplies the probability by the odds ratio. An odds ratio multiplies odds, not probabilities: turn ${pct(p0, 0)} into odds first (${prose(odds0, 3)}), multiply by ${prose(or, 2)}, then turn the result back into a probability.${slip > 100 ? " A probability above 100% is the giveaway." : ""}`,
            },
            {
              value: 100 * odds1,
              message: `${prose(odds1, 3)} is the new odds, not the new probability. Convert it back with odds/(1 + odds).`,
            },
            {
              value: 100 * odds0,
              message: `That is the baseline odds written as a percentage. Multiply the odds by ${prose(or, 2)}, then convert back to a probability.`,
            },
          ],
          1,
        ),
        default:
          "Convert the baseline probability to odds, multiply by the odds ratio, and convert the new odds back to a probability.",
      },
      explanation: `Baseline odds are ${prose(p0, 2)}/${prose(1 - p0, 2)} = ${prose(odds0, 3)}. Times ${prose(or, 2)} they become ${prose(odds1, 3)}, and ${prose(odds1, 3)}/(1 + ${prose(odds1, 3)}) = ${fixed(p1, 3)}. Multiplying ${pct(p0, 0)} by ${prose(or, 2)} would give ${prose(slip, 1)}%, which is wrong except approximately for rare outcomes.`,
    };
  },
};

/** A logit model with its output, and the coefficient a question asks about. */
function logitDraw(r) {
  const model = r.pick(MODELS);
  const n = r.int(400, 2400);
  const bs = model.vars.map((_, i) => {
    const size = r.uniform(0.3, 1.2);
    return round(i === 0 ? size : r.pick([-1, 1]) * size * 0.6, 7);
  });
  const coefficients = [
    ...model.vars.map((v, i) => ({
      name: v.name,
      b: bs[i],
      se: round(Math.abs(bs[i]) / r.uniform(2.2, 6), 7),
    })),
    {
      name: "_cons",
      b: round(r.uniform(-1.2, 0.4), 7),
      se: round(r.uniform(0.08, 0.2), 7),
    },
  ];
  const output = fakeRegressOutput({
    model: "logit",
    depvar: model.depvar,
    coefficients,
    n,
    ll: -n * r.uniform(0.55, 0.66),
    pseudoR2: r.uniform(0.02, 0.1),
  });
  const which = r.int(0, model.vars.length - 1);
  return {
    model,
    output,
    which,
    b: coefficients[which].b,
    variable: model.vars[which],
  };
}

const logitToOddsRatio = {
  id: "logit-to-odds-ratio",
  contrast: "odds-ratio",
  generate(rng) {
    const r = bind(rng);
    const { model, output, b, variable } = logitDraw(r);
    const shown = round(b, 7);
    const display = { kind: "output", text: output.text };
    if (rng() < 0.5) {
      const answer = Math.exp(shown);
      return {
        prompt: `Here is logit output for ${model.outcome}.\n\nBy what factor does ${variable.change} multiply the odds of ${model.outcome}, holding the other variable fixed? Give two decimals.`,
        display,
        kind: "number",
        answer,
        decimals: 2,
        feedback: {
          correct: `Right: exp(${prose(shown, 4)}) = ${fixed(answer, 2)}.`,
          mistakes: keepMistakes(
            answer,
            [
              {
                value: shown,
                message: `That is the coefficient, a change in the log of the odds. The factor on the odds is its exponential, exp(${prose(shown, 4)}).`,
              },
              {
                value: 1 + shown,
                message: `1 + b approximates exp(b) only for small coefficients. Take the exponential: exp(${prose(shown, 4)}).`,
              },
            ],
            2,
          ),
          default: `A logit coefficient is a change in log odds, so the odds are multiplied by exp(b).`,
        },
        explanation: `Logit models the log of the odds as linear, so one unit of ${variable.name} adds ${prose(shown, 4)} to the log odds and multiplies the odds by exp(${prose(shown, 4)}) = ${fixed(answer, 2)}. That factor is the odds ratio; it says nothing directly about how many percentage points the probability moves.`,
      };
    }
    const answer = 100 * (Math.exp(shown) - 1);
    return {
      prompt: `Here is logit output for ${model.outcome}.\n\nBy what percentage does ${variable.change} change the odds of ${model.outcome}, holding the other variable fixed? Give one decimal; use a minus sign for a fall.`,
      display,
      kind: "number",
      answer,
      decimals: 1,
      unit: "%",
      feedback: {
        correct: `Right: 100 × (exp(${prose(shown, 4)}) − 1) = ${fixed(answer, 1)}%.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: 100 * shown,
              message: `100 × b is the change in log points, which approximates the percentage change only for small coefficients. At ${prose(shown, 4)} the exact change is 100 × (exp(b) − 1).`,
            },
            {
              value: 100 * Math.exp(shown),
              message: `That is the odds ratio written as a percentage. Subtract one before multiplying by 100: the change is 100 × (exp(b) − 1).`,
            },
            {
              value: Math.exp(shown),
              message: `That is the odds ratio, the factor on the odds. The percentage change is 100 × (exp(b) − 1).`,
            },
          ],
          1,
        ),
        default: "The percentage change in the odds is 100 × (exp(b) − 1).",
      },
      explanation: `The odds ratio is exp(${prose(shown, 4)}) = ${prose(Math.exp(shown), 3)}, so the odds change by ${fixed(answer, 1)}%. The shortcut 100 × b = ${prose(100 * shown, 1)} drifts from the exact figure as the coefficient grows, and this is a change in odds, not in the probability.`,
    };
  },
};

const marginalEffect = {
  id: "marginal-effect",
  contrast: "marginal-effect",
  generate(rng) {
    const r = bind(rng);
    const model = r.pick(MODELS);
    const variable = model.vars[1];
    const b = round(r.pick([-1, 1]) * r.uniform(0.2, 0.9), 2);
    const p = r.pick([0.05, 0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9, 0.95]);
    const answer = p * (1 - p) * b;
    return {
      prompt: `In a logit model of ${model.outcome}, the coefficient on ${variable.name} is ${prose(b, 2)}. For ${article(model.one)} whose predicted probability is ${prose(p, 2)}, what is the marginal effect of ${variable.change} on the probability of ${model.outcome}? Give three decimals.`,
      kind: "number",
      answer,
      decimals: 3,
      feedback: {
        correct: `Right: ${prose(p, 2)} × ${prose(1 - p, 2)} × ${prose(b, 2)} = ${fixed(answer, 3)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: b,
              message:
                "That is the coefficient, the change in log odds. The change in the probability is p(1 − p) times it.",
            },
            {
              value: p * b,
              message:
                "That leaves out the (1 − p) factor. The logit slope is p(1 − p)β.",
            },
            {
              value: b / 4,
              message: `β/4 is the marginal effect at p = 0.5, the largest it can be. At p = ${prose(p, 2)} the factor is p(1 − p) = ${prose(p * (1 - p), 4)}, not 0.25.`,
            },
            {
              value: Math.exp(b),
              message:
                "That is the odds ratio. The marginal effect on the probability is p(1 − p)β.",
            },
          ],
          3,
        ),
        default:
          "The derivative of the logistic function is p(1 − p), so dp/dx = p(1 − p)β.",
      },
      explanation: `The logit probability is Λ(xβ), whose slope is Λ(1 − Λ) = p(1 − p). At p = ${prose(p, 2)} that is ${prose(p * (1 - p), 4)}, so the probability moves by ${fixed(answer, 3)} per unit. The same coefficient gives a different marginal effect for every ${model.one}, which is why software reports marginal effects at a chosen point or averaged over the sample.`,
    };
  },
};

const whereLargest = {
  id: "where-largest",
  contrast: "marginal-effect",
  generate(rng) {
    const r = bind(rng);
    const model = r.pick(MODELS);
    const variable = model.vars[1];
    const b = round(r.uniform(0.3, 0.9), 2);
    const me = (p) => p * (1 - p) * b;
    if (rng() < 0.5) {
      const best = r.pick([0.4, 0.45, 0.55, 0.6]);
      const others = r
        .shuffle([0.03, 0.1, 0.15, 0.2, 0.8, 0.85, 0.9, 0.97])
        .filter((q) => Math.abs(q - (1 - best)) > 1e-9)
        .slice(0, 3);
      const values = [best, ...others];
      const feedback = Object.fromEntries(
        others.map((q, i) => [
          i + 1,
          `At p = ${prose(q, 2)}, p(1 − p) is ${prose(q * (1 - q), 4)}, against ${prose(best * (1 - best), 4)} at p = ${prose(best, 2)}. The logistic curve is steepest near one half and flattens toward 0 and 1.`,
        ]),
      );
      return {
        prompt: `In a logit model of ${model.outcome}, the coefficient on ${variable.name} is ${prose(b, 2)}. For ${model.one}s at which predicted probability is the marginal effect of ${variable.change} largest?`,
        kind: "choice",
        ...choiceFields(
          shuffleChoices(
            values.map((q) => `p = ${prose(q, 2)}`),
            0,
            rng,
            feedback,
          ),
          {
            correct: "Right: the closer p is to one half, the larger p(1 − p).",
          },
        ),
        explanation: `The marginal effect is p(1 − p)β, and p(1 − p) peaks at 0.25 when p = 0.5. Among these, p = ${prose(best, 2)} is nearest one half, giving ${prose(me(best), 4)}.`,
      };
    }
    const q = r.pick([0.1, 0.15, 0.2, 0.25, 0.3]);
    const options = [q, 1 - q, 0.5, q / 2].map((v) => `p = ${prose(v, 3)}`);
    const feedback = {
      0: "That is the same point. The question asks for a different predicted probability with the same slope.",
      2: `At p = 0.5 the marginal effect is β/4 = ${prose(me(0.5), 4)}, the largest it can be, and larger than at p = ${prose(q, 2)}.`,
      3: `At p = ${prose(q / 2, 3)}, p(1 − p) is ${prose((q / 2) * (1 - q / 2), 4)}, smaller than at p = ${prose(q, 2)}: the curve is flatter still out in the tail.`,
    };
    return {
      prompt: `In a logit model of ${model.outcome}, the coefficient on ${variable.name} is ${prose(b, 2)}. For ${article(model.one)} at predicted probability ${prose(q, 2)}, the marginal effect of ${variable.change} is ${prose(me(q), 4)}.\n\nAt which other predicted probability is the marginal effect the same?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 1, rng, feedback), {
        correct: "Right: p(1 − p) is symmetric about one half.",
      }),
      explanation: `p(1 − p) takes the same value at p and at 1 − p: ${prose(q, 2)} × ${prose(1 - q, 2)} either way. The logistic curve is as steep at ${prose(1 - q, 2)} as at ${prose(q, 2)}.`,
    };
  },
};

const readOddsRatio = {
  id: "read-odds-ratio",
  contrast: "odds-prob",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES);
    const or = r.pick([1.5, 2, 2.5, 3]);
    const p0 = r.pick([0.2, 0.25, 0.3, 0.4, 0.5]);
    const odds1 = (or * p0) / (1 - p0);
    const p1 = odds1 / (1 + odds1);
    const options = [
      `The odds of ${story.gerund} are ${prose(or, 2)} times as high for ${story.group} as for ${story.base}`,
      `${capital(story.group)} are ${prose(or, 2)} times as likely to ${story.verb} as ${story.base}`,
      `${capital(story.group)} are ${prose(100 * (or - 1), 0)} percentage points more likely to ${story.verb}`,
      `${pct(Math.min(1, or * p0), 0)} of ${story.group} ${story.verb}`,
    ];
    const feedback = {
      1: `That reads the odds ratio as a ratio of probabilities. From a baseline of ${pct(p0, 0)}, the odds ratio implies ${pct(p1, 1)} for ${story.group}, which is ${prose(p1 / p0, 2)} times as likely, not ${prose(or, 2)}.`,
      2: `An odds ratio is a ratio, not a difference, and it is a ratio of odds. The implied gap in probability here is ${prose(100 * (p1 - p0), 1)} percentage points.`,
      3: `That multiplies the baseline probability by the odds ratio. The odds ratio multiplies odds: ${prose(p0 / (1 - p0), 3)} × ${prose(or, 2)} = ${prose(odds1, 3)}, which is a probability of ${pct(p1, 1)}.`,
    };
    return {
      prompt: `${pct(p0, 0)} of ${story.base} ${story.verb}. A logit model reports an odds ratio of ${prose(or, 2)} for ${story.group} against ${story.base}.\n\nWhich sentence does the odds ratio support?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: "Right: an odds ratio compares odds.",
      }),
      explanation: `An odds ratio of ${prose(or, 2)} multiplies the odds. From a baseline of ${pct(p0, 0)} that gives ${pct(p1, 1)}, a probability ${prose(p1 / p0, 2)} times as large. The ratio of probabilities is close to the odds ratio only when the outcome is rare.`,
    };
  },
};

export default {
  id: "odds-probability",
  title: "Odds, probabilities and logit effects",
  stage: 3,
  level: "Intermediate",
  summary:
    "Convert between odds and probabilities, apply an odds ratio to a baseline, read a logit coefficient, and see why a marginal effect depends on where it is taken.",
  skills: [
    "odds and probability",
    "odds ratios",
    "logit coefficients",
    "marginal effects",
  ],
  items: [
    probToOdds,
    oddsToProb,
    readOddsRatio,
    oddsRatioBaseline,
    logitToOddsRatio,
    marginalEffect,
    whereLargest,
  ],
};
