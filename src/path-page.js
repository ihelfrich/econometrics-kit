// The Path page: where to start, the eight stages with their orientation,
// contract and resources, and the learner's progress from this browser.
import { CONTRACT, RESOURCE_GROUPS, START_HERE, STAGES } from "./path-data.js";
import {
  describeProgress,
  resolveResource,
  stageProgress,
} from "./path-resources.js";
import { readProgress } from "./problems-progress.js";

const ROOT = "../../";

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.flat().filter((child) => child != null));
  return node;
}

const stageAnchor = (stage) => `stage-${stage.id}`;
const stageName = (stage) => `Stage ${stage.id}: ${stage.title}`;

function startHere() {
  return el(
    "section",
    { class: "path-start", "aria-labelledby": "path-start-title" },
    el("h2", { id: "path-start-title", text: "Where to start" }),
    el(
      "ul",
      { class: "path-start-list" },
      START_HERE.map((route) => {
        const stage = STAGES.find((s) => s.id === route.stage);
        return el(
          "li",
          { class: "path-start-card" },
          el("p", { class: "path-start-who", text: route.who }),
          el("p", { text: route.advice }),
          el("a", {
            href: `#${stageAnchor(stage)}`,
            text: `Go to ${stageName(stage)}`,
          }),
        );
      }),
    ),
  );
}

function overview(progressByStage) {
  return el(
    "nav",
    { class: "path-overview", "aria-label": "Stages of the Path" },
    el(
      "ol",
      {},
      STAGES.map((stage) => {
        const progress = progressByStage.get(stage.id);
        return el(
          "li",
          { "data-stage": String(stage.id) },
          el("a", { href: `#${stageAnchor(stage)}` }, [
            el("span", {
              class: "path-overview-number",
              text: String(stage.id),
            }),
            el("span", { class: "path-overview-title", text: stage.title }),
          ]),
          el("span", {
            class: "path-overview-progress",
            text: progress.problems
              ? `${progress.complete} of ${progress.problems} problems`
              : "",
          }),
        );
      }),
    ),
  );
}

function contract(stage) {
  return el(
    "details",
    { class: "path-contract" },
    el("summary", { text: "The seven questions for this stage" }),
    el(
      "dl",
      {},
      CONTRACT.map(([key, label]) =>
        el(
          "div",
          {},
          el("dt", { text: label }),
          el("dd", { text: stage.contract[key] }),
        ),
      ),
    ),
  );
}

function resourceItem(ref) {
  const resource = resolveResource(ref);
  const link = el("a", { href: ROOT + resource.href, text: resource.title });
  return el(
    "li",
    { "data-kind": ref.kind, "data-planned": resource.planned ? "true" : null },
    link,
    resource.note
      ? el("span", { class: "path-resource-note", text: ` (${resource.note})` })
      : null,
  );
}

function resources(stage) {
  return el(
    "div",
    { class: "path-resources" },
    RESOURCE_GROUPS.map(([name, kinds]) => {
      const refs = stage.resources.filter((ref) => kinds.includes(ref.kind));
      if (!refs.length) return null;
      // Not a landmark: every stage has groups with the same names.
      return el(
        "div",
        { class: "path-resource-group" },
        el("h3", { text: name }),
        el("ul", {}, refs.map(resourceItem)),
      );
    }),
  );
}

function stageSection(stage, progress) {
  const headingId = `${stageAnchor(stage)}-title`;
  return el(
    "section",
    {
      class: "path-stage",
      id: stageAnchor(stage),
      "aria-labelledby": headingId,
      tabindex: "-1",
    },
    el(
      "h2",
      { id: headingId },
      el("span", { class: "path-stage-number", text: `Stage ${stage.id}` }),
      " ",
      el("span", { class: "path-stage-title", text: stage.title }),
    ),
    el("p", {
      class: "path-stage-core",
      text: `Core ideas: ${stage.core.join("; ")}.`,
    }),
    stage.orientation.map((paragraph) =>
      el("p", { class: "path-stage-orientation", text: paragraph }),
    ),
    el("p", {
      class: "path-stage-progress",
      "data-progress": String(stage.id),
      text: describeProgress(progress),
    }),
    contract(stage),
    resources(stage),
  );
}

export function renderPath(container) {
  const problemStore = readProgress();
  const progressByStage = new Map(
    STAGES.map((stage) => [stage.id, stageProgress(stage, problemStore)]),
  );
  container.textContent = "";
  container.append(
    startHere(),
    overview(progressByStage),
    ...STAGES.map((stage) =>
      stageSection(stage, progressByStage.get(stage.id)),
    ),
  );
}

/** Refresh only the progress lines, so open details stay open. */
function refreshProgress(container) {
  const problemStore = readProgress();
  for (const stage of STAGES) {
    const progress = stageProgress(stage, problemStore);
    const line = container.querySelector(`[data-progress="${stage.id}"]`);
    if (line) line.textContent = describeProgress(progress);
    const short = container.querySelector(
      `.path-overview [data-stage="${stage.id}"] .path-overview-progress`,
    );
    if (short)
      short.textContent = progress.problems
        ? `${progress.complete} of ${progress.problems} problems`
        : "";
  }
}

const container = document.getElementById("path-stages");
if (container) {
  renderPath(container);
  window.addEventListener("storage", () => refreshProgress(container));
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) refreshProgress(container);
  });
  // A link to #stage-N from another page lands on the stage once it exists.
  if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    target?.scrollIntoView();
  }
}
