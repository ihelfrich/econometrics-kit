// Checks for Console problems. A check asks the student's session a
// question (a number display prints, a macro's text, whether a variable
// exists, how many rows meet a condition) and asks a fresh session the same
// question after it has run the worked solution through the same part. The
// two answers are compared, so no problem records a number by hand: the
// reference is whatever the solution produces in this runtime.
//
// Asking never changes the data. display leaves r() and e() as they were,
// and rows are counted through the data browser's view of the session.
//
// The same code runs in the Console's worker and in the tests.
import { createConsoleSession } from "../console-session.js";

const lineText = (ran) =>
  ran.output
    .flatMap((record) => record.lines)
    .join("")
    .trim();

/** What a session can be asked without changing it. */
export function asker(session) {
  const tell = (source) => {
    const ran = session.run(source);
    return ran.rc ? null : lineText(ran);
  };
  return {
    number(expression) {
      const text = tell(`display %24.16e (${expression})`);
      if (text === null || text === "" || text.startsWith(".")) return null;
      const value = Number(text);
      return Number.isFinite(value) ? value : null;
    },
    text(expression) {
      // `expression' is a macro reference such as e(cmd) or r(varlist).
      return tell(`display \`"\`${expression}'"'`);
    },
    variables() {
      return session.peek({ count: 0 }).columns.map((c) => c.name);
    },
    count(condition) {
      try {
        return session.peek({ where: `if ${condition}`, count: 0 }).shown;
      } catch {
        return null;
      }
    },
  };
}

/** The facts one check needs, read from a session. */
export function factFor(ask, check) {
  switch (check.kind) {
    case "value":
      return { value: ask.number(check.expr) };
    case "text":
      return { text: ask.text(check.expr) };
    case "variable":
      return { exists: ask.variables().includes(check.name) };
    case "count":
      return { value: ask.count(check.if) };
    case "observations":
      return { value: ask.count("1") };
    default:
      throw new Error(`Unknown check kind: ${check.kind}`);
  }
}

/** Facts for a list of checks; each is plain data, so it crosses from a worker. */
export function gatherFacts(session, checks) {
  const ask = asker(session);
  return checks.map((check) => factFor(ask, check));
}

const close = (a, b, tol) =>
  a !== null &&
  b !== null &&
  Math.abs(a - b) <= tol + 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

/** Whether one check passes, given the student's and the reference facts. */
export function judge(check, mine, reference) {
  if (check.kind === "variable") {
    const want = check.exists ?? true;
    return mine.exists === want;
  }
  if (check.kind === "text") {
    const want = check.equals ?? reference.text;
    if (mine.text === null || want === null) return false;
    const norm = (s) => s.trim().replace(/\s+/g, " ");
    return check.contains
      ? norm(mine.text).includes(norm(check.contains))
      : norm(mine.text) === norm(want);
  }
  const want = check.equals ?? reference.value;
  return close(mine.value, want, check.tol ?? 1e-6);
}

/** The worked solution through a part, as one do-file. */
export function solutionThrough(problem, partIndex) {
  return problem.parts
    .slice(0, partIndex + 1)
    .map((part) => part.solution.trim())
    .join("\n");
}

const references = new Map();
/**
 * The reference facts for a part: its checks and, when its question takes a
 * number, the answer and the values of its listed mistakes. Cached, since
 * the solution is the same every time.
 */
export function referenceFor(problem, partIndex) {
  const key = `${problem.id}#${partIndex}`;
  if (references.has(key)) return references.get(key);
  const part = problem.parts[partIndex];
  const session = createConsoleSession();
  session.reset("");
  const ran = session.run(solutionThrough(problem, partIndex));
  const ask = asker(session);
  const reference = {
    rc: ran.rc,
    error: ran.rc
      ? `${ran.output.at(-1)?.command ?? ""}: ${ran.output.at(-1)?.lines.join(" ") ?? ""}`
      : null,
    checks: part.checks.map((check) => factFor(ask, check)),
    answer:
      part.question?.kind === "number" ? ask.number(part.question.expr) : null,
    mistakes:
      part.question?.kind === "number"
        ? (part.question.mistakes ?? []).map((m) =>
            m.expr === undefined ? m.value : ask.number(m.expr),
          )
        : [],
    predict:
      typeof part.predict?.expr === "string"
        ? ask.number(part.predict.expr)
        : null,
  };
  references.set(key, reference);
  return reference;
}

/** Check a part against the student's session as it stands now. */
export function checkPart(session, problem, partIndex, { source } = {}) {
  const part = problem.parts[partIndex];
  const reference = referenceFor(problem, partIndex);
  // A later part's model replaces e() and r(), so a part is checked, where
  // the do-file marks its parts, by running the do-file through that part in
  // a fresh session. Without the marks, the live session is read.
  let target = session,
    replayed = false,
    stopped = null;
  const section =
    typeof source === "string" && source.trim()
      ? sectionThrough(source, problem, partIndex)
      : null;
  if (section?.found) {
    const scratch = createConsoleSession();
    scratch.reset("");
    const ran = scratch.run(section.text);
    replayed = true;
    target = scratch;
    if (ran.rc) {
      const last = ran.output.at(-1);
      stopped = {
        rc: ran.rc,
        command: (last?.command ?? "").trim(),
        message: (last?.lines ?? []).join(" ").trim(),
      };
    }
  }
  const facts = gatherFacts(target, part.checks);
  const results = part.checks.map((check, i) => ({
    id: check.id,
    label: check.label,
    passed: judge(check, facts[i], reference.checks[i]),
    message: check.message,
  }));
  return {
    passed: !stopped && results.every((r) => r.passed),
    results,
    replayed,
    stopped,
  };
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const markerFor = (id) =>
  new RegExp(`^\\s*\\*+\\s*part\\s+${escapeRegExp(id)}\\b`, "i");

/**
 * The do-file through the end of a part: every line before the next part's
 * "* Part b" comment. found is false when that comment is missing, so the
 * end of the part cannot be told. A line holding only a blank, ____, is
 * left out: it marks work not yet written in a later step of the same part.
 */
export function sectionThrough(source, problem, partIndex) {
  const lines = source.split(/\r?\n/);
  const next = problem.parts[partIndex + 1];
  const end = next
    ? lines.findIndex((line) => markerFor(next.id).test(line))
    : lines.length;
  if (end < 0) return { text: source, found: false, end: -1 };
  const text = lines
    .slice(0, end)
    .filter((line) => !/^\s*_{4}\s*$/.test(line))
    .join("\n");
  return { text, found: true, end };
}

const decimalPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

/** Mark the answer to a part's question. Numbers are judged at the precision asked. */
export function answerPart(problem, partIndex, input) {
  const part = problem.parts[partIndex];
  const question = part.question;
  if (!question) return { passed: true, message: "" };
  if (question.kind === "choice") {
    if (input === null || input === undefined || input === "")
      return { passed: false, message: "Choose an answer first." };
    const choice = Number(input);
    const passed = choice === question.correct;
    return {
      passed,
      message: passed
        ? question.feedback
        : question.answerFeedback?.[choice] || question.feedback,
    };
  }
  const text = String(input ?? "").trim();
  if (!decimalPattern.test(text) || !Number.isFinite(Number(text)))
    return {
      passed: false,
      message: "Enter a number from your output, without units or a formula.",
    };
  const reference = referenceFor(problem, partIndex);
  const value = Number(text);
  const tolerance =
    question.tolerance ?? 0.5 * 10 ** -(question.decimals ?? 2) + 1e-12;
  const passed = Math.abs(value - reference.answer) <= tolerance;
  if (passed) return { passed, message: question.feedback };
  const mistakeAt = reference.mistakes.findIndex(
    (v) => v !== null && Math.abs(value - v) <= tolerance,
  );
  return {
    passed,
    message:
      mistakeAt >= 0
        ? question.mistakes[mistakeAt].message
        : question.guidance ||
          "Check which row and column of the output the question asks for, and the sample the model used.",
  };
}

const showNumber = (value, decimals) => {
  const text = value.toFixed(decimals);
  return /^-0\.?0*$/.test(text) ? text.slice(1) : text;
};

/**
 * Set a committed prediction beside what the data give. `response` is the
 * index of the answer chosen, or the number typed, or null when the student
 * skipped the prediction. The actual value comes from the reference session,
 * which the student's own session matches once the part's checks pass.
 * Returns { actual, matched, message, reveal, skipped }.
 */
export function predictionOutcome(problem, partIndex, response) {
  const predict = problem.parts[partIndex]?.predict;
  if (!predict) return null;
  const reference = referenceFor(problem, partIndex);
  const skipped =
    response === null || response === undefined || response === "";
  if (predict.kind === "choice") {
    const index =
      typeof predict.expr === "string" ? reference.predict : predict.correct;
    const actual = predict.answers[index] ?? predict.answers[predict.correct];
    const chosen = skipped ? null : Number(response);
    const matched = !skipped && chosen === index;
    const message = skipped
      ? `You skipped the prediction; your data give: ${actual}.`
      : matched
        ? `You predicted: ${predict.answers[chosen]}. Your data agree.`
        : `You predicted: ${predict.answers[chosen] ?? "an answer not on the list"}; your data give: ${actual}.`;
    return { actual, matched, message, reveal: predict.reveal, skipped };
  }
  const value = reference.predict;
  if (value === null)
    return {
      actual: null,
      matched: false,
      message: "The value to compare with could not be computed.",
      reveal: predict.reveal,
      skipped,
    };
  const unit = predict.unit
    ? `${predict.unit === "%" ? "" : " "}${predict.unit}`
    : "";
  const actual = `${showNumber(value, predict.decimals)}${unit}`;
  const guess = skipped ? null : Number(String(response).trim());
  if (!skipped && !Number.isFinite(guess))
    return {
      actual,
      matched: false,
      message: `Your data give ${actual}.`,
      reveal: predict.reveal,
      skipped: true,
    };
  const tolerance =
    predict.tolerance ??
    Math.max(Math.abs(value) * 0.1, 0.5 * 10 ** -predict.decimals);
  const matched = !skipped && Math.abs(guess - value) <= tolerance + 1e-12;
  const message = skipped
    ? `You skipped the prediction; your data give ${actual}.`
    : `You predicted ${String(response).trim()}${unit}; your data give ${actual}.${matched ? " That is close." : ""}`;
  return { actual, matched, message, reveal: predict.reveal, skipped };
}
