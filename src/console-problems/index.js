// Every Console problem, grouped into the sets the Problems page shows.
// Each set lives in its own file under sets/.
import { STARTER_PROBLEMS } from "./sets/starter.js";
import { DATA_PROBLEMS } from "./sets/data.js";
import { REGRESSION_PROBLEMS } from "./sets/regression.js";
import { PANEL_PROBLEMS } from "./sets/panel.js";
import { CAUSAL_PROBLEMS } from "./sets/causal.js";
import { BINARY_COUNT_PROBLEMS } from "./sets/binary-count.js";
import { TIME_SERIES_PROBLEMS } from "./sets/time-series.js";
import { FOUNDATIONS_PROBLEMS } from "./sets/foundations.js";
import { INTERPRETATION_PROBLEMS } from "./sets/interpretation.js";
import { KNOWN_TRUTH_PROBLEMS } from "./sets/known-truth.js";
import { DEBUGGING_PROBLEMS } from "./sets/debugging.js";
import { DESIGNS_PLUS_PROBLEMS } from "./sets/designs-plus.js";
import { THEORY_SIM_PROBLEMS } from "./sets/theory-sim.js";
import { CAPSTONES_PROBLEMS } from "./sets/capstones.js";
import { POLICY_PROBLEMS } from "./sets/policy.js";

export const PROBLEM_SETS = [
  {
    id: "starter",
    title: "Getting started",
    description:
      "Load a dataset, describe it and fit a first model, checking each step against your session.",
    problems: STARTER_PROBLEMS,
  },
  {
    id: "data",
    title: "Preparing data",
    description:
      "Find problems in a file, repair them with a record of each change, and build the sample an analysis needs.",
    problems: DATA_PROBLEMS,
  },
  {
    id: "regression",
    title: "Regression and inference",
    description:
      "Specify, test and interpret linear models: functional form, factor variables, interactions, robust and clustered standard errors.",
    problems: REGRESSION_PROBLEMS,
  },
  {
    id: "panel",
    title: "Panel data",
    description:
      "Declare a panel, separate within from between variation, and compare pooled, fixed- and random-effects estimates.",
    problems: PANEL_PROBLEMS,
  },
  {
    id: "causal",
    title: "Research designs",
    description:
      "Randomized trials with clustered assignment, difference-in-differences and instrumental variables, each with the assumption it rests on.",
    problems: CAUSAL_PROBLEMS,
  },
  {
    id: "binary-count",
    title: "Binary and count outcomes",
    description:
      "Linear probability, logit and probit models, marginal effects, and Poisson models for counts and trade flows.",
    problems: BINARY_COUNT_PROBLEMS,
  },
  {
    id: "time-series",
    title: "Time series",
    description:
      "Declare time, build lags and differences, check for unit roots and serial correlation, and fit dynamic models.",
    problems: TIME_SERIES_PROBLEMS,
  },
  {
    id: "foundations",
    title: "Variation and uncertainty",
    description:
      "Sampling distributions, standard errors, confidence intervals and tests worked in the Console, with simulations you can rerun.",
    problems: FOUNDATIONS_PROBLEMS,
  },
  {
    id: "interpretation",
    title: "Reading what a model says",
    description:
      "Logs and levels, reference categories, interactions, percent and percentage points, odds and marginal effects, each read from your own output.",
    problems: INTERPRETATION_PROBLEMS,
  },
  {
    id: "known-truth",
    title: "Known truth",
    description:
      "Simulate data whose true effect you set, then watch omitted variables, reverse causality and measurement error pull an estimate away from it.",
    problems: KNOWN_TRUTH_PROBLEMS,
  },
  {
    id: "debugging",
    title: "Repairing an analysis",
    description:
      "Do-files with a planted fault: a missing-value code, a duplicated merge key, a string read as a number. Find it, fix it, and show what it changed.",
    problems: DEBUGGING_PROBLEMS,
  },
  {
    id: "designs-plus",
    title: "More research designs",
    description:
      "Matching and weighting, event studies, regression discontinuity and panel designs, each written as a regression before it is read.",
    problems: DESIGNS_PLUS_PROBLEMS,
  },
  {
    id: "policy",
    title: "Policy evaluation",
    description:
      "Survey weights and design effects, power for clustered trials, attrition, controls that block the effect, staggered adoption, one treated unit, many outcomes, and a cost per outcome.",
    problems: POLICY_PROBLEMS,
  },
  {
    id: "theory-sim",
    title: "Theory by simulation",
    description:
      "Consistency, the central limit theorem, the delta method, coverage and the bootstrap, checked by simulation in the Console.",
    problems: THEORY_SIM_PROBLEMS,
  },
  {
    id: "capstones",
    title: "Investigations",
    description:
      "Longer investigations that end in a written claim the evidence licenses.",
    problems: CAPSTONES_PROBLEMS,
  },
];

export const PROBLEMS = PROBLEM_SETS.flatMap((set) => set.problems);
export const problemById = (id) => PROBLEMS.find((p) => p.id === id) ?? null;
