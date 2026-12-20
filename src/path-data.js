// The Path: eight stages from a first question to first-year graduate
// econometrics (docs/curriculum-path.md). Each stage has an orientation, its
// answers to the seven questions of the organising contract, and the Kit's
// material for that stage as references { kind, id }. tests/path.test.mjs
// checks that every reference resolves to a real resource, unless it is
// listed in PLANNED because another part of the Kit is building it.

/** The seven questions, in the order every unit answers them. */
export const CONTRACT = [
  ["question", "The question"],
  ["estimand", "The estimand"],
  ["variation", "The source of variation"],
  ["model", "The model"],
  ["evidence", "The evidence"],
  ["uncertainty", "The uncertainty"],
  ["claim", "The claim the evidence licenses"],
];

/** The kinds a stage can reference, and the group each is listed under. */
export const RESOURCE_GROUPS = [
  ["Figures", ["figure"]],
  ["Drills", ["drill-set"]],
  ["Console problems", ["problem-set", "problem"]],
  ["Lessons and labs", ["lesson", "lab", "worksheet", "example"]],
  ["Reference", ["glossary", "page"]],
];

export const RESOURCE_KINDS = RESOURCE_GROUPS.flatMap(([, kinds]) => kinds);

/** The analysis labs, by id. */
export const LABS = {
  regression: { title: "Regression and adjustment", path: "Labs/Regression/" },
  inference: {
    title: "Uncertainty and repeated samples",
    path: "Labs/Inference/",
  },
  data: { title: "Merge and reshape", path: "Labs/Data/" },
  iv: { title: "Instrumental variables", path: "Labs/IV/" },
  project: {
    title: "A firm-year panel, start to finish",
    path: "Labs/Project/",
  },
};

/** The worksheets, by the id of their section on the Worksheets page. */
export const WORKSHEETS = {
  bias: "Omitted variables",
  did: "Difference-in-differences",
  rd: "At the cutoff",
  probability: "Probability models",
  panel: "Individual fixed effects",
};

/** Other pages, by their path from the Kit's root. */
export const PAGES = {
  "Learn/Figures/": "All interactive figures",
  "Labs/": "The analysis labs",
  "MethodLab/": "Method comparison: models, designs and inference",
  "CodeLibrary/": "Worked analysis scripts, read by section",
  "ScriptLibrary/builder.html": "The analysis-script builder",
  "Glossary/": "Concepts",
  "Topics/": "Topics map",
  "Readings/": "Reading room",
  "RealData/": "Sourced data",
};

/** Drill sets, which the Drills page provides. */
export const DRILL_SETS = {
  "licensed-claim": "Which claim do the data license?",
  "sd-se": "Standard deviation or standard error; z or t",
  "paired-independent": "Paired or independent comparisons",
  "intercept-range": "Intercepts and the range of the data",
  "read-output": "Reading regression output",
  "odds-probability": "Odds or probability",
  "logs-levels": "Logs, levels, percent and percentage points",
  "reference-category": "Reference categories",
  "ovb-sign": "The sign of an omitted-variable bias",
  "threat-names": "Endogeneity, multicollinearity or reverse causality",
  "inference-unit": "The unit of dependence",
  "cluster-power": "Clusters, design effects and detectable effects",
  "many-tests": "Many outcomes, many tests",
  "control-roles": "Good controls and bad controls",
  "survey-weights": "Sampling weights",
  "design-choice": "Which design fits this setting?",
  "time-series": "Time and dependence",
  theory: "Theory by simulation",
};

/** Titles for problem sets that are being written alongside the Path. */
export const PLANNED_PROBLEM_SETS = {
  foundations: "Foundations: sampling and tests in the Console",
  interpretation: "Interpretation",
  "known-truth": "Identification under a known truth",
  debugging: "Debugging an analysis",
  "designs-plus": "More research designs",
  "theory-sim": "Theory by simulation",
  capstones: "Capstone investigations",
};

/** Resources that other parts of the Kit are building now. Empty once
 * everything the Path names exists. */
export const PLANNED = new Set();

/** Where each kind of learner should begin. {stage} marks where the
 * page links the starting stage by its title. */
export const START_HERE = [
  {
    who: "You have just finished an introductory statistics course.",
    stage: 0,
    advice:
      "Begin with stage 0, {stage}. It goes quickly if data files are familiar, and stage 1 then revisits standard errors and tests in the form regression will need.",
  },
  {
    who: "You are taking a master's course in regression.",
    stage: 2,
    advice:
      "Begin with stage 2, {stage}, and drop back to stage 1 whenever a standard error or a t statistic gives you trouble. Stages 3 and 4 are where most course questions live.",
  },
  {
    who: "You are preparing for a PhD qualifier.",
    stage: 4,
    advice:
      "Begin with stage 4, {stage}, and work forward; stage 7 checks the theory by simulation. A few minutes of the drills in stages 1 to 3 will show you which gaps deserve an hour.",
  },
];

const r = (kind, id) => ({ kind, id });

export const STAGES = [
  {
    id: 0,
    slug: "questions-and-records",
    title: "Questions and records",
    core: [
      "prediction, description and intervention",
      "two explanations that leave the same records",
      "measurement and missing codes",
      "sample accounting",
    ],
    orientation: [
      "Every analysis starts before the first command, with a question and the records that might answer it. In this stage you learn to say whether a question asks for a prediction, a description or the effect of an intervention, because one regression serves those three purposes very differently.",
      "You will read a file as evidence about how it was made: what a row is, which codes mean missing, and how many rows survive each step. The habit that matters most is sample accounting. No coefficient later on the Path is worth reading until you know its N and the rule that produced it.",
    ],
    contract: {
      question:
        "Is this a prediction, a description or the effect of an intervention?",
      estimand:
        "The population quantity the question names, stated before any data are touched.",
      variation:
        "Which records exist, and why these rows were kept rather than others.",
      model: "None yet: a table, a count or a mean that matches the question.",
      evidence:
        "A file whose rows, codes and missing values you have checked yourself.",
      uncertainty:
        "Not sampling error yet, but whether the records measure what the question asks about.",
      claim:
        "A description of the records, with its N and the rule that produced it.",
    },
    resources: [
      r("figure", "ovb-sliders"),
      r("drill-set", "licensed-claim"),
      r("problem-set", "starter"),
      r("problem-set", "data"),
      r("problem-set", "debugging"),
      r("lesson", "first-commands"),
      r("lesson", "missing-values"),
      r("lesson", "transformations"),
      r("lesson", "observation-order"),
      r("lesson", "data-quality"),
      r("lesson", "group-statistics"),
      r("lesson", "collapse-samples"),
      r("lesson", "sample-accounting"),
      r("lesson", "do-files"),
      r("lesson", "macros-loops"),
      r("lesson", "temporary-samples"),
      r("lesson", "debugging"),
      r("lab", "data"),
      r("example", "first"),
      r("example", "cleaning"),
      r("example", "groups"),
      r("example", "tidy"),
      r("example", "reshape"),
      r("example", "roundtrip"),
      r("example", "macros"),
      r("page", "ScriptLibrary/builder.html"),
      r("page", "RealData/"),
    ],
  },
  {
    id: 1,
    slug: "variation-and-uncertainty",
    title: "Variation and uncertainty",
    core: [
      "sampling distributions",
      "standard deviation and standard error",
      "confidence intervals",
      "z and t",
      "paired and independent tests",
      "power",
      "design effects and detectable effects in clustered trials",
      "many outcomes: Bonferroni, Holm and summary indices",
    ],
    orientation: [
      "An estimate from one sample would have come out differently from another, and this stage is about how differently. You will separate the spread of the data, the standard deviation, from the spread of an estimate, the standard error. Mixing the two up derails more first courses than any formula.",
      "From there come confidence intervals, the choice between z and t, and the choice between a paired and an independent comparison, which changes both the standard error and the degrees of freedom. By the end you should be able to say what a 95 percent interval promises and what it does not, and how large a study must be to detect an effect of a given size, including a study that assigns whole schools or clinics and one that tests many outcomes at once.",
    ],
    contract: {
      question:
        "Is a mean, or a difference in means, different from a stated value?",
      estimand:
        "A population mean, or a difference between two population means.",
      variation: "Chance: which units happened to be sampled or assigned.",
      model: "The sampling distribution of the mean, normal or t.",
      evidence: "A sample mean and its standard error, s/√n.",
      uncertainty:
        "An interval or a test whose coverage rests on independent draws.",
      claim:
        "An interval for the population quantity, with its level and its N.",
    },
    resources: [
      r("figure", "sampling-se"),
      r("figure", "scrub-t"),
      r("figure", "ci-coverage"),
      r("drill-set", "sd-se"),
      r("drill-set", "paired-independent"),
      r("drill-set", "cluster-power"),
      r("drill-set", "many-tests"),
      r("problem-set", "foundations"),
      r("problem", "policy-cluster-power"),
      r("problem", "policy-many-outcomes"),
      r("lesson", "graphs"),
      r("lesson", "inference"),
      r("lab", "inference"),
      r("example", "simulation"),
      r("example", "power"),
      r("glossary", "standard-errors"),
      r("glossary", "p-value"),
    ],
  },
  {
    id: 2,
    slug: "regression-as-a-comparison",
    title: "Regression as a comparison",
    core: [
      "least squares",
      "reading output",
      "the useful range of a line",
      "leverage and influence",
      "holding constant as Frisch–Waugh–Lovell",
    ],
    orientation: [
      "A regression coefficient is a comparison: how much higher y is, on average, among units whose x is one higher, with the other regressors held where they are. This stage teaches you to read a regression table line by line and to say what each number compares.",
      "The fitted line is trustworthy only across the range of x in the data, so an intercept far outside that range is an extrapolation, not a finding. You will see why a few points far out on x can pull the line, and what holding constant means in arithmetic: by the Frisch–Waugh–Lovell theorem, a multiple-regression slope is the slope of one residual on another.",
    ],
    contract: {
      question:
        "How does the average of y differ across units with different x?",
      estimand:
        "The slope of the population's best linear predictor of y, given x and the controls.",
      variation:
        "Differences in x across units, after the controls have taken out what they explain.",
      model: "Least squares of y on x and the controls.",
      evidence:
        "Coefficients, their standard errors and the sample that produced them.",
      uncertainty:
        "Standard errors and intervals, read alongside leverage and influence.",
      claim:
        "A conditional comparison within the range of the data, not yet a causal effect.",
    },
    resources: [
      r("figure", "leverage-drag"),
      r("figure", "fwl-panels"),
      r("drill-set", "intercept-range"),
      r("drill-set", "read-output"),
      r("problem-set", "regression"),
      r("problem-set", "interpretation"),
      r("problem", "wage-equation-experience"),
      r("lesson", "regression"),
      r("lesson", "group-comparisons"),
      r("lab", "regression"),
      r("example", "residuals"),
      r("glossary", "coefficient"),
      r("page", "CodeLibrary/"),
    ],
  },
  {
    id: 3,
    slug: "specification-and-interpretation",
    title: "Specification and interpretation",
    core: [
      "logs and levels",
      "dummies and reference categories",
      "interactions",
      "percent and percentage points",
      "odds, probabilities and marginal effects",
    ],
    orientation: [
      "The same data support many regressions, and the units of the answer change with each one. This stage is about reading coefficients when y or x is in logs, when a variable enters as a set of dummies against a reference category, when two variables interact, and when the outcome is binary.",
      "You will learn to say percent when the model speaks in percent and percentage points when it speaks in levels, and to move between odds and probabilities after a logit. A marginal effect from a nonlinear model depends on where it is evaluated, so you will also learn to say where.",
    ],
    contract: {
      question: "What does this coefficient mean in the units of the question?",
      estimand:
        "A difference, an elasticity, an odds ratio or a marginal effect, named before estimation.",
      variation:
        "The same variation as before, read through a different functional form.",
      model:
        "Logs, dummies with a stated reference category, interactions, logit and probit.",
      evidence: "Coefficients turned into the units the question uses.",
      uncertainty:
        "Standard errors carried through the transformation, at a stated point of evaluation.",
      claim:
        "A statement in percent, percentage points, odds or probabilities, whichever the model licenses.",
    },
    resources: [
      r("figure", "logit-curve"),
      r("drill-set", "logs-levels"),
      r("drill-set", "reference-category"),
      r("drill-set", "odds-probability"),
      r("problem-set", "binary-count"),
      r("problem-set", "interpretation"),
      r("problem", "wage-gaps-interactions"),
      r("problem", "count-gravity-trade"),
      r("lesson", "functional-forms"),
      r("lesson", "interactions"),
      r("lesson", "independent-analysis"),
      r("worksheet", "probability"),
      r("example", "logit"),
      r("example", "lpm"),
      r("example", "margins"),
      r("example", "interaction"),
      r("example", "ordered"),
      r("example", "counts"),
      r("example", "overdispersion"),
      r("example", "gravity"),
      r("glossary", "marginal-effects"),
    ],
  },
  {
    id: 4,
    slug: "what-holding-constant-cannot-do",
    title: "What holding constant cannot do",
    core: [
      "omitted-variable bias and its sign",
      "endogeneity, multicollinearity and reverse causality",
      "measurement error and attenuation",
      "the unit of dependence: robust, clustered and bootstrap errors",
      "good and bad controls: confounders, mediators and colliders",
      "sampling weights and survey design",
    ],
    orientation: [
      "Controls remove only the confounding they measure, and this stage asks what goes wrong when a variable is left out, measured with error, or determined together with the outcome, and teaches you to argue the sign of an omitted-variable bias from what you know about the variable that is missing.",
      "Endogeneity, multicollinearity and reverse causality are different problems with different symptoms, and you will learn to tell them apart. The stage ends with the unit of dependence. Errors correlated within schools, firms or years make conventional standard errors too small, and the choice among robust, clustered and bootstrap errors follows from how the data were sampled or assigned. Survey data add weights and a design of their own, and the same reasoning decides which controls to add: a confounder belongs in the regression, while a mediator or a collider takes something out that the question needs.",
    ],
    contract: {
      question:
        "Would the comparison survive the variables we could not hold constant?",
      estimand: "The causal effect the regression was meant to recover.",
      variation:
        "Variation in x that may still move with omitted or mismeasured factors.",
      model:
        "The short and the long regression, and the formula that links them.",
      evidence:
        "The sign and rough size of each bias, argued from the data and from outside knowledge.",
      uncertainty:
        "Standard errors clustered or resampled at the level where errors are dependent.",
      claim:
        "A signed or bounded statement about the bias, with standard errors that match the design.",
    },
    resources: [
      r("figure", "ovb-sliders"),
      r("figure", "attenuation"),
      r("figure", "fwl-panels"),
      r("figure", "ci-coverage"),
      r("drill-set", "ovb-sign"),
      r("drill-set", "threat-names"),
      r("drill-set", "inference-unit"),
      r("drill-set", "control-roles"),
      r("drill-set", "survey-weights"),
      r("problem-set", "known-truth"),
      r("problem", "policy-survey-weights"),
      r("problem", "policy-bad-controls"),
      r("problem", "omitted-variable-identity"),
      r("problem", "standard-errors-and-restrictions"),
      r("problem", "tutoring-cluster-trial"),
      r("lesson", "inference"),
      r("lab", "regression"),
      r("lab", "inference"),
      r("worksheet", "bias"),
      r("example", "ovb"),
      r("example", "serrors"),
      r("example", "clusterdesign"),
      r("glossary", "omitted-variable-bias"),
      r("glossary", "bias"),
      r("glossary", "endogeneity"),
      r("glossary", "heteroskedasticity"),
    ],
  },
  {
    id: 5,
    slug: "research-designs",
    title: "Research designs",
    core: [
      "randomized experiments",
      "matching and weighting",
      "difference-in-differences and event studies",
      "regression discontinuity",
      "instruments and weak instruments",
      "panel fixed and random effects",
      "attrition and bounds",
      "staggered adoption",
      "inference with few treated units",
      "costs per outcome",
    ],
    orientation: [
      "When holding constant is not enough, the credibility of an estimate comes from how x was assigned. This stage works through the designs applied economists rely on: randomized experiments, matching and weighting, difference-in-differences and event studies, regression discontinuity, instrumental variables, and panel fixed and random effects.",
      "For each design you will write it as a regression before interpreting it, state the assumption it rests on, and look for the evidence that could embarrass that assumption, such as trends before treatment or a weak first stage. The question each time is which comparison the design makes, and for whom. Policy evaluations then add their own complications: people who drop out of a trial, programs adopted at different times, a reform in a single state, and a ministry that wants the cost of each job created.",
    ],
    contract: {
      question: "What is the effect of this intervention, for this population?",
      estimand:
        "An average effect for everyone, for the treated or for compliers, as the design determines.",
      variation:
        "Assignment by randomization, by a policy's timing, by a cutoff or by an instrument.",
      model:
        "The design's own regression: treatment and period terms, a running variable, or two stages.",
      evidence:
        "The estimate together with the checks its assumption allows: balance, pre-trends, the first stage.",
      uncertainty: "Standard errors clustered at the level of assignment.",
      claim:
        "An effect for the population and margin the design identifies, and no wider.",
    },
    resources: [
      r("figure", "did-rd-pictures"),
      r("figure", "weak-iv"),
      r("drill-set", "design-choice"),
      r("problem-set", "causal"),
      r("problem-set", "policy"),
      r("problem-set", "panel"),
      r("problem-set", "designs-plus"),
      r("problem-set", "capstones"),
      r("lab", "iv"),
      r("lab", "project"),
      r("worksheet", "did"),
      r("worksheet", "rd"),
      r("worksheet", "panel"),
      r("example", "experiment"),
      r("example", "trial"),
      r("example", "attrition"),
      r("example", "parallel"),
      r("example", "did"),
      r("example", "iv"),
      r("example", "ivlabor"),
      r("example", "wald"),
      r("example", "panel"),
      r("example", "panelvar"),
      r("example", "firstdiff"),
      r("example", "gravityfe"),
      r("glossary", "instrumental-variable"),
      r("glossary", "fixed-effects"),
      r("page", "MethodLab/"),
    ],
  },
  {
    id: 6,
    slug: "time-and-dependence",
    title: "Time and dependence",
    core: [
      "stationarity",
      "autocorrelation",
      "unit roots and spurious regression",
      "forecasting under a chronological split",
    ],
    orientation: [
      "Observations ordered in time are not independent draws, and the tools of the earlier stages need care. This stage covers stationarity and autocorrelation, unit roots, and the spurious regressions that two unrelated trending series can produce, complete with an impressive t statistic.",
      "You will declare time in the data, build lags and differences, choose standard errors that allow for serial correlation, and judge a forecast honestly: fit it on the past and test it on a later stretch of data the model has not seen.",
    ],
    contract: {
      question: "How does a series depend on its own past and on other series?",
      estimand:
        "A dynamic effect, a persistence parameter or a forecast at a stated horizon.",
      variation:
        "Movements over time, once trends and unit roots have been dealt with.",
      model:
        "Autoregressions, distributed lags and regressions in differences.",
      evidence:
        "Estimates on a declared, stationary series, and forecast errors on held-out periods.",
      uncertainty:
        "Newey–West or other serial-correlation-robust standard errors.",
      claim:
        "A statement about dynamics or forecast accuracy for the period and horizon studied.",
    },
    resources: [
      r("figure", "ci-coverage"),
      r("drill-set", "time-series"),
      r("problem-set", "time-series"),
      r("example", "series"),
      r("example", "autocorr"),
      r("example", "var"),
      r("glossary", "standard-errors"),
    ],
  },
  {
    id: 7,
    slug: "theory-by-simulation",
    title: "Theory by simulation",
    core: [
      "consistency and the central limit theorem",
      "the delta method",
      "maximum likelihood",
      "the bootstrap and its resampling unit",
      "coverage",
    ],
    orientation: [
      "The results that justify the earlier stages can be checked by experiment. Here you simulate data whose truth you set, and watch consistency, the central limit theorem and the delta method do their work, or fail to. You will maximize a likelihood yourself and compare the answer with the packaged one, and run the bootstrap with a resampling unit chosen to match the dependence in the data.",
      "Coverage ties the stage together: a procedure that claims 95 percent should cover the truth about 95 times in 100, and a simulation tells you whether it does. The stage covers the material of a first-year PhD sequence and of many qualifier questions.",
    ],
    contract: {
      question:
        "Does an estimator, or its standard error, do what its theory promises?",
      estimand: "A parameter set by the simulation, so the truth is known.",
      variation: "Repeated draws from a data-generating process you wrote.",
      model: "The estimator under study, applied to every simulated sample.",
      evidence:
        "The distribution of estimates across thousands of replications.",
      uncertainty:
        "Monte Carlo error, reported with every simulated rate or bias.",
      claim:
        "A statement about bias, coverage or size under the stated design, with its Monte Carlo error.",
    },
    resources: [
      r("figure", "ci-coverage"),
      r("figure", "sampling-se"),
      r("figure", "weak-iv"),
      r("drill-set", "theory"),
      r("problem-set", "theory-sim"),
      r("problem-set", "capstones"),
      r("lab", "inference"),
      r("example", "simulation"),
      r("example", "bootstrap"),
      r("example", "clusterboot"),
      r("example", "power"),
      r("example", "ovb"),
      r("glossary", "bias"),
      r("page", "Readings/"),
    ],
  },
];

export const stageById = (id) => STAGES.find((s) => s.id === id) ?? null;
