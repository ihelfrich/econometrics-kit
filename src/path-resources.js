// Turn a Path reference { kind, id } into a title and a link, and read the
// learner's progress for a stage from this browser. Links are relative to
// the Kit's root; the page adds its own prefix.
import { FIGURES } from "./figures/index.js";
import { PROBLEMS, PROBLEM_SETS } from "./console-problems/index.js";
import { EXAMPLES } from "./console-examples.js";
import { drillSetById } from "./drills/index.js";
import { readProgress, standing } from "./problems-progress.js";
import LESSONS from "../assets/data/practice-lessons.json" with { type: "json" };
import GLOSSARY from "../assets/data/glossary.json" with { type: "json" };
import {
  DRILL_SETS,
  LABS,
  PAGES,
  PLANNED,
  PLANNED_PROBLEM_SETS,
  WORKSHEETS,
} from "./path-data.js";

export const DRILLS_KEY = "ek-drills-v1";

const key = (ref) => `${ref.kind}:${ref.id}`;

/**
 * { title, href, note, planned, missing } for one reference. planned is true
 * when the resource is still being built; missing is true when a reference
 * neither resolves nor is planned (the tests forbid that).
 */
export function resolveResource(ref) {
  const planned = PLANNED.has(key(ref));
  const id = encodeURIComponent(ref.id);
  switch (ref.kind) {
    case "figure": {
      const figure = FIGURES.find((f) => f.id === ref.id);
      return {
        title: figure?.title ?? ref.id,
        href: `Learn/Figures/?figure=${id}`,
        note: figure?.stub ? "being built" : "",
        planned,
        missing: !figure,
      };
    }
    case "drill-set": {
      const set = drillSetById(ref.id);
      return {
        title: set?.title ?? DRILL_SETS[ref.id] ?? ref.id,
        href: `Learn/Drills/?set=${id}`,
        note: "",
        planned,
        missing: !set && !planned,
      };
    }
    case "problem-set": {
      const set = PROBLEM_SETS.find((s) => s.id === ref.id);
      const count = set?.problems.length ?? 0;
      return {
        title: set?.title ?? PLANNED_PROBLEM_SETS[ref.id] ?? ref.id,
        href: `Learn/Problems/#set-${id}`,
        note: set
          ? `${count} ${count === 1 ? "problem" : "problems"}`
          : "being written",
        planned,
        missing: !set && !planned,
      };
    }
    case "problem": {
      const problem = PROBLEMS.find((p) => p.id === ref.id);
      return {
        title: problem?.title ?? ref.id,
        href: `Console/?problem=${id}`,
        note: problem ? `${problem.minutes} minutes` : "",
        planned,
        missing: !problem,
      };
    }
    case "lesson": {
      const lesson = LESSONS.find((l) => l.id === ref.id);
      return {
        title: lesson?.title ?? ref.id,
        href: `Learn/#${id}`,
        note: lesson ? "practice lesson" : "",
        planned,
        missing: !lesson,
      };
    }
    case "lab": {
      const lab = LABS[ref.id];
      return {
        title: lab ? `Analysis lab: ${lab.title}` : ref.id,
        href: lab?.path ?? "Labs/",
        note: "",
        planned,
        missing: !lab,
      };
    }
    case "worksheet":
      return {
        title: WORKSHEETS[ref.id] ? `Worksheet: ${WORKSHEETS[ref.id]}` : ref.id,
        href: `Learn/Worksheets/#${id}`,
        note: "",
        planned,
        missing: !WORKSHEETS[ref.id],
      };
    case "example": {
      const example = EXAMPLES.find((e) => e.id === ref.id);
      return {
        title: example ? `Console example: ${example.title}` : ref.id,
        href: "Console/",
        note: example ? "choose it from the Console's examples menu" : "",
        planned,
        missing: !example,
      };
    }
    case "glossary": {
      const entry = GLOSSARY.find((g) => g.id === ref.id);
      return {
        title: entry ? `Concept: ${entry.term}` : ref.id,
        href: `Glossary/concept.html?id=${id}`,
        note: "",
        planned,
        missing: !entry,
      };
    }
    case "page":
      return {
        title: PAGES[ref.id] ?? ref.id,
        href: ref.id,
        note: "",
        planned,
        missing: !(ref.id in PAGES),
      };
    default:
      return { title: ref.id, href: "", note: "", planned, missing: true };
  }
}

/** The Console problems a stage refers to, directly or through a set. */
export function stageProblems(stage) {
  const ids = new Set();
  for (const ref of stage.resources) {
    if (ref.kind === "problem") ids.add(ref.id);
    if (ref.kind === "problem-set")
      for (const problem of PROBLEM_SETS.find((s) => s.id === ref.id)
        ?.problems ?? [])
        ids.add(problem.id);
  }
  return PROBLEMS.filter((p) => ids.has(p.id));
}

/** Drill progress, read defensively: absent or malformed storage is empty. */
export function readDrillProgress() {
  try {
    const kept = JSON.parse(localStorage.getItem(DRILLS_KEY) ?? "null");
    const sets = kept?.sets;
    return sets && typeof sets === "object" && !Array.isArray(sets) ? sets : {};
  } catch {
    return {};
  }
}

const count = (value) =>
  Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;

/** Where a learner stands in a stage. */
export function stageProgress(
  stage,
  problemStore = readProgress(),
  drillStore = readDrillProgress(),
) {
  const problems = stageProblems(stage);
  const complete = problems.filter(
    (p) => standing(p, problemStore).state === "complete",
  ).length;
  const started = problems.filter(
    (p) => standing(p, problemStore).state === "started",
  ).length;
  let attempts = 0;
  let correct = 0;
  for (const ref of stage.resources) {
    if (ref.kind !== "drill-set") continue;
    const record = drillStore[ref.id];
    if (!record || typeof record !== "object") continue;
    attempts += count(record.attempts);
    correct += Math.min(count(record.correct), count(record.attempts));
  }
  return { problems: problems.length, complete, started, attempts, correct };
}

/** One sentence describing a stage's progress. */
export function describeProgress(progress) {
  const parts = [];
  if (progress.problems)
    parts.push(
      `${progress.complete} of ${progress.problems} Console ${progress.problems === 1 ? "problem" : "problems"} complete${progress.started ? `, ${progress.started} started` : ""}`,
    );
  parts.push(
    progress.attempts
      ? `${progress.attempts} drill ${progress.attempts === 1 ? "item" : "items"} answered, ${progress.correct} correct`
      : "no drills answered yet",
  );
  return `${parts.join("; ")}.`.replace(/^./, (c) => c.toUpperCase());
}
