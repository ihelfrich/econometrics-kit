// Every interactive figure, in the order of the Path's stages. Each module
// honours the contract described at the top of support.js.
import samplingSe from "./sampling-se.js";
import ciCoverage from "./ci-coverage.js";
import scrubT from "./scrub-t.js";
import leverageDrag from "./leverage-drag.js";
import fwlPanels from "./fwl-panels.js";
import ovbSliders from "./ovb-sliders.js";
import attenuation from "./attenuation.js";
import logitCurve from "./logit-curve.js";
import didRdPictures from "./did-rd-pictures.js";
import weakIv from "./weak-iv.js";

export const FIGURES = [
  samplingSe,
  ciCoverage,
  scrubT,
  leverageDrag,
  fwlPanels,
  ovbSliders,
  attenuation,
  logitCurve,
  didRdPictures,
  weakIv,
];

export const figureById = (id) => FIGURES.find((f) => f.id === id) ?? null;
