// The panel the Console shows when it is opened with ?problem=<id>. It
// reads the problem, keeps the student's progress in this browser, and asks
// the session (through `ask`, which reaches the Console's worker) whether a
// part's checks pass and whether an answer is right. It never touches the
// editor itself: the Console hands it two small operations for that.
import { problemById } from "./console-problems/index.js";
import {
  partDone,
  partRecord,
  readProgress,
  updateProblem,
} from "./problems-progress.js";

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat().filter((child) => child != null));
  return node;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/**
 * Show a problem in `root`. `editor` offers openStarter(problem, {again}) and
 * insertSolution(text), each returning a sentence for the student.
 */
export function mountProblemPanel({ root, problemId, ask, editor }) {
  const problem = problemById(problemId);
  root.hidden = false;
  root.textContent = "";
  if (!problem) {
    root.append(
      el("h2", { id: "problem-title", text: "Problem not found" }),
      el(
        "p",
        {},
        `No problem has the id "${problemId}". `,
        el("a", {
          href: "../Learn/Problems/",
          text: "Choose one from the list",
        }),
        ".",
      ),
    );
    return null;
  }

  let entry = readProgress()[problem.id] ?? {};
  let current = Math.max(
    0,
    problem.parts.findIndex((part) => !partDone(part, entry)),
  );
  const checkResults = new Map();
  const answerResults = new Map();
  const hintsShown = new Map();
  let pending = false;

  // ----- the parts of the panel that stay while the student moves between parts
  const meta = el("p", { class: "problem-meta" });
  const progress = el("p", { class: "problem-progress" });
  const starterNote = el("p", {
    class: "problem-starter-note",
    role: "status",
  });
  const reopen = el("button", {
    type: "button",
    class: "quiet-button",
    text: "Open the starter again",
  });
  const steps = el("ol", { class: "problem-steps" });
  const partBox = el("div", { class: "problem-part" });
  const takeaway = el("div", { class: "problem-takeaway", role: "status" });

  root.setAttribute("aria-labelledby", "problem-title");
  root.append(
    el(
      "div",
      { class: "problem-side" },
      el(
        "div",
        { class: "problem-head" },
        el("h2", { id: "problem-title", text: problem.title }),
        meta,
        progress,
      ),
      el(
        "div",
        { class: "problem-brief" },
        ...problem.brief.map((paragraph) => el("p", { text: paragraph })),
      ),
      el("div", { class: "problem-starter" }, starterNote, reopen),
      el("nav", { "aria-label": "Parts of this problem" }, steps),
      el("a", {
        class: "problem-all",
        href: "../Learn/Problems/",
        text: "All problems",
      }),
    ),
    el("div", { class: "problem-main" }, partBox, takeaway),
  );

  const doneCount = () =>
    problem.parts.filter((part) => partDone(part, entry)).length;

  function paintHead() {
    meta.textContent = [
      problem.level,
      `${problem.minutes} minutes`,
      `data: ${problem.dataset}`,
    ].join(" · ");
    progress.textContent = `${doneCount()} of ${plural(problem.parts.length, "part", "parts")} done`;
  }

  function paintSteps() {
    steps.textContent = "";
    problem.parts.forEach((part, index) => {
      const done = partDone(part, entry);
      const button = el(
        "button",
        {
          type: "button",
          class: "problem-step",
          "aria-current": index === current ? "step" : undefined,
        },
        el("span", { class: "problem-step-id", text: `${part.id}.` }),
        ` ${part.title}`,
        done
          ? el("span", { class: "problem-step-done", text: " (done)" })
          : null,
      );
      button.addEventListener("click", () => {
        current = index;
        paintSteps();
        paintPart();
      });
      steps.append(el("li", {}, button));
    });
  }

  function paintTakeaway() {
    takeaway.textContent = "";
    if (doneCount() !== problem.parts.length) return;
    takeaway.append(
      el("h3", { text: "What to keep" }),
      el("p", { text: problem.takeaway }),
    );
  }

  // ----- the part on show
  function paintPart() {
    const index = current;
    const part = problem.parts[index];
    partBox.textContent = "";
    const buttons = [];
    const mark = (button) => (buttons.push(button), button);

    const checkStatus = el("p", { class: "problem-status", role: "status" });
    const checkList = el("ul", { class: "problem-checks" });
    const paintChecks = () => {
      checkList.textContent = "";
      const result = checkResults.get(part.id);
      if (!result) return;
      for (const check of result.results)
        checkList.append(
          el(
            "li",
            { class: check.passed ? "is-passed" : "is-failed" },
            el("span", {
              class: "problem-mark",
              text: check.passed ? "Passed" : "Not yet",
            }),
            ` ${check.label}`,
            check.passed
              ? null
              : el("span", { class: "problem-fix", text: check.message }),
          ),
        );
    };
    const checkButton = mark(
      el("button", {
        type: "button",
        class: "primary-button",
        text: "Check this part",
      }),
    );
    const nextButton = el("button", {
      type: "button",
      class: "quiet-button",
      text: "Next part",
      hidden: true,
    });
    const showNext = () => {
      nextButton.hidden = !(
        partDone(part, entry) && index < problem.parts.length - 1
      );
    };

    checkButton.addEventListener("click", async () => {
      setPending(true);
      checkStatus.textContent = "Checking your session…";
      try {
        const reply = await ask({
          kind: "problem-check",
          problemId: problem.id,
          part: index,
          source: editor.text?.(),
        });
        checkResults.set(part.id, reply);
        if (reply.passed)
          entry = updateProblem(problem.id, (e) => {
            e.parts[part.id] = { ...partRecord(e, part.id), checked: true };
          });
        const failing = reply.results.filter((r) => !r.passed);
        const message = reply.passed
          ? `Every check for part ${part.id} passed.${
              part.question && !partRecord(entry, part.id).answered
                ? " Answer the question below to finish the part."
                : ""
            }`
          : reply.stopped
            ? `Your do-file stops before the end of part ${part.id}, at ${reply.stopped.command || "a command"}: ${reply.stopped.message || `r(${reply.stopped.rc})`}. Fix that line, then check again.`
            : `${plural(failing.length, "check", "checks")} did not pass: ${failing[0].message}`;
        if (current === index) {
          checkStatus.textContent = message;
          paintChecks();
          showNext();
        }
        paintHead();
        paintSteps();
        paintTakeaway();
      } catch (error) {
        if (current === index)
          checkStatus.textContent = `The check could not run: ${error.message}`;
      } finally {
        setPending(false);
      }
    });
    nextButton.addEventListener("click", () => {
      current = index + 1;
      paintSteps();
      paintPart();
      partBox.querySelector("h3")?.focus();
    });

    // the question
    let questionBlock = null;
    if (part.question) {
      const q = part.question;
      const answerStatus = el("p", { class: "problem-status", role: "status" });
      const submit = mark(
        el("button", {
          type: "submit",
          class: "primary-button",
          text: "Check answer",
        }),
      );
      let field;
      if (q.kind === "choice") {
        field = el(
          "fieldset",
          { class: "problem-choices" },
          el("legend", { text: q.prompt }),
          ...q.answers.map((answer, i) =>
            el(
              "label",
              {},
              el("input", {
                type: "radio",
                name: "problem-choice",
                value: String(i),
              }),
              ` ${answer}`,
            ),
          ),
        );
      } else {
        field = el(
          "div",
          { class: "problem-number" },
          el("label", { for: "problem-answer", text: q.prompt }),
          el("input", {
            id: "problem-answer",
            type: "text",
            inputmode: "decimal",
            autocomplete: "off",
            spellcheck: "false",
          }),
        );
      }
      const earlier = answerResults.get(part.id);
      if (earlier) answerStatus.textContent = earlier.message;
      else if (partRecord(entry, part.id).answered)
        answerStatus.textContent =
          "You answered this correctly on an earlier visit.";
      questionBlock = el(
        "form",
        { class: "problem-question", novalidate: true },
        field,
        submit,
        answerStatus,
      );
      questionBlock.addEventListener("submit", async (event) => {
        event.preventDefault();
        const input =
          q.kind === "choice"
            ? (questionBlock.querySelector("input:checked")?.value ?? null)
            : questionBlock.querySelector("#problem-answer").value;
        setPending(true);
        try {
          const reply = await ask({
            kind: "problem-answer",
            problemId: problem.id,
            part: index,
            input,
          });
          answerResults.set(part.id, reply);
          if (reply.passed)
            entry = updateProblem(problem.id, (e) => {
              e.parts[part.id] = { ...partRecord(e, part.id), answered: true };
            });
          if (current === index) {
            answerStatus.textContent = `${reply.passed ? "Correct. " : "Not quite. "}${reply.message}`;
            showNext();
          }
          paintHead();
          paintSteps();
          paintTakeaway();
        } catch (error) {
          if (current === index)
            answerStatus.textContent = `The answer could not be checked: ${error.message}`;
        } finally {
          setPending(false);
        }
      });
    }

    // hints, one at a time
    const hintList = el("ol", { class: "problem-hints" });
    const hintButton = el("button", { type: "button", class: "quiet-button" });
    const paintHints = () => {
      const shown = hintsShown.get(part.id) ?? 0;
      hintList.textContent = "";
      part.hints
        .slice(0, shown)
        .forEach((hint) => hintList.append(el("li", { text: hint })));
      hintButton.textContent =
        shown < part.hints.length
          ? `Show hint ${shown + 1} of ${part.hints.length}`
          : "All hints shown";
      hintButton.disabled = shown >= part.hints.length;
    };
    hintButton.addEventListener("click", () => {
      hintsShown.set(part.id, (hintsShown.get(part.id) ?? 0) + 1);
      paintHints();
    });

    // the worked solution
    const insertStatus = el("p", { class: "problem-status", role: "status" });
    const insertButton = el("button", {
      type: "button",
      class: "quiet-button",
      text: "Insert this solution into the editor",
    });
    insertButton.addEventListener("click", () => {
      insertStatus.textContent = editor.insertSolution(
        part.solution,
        part,
        problem,
      );
    });
    const solution = el(
      "details",
      { class: "problem-solution" },
      el("summary", { text: "Show worked solution" }),
      el("pre", {}, el("code", { text: part.solution })),
      el("p", { text: part.explanation }),
      insertButton,
      insertStatus,
    );

    function setPending(value) {
      pending = value;
      for (const button of buttons) button.disabled = value;
    }

    partBox.append(
      el("h3", { tabindex: "-1", text: `Part ${part.id}: ${part.title}` }),
      el("p", { class: "problem-prompt", text: part.prompt }),
      el("div", { class: "problem-actions" }, checkButton, nextButton),
      checkStatus,
      checkList,
      questionBlock,
      el("div", { class: "problem-help" }, hintButton, hintList),
      solution,
    );
    paintChecks();
    paintHints();
    showNext();
    setPending(pending);
  }

  reopen.addEventListener("click", () => {
    starterNote.textContent = editor.openStarter(problem, { again: true });
  });

  paintHead();
  paintSteps();
  paintPart();
  paintTakeaway();
  if (entry.started) {
    starterNote.textContent =
      "Your do-file from the last visit is in the editor. Open the starter again if you want the original.";
  } else {
    starterNote.textContent = editor.openStarter(problem, { again: false });
    entry = updateProblem(problem.id, (e) => {
      e.started = true;
    });
  }
  return { problem };
}
