// What a student has done in each Console problem, kept in this browser.
// One record per problem: whether its starter has been opened, and for each
// part whether its checks have passed and whether its question has been
// answered correctly. Storage can be missing or full (private windows,
// blocked cookies), so every access is guarded and the page keeps working
// without it.
export const PROGRESS_KEY = "ek-problems-v1";

export function readProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    const kept = raw ? JSON.parse(raw) : null;
    return kept && typeof kept === "object" && !Array.isArray(kept) ? kept : {};
  } catch {
    return {};
  }
}

function writeProgress(store) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

const entryOf = (store, id) => {
  const entry = store[id];
  return entry && typeof entry === "object" ? entry : {};
};

/** Change one problem's record and keep it. Returns the record as it now stands. */
export function updateProblem(id, change) {
  const store = readProgress();
  const entry = entryOf(store, id);
  entry.parts =
    entry.parts && typeof entry.parts === "object" ? entry.parts : {};
  change(entry);
  store[id] = entry;
  writeProgress(store);
  return entry;
}

/** The record of one part, with both facts present. */
export function partRecord(entry, partId) {
  const part = entry?.parts?.[partId] ?? {};
  return { checked: part.checked === true, answered: part.answered === true };
}

/** A part is done when its checks pass and its question, if it has one, is answered. */
export function partDone(part, entry) {
  const record = partRecord(entry, part.id);
  return record.checked && (!part.question || record.answered);
}

/** Where a student stands in a problem, for the lists that show it. */
export function standing(problem, store = readProgress()) {
  const entry = entryOf(store, problem.id);
  const total = problem.parts.length;
  const done = problem.parts.filter((part) => partDone(part, entry)).length;
  const state =
    done === total ? "complete" : done > 0 || entry.started ? "started" : "new";
  const label =
    state === "complete"
      ? "Complete"
      : state === "started"
        ? `${done} of ${total} parts done`
        : "Not started";
  return { done, total, state, label };
}
