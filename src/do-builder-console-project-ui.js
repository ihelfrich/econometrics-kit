import { projectZip } from "./console-project.js";
export { stageConsoleHandoff } from "./console-handoff.js";

export function builderConsoleProjectBytes(draft, filename, data) {
  return projectZip(
    [{ name: draft.name, text: draft.code }],
    [{ name: filename, data }],
  );
}
