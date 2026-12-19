// Stage 5: the regressions behind difference-in-differences and a regression
// discontinuity, drawn. Two views, toggled. In the first, each coefficient of
// y = a + b·treat + c·post + d·treat×post labels its piece of a two-by-two
// picture, and a slider adds a differential pre-trend that the estimate
// mistakes for an effect. In the second, separate lines either side of a
// cutoff estimate the jump; a bandwidth slider and a curved truth show the
// cost of fitting straight lines too far from the cutoff.
import { mean, normalStream, olsFit, seededRandom } from "./math.js";
import {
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

export const DID_RD_SEED = 2052;
export const DID_EFFECT = 2;
export const DID_CELL_N = 40;
export const RD_EFFECT = 1;
export const RD_N = 400;
export const RD_NOISE_SD = 0.5;
const PERIODS = { earlier: -1, before: 0, after: 1 };
const GROUP_BASE = { control: 10, treated: 12 };
const COMMON_TREND = 1;

// ------------------------------------------------- difference-in-differences

/**
 * The seeded noise for every unit: DID_CELL_N per group and period, with a
 * horizontal jitter for drawing. The means are added later, so the slider
 * can change the trend without redrawing the noise.
 */
export function didDraw(seed, n = DID_CELL_N) {
  const random = seededRandom(seed);
  const normal = normalStream(random);
  const draw = {};
  for (const group of ["control", "treated"]) {
    draw[group] = {};
    for (const period of Object.keys(PERIODS))
      draw[group][period] = Array.from({ length: n }, () => ({
        noise: normal(),
        jitter: (random() - 0.5) * 0.22,
      }));
  }
  return draw;
}

/**
 * The population mean of each cell. The control group rises by 1 a period.
 * The treated group starts 2 higher and rises by 1 + δ a period, where δ is
 * the differential trend; after treatment it also gains the true effect, 2.
 */
export function didMeans(delta = 0) {
  const trend = { control: COMMON_TREND, treated: COMMON_TREND + delta };
  const out = {};
  for (const group of ["control", "treated"]) {
    out[group] = {};
    for (const [period, t] of Object.entries(PERIODS))
      out[group][period] =
        GROUP_BASE[group] +
        trend[group] * t +
        (group === "treated" && period === "after" ? DID_EFFECT : 0);
  }
  return out;
}

/** Every unit's outcome, by group and period. */
export function didOutcomes(draw, delta = 0) {
  const means = didMeans(delta);
  const out = {};
  for (const group of ["control", "treated"]) {
    out[group] = {};
    for (const period of Object.keys(PERIODS))
      out[group][period] = draw[group][period].map(
        (unit) => means[group][period] + unit.noise,
      );
  }
  return out;
}

/**
 * Least squares of y on a constant, treat, post and treat×post, using the
 * before and after periods only. The model is saturated, so the coefficients
 * are differences of the four cell means.
 */
export function didRegression(outcomes) {
  const cell = (group, period) => mean(outcomes[group][period]);
  const c0 = cell("control", "before");
  const c1 = cell("control", "after");
  const t0 = cell("treated", "before");
  const t1 = cell("treated", "after");
  return {
    a: c0,
    b: t0 - c0,
    c: c1 - c0,
    d: t1 - t0 - (c1 - c0),
    cells: { c0, c1, t0, t1 },
    earlier: {
      control: cell("control", "earlier"),
      treated: cell("treated", "earlier"),
    },
  };
}

// ------------------------------------------------------- the discontinuity

/** The seeded running variable, uniform on [−1, 1], and the noise. */
export function rdDraw(seed, n = RD_N) {
  const random = seededRandom(seed);
  const normal = normalStream(random);
  return Array.from({ length: n }, () => ({
    r: Math.round((2 * random() - 1) * 1000) / 1000,
    noise: RD_NOISE_SD * normal(),
  }));
}

/** The conditional mean of y without the jump: straight, or curved. */
export function rdTruth(r, curved = false) {
  return curved ? 2 + 0.5 * r + 2 * r ** 3 : 2 + 1.5 * r;
}

/** Outcomes: the truth, plus the jump of 1 at and above the cutoff, plus noise. */
export function rdOutcomes(draw, curved = false) {
  return draw.map(({ r, noise }) => ({
    r,
    y: rdTruth(r, curved) + (r >= 0 ? RD_EFFECT : 0) + noise,
  }));
}

function interceptSE(fit) {
  return Math.sqrt(fit.s2 * (1 / fit.n + fit.xBar ** 2 / fit.sxx));
}

/**
 * Separate least-squares lines on [−h, 0) and [0, h]. The jump is the
 * difference of their values at the cutoff, r = 0, which is the coefficient
 * on D in y = α + τD + βr + γD·r fitted within the bandwidth.
 */
export function rdFit(points, h) {
  const left = points.filter((p) => p.r < 0 && p.r >= -h);
  const right = points.filter((p) => p.r >= 0 && p.r <= h);
  const leftFit = olsFit(
    left.map((p) => p.r),
    left.map((p) => p.y),
  );
  const rightFit = olsFit(
    right.map((p) => p.r),
    right.map((p) => p.y),
  );
  return {
    left: leftFit,
    right: rightFit,
    nLeft: left.length,
    nRight: right.length,
    jump: rightFit.intercept - leftFit.intercept,
    se: Math.hypot(interceptSE(leftFit), interceptSE(rightFit)),
  };
}

// -------------------------------------------------------------- the figure

const TERMS = [
  {
    key: "a",
    code: "a",
    meaning: "the control group's mean before",
  },
  {
    key: "b",
    code: "b·treat",
    meaning: "the gap between the groups before",
  },
  {
    key: "c",
    code: "c·post",
    meaning: "the control group's change, before to after",
  },
  {
    key: "d",
    code: "d·treat×post",
    meaning:
      "the treated group's change minus the control group's: the difference in differences",
  },
];

/** Mark a toggle button as pressed or not, for the eye as well as the ear. */
function setPressed(button, on) {
  button.setAttribute("aria-pressed", String(on));
  button.style.background = on ? "var(--ink)" : "";
  button.style.color = on ? "#fff" : "";
}

const figure = {
  id: "did-rd-pictures",
  title: "The regressions behind difference-in-differences and a discontinuity",
  stage: 5,
  summary:
    "Draw the regression behind a difference-in-differences design and a regression discontinuity, and toggle each term on and off.",
  mount(root, { seed = DID_RD_SEED } = {}) {
    const parts = figureFrame(root, {
      id: figure.id,
      title: figure.title,
      notice: [
        "The regression behind a difference-in-differences estimate does nothing more than arrange four means. On the seeded draw the control group averages 10.03 before and 11.00 after, so c = 0.97 is how much things changed without treatment. The treated group starts b = 1.94 higher. Parallel trends says it would also have risen by c without treatment, which is the dashed line, and d = 1.99 is how far above that line it ends, against a true effect of 2. Switch the d term off and the treated group lands on the dashed line: d is exactly that gap. Now give the treated group a trend of its own, 1 point a period faster. The estimate becomes 2.99, because the regression cannot tell a group that was already pulling away from a group that responded to treatment. The evidence lies in the earlier period, which the regression does not use. In the drawing, a dotted line carries the treated group's earlier change forward; when it parts from the dashed line, parallel trends is in doubt.",
        "A regression discontinuity compares units just either side of a cutoff in a running variable, such as a test score that decides who gets a scholarship. Fit a line on each side and the estimate is the jump between them at the cutoff: 0.96 on the seeded draw, with straight lines over the whole range, against a true 1. Now make the truth curved. Straight lines fitted over the whole range miss the curvature, and they report a jump of 0.19. Narrow the bandwidth to 0.25 and the lines only have to be straight near the cutoff, where the curve nearly is: the jump returns to 1.11. The price is precision: only about a quarter of the points are used, and the standard error grows from 0.11 to 0.18, so choosing a bandwidth means trading bias against variance.",
      ],
      computes: `<p>In the difference-in-differences view, each group has ${DID_CELL_N} units in each of three periods; outcomes are a cell mean plus standard normal noise. The control group's mean is 10 before and rises 1 a period. The treated group's mean is 12 before and rises 1 + δ a period, where δ is the differential trend set by the slider; after treatment it also gains the true effect of 2.</p>
<ul>
<li>The regression <var>y</var> = <var>a</var> + <var>b</var>·treat + <var>c</var>·post + <var>d</var>·treat×post is fitted by least squares on the before and after periods only. It has one parameter per cell, so <var>a</var> = <var>ȳ</var><sub>C0</sub>, <var>b</var> = <var>ȳ</var><sub>T0</sub> − <var>ȳ</var><sub>C0</sub>, <var>c</var> = <var>ȳ</var><sub>C1</sub> − <var>ȳ</var><sub>C0</sub> and <var>d</var> = (<var>ȳ</var><sub>T1</sub> − <var>ȳ</var><sub>T0</sub>) − (<var>ȳ</var><sub>C1</sub> − <var>ȳ</var><sub>C0</sub>).</li>
<li>Its expected value is 2 + δ: the estimate recovers the effect only if δ = 0, which is the parallel-trends assumption.</li>
<li>Switching a term off draws the fitted cell means without it. The dotted line extends the treated group's change from the earlier period to before into the after period.</li>
</ul>
<p>In the discontinuity view, ${RD_N} units have a running variable <var>r</var> uniform on [−1, 1] and outcome <var>y</var> = <var>f</var>(<var>r</var>) + 1·<var>D</var> + <var>e</var>, with <var>D</var> = 1 when <var>r</var> ≥ 0 and <var>e</var> normal with standard deviation ${RD_NOISE_SD}. The straight truth is <var>f</var>(<var>r</var>) = 2 + 1.5<var>r</var>; the curved truth is 2 + 0.5<var>r</var> + 2<var>r</var>³.</p>
<ul>
<li>Within the bandwidth |<var>r</var>| ≤ <var>h</var>, least squares fits <var>y</var> = α + τ<var>D</var> + β<var>r</var> + γ<var>D</var>·<var>r</var>, which is the same as fitting a separate line on each side. The estimate τ is the difference of the two lines at <var>r</var> = 0.</li>
<li>Its standard error combines the two intercepts' conventional standard errors, √(se<sub>left</sub>² + se<sub>right</sub>²), since the two sides share no data.</li>
</ul>
<p>All draws come from the Kit's seeded generator.</p>`,
    });

    // ------------------------------------------------------- view toggle
    const didButton = el("button", {
      type: "button",
      class: "figure-button",
      "aria-pressed": "true",
      text: "Difference-in-differences",
    });
    const rdButton = el("button", {
      type: "button",
      class: "figure-button",
      "aria-pressed": "false",
      text: "Regression discontinuity",
    });
    const viewGroup = el(
      "div",
      {
        class: "figure-buttons",
        role: "group",
        "aria-label": "Which design to draw",
        style: "margin: 0 0 14px",
      },
      didButton,
      rdButton,
    );
    parts.heading.after(viewGroup);
    setPressed(didButton, true);
    setPressed(rdButton, false);

    const didDrawing = el("div", {});
    const rdDrawing = el("div", { hidden: true });
    const didControls = el("div", { class: "figure-controls" });
    const rdControls = el("div", { class: "figure-controls", hidden: true });
    parts.drawing.append(didDrawing, rdDrawing);
    parts.controls.append(didControls, rdControls);
    const readout = (label, key) =>
      el(
        "div",
        {},
        el("dt", { text: label }),
        el("dd", {}, el("span", { "data-bind": key })),
      );

    // --------------------------------------------- the DiD view's drawing
    const didPlot = createPlot({
      width: 640,
      height: 440,
      margin: { top: 16, right: 110, bottom: 46, left: 56 },
      x: [-1.45, 1.45],
      y: [5, 20],
      xLabel: "Period",
      yLabel: "Outcome",
      label:
        "Outcomes of a treated and a control group in three periods, with the group means, the parallel-trends counterfactual and the difference in differences",
      xTickFormat: (v) =>
        ({ "-1": "earlier", 0: "before", 1: "after" })[String(v)] ?? "",
    });
    didDrawing.append(didPlot.svg);
    const didPoints = svgEl("g", { "aria-hidden": "true" });
    const didLines = svgEl("g", {});
    const didPieces = svgEl("g", {});
    didPlot.layers.data.append(didPoints, didLines);
    didPlot.layers.overlay.append(didPieces);

    let didState = {
      draw: didDraw(seed),
      delta: 0,
      on: { a: true, b: true, c: true, d: true },
      highlight: null,
    };

    const deltaSlider = sliderRow({
      label: "Extra trend δ",
      min: -1.5,
      max: 1.5,
      step: 0.1,
      value: 0,
      format: (v) => fmt(v, 1),
      describe: (v) =>
        `the treated group rises ${fmt(Math.abs(v), 1)} a period ${v < 0 ? "slower" : "faster"} than the control group`,
      onInput: (v) => {
        didState.delta = v;
        renderDid();
      },
    });
    const equation = el(
      "p",
      {
        class: "figure-equation",
        style: "margin: 0; font-family: var(--mono); font-size: 13.5px",
      },
      "y = ",
    );
    const termButtons = {};
    TERMS.forEach((term, i) => {
      const button = el("button", {
        type: "button",
        class: "figure-button",
        "aria-pressed": "true",
        "aria-label": `Term ${term.code}, ${term.meaning}. Pressed means it is in the fitted picture.`,
        style: "min-height: 36px; padding: 4px 8px; font-family: var(--mono)",
        text: term.code,
      });
      button.addEventListener("click", () => {
        didState.on[term.key] = !didState.on[term.key];
        renderDid();
      });
      const light = (on) => () => {
        didState.highlight = on ? term.key : null;
        renderDid();
      };
      button.addEventListener("pointerenter", light(true));
      button.addEventListener("pointerleave", light(false));
      button.addEventListener("focus", light(true));
      button.addEventListener("blur", light(false));
      termButtons[term.key] = button;
      if (i > 0) equation.append(" + ");
      equation.append(button);
    });
    const termHelp = el("p", {
      class: "figure-help",
      text: "Point at or Tab to a term to see its piece of the picture; press it to switch the term off and on.",
    });
    const didReadouts = el(
      "dl",
      { class: "figure-readouts" },
      readout("a, control before", "a"),
      readout("b, gap before", "b"),
      readout("c, control's change", "c"),
      readout("d, the DiD estimate", "d"),
      readout("True effect", "truth"),
    );
    const didVerdict = el("p", { class: "figure-verdict" });
    const didDraws = drawControls({
      seed,
      noun: "sample",
      onDraw: (newSeed) => {
        didState.draw = didDraw(newSeed);
        renderDid();
      },
    });
    didControls.append(
      deltaSlider.row,
      equation,
      termHelp,
      didReadouts,
      didVerdict,
      didDraws.node,
    );

    // ---------------------------------------------- the RD view's drawing
    const rdPlot = createPlot({
      width: 640,
      height: 440,
      x: [-1, 1],
      y: [-1.5, 6.5],
      xLabel: "Running variable, distance from the cutoff",
      yLabel: "Outcome",
      label:
        "Scatter of the outcome against the running variable, with a line fitted on each side of the cutoff and the jump between them",
    });
    rdDrawing.append(rdPlot.svg);
    const rdPoints = svgEl("g", { "aria-hidden": "true" });
    const rdLines = svgEl("g", {});
    rdPlot.layers.data.append(rdPoints, rdLines);
    const rdPieces = svgEl("g", {});
    rdPlot.layers.overlay.append(rdPieces);

    let rdState = { draw: rdDraw(seed), h: 1, curved: false };
    const bandwidth = sliderRow({
      label: "Bandwidth h",
      min: 0.1,
      max: 1,
      step: 0.05,
      value: 1,
      format: (v) => fmt(v, 2),
      describe: (v) => `lines fitted within ${fmt(v, 2)} of the cutoff`,
      onInput: (v) => {
        rdState.h = v;
        renderRd();
      },
    });
    const curvedButton = el("button", {
      type: "button",
      class: "figure-button",
      "aria-pressed": "false",
      text: "Make the truth curved",
    });
    curvedButton.addEventListener("click", () => {
      rdState.curved = !rdState.curved;
      renderRd();
    });
    const rdEquation = el("p", {
      style: "margin: 0; font-family: var(--mono); font-size: 13.5px",
      text: "y = α + τ·D + β·r + γ·D·r, for |r| ≤ h",
    });
    const rdReadouts = el(
      "dl",
      { class: "figure-readouts" },
      readout("τ, the jump at the cutoff", "jump"),
      readout("Its standard error", "se"),
      readout("α, left line at the cutoff", "alpha"),
      readout("β, slope on the left", "beta"),
      readout("γ, change in slope on the right", "gamma"),
      readout("Points used, left and right", "used"),
      readout("True jump", "truth"),
    );
    const rdVerdict = el("p", { class: "figure-verdict" });
    const rdDraws = drawControls({
      seed,
      noun: "sample",
      onDraw: (newSeed) => {
        rdState.draw = rdDraw(newSeed);
        renderRd();
      },
    });
    rdControls.append(
      bandwidth.row,
      el("div", { class: "figure-buttons" }, curvedButton),
      rdEquation,
      rdReadouts,
      rdVerdict,
      rdDraws.node,
    );

    const captions = {
      did: `Each dot is a unit; the large dots are the means of the control group (blue) and the treated group (red). The dashed line is where parallel trends says the treated group would have gone without treatment, and the gap d = <span data-bind="d"></span> is the difference in differences. The faint earlier period is not in the regression; the dotted line extends the treated group's earlier trend.`,
      rd: `Each dot is a unit, faded when it lies outside the bandwidth of <span data-bind="h"></span>. A line is fitted on each side of the cutoff; the bracket at the cutoff is the jump, <span data-bind="jump"></span>. The dashed curve is the truth, with its jump of 1.`,
    };
    parts.caption.innerHTML = captions.did;
    const caption = liveCaption(parts.caption);
    const didLive = liveCaption(didVerdict, {
      announce: () => didVerdict.textContent,
    });
    const rdLive = liveCaption(rdVerdict, {
      announce: () => rdVerdict.textContent,
    });

    // ----------------------------------------------------- DiD rendering
    function bracket(plot, x, y0, y1, label, key, { side = 1 } = {}) {
      const lit = didState.highlight === key;
      const group = svgEl("g", { "data-term": key });
      const px = plot.x(x);
      const tick = 6 * side;
      if (lit) {
        group.append(
          svgEl("rect", {
            x: Math.min(px, px + 60 * side) - 4,
            y: Math.min(plot.y(y0), plot.y(y1)) - 4,
            width: 68,
            height: Math.abs(plot.y(y1) - plot.y(y0)) + 8,
            style: "fill: var(--flash); opacity: 0.55",
          }),
        );
      }
      group.append(
        svgEl("polyline", {
          points: `${px - tick},${plot.y(y0)} ${px},${plot.y(y0)} ${px},${plot.y(y1)} ${px - tick},${plot.y(y1)}`,
          fill: "none",
          style: `stroke: var(--ink); stroke-width: ${lit ? 3 : 1.6}`,
        }),
        svgEl("text", {
          x: px + 8 * side,
          y: (plot.y(y0) + plot.y(y1)) / 2 + 4,
          "text-anchor": side > 0 ? "start" : "end",
          class: "plot-note",
          style: `fill: var(--ink); font-weight: ${lit ? 700 : 600}; paint-order: stroke; stroke: #fff; stroke-width: 4px; stroke-linejoin: round`,
          text: label,
        }),
      );
      return group;
    }

    function renderDid() {
      const outcomes = didOutcomes(didState.draw, didState.delta);
      const fit = didRegression(outcomes);
      const on = didState.on;
      const A = on.a ? fit.a : 0;
      const B = on.b ? fit.b : 0;
      const C = on.c ? fit.c : 0;
      const D = on.d ? fit.d : 0;
      const fitted = {
        c0: A,
        c1: A + C,
        t0: A + B,
        t1: A + B + C + D,
      };
      const p = didPlot;
      didPoints.textContent = "";
      for (const [group, color] of [
        ["control", "var(--analysis)"],
        ["treated", "var(--accent)"],
      ])
        for (const period of Object.keys(PERIODS))
          didState.draw[group][period].forEach((unit, i) => {
            const x =
              PERIODS[period] +
              unit.jitter +
              (group === "treated" ? 0.05 : -0.05);
            didPoints.append(
              svgEl("circle", {
                cx: p.x(x),
                cy: p.y(outcomes[group][period][i]),
                r: 2.5,
                style: `fill: ${color}; opacity: ${period === "earlier" ? 0.15 : 0.3}`,
              }),
            );
          });

      didLines.textContent = "";
      const seg = (x0, y0, x1, y1, style) =>
        svgEl("line", {
          x1: p.x(x0),
          y1: p.y(y0),
          x2: p.x(x1),
          y2: p.y(y1),
          style,
        });
      // The earlier period: observed means, not part of the regression.
      didLines.append(
        seg(
          -1,
          fit.earlier.control,
          0,
          fit.cells.c0,
          "stroke: var(--analysis); stroke-width: 1.5; opacity: 0.45",
        ),
        seg(
          -1,
          fit.earlier.treated,
          0,
          fit.cells.t0,
          "stroke: var(--accent); stroke-width: 1.5; opacity: 0.45",
        ),
      );
      // The treated group's earlier change, carried on into the after period.
      const preTrend = fit.cells.t0 - fit.earlier.treated;
      didLines.append(
        seg(
          0,
          fitted.t0,
          1,
          fitted.t0 + preTrend,
          "stroke: var(--accent); stroke-width: 2; stroke-dasharray: 2 4; opacity: 0.8",
        ),
      );
      // The counterfactual under parallel trends.
      didLines.append(
        seg(
          0,
          fitted.t0,
          1,
          fitted.t0 + C,
          "stroke: var(--ink); stroke-width: 2; stroke-dasharray: 8 5",
        ),
      );
      didLines.append(
        seg(
          0,
          fitted.c0,
          1,
          fitted.c1,
          "stroke: var(--analysis); stroke-width: 3",
        ),
        seg(
          0,
          fitted.t0,
          1,
          fitted.t1,
          "stroke: var(--accent); stroke-width: 3",
        ),
      );
      for (const [x, y, color] of [
        [-1, fit.earlier.control, "var(--analysis)"],
        [-1, fit.earlier.treated, "var(--accent)"],
      ])
        didLines.append(
          svgEl("circle", {
            cx: p.x(x),
            cy: p.y(y),
            r: 4.5,
            style: `fill: #fff; stroke: ${color}; stroke-width: 2`,
          }),
        );
      for (const [x, y, color] of [
        [0, fitted.c0, "var(--analysis)"],
        [1, fitted.c1, "var(--analysis)"],
        [0, fitted.t0, "var(--accent)"],
        [1, fitted.t1, "var(--accent)"],
      ])
        didLines.append(
          svgEl("circle", {
            cx: p.x(x),
            cy: p.y(y),
            r: 6,
            style: `fill: ${color}; stroke: #fff; stroke-width: 1.5`,
          }),
        );

      // Each coefficient's piece of the picture.
      didPieces.textContent = "";
      if (on.a) {
        const lit = didState.highlight === "a";
        didPieces.append(
          svgEl(
            "g",
            { "data-term": "a" },
            seg(
              -1.45,
              fitted.c0,
              0,
              fitted.c0,
              `stroke: var(--ink); stroke-width: ${lit ? 2.5 : 1}; stroke-dasharray: 2 3; opacity: ${lit ? 1 : 0.6}`,
            ),
            lit
              ? svgEl("rect", {
                  x: p.x(-0.42),
                  y: p.y(fitted.c0) + 4,
                  width: 34,
                  height: 20,
                  style: "fill: var(--flash); opacity: 0.55",
                })
              : null,
            svgEl("text", {
              x: p.x(-0.4),
              y: p.y(fitted.c0) + 18,
              class: "plot-note",
              style: `fill: var(--ink); font-weight: ${lit ? 700 : 600}; paint-order: stroke; stroke: #fff; stroke-width: 4px; stroke-linejoin: round`,
              text: "a",
            }),
          ),
        );
      }
      if (on.b && Math.abs(B) > 0.05)
        didPieces.append(
          bracket(p, -0.14, fitted.c0, fitted.t0, "b", "b", { side: -1 }),
        );
      if (on.c && Math.abs(C) > 0.05) {
        didPieces.append(
          seg(
            0,
            fitted.c0,
            1.12,
            fitted.c0,
            "stroke: var(--analysis); stroke-width: 1; stroke-dasharray: 2 3; opacity: 0.7",
          ),
          bracket(p, 1.12, fitted.c0, fitted.c1, "c", "c"),
        );
      }
      if (on.d && Math.abs(D) > 0.05)
        didPieces.append(
          bracket(
            p,
            1.12,
            fitted.t0 + C,
            fitted.t1,
            `d = ${fmt(fit.d, 2)}`,
            "d",
          ),
        );
      if (Math.abs(preTrend - C) > 0.5)
        didPieces.append(
          svgEl("text", {
            x: p.x(0.93),
            y: p.y(fitted.t0 + preTrend * 0.93) - 7,
            "text-anchor": "end",
            class: "plot-note",
            style:
              "fill: var(--accent); paint-order: stroke; stroke: #fff; stroke-width: 4px; stroke-linejoin: round",
            text: "earlier trend, extended",
          }),
        );

      const values = {
        a: fmt(fit.a, 2),
        b: fmt(fit.b, 2),
        c: fmt(fit.c, 2),
        d: fmt(fit.d, 2),
        truth: fmt(DID_EFFECT, 2),
      };
      for (const span of didReadouts.querySelectorAll("[data-bind]"))
        span.textContent = values[span.dataset.bind];
      for (const term of TERMS) setPressed(termButtons[term.key], on[term.key]);
      caption.update(values);
      didVerdict.textContent = describeDid(fit, preTrend);
      didLive.update({});
      return fit;
    }

    function describeDid(fit, preTrend) {
      const delta = didState.delta;
      const off = TERMS.filter((t) => !didState.on[t.key]).map((t) => t.key);
      const offNote = off.length
        ? ` With ${off.join(" and ")} switched off, the drawn means leave out ${off.length > 1 ? "those pieces" : "that piece"}.`
        : "";
      if (Math.abs(delta) < 0.05)
        return `With parallel trends, d = ${fmt(fit.d, 2)} against a true effect of 2. Before treatment the groups moved together: the treated group changed ${fmt(preTrend, 2)} from the earlier period, the control group ${fmt(fit.cells.c0 - fit.earlier.control, 2)}.${offNote}`;
      return `The treated group rises ${fmt(Math.abs(delta), 1)} a period ${delta > 0 ? "faster" : "slower"} than the control group even without treatment, and d = ${fmt(fit.d, 2)} counts that as effect: it is off the true 2 by about ${fmt(delta, 1)}. The earlier period gives it away: the treated group changed ${fmt(preTrend, 2)} before treatment, the control group ${fmt(fit.cells.c0 - fit.earlier.control, 2)}.${offNote}`;
    }

    // ------------------------------------------------------ RD rendering
    function renderRd() {
      const points = rdOutcomes(rdState.draw, rdState.curved);
      const h = rdState.h;
      const fit = rdFit(points, h);
      const p = rdPlot;
      rdPoints.textContent = "";
      for (const point of points) {
        const inside = Math.abs(point.r) <= h;
        rdPoints.append(
          svgEl("circle", {
            cx: p.x(point.r),
            cy: p.y(Math.max(-1.5, Math.min(6.5, point.y))),
            r: 2.6,
            style: `fill: ${point.r >= 0 ? "var(--accent)" : "var(--analysis)"}; opacity: ${inside ? 0.5 : 0.12}`,
          }),
        );
      }
      rdLines.textContent = "";
      const truth = (sideSign) => {
        const pts = [];
        for (let k = 0; k <= 50; k++) {
          const r = sideSign < 0 ? -1 + k / 50 : k / 50;
          const rr = sideSign < 0 ? Math.min(r, -1e-9) : r;
          pts.push([
            rr,
            rdTruth(rr, rdState.curved) + (rr >= 0 ? RD_EFFECT : 0),
          ]);
        }
        return pts;
      };
      for (const side of [-1, 1])
        rdLines.append(
          svgEl("polyline", {
            points: truth(side)
              .map(([a, b]) => `${p.x(a)},${p.y(b)}`)
              .join(" "),
            fill: "none",
            style:
              "stroke: var(--ink); stroke-width: 1.8; stroke-dasharray: 7 5; opacity: 0.7",
          }),
        );
      rdLines.append(
        svgEl("line", {
          x1: p.x(0),
          x2: p.x(0),
          y1: p.y(-1.5),
          y2: p.y(6.5),
          style: "stroke: var(--ink); stroke-width: 1.2",
        }),
        svgEl("rect", {
          x: p.x(-h),
          y: p.y(6.5),
          width: p.x(h) - p.x(-h),
          height: p.y(-1.5) - p.y(6.5),
          style: "fill: var(--analysis-soft); opacity: 0.35",
        }),
      );
      const fitLine = (f, a, b, color) =>
        svgEl("line", {
          x1: p.x(a),
          x2: p.x(b),
          y1: p.y(f.intercept + f.slope * a),
          y2: p.y(f.intercept + f.slope * b),
          style: `stroke: ${color}; stroke-width: 3`,
        });
      rdLines.append(
        fitLine(fit.left, -h, 0, "var(--analysis)"),
        fitLine(fit.right, 0, h, "var(--accent)"),
      );
      rdPieces.textContent = "";
      const y0 = fit.left.intercept;
      const y1 = fit.right.intercept;
      rdPieces.append(
        svgEl("polyline", {
          points: `${p.x(0) + 6},${p.y(y0)} ${p.x(0) + 12},${p.y(y0)} ${p.x(0) + 12},${p.y(y1)} ${p.x(0) + 6},${p.y(y1)}`,
          fill: "none",
          style: "stroke: var(--ink); stroke-width: 2",
        }),
        svgEl("text", {
          x: p.x(0) + 18,
          y: (p.y(y0) + p.y(y1)) / 2 + 4,
          class: "plot-note",
          style:
            "fill: var(--ink); font-weight: 650; paint-order: stroke; stroke: #fff; stroke-width: 4px; stroke-linejoin: round",
          text: `jump τ = ${fmt(fit.jump, 2)}`,
        }),
      );
      const values = {
        jump: fmt(fit.jump, 2),
        se: fmt(fit.se, 2),
        alpha: fmt(fit.left.intercept, 2),
        beta: fmt(fit.left.slope, 2),
        gamma: fmt(fit.right.slope - fit.left.slope, 2),
        used: `${fit.nLeft} and ${fit.nRight}`,
        truth: fmt(RD_EFFECT, 2),
        h: fmt(h, 2),
      };
      for (const span of rdReadouts.querySelectorAll("[data-bind]"))
        span.textContent = values[span.dataset.bind];
      setPressed(curvedButton, rdState.curved);
      caption.update(values);
      rdVerdict.textContent = `${rdState.curved ? "The truth is curved." : "The truth is straight on each side."} With bandwidth ${fmt(h, 2)}, the lines use ${fit.nLeft + fit.nRight} points and put the jump at ${fmt(fit.jump, 2)} (standard error ${fmt(fit.se, 2)}) against a true 1.${
        rdState.curved && h >= 0.6
          ? " Straight lines this far from the cutoff miss the curve, and the jump is biased."
          : rdState.curved
            ? " Near the cutoff the curve is close to straight, so the lines fit it well there."
            : ""
      }`;
      rdLive.update({});
      return fit;
    }

    // ------------------------------------------------------- predictions
    const didPredict = predictReveal({
      question:
        "Suppose the treated group had been rising 1 point a period faster than the control group even before treatment. What happens to the difference-in-differences estimate d?",
      choices: [
        { value: "up", label: "It rises by about 1." },
        {
          value: "same",
          label: "It stays put: differencing removes trends.",
        },
        { value: "down", label: "It falls by about 1." },
      ],
      gate: [didControls],
      onCommit: (guess) => {
        didState.on = { a: true, b: true, c: true, d: true };
        didState.delta = 0;
        const before = renderDid().d;
        didState.delta = 1;
        deltaSlider.set(1, { silent: true });
        const after = renderDid().d;
        return {
          shows: `d rising from ${fmt(before, 2)} to ${fmt(after, 2)}: differencing removes a trend the groups share, not one that belongs to the treated group alone`,
          correct: guess === "up",
        };
      },
    });
    const rdPredict = predictReveal({
      question:
        "The truth is curved and a straight line is fitted on each side. As the bandwidth narrows from 1 to 0.25, what happens to the estimated jump?",
      choices: [
        { value: "toward", label: "It moves toward the true jump of 1." },
        {
          value: "same",
          label: "It stays put; the bandwidth only changes the noise.",
        },
        { value: "away", label: "It moves away from the true jump." },
      ],
      gate: [rdControls],
      onCommit: (guess) => {
        rdState.curved = true;
        rdState.h = 1;
        const wide = renderRd();
        rdState.h = 0.25;
        bandwidth.set(0.25, { silent: true });
        const narrow = renderRd();
        return {
          shows: `the jump moving from ${fmt(wide.jump, 2)} with bandwidth 1 to ${fmt(narrow.jump, 2)} with bandwidth 0.25, while its standard error grows from ${fmt(wide.se, 2)} to ${fmt(narrow.se, 2)}`,
          correct: guess === "toward",
        };
      },
    });
    const rdPredictBox = el("div", { hidden: true }, rdPredict.node);
    const didPredictBox = el("div", {}, didPredict.node);
    parts.predict.append(didPredictBox, rdPredictBox);

    function show(view) {
      const isDid = view === "did";
      setPressed(didButton, isDid);
      setPressed(rdButton, !isDid);
      didDrawing.hidden = !isDid;
      didControls.hidden = !isDid;
      didPredictBox.hidden = !isDid;
      rdDrawing.hidden = isDid;
      rdControls.hidden = isDid;
      rdPredictBox.hidden = isDid;
      parts.caption.innerHTML = captions[view];
      if (isDid) renderDid();
      else renderRd();
    }
    didButton.addEventListener("click", () => show("did"));
    rdButton.addEventListener("click", () => show("rd"));

    renderRd();
    renderDid();

    const unguard = guardTouchSliders(root);
    const unrepair = repairFocus(root);
    return {
      destroy() {
        unguard();
        unrepair();
        caption.destroy();
        didLive.destroy();
        rdLive.destroy();
        root.textContent = "";
      },
    };
  },
};

export default figure;
