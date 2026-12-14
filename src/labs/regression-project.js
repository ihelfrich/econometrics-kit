import { projectZip } from "../console-project.js";
import { regressionCSV, regressionDoFile } from "./regression-model.js";

/** The same data and script offered to the Console or saved for later. */
export function regressionProjectBytes(analysis) {
  return projectZip(
    [{ name: "regression-lab.do", text: regressionDoFile(analysis) }],
    [
      { name: "regression-lab.csv", data: regressionCSV(analysis) },
      {
        name: "experiment.json",
        data: JSON.stringify(
          {
            version: 1,
            generator:
              "Econometrics Kit regression lab / mulberry32 + Box–Muller",
            parameters: analysis.parameters,
            perturbation: analysis.perturbation,
          },
          null,
          2,
        ),
      },
    ],
  );
}
