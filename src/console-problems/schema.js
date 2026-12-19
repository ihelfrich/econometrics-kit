// The shape of a Console problem, and a check that a problem has it. A
// problem is a short applied investigation on one of the Console's
// datasets. Each part asks for some work in the Console, says how that work
// will be checked against the student's session, and may ask a question
// whose answer the student reads from their own output.
//
// {
//   id, set, title, level ("Introductory" | "Intermediate" | "Advanced"),
//   minutes, dataset (a sysuse name), skills: [short strings],
//   brief: paragraphs as an array of strings,
//   starter: the do-file the editor opens with; blanks are ____,
//   parts: [{
//     id, title, prompt (what to do),
//     checks: [{ id, label, kind, ...kind fields, tol?, message }],
//       kind "value": expr, a display expression such as e(N) or _b[x]
//       kind "text": expr, a macro such as e(cmd) or e(vcetype); equals or
//         contains to fix the text instead of using the reference
//       kind "variable": name, exists (default true)
//       kind "count": if, a condition; the number of rows meeting it
//       kind "observations": the number of rows in memory
//       value and count checks may give equals to fix the number
//     question?: { kind "number", prompt, expr, decimals, tolerance?,
//                  mistakes?: [{ expr | value, message }], guidance?, feedback }
//              | { kind "choice", prompt, answers, correct, answerFeedback,
//                  feedback },
//     predict?: a guess the student commits to before checking the part;
//       it never blocks passing, and once the checks pass the panel sets it
//       beside what the worked solution's session gives, with reveal:
//              { kind "choice", prompt, answers, correct, reveal,
//                expr? (a display expression whose value in the reference
//                session is the index of the answer the data bear out; the
//                tests hold it equal to correct) }
//            | { kind "number", prompt, expr, decimals, reveal,
//                tolerance? (how close counts as a match; default a tenth
//                of the actual value), unit? }
//     hints: two or three, from a nudge to nearly the command,
//     solution: the commands for this part only,
//     explanation: what the worked answer shows and why,
//   }],
//   takeaway: one or two sentences to keep,
// }
export const LEVELS = ["Introductory", "Intermediate", "Advanced"];
const CHECK_KINDS = new Set([
  "value",
  "text",
  "variable",
  "count",
  "observations",
]);

/** Every way a problem departs from the shape above. Empty when it fits. */
export function problemErrors(problem) {
  const errors = [];
  const need = (cond, message) =>
    cond || errors.push(`${problem.id}: ${message}`);
  need(
    /^[a-z0-9-]+$/.test(problem.id ?? ""),
    "id must be lowercase words joined by hyphens",
  );
  for (const key of ["set", "title", "dataset", "starter", "takeaway"])
    need(
      typeof problem[key] === "string" && problem[key].trim(),
      `${key} is required`,
    );
  need(
    LEVELS.includes(problem.level),
    "level must be one of " + LEVELS.join(", "),
  );
  need(
    Number.isInteger(problem.minutes) && problem.minutes > 0,
    "minutes must be a positive integer",
  );
  need(
    Array.isArray(problem.skills) && problem.skills.length > 0,
    "skills must list what the problem practises",
  );
  need(
    Array.isArray(problem.brief) && problem.brief.length > 0,
    "brief must be an array of paragraphs",
  );
  need(
    Array.isArray(problem.parts) && problem.parts.length >= 2,
    "a problem has at least two parts",
  );
  const partIds = new Set();
  for (const part of problem.parts ?? []) {
    const where = `part ${part.id}`;
    need(part.id && !partIds.has(part.id), `${where}: part ids must be unique`);
    partIds.add(part.id);
    for (const key of ["title", "prompt", "solution", "explanation"])
      need(
        typeof part[key] === "string" && part[key].trim(),
        `${where}: ${key} is required`,
      );
    need(
      Array.isArray(part.hints) && part.hints.length >= 2,
      `${where}: at least two hints`,
    );
    need(
      Array.isArray(part.checks) && part.checks.length > 0,
      `${where}: at least one check`,
    );
    const checkIds = new Set();
    for (const check of part.checks ?? []) {
      need(
        CHECK_KINDS.has(check.kind),
        `${where}: unknown check kind ${check.kind}`,
      );
      need(
        check.id && !checkIds.has(check.id),
        `${where}: check ids must be unique`,
      );
      checkIds.add(check.id);
      need(
        typeof check.label === "string" && check.label.trim(),
        `${where}: check ${check.id} needs a label`,
      );
      need(
        typeof check.message === "string" && check.message.length > 20,
        `${where}: check ${check.id} needs a message that says what to fix`,
      );
      if (check.kind === "value" || check.kind === "text")
        need(
          typeof check.expr === "string",
          `${where}: check ${check.id} needs expr`,
        );
      if (check.kind === "variable")
        need(
          typeof check.name === "string",
          `${where}: check ${check.id} needs name`,
        );
      if (check.kind === "count")
        need(
          typeof check.if === "string",
          `${where}: check ${check.id} needs if`,
        );
    }
    const q = part.question;
    if (q) {
      need(
        typeof q.prompt === "string" && q.prompt.trim(),
        `${where}: question needs a prompt`,
      );
      need(
        typeof q.feedback === "string" && q.feedback.trim(),
        `${where}: question needs feedback`,
      );
      if (q.kind === "number") {
        need(
          typeof q.expr === "string",
          `${where}: a number question needs expr`,
        );
        need(
          Number.isInteger(q.decimals ?? 2),
          `${where}: decimals must be an integer`,
        );
        for (const m of q.mistakes ?? [])
          need(
            (typeof m.expr === "string" || typeof m.value === "number") &&
              typeof m.message === "string" &&
              m.message.length > 20,
            `${where}: each mistake needs expr or value and a message`,
          );
      } else if (q.kind === "choice") {
        need(
          Array.isArray(q.answers) && q.answers.length >= 2,
          `${where}: a choice question needs answers`,
        );
        need(
          Number.isInteger(q.correct) && q.answers?.[q.correct],
          `${where}: correct must index an answer`,
        );
        (q.answers ?? []).forEach(
          (_, i) =>
            i === q.correct ||
            need(
              q.answerFeedback?.[i]?.length > 20,
              `${where}: answer ${i} needs feedback`,
            ),
        );
      } else need(false, `${where}: question kind must be number or choice`);
    }
    const p = part.predict;
    if (p) {
      need(
        typeof p.prompt === "string" && p.prompt.trim(),
        `${where}: predict needs a prompt`,
      );
      need(
        typeof p.reveal === "string" && p.reveal.trim().length > 20,
        `${where}: predict needs a reveal that says what the comparison teaches`,
      );
      if (p.kind === "choice") {
        need(
          Array.isArray(p.answers) &&
            p.answers.length >= 2 &&
            p.answers.every((a) => typeof a === "string" && a.trim()) &&
            new Set(p.answers).size === p.answers.length,
          `${where}: a choice prediction needs at least two distinct answers`,
        );
        need(
          Number.isInteger(p.correct) && p.answers?.[p.correct] !== undefined,
          `${where}: predict correct must index an answer`,
        );
        need(
          p.expr === undefined || typeof p.expr === "string",
          `${where}: predict expr must be a display expression`,
        );
      } else if (p.kind === "number") {
        need(
          typeof p.expr === "string" && p.expr.trim(),
          `${where}: a number prediction needs expr`,
        );
        need(
          Number.isInteger(p.decimals) && p.decimals >= 0,
          `${where}: predict decimals must be a non-negative integer`,
        );
        need(
          p.tolerance === undefined ||
            (typeof p.tolerance === "number" && p.tolerance >= 0),
          `${where}: predict tolerance must be a non-negative number`,
        );
      } else need(false, `${where}: predict kind must be number or choice`);
    }
  }
  return errors;
}
