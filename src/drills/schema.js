// The shape of a drill set and of the items its generators make, and checks
// that a set and an item have it. A drill is a short item, scored at once,
// whose numbers and story come from a seeded random stream, so a learner can
// repeat it without memorising it. Items that look alike but need different
// tools share a contrast label.
//
// A set, the default export of src/drills/sets/<id>.js:
// {
//   id, title, stage (0 to 7, the Path stage), level ("Introductory" |
//   "Intermediate" | "Advanced"), summary (one or two sentences),
//   skills: [short strings],
//   items: [{ id, contrast? (a label shared by look-alike items), generate(rng) }],
// }
//
// An item, as generate(rng) returns it; rng() gives uniforms in [0, 1):
// {
//   prompt: plain text; line breaks are kept,
//   display?: { kind: "output", text } (software output, shown in monospace)
//           | { kind: "table", columns: [text], rows: [[text or number]] },
//   kind: "choice" | "number",
//   choice:  choices: [distinct text], correct: index,
//   number:  answer, decimals (default 2), tolerance? (default half a unit
//            of the last decimal), unit? (text shown after the input),
//   feedback: {
//     correct: what to say to a right answer,
//     choices?: { [wrong index]: what that choice gets wrong },   (choice)
//     mistakes?: [{ value, message }], a listed slip and its message (number)
//     default: what to say to any other wrong answer,
//   },
//   explanation: why the answer is right, in one to four sentences,
//   tool?: for "which tool and why" items, the tool the setting calls for,
//          named in a short phrase,
// }
export const LEVELS = ["Introductory", "Intermediate", "Advanced"];
export const STAGES = [
  "Questions and records",
  "Variation and uncertainty",
  "Regression as a comparison",
  "Specification and interpretation",
  "What holding constant cannot do",
  "Research designs",
  "Time and dependence",
  "Theory by simulation",
];

const text = (value) => typeof value === "string" && value.trim().length > 0;
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Every way a set departs from the shape above. Empty when it fits. */
export function drillSetErrors(set) {
  const errors = [];
  const need = (cond, message) =>
    cond || errors.push(`${set?.id ?? "(set)"}: ${message}`);
  need(
    idPattern.test(set?.id ?? ""),
    "id must be lowercase words joined by hyphens",
  );
  need(text(set?.title), "title is required");
  need(text(set?.summary), "summary is required");
  need(
    Number.isInteger(set?.stage) && set.stage >= 0 && set.stage < STAGES.length,
    "stage must be an integer from 0 to 7",
  );
  need(
    LEVELS.includes(set?.level),
    `level must be one of ${LEVELS.join(", ")}`,
  );
  need(
    Array.isArray(set?.skills) &&
      set.skills.length > 0 &&
      set.skills.every(text),
    "skills must list what the set practises",
  );
  need(
    Array.isArray(set?.items) && set.items.length > 0,
    "a set has at least one item",
  );
  const ids = new Set();
  for (const item of set?.items ?? []) {
    need(
      idPattern.test(item?.id ?? "") && !ids.has(item.id),
      `item ids must be unique lowercase words joined by hyphens (${item?.id})`,
    );
    ids.add(item?.id);
    need(
      typeof item?.generate === "function",
      `item ${item?.id} needs generate(rng)`,
    );
    if (item?.contrast !== undefined)
      need(
        idPattern.test(item.contrast),
        `item ${item.id}: contrast must be lowercase words joined by hyphens`,
      );
  }
  return errors;
}

/** The tolerance a number item is marked with. */
export const toleranceOf = (item) =>
  item.tolerance ?? 0.5 * 10 ** -(item.decimals ?? 2);

/** Every way a generated item departs from the shape above. Empty when it fits. */
export function drillItemErrors(item) {
  const errors = [];
  const need = (cond, message) => cond || errors.push(message);
  need(text(item?.prompt), "prompt is required");
  need(text(item?.explanation), "explanation is required");
  need(item?.tool === undefined || text(item.tool), "tool must be text");
  const display = item?.display;
  if (display !== undefined) {
    if (display?.kind === "output")
      need(text(display.text), "output needs text");
    else if (display?.kind === "table") {
      need(
        Array.isArray(display.columns) && display.columns.length > 0,
        "a table needs columns",
      );
      need(
        Array.isArray(display.rows) &&
          display.rows.length > 0 &&
          display.rows.every(
            (row) =>
              Array.isArray(row) && row.length === display.columns?.length,
          ),
        "every table row needs one cell per column",
      );
    } else need(false, "display kind must be output or table");
  }
  const feedback = item?.feedback ?? {};
  need(text(feedback.correct), "feedback.correct is required");
  need(text(feedback.default), "feedback.default is required");
  if (item?.kind === "choice") {
    const choices = item.choices;
    need(
      Array.isArray(choices) && choices.length >= 2 && choices.every(text),
      "a choice item needs at least two choices",
    );
    need(
      new Set(choices ?? []).size === (choices ?? []).length,
      "choices must be distinct",
    );
    need(
      Number.isInteger(item.correct) &&
        item.correct >= 0 &&
        item.correct < (choices?.length ?? 0),
      "correct must index a choice",
    );
    (choices ?? []).forEach(
      (_, i) =>
        i === item.correct ||
        need(
          text(feedback.choices?.[i]),
          `wrong choice ${i} needs feedback that says what it gets wrong`,
        ),
    );
  } else if (item?.kind === "number") {
    const decimals = item.decimals ?? 2;
    need(Number.isFinite(item.answer), "answer must be a finite number");
    need(
      Number.isInteger(decimals) && decimals >= 0 && decimals <= 8,
      "decimals must be an integer from 0 to 8",
    );
    const tolerance = toleranceOf(item);
    need(
      Number.isFinite(tolerance) && tolerance >= 0.5 * 10 ** -decimals - 1e-15,
      "tolerance must be at least half a unit of the last decimal",
    );
    need(
      item.unit === undefined || typeof item.unit === "string",
      "unit must be text",
    );
    const gap = Math.max(10 ** -decimals, 2 * tolerance) * 0.9999;
    const seen = [];
    for (const m of feedback.mistakes ?? []) {
      need(
        Number.isFinite(m?.value) && text(m?.message),
        "each mistake needs a finite value and a message",
      );
      need(
        Math.abs(m.value - item.answer) > gap,
        `mistake ${m.value} is too close to the answer ${item.answer}`,
      );
      need(
        seen.every((v) => Math.abs(v - m.value) > gap),
        `mistake ${m.value} is too close to another mistake`,
      );
      seen.push(m.value);
    }
  } else need(false, "kind must be choice or number");
  return errors;
}
