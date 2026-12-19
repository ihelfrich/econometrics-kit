// Stage 2: leverage and influence. Twenty seeded points with a least-squares
// line; every point can be dragged with a pointer or moved with the keys.
// A faint line shows the fit without the selected point.
import {
  cooksDistance,
  fitWithout,
  leverage,
  leveragePoints,
  mean,
  olsFit,
  slopeShift,
} from "./math.js";
import {
  clamp,
  createPlot,
  drawControls,
  el,
  figureFrame,
  fmt,
  liveCaption,
  nextId,
  predictReveal,
  prefersReducedMotion,
  repairFocus,
  svgEl,
} from "./support.js";

export const LEVERAGE_SEED = 2026;
const X_RANGE = [0, 15];
const Y_RANGE = [-2, 14];
const round1 = (v) => Math.round(v * 10) / 10;

const figure = {
  id: "leverage-drag",
  title: "Leverage and influence: drag a point",
  stage: 2,
  summary:
    "Drag any point of a scatter and watch the least-squares slope, the point's leverage and its Cook's distance respond.",
  mount(root, { seed = LEVERAGE_SEED } = {}) {
    const parts = figureFrame(root, {
      id: figure.id,
      title: figure.title,
      notice: [
        "A least-squares line is pulled by every point, but not equally. On the seeded draw the line through all twenty points has slope 0.50. The rightmost point sits at x = 13.4, far from the mean of x at 5.2, and its leverage is 0.42, four times the average leverage of 2/n = 0.10. Leverage depends only on where a point sits along x. Influence needs leverage and a surprise in y: that point also lies 1.6 below the line, so its Cook's distance is 1.53, and leaving it out would raise the slope to 0.63.",
        "Now drag a point near the middle of the cloud. It can move a long way and the slope barely notices, because a point at the mean of x changes the intercept, not the slope. The change in slope from moving point i by Δy is Δy·(x<sub>i</sub> − x̄)/Σ(x<sub>j</sub> − x̄)², so distance from the mean of x is what gives a point its grip.",
      ],
      computes: `<p>The line is least squares of <var>y</var> on a constant and <var>x</var>: slope <var>b</var> = Σ(<var>x</var><sub><var>i</var></sub> − <var>x̄</var>)(<var>y</var><sub><var>i</var></sub> − <var>ȳ</var>) / Σ(<var>x</var><sub><var>i</var></sub> − <var>x̄</var>)², intercept <var>ȳ</var> − <var>b</var><var>x̄</var>.</p>
<ul>
<li>Leverage of point <var>i</var>: <var>h</var><sub><var>ii</var></sub> = 1/<var>n</var> + (<var>x</var><sub><var>i</var></sub> − <var>x̄</var>)² / Σ(<var>x</var><sub><var>j</var></sub> − <var>x̄</var>)². The leverages add up to 2, the number of coefficients, so their average is 2/<var>n</var>.</li>
<li>Cook's distance: <var>D</var><sub><var>i</var></sub> = <var>e</var><sub><var>i</var></sub>² / (2<var>s</var>²) · <var>h</var><sub><var>ii</var></sub> / (1 − <var>h</var><sub><var>ii</var></sub>)², where <var>e</var><sub><var>i</var></sub> is the residual and <var>s</var>² = Σ<var>e</var>²/(<var>n</var> − 2). It measures how far all the fitted values move when point <var>i</var> is left out.</li>
<li>The faint line is the least-squares line fitted without the selected point.</li>
<li>Moving point <var>i</var> by Δ<var>y</var> changes the slope by Δ<var>y</var>·(<var>x</var><sub><var>i</var></sub> − <var>x̄</var>) / Σ(<var>x</var><sub><var>j</var></sub> − <var>x̄</var>)².</li>
</ul>
<p>The twenty points are drawn from <var>y</var> = 2 + 0.5<var>x</var> + <var>u</var>, <var>u</var> standard normal, with the Kit's seeded generator, and rounded to one decimal.</p>`,
    });

    const plot = createPlot({
      width: 640,
      height: 430,
      x: X_RANGE,
      y: Y_RANGE,
      xLabel: "x",
      yLabel: "y",
      role: "group",
      label:
        "Scatter of twenty points with the least-squares line. Each point is a button you can move with the arrow keys.",
    });
    const instructionsId = nextId("leverage-help");
    const instructions = el("p", {
      id: instructionsId,
      class: "figure-help",
      text: "Drag a point, or Tab to it and use the arrow keys: up and down move y by 0.1, left and right move x by 0.1, Shift moves by 1, Home puts the point back.",
    });
    parts.drawing.append(plot.svg, instructions);

    const fullLine = svgEl("line", { class: "fit-line" });
    const leaveOutLine = svgEl("line", { class: "fit-line-without" });
    plot.layers.data.append(leaveOutLine, fullLine);
    const pointLayer = svgEl("g", { class: "points" });
    plot.layers.overlay.append(pointLayer);

    const readout = (label, key) =>
      el(
        "div",
        {},
        el("dt", { text: label }),
        el("dd", {}, el("span", { "data-bind": key })),
      );
    const readouts = el(
      "dl",
      { class: "figure-readouts" },
      readout("Slope with all points", "slope"),
      readout("Slope without the selected point", "without"),
      readout("Leverage of the selected point (average 2/n = 0.10)", "h"),
      readout("Cook's distance of the selected point", "cook"),
    );
    const verdict = el("p", { class: "figure-verdict" });
    const resetButton = el("button", {
      type: "button",
      class: "figure-button",
      text: "Put every point back",
    });
    let points = [];
    let original = [];
    let selected = 0;
    let nodes = [];
    let animation = null;

    const draws = drawControls({
      seed,
      noun: "scatter",
      onDraw: (newSeed) => load(newSeed),
    });
    parts.controls.append(
      readouts,
      verdict,
      el("div", { class: "figure-buttons" }, resetButton),
      draws.node,
    );
    parts.caption.innerHTML = `Twenty points and their least-squares line, slope <span data-bind="slope"></span>. The faint dashed line is the fit without point <span data-bind="which"></span>, slope <span data-bind="without"></span>.`;
    const caption = liveCaption(parts.caption);
    const verdictLive = liveCaption(verdict, {
      announce: () => verdict.textContent,
    });

    function stats() {
      const xs = points.map((p) => p.x);
      const ys = points.map((p) => p.y);
      const fit = olsFit(xs, ys);
      const h = leverage(xs);
      const d = cooksDistance(xs, ys);
      const without = fitWithout(xs, ys, selected);
      return { xs, ys, fit, h, d, without };
    }

    function lineEnds(fit, node) {
      const [x0, x1] = X_RANGE;
      node.setAttribute("x1", plot.x(x0));
      node.setAttribute("x2", plot.x(x1));
      node.setAttribute("y1", plot.y(fit.intercept + fit.slope * x0));
      node.setAttribute("y2", plot.y(fit.intercept + fit.slope * x1));
    }

    function render() {
      const s = stats();
      lineEnds(s.fit, fullLine);
      lineEnds(s.without, leaveOutLine);
      const n = points.length;
      points.forEach((p, i) => {
        const node = nodes[i];
        node.setAttribute(
          "transform",
          `translate(${plot.x(p.x)} ${plot.y(p.y)})`,
        );
        node.classList.toggle("is-selected", i === selected);
        node.setAttribute(
          "aria-label",
          `Point ${i + 1} of ${n}: x ${fmt(p.x, 1)}, y ${fmt(p.y, 1)}, leverage ${fmt(s.h[i], 2)}`,
        );
        node.setAttribute("aria-pressed", String(i === selected));
      });
      const values = {
        slope: fmt(s.fit.slope, 2),
        without: fmt(s.without.slope, 2),
        h: fmt(s.h[selected], 2),
        cook: fmt(s.d[selected], 2),
        which: String(selected + 1),
      };
      for (const span of readouts.querySelectorAll("[data-bind]"))
        span.textContent = values[span.dataset.bind];
      caption.update(values);
      const p = points[selected];
      const ratio = s.h[selected] / (2 / n);
      verdict.textContent = `Point ${selected + 1} (x ${fmt(p.x, 1)}, y ${fmt(p.y, 1)}) has leverage ${fmt(s.h[selected], 2)}, ${ratio >= 1.5 ? `${fmt(ratio, 1)} times the average` : ratio <= 0.67 ? "below the average" : "near the average"}, and Cook's distance ${fmt(s.d[selected], 2)}. Without it the slope would be ${fmt(s.without.slope, 2)} instead of ${fmt(s.fit.slope, 2)}.`;
      verdictLive.update({});
    }

    function select(i) {
      if (selected === i) return;
      selected = i;
      render();
    }

    function move(i, x, y) {
      points[i] = {
        x: round1(clamp(x, X_RANGE[0] + 0.1, X_RANGE[1] - 0.1)),
        y: round1(clamp(y, Y_RANGE[0] + 0.1, Y_RANGE[1] - 0.1)),
      };
      // Every x the same would leave the slope undefined; refuse that move.
      if (points.every((p) => p.x === points[0].x)) points[i].x += 0.1;
      render();
    }

    function buildPoints() {
      pointLayer.textContent = "";
      nodes = points.map((_, i) => {
        const node = svgEl(
          "g",
          {
            class: "drag-point",
            tabindex: "0",
            role: "button",
            "aria-roledescription": "draggable point",
            "aria-describedby": instructionsId,
          },
          svgEl("circle", { r: 18, class: "drag-point-hit" }),
          svgEl("circle", { r: 6.5, class: "drag-point-dot" }),
        );
        let drag = null;
        node.addEventListener("focus", () => select(i));
        node.addEventListener("pointerdown", (event) => {
          if (event.button !== 0 && event.pointerType === "mouse") return;
          stopAnimation();
          select(i);
          node.focus({ preventScroll: true });
          drag = { saved: { ...points[i] }, pointer: event.pointerId };
          try {
            node.setPointerCapture(event.pointerId);
          } catch {
            // Without capture the drag still follows inside the drawing.
          }
          node.classList.add("is-dragging");
          event.preventDefault();
        });
        node.addEventListener("pointermove", (event) => {
          if (!drag || event.pointerId !== drag.pointer) return;
          const at = plot.fromEvent(event);
          if (at) move(i, at.x, at.y);
        });
        const release = () => {
          drag = null;
          node.classList.remove("is-dragging");
        };
        node.addEventListener("pointerup", release);
        node.addEventListener("pointercancel", () => {
          if (drag) move(i, drag.saved.x, drag.saved.y);
          release();
        });
        node.addEventListener("keydown", (event) => {
          const step = event.shiftKey ? 1 : 0.1;
          const p = points[i];
          const moves = {
            ArrowUp: [0, step],
            ArrowDown: [0, -step],
            ArrowRight: [step, 0],
            ArrowLeft: [-step, 0],
          };
          if (event.key in moves) {
            stopAnimation();
            const [dx, dy] = moves[event.key];
            move(i, p.x + dx, p.y + dy);
          } else if (event.key === "Home") {
            move(i, original[i].x, original[i].y);
          } else if (event.key === "Enter" || event.key === " ") {
            select(i);
          } else return;
          event.preventDefault();
        });
        pointLayer.append(node);
        return node;
      });
    }

    function load(newSeed) {
      stopAnimation();
      points = leveragePoints(newSeed);
      original = points.map((p) => ({ ...p }));
      selected = rightmost();
      buildPoints();
      render();
    }

    function rightmost() {
      return points.reduce(
        (best, p, i) => (p.x > points[best].x ? i : best),
        0,
      );
    }

    function middle() {
      const xBar = mean(points.map((p) => p.x));
      return points.reduce(
        (best, p, i) =>
          Math.abs(p.x - xBar) < Math.abs(points[best].x - xBar) ? i : best,
        0,
      );
    }

    function stopAnimation() {
      if (animation) cancelAnimationFrame(animation);
      animation = null;
    }

    function slide(i, toY) {
      return new Promise((resolve) => {
        const from = points[i].y;
        if (prefersReducedMotion()) {
          move(i, points[i].x, toY);
          resolve();
          return;
        }
        const start = performance.now();
        const tick = (now) => {
          const t = Math.min(1, (now - start) / 700);
          const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
          move(i, points[i].x, from + (toY - from) * eased);
          if (t < 1) animation = requestAnimationFrame(tick);
          else {
            animation = null;
            resolve();
          }
        };
        animation = requestAnimationFrame(tick);
      });
    }

    resetButton.addEventListener("click", () => {
      stopAnimation();
      points = original.map((p) => ({ ...p }));
      render();
    });

    load(seed);

    const prediction = predictReveal({
      question:
        "Drag the rightmost point up by 5. Will the slope change more or less than dragging a middle point up by 5?",
      choices: [
        { value: "more", label: "More than the middle point." },
        { value: "same", label: "About the same." },
        { value: "less", label: "Less than the middle point." },
      ],
      gate: [parts.drawing, parts.controls],
      onCommit: async (guess) => {
        points = original.map((p) => ({ ...p }));
        const xs = points.map((p) => p.x);
        const right = rightmost();
        const mid = middle();
        const before = olsFit(
          xs,
          points.map((p) => p.y),
        ).slope;
        const rightShift = slopeShift(xs, right, 5);
        const midShift = slopeShift(xs, mid, 5);
        selected = right;
        render();
        await slide(right, points[right].y + 5);
        const describeShift = (d) =>
          Math.abs(d) < 0.005
            ? "by less than 0.01"
            : `by ${fmt(Math.abs(d), 2)}`;
        return {
          shows: `the slope ${rightShift >= 0 ? "rising" : "falling"} ${describeShift(rightShift)}, from ${fmt(before, 2)} to ${fmt(before + rightShift, 2)}, when the rightmost point (x ${fmt(xs[right], 1)}) moves up 5, while moving point ${mid + 1} (x ${fmt(xs[mid], 1)}, nearest the mean of x) up 5 changes it ${describeShift(midShift)}`,
          correct: guess === "more",
        };
      },
    });
    parts.predict.append(prediction.node);

    const unrepair = repairFocus(root);
    return {
      destroy() {
        stopAnimation();
        unrepair();
        caption.destroy();
        verdictLive.destroy();
        root.textContent = "";
      },
    };
  },
};

export default figure;
