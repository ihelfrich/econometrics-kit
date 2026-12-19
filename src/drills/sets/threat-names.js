// Naming what is wrong with a regression and saying what it does. The seven
// threats here differ in their consequence: omitted variables and reverse
// causality bias the slope, noise in the regressor pulls it toward zero,
// noise in the outcome and multicollinearity cost precision only, and
// heteroskedasticity leaves the slope alone but breaks the usual standard
// error. The sharpest contrast, endogeneity against multicollinearity, has
// items of its own.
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

const NAMES = {
  ovb: "Omitted-variable endogeneity",
  reverse: "Reverse causality",
  mex: "Measurement error in the regressor",
  mey: "Measurement error in the outcome",
  collinear: "Multicollinearity",
  selection: "Selection on the outcome",
  hetero: "Heteroskedasticity",
};

/** What each threat is, said so that a wrong pick can be set against the setting. */
const WHAT = {
  ovb: "Omitted-variable endogeneity needs a left-out variable that affects the outcome and moves with the regressor.",
  reverse:
    "Reverse causality means the outcome moves the regressor, not only the other way round.",
  mex: "Measurement error in the regressor means the recorded x is the true x plus noise.",
  mey: "Measurement error in the outcome means the recorded y is the true y plus noise.",
  collinear:
    "Multicollinearity means two included regressors move together so closely that the data can barely separate their effects.",
  selection:
    "Selection on the outcome means units enter the sample because of their value of y.",
  hetero:
    "Heteroskedasticity means the spread of the errors changes with the regressors.",
};

// Settings, several for each threat. `here` names what the setting shows,
// in a sentence that can follow any of the WHAT sentences.
const SCENARIOS = [
  {
    threat: "ovb",
    text: "A study regresses students' test scores on hours with a private tutor. Families who pay for tutoring also tend to have more books at home and more time to help with homework, and neither is in the regression.",
    here: "Here, family resources raise scores and go with tutoring, and they are left out.",
  },
  {
    threat: "ovb",
    text: "A regression of house prices on distance to the nearest park. Homes near parks are also in older neighborhoods closer to downtown, and neither age nor location is in the regression.",
    here: "Here, location raises prices and goes with closeness to a park, and it is left out.",
  },
  {
    threat: "ovb",
    text: "A regression of a basketball team's wins on its average player salary, with no measure of the coaching staff. Teams with strong front offices both pay more and coach better.",
    here: "Here, the quality of the front office raises wins and goes with salaries, and it is left out.",
  },
  {
    threat: "reverse",
    text: "A regression of a city's crime rate on its number of police officers per resident. Cities hire more officers after crime rises.",
    here: "Here, crime drives police hiring, so the outcome moves the regressor.",
  },
  {
    threat: "reverse",
    text: "A regression of a candidate's vote share on campaign spending. Donors give more to candidates who are already ahead in the polls.",
    here: "Here, expected votes drive the money, so the outcome moves the regressor.",
  },
  {
    threat: "reverse",
    text: "A regression of a firm's sales on its advertising budget. Most firms in the sample set next year's budget as a fixed share of this year's sales.",
    here: "Here, sales set the budget, so the outcome moves the regressor.",
  },
  {
    threat: "mex",
    text: "A regression of household savings on income, where income is self-reported in a survey and people misremember it by random amounts.",
    here: "Here, the recorded income is true income plus random noise.",
  },
  {
    threat: "mex",
    text: "A regression of crop yield on rainfall, where each farm's rainfall is read from the nearest weather station, often miles away, so the reading is off by an amount unrelated to the true rainfall.",
    here: "Here, the recorded rainfall is the farm's true rainfall plus noise.",
  },
  {
    threat: "mex",
    text: "A regression of wages on years of schooling, where schooling comes from a quick survey question that people answer with random errors of a year or so.",
    here: "Here, the recorded schooling is true schooling plus random noise.",
  },
  {
    threat: "mey",
    text: "Children were enrolled in a nutrition program by lottery. A regression of their height on enrollment uses heights taken by volunteers whose readings are off by a random centimeter or two.",
    here: "Here, the recorded height is true height plus random noise, unrelated to enrollment.",
  },
  {
    threat: "mey",
    text: "A gym subsidy was assigned at random. A regression of weekly exercise hours on the subsidy uses self-reported hours, which people misstate by random amounts unrelated to the subsidy.",
    here: "Here, the recorded hours are true hours plus random noise, unrelated to the subsidy.",
  },
  {
    threat: "collinear",
    text: "A wage regression includes both age and years of potential experience. In this sample nearly everyone left school at the same age, so the two move almost in lockstep.",
    here: "Here, age and experience are both included and move almost together.",
  },
  {
    threat: "collinear",
    text: "A regression of house prices on both square feet and the number of rooms, which in this town are correlated at 0.97.",
    here: "Here, square feet and rooms are both included and move almost together.",
  },
  {
    threat: "collinear",
    text: "A regression of a team's wins on both its total payroll and the payroll of its starting lineup, which are correlated at 0.98.",
    here: "Here, the two payroll measures are both included and move almost together.",
  },
  {
    threat: "selection",
    text: "To study how study hours affect exam scores, a researcher uses only students who passed the exam.",
    here: "Here, students are in the sample only if their score was high enough.",
  },
  {
    threat: "selection",
    text: "To study what raises wages, a researcher regresses wages on training hours using only workers who earn more than $20 an hour.",
    here: "Here, workers are in the sample only if their wage cleared $20.",
  },
  {
    threat: "selection",
    text: "To study what makes startups profitable, a researcher regresses profits on founders' experience using only firms that turned a profit in their first three years.",
    here: "Here, firms are in the sample only if their profits were positive.",
  },
  {
    threat: "hetero",
    text: "A regression of household food spending on income. Low-income households all spend similar amounts, while high-income households vary widely.",
    here: "Here, the scatter around the line widens as income rises.",
  },
  {
    threat: "hetero",
    text: "A regression of annual medical spending on age. Spending among the young is tightly bunched; among the old it varies enormously.",
    here: "Here, the scatter around the line widens with age.",
  },
  {
    threat: "hetero",
    text: "A regression of firms' research spending on the number of employees, where the spread of research spending across firms grows with firm size.",
    here: "Here, the scatter around the line widens with firm size.",
  },
];

// The look-alike each threat is most often confused with, always offered.
const RIVAL = {
  ovb: ["collinear", "reverse"],
  reverse: ["ovb"],
  mex: ["mey"],
  mey: ["mex"],
  collinear: ["ovb"],
  selection: ["ovb"],
  hetero: ["collinear"],
};

const nameThreat = {
  id: "name-threat",
  contrast: "threat-name",
  generate(rng) {
    const r = bind(rng);
    const threat = r.pick(Object.keys(NAMES));
    const scenario = r.pick(SCENARIOS.filter((s) => s.threat === threat));
    const others = r
      .shuffle(
        Object.keys(NAMES).filter(
          (k) => k !== threat && !RIVAL[threat].includes(k),
        ),
      )
      .slice(0, 3 - RIVAL[threat].length);
    const keys = [threat, ...RIVAL[threat], ...others];
    const feedback = Object.fromEntries(
      keys.slice(1).map((k, i) => [i + 1, `${WHAT[k]} ${scenario.here}`]),
    );
    return {
      prompt: `${scenario.text}\n\nWhich problem does this describe?`,
      kind: "choice",
      ...choiceFields(
        shuffleChoices(
          keys.map((k) => NAMES[k]),
          0,
          rng,
          feedback,
        ),
        { correct: `Right: ${NAMES[threat].toLowerCase()}.` },
      ),
      explanation: `${WHAT[threat]} ${scenario.here} ${CONSEQUENCE[threat]}`,
    };
  },
};

/** What each threat does to the slope and its standard error. */
const CONSEQUENCE = {
  ovb: "The left-out variable sits in the error and moves with the regressor, so the slope is biased, and more data do not shrink the bias.",
  reverse:
    "The error feeds back into the regressor, so the slope mixes the two directions of causation and is biased, however large the sample.",
  mex: "The noise makes part of the regressor's variation meaningless, so the slope is pulled toward zero, by the share of its variance that is noise.",
  mey: "The noise lands in the error term, unrelated to the regressor, so the slope stays unbiased and only its standard error grows.",
  collinear:
    "Nothing is correlated with the error, so the slopes are unbiased; with little separate variation they are imprecise, and their standard errors say so correctly.",
  selection:
    "Within the selected sample the error is no longer unrelated to the regressor, so the slope is biased, usually flattened.",
  hetero:
    "The slope stays unbiased, but the conventional standard error assumes a constant error variance and is wrong; robust standard errors repair it.",
};

const consequence = {
  id: "consequence",
  contrast: "threat-consequence",
  generate(rng) {
    const r = bind(rng);
    const threat = r.pick([
      "ovb",
      "reverse",
      "mex",
      "mey",
      "collinear",
      "hetero",
    ]);
    const scenario = r.pick(SCENARIOS.filter((s) => s.threat === threat));
    const options = [
      "The slope is biased, in a direction set by how the problem runs, and more data do not fix it",
      "The slope is pulled toward zero, and more data do not fix it",
      "The slope is unbiased but imprecise; the usual standard errors are right, just large",
      "The slope is unbiased, but the usual standard errors are wrong",
    ];
    const answerOf = {
      ovb: 0,
      reverse: 0,
      mex: 1,
      mey: 2,
      collinear: 2,
      hetero: 3,
    };
    const belongs = [
      "A bias whose direction depends on the setting comes from omitted variables and reverse causality, where the error is correlated with the regressor.",
      "A pull toward zero is the mark of noise in the regressor.",
      "Unbiased but imprecise describes noise in the outcome and multicollinearity.",
      "A correct slope with a wrong standard error describes heteroskedasticity, where the conventional formula assumes a constant error variance.",
    ];
    const correct = answerOf[threat];
    const feedback = Object.fromEntries(
      options
        .map((_, i) => i)
        .filter((i) => i !== correct)
        .map((i) => [i, `${belongs[i]} ${CONSEQUENCE[threat]}`]),
    );
    return {
      prompt: `${scenario.text}\n\nThe problem is ${NAMES[threat].toLowerCase()}. What does it do to the least-squares slope and its standard error?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, correct, rng, feedback), {
        correct: `Right. ${CONSEQUENCE[threat]}`,
      }),
      explanation: `${CONSEQUENCE[threat]} Biased, imprecise and wrongly measured are three different failures, and each calls for a different repair.`,
    };
  },
};

// Pairs of near-duplicate regressors for the output item.
const COLLINEAR = [
  {
    depvar: "price",
    y: "house price, in thousands of dollars",
    units: "houses",
    a: { name: "sqft100", what: "square feet in hundreds", b: [3, 7] },
    c: { name: "rooms", what: "the number of rooms", b: [4, 12] },
    cons: [60, 140],
    rmse: [30, 60],
  },
  {
    depvar: "wage",
    y: "the hourly wage, in dollars",
    units: "workers",
    a: { name: "age", what: "age in years", b: [0.15, 0.4] },
    c: { name: "exper", what: "years of potential experience", b: [0.1, 0.35] },
    cons: [6, 12],
    rmse: [5, 9],
  },
  {
    depvar: "wins",
    y: "regular-season wins",
    units: "team-seasons",
    a: { name: "payroll", what: "total payroll in millions", b: [0.08, 0.2] },
    c: {
      name: "startpay",
      what: "the starters' payroll in millions",
      b: [0.1, 0.3],
    },
    cons: [20, 35],
    rmse: [5, 9],
  },
];

const collinearOutput = {
  id: "collinear-output",
  contrast: "endogeneity-multicollinearity",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(COLLINEAR);
    const rho = round(r.uniform(0.95, 0.99), 2);
    const ba = r.uniform(...s.a.b);
    const bc = r.uniform(...s.c.b);
    const n = r.int(60, 200);
    const output = fakeRegressOutput({
      depvar: s.depvar,
      coefficients: [
        { name: s.a.name, b: ba, se: ba / r.uniform(0.7, 1.6) },
        { name: s.c.name, b: bc, se: bc / r.uniform(0.6, 1.5) },
        { name: "_cons", b: r.uniform(...s.cons), se: r.uniform(4, 12) },
      ],
      n,
      r2: r.uniform(0.55, 0.8),
      rmse: r.uniform(...s.rmse),
    });
    const options = [
      "Multicollinearity: each slope is unbiased but imprecise, and a joint test of the two still has power",
      "Endogeneity: the slopes are biased, because the two regressors are correlated with each other",
      `Drop ${s.c.name} to remove the bias from the coefficient on ${s.a.name}`,
      "Heteroskedasticity: switching to robust standard errors will restore significance",
    ];
    const feedback = {
      1: `Endogeneity is correlation between a regressor and the error. Correlation between two included regressors is not that: it leaves both slopes unbiased and makes them hard to tell apart.`,
      2: `There is no bias to remove. If ${s.c.name} affects ${s.depvar}, dropping it hands its effect to ${s.a.name}, which creates an omitted-variable bias where there was only imprecision.`,
      3: `Robust standard errors repair the formula when the error variance changes. They cannot supply the separate variation in ${s.a.name} and ${s.c.name} that the data lack.`,
    };
    return {
      prompt: `A regression of ${s.y} on ${s.a.what} (${s.a.name}) and ${s.c.what} (${s.c.name}), across ${n} ${s.units}. In this sample ${s.a.name} and ${s.c.name} are correlated at ${prose(rho, 2)}. Neither coefficient is significant at 5%, yet the regression's F statistic is large.\n\nWhat does the output show?`,
      display: { kind: "output", text: output.text },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: the two regressors share almost all their variation, so each slope is imprecise while together they clearly matter.",
      }),
      explanation: `With a correlation of ${prose(rho, 2)}, the data hold little variation in one regressor with the other held fixed, so each slope has a large standard error. The slopes are still unbiased, and the F test of both together shows that the pair matters. That is multicollinearity: a shortage of information, not a failure of identification.`,
    };
  },
};

const ENDOGENOUS = SCENARIOS.filter(
  (s) => s.threat === "ovb" || s.threat === "reverse",
);
const COLLINEAR_SCENARIOS = SCENARIOS.filter((s) => s.threat === "collinear");

const remedy = {
  id: "remedy",
  contrast: "endogeneity-multicollinearity",
  generate(rng) {
    const r = bind(rng);
    const collinear = rng() < 0.5;
    const scenario = r.pick(collinear ? COLLINEAR_SCENARIOS : ENDOGENOUS);
    const options = [
      "More data of the same kind, or a joint test of the related coefficients",
      "A source of variation in the regressor unrelated to the error: an experiment, an instrument, or a design that removes the confounder",
      "Heteroskedasticity-robust standard errors",
      "Drop the control most correlated with the regressor of interest",
    ];
    const feedback = collinear
      ? {
          1: "An instrument fixes correlation between a regressor and the error. Here nothing is correlated with the error; two regressors are correlated with each other, which costs precision only, and an instrument would cost more precision still.",
          2: "Robust standard errors repair the formula when the error variance changes. They do nothing about the lack of separate variation in the two regressors.",
          3: "Dropping a correlated regressor that affects the outcome trades imprecision for omitted-variable bias. If the two cannot be separated, report their joint effect.",
        }
      : {
          0: "More data of the same kind estimate the biased quantity more precisely. The bias stays, because the regressor is still correlated with the error in a sample of a million.",
          2: "Robust standard errors repair the formula for the spread when error variance changes. They do nothing about bias.",
          3: "Dropping a control never removes correlation between the regressor and the error, and if that control was a confounder it makes the bias worse.",
        };
    return {
      prompt: `${scenario.text}\n\nWhich remedy addresses the problem?`,
      kind: "choice",
      ...choiceFields(
        shuffleChoices(options, collinear ? 0 : 1, rng, feedback),
        {
          correct: collinear
            ? "Right: multicollinearity is a shortage of information, and information is the cure."
            : "Right: endogeneity needs variation in the regressor that the error does not share.",
        },
      ),
      explanation: collinear
        ? `${scenario.here} The slopes are unbiased but imprecise, so the remedy is more information: a larger sample, or a question the data can answer, such as the joint effect of both regressors.`
        : `${scenario.here} The regressor is correlated with the error, so the slope is biased however many observations there are. Only a design that supplies variation the error does not share, such as random assignment or a valid instrument, removes the bias.`,
      tool: collinear
        ? "more data or a joint test, since multicollinearity costs precision, not validity"
        : "a design that breaks the link between the regressor and the error",
    };
  },
};

const ATTENUATION = [
  {
    y: "household savings",
    x: "income",
    xUnit: "thousand dollars",
    yUnit: "dollars of savings per thousand dollars of income",
    b: [80, 200],
    v: [100, 400],
  },
  {
    y: "crop yield",
    x: "rainfall",
    xUnit: "centimeters",
    yUnit: "bushels per acre per centimeter",
    b: [0.4, 1.5],
    v: [20, 80],
  },
  {
    y: "the hourly wage",
    x: "years of schooling",
    xUnit: "years",
    yUnit: "dollars per year of schooling",
    b: [1, 3],
    v: [4, 9],
  },
];

const attenuation = {
  id: "attenuation",
  contrast: "measurement-error",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(ATTENUATION);
    const beta = round(r.uniform(...s.b), s.b[1] > 20 ? 0 : 2);
    const varX = round(r.uniform(...s.v), 0);
    const share = r.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5]);
    const noise = round((share / (1 - share)) * varX, 1);
    const inY = rng() < 0.3;
    const lambda = varX / (varX + noise);
    const answer = inY ? beta : beta * lambda;
    const decimals = 2;
    const attenuated = beta * lambda;
    const mistakes = inY
      ? [
          {
            value: attenuated,
            message: `That shrinks the slope as if ${s.x} were noisy. Noise in the outcome lands in the error term, unrelated to ${s.x}, so the slope is unbiased; it only gets a larger standard error.`,
          },
          {
            value: beta * (1 - lambda),
            message: `Noise in the outcome does not shrink the slope at all. It sits in the error, unrelated to ${s.x}.`,
          },
        ]
      : [
          {
            value: beta,
            message: `That ignores the noise. With ${s.x} recorded with error, part of its recorded variation is noise that has no effect on ${s.y}, so the slope is pulled toward zero.`,
          },
          {
            value: beta / lambda,
            message: `That inflates the slope. Classical noise in the regressor shrinks it, multiplying by the reliability Var(x*)/(Var(x*) + Var(u)), which is below one.`,
          },
          {
            value: beta * (1 - lambda),
            message: `That multiplies by the noise share. The slope keeps the signal share, Var(x*)/(Var(x*) + Var(u)) = ${prose(lambda, 3)}.`,
          },
        ];
    return {
      prompt: `In the population, the slope of ${s.y} on true ${s.x} is ${prose(beta, 2)} (${s.yUnit}). True ${s.x} has variance ${prose(varX, 0)}. ${
        inY
          ? `${s.x[0].toUpperCase() + s.x.slice(1)} is recorded exactly, but ${s.y} is recorded with classical noise of variance ${prose(noise, 1)}, in its own squared units.`
          : `The survey records ${s.x} with classical noise: true ${s.x} plus an independent error of variance ${prose(noise, 1)}.`
      }\n\nIn a very large sample, what slope does least squares on the recorded data give? Give ${decimals} decimals.`,
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: inY
          ? `Right: noise in the outcome leaves the slope at ${prose(beta, 2)}.`
          : `Right: ${prose(beta, 2)} × ${prose(varX, 0)}/(${prose(varX, 0)} + ${prose(noise, 1)}) = ${fixed(answer, decimals)}.`,
        mistakes: keepMistakes(answer, mistakes, decimals),
        default: inY
          ? "Ask where the noise goes: in the outcome, it joins the error term."
          : "The slope converges to β × Var(x*)/(Var(x*) + Var(u)), the share of the recorded variance that is signal.",
      },
      explanation: inY
        ? `Noise in ${s.y} becomes part of the error, which is still unrelated to ${s.x}, so least squares stays centered on ${prose(beta, 2)}. The price is precision: the residual variance rises by ${prose(noise, 1)}, and the standard error with it.`
        : `The recorded ${s.x} has variance ${prose(varX, 0)} + ${prose(noise, 1)}, of which ${prose(100 * lambda, 1)}% is signal. Least squares converges to the true slope times that reliability: ${prose(beta, 2)} × ${prose(lambda, 3)} = ${fixed(answer, decimals)}. A bigger sample does not help; a better measure does.`,
    };
  },
};

const errorXorY = {
  id: "error-x-or-y",
  contrast: "measurement-error",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(
      SCENARIOS.filter((x) => x.threat === "mex" || x.threat === "mey"),
    );
    const inX = s.threat === "mex";
    const options = [
      "The slope is pulled toward zero",
      "The slope is unbiased, but its standard error is larger",
      "The slope is pushed away from zero",
      "Nothing changes: the slope is unbiased and as precise as without the noise",
    ];
    const feedback = inX
      ? {
          1: "Unbiased with a larger standard error describes noise in the outcome. Noise in the regressor is different: part of the recorded variation is meaningless, and the slope is fitted to it, so it shrinks toward zero.",
          2: "Classical noise in the regressor works the other way: it dilutes the regressor's real variation, which shrinks the slope toward zero.",
          3: "Noise in the regressor changes the slope itself: least squares converges to the true slope times the share of the recorded variance that is signal.",
        }
      : {
          0: "A pull toward zero comes from noise in the regressor. Noise in the outcome lands in the error term, which stays unrelated to the regressor, so the slope is not biased.",
          2: "Noise in the outcome biases the slope in neither direction; it sits in the error term.",
          3: "The slope is unbiased, but the extra noise raises the residual variance, and the standard error rises with it.",
        };
    return {
      prompt: `${s.text}\n\nWhat does the noise do to the least-squares slope?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, inX ? 0 : 1, rng, feedback), {
        correct: inX
          ? "Right: noise in the regressor attenuates the slope."
          : "Right: noise in the outcome costs precision, not accuracy.",
      }),
      explanation: inX
        ? `${s.here} The slope converges to β × Var(x*)/(Var(x*) + Var(u)), so it is pulled toward zero: smaller if β is positive, less negative if β is negative.`
        : `${s.here} The noise joins the error term, which is still unrelated to the regressor, so the slope stays unbiased; only the standard error grows. Where the noise sits decides the consequence.`,
    };
  },
};

const SELECTION = [
  {
    y: "exam scores",
    x: "weekly study hours",
    ys: "scores",
    xs: "study hours",
    onY: "only students who scored above 60",
    onX: "only students who studied at least five hours a week",
    who: "students",
  },
  {
    y: "hourly wages",
    x: "hours of job training",
    ys: "wages",
    xs: "training",
    onY: "only workers who earn more than $20 an hour",
    onX: "only workers who had at least ten hours of training",
    who: "workers",
  },
  {
    y: "first-year profits",
    x: "the founders' years of industry experience",
    ys: "profits",
    xs: "experience",
    onY: "only firms that turned a profit",
    onX: "only firms whose founders had at least five years of experience",
    who: "firms",
  },
];

const selectionXorY = {
  id: "selection-x-or-y",
  contrast: "selection",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(SELECTION);
    const onY = rng() < 0.5;
    const options = [
      "Biased: the sample was chosen on the outcome, so within it the error is related to the regressor",
      "Unbiased, if the line is right: choosing on the regressor leaves the error's mean at zero at each value of it",
      "Biased either way: any restriction of the sample biases least squares",
      "Unbiased either way: a restriction only reduces the sample size",
    ];
    const feedback = onY
      ? {
          1: `This sample was chosen on ${s.ys}, not on ${s.xs}. Among ${s.who} who cleared the bar, those with little ${s.xs} are there only because their error was large, so the error is related to ${s.xs} within the sample.`,
          2: `Not every restriction biases the slope. Choosing on the regressor does not; choosing on the outcome, as here, does.`,
          3: `This restriction is on ${s.ys}, and it changes which errors are in the sample at each value of ${s.xs}. That biases the slope, not just the sample size.`,
        }
      : {
          0: `This sample was chosen on ${s.xs}, not on ${s.ys}. Keeping some values of the regressor leaves the conditional mean of ${s.ys} at each kept value unchanged, so a correctly specified line is still estimated without bias.`,
          2: `Choosing on the regressor does not bias the slope of a correctly specified line: the error still has mean zero at each value of ${s.xs} that is kept. Choosing on the outcome would.`,
          3: `Here the slope is unbiased, but not because every restriction is harmless: cutting the sample on ${s.ys} would bias it. Choosing on the regressor is the safe kind, and even it costs precision, since less spread in ${s.xs} means a larger standard error.`,
        };
    return {
      prompt: `A researcher regresses ${s.y} on ${s.x}, keeping ${onY ? s.onY : s.onX}.\n\nWhat happens to the slope?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, onY ? 0 : 1, rng, feedback), {
        correct: onY
          ? "Right: selecting on the outcome biases the slope."
          : "Right: selecting on the regressor leaves the slope unbiased.",
      }),
      explanation: onY
        ? `When the sample is cut on ${s.ys}, ${s.who} with low ${s.xs} survive the cut only if their errors are large and positive, so within the sample the error falls as ${s.xs} rises and the slope is flattened. That is selection on the outcome.`
        : `When the sample is cut on ${s.xs}, the mean of ${s.ys} at each kept value of ${s.xs} is what it was in the population, so a correctly specified line is still estimated without bias. The narrower range of ${s.xs} only widens the standard error.`,
    };
  },
};

export default {
  id: "threat-names",
  title: "Which threat is this?",
  stage: 4,
  level: "Intermediate",
  summary:
    "Name what is wrong with a regression, from omitted variables and reverse causality to noise, multicollinearity, selection and heteroskedasticity, and say whether it biases the slope, costs precision or breaks the standard error.",
  skills: [
    "endogeneity",
    "multicollinearity",
    "reverse causality",
    "measurement error and attenuation",
    "selection on the outcome",
    "heteroskedasticity",
  ],
  items: [
    nameThreat,
    consequence,
    collinearOutput,
    remedy,
    errorXorY,
    attenuation,
    selectionXorY,
  ],
};
