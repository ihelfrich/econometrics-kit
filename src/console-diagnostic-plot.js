// A model's fit-time diagnostic points, with one keyboard stop and a live
// readout. The SVG is built from numeric worker data and never changes the
// saved graph or the current dataset.
const NS = "http://www.w3.org/2000/svg";
const MAX_WIDTH = 640;
const WIDE_HEIGHT = 350;
const LEFT = 64;
const RIGHT = 22;
const TOP = 20;
const BOTTOM = 58;
const shown = (value) => Number(value).toPrecision(4);

function svgElement(name, attributes = {}, content) {
  const element = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes))
    element.setAttribute(key, String(value));
  if (content !== undefined) element.textContent = content;
  return element;
}

function span(minimum, maximum) {
  if (minimum !== maximum) return [minimum, maximum];
  const pad = Math.max(1, Math.abs(minimum) * 0.05);
  return [minimum - pad, maximum + pad];
}

export function mountDiagnosticPlot(
  root,
  data,
  {
    modelName,
    outcome,
    fittedLabel = "Fitted value",
    residualLabel = "Residual",
    inspect,
    openRow,
    download,
    initialFitObservation = null,
  },
) {
  const WIDTH = Math.min(
      MAX_WIDTH,
      Math.max(350, root.clientWidth || MAX_WIDTH),
    ),
    HEIGHT = WIDTH < 500 ? 300 : WIDE_HEIGHT,
    group = document.createElement("div"),
    svg = svgElement("svg", { viewBox: `0 0 ${WIDTH} ${HEIGHT}` }),
    title = svgElement(
      "title",
      {},
      `${modelName || "Model"}: ${fittedLabel === "Fitted value" ? "Residuals against fitted values" : `${residualLabel} against ${fittedLabel}`}${outcome ? ` for ${outcome}` : ""}`,
    ),
    description = svgElement(
      "desc",
      {},
      `${data.points.length} of ${data.total} distinct source observations plotted. Axis limits use all ${data.total}. When sampled, points are spread across fit order and include the 20 largest absolute residuals. Weights are not shown by dot size.`,
    ),
    readout = document.createElement("p"),
    decomposition = document.createElement("div"),
    equation = document.createElement("p"),
    view = document.createElement("button"),
    save = document.createElement("button"),
    controls = document.createElement("div"),
    [x0, x1] = span(data.range.minFitted, data.range.maxFitted),
    [y0, y1] = span(
      Math.min(0, data.range.minResidual),
      Math.max(0, data.range.maxResidual),
    ),
    plotWidth = WIDTH - LEFT - RIGHT,
    plotHeight = HEIGHT - TOP - BOTTOM,
    px = (x) => LEFT + ((x - x0) / (x1 - x0)) * plotWidth,
    py = (y) => TOP + plotHeight - ((y - y0) / (y1 - y0)) * plotHeight;
  group.className = "console-diagnostic-plot";
  group.tabIndex = 0;
  group.setAttribute("role", "group");
  group.setAttribute(
    "aria-label",
    `${residualLabel} versus ${fittedLabel}. Left and right arrows inspect plotted observations in fit order.`,
  );
  svg.setAttribute("aria-hidden", "true");
  svg.append(
    title,
    description,
    svgElement(
      "style",
      {},
      "text{fill:#192328;font:11px ui-monospace,monospace}.console-diagnostic-grid{stroke:#a5b1b4;stroke-width:1}.console-diagnostic-zero{stroke:#192328;stroke-width:1.5;stroke-dasharray:5 4}.console-diagnostic-guide{stroke:#b73720;stroke-width:1.5;stroke-dasharray:4 4}circle{fill:#006f84;fill-opacity:.66}circle.is-selected{fill:#b73720;fill-opacity:1;stroke:#192328;stroke-width:2}",
    ),
    svgElement("rect", {
      x: 0,
      y: 0,
      width: WIDTH,
      height: HEIGHT,
      fill: "#ffffff",
    }),
  );
  for (let i = 0; i <= 4; i++) {
    const y = TOP + (i * plotHeight) / 4,
      value = y1 - (i * (y1 - y0)) / 4;
    svg.append(
      svgElement("line", {
        x1: LEFT,
        x2: WIDTH - RIGHT,
        y1: y,
        y2: y,
        class: "console-diagnostic-grid",
      }),
      svgElement(
        "text",
        { x: LEFT - 8, y: y + 4, "text-anchor": "end" },
        shown(value),
      ),
    );
  }
  for (let i = 0; i <= 4; i++) {
    const x = LEFT + (i * plotWidth) / 4,
      value = x0 + (i * (x1 - x0)) / 4;
    svg.append(
      svgElement("line", {
        x1: x,
        x2: x,
        y1: TOP,
        y2: TOP + plotHeight,
        class: "console-diagnostic-grid",
      }),
      svgElement(
        "text",
        { x, y: TOP + plotHeight + 19, "text-anchor": "middle" },
        shown(value),
      ),
    );
  }
  svg.append(
    svgElement("line", {
      x1: LEFT,
      x2: WIDTH - RIGHT,
      y1: py(0),
      y2: py(0),
      class: "console-diagnostic-zero",
    }),
    svgElement(
      "text",
      { x: WIDTH / 2, y: HEIGHT - 18, "text-anchor": "middle" },
      fittedLabel,
    ),
    svgElement("text", { x: LEFT, y: 13 }, residualLabel),
  );
  const vertical = svgElement("line", {
      class: "console-diagnostic-guide",
      visibility: "hidden",
    }),
    horizontal = svgElement("line", {
      class: "console-diagnostic-guide",
      visibility: "hidden",
    });
  svg.append(vertical, horizontal);
  const circles = data.points.map((point, index) => {
    const circle = svgElement("circle", {
      cx: px(point.fitted),
      cy: py(point.residual),
      r: 4,
      "data-index": index,
    });
    svg.append(circle);
    return circle;
  });
  readout.className = "console-diagnostic-readout";
  readout.setAttribute("role", "status");
  readout.setAttribute("aria-live", "polite");
  decomposition.className = "console-diagnostic-decomposition";
  decomposition.setAttribute("role", "group");
  decomposition.setAttribute("aria-label", "Selected observation at fit");
  const values = ["Observed", fittedLabel, residualLabel].map((label) => {
    const cell = document.createElement("div"),
      name = document.createElement("span"),
      value = document.createElement("strong");
    name.textContent =
      label === "Observed" && outcome ? `Observed ${outcome}` : label;
    cell.append(name, value);
    decomposition.append(cell);
    return value;
  });
  equation.className = "console-diagnostic-equation";
  equation.textContent =
    "The residual is the observed outcome minus the fitted value. Values above are rounded for display.";
  view.type = "button";
  view.className = "quiet-button";
  view.textContent = "View current row";
  view.hidden = true;
  save.type = "button";
  save.className = "quiet-button";
  save.textContent = "Download plotted SVG";
  controls.className = "console-diagnostic-controls";
  controls.append(view, save);
  group.append(svg, readout, decomposition, equation, controls);
  root.replaceChildren(group);
  let selected = -1,
    selection = 0;
  async function select(index) {
    if (index < 0 || index >= data.points.length) return;
    if (selected >= 0) circles[selected].classList.remove("is-selected");
    selected = index;
    circles[index].classList.add("is-selected");
    const marked = data.points[index],
      x = px(marked.fitted),
      y = py(marked.residual);
    for (const [line, positions] of [
      [vertical, { x1: x, x2: x, y1: py(0), y2: y }],
      [horizontal, { x1: LEFT, x2: x, y1: y, y2: y }],
    ]) {
      for (const [key, value] of Object.entries(positions))
        line.setAttribute(key, String(value));
      line.removeAttribute("visibility");
    }
    description.textContent = `${data.points.length} of ${data.total} distinct source observations plotted. Axis limits use all ${data.total}. Selected fit observation ${marked.fitObservation}: fitted ${shown(marked.fitted)}, residual ${shown(marked.residual)}. When sampled, points are spread across fit order and include the 20 largest absolute residuals. Weights are not shown by dot size.`;
    readout.textContent = "Finding this fitted observation…";
    decomposition.hidden = true;
    equation.hidden = true;
    view.hidden = true;
    const turn = ++selection;
    try {
      const point = await inspect(data.points[index].at);
      if (turn !== selection) return;
      readout.textContent = `Fit observation ${point.fitObservation}: fitted ${shown(point.fitted)}, residual ${shown(point.residual)}. ${point.currentObservation === null ? "The source row is no longer in the current data." : `Current observation ${point.currentObservation}; its values may have changed.`}`;
      if (point.observed !== null && Number.isFinite(point.observed)) {
        for (const [index, element] of values.entries())
          element.textContent = shown(
            [point.observed, point.fitted, point.residual][index],
          );
        decomposition.hidden = false;
        equation.hidden = false;
      }
      view.hidden = point.currentObservation === null;
    } catch (error) {
      if (turn === selection) readout.textContent = error.message;
    }
  }
  svg.addEventListener("click", (event) => {
    const circle = event.target.closest?.("circle[data-index]");
    let index = circle ? Number(circle.dataset.index) : -1;
    if (index < 0) {
      // A plotted mark can be only a few pixels wide on a phone. A tap in
      // the plot area selects the nearest displayed source observation.
      const box = svg.getBoundingClientRect(),
        x = ((event.clientX - box.left) / box.width) * WIDTH,
        y = ((event.clientY - box.top) / box.height) * HEIGHT;
      if (x < LEFT || x > WIDTH - RIGHT || y < TOP || y > TOP + plotHeight)
        return;
      let nearest = Infinity;
      data.points.forEach((point, at) => {
        const distance =
          (px(point.fitted) - x) ** 2 + (py(point.residual) - y) ** 2;
        if (distance < nearest) {
          nearest = distance;
          index = at;
        }
      });
    }
    group.focus();
    select(index);
  });
  group.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    select(
      (selected + (event.key === "ArrowRight" ? 1 : -1) + data.points.length) %
        data.points.length,
    );
  });
  view.addEventListener("click", async () => {
    if (selected < 0) return;
    view.disabled = true;
    const at = data.points[selected].at;
    try {
      const point = await inspect(at);
      if (at !== data.points[selected]?.at) return;
      if (point.currentObservation === null) {
        view.hidden = true;
        readout.textContent = `Fit observation ${point.fitObservation}: the source row is no longer in the current data.`;
      } else openRow(point.currentObservation);
    } catch (error) {
      readout.textContent = error.message;
    } finally {
      view.disabled = false;
    }
  });
  save.addEventListener("click", () => {
    const exported = svg.cloneNode(true);
    exported.removeAttribute("aria-hidden");
    download(exported.outerHTML);
  });
  if (data.points.length) {
    const requested = data.points.findIndex(
      (point) => point.fitObservation === initialFitObservation,
    );
    const largest = data.points.reduce(
      (best, point, index) =>
        Math.abs(point.residual) > Math.abs(data.points[best].residual)
          ? index
          : best,
      0,
    );
    select(requested >= 0 ? requested : largest);
  }
  return group;
}
