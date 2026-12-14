import { projectZip } from "./console-project.js";
import { buildConsoleDraft } from "./do-builder-model.js";
export { stageConsoleHandoff } from "./console-handoff.js";

export function builderConsoleProjectBytes(plan, filename, data) {
  const draft = buildConsoleDraft(plan, filename);
  return projectZip(
    [{ name: draft.name, text: draft.code }],
    [{ name: filename, data }],
  );
}
