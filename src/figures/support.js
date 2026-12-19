// Shared parts for the Kit's interactive figures: an SVG plotting kit,
// slider rows, scrubbable numbers, seeded-draw controls, a chunked Monte
// Carlo runner, predict-then-reveal, live captions and focus repair.
//
// The figure module contract, which every file in src/figures/ honours:
//
//   export default {
//     id, title, stage, summary,
//     mount(root, { seed } = {}) { ...; return { destroy() {} }; },
//   };
//
// mount builds the figure inside root and opens on a fixed seed, so prose
// can quote its numbers. destroy removes listeners and cancels any running
// job. No figure touches anything outside its root except through the
// listeners it removes in destroy.

const SVG_NS = "http://www.w3.org/2000/svg";
let uid = 0;

/** A unique id for labels and aria references. */
export function nextId(prefix = "fig") {
  uid += 1;
  return `${prefix}-${uid}`;
}

/** Create an HTML element: el("p", { class: "x", text: "hi" }, child...). */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  setProps(node, props);
  node.append(...children.flat().filter((child) => child != null));
  return node;
}

/** Create an SVG element with attributes. */
export function svgEl(tag, props = {}, ...children) {
  const node = document.createElementNS(SVG_NS, tag);
  setProps(node, props);
  node.append(...children.flat().filter((child) => child != null));
  return node;
}

function setProps(node, props) {
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "class") node.setAttribute("class", value);
    else if (key === "text") node.textContent = value;
    else if (key === "html") node.innerHTML = value;
    else if (key.startsWith("on") && typeof value === "function")
      node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : String(value));
  }
}

/** Whether the reader has asked for less motion. */
export function prefersReducedMotion() {
  return (
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Format a number for prose and readouts: fixed digits, a true minus sign,
 * and no "−0.00".
 */
export function fmt(value, digits = 2) {
  if (!Number.isFinite(value)) return "–";
  const text = value.toFixed(digits);
  if (/^-0\.?0*$/.test(text)) return text.slice(1);
  return text.replace("-", "−");
}

export const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));

// ---------------------------------------------------------------- scales

/** A linear map from domain to range, with invert() and ticks(). */
export function linearScale([d0, d1], [r0, r1]) {
  const scale = (value) => r0 + ((value - d0) / (d1 - d0)) * (r1 - r0);
  scale.invert = (pixel) => d0 + ((pixel - r0) / (r1 - r0)) * (d1 - d0);
  scale.domain = [d0, d1];
  scale.range = [r0, r1];
  scale.ticks = (count = 5) => niceTicks(d0, d1, count);
  return scale;
}

/** Round tick values (1, 2 or 5 times a power of ten) covering [lo, hi]. */
export function niceTicks(lo, hi, count = 5) {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? 10 * power;
  const first = Math.ceil(lo / step - 1e-9) * step;
  const ticks = [];
  for (let t = first; t <= hi + step * 1e-9; t += step)
    ticks.push(Math.round(t / step) * step + 0);
  return ticks;
}

/**
 * An SVG plot sized by its viewBox, so it scales with its container. Layers
 * are drawn in order: grid, data, overlay. Call axes() after changing the
 * domains; clear(layer) empties one layer.
 */
export function createPlot({
  width = 640,
  height = 400,
  margin = { top: 16, right: 18, bottom: 46, left: 56 },
  x = [0, 1],
  y = [0, 1],
  xLabel = "",
  yLabel = "",
  label = "",
  role = "img",
  xTickFormat = (v) => fmt(v, decimalsFor(v)),
  yTickFormat = (v) => fmt(v, decimalsFor(v)),
} = {}) {
  const titleId = nextId("plot-title");
  const svg = svgEl("svg", {
    class: "figure-plot",
    viewBox: `0 0 ${width} ${height}`,
    role,
    "aria-labelledby": titleId,
    preserveAspectRatio: "xMidYMid meet",
  });
  const title = svgEl("title", { id: titleId, text: label });
  const grid = svgEl("g", { class: "plot-grid", "aria-hidden": "true" });
  const data = svgEl("g", { class: "plot-data" });
  const overlay = svgEl("g", { class: "plot-overlay" });
  svg.append(title, grid, data, overlay);
  const plot = {
    svg,
    width,
    height,
    margin,
    layers: { grid, data, overlay },
    x: null,
    y: null,
    setLabel(text) {
      title.textContent = text;
    },
    setDomains(xDomain = plot.x.domain, yDomain = plot.y.domain) {
      plot.x = linearScale(xDomain, [margin.left, width - margin.right]);
      plot.y = linearScale(yDomain, [height - margin.bottom, margin.top]);
      plot.axes();
    },
    axes() {
      grid.textContent = "";
      const [x0, x1] = plot.x.range;
      const [y0, y1] = plot.y.range;
      for (const t of plot.x.ticks(6)) {
        const px = plot.x(t);
        grid.append(
          svgEl("line", { x1: px, x2: px, y1: y0, y2: y1, class: "grid-line" }),
          svgEl("text", {
            x: px,
            y: y0 + 18,
            class: "tick-label",
            "text-anchor": "middle",
            text: xTickFormat(t),
          }),
        );
      }
      for (const t of plot.y.ticks(5)) {
        const py = plot.y(t);
        grid.append(
          svgEl("line", { x1: x0, x2: x1, y1: py, y2: py, class: "grid-line" }),
          svgEl("text", {
            x: x0 - 8,
            y: py + 4,
            class: "tick-label",
            "text-anchor": "end",
            text: yTickFormat(t),
          }),
        );
      }
      grid.append(
        svgEl("line", { x1: x0, x2: x1, y1: y0, y2: y0, class: "axis-line" }),
        svgEl("line", { x1: x0, x2: x0, y1: y0, y2: y1, class: "axis-line" }),
      );
      if (xLabel)
        grid.append(
          svgEl("text", {
            x: (x0 + x1) / 2,
            y: height - 8,
            class: "axis-label",
            "text-anchor": "middle",
            text: xLabel,
          }),
        );
      if (yLabel)
        grid.append(
          svgEl("text", {
            x: 14,
            y: (y0 + y1) / 2,
            class: "axis-label",
            "text-anchor": "middle",
            transform: `rotate(-90 14 ${(y0 + y1) / 2})`,
            text: yLabel,
          }),
        );
    },
    clear(layer = "data") {
      plot.layers[layer].textContent = "";
    },
    /** A point in data coordinates. */
    point(px, py, { r = 4, layer = "data", ...attrs } = {}) {
      const node = svgEl("circle", {
        cx: plot.x(px),
        cy: plot.y(py),
        r,
        ...attrs,
      });
      plot.layers[layer].append(node);
      return node;
    },
    /** A polyline through [[x, y], ...] in data coordinates. */
    line(points, { layer = "data", ...attrs } = {}) {
      const node = svgEl("polyline", {
        points: points.map(([a, b]) => `${plot.x(a)},${plot.y(b)}`).join(" "),
        fill: "none",
        ...attrs,
      });
      plot.layers[layer].append(node);
      return node;
    },
    /** A band between lower and upper curves: [[x, lo, hi], ...]. */
    band(points, { layer = "data", ...attrs } = {}) {
      const top = points.map(([a, , hi]) => `${plot.x(a)},${plot.y(hi)}`);
      const bottom = points
        .slice()
        .reverse()
        .map(([a, lo]) => `${plot.x(a)},${plot.y(lo)}`);
      const node = svgEl("polygon", {
        points: [...top, ...bottom].join(" "),
        ...attrs,
      });
      plot.layers[layer].append(node);
      return node;
    },
    /** A rectangle from (x0, y0) to (x1, y1) in data coordinates. */
    rect(ax, ay, bx, by, { layer = "data", ...attrs } = {}) {
      const node = svgEl("rect", {
        x: Math.min(plot.x(ax), plot.x(bx)),
        y: Math.min(plot.y(ay), plot.y(by)),
        width: Math.abs(plot.x(bx) - plot.x(ax)),
        height: Math.abs(plot.y(by) - plot.y(ay)),
        ...attrs,
      });
      plot.layers[layer].append(node);
      return node;
    },
    text(px, py, content, { layer = "overlay", ...attrs } = {}) {
      const node = svgEl("text", {
        x: plot.x(px),
        y: plot.y(py),
        text: content,
        ...attrs,
      });
      plot.layers[layer].append(node);
      return node;
    },
    /** Data coordinates of a pointer event. */
    fromEvent(event) {
      const matrix = svg.getScreenCTM();
      if (!matrix) return null;
      const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(
        matrix.inverse(),
      );
      return { x: plot.x.invert(p.x), y: plot.y.invert(p.y) };
    },
  };
  plot.setDomains(x, y);
  return plot;
}

function decimalsFor(value) {
  if (Number.isInteger(value)) return 0;
  const text = String(Math.abs(value));
  const dot = text.indexOf(".");
  return dot < 0 ? 0 : Math.min(3, text.length - dot - 1);
}

// --------------------------------------------------------------- controls

/**
 * A labelled range input with a live readout. values, when given, is a list
 * of allowed values and the slider moves through their positions.
 * Returns { row, input, output, get(), set(value) }.
 */
export function sliderRow({
  label,
  min = 0,
  max = 1,
  step = 0.01,
  value = min,
  values = null,
  format = (v) => fmt(v, 2),
  describe = null,
  onInput = () => {},
}) {
  const id = nextId("slider");
  const position = (v) =>
    values
      ? values.reduce(
          (best, each, i) =>
            Math.abs(each - v) < Math.abs(values[best] - v) ? i : best,
          0,
        )
      : v;
  const input = el("input", {
    type: "range",
    id,
    min: values ? 0 : min,
    max: values ? values.length - 1 : max,
    step: values ? 1 : step,
    value: position(value),
    autocomplete: "off",
    class: "figure-slider",
  });
  const output = el("output", { for: id, class: "figure-slider-value" });
  const read = () =>
    values ? values[Number(input.value)] : Number(input.value);
  const show = () => {
    const v = read();
    output.textContent = format(v);
    input.setAttribute("aria-valuetext", describe ? describe(v) : format(v));
  };
  input.addEventListener("input", () => {
    show();
    onInput(read());
  });
  show();
  const row = el(
    "div",
    { class: "figure-slider-row" },
    el("label", { for: id, text: label }),
    input,
    output,
  );
  return {
    row,
    input,
    output,
    get: read,
    set(v, { silent = false } = {}) {
      input.value = position(v);
      show();
      if (!silent) onInput(read());
    },
  };
}

/**
 * On a touch screen a range input jumps to where a finger lands before the
 * browser knows whether the finger means to scroll. Hold back that first
 * jump: if the touch becomes a scroll it is cancelled and the slider goes
 * back; if the finger slides or lifts, the figure hears about it. Scoped to
 * root. Returns a function that removes the guard.
 */
export function guardTouchSliders(root) {
  const landed = new Map();
  const heldOn = (target) => {
    for (const record of landed.values())
      if (record.el === target) return record;
    return null;
  };
  const down = (event) => {
    const target = event.target;
    if (
      event.pointerType === "touch" &&
      target instanceof HTMLInputElement &&
      target.type === "range"
    )
      landed.set(event.pointerId, {
        el: target,
        value: target.value,
        held: false,
        heard: false,
      });
  };
  const input = (event) => {
    const record = event.isTrusted ? heldOn(event.target) : null;
    if (!record) return;
    if (!record.held && !record.heard) {
      record.held = true;
      event.stopImmediatePropagation();
      return;
    }
    record.held = false;
    record.heard = true;
  };
  const up = (event) => {
    const record = landed.get(event.pointerId);
    if (!record) return;
    landed.delete(event.pointerId);
    if (record.held && record.el.isConnected)
      record.el.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const cancel = (event) => {
    const record = landed.get(event.pointerId);
    if (!record) return;
    landed.delete(event.pointerId);
    if (record.held && record.el.isConnected) record.el.value = record.value;
  };
  root.addEventListener("pointerdown", down, true);
  root.addEventListener("input", input, true);
  root.addEventListener("pointerup", up, true);
  root.addEventListener("pointercancel", cancel, true);
  return () => {
    root.removeEventListener("pointerdown", down, true);
    root.removeEventListener("input", input, true);
    root.removeEventListener("pointerup", up, true);
    root.removeEventListener("pointercancel", cancel, true);
  };
}

/**
 * A number in running text that can be dragged sideways or moved with the
 * arrow keys (Shift for ten steps, Home and End for the limits).
 * Returns { node, get(), set(value) }.
 */
export function scrubNumber({
  value,
  min = -Infinity,
  max = Infinity,
  step = 0.01,
  pixelsPerStep = 6,
  label,
  format = (v) => fmt(v, 2),
  onChange = () => {},
}) {
  let current = value;
  const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const snap = (v) =>
    clamp(Number((Math.round(v / step) * step).toFixed(decimals)), min, max);
  const node = el("span", {
    class: "figure-scrub",
    role: "slider",
    tabindex: "0",
    "aria-label": label,
  });
  if (Number.isFinite(min)) node.setAttribute("aria-valuemin", min);
  if (Number.isFinite(max)) node.setAttribute("aria-valuemax", max);
  const show = () => {
    node.textContent = format(current);
    node.setAttribute("aria-valuenow", current);
    node.setAttribute("aria-valuetext", format(current));
  };
  const change = (v) => {
    const next = snap(v);
    if (next === current) return;
    current = next;
    show();
    onChange(current);
  };
  let drag = null;
  node.addEventListener("pointerdown", (event) => {
    drag = { x: event.clientX, from: current, pointer: event.pointerId };
    try {
      node.setPointerCapture(event.pointerId);
    } catch {
      // Some pointers cannot be captured; dragging still works inside the span.
    }
    node.classList.add("is-dragging");
    event.preventDefault();
  });
  node.addEventListener("pointermove", (event) => {
    if (!drag) return;
    change(drag.from + ((event.clientX - drag.x) / pixelsPerStep) * step);
  });
  const release = () => {
    drag = null;
    node.classList.remove("is-dragging");
  };
  node.addEventListener("pointerup", release);
  node.addEventListener("pointercancel", (event) => {
    if (drag) change(drag.from);
    release(event);
  });
  node.addEventListener("keydown", (event) => {
    const big = event.shiftKey ? 10 : 1;
    const moves = {
      ArrowRight: step * big,
      ArrowUp: step * big,
      ArrowLeft: -step * big,
      ArrowDown: -step * big,
    };
    if (event.key in moves) change(current + moves[event.key]);
    else if (event.key === "Home" && Number.isFinite(min)) change(min);
    else if (event.key === "End" && Number.isFinite(max)) change(max);
    else return;
    event.preventDefault();
  });
  show();
  return {
    node,
    get: () => current,
    set(v, { silent = false } = {}) {
      current = snap(v);
      show();
      if (!silent) onChange(current);
    },
  };
}

/**
 * "The seeded draw" and "Draw again" buttons with a line saying which draw
 * is showing. onDraw(seed, { seeded, count }) redraws the figure.
 * Returns { node, seed(), reset(), again() }.
 */
export function drawControls({ seed, onDraw, noun = "draw" }) {
  let count = 0;
  let current = seed;
  const seededButton = el("button", {
    type: "button",
    class: "figure-button",
    text: "The seeded draw",
  });
  const againButton = el("button", {
    type: "button",
    class: "figure-button",
    text: "Draw again",
  });
  const status = el("p", { class: "figure-draw-status" });
  const show = () => {
    const seeded = count === 0;
    seededButton.disabled = seeded;
    status.textContent = seeded
      ? `Showing the seeded ${noun} (seed ${seed}), the one the text describes.`
      : `Showing new ${noun} ${count} (seed ${current}). The seeded ${noun} is one click away.`;
  };
  const fire = () => {
    show();
    onDraw(current, { seeded: count === 0, count });
  };
  seededButton.addEventListener("click", () => {
    count = 0;
    current = seed;
    fire();
  });
  againButton.addEventListener("click", () => {
    count += 1;
    // A fresh seed that differs from the seeded draw and from each other.
    current = (seed + count * 7919) >>> 0;
    fire();
  });
  show();
  return {
    node: el(
      "div",
      { class: "figure-draws" },
      el("div", { class: "figure-buttons" }, seededButton, againButton),
      status,
    ),
    seed: () => current,
    count: () => count,
    reset() {
      count = 0;
      current = seed;
      show();
    },
    again: () => againButton.click(),
  };
}

// ------------------------------------------------------------ chunked runs

/**
 * Run total steps in slices of about sliceMs on setTimeout, so the page
 * stays responsive. Each run gets a token; starting another run, or
 * calling cancel(), makes the older run stop at its next slice and never
 * report again (the stale-job guard).
 *
 *   const runner = chunkedRunner();
 *   runner.run({ total, step(i), onProgress(done, total), onDone(done) });
 */
export function chunkedRunner({ sliceMs = 16 } = {}) {
  let token = 0;
  let timer = null;
  let running = false;
  const stop = () => {
    token += 1;
    if (timer !== null) clearTimeout(timer);
    timer = null;
    running = false;
  };
  return {
    get running() {
      return running;
    },
    cancel: stop,
    run({ total, step, onProgress = () => {}, onDone = () => {} }) {
      stop();
      const mine = token;
      let done = 0;
      running = true;
      const slice = () => {
        timer = null;
        if (mine !== token) return;
        const until = performance.now() + sliceMs;
        while (done < total && performance.now() < until) {
          step(done);
          done += 1;
        }
        if (mine !== token) return;
        onProgress(done, total);
        if (done < total) timer = setTimeout(slice, 0);
        else {
          running = false;
          onDone(done);
        }
      };
      timer = setTimeout(slice, 0);
      return mine;
    },
  };
}

/**
 * A Monte Carlo run with a running estimate. sample(i) returns one value;
 * the progress text reports the running mean and its Monte Carlo standard
 * error. Returns { node, run(), cancel(), running }.
 */
export function monteCarlo({
  total,
  sample,
  describe = (s) =>
    `${s.count.toLocaleString("en")} of ${total.toLocaleString("en")} done; running estimate ${fmt(s.mean, 3)} (Monte Carlo error ${fmt(s.se, 3)}).`,
  onProgress = () => {},
  onDone = () => {},
}) {
  const runner = chunkedRunner();
  const node = el("p", { class: "figure-progress", role: "status" });
  let moments = null;
  const report = () => {
    const state = {
      count: moments.count,
      mean: moments.mean,
      se: moments.se,
      sd: moments.sd,
      total,
    };
    node.textContent = describe(state);
    return state;
  };
  return {
    node,
    get running() {
      return runner.running;
    },
    cancel: () => runner.cancel(),
    run(newMoments) {
      moments = newMoments;
      node.setAttribute("aria-busy", "true");
      runner.run({
        total,
        step: (i) => moments.add(sample(i)),
        onProgress: () => onProgress(report()),
        onDone: () => {
          node.removeAttribute("aria-busy");
          onDone(report());
        },
      });
    },
  };
}

// ----------------------------------------------------- predict, then reveal

/**
 * Ask for a prediction before the figure moves. kind "choice" takes
 * choices [{ value, label }]; kind "number" takes { min, max, step, unit }.
 * When the learner commits, onCommit(prediction) runs the figure and
 * returns { shows, correct } (or a promise of it); the widget then says
 * "You predicted …; the figure shows …". gate lists controls that stay
 * inert until the learner commits or skips.
 * Returns { node, committed(), prediction(), reset() }.
 */
export function predictReveal({
  question,
  kind = "choice",
  choices = [],
  number = {},
  gate = [],
  onCommit,
  allowSkip = true,
}) {
  const id = nextId("predict");
  let committed = false;
  let prediction = null;
  const form = el("form", { class: "figure-predict", "aria-labelledby": id });
  const legend = el("p", {
    id,
    class: "figure-predict-question",
    text: question,
  });
  const result = el("p", {
    class: "figure-predict-result",
    "aria-live": "polite",
  });
  let field;
  let readPrediction;
  let describePrediction;
  if (kind === "number") {
    const inputId = nextId("predict-number");
    const input = el("input", {
      id: inputId,
      type: "number",
      inputmode: "decimal",
      min: number.min,
      max: number.max,
      step: number.step ?? "any",
      autocomplete: "off",
      required: true,
    });
    field = el(
      "div",
      { class: "figure-predict-number" },
      el("label", { for: inputId, text: number.label ?? "Your prediction" }),
      input,
      number.unit ? el("span", { text: number.unit }) : null,
    );
    readPrediction = () =>
      input.value === "" ? null : Number(input.value.replace("−", "-"));
    describePrediction = (v) =>
      `${fmt(v, number.digits ?? 2)}${number.unit ? ` ${number.unit}` : ""}`;
  } else {
    const fieldset = el("fieldset", { class: "figure-predict-choices" });
    fieldset.append(el("legend", { class: "sr-only", text: question }));
    for (const choice of choices) {
      const inputId = nextId("predict-choice");
      fieldset.append(
        el(
          "label",
          { for: inputId },
          el("input", {
            type: "radio",
            id: inputId,
            name: id,
            value: choice.value,
          }),
          el("span", { text: choice.label }),
        ),
      );
    }
    field = fieldset;
    readPrediction = () =>
      fieldset.querySelector("input:checked")?.value ?? null;
    describePrediction = (v) =>
      choices.find((c) => c.value === v)?.label.replace(/\.$/, "") ?? v;
  }
  const commit = el("button", {
    type: "submit",
    class: "figure-button figure-button-primary",
    text: "Commit my prediction",
  });
  const skip = allowSkip
    ? el("button", {
        type: "button",
        class: "figure-text-button",
        text: "Skip the prediction",
      })
    : null;
  form.append(
    legend,
    field,
    el("div", { class: "figure-buttons" }, commit, skip),
    result,
  );
  const lock = (locked) => {
    for (const node of gate) {
      if (!node) continue;
      if (locked) node.setAttribute("inert", "");
      else node.removeAttribute("inert");
      node.classList.toggle("is-locked", locked);
    }
  };
  const lockForm = (locked) => {
    for (const control of form.querySelectorAll("input, button"))
      control.disabled = locked;
  };
  lock(true);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = readPrediction();
    if (value === null || (kind === "number" && !Number.isFinite(value))) {
      result.textContent =
        kind === "number"
          ? "Type a number first; any honest guess will do."
          : "Choose one answer first; any honest guess will do.";
      return;
    }
    committed = true;
    prediction = value;
    lockForm(true);
    lock(false);
    const outcome = await onCommit(value);
    const verdict =
      outcome.correct === true
        ? " Your prediction holds."
        : outcome.correct === false
          ? " The figure disagrees with your prediction; look at why below."
          : "";
    result.textContent = `You predicted ${describePrediction(value).replace(/^./, (c) => c.toLowerCase())}; the figure shows ${outcome.shows}.${verdict}`;
    form.classList.add("is-revealed");
    if (outcome.correct === false) form.classList.add("is-missed");
  });
  skip?.addEventListener("click", () => {
    lockForm(true);
    lock(false);
    result.textContent =
      "You skipped the prediction. The figure is yours to move.";
  });
  return {
    node: form,
    committed: () => committed,
    prediction: () => prediction,
    reset() {
      committed = false;
      prediction = null;
      lockForm(false);
      lock(true);
      result.textContent = "";
      form.classList.remove("is-revealed", "is-missed");
      for (const input of form.querySelectorAll("input")) {
        if (input.type === "radio") input.checked = false;
        else input.value = "";
      }
    },
  };
}

// ------------------------------------------------------------ live captions

/**
 * Bind spans with data-bind="name" inside node to figure state. update()
 * rewrites them at once; a hidden polite live region repeats the sentence
 * given by announce(values) after the figure has been still for delay ms,
 * so dragging does not flood a screen reader.
 * Returns { update(values), destroy() }.
 */
export function liveCaption(node, { announce = null, delay = 450 } = {}) {
  const region = el("p", { class: "sr-only", "aria-live": "polite" });
  node.after(region);
  let timer = null;
  return {
    region,
    update(values) {
      for (const span of node.querySelectorAll("[data-bind]")) {
        const key = span.dataset.bind;
        if (key in values) span.textContent = values[key];
      }
      if (!announce) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        region.textContent = announce(values);
      }, delay);
    },
    destroy() {
      clearTimeout(timer);
      region.remove();
    },
  };
}

// ------------------------------------------------------------ focus repair

/**
 * When a button inside root disables itself on press, focus would fall to
 * the page. Put it back on the button if it is still usable, otherwise on
 * the first enabled control nearby. Returns a function that removes it.
 */
export function repairFocus(root) {
  const usable = (node) =>
    node &&
    node.isConnected &&
    !node.disabled &&
    !node.closest("[inert]") &&
    node.offsetParent !== null;
  const click = (event) => {
    const button = event.target?.closest?.("button");
    if (!button || !root.contains(button)) return;
    const scopes = [
      button.closest(".figure-buttons"),
      button.closest(".figure-controls"),
      button.closest("form"),
      root,
    ];
    const settle = () => {
      const active = document.activeElement;
      if (active && active !== document.body && usable(active)) return;
      if (active && active !== document.body && active !== button) return;
      if (usable(button)) {
        button.focus({ preventScroll: true });
        return;
      }
      for (const scope of scopes) {
        const next = scope
          ? [
              ...scope.querySelectorAll(
                "button, input, select, [tabindex='0']",
              ),
            ].find(usable)
          : null;
        if (next) {
          next.focus({ preventScroll: true });
          return;
        }
      }
    };
    setTimeout(settle, 0);
    requestAnimationFrame(() => requestAnimationFrame(settle));
    setTimeout(settle, 150);
  };
  root.addEventListener("click", click);
  return () => root.removeEventListener("click", click);
}

// ----------------------------------------------------------- figure frame

/**
 * The common frame of a figure: a <figure> with a heading, the prediction
 * slot, the drawing and controls, a caption, the prose on what to notice
 * and a collapsed account of what the figure computes.
 * Returns the parts so the figure can fill them.
 */
export function figureFrame(root, { id, title, notice, computes }) {
  root.textContent = "";
  root.classList.add("figure-root");
  root.dataset.figure = id;
  const headingId = nextId(`${id}-title`);
  const figure = el("figure", {
    class: "kit-figure",
    "aria-labelledby": headingId,
  });
  const heading = el("h2", {
    id: headingId,
    class: "figure-title",
    text: title,
  });
  const predict = el("div", { class: "figure-predict-slot" });
  const stage = el("div", { class: "figure-stage" });
  const drawing = el("div", { class: "figure-drawing" });
  const controls = el("div", { class: "figure-controls" });
  stage.append(drawing, controls);
  const caption = el("figcaption", { class: "figure-caption" });
  const prose = el("div", { class: "figure-prose" });
  for (const paragraph of [].concat(notice))
    prose.append(el("p", { html: paragraph }));
  const details = el(
    "details",
    { class: "figure-computes" },
    el("summary", { text: "What the figure computes" }),
    el("div", { class: "figure-computes-body", html: computes }),
  );
  figure.append(heading, predict, stage, caption);
  root.append(figure, prose, details);
  return {
    figure,
    heading,
    predict,
    stage,
    drawing,
    controls,
    caption,
    prose,
    details,
  };
}
