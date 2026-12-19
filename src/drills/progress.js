// A quiet tally of drill attempts, kept in this browser under ek-drills-v1:
// { sets: { [setId]: { attempts, correct, streak } } }. The Path page reads
// the same record. Storage can be missing or full, so every access is
// guarded and drills keep working without it.
export const DRILLS_KEY = "ek-drills-v1";

const count = (value) => (Number.isInteger(value) && value >= 0 ? value : 0);

/** The stored tally, with anything malformed read as zero. */
export function readDrillProgress() {
  let kept = null;
  try {
    const raw = localStorage.getItem(DRILLS_KEY);
    kept = raw ? JSON.parse(raw) : null;
  } catch {
    kept = null;
  }
  const sets = {};
  const stored =
    kept &&
    typeof kept === "object" &&
    kept.sets &&
    typeof kept.sets === "object"
      ? kept.sets
      : {};
  for (const [id, entry] of Object.entries(stored))
    if (entry && typeof entry === "object")
      sets[id] = {
        attempts: count(entry.attempts),
        correct: count(entry.correct),
        streak: count(entry.streak),
      };
  return { sets };
}

/** One set's tally, zero when it has none. */
export const tallyFor = (progress, setId) =>
  progress.sets[setId] ?? { attempts: 0, correct: 0, streak: 0 };

/** Record one answer and return the set's tally as it now stands. */
export function recordAttempt(setId, correct) {
  const progress = readDrillProgress();
  const before = tallyFor(progress, setId);
  const after = {
    attempts: before.attempts + 1,
    correct: before.correct + (correct ? 1 : 0),
    streak: correct ? before.streak + 1 : 0,
  };
  progress.sets[setId] = after;
  try {
    localStorage.setItem(DRILLS_KEY, JSON.stringify(progress));
  } catch {
    // The tally then lasts only as long as the page.
  }
  return after;
}

/** The tally in words, for the set list and the practice panel. */
export function tallyText({ attempts, correct, streak }) {
  if (!attempts) return "Not tried yet";
  const parts = [
    `${attempts} ${attempts === 1 ? "try" : "tries"}`,
    `${correct} right`,
  ];
  if (streak > 1) parts.push(`${streak} in a row`);
  return parts.join(", ");
}
