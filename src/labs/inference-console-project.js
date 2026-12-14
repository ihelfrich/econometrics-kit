import { projectZip } from "../console-project.js";
import { inferenceCSV, inferenceDoFile } from "./inference-model.js";

/** The displayed sample and all three covariance choices, ready to run. */
export function inferenceConsoleProjectBytes(sample) {
  return projectZip(
    [{ name: "analysis.do", text: inferenceDoFile(sample) }],
    [
      { name: "inference-sample.csv", data: inferenceCSV(sample) },
      {
        name: "settings.json",
        data: JSON.stringify(
          {
            version: 1,
            source: "Econometrics Kit synthetic inference lab",
            parameters: sample.parameters,
            sampleNumber: sample.replication + 1,
            observations: sample.n,
          },
          null,
          2,
        ),
      },
    ],
  );
}
