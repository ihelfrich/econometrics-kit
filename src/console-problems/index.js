// Every Console problem, grouped into the sets the Problems page shows.
// Each set lives in its own file under sets/.
import { STARTER_PROBLEMS } from "./sets/starter.js";
import { DATA_PROBLEMS } from "./sets/data.js";
import { REGRESSION_PROBLEMS } from "./sets/regression.js";
import { PANEL_PROBLEMS } from "./sets/panel.js";
import { CAUSAL_PROBLEMS } from "./sets/causal.js";
import { BINARY_COUNT_PROBLEMS } from "./sets/binary-count.js";
import { TIME_SERIES_PROBLEMS } from "./sets/time-series.js";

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
];

export const PROBLEMS = PROBLEM_SETS.flatMap((set) => set.problems);
export const problemById = (id) => PROBLEMS.find((p) => p.id === id) ?? null;
