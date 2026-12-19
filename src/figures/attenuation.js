// Stage 4: measurement error and attenuation. A seeded scatter of y on a
// regressor measured with noise, the true line and the fitted line. A slider
// sets the noise variance; toggles move the noise to y and flip the sign of
// the true slope, so the learner sees that the bias is toward zero.
import { normalStream, olsFit, seededRandom } from "./math.js";
import {
  clamp,
  createPlot,
  drawControls,
  el,
  figureFrame,
  fmt,
  guardTouchSliders,
  liveCaption,
  predictReveal,
  repairFocus,
  sliderRow,
  svgEl,
} from "./support.js";

export const ATTENUATION_SEED = 2023;
export const ATTENUATION_N = 200;
export const TRUE_SLOPE = 2;
export const TRUE_INTERCEPT = 1;
export const SIGNAL_VARIANCE = 1;
export const ERROR_SD = 1;
const X_RANGE = [-7, 7];
const Y_RANGE = [-9, 11];
const MAX_NOISE = 3;

/**
 * The reliability ratio λ = var(x*) / (var(x*) + var(u)): the share of the
 * measured regressor's variance that is signal.
 */
export function reliability(noiseVariance, signalVariance = SIGNAL_VARIANCE) {
  return signalVariance / (signalVariance + noiseVariance);
}

/**
 * The seeded ingredients of one scatter: the true regressor x*, the
 * equation error e and a standard normal z that becomes the measurement
 * noise once scaled. Keeping z fixed lets the slider move the noise
 * smoothly instead of redrawing it.
 */
export function attenuationDraw(seed, n = ATTENUATION_N) {
  const normal = normalStream(seededRandom(seed));
  const xStar = [];
  const e = [];
  const z = [];
  for (let i = 0; i < n; i++) {
    xStar.push(Math.sqrt(SIGNAL_VARIANCE) * normal());
    e.push(ERROR_SD * normal());
    z.push(normal());
  }
  return { xStar, e, z };
}

/**
 * The data the learner sees: y = 1 + βx* + e, with noise of the given
 * variance added either to x (the regressor we observe is x* + u) or to y.
 * sign flips the true slope between +2 and −2.
 */
export function attenuationData(
  draw,
  { noiseVariance = 0, where = "x", sign = 1 } = {},
) {
  const slope = sign * TRUE_SLOPE;
  const scale = Math.sqrt(noiseVariance);
  const xs = [];
  const ys = [];
  for (let i = 0; i < draw.xStar.length; i++) {
    const y = TRUE_INTERCEPT + slope * draw.xStar[i] + draw.e[i];
    if (where === "x") {
      xs.push(draw.xStar[i] + scale * draw.z[i]);
      ys.push(y);
    } else {
      xs.push(draw.xStar[i]);
      ys.push(y + scale * draw.z[i]);
    }
  }
  return { xs, ys, slope, intercept: TRUE_INTERCEPT };
}

/** The fit the figure reports for one setting. */
export function attenuationFit(draw, setting) {
  const data = attenuationData(draw, setting);
  const fit = olsFit(data.xs, data.ys);
  const lambda =
    setting.where === "y" ? 1 : reliability(setting.noiseVariance ?? 0);
  return {
    data,
    fit,
    lambda,
    limit: lambda * data.slope,
    residualSD: Math.sqrt(fit.s2),
  };
}

/** Mark a toggle button as pressed or not, for the eye as well as the ear. */
function setPressed(button, on) {
  button.setAttribute("aria-pressed", String(on));
  button.style.background = on ? "var(--ink)" : "";
  button.style.color = on ? "#fff" : "";
}

const figure = {
  id: "attenuation",
  title: "Measurement error and attenuation",
  stage: 4,
  summary:
    "Add noise to a measured regressor and watch the estimated slope shrink toward zero by the reliability ratio.",
  mount(root, { seed = ATTENUATION_SEED } = {}) {
    const parts = figureFrame(root, {
      id: figure.id,
      title: figure.title,
      notice: [
        "Think of x* as something we care about but never see exactly, such as a household's permanent income, and of x as what the survey records: permanent income plus this year's luck. On the seeded draw, with x measured perfectly, least squares finds a slope of 2.00 against a true 2. Add noise with the same variance as the signal and the slope falls to 0.99. Half of the variation in the measured x is now noise that has nothing to do with y, and least squares averages over both halves, so the slope is cut roughly in half. The reliability ratio λ = var(x*)/(var(x*) + var(u)) is the share that is signal, and in large samples the slope settles at λβ.",
        "Making the true slope negative shows which way the bias runs. With the same noise the estimate is −0.99, so it has risen from −2 toward zero: the bias is toward zero, not downward, and in large samples a noisy measure makes a real effect look smaller but cannot flip its sign. Putting the same noise in y instead leaves the slope at 1.98, because noise in the outcome is just more error in the equation. What changes is the scatter around the line. Its standard deviation grows from 0.99 to 1.38, close to the √2 that one more unit of variance predicts, and the standard error of the slope grows with it.",
      ],
      computes: `<p>Each of the ${ATTENUATION_N} points has a true regressor <var>x</var>* drawn from a standard normal, so var(<var>x</var>*) = 1, and an outcome <var>y</var> = 1 + β<var>x</var>* + <var>e</var>, with β = 2 (or −2) and <var>e</var> standard normal.</p>
<ul>
<li>Noise in <var>x</var>: the regressor we observe is <var>x</var> = <var>x</var>* + <var>u</var>, with <var>u</var> normal, mean zero, variance σ²<sub><var>u</var></sub> set by the slider and independent of everything else.</li>
<li>The fitted line is least squares of <var>y</var> on a constant and the observed <var>x</var>. Its slope converges to cov(<var>x</var>, <var>y</var>)/var(<var>x</var>) = β·var(<var>x</var>*)/(var(<var>x</var>*) + σ²<sub><var>u</var></sub>) = λβ.</li>
<li>Noise in <var>y</var>: the same noise is added to <var>y</var> and <var>x</var> = <var>x</var>* is observed exactly. The slope still converges to β; the residual variance grows from var(<var>e</var>) to var(<var>e</var>) + σ²<sub><var>u</var></sub>.</li>
<li>The shaded band is the fitted line plus and minus one residual standard deviation, √(Σ<var>e</var>̂²/(<var>n</var> − 2)).</li>
</ul>
<p>The noise is one seeded standard normal per point, scaled by σ<sub><var>u</var></sub>, so moving the slider stretches the same noise rather than drawing new noise. The draws come from the Kit's seeded generator.</p>`,
    });

    const plot = createPlot({
      width: 640,
      height: 430,
      x: X_RANGE,
      y: Y_RANGE,
      xLabel: "Observed x",
      yLabel: "Observed y",
      label:
        "Scatter of y against the observed x, with the true line and the least-squares line",
    });
    parts.drawing.append(plot.svg);
    const band = svgEl("polygon", { class: "spread-band" });
    const pointLayer = svgEl("g", { "aria-hidden": "true" });
    const trueLine = svgEl("line", {
      style:
        "stroke: var(--ink); stroke-width: 2; stroke-dasharray: 7 5; opacity: 0.8",
    });
    const fitLine = svgEl("line", { class: "fit-line" });
    plot.layers.data.append(band, pointLayer, trueLine, fitLine);
    // A legend in the top corner the lines leave empty: left when the slope
    // is positive, right when it is negative.
    const legendGroup = svgEl("g", { "aria-hidden": "true" });
    plot.layers.overlay.append(legendGroup);
    const legend = (y, style, text) => {
      const px = plot.x(X_RANGE[0]) + 12;
      const py = plot.y(Y_RANGE[1]) + y;
      legendGroup.append(
        svgEl("line", { x1: px, x2: px + 30, y1: py, y2: py, style }),
        svgEl("text", { x: px + 38, y: py + 4, class: "plot-note", text }),
      );
    };
    legend(
      14,
      "stroke: var(--ink); stroke-width: 2; stroke-dasharray: 7 5",
      "true line",
    );
    legend(34, "stroke: var(--accent); stroke-width: 2.5", "fitted line");

    let draw = attenuationDraw(seed);
    let noiseVariance = 0;
    let where = "x";
    let sign = 1;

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
      readout("Reliability ratio λ", "lambda"),
      readout("λβ, where the slope settles", "limit"),
      readout("Fitted slope", "slope"),
      readout("True slope β", "beta"),
      readout("Residual SD", "resid"),
    );
    const verdict = el("p", { class: "figure-verdict" });
    const slider = sliderRow({
      label: "Noise variance",
      min: 0,
      max: MAX_NOISE,
      step: 0.05,
      value: 0,
      format: (v) => fmt(v, 2),
      describe: (v) =>
        `noise variance ${fmt(v, 2)}, against a signal variance of 1`,
      onInput: (v) => {
        noiseVariance = v;
        render();
      },
    });
    const toggle = (text, pressed) =>
      el("button", {
        type: "button",
        class: "figure-button",
        "aria-pressed": String(pressed),
        text,
      });
    const inX = toggle("Noise in x", true);
    const inY = toggle("Noise in y", false);
    const negative = toggle("Make the true slope negative", false);
    const whereGroup = el(
      "div",
      {
        class: "figure-buttons",
        role: "group",
        "aria-label": "Where the measurement noise goes",
      },
      inX,
      inY,
    );
    const draws = drawControls({
      seed,
      noun: "scatter",
      onDraw: (newSeed) => {
        draw = attenuationDraw(newSeed);
        render();
      },
    });
    parts.controls.append(
      slider.row,
      whereGroup,
      el("div", { class: "figure-buttons" }, negative),
      readouts,
      verdict,
      draws.node,
    );
    parts.caption.innerHTML = `Two hundred points with <span data-bind="where"></span>. The dashed line is the truth, slope <span data-bind="beta"></span>; the solid line is least squares, slope <span data-bind="slope"></span>; the band marks one residual standard deviation, <span data-bind="resid"></span>, either side of it.`;
    const caption = liveCaption(parts.caption);
    const verdictLive = liveCaption(verdict, {
      announce: () => verdict.textContent,
    });

    function setLine(node, intercept, slope) {
      // Clip the line to the plotting window so a steep line stays inside.
      const [x0, x1] = X_RANGE;
      const [y0, y1] = Y_RANGE;
      const at = (x) => intercept + slope * x;
      let a = x0;
      let b = x1;
      if (slope !== 0) {
        const xs = [(y0 - intercept) / slope, (y1 - intercept) / slope].sort(
          (p, q) => p - q,
        );
        a = Math.max(a, xs[0]);
        b = Math.min(b, xs[1]);
      }
      node.setAttribute("x1", plot.x(a));
      node.setAttribute("x2", plot.x(b));
      node.setAttribute("y1", plot.y(at(a)));
      node.setAttribute("y2", plot.y(at(b)));
    }

    function render() {
      const result = attenuationFit(draw, { noiseVariance, where, sign });
      const { data, fit, lambda, limit, residualSD } = result;
      pointLayer.textContent = "";
      for (let i = 0; i < data.xs.length; i++) {
        pointLayer.append(
          svgEl("circle", {
            cx: plot.x(clamp(data.xs[i], X_RANGE[0], X_RANGE[1])),
            cy: plot.y(clamp(data.ys[i], Y_RANGE[0], Y_RANGE[1])),
            r: 3,
            style: "fill: var(--analysis); opacity: 0.5",
          }),
        );
      }
      const steps = 24;
      const bandPoints = [];
      for (let k = 0; k <= steps; k++) {
        const x = X_RANGE[0] + ((X_RANGE[1] - X_RANGE[0]) * k) / steps;
        const y = fit.intercept + fit.slope * x;
        bandPoints.push([x, y - residualSD, y + residualSD]);
      }
      band.setAttribute(
        "points",
        [
          ...bandPoints.map(
            ([x, , hi]) =>
              `${plot.x(x)},${plot.y(clamp(hi, Y_RANGE[0], Y_RANGE[1]))}`,
          ),
          ...bandPoints
            .slice()
            .reverse()
            .map(
              ([x, lo]) =>
                `${plot.x(x)},${plot.y(clamp(lo, Y_RANGE[0], Y_RANGE[1]))}`,
            ),
        ].join(" "),
      );
      setLine(trueLine, data.intercept, data.slope);
      setLine(fitLine, fit.intercept, fit.slope);
      const values = {
        lambda: fmt(lambda, 2),
        limit: fmt(limit, 2),
        slope: fmt(fit.slope, 2),
        beta: fmt(data.slope, 2),
        resid: fmt(residualSD, 2),
        where:
          noiseVariance === 0
            ? "no measurement noise"
            : `noise of variance ${fmt(noiseVariance, 2)} in ${where}`,
      };
      for (const span of readouts.querySelectorAll("[data-bind]"))
        span.textContent = values[span.dataset.bind];
      caption.update(values);
      verdict.textContent = describe(result);
      verdictLive.update({});
      setPressed(inX, where === "x");
      setPressed(inY, where === "y");
      setPressed(negative, sign < 0);
      legendGroup.setAttribute(
        "transform",
        sign < 0
          ? `translate(${plot.x(X_RANGE[1]) - plot.x(X_RANGE[0]) - 130} 0)`
          : "",
      );
      return result;
    }

    function describe({ fit, lambda, limit, data, residualSD }) {
      const b = fmt(fit.slope, 2);
      const beta = fmt(data.slope, 2);
      if (noiseVariance === 0)
        return `With x measured without error, least squares finds a slope of ${b} against a true ${beta}.`;
      if (where === "y")
        return `Noise of variance ${fmt(noiseVariance, 2)} in y leaves the slope at ${b}, close to the true ${beta}. What grows is the scatter: the residual standard deviation is ${fmt(residualSD, 2)}.`;
      const toward =
        sign < 0
          ? ` The estimate rose from ${beta} toward zero: the bias is toward zero, not downward.`
          : "";
      return `Noise of variance ${fmt(noiseVariance, 2)} in x makes the reliability ratio ${fmt(lambda, 2)}, so the slope should settle near ${fmt(lambda, 2)} × ${beta} = ${fmt(limit, 2)}. Least squares finds ${b}.${toward}`;
    }

    inX.addEventListener("click", () => {
      where = "x";
      render();
    });
    inY.addEventListener("click", () => {
      where = "y";
      render();
    });
    negative.addEventListener("click", () => {
      sign = -sign;
      render();
    });

    render();

    const prediction = predictReveal({
      question:
        "The true slope is 2 and the true regressor has variance 1. If the measurement noise in x also has variance 1, what slope will least squares report?",
      kind: "number",
      number: {
        label: "Predicted slope",
        min: -6,
        max: 6,
        step: 0.01,
      },
      gate: [parts.controls],
      onCommit: (guess) => {
        where = "x";
        sign = 1;
        noiseVariance = 1;
        slider.set(1, { silent: true });
        const result = render();
        return {
          shows: `a fitted slope of ${fmt(result.fit.slope, 2)}: with λ = ${fmt(result.lambda, 2)}, the slope settles near ${fmt(result.lambda, 2)} × 2 = ${fmt(result.limit, 2)}, half the true slope`,
          correct: Math.abs(guess - result.limit) <= 0.2,
        };
      },
    });
    parts.predict.append(prediction.node);

    const unguard = guardTouchSliders(root);
    const unrepair = repairFocus(root);
    return {
      destroy() {
        unguard();
        unrepair();
        caption.destroy();
        verdictLive.destroy();
        root.textContent = "";
      },
    };
  },
};

export default figure;
