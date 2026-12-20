// Every drill set, in Path order within each stage. Each set lives in its
// own file under sets/, so builders can replace one without touching the
// others.
import sdSe from "./sets/sd-se.js";
import pairedIndependent from "./sets/paired-independent.js";
import oddsProbability from "./sets/odds-probability.js";
import logsLevels from "./sets/logs-levels.js";
import referenceCategory from "./sets/reference-category.js";
import interceptRange from "./sets/intercept-range.js";
import readOutput from "./sets/read-output.js";
import ovbSign from "./sets/ovb-sign.js";
import threatNames from "./sets/threat-names.js";
import designChoice from "./sets/design-choice.js";
import inferenceUnit from "./sets/inference-unit.js";
import licensedClaim from "./sets/licensed-claim.js";
import timeSeries from "./sets/time-series.js";
import theory from "./sets/theory.js";
import clusterPower from "./sets/cluster-power.js";
import manyTests from "./sets/many-tests.js";
import surveyWeights from "./sets/survey-weights.js";
import controlRoles from "./sets/control-roles.js";

export const DRILL_SETS = [
  licensedClaim,
  sdSe,
  pairedIndependent,
  clusterPower,
  manyTests,
  readOutput,
  interceptRange,
  logsLevels,
  referenceCategory,
  oddsProbability,
  ovbSign,
  threatNames,
  controlRoles,
  surveyWeights,
  inferenceUnit,
  designChoice,
  timeSeries,
  theory,
];

export const drillSetById = (id) =>
  DRILL_SETS.find((set) => set.id === id) ?? null;
