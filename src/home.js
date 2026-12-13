import { HOME_EXAMPLES } from "./home-examples.js";
import { table, fmt } from "./render.js";
import { registerOffline } from "./offline.js";
const commands = {
  scatter: "scatter score hours",
  summarize: "summarize hours score",
  regress: "regress score hours",
};
function show(command) {
  const result = HOME_EXAMPLES[command];
  document.querySelector("#preview-command").textContent =
    ". " + commands[command];
  const sample = {
    scatter: ["22", "plotted with both variables observed"],
    summarize: ["23", "per variable; the missing rows differ"],
    regress: ["22", "complete cases in the fitted model"],
  }[command];
  document.querySelector("#preview-sample-used").textContent = sample[0];
  document.querySelector("#preview-sample-reason").textContent = sample[1];
  document
    .querySelectorAll("[data-preview]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.preview === command)),
    );
  const container = document.querySelector("#preview-result");
  if (command === "summarize") {
    container.innerHTML =
      table(
        ["Variable", "Obs.", "Mean", "Std. dev."],
        result.stats.map((s) => [s.name, s.n, fmt(s.mean), fmt(s.sd)]),
      ) +
      '<p class="result-annotation">24 rows are in memory. Each variable has 23 nonmissing values; they are missing in different rows.</p>';
    document.querySelector("#preview-reading").textContent =
      "A variable’s observation count can differ from the dataset’s row count.";
  } else if (command === "regress") {
    container.innerHTML =
      `<div class="result-metrics"><div class="result-metric">Observations<strong>${result.model.n}</strong></div><div class="result-metric">R-squared<strong>${fmt(result.model.r2)}</strong></div></div>` +
      table(
        ["Variable", "Coefficient", "Std. err."],
        result.model.coefficients.map((c) => [c.name, fmt(c.b), fmt(c.se)]),
      ) +
      '<p class="result-annotation">An additional study hour is associated with about 5.28 more score points here. This is a fitted association in synthetic data, not an estimated intervention effect.</p>';
    document.querySelector("#preview-reading").textContent =
      "The model uses 22 observations with both hours and score observed.";
  } else {
    const points = result.graph.points,
      x = (v) => 49 + ((v - 1) / 9) * 380,
      y = (v) => 230 - ((v - 40) / 60) * 205;
    const grid = [40, 50, 60, 70, 80, 90, 100]
      .map(
        (v) =>
          `<line x1="49" x2="429" y1="${y(v)}" y2="${y(v)}"/><text x="38" y="${y(v) + 3}" text-anchor="end">${v}</text>`,
      )
      .join("");
    const ticks = [2, 4, 6, 8, 10]
      .map((v) => `<text x="${x(v)}" y="253" text-anchor="middle">${v}</text>`)
      .join("");
    const marks = points
      .map(
        (point, index) =>
          `<g class="preview-point" data-observation="${index}" role="button" tabindex="${index === 0 ? 0 : -1}" aria-label="Observation ${index + 1}: ${point.x} study hours, exam score ${point.y}"><circle class="preview-hit" cx="${x(point.x)}" cy="${y(point.y)}" r="13"/><circle class="preview-mark" cx="${x(point.x)}" cy="${y(point.y)}" r="4.2"/></g>`,
      )
      .join("");
    container.innerHTML = `<svg viewBox="0 0 470 285" role="group" aria-label="Scatterplot of exam score against study hours for 22 complete fictional observations; scores generally increase with hours. Use arrow keys to move between points, then Enter or Space to inspect a point.">${grid}${ticks}${marks}<text x="239" y="278" text-anchor="middle">Weekly study hours</text><text x="49" y="13">Exam score</text></svg>`;
    const select = (index, focus = false) => {
      container.querySelectorAll(".preview-point").forEach((mark, i) => {
        mark.classList.toggle("is-selected", i === index);
        mark.tabIndex = i === index ? 0 : -1;
        if (focus && i === index) mark.focus({ preventScroll: true });
      });
      const point = points[index];
      document.querySelector("#preview-reading").textContent =
        `Observation ${index + 1}: ${point.x} weekly study hours, exam score ${point.y}.`;
    };
    const svg = container.querySelector("svg");
    container.querySelectorAll(".preview-point").forEach((mark) => {
      const index = Number(mark.dataset.observation);
      mark.addEventListener("click", (event) => {
        // The generous hit areas overlap for close observations. Select the
        // nearest visible mark rather than whichever hit area is on top.
        const pointer = svg.createSVGPoint();
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        const local = pointer.matrixTransform(svg.getScreenCTM().inverse());
        const nearest = points.reduce(
          (best, point, i) => {
            const distance =
              (x(point.x) - local.x) ** 2 + (y(point.y) - local.y) ** 2;
            return distance < best.distance ? { index: i, distance } : best;
          },
          { index, distance: Infinity },
        );
        select(nearest.index, true);
      });
      mark.addEventListener("keydown", (event) => {
        const next =
          event.key === "ArrowRight" || event.key === "ArrowDown"
            ? Math.min(points.length - 1, index + 1)
            : event.key === "ArrowLeft" || event.key === "ArrowUp"
              ? Math.max(0, index - 1)
              : event.key === "Home"
                ? 0
                : event.key === "End"
                  ? points.length - 1
                  : null;
        if (next !== null) {
          event.preventDefault();
          select(next, true);
          return;
        }
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        select(index);
      });
    });
    document.querySelector("#preview-reading").textContent =
      "Select a point; use arrow keys to move through the 22 observations.";
  }
}
document
  .querySelectorAll("[data-preview]")
  .forEach((b) => b.addEventListener("click", () => show(b.dataset.preview)));
show("scatter");
registerOffline();
