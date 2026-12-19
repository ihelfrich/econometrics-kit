// The Figures page: every interactive figure, listed by the stage of the
// Path it belongs to. ?figure=<id> opens one figure at full size.
import { FIGURES, figureById } from "./figures/index.js";
import { STAGES } from "./path-data.js";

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

const stageTitle = (id) => STAGES.find((s) => s.id === id)?.title ?? "";

export function renderGallery(container) {
  container.textContent = "";
  const stages = [...new Set(FIGURES.map((f) => f.stage))].sort(
    (a, b) => a - b,
  );
  for (const stage of stages) {
    const id = `figures-stage-${stage}`;
    container.append(
      el(
        "section",
        { class: "figure-gallery-stage", "aria-labelledby": id },
        el("h2", { id }, `Stage ${stage}: ${stageTitle(stage)}`),
        el(
          "ul",
          { class: "figure-gallery-list" },
          FIGURES.filter((f) => f.stage === stage).map((figure) =>
            el(
              "li",
              {
                class: "figure-card",
                "data-figure": figure.id,
                "data-ready": figure.stub ? "false" : "true",
              },
              el(
                "h3",
                {},
                el("a", {
                  href: `?figure=${encodeURIComponent(figure.id)}`,
                  text: figure.title,
                }),
              ),
              el("p", { text: figure.summary }),
              figure.stub
                ? el("p", {
                    class: "figure-card-state",
                    text: "Being built",
                  })
                : null,
            ),
          ),
        ),
      ),
    );
  }
}

let mounted = null;

export function openFigure(container, heading, intro, figure) {
  mounted?.destroy();
  heading.textContent = figure.title;
  document.title = `${figure.title} · Econometrics Kit`;
  intro.textContent = "";
  intro.append(
    `${figure.summary} This figure belongs to `,
    el("a", {
      href: `../Path/#stage-${figure.stage}`,
      text: `Stage ${figure.stage} of the Path, ${stageTitle(figure.stage).toLowerCase()}`,
    }),
    ". ",
    el("a", { href: "./", text: "See every figure" }),
    ".",
  );
  container.textContent = "";
  const root = el("div", { class: "figure-host" });
  container.append(root);
  mounted = figure.mount(root);
}

const container = document.getElementById("figures-main");
const heading = document.getElementById("figures-title");
const intro = document.getElementById("figures-intro");
if (container && heading && intro) {
  const wanted = new URL(location.href).searchParams.get("figure");
  const figure = wanted ? figureById(wanted) : null;
  if (figure) {
    document.body.classList.add("is-single-figure");
    openFigure(container, heading, intro, figure);
  } else {
    if (wanted)
      intro.prepend(
        el("strong", {
          text: `There is no figure called “${wanted}”. Here is the full list. `,
        }),
      );
    renderGallery(container);
  }
}
