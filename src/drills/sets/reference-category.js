// Reference categories. Every item shows or describes a regression on a set
// of dummies with one category left out, and the base is chosen at random,
// so it is not always the first category listed. The learner names the base
// before reading a coefficient, reads a coefficient as a gap from it, moves
// the base and recomputes the coefficients (the fitted values stay put), and
// meets the dummy-variable trap.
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

// A categorical regressor and an outcome. `dd` is the number of decimals the
// coefficients carry; `gap` is the range of a category's gap from the base.
const STORIES = [
  {
    depvar: "wage",
    outcome: "hourly wage",
    units: "dollars an hour",
    factor: "region",
    rows: "workers",
    dd: 3,
    cons: [17, 26],
    gap: [-4, 3],
    sd: [8, 12],
    cats: [
      {
        name: "the Northeast",
        v: "northeast",
        who: "workers in the Northeast",
      },
      { name: "the South", v: "south", who: "workers in the South" },
      { name: "the Midwest", v: "midwest", who: "workers in the Midwest" },
      { name: "the West", v: "west", who: "workers in the West" },
    ],
  },
  {
    depvar: "wellbeing",
    outcome: "well-being score",
    units: "points",
    factor: "coaching",
    rows: "adults",
    dd: 2,
    cons: [50, 62],
    gap: [1.5, 9],
    sd: [12, 18],
    cats: [
      { name: "no coaching", v: "none", who: "adults with no coaching" },
      { name: "group coaching", v: "group", who: "adults in group coaching" },
      {
        name: "one-to-one coaching",
        v: "onetoone",
        who: "adults with one-to-one coaching",
      },
    ],
  },
  {
    depvar: "math",
    outcome: "math score",
    units: "points",
    factor: "school type",
    rows: "students",
    dd: 2,
    cons: [62, 72],
    gap: [-5, 7],
    sd: [10, 15],
    cats: [
      {
        name: "public schools",
        v: "public",
        who: "students at public schools",
      },
      {
        name: "charter schools",
        v: "charter",
        who: "students at charter schools",
      },
      {
        name: "private schools",
        v: "private",
        who: "students at private schools",
      },
    ],
  },
  {
    depvar: "minutes",
    outcome: "commute time",
    units: "minutes",
    factor: "commuting mode",
    rows: "commuters",
    dd: 2,
    cons: [22, 32],
    gap: [-9, 14],
    sd: [9, 14],
    cats: [
      { name: "driving", v: "car", who: "commuters who drive" },
      { name: "the bus", v: "bus", who: "commuters who take the bus" },
      { name: "the train", v: "rail", who: "commuters who take the train" },
      { name: "cycling", v: "bike", who: "commuters who cycle" },
    ],
  },
];

/**
 * A regression of the outcome on every category's dummy but the base's,
 * with group sizes, standard errors and R² that agree with each other.
 */
function drawModel(r, { baseIndex } = {}) {
  const story = r.pick(STORIES);
  const k = story.cats.length;
  const base = baseIndex ?? r.int(0, k - 1);
  const cons = round(r.uniform(...story.cons), story.dd);
  // A gap for every category, measured from the base (zero for the base).
  const gaps = story.cats.map((_, i) => {
    if (i === base) return 0;
    let g;
    do g = round(r.uniform(...story.gap), story.dd);
    while (Math.abs(g) < 0.4);
    return g;
  });
  const sizes = story.cats.map(() => r.int(120, 600));
  const n = sizes.reduce((s, x) => s + x, 0);
  const rmse = r.uniform(...story.sd);
  const means = gaps.map((g) => cons + g);
  const grand = means.reduce((s, m, i) => s + m * sizes[i], 0) / n;
  const between = means.reduce((s, m, i) => s + sizes[i] * (m - grand) ** 2, 0);
  const r2 = between / (between + rmse ** 2 * (n - k));
  const others = story.cats.map((_, i) => i).filter((i) => i !== base);
  const coefficients = [
    ...others.map((i) => ({
      name: story.cats[i].v,
      b: gaps[i],
      se: round(rmse * Math.sqrt(1 / sizes[i] + 1 / sizes[base]), 7),
    })),
    {
      name: "_cons",
      b: cons,
      se: round(rmse / Math.sqrt(sizes[base]), 7),
    },
  ];
  const output = fakeRegressOutput({
    depvar: story.depvar,
    coefficients,
    n,
    r2,
    rmse,
  });
  const command = `. regress ${story.depvar} ${others.map((i) => story.cats[i].v).join(" ")}`;
  return {
    story,
    base,
    cons,
    gaps,
    others,
    n,
    display: { kind: "output", text: `${command}\n\n${output.text}` },
  };
}

const amount = (story, v) => `${prose(Math.abs(v), story.dd)} ${story.units}`;
const way = (v) => (v < 0 ? "lower" : "higher");
const capital = (text) => text[0].toUpperCase() + text.slice(1);
const WORDS = { 2: "two", 3: "three" };

const nameTheBase = {
  id: "name-the-base",
  contrast: "base-category",
  generate(rng) {
    const r = bind(rng);
    const m = drawModel(r);
    const { story, base } = m;
    const options = [
      ...story.cats.map((c) => capital(c.name)),
      `The average of all ${story.rows}`,
    ];
    const feedback = Object.fromEntries(
      story.cats
        .map((c, i) => [
          i,
          `The ${c.v} dummy has its own row in the table, a coefficient of ${prose(m.gaps[i], story.dd)}, so it is one of the groups being compared, not the group they are compared with. Look for the category with no dummy in the command.`,
        ])
        .filter(([i]) => i !== base),
    );
    feedback[story.cats.length] =
      `With a constant and one dummy left out, each coefficient is a gap from the omitted category, not from the overall mean. The overall mean appears nowhere in this table.`;
    return {
      prompt: `Here is a regression of ${story.outcome} (${story.units}) on dummies for ${story.factor}. Before reading any coefficient, name the comparison.\n\nEvery coefficient on a ${story.factor} dummy is a gap from which group?`,
      display: m.display,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, base, rng, feedback), {
        correct: `Right: ${story.cats[base].name} has no dummy, so it is the base.`,
      }),
      explanation: `The ${story.factor} categories are ${story.cats.map((c) => c.name).join(", ")}, and the command lists dummies for all but ${story.cats[base].name}. The omitted category is the base: its average is the constant, ${prose(m.cons, story.dd)}, and each coefficient is another group's average minus that.`,
    };
  },
};

const readDummy = {
  id: "read-dummy",
  contrast: "base-category",
  generate(rng) {
    const r = bind(rng);
    const m = drawModel(r);
    const { story, base, gaps, cons } = m;
    const j = r.pick(m.others);
    const other = m.others.find((i) => i !== j);
    const b = gaps[j];
    const cat = story.cats[j];
    const baseCat = story.cats[base];
    const options = [
      `${capital(cat.who)} average ${amount(story, b)} ${way(b)} than ${baseCat.who}`,
      `${capital(cat.who)} average ${amount(story, b)}`,
      `${capital(cat.who)} average ${amount(story, b)} ${way(b)} than all other ${story.rows} combined`,
      `${capital(cat.who)} average ${amount(story, b)} ${way(b)} than ${story.cats[other].who}`,
    ];
    const feedback = {
      1: `That reads the coefficient as the group's own average. It is a gap from the base: ${cat.who} average the constant plus the coefficient, ${prose(cons, story.dd)} + (${prose(b, story.dd)}) = ${prose(cons + b, story.dd)}.`,
      2: `The comparison is with one group, the omitted one (${baseCat.name}), not with everyone else pooled.`,
      3: `The ${story.cats[other].v} dummy has its own coefficient, ${prose(gaps[other], story.dd)}, so it is not the base. The gap between those two groups is the difference of their coefficients, ${prose(b - gaps[other], story.dd)}.`,
    };
    return {
      prompt: `Here is a regression of ${story.outcome} (${story.units}) on dummies for ${story.factor}.\n\nWhat does the coefficient on ${cat.v} say?`,
      display: m.display,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: `Right: a gap from the base, ${baseCat.name}.`,
      }),
      explanation: `The base is ${baseCat.name}, the category with no dummy; its average is the constant, ${prose(cons, story.dd)}. The coefficient on ${cat.v}, ${prose(b, story.dd)}, is the gap between ${cat.who} and that base, so their average is ${prose(cons + b, story.dd)}.`,
    };
  },
};

const baseNotZero = {
  id: "base-not-zero",
  contrast: "base-category",
  generate(rng) {
    const r = bind(rng);
    const m = drawModel(r);
    const { story, base, gaps, cons } = m;
    const baseCat = story.cats[base];
    const j = r.pick(m.others);
    const options = [
      `The omitted category, ${baseCat.name}, is the comparison group: its average is the constant, ${prose(cons, story.dd)}, and each coefficient says how far another group sits from it`,
      `The omitted category, ${baseCat.name}, has no effect on ${story.outcome}, which is why it has no coefficient`,
      `${capital(baseCat.who)} were dropped from the regression`,
      `The model cannot say anything about ${baseCat.who}`,
    ];
    const feedback = {
      1: `A missing coefficient is not a zero effect. The omitted category has no row because it is the point every other row is measured from; its average, ${prose(cons, story.dd)}, sits in the constant.`,
      2: `They are in the regression: the ${m.n} observations include them. Leaving out their dummy, not their rows, is what makes them the base.`,
      3: `The model says exactly what it predicts for them: the constant, ${prose(cons, story.dd)}. Their average is the reference for every other group.`,
    };
    return {
      prompt: `Here is a regression of ${story.outcome} (${story.units}) on dummies for ${story.factor}. A reader notices there is no row for ${baseCat.name} and asks what the output says about ${baseCat.who}.\n\nWhich answer is right?`,
      display: m.display,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: "Right: the base lives in the constant.",
      }),
      explanation: `With a constant in the model one category must be left out, and here the omitted category is ${baseCat.name}. Its average is the constant, ${prose(cons, story.dd)}. The coefficient on ${story.cats[j].v}, ${prose(gaps[j], story.dd)}, says ${story.cats[j].who} average that much ${way(gaps[j]) === "higher" ? "more" : "less"}; it does not say that being in the omitted category lowers or raises anything.`,
    };
  },
};

const groupMean = {
  id: "group-mean",
  contrast: "change-base",
  generate(rng) {
    const r = bind(rng);
    const m = drawModel(r);
    const { story, base, gaps, cons } = m;
    const askBase = rng() < 0.3;
    const j = askBase ? base : r.pick(m.others);
    const answer = round(cons + gaps[j], story.dd);
    const dd = story.dd;
    const mistakes = askBase
      ? [
          {
            value: 0,
            message: `No coefficient does not mean zero. The omitted category is the base, and its predicted ${story.outcome} is the constant.`,
          },
          ...m.others.slice(0, 1).map((i) => ({
            value: cons + gaps[i],
            message: `That is the average for ${story.cats[i].who}, the constant plus their coefficient. The base group's average is the constant alone.`,
          })),
        ]
      : [
          {
            value: gaps[j],
            message: `That is the gap between ${story.cats[j].who} and the base, ${story.cats[base].name}. Their own average adds the constant: ${prose(cons, dd)} + (${prose(gaps[j], dd)}).`,
          },
          {
            value: cons,
            message: `The constant is the average for the base group, ${story.cats[base].who}. Add the coefficient on ${story.cats[j].v}.`,
          },
          {
            value: cons - gaps[j],
            message: `The coefficient is added to the constant, sign and all: ${prose(cons, dd)} + (${prose(gaps[j], dd)}).`,
          },
        ];
    return {
      prompt: `Here is a regression of ${story.outcome} (${story.units}) on dummies for ${story.factor}.\n\nWhat ${story.outcome}, in ${story.units}, does the model predict for ${story.cats[j].who}? Give ${WORDS[dd]} decimals.`,
      display: m.display,
      kind: "number",
      answer,
      decimals: dd,
      feedback: {
        correct: askBase
          ? `Right: the base group's prediction is the constant, ${fixed(answer, dd)}.`
          : `Right: ${prose(cons, dd)} + (${prose(gaps[j], dd)}) = ${fixed(answer, dd)}.`,
        mistakes: keepMistakes(answer, mistakes, dd),
        default:
          "Name the base first: its prediction is the constant, and every other group's is the constant plus its coefficient.",
      },
      explanation: `With only ${story.factor} dummies in the model, each group's prediction is its sample average. The base, ${story.cats[base].name}, gets the constant, ${prose(cons, dd)}; ${askBase ? "every other group adds its coefficient to that" : `${story.cats[j].who} add ${prose(gaps[j], dd)} to it, for ${fixed(answer, dd)}`}.`,
    };
  },
};

const changeBase = {
  id: "change-base",
  contrast: "change-base",
  generate(rng) {
    const r = bind(rng);
    const m = drawModel(r);
    const { story, base, gaps, cons } = m;
    const dd = story.dd;
    const newBase = r.pick(m.others);
    const nb = story.cats[newBase];
    const ask = r.pick(["other", "other", "old-base", "constant"]);
    const remaining = m.others.filter((i) => i !== newBase);
    // With a two-way split of the remaining choices, a three-category story
    // may have no third category; ask about the old base instead.
    const kind = ask === "other" && !remaining.length ? "old-base" : ask;
    const target = kind === "other" ? r.pick(remaining) : base;
    const answer =
      kind === "constant"
        ? round(cons + gaps[newBase], dd)
        : round(gaps[target] - gaps[newBase], dd);
    const label =
      kind === "constant"
        ? "the constant"
        : `the coefficient on ${story.cats[target].v}`;
    const mistakes =
      kind === "constant"
        ? [
            {
              value: cons,
              message: `The constant is always the average for the base group. With ${nb.name} as the base, it becomes the average for ${nb.who}: ${prose(cons, dd)} + (${prose(gaps[newBase], dd)}).`,
            },
            {
              value: gaps[newBase],
              message: `That is the old gap between ${nb.who} and the old base. The new constant is the average for ${nb.who}, the old constant plus that gap.`,
            },
            {
              value: cons - gaps[newBase],
              message: `The sign runs the other way: ${nb.who} average ${prose(cons, dd)} + (${prose(gaps[newBase], dd)}).`,
            },
          ]
        : kind === "old-base"
          ? [
              {
                value: gaps[newBase],
                message: `That is the old coefficient on ${nb.v}, the gap of ${nb.who} from ${story.cats[base].who}. The new coefficient measures the same gap from the other end, so its sign flips.`,
              },
              {
                value: 0,
                message: `The old base had no coefficient, but it gets one now: the gap between ${story.cats[base].who} and ${nb.who}.`,
              },
              {
                value: cons,
                message: `The old constant is the average for ${story.cats[base].who}, not their gap from the new base.`,
              },
            ]
          : [
              {
                value: gaps[target],
                message: `That is the old coefficient, a gap from ${story.cats[base].name}. With ${nb.name} as the base, every gap is measured from ${nb.name} instead.`,
              },
              {
                value: gaps[target] + gaps[newBase],
                message: `Moving the base to ${nb.name} subtracts its old coefficient from every other one: ${prose(gaps[target], dd)} − (${prose(gaps[newBase], dd)}).`,
              },
              {
                value: gaps[newBase] - gaps[target],
                message: `The order is reversed. The new coefficient is the average for ${story.cats[target].who} minus the average for ${nb.who}: ${prose(gaps[target], dd)} − (${prose(gaps[newBase], dd)}).`,
              },
            ];
    return {
      prompt: `Here is a regression of ${story.outcome} (${story.units}) on dummies for ${story.factor}, with ${story.cats[base].name} as the base. The regression is run again on the same data with ${nb.name} as the base instead.\n\nWhat will ${label} be? Give ${WORDS[dd]} decimals; use a minus sign for a negative number.`,
      display: m.display,
      kind: "number",
      answer,
      decimals: dd,
      feedback: {
        correct: `Right: ${fixed(answer, dd)}.`,
        mistakes: keepMistakes(answer, mistakes, dd),
        default: `Write each group's average from the output first (constant plus coefficient), then measure every group from the average for ${nb.who}.`,
      },
      explanation: `Each group's average stays where it was: ${story.cats.map((c, i) => `${c.name} ${prose(cons + gaps[i], dd)}`).join(", ")}. With ${nb.name} as the base, the constant becomes the average for ${nb.who}, ${prose(cons + gaps[newBase], dd)}, and every coefficient is a group's average minus that. Only the labels on the comparisons change.`,
    };
  },
};

const predictionsUnchanged = {
  id: "predictions-unchanged",
  contrast: "change-base",
  generate(rng) {
    const r = bind(rng);
    const m = drawModel(r);
    const { story, base, gaps } = m;
    const nb = story.cats[r.pick(m.others)];
    const options = [
      `The constant and the coefficients change; the fitted values, residuals, R² and N stay exactly the same`,
      `Nothing changes, because the same data are used`,
      `R² changes, because a different dummy is left out`,
      `The coefficients change but each keeps its standard error`,
      `The fitted value for every ${story.rows.replace(/s$/, "")} shifts by the old coefficient on ${nb.v}`,
    ];
    const feedback = {
      1: `The comparisons are relabeled, so the numbers in the table change: the constant becomes the average for ${nb.who} and every coefficient is a gap from it.`,
      2: `Both models fit one average per ${story.factor} group, so they explain exactly the same variation. Which group is left out changes only what the coefficients are measured from.`,
      3: `Each new coefficient is a different comparison (a gap from ${nb.name}), with its own standard error. The gap between ${story.cats[base].name} and ${nb.name} keeps its standard error, but the others do not.`,
      4: `Every observation still gets its own group's average. The constant moves up or down, and the coefficients move by the opposite amount, so each fitted value is unchanged.`,
    };
    return {
      prompt: `Here is a regression of ${story.outcome} (${story.units}) on dummies for ${story.factor}, with ${story.cats[base].name} as the base. It is run again on the same data with ${nb.name} as the base.\n\nWhat changes?`,
      display: m.display,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: changing the base changes the labels on the comparisons, not the fit.",
      }),
      explanation: `Both versions fit one average per group, so every fitted value, residual and R² is identical. The constant moves to the average for ${nb.who} and each coefficient moves by −(${prose(gaps[story.cats.indexOf(nb)], story.dd)}), the old coefficient on ${nb.v}, so constant plus coefficient lands on the same group averages as before.`,
    };
  },
};

const dummyTrap = {
  id: "dummy-trap",
  contrast: "dummy-trap",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES);
    const k = story.cats.length;
    const names = story.cats.map((c) => c.v).join(", ");
    if (rng() < 0.55) {
      const options = [
        `The ${k} dummies add up to 1 in every row, the same column as the constant, so the coefficients are not identified; the software drops one dummy and reports it as omitted`,
        `Each coefficient becomes the gap between that group and the overall mean`,
        `The coefficients are estimated but biased`,
        `The standard errors grow large, as with any two strongly correlated regressors, but every coefficient is still estimated`,
      ];
      const feedback = {
        1: `With a constant in the model, no set of estimates singles out the overall mean. The ${k} dummies duplicate the constant exactly, so infinitely many sets of coefficients fit equally well.`,
        2: `Bias is not the problem; there is no unique estimate to be biased. The dummies sum to the constant's column, so least squares has no single solution.`,
        3: `That describes strong but imperfect multicollinearity. Here the collinearity is exact: the dummies sum to the constant in every row, so the model cannot be estimated as written.`,
      };
      return {
        prompt: `A data set records ${story.factor} for each of its ${story.rows}, in ${k} categories. A researcher makes a dummy for every category (${names}) and regresses ${story.outcome} on all ${k} of them and a constant.\n\nWhat happens?`,
        kind: "choice",
        ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
          correct: "Right: that is the dummy-variable trap.",
        }),
        explanation: `Every row belongs to exactly one ${story.factor} category, so the ${k} dummies sum to 1, which is the constant's column. That exact collinearity means one of them carries no information the others and the constant lack. Stata drops one and prints a note that it was omitted; the omitted one becomes the base.`,
        tool: `${k - 1} dummies and a constant, or ${k} dummies and no constant`,
      };
    }
    const options = [
      `The average ${story.outcome} of that group`,
      `The gap between that group and the first category`,
      `Nothing: the model falls into the dummy-variable trap`,
      `The gap between that group and the overall mean`,
    ];
    const feedback = {
      1: `There is no base here. With no constant, no category is left out, so no coefficient is measured from another.`,
      2: `The trap comes from the dummies duplicating the constant. With the constant removed, the ${k} dummies are not collinear, and the model is identified.`,
      3: `Nothing in this model refers to the overall mean. Each coefficient is the fitted value for its own group, which is that group's average.`,
    };
    return {
      prompt: `A researcher regresses ${story.outcome} (${story.units}) on a dummy for each of the ${k} ${story.factor} categories (${names}) and no constant.\n\nWhat does each coefficient measure?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: with no constant, each dummy's coefficient is its group's mean.",
      }),
      explanation: `Without a constant, the ${k} dummies are the model's only columns and each row has a 1 in exactly one of them, so each coefficient is that group's average. The fit is identical to a constant with ${k - 1} dummies; the parameters are just written as levels rather than as gaps from a base. The R² that software reports differs, because without a constant it is measured from zero, not from the mean.`,
      tool: `${k} dummies and no constant`,
    };
  },
};

export default {
  id: "reference-category",
  title: "Reference categories",
  stage: 3,
  level: "Introductory",
  summary:
    "Name the category every dummy coefficient is compared with before reading any of them, move the base and recompute the coefficients, and see why the fitted values do not move and why one dummy must go.",
  skills: [
    "dummy variables",
    "base category",
    "changing the base",
    "dummy-variable trap",
  ],
  items: [
    nameTheBase,
    readDummy,
    baseNotZero,
    groupMean,
    changeBase,
    predictionsUnchanged,
    dummyTrap,
  ],
};
