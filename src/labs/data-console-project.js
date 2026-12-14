import { projectZip } from "../console-project.js";
import { dataProject } from "./data-model.js";

/** Package the exact successful operation and its source tables for Console. */
export function dataConsoleProjectBytes(
  mode,
  sources,
  result,
  investigation = null,
) {
  const project = dataProject(mode, sources, result);
  const files = Object.entries(project)
    .filter(([name]) => name !== "analysis.do")
    .map(([name, data]) => ({ name, data }));
  if (investigation)
    files.push({
      name: "investigation.json",
      data: JSON.stringify(investigation, null, 2),
    });
  return projectZip(
    [{ name: "analysis.do", text: project["analysis.do"] }],
    files,
  );
}
