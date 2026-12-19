// The Drills page: every drill set grouped by its stage on the Path, one item
// at a time with immediate marking, and a mixed sequence across sets on
// request. ?set=<id> opens a set; ?mix=<id>,<id> opens a mix; &seed=<n>
// fixes the sequence, so a sequence can be shared or tested.
import { DRILL_SETS, drillSetById } from "./drills/index.js";
import { STAGES } from "./drills/schema.js";
import {
  answerText,
  freshSeed,
  grade,
  interleave,
  makeItem,
} from "./drills/engine.js";
import {
  readDrillProgress,
  recordAttempt,
  tallyFor,
  tallyText,
} from "./drills/progress.js";

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false || value === null) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat().filter((child) => child != null));
  return node;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const SEQUENCE_LENGTH = 200;

const practice = document.getElementById("drill-practice");
const setsRoot = document.getElementById("drill-sets");
const mixButton = document.getElementById("drill-mix");
const mixStatus = document.getElementById("drill-mix-status");

// What is on show: the sets in play, the sequence through them, and the item.
const state = {
  sets: [],
  sequence: [],
  position: 0,
  item: null,
  answered: false,
};

// ----- the list of sets
function renderSets() {
  const progress = readDrillProgress();
  const ticked = new Set(
    [...setsRoot.querySelectorAll("input[type=checkbox]:checked")].map(
      (box) => box.value,
    ),
  );
  setsRoot.textContent = "";
  STAGES.forEach((stageTitle, stage) => {
    const sets = DRILL_SETS.filter((set) => set.stage === stage);
    if (!sets.length) return;
    const id = `drill-stage-${stage}`;
    setsRoot.append(
      el(
        "section",
        { class: "drill-stage", "aria-labelledby": id },
        el("h3", { id, text: stageTitle }),
        el(
          "ul",
          { class: "drill-set-list" },
          ...sets.map((set) => {
            const link = el("a", {
              href: `?set=${encodeURIComponent(set.id)}`,
              class: "drill-open",
              text: set.title,
            });
            link.addEventListener("click", (event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              startSets([set], { focus: true });
            });
            return el(
              "li",
              { class: "drill-set-card", "data-set": set.id },
              el("h4", {}, link),
              el("p", { class: "drill-set-summary", text: set.summary }),
              el(
                "p",
                { class: "drill-set-meta" },
                `${set.level}, ${plural(set.items.length, "kind of item", "kinds of item")}. `,
                el("span", {
                  class: "drill-set-tally",
                  text: tallyText(tallyFor(progress, set.id)),
                }),
                ".",
              ),
              el(
                "label",
                { class: "drill-set-mix" },
                el("input", {
                  type: "checkbox",
                  value: set.id,
                  checked: ticked.has(set.id),
                }),
                " Include in a mix",
              ),
            );
          }),
        ),
      ),
    );
  });
}

// ----- choosing what to practise
function startSets(sets, { focus = false, seed = freshSeed() } = {}) {
  state.sets = sets;
  state.sequence = interleave(sets, seed, SEQUENCE_LENGTH);
  state.position = 0;
  const url = new URL(location.href);
  url.searchParams.delete("set");
  url.searchParams.delete("mix");
  url.searchParams.delete("seed");
  if (sets.length === 1) url.searchParams.set("set", sets[0].id);
  else url.searchParams.set("mix", sets.map((set) => set.id).join(","));
  history.replaceState(null, "", url);
  show(state.sequence[0], { focus });
}

function show(entry, { focus = false } = {}) {
  const set = drillSetById(entry.setId);
  state.item = makeItem(set, entry.itemIndex, entry.seed);
  state.answered = false;
  paintPractice();
  if (focus) {
    practice.scrollIntoView({ block: "start" });
    practice.querySelector("h2").focus({ preventScroll: true });
  }
}

function next() {
  state.position += 1;
  if (state.position >= state.sequence.length) {
    state.sequence = interleave(state.sets, freshSeed(), SEQUENCE_LENGTH);
    state.position = 0;
  }
  show(state.sequence[state.position], { focus: true });
}

function anotherLikeThis() {
  const { setId, itemIndex, seed } = state.item;
  show({ setId, itemIndex, seed: freshSeed(seed) }, { focus: true });
}

// ----- the item on show
function displayBlock(display) {
  if (!display) return null;
  if (display.kind === "output")
    return el(
      "pre",
      {
        class: "drill-output",
        tabindex: "0",
        "aria-label": "Software output",
      },
      el("code", { text: display.text }),
    );
  return el(
    "div",
    {
      class: "drill-table-wrap",
      tabindex: "0",
      role: "region",
      "aria-label": "Table",
    },
    el(
      "table",
      { class: "drill-table" },
      el(
        "thead",
        {},
        el(
          "tr",
          {},
          ...display.columns.map((c) => el("th", { scope: "col", text: c })),
        ),
      ),
      el(
        "tbody",
        {},
        ...display.rows.map((row) =>
          el("tr", {}, ...row.map((cell) => el("td", { text: String(cell) }))),
        ),
      ),
    ),
  );
}

function paintPractice() {
  const item = state.item;
  const set = drillSetById(item.setId);
  const mixing = state.sets.length > 1;
  practice.hidden = false;
  practice.textContent = "";

  const tally = el("p", {
    class: "drill-tally",
    text: tallyText(tallyFor(readDrillProgress(), set.id)),
  });
  const head = el(
    "div",
    { class: "drill-practice-head" },
    el("h2", {
      id: "drill-practice-title",
      tabindex: "-1",
      text: mixing
        ? `A mix of ${plural(state.sets.length, "set", "sets")}`
        : set.title,
    }),
    mixing
      ? el("p", { class: "drill-from", text: `This item: ${set.title}` })
      : null,
    tally,
  );

  const prompt = el("p", {
    class: "drill-prompt",
    id: "drill-prompt",
    text: item.prompt,
  });
  const submit = el("button", {
    type: "submit",
    class: "primary-button",
    text: "Check",
  });
  const form = el("form", { class: "drill-answer", novalidate: true });
  if (item.kind === "choice") {
    form.append(
      el(
        "div",
        {
          class: "drill-choices",
          role: "radiogroup",
          "aria-labelledby": "drill-prompt",
        },
        ...item.choices.map((choice, i) =>
          el(
            "label",
            { class: "drill-choice", "data-index": String(i) },
            el("input", {
              type: "radio",
              name: "drill-choice",
              value: String(i),
            }),
            el("span", { class: "drill-choice-key", text: `${i + 1}` }),
            el("span", { class: "drill-choice-text", text: choice }),
          ),
        ),
      ),
    );
  } else {
    form.append(
      el("label", {
        for: "drill-number",
        class: "drill-number-label",
        text: "Your answer",
      }),
      el(
        "span",
        { class: "drill-number-row" },
        el("input", {
          id: "drill-number",
          type: "text",
          inputmode: "decimal",
          autocomplete: "off",
          spellcheck: "false",
          "aria-describedby": "drill-prompt",
        }),
        item.unit ? el("span", { class: "drill-unit", text: item.unit }) : null,
      ),
    );
  }
  form.append(el("div", { class: "drill-check" }, submit));

  const verdict = el("div", { class: "drill-feedback", role: "status" });
  const explain = el("div", { class: "drill-explain", hidden: true });
  const another = el("button", {
    type: "button",
    class: "quiet-button",
    text: "Another like this",
  });
  const nextButton = el("button", {
    type: "button",
    class: "primary-button",
    text: "Next",
  });
  another.addEventListener("click", anotherLikeThis);
  nextButton.addEventListener("click", next);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (state.answered) return;
    const response =
      item.kind === "choice"
        ? (form.querySelector("input:checked")?.value ?? null)
        : form.querySelector("#drill-number").value;
    const result = grade(item, response);
    if (result.empty) {
      verdict.className = "drill-feedback";
      verdict.textContent = result.message;
      return;
    }
    state.answered = true;
    const after = recordAttempt(item.setId, result.correct);
    tally.textContent = tallyText(after);
    const card = setsRoot.querySelector(
      `[data-set="${item.setId}"] .drill-set-tally`,
    );
    if (card) card.textContent = tallyText(after);
    for (const input of form.querySelectorAll("input")) input.disabled = true;
    submit.disabled = true;
    if (item.kind === "choice") {
      for (const label of form.querySelectorAll(".drill-choice")) {
        const index = Number(label.dataset.index);
        if (index === item.correct) label.classList.add("is-answer");
        else if (String(index) === response) label.classList.add("is-wrong");
      }
    }
    verdict.className = `drill-feedback ${result.correct ? "is-right" : "is-wrong"}`;
    verdict.textContent = "";
    verdict.append(
      el("strong", { text: result.correct ? "Right. " : "Not quite. " }),
      result.correct
        ? result.message
            .replace(/^Right[.:]\s*/, "")
            .replace(/^[a-z]/, (c) => c.toUpperCase())
        : result.message,
    );
    explain.textContent = "";
    explain.append(
      ...[
        result.correct
          ? null
          : el(
              "p",
              { class: "drill-answer-text" },
              "The answer: ",
              el("strong", { text: answerText(item) }),
            ),
        item.tool
          ? el("p", {
              class: "drill-tool",
              text: `The tool here: ${item.tool}.`,
            })
          : null,
        el("p", { text: item.explanation }),
      ].filter(Boolean),
    );
    explain.hidden = false;
    nextButton.focus();
  });

  practice.append(
    head,
    el(
      "article",
      { class: "drill-item", "aria-labelledby": "drill-practice-title" },
      prompt,
      displayBlock(item.display),
      form,
      verdict,
      explain,
      el("div", { class: "drill-moves" }, another, nextButton),
    ),
    el("a", {
      class: "drill-back",
      href: "#drill-chooser-title",
      text: "Choose another set",
    }),
  );
}

// Number keys pick a choice; Enter on a choice checks it.
document.addEventListener("keydown", (event) => {
  if (!state.item || state.answered || practice.hidden) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target;
  const typing = target instanceof HTMLInputElement && target.type === "text";
  const form = practice.querySelector(".drill-answer");
  if (state.item.kind === "choice" && !typing && /^[1-9]$/.test(event.key)) {
    const radio = form?.querySelector(
      `input[value="${Number(event.key) - 1}"]`,
    );
    if (radio) {
      radio.checked = true;
      radio.focus();
      event.preventDefault();
    }
  } else if (
    event.key === "Enter" &&
    target instanceof HTMLInputElement &&
    target.type === "radio"
  ) {
    event.preventDefault();
    form?.requestSubmit();
  }
});

mixButton.addEventListener("click", () => {
  const ids = [
    ...setsRoot.querySelectorAll("input[type=checkbox]:checked"),
  ].map((box) => box.value);
  if (ids.length < 2) {
    mixStatus.textContent = "Tick at least two sets to mix them.";
    return;
  }
  mixStatus.textContent = "";
  startSets(ids.map(drillSetById), { focus: true });
});

renderSets();
{
  const params = new URL(location.href).searchParams;
  const wanted = params.get("set");
  const seedText = params.get("seed");
  const seed = /^\d{1,10}$/.test(seedText ?? "")
    ? Number(seedText) >>> 0
    : freshSeed();
  const mix = (params.get("mix") ?? "")
    .split(",")
    .map((id) => drillSetById(id.trim()))
    .filter(Boolean);
  if (wanted) {
    const set = drillSetById(wanted);
    if (set) startSets([set], { seed });
    else
      mixStatus.textContent = `No drill set has the id "${wanted}". Choose one from the list.`;
  } else if (mix.length >= 2) startSets(mix, { seed });
}
// A tally changed in another tab.
window.addEventListener("storage", (event) => {
  if (event.key === null || event.key === "ek-drills-v1") renderSets();
});
