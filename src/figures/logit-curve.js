// Stage 3: odds, probabilities and marginal effects on a logit curve. A
// marker moves along the curve by pointer or keys; the readouts give the
// probability, the odds, the log-odds and the marginal effect there, with
// its tangent. An odds-ratio panel shows that multiplying the odds is not
// multiplying the probability, and a seeded sample separates the average
// marginal effect from the effect at the mean.
import { mean, normalStream, seededRandom } from "./math.js";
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
  scrubNumber,
  svgEl,
} from "./support.js";

export const LOGIT_SEED = 2026;
export const LOGIT_N = 500;
export const LOGIT_A = -3;
export const LOGIT_B = 0.6;
export const START_X = 2;
const X_RANGE = [0, 10];
const round1 = (v) => Math.round(v * 10) / 10;

/** The logistic function Λ(z) = 1 / (1 + e^−z). */
export function logistic(z) {
  return 1 / (1 + Math.exp(-z));
}

/** Everything the figure reads off the curve at x. */
export function logitAt(x, a = LOGIT_A, b = LOGIT_B) {
  const logOdds = a + b * x;
  const p = logistic(logOdds);
  return { x, logOdds, odds: Math.exp(logOdds), p, me: b * p * (1 - p) };
}

/**
 * Moving x by dx multiplies the odds by e^(b·dx). The probability moves to
 * odds/(1 + odds), not to p·e^(b·dx); slip is that common wrong answer.
 */
export function oddsStep(x, dx, a = LOGIT_A, b = LOGIT_B) {
  const before = logitAt(x, a, b);
  const factor = Math.exp(b * dx);
  const oddsAfter = before.odds * factor;
  return {
    factor,
    oddsBefore: before.odds,
    oddsAfter,
    pBefore: before.p,
    pAfter: oddsAfter / (1 + oddsAfter),
    slip: before.p * factor,
  };
}

/**
 * The seeded sample of x: weekly hours of study, right-skewed, on 0–10 and
 * rounded to a tenth of an hour.
 */
export function logitSample(seed, n = LOGIT_N) {
  const normal = normalStream(seededRandom(seed));
  const xs = [];
  while (xs.length < n) {
    const hours = Math.exp(1.25 + 0.5 * normal());
    if (hours <= X_RANGE[1]) xs.push(round1(hours));
  }
  return xs;
}

/**
 * The average marginal effect, the mean of b·p(1 − p) over the sample, and
 * the marginal effect at the mean of x.
 */
export function marginalEffects(xs, a = LOGIT_A, b = LOGIT_B) {
  const ame = mean(xs.map((x) => logitAt(x, a, b).me));
  const xBar = mean(xs);
  return { ame, xBar, mem: logitAt(xBar, a, b).me };
}

const figure = {
  id: "logit-curve",
  title: "Odds, probabilities and marginal effects on a logit curve",
  stage: 3,
  summary:
    "Move along a logit curve and read the odds, the probability and the marginal effect at that point.",
  mount(root, { seed = LOGIT_SEED } = {}) {
    const parts = figureFrame(root, {
      id: figure.id,
      title: figure.title,
      notice: [
        "The curve is a logit model of passing an exam against weekly hours of study, P(pass) = Λ(−3 + 0.6 × hours). The coefficient 0.6 is the same everywhere, but only on the scale of log-odds: each hour adds 0.6 to the log-odds. On the scale of probability the effect of an hour is the slope of the curve, βp(1 − p), and it depends on where you stand. At 2 hours it is 0.07 per hour; at 5 hours, where the probability is one half, it reaches its largest possible value, β/4 = 0.15; by 10 hours it is back to 0.03. Climbing the curve is like climbing a hill that is flat at the bottom, steep in the middle and flat again at the top: the same stride gains more height in the middle.",
        "An odds ratio describes odds, not probabilities: one more hour multiplies the odds by e<sup>0.6</sup> = 1.82 wherever you start. At 2 hours the odds go from 0.17 to 0.30, so the probability goes from 0.14 to 0.23. Multiplying the probability by 1.82 instead gives 0.26, which is wrong but close; move the marker to 6 hours and the same slip gives 1.18, which is not a probability at all. The hollow red point in the drawing marks where the slip would put you.",
        "When software reports “the marginal effect” of a logit, there are two common choices. The average marginal effect evaluates βp(1 − p) at each of the 500 people in the sample and averages: 0.110 on the seeded draw. The effect at the mean evaluates it once, at the average of 3.8 hours: 0.132. They differ because the slope of the curve is itself a curve: the average of the slopes is not the slope at the average. Neither is wrong, but they answer different questions, so a report should say which it is.",
      ],
      computes: `<p>The curve is <var>p</var>(<var>x</var>) = Λ(<var>a</var> + <var>bx</var>) with Λ(<var>z</var>) = 1/(1 + e<sup>−<var>z</var></sup>), <var>a</var> = −3 and <var>b</var> = 0.6, so the probability is one half at <var>x</var> = 5.</p>
<ul>
<li>Log-odds: ln(<var>p</var>/(1 − <var>p</var>)) = <var>a</var> + <var>bx</var>. Odds: <var>p</var>/(1 − <var>p</var>) = e<sup><var>a</var> + <var>bx</var></sup>.</li>
<li>Marginal effect: d<var>p</var>/d<var>x</var> = <var>b</var><var>p</var>(1 − <var>p</var>), the slope of the tangent drawn at the marker. It is largest, <var>b</var>/4, where <var>p</var> = 1/2.</li>
<li>Odds ratio for a step of Δ<var>x</var>: the odds are multiplied by e<sup><var>b</var>Δ<var>x</var></sup>. The new probability is the new odds divided by one plus the new odds. The slip multiplies the probability itself by e<sup><var>b</var>Δ<var>x</var></sup>.</li>
<li>Average marginal effect: (1/<var>n</var>) Σ <var>b</var><var>p</var>(<var>x</var><sub><var>i</var></sub>)(1 − <var>p</var>(<var>x</var><sub><var>i</var></sub>)) over the ${LOGIT_N} sampled hours. Effect at the mean: <var>b</var><var>p</var>(<var>x̄</var>)(1 − <var>p</var>(<var>x̄</var>)).</li>
</ul>
<p>The sample's hours are drawn from a log-normal distribution with the Kit's seeded generator, kept below 10 and rounded to a tenth of an hour; the ticks along the bottom of the drawing mark them. The curve's parameters are fixed, so the sample changes only the two average effects.</p>`,
    });

    const plot = createPlot({
      width: 640,
      height: 420,
      x: X_RANGE,
      y: [-0.04, 1.04],
      xLabel: "Weekly hours of study",
      yLabel: "Probability of passing",
      role: "group",
      label:
        "Logit curve of the probability of passing against hours of study, with a marker you can move along it.",
    });
    const helpId = nextId("logit-help");
    const help = el("p", {
      id: helpId,
      class: "figure-help",
      text: "Drag the marker along the curve, tap the drawing to move it there, or Tab to it and use the arrow keys: left and right move by 0.1 hours, Shift moves by 1, Home and End go to the ends.",
    });
    parts.drawing.append(plot.svg, help);

    const curvePoints = [];
    for (let k = 0; k <= 200; k++) {
      const x = X_RANGE[0] + ((X_RANGE[1] - X_RANGE[0]) * k) / 200;
      curvePoints.push([x, logitAt(x).p]);
    }
    plot.line(curvePoints, {
      style: "stroke: var(--analysis); stroke-width: 3",
    });
    plot.line(
      [
        [X_RANGE[0], 0.5],
        [X_RANGE[1], 0.5],
      ],
      { style: "stroke: var(--line); stroke-dasharray: 3 4" },
    );
    const rug = svgEl("g", { "aria-hidden": "true" });
    const meanMark = svgEl("g", { "aria-hidden": "true" });
    plot.layers.data.append(rug, meanMark);
    const tangent = svgEl("line", {
      style: "stroke: var(--accent); stroke-width: 2.5",
    });
    const stepLine = svgEl("polyline", {
      fill: "none",
      style: "stroke: var(--ink); stroke-width: 1.5; stroke-dasharray: 4 3",
    });
    const stepDot = svgEl("circle", {
      r: 5,
      style: "fill: var(--ink)",
    });
    const slipDot = svgEl("circle", {
      r: 6,
      style: "fill: none; stroke: var(--accent); stroke-width: 2.5",
    });
    const slipLabel = svgEl("text", {
      class: "plot-note",
      style:
        "fill: var(--accent); paint-order: stroke; stroke: #fff; stroke-width: 4px; stroke-linejoin: round",
    });
    const marker = svgEl(
      "g",
      {
        class: "drag-point",
        tabindex: "0",
        role: "slider",
        "aria-label": "Hours of study at the marker",
        "aria-valuemin": X_RANGE[0],
        "aria-valuemax": X_RANGE[1],
        "aria-describedby": helpId,
      },
      svgEl("circle", { r: 20, class: "drag-point-hit" }),
      svgEl("circle", { r: 8, class: "drag-point-dot" }),
    );
    marker.classList.add("is-selected");
    plot.layers.overlay.append(
      tangent,
      stepLine,
      stepDot,
      slipDot,
      slipLabel,
      marker,
    );

    let x = START_X;
    let dx = 1;
    let sample = logitSample(seed);
    let effects = marginalEffects(sample);
    let animation = null;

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
      readout("Hours of study", "x"),
      readout("Log-odds, −3 + 0.6 × hours", "logOdds"),
      readout("Odds, p/(1 − p)", "odds"),
      readout("Probability, p", "p"),
      readout("Marginal effect, 0.6 p(1 − p)", "me"),
    );
    const verdict = el("p", { class: "figure-verdict" });

    const scrub = scrubNumber({
      value: dx,
      min: 0.5,
      max: 5,
      step: 0.5,
      pixelsPerStep: 14,
      label: "Hours added in the odds-ratio panel",
      format: (v) => fmt(v, 1),
      onChange: (v) => {
        dx = v;
        render();
      },
    });
    const oddsHeadingId = nextId("odds-panel");
    const oddsPanel = el(
      "section",
      { class: "figure-odds-panel", "aria-labelledby": oddsHeadingId },
      el(
        "p",
        { id: oddsHeadingId, style: "margin: 0 0 6px; line-height: 1.5" },
        "Add ",
        scrub.node,
        " hours: the odds are multiplied by ",
        el("strong", { "data-odds": "factor" }),
        ".",
      ),
      el(
        "dl",
        { class: "figure-readouts" },
        readout("Odds", "oddsStep"),
        readout("Probability", "pStep"),
        readout("The slip: probability × the odds ratio", "slip"),
      ),
    );
    const effectsBox = el(
      "dl",
      { class: "figure-readouts" },
      readout(`Average marginal effect over the sample`, "ame"),
      readout("Marginal effect at the mean of x", "mem"),
    );
    const toMean = el("button", {
      type: "button",
      class: "figure-button",
      text: "Move the marker to the mean of x",
    });
    const draws = drawControls({
      seed,
      noun: "sample",
      onDraw: (newSeed) => {
        sample = logitSample(newSeed);
        effects = marginalEffects(sample);
        drawSample();
        render();
      },
    });
    parts.controls.append(
      readouts,
      verdict,
      oddsPanel,
      effectsBox,
      el("div", { class: "figure-buttons" }, toMean),
      draws.node,
    );
    parts.caption.innerHTML = `The logit curve of passing against hours of study. The marker sits at <span data-bind="x"></span> hours, where the probability is <span data-bind="p"></span> and the red tangent has slope <span data-bind="me"></span>. The black dot is where <span data-bind="dx"></span> more hours take you along the curve; the hollow red point is where multiplying the probability by the odds ratio would put you. Ticks along the bottom mark the ${LOGIT_N} sampled hours, and the triangle marks their mean, <span data-bind="xBar"></span> hours.`;
    const caption = liveCaption(parts.caption);
    const verdictLive = liveCaption(verdict, {
      announce: () => verdict.textContent,
    });

    function drawSample() {
      rug.textContent = "";
      const counts = new Map();
      for (const value of sample)
        counts.set(value, (counts.get(value) ?? 0) + 1);
      const tallest = Math.max(...counts.values());
      for (const [value, count] of counts)
        rug.append(
          svgEl("line", {
            x1: plot.x(value),
            x2: plot.x(value),
            y1: plot.y(-0.04),
            y2: plot.y(-0.04) - 4 - (14 * count) / tallest,
            style: "stroke: var(--muted); stroke-width: 1; opacity: 0.55",
          }),
        );
      meanMark.textContent = "";
      const px = plot.x(effects.xBar);
      const py = plot.y(-0.04);
      meanMark.append(
        svgEl("polygon", {
          points: `${px},${py - 2} ${px - 6},${py + 9} ${px + 6},${py + 9}`,
          style: "fill: var(--ink)",
        }),
      );
      const values = {
        ame: fmt(effects.ame, 3),
        mem: fmt(effects.mem, 3),
      };
      for (const span of effectsBox.querySelectorAll("[data-bind]"))
        span.textContent = values[span.dataset.bind];
    }

    function render() {
      const at = logitAt(x);
      marker.setAttribute(
        "transform",
        `translate(${plot.x(x)} ${plot.y(at.p)})`,
      );
      marker.setAttribute("aria-valuenow", fmt(x, 1));
      marker.setAttribute(
        "aria-valuetext",
        `${fmt(x, 1)} hours, probability ${fmt(at.p, 2)}, marginal effect ${fmt(at.me, 3)}`,
      );
      // The tangent, a little either side of the marker, kept inside 0–1.
      let left = Math.max(X_RANGE[0], x - 1.6);
      let right = Math.min(X_RANGE[1], x + 1.6);
      const line = (u) => at.p + at.me * (u - x);
      if (line(right) > 1.02) right = x + (1.02 - at.p) / at.me;
      if (line(left) < -0.02) left = x - (at.p + 0.02) / at.me;
      tangent.setAttribute("x1", plot.x(left));
      tangent.setAttribute("x2", plot.x(right));
      tangent.setAttribute("y1", plot.y(line(left)));
      tangent.setAttribute("y2", plot.y(line(right)));

      const step = oddsStep(x, dx);
      const x2 = x + dx;
      const shownX2 = Math.min(x2, X_RANGE[1]);
      const p2 = logitAt(shownX2).p;
      stepLine.setAttribute(
        "points",
        [
          [x, at.p],
          [shownX2, at.p],
          [shownX2, p2],
        ]
          .map(([u, v]) => `${plot.x(u)},${plot.y(v)}`)
          .join(" "),
      );
      stepDot.setAttribute("cx", plot.x(shownX2));
      stepDot.setAttribute("cy", plot.y(p2));
      const slipY = Math.min(step.slip, 1.04);
      slipDot.setAttribute("cx", plot.x(shownX2));
      slipDot.setAttribute("cy", plot.y(slipY));
      slipLabel.textContent =
        step.slip > 1
          ? `the slip: ${fmt(step.slip, 2)}, off the scale`
          : `the slip: ${fmt(step.slip, 2)}`;
      // Above the hollow point, or below it when it is pinned to the top.
      const nearEdge = shownX2 > 8.6;
      slipLabel.setAttribute("x", plot.x(shownX2) + (nearEdge ? 8 : 0));
      slipLabel.setAttribute("y", plot.y(slipY) + (step.slip > 1 ? 22 : -12));
      slipLabel.setAttribute("text-anchor", nearEdge ? "end" : "middle");

      const values = {
        x: fmt(x, 1),
        logOdds: fmt(at.logOdds, 2),
        odds: fmt(at.odds, 2),
        p: fmt(at.p, 2),
        me: fmt(at.me, 3),
        dx: fmt(dx, 1),
        xBar: fmt(effects.xBar, 1),
        oddsStep: `${fmt(step.oddsBefore, 2)} → ${fmt(step.oddsAfter, 2)}`,
        pStep: `${fmt(step.pBefore, 2)} → ${fmt(step.pAfter, 2)}`,
        slip:
          step.slip > 1
            ? `${fmt(step.slip, 2)}, not a probability`
            : fmt(step.slip, 2),
      };
      for (const span of parts.controls.querySelectorAll(
        ".figure-readouts [data-bind]",
      ))
        if (span.dataset.bind in values)
          span.textContent = values[span.dataset.bind];
      oddsPanel
        .querySelector('[data-odds="factor"]')
        .replaceChildren(
          "e",
          el("sup", { text: `0.6 × ${fmt(dx, 1)}` }),
          ` = ${fmt(step.factor, 2)}`,
        );
      caption.update(values);
      verdict.textContent = describe(at);
      verdictLive.update({});
    }

    function describe(at) {
      const where =
        Math.abs(at.p - 0.5) < 0.03
          ? "This is the steepest part of the curve, so the marginal effect is at its largest, β/4 = 0.15."
          : at.p < 0.5
            ? "Further up, the curve steepens until the probability reaches one half."
            : "Here the curve is flattening toward 1, so each hour buys less probability.";
      return `At ${fmt(x, 1)} hours the log-odds are ${fmt(at.logOdds, 2)}, the odds ${fmt(at.odds, 2)} and the probability ${fmt(at.p, 2)}. The marginal effect, the slope of the tangent, is ${fmt(at.me, 3)} per hour. ${where}`;
    }

    function setX(value) {
      x = round1(clamp(value, X_RANGE[0], X_RANGE[1]));
      render();
    }

    function stopAnimation() {
      if (animation) cancelAnimationFrame(animation);
      animation = null;
    }

    function glide(to) {
      return new Promise((resolve) => {
        stopAnimation();
        if (prefersReducedMotion()) {
          setX(to);
          resolve();
          return;
        }
        const from = x;
        const start = performance.now();
        const tick = (now) => {
          const t = Math.min(1, (now - start) / 800);
          const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
          setX(from + (to - from) * eased);
          if (t < 1) animation = requestAnimationFrame(tick);
          else {
            animation = null;
            setX(to);
            resolve();
          }
        };
        animation = requestAnimationFrame(tick);
      });
    }

    let drag = null;
    marker.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 && event.pointerType === "mouse") return;
      stopAnimation();
      marker.focus({ preventScroll: true });
      drag = { from: x, pointer: event.pointerId };
      try {
        marker.setPointerCapture(event.pointerId);
      } catch {
        // Without capture the drag still follows inside the drawing.
      }
      marker.classList.add("is-dragging");
      event.preventDefault();
      event.stopPropagation();
    });
    marker.addEventListener("pointermove", (event) => {
      if (!drag || event.pointerId !== drag.pointer) return;
      const at = plot.fromEvent(event);
      if (at) setX(at.x);
    });
    const release = () => {
      drag = null;
      marker.classList.remove("is-dragging");
    };
    marker.addEventListener("pointerup", release);
    marker.addEventListener("pointercancel", () => {
      if (drag) setX(drag.from);
      release();
    });
    const jump = (event) => {
      if (event.target.closest?.(".drag-point")) return;
      const at = plot.fromEvent(event);
      if (!at || at.x < X_RANGE[0] || at.x > X_RANGE[1]) return;
      stopAnimation();
      setX(at.x);
    };
    plot.svg.addEventListener("click", jump);
    marker.addEventListener("keydown", (event) => {
      const big = event.shiftKey ? 1 : 0.1;
      const moves = {
        ArrowRight: big,
        ArrowUp: big,
        ArrowLeft: -big,
        ArrowDown: -big,
        PageUp: 1,
        PageDown: -1,
      };
      if (event.key in moves) setX(x + moves[event.key]);
      else if (event.key === "Home") setX(X_RANGE[0]);
      else if (event.key === "End") setX(X_RANGE[1]);
      else return;
      stopAnimation();
      event.preventDefault();
    });
    toMean.addEventListener("click", () => glide(round1(effects.xBar)));

    drawSample();
    render();

    const prediction = predictReveal({
      question:
        "Where along the curve is the marginal effect of an extra hour, the slope βp(1 − p), largest?",
      choices: [
        {
          value: "middle",
          label: "Where the probability is one half.",
        },
        {
          value: "top",
          label: "Near the top, where the probability is highest.",
        },
        {
          value: "bottom",
          label: "Near the bottom, where the probability is lowest.",
        },
        {
          value: "same",
          label: "Nowhere in particular: it is 0.6 everywhere.",
        },
      ],
      gate: [parts.drawing, parts.controls],
      onCommit: async (guess) => {
        const ends = logitAt(X_RANGE[0]).me;
        await glide(5);
        const middle = logitAt(5);
        return {
          shows: `the marginal effect peaking at ${fmt(middle.me, 3)} = 0.6/4 where the probability is ${fmt(middle.p, 2)}, at 5 hours, and falling to ${fmt(ends, 3)} at 0 and at 10 hours`,
          correct: guess === "middle",
        };
      },
    });
    parts.predict.append(prediction.node);

    const unrepair = repairFocus(root);
    return {
      destroy() {
        stopAnimation();
        plot.svg.removeEventListener("click", jump);
        unrepair();
        caption.destroy();
        verdictLive.destroy();
        root.textContent = "";
      },
    };
  },
};

export default figure;
