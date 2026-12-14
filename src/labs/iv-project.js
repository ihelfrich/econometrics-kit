import { projectZip } from "../console-project.js";
import { ivCSV, ivDoFile } from "./iv-model.js";

/** Package the displayed IV sample and the chosen Anderson–Rubin candidate. */
export function ivProjectBytes(sample, candidate, investigation = null) {
  const files = [
    { name: "iv-sample.csv", data: ivCSV(sample) },
    {
      name: "settings.json",
      data: JSON.stringify(
        {
          version: 1,
          source: "Econometrics Kit synthetic IV lab",
          parameters: sample.parameters,
          candidate,
          sampleRows: sample.n,
        },
        null,
        2,
      ),
    },
  ];
  if (investigation)
    files.push({
      name: "investigation.json",
      data: JSON.stringify(investigation, null, 2),
    });
  return projectZip(
    [{ name: "analysis.do", text: ivDoFile(sample, candidate) }],
    files,
  );
}
