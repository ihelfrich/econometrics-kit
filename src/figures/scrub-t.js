// Stage 1: a worked t statistic and confidence interval for a mean, with the
// estimate, the standard deviation, n and the confidence level written as
// numbers that can be scrubbed. Two pictures follow the arithmetic: the t
// distribution with its rejection region, and the interval on the scale of
// the data, beside the interval the normal would give.
import { criticalValue, tDensity, twoSidedP } from "./math.js";
import {
  clamp,
  createPlot,
  el,
  figureFrame,
  fmt,
  liveCaption,
  predictReveal,
  prefersReducedMotion,
  repairFocus,
  scrubNumber,
  svgEl,
} from "./support.js";

export const OPENING = Object.freeze({ estimate: 4, sd: 10, n: 16, level: 95 });
const T_RANGE = [-5, 5];

/**
 * Everything the worked example shows, from the four scrubbable inputs.
 * level is in percent. The interval uses t with n − 1 degrees of freedom;
 * the normal interval is computed beside it for contrast.
 */
export function workedT({ estimate, sd, n, level }) {
  const se = sd / Math.sqrt(n);
  const df = n - 1;
  const tCrit = criticalValue(level / 100, df);
  const zCrit = criticalValue(level / 100);
  const t = estimate / se;
  return {
    estimate,
    sd,
    n,
    level,
    se,
    df,
    t,
    tCrit,
    zCrit,
    p: twoSidedP(t, df),
    lower: estimate - tCrit * se,
    upper: estimate + tCrit * se,
    zLower: estimate - zCrit * se,
    zUpper: estimate + zCrit * se,
    excludesZero: Math.abs(t) > tCrit,
    /** How much narrower the normal interval is, as a share of the t one. */
    zShortfall: 1 - zCrit / tCrit,
  };
}

const interval = (lo, hi, digits = 2) =>
  `[${fmt(lo, digits)}, ${fmt(hi, digits)}]`;
const levelText = (level) => fmt(level, Number.isInteger(level) ? 0 : 1);
const pText = (p) => (p < 0.001 ? "below 0.001" : fmt(p, 3));

const figure = {
  id: "scrub-t",
  title: "A t statistic you can push on",
  stage: 1,
  summary:
    "Scrub the estimate, the standard deviation, n and the confidence level in a worked t statistic and interval, and watch the verdict and the picture follow.",
  mount(root) {
    const opening = workedT(OPENING);
    const parts = figureFrame(root, {
      id: figure.id,
      title: figure.title,
      notice: [
        `The colored numbers in the worked example can be dragged sideways, or focused and moved with the arrow keys. As it opens, a mean change of 4.0 hours with a standard deviation of 10.0 in 16 workers gives a standard error of 2.50 and t = 1.60. The 95 percent interval, ${interval(opening.lower, opening.upper)}, includes zero, and the two-sided p-value is ${fmt(opening.p, 3)}. The two statements always agree: a 95 percent interval excludes zero exactly when the test rejects at the 5 percent level.`,
        "Scrub n and watch two numbers that are easy to confuse. The standard deviation stays at 10.0, because it describes how much individual workers' changes differ, and more workers do not make them differ less. The standard error falls with √n, because it describes how much the mean would move from one sample of workers to another. Quadrupling n halves the standard error, and at n = 64 the interval is [1.50, 6.50], clear of zero.",
        "At small n the critical value comes from the t distribution, not the normal's 1.96. With 16 workers the t on 15 degrees of freedom puts it at 2.131, and the normal interval would be 8 percent too narrow. The dashed curve in the picture is the normal; the solid one is the t, with heavier tails. By n = 100 the two critical values differ by about 1 percent, so the choice matters in small samples and hardly at all in large ones.",
      ],
      computes: `<p>For a sample of <var>n</var> values with mean <var>x̄</var> and standard deviation <var>s</var>:</p>
<ul>
<li>Standard error of the mean: SE = <var>s</var> / √<var>n</var>.</li>
<li>Test statistic for a mean of zero: <var>t</var> = <var>x̄</var> / SE, compared with a <var>t</var> distribution on <var>n</var> − 1 degrees of freedom.</li>
<li>Critical value at level 1 − α: <var>t</var>* is the 1 − α/2 quantile of that <var>t</var>; <var>z</var>* is the same quantile of the standard normal.</li>
<li>Interval: <var>x̄</var> ± <var>t</var>* × SE. The normal interval swaps in <var>z</var>*.</li>
<li>Two-sided p-value: 2 × P(<var>T</var> &gt; |<var>t</var>|) for <var>T</var> with <var>n</var> − 1 degrees of freedom. The interval excludes zero exactly when this is below α.</li>
</ul>
<p>The shaded tails of the picture hold probability α between them; the vertical line is the observed <var>t</var>. The t-based calculation assumes the changes are roughly normal or <var>n</var> is large enough for the central limit theorem to carry the mean.</p>`,
    });

    let state = { ...OPENING };
    let animation = null;

    // The worked example, with scrubbable inputs and bound results.
    const bind = (key) =>
      el("span", { "data-bind": key, style: "white-space: nowrap;" });
    const scrubs = {
      n: scrubNumber({
        value: OPENING.n,
        min: 2,
        max: 1000,
        step: 1,
        pixelsPerStep: 4,
        label: "Sample size n",
        format: (v) => String(v),
        onChange: (v) => update({ n: v }),
      }),
      estimate: scrubNumber({
        value: OPENING.estimate,
        min: -30,
        max: 30,
        step: 0.1,
        label: "Mean change, in hours",
        format: (v) => fmt(v, 1),
        onChange: (v) => update({ estimate: v }),
      }),
      sd: scrubNumber({
        value: OPENING.sd,
        min: 0.5,
        max: 40,
        step: 0.1,
        label: "Standard deviation of the changes, in hours",
        format: (v) => fmt(v, 1),
        onChange: (v) => update({ sd: v }),
      }),
      level: scrubNumber({
        value: OPENING.level,
        min: 50,
        max: 99.5,
        step: 0.5,
        pixelsPerStep: 8,
        label: "Confidence level, in percent",
        format: levelText,
        onChange: (v) => update({ level: v }),
      }),
    };
    const worked = el(
      "div",
      { class: "figure-worked", style: "line-height: 1.9; font-size: 15px;" },
      el(
        "p",
        { style: "margin: 0 0 10px;" },
        "In a sample of ",
        scrubs.n.node,
        " workers, the mean change in weekly hours after a schedule change was ",
        scrubs.estimate.node,
        " hours, and the individual changes had a standard deviation of ",
        scrubs.sd.node,
        " hours. Is the mean change distinguishable from zero at the ",
        scrubs.level.node,
        " percent level?",
      ),
      el(
        "p",
        { style: "margin: 0; font-family: var(--mono); font-size: 13px;" },
        "SE = s / √n = ",
        bind("sd"),
        " / √",
        bind("n"),
        " = ",
        bind("se"),
      ),
      el(
        "p",
        { style: "margin: 0; font-family: var(--mono); font-size: 13px;" },
        "t = x̄ / SE = ",
        bind("estimate"),
        " / ",
        bind("se"),
        " = ",
        bind("t"),
        ", on n − 1 = ",
        bind("df"),
        " degrees of freedom",
      ),
      el(
        "p",
        {
          style: "margin: 0 0 6px; font-family: var(--mono); font-size: 13px;",
        },
        bind("level"),
        "% interval = x̄ ± t* × SE = ",
        bind("estimate"),
        " ± ",
        bind("tCrit"),
        " × ",
        bind("se"),
        " = ",
        bind("interval"),
      ),
    );
    const help = el("p", {
      class: "figure-help",
      text: "Drag a colored number sideways, or Tab to it and use the arrow keys; Shift moves ten steps, Home and End go to the limits.",
    });

    // The t distribution with its rejection region.
    const tPlot = createPlot({
      width: 640,
      height: 250,
      x: T_RANGE,
      y: [0, 0.45],
      xLabel: "t",
      yLabel: "Density",
      label: "",
      yTickFormat: (v) => fmt(v, 1),
    });
    // The interval on the scale of the data, t above and normal below.
    const strip = createPlot({
      width: 640,
      height: 120,
      margin: { top: 10, right: 18, bottom: 40, left: 56 },
      x: [-5, 15],
      y: [0, 3],
      xLabel: "Mean change in weekly hours",
      label: "",
      yTickFormat: () => "",
    });
    parts.drawing.append(worked, help, tPlot.svg, strip.svg);

    // Readouts, verdict and the z contrast.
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
      readout("Standard deviation, s", "sd"),
      readout("Standard error, s/√n", "se"),
      readout("t critical value", "tCritLabel"),
      readout("Normal critical value", "zCrit"),
      readout("Two-sided p-value", "p"),
    );
    const verdict = el("p", { class: "figure-verdict" });
    const contrast = el("p", { class: "figure-progress" });
    const resetButton = el("button", {
      type: "button",
      class: "figure-button",
      text: "Back to the opening numbers",
    });
    parts.controls.append(
      readouts,
      verdict,
      contrast,
      el("div", { class: "figure-buttons" }, resetButton),
    );
    parts.caption.innerHTML = `Above, the t distribution on <span data-bind="df"></span> degrees of freedom (solid) and the standard normal (dashed); the shaded tails hold <span data-bind="alpha"></span> percent between them, and the vertical line marks t = <span data-bind="t"></span>. Below, the <span data-bind="level"></span> percent interval on the scale of the data, from t and from the normal, with zero marked.`;
    const caption = liveCaption(parts.caption);
    const verdictLive = liveCaption(verdict, {
      announce: () => `${verdict.textContent} ${contrast.textContent}`,
    });

    function drawT(w) {
      tPlot.clear("data");
      tPlot.clear("overlay");
      const df = w.df;
      const curve = [];
      const normal = [];
      for (let i = 0; i <= 200; i++) {
        const t = T_RANGE[0] + ((T_RANGE[1] - T_RANGE[0]) * i) / 200;
        curve.push([t, tDensity(t, df)]);
        normal.push([t, tDensity(t)]);
      }
      const tail = (from, to) => {
        const pts = [];
        for (let i = 0; i <= 60; i++) {
          const t = from + ((to - from) * i) / 60;
          pts.push([t, 0, tDensity(t, df)]);
        }
        return pts;
      };
      if (w.tCrit < T_RANGE[1]) {
        tPlot.band(tail(w.tCrit, T_RANGE[1]), {
          style: "fill: var(--accent); opacity: 0.35;",
        });
        tPlot.band(tail(T_RANGE[0], -w.tCrit), {
          style: "fill: var(--accent); opacity: 0.35;",
        });
      }
      tPlot.line(normal, {
        style:
          "stroke: var(--muted); stroke-width: 1.5; stroke-dasharray: 5 4;",
      });
      tPlot.line(curve, { style: "stroke: var(--ink); stroke-width: 2;" });
      const shown = clamp(w.t, T_RANGE[0], T_RANGE[1]);
      const off = shown !== w.t;
      tPlot.line(
        [
          [shown, 0],
          [shown, 0.42],
        ],
        {
          style: "stroke: var(--analysis); stroke-width: 2.5;",
          layer: "overlay",
        },
      );
      const right = shown > 2.5;
      tPlot.text(
        shown + (right ? -0.12 : 0.12),
        0.4,
        `t = ${fmt(w.t, 2)}${off ? " (off the scale)" : ""}`,
        {
          class: "plot-note",
          "text-anchor": right ? "end" : "start",
        },
      );
      tPlot.text(T_RANGE[1] - 0.1, 0.07, `±${fmt(w.tCrit, 3)}`, {
        class: "plot-note",
        "text-anchor": "end",
      });
      tPlot.setLabel(
        `The t distribution on ${df} degrees of freedom with its rejection region beyond ±${fmt(w.tCrit, 3)}; the observed t is ${fmt(w.t, 2)}.`,
      );
    }

    function drawStrip(w) {
      const lo = Math.min(0, w.lower, w.zLower);
      const hi = Math.max(0, w.upper, w.zUpper);
      const pad = (hi - lo) * 0.08 || 1;
      strip.setDomains([lo - pad, hi + pad], [0, 3]);
      // Keep the strip's grid to the vertical lines.
      for (const line of strip.layers.grid.querySelectorAll(".grid-line"))
        if (line.getAttribute("y1") === line.getAttribute("y2")) line.remove();
      strip.clear("data");
      strip.clear("overlay");
      strip.line(
        [
          [0, 0],
          [0, 3],
        ],
        { class: "mean-line", layer: "overlay" },
      );
      strip.line(
        [
          [w.lower, 2],
          [w.upper, 2],
        ],
        {
          style: `stroke: ${w.excludesZero ? "var(--analysis)" : "var(--accent)"}; stroke-width: 7;`,
        },
      );
      strip.line(
        [
          [w.zLower, 0.9],
          [w.zUpper, 0.9],
        ],
        { style: "stroke: var(--muted); stroke-width: 3;" },
      );
      strip.point(w.estimate, 2, { r: 5, style: "fill: var(--ink);" });
      strip.point(w.estimate, 0.9, { r: 3.5, style: "fill: var(--muted);" });
      const [x0] = strip.x.range;
      for (const [row, text] of [
        [2, "t"],
        [0.9, "z"],
      ])
        strip.layers.overlay.append(
          svgEl("text", {
            x: x0 - 10,
            y: strip.y(row) + 4,
            class: "axis-label",
            "text-anchor": "end",
            text,
          }),
        );
      strip.setLabel(
        `The ${levelText(w.level)} percent interval from t, ${interval(w.lower, w.upper)}, and from the normal, ${interval(w.zLower, w.zUpper)}, with zero marked.`,
      );
    }

    function update(change = {}) {
      state = { ...state, ...change };
      const w = workedT(state);
      const alpha = 100 - w.level;
      const values = {
        sd: fmt(w.sd, 1),
        n: String(w.n),
        se: fmt(w.se, 2),
        estimate: fmt(w.estimate, 1),
        t: fmt(w.t, 2),
        df: String(w.df),
        level: levelText(w.level),
        tCrit: fmt(w.tCrit, 3),
        tCritLabel: `${fmt(w.tCrit, 3)} (${w.df} df)`,
        zCrit: fmt(w.zCrit, 3),
        p: pText(w.p),
        interval: interval(w.lower, w.upper),
        alpha: fmt(alpha, Number.isInteger(alpha) ? 0 : 1),
      };
      for (const span of root.querySelectorAll(
        ".figure-worked [data-bind], .figure-readouts [data-bind]",
      ))
        span.textContent = values[span.dataset.bind];
      caption.update(values);
      const alphaText = `${values.alpha} percent`;
      verdict.textContent = w.excludesZero
        ? `The ${values.level} percent interval, ${values.interval}, excludes zero, so the data reject no change at the ${alphaText} level; the two-sided p-value is ${values.p}.`
        : `The ${values.level} percent interval, ${values.interval}, includes zero, so the data cannot rule out no change at the ${alphaText} level; the two-sided p-value is ${values.p}.`;
      const shortfall = 100 * w.zShortfall;
      contrast.textContent = `With the normal's ${values.zCrit} in place of t's ${values.tCrit}, the interval would be ${interval(w.zLower, w.zUpper)}, ${shortfall < 0.05 ? "almost exactly as wide" : `${fmt(shortfall, 1)} percent narrower`}.`;
      verdictLive.update({});
      drawT(w);
      drawStrip(w);
      return w;
    }

    function stopAnimation() {
      if (animation) cancelAnimationFrame(animation);
      animation = null;
    }

    function setAll(values) {
      for (const [key, value] of Object.entries(values))
        scrubs[key].set(value, { silent: true });
      return update(values);
    }

    /** Move n smoothly to a target and resolve when it arrives. */
    function glideN(to) {
      return new Promise((resolve) => {
        stopAnimation();
        const from = state.n;
        if (prefersReducedMotion() || from === to) {
          resolve(setAll({ n: to }));
          return;
        }
        const start = performance.now();
        const tick = (now) => {
          const k = Math.min(1, (now - start) / 900);
          const eased = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
          const w = setAll({ n: Math.round(from + (to - from) * eased) });
          if (k < 1) animation = requestAnimationFrame(tick);
          else {
            animation = null;
            resolve(w);
          }
        };
        animation = requestAnimationFrame(tick);
      });
    }

    resetButton.addEventListener("click", () => {
      stopAnimation();
      setAll({ ...OPENING });
    });

    update();

    const prediction = predictReveal({
      question:
        "Suppose n quadruples, from 16 to 64 workers, with the same mean change and the same standard deviation. What happens to the 95 percent interval?",
      choices: [
        { value: "quarter", label: "It becomes a quarter as wide." },
        { value: "half", label: "It becomes about half as wide." },
        { value: "little", label: "It narrows, but by much less than half." },
        {
          value: "same",
          label:
            "It stays as wide, because the standard deviation is unchanged.",
        },
      ],
      gate: [worked, parts.controls],
      onCommit: async (guess) => {
        const before = setAll({ ...OPENING });
        const after = await glideN(OPENING.n * 4);
        const ratio =
          (after.upper - after.lower) / (before.upper - before.lower);
        return {
          shows: `the interval narrowing from ${interval(before.lower, before.upper)} to ${interval(after.lower, after.upper)}, ${fmt(ratio, 2)} times as wide: the standard error halves, from ${fmt(before.se, 2)} to ${fmt(after.se, 2)}, and the t critical value also falls, from ${fmt(before.tCrit, 3)} to ${fmt(after.tCrit, 3)}, while the standard deviation stays ${fmt(after.sd, 1)}`,
          correct: guess === "half",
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
