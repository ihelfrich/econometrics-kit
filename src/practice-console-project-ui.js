import { projectZip } from "./console-project.js";
import { toCSV } from "./datasets.js";
import { nativeImportCommand } from "./import-library.js";
export { stageConsoleHandoff } from "./console-handoff.js";

// The current Practice data are the handoff's source of truth. Its older
// interpreter's fitted model is deliberately not installed as a Console fit.
export function practiceConsoleProjectBytes({
  currentData,
  originalData,
  originalFile,
  historyScript,
  editorDraft,
  notes,
  imports = [],
}) {
  const files = [
    {
      name: "main.do",
      text: [
        "* Continue a Practice session in Econometrics Kit Console.",
        "* This CSV is the current working data, including successful changes.",
        "* The Practice fit and graph are not imported as Console results.",
        "* Re-run and inspect an estimator here before comparing results.",
        "* The separate practice-replay.do starts from the original data.",
        nativeImportCommand("current-data.csv", currentData),
        "describe",
        "",
      ].join("\n"),
    },
    {
      name: "practice-replay.do",
      text: [
        "* Practice execution history, starting from the original data.",
        "* Review before running. The two runtimes support different command subsets,",
        "* so a Console replay may stop or give different estimates.",
        historyScript,
      ].join("\n"),
    },
    ...(editorDraft.trim()
      ? [
          {
            name: "editor-draft.do",
            text: [
              "* Unrun Practice editor text. Review before running in Console.",
              editorDraft,
            ].join("\n"),
          },
        ]
      : []),
  ];
  const data = new Map([["current-data.csv", currentData]]);
  data.set(originalFile, originalData);
  for (const item of imports) data.set(item.file, item.data);
  const added = [...data].map(([name, dataset]) => ({
    name,
    data: toCSV(dataset),
  }));
  added.push({ name: "practice-notes.txt", data: notes });
  for (const { id, record } of imports) {
    if (!record) continue;
    added.push({ name: `${id}-source.txt`, data: record.source });
    const { source, ...metadata } = record;
    added.push({
      name: `${id}-import.json`,
      data: JSON.stringify(metadata, null, 2) + "\n",
    });
  }
  return projectZip(files, added);
}
