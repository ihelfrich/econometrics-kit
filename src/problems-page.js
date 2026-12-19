// The Problems page: every set of Console problems, with the student's
// progress from this browser. Each problem links to the Console, which
// opens its panel and loads its starter do-file.
import { PROBLEM_SETS } from "./console-problems/index.js";
import { readProgress, standing } from "./problems-progress.js";

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.flat().filter((child) => child != null));
  return node;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function problemItem(problem, store) {
  const where = standing(problem, store);
  const link = el("a", {
    href: `../../Console/?problem=${encodeURIComponent(problem.id)}`,
    text: problem.title,
  });
  return el(
    "li",
    { class: "problem-card", "data-state": where.state },
    el("h3", {}, link),
    el(
      "p",
      { class: "problem-card-meta" },
      `${problem.level} · ${problem.minutes} minutes · data: ${problem.dataset} · ${plural(problem.parts.length, "part", "parts")}`,
    ),
    el("p", { class: "problem-card-skills", text: problem.skills.join(", ") }),
    el("p", { class: "problem-card-state", text: where.label }),
  );
}

export function renderProblems(container, summary, sets = PROBLEM_SETS) {
  const store = readProgress();
  container.textContent = "";
  let total = 0;
  let complete = 0;
  for (const set of sets) {
    if (!set.problems.length) continue;
    total += set.problems.length;
    complete += set.problems.filter(
      (p) => standing(p, store).state === "complete",
    ).length;
    const id = `set-${set.id}`;
    container.append(
      el(
        "section",
        { class: "problem-set", "aria-labelledby": id },
        el("h2", { id, text: set.title }),
        el("p", { class: "problem-set-description", text: set.description }),
        el(
          "ul",
          { class: "problem-list" },
          ...set.problems.map((problem) => problemItem(problem, store)),
        ),
      ),
    );
  }
  summary.textContent = total
    ? `${plural(total, "problem", "problems")}; ${complete} complete.`
    : "No problems are available yet.";
}

const container = document.getElementById("problems-sets");
const summary = document.getElementById("problems-summary");
if (container && summary) {
  renderProblems(container, summary);
  // Progress changes in another tab (a problem solved in the Console).
  window.addEventListener("storage", () => renderProblems(container, summary));
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) renderProblems(container, summary);
  });
}
