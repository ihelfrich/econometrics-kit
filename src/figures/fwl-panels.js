// Stages 2 and 4: holding constant as Frisch–Waugh–Lovell. Three linked
// panels: y against x; x against z, with the part of x that z predicts; and
// what is left of y against what is left of x. The last slope equals the
// coefficient on x in the regression of y on x and z.
import {
  correlation,
  normalStream,
  olsFit,
  olsTwo,
  residualize,
  seededRandom,
} from "./math.js";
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
} from "./support.js";

export const FWL_SEED = 2026;
export const FWL_N = 50;
export const FWL_BETA = 1;
export const FWL_START = Object.freeze({ rho: 0.6, gamma: 2 });

/** The seeded standard normals behind every setting of the sliders. */
export function fwlBase(seed = FWL_SEED, n = FWL_N) {
  const normal = normalStream(seededRandom(seed));
  const z = [];
  const v = [];
  const u = [];
  for (let i = 0; i < n; i++) {
    z.push(normal());
    v.push(normal());
    u.push(normal());
  }
  return { z, v, u };
}

/**
 * The data for one setting: x = ρz + √(1 − ρ²)v, y = βx + γz + u, with β = 1.
 * The same base draws serve every setting, so moving a slider moves the
 * points rather than drawing new ones.
 */
export function fwlData(base, { rho, gamma }) {
  const s = Math.sqrt(1 - rho * rho);
  const xs = base.z.map((z, i) => rho * z + s * base.v[i]);
  const ys = xs.map((x, i) => FWL_BETA * x + gamma * base.z[i] + base.u[i]);
  return { xs, zs: base.z.slice(), ys };
}

/**
 * The three regressions of the figure. raw: slope of y on x. multiple: the
 * coefficient on x in y on x and z, from the normal equations. fwl: the
 * slope of y residualized on z against x residualized on z.
 */
export function fwlFit({ xs, zs, ys }) {
  const xTilde = residualize(xs, zs);
  const yTilde = residualize(ys, zs);
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < xs.length; i++) {
    sxy += xTilde[i] * yTilde[i];
    sxx += xTilde[i] * xTilde[i];
  }
  const long = olsTwo(xs, zs, ys);
  return {
    raw: olsFit(xs, ys),
    xOnZ: olsFit(zs, xs),
    long,
    multiple: long.bx,
    fwl: sxy / sxx,
    xTilde,
    yTilde,
    corrXZ: correlation(xs, zs),
  };
}

const reach = (values, floor, step) =>
  Math.max(
    floor,
    Math.ceil((Math.max(...values.map(Math.abs)) * 1.08) / step) * step,
  );

const figure = {
  id: "fwl-panels",
  title: "Holding constant, one panel at a time",
  stage: 2,
  summary:
    "Three linked panels show that the multiple-regression slope is the slope of what is left of y on what is left of x once z is taken out of both.",
  mount(root, { seed = FWL_SEED } = {}) {
    const opening = fwlFit(fwlData(fwlBase(FWL_SEED), FWL_START));
    const parts = figureFrame(root, {
      id: figure.id,
      title: figure.title,
      notice: [
        `The top panel is an ordinary scatter of 50 seeded observations, and its least-squares slope is ${fmt(opening.raw.slope, 2)}. In the process that made the data, x has a true effect of 1 on y, but z raises y and moves with x (their sample correlation is ${fmt(opening.corrXZ, 2)}), so the raw slope credits x with some of what z did. The middle panel regresses x on z and keeps the residuals, the part of x that z does not predict. In the bottom panel y gets the same treatment, and one set of residuals is plotted against the other. Its slope is ${fmt(opening.fwl, 2)}, and it is the same number, to the last digit, as the coefficient on x when y is regressed on x and z together, which is the Frisch–Waugh–Lovell theorem.`,
        "Holding z constant is arithmetic, not an intervention. Nobody fixed z while x changed. The regression subtracted from x and from y the straight-line part that z predicts and compared what remained. If the relation with z is curved, if z is measured badly, or if x itself moves z, the arithmetic runs just the same and still returns a number. Whether that number is the effect of x depends on how the data arose, which no regression can check for you.",
        "Slide the correlation of x and z toward ±0.9 and watch the middle panel: z predicts most of x, little is left, and the bottom panel's cloud narrows from side to side. The adjusted slope then rests on little variation, which is why its standard error grows. Slide z's effect on y to zero and the raw and adjusted slopes come close together: with nothing for the adjustment to remove, only sampling noise separates them. The gap between them is the omitted-variable bias of the next figure.",
      ],
      computes: `<p>The data: <var>z</var>, <var>v</var> and <var>u</var> are independent standard normals drawn once from the Kit's seeded generator; <var>x</var> = ρ<var>z</var> + √(1 − ρ²)<var>v</var> and <var>y</var> = 1·<var>x</var> + γ<var>z</var> + <var>u</var>. The sliders set ρ and γ; the draws stay the same, so the points move rather than change.</p>
<ul>
<li>Raw slope: least squares of <var>y</var> on a constant and <var>x</var>.</li>
<li>Residualizing: <var>x̃</var> is the residual from least squares of <var>x</var> on a constant and <var>z</var>; <var>ỹ</var> is the residual from <var>y</var> on a constant and <var>z</var>. The middle panel draws each <var>x̃</var> as the vertical gap between a point and the line.</li>
<li>Residual slope: Σ <var>x̃</var><sub><var>i</var></sub><var>ỹ</var><sub><var>i</var></sub> / Σ <var>x̃</var><sub><var>i</var></sub>². Residuals have mean zero, so a constant would change nothing.</li>
<li>Multiple regression: least squares of <var>y</var> on a constant, <var>x</var> and <var>z</var>, solved separately from the normal equations. In matrix form the theorem says β̂<sub><var>x</var></sub> = (<var>x</var>′<var>M</var><sub><var>z</var></sub><var>x</var>)<sup>−1</sup> <var>x</var>′<var>M</var><sub><var>z</var></sub><var>y</var>, where <var>M</var><sub><var>z</var></sub> removes the constant and <var>z</var>.</li>
</ul>
<p>The two numbers agree up to floating-point rounding, about 10<sup>−15</sup>, which the readout reports.</p>`,
    });

    let base = fwlBase(seed);
    let settings = { ...FWL_START };
    let selected = 0;
    let revealed = false;
    let fit = null;
    let data = null;

    const panel = (heading, options) => {
      const plot = createPlot({ width: 640, height: 230, ...options });
      const wrap = el(
        "div",
        { class: "fwl-panel", style: "margin-bottom: 10px;" },
        el("p", {
          text: heading,
          style: "margin: 0 0 2px; font-weight: 650; font-size: 14px;",
        }),
        plot.svg,
      );
      return { plot, wrap };
    };
    const p1 = panel("y against x, the raw comparison", {
      xLabel: "x",
      yLabel: "y",
    });
    const p2 = panel("x against z: the line is the part of x that z predicts", {
      xLabel: "z",
      yLabel: "x",
    });
    const p3 = panel("What is left of y against what is left of x", {
      xLabel: "x̃, x with z taken out",
      yLabel: "ỹ, y with z taken out",
    });
    const help = el("p", {
      class: "figure-help",
      text: "Click or tap a point in any panel to follow that observation through all three, or use the observation slider.",
    });
    parts.drawing.append(p1.wrap, p2.wrap, p3.wrap, help);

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
      readout("Raw slope, y on x", "raw"),
      readout("Coefficient on x, y on x and z", "multiple"),
      readout("Slope of ỹ on x̃", "fwl"),
      readout("Difference", "diff"),
      readout("Sample correlation of x and z", "corr"),
    );
    const verdict = el("p", { class: "figure-verdict" });
    const follow = el("p", { class: "figure-progress" });
    const rhoSlider = sliderRow({
      label: "Correlation of x and z, ρ",
      min: -0.9,
      max: 0.9,
      step: 0.05,
      value: FWL_START.rho,
      describe: (v) => `population correlation ${fmt(v, 2)}`,
      onInput: (v) => {
        settings.rho = v;
        render();
      },
    });
    const gammaSlider = sliderRow({
      label: "Effect of z on y, γ",
      min: -3,
      max: 3,
      step: 0.1,
      value: FWL_START.gamma,
      format: (v) => fmt(v, 1),
      describe: (v) => `z's effect on y ${fmt(v, 1)}`,
      onInput: (v) => {
        settings.gamma = v;
        render();
      },
    });
    const pointSlider = sliderRow({
      label: "Follow observation",
      min: 1,
      max: FWL_N,
      step: 1,
      value: 1,
      format: (v) => String(v),
      describe: (v) => `observation ${v} of ${FWL_N}`,
      onInput: (v) => {
        selected = v - 1;
        render();
      },
    });
    const draws = drawControls({
      seed,
      noun: "sample",
      onDraw: (newSeed) => {
        base = fwlBase(newSeed);
        render();
      },
    });
    parts.controls.append(
      rhoSlider.row,
      gammaSlider.row,
      readouts,
      verdict,
      pointSlider.row,
      follow,
      draws.node,
    );
    parts.caption.innerHTML = `Fifty observations in three linked panels. Top: y against x with the raw least-squares line, slope <span data-bind="raw"></span>. Middle: x against z with its least-squares line; the thin vertical strokes are the residuals x̃. Bottom: ỹ against x̃ with slope <span data-bind="fwl"></span>. The highlighted point is observation <span data-bind="which"></span> in every panel.`;
    const caption = liveCaption(parts.caption);
    const verdictLive = liveCaption(verdict, {
      announce: () => verdict.textContent,
    });

    const dot = (plot, x, y, i) =>
      plot.point(x, y, {
        r: i === selected ? 6.5 : 3.6,
        style:
          i === selected
            ? "fill: var(--accent); stroke: var(--ink); stroke-width: 1.5;"
            : "fill: var(--analysis); opacity: 0.7;",
        layer: i === selected ? "overlay" : "data",
      });

    const lineThrough = (plot, slope, xBar, yBar, attrs) => {
      const [a, b] = plot.x.domain;
      plot.line(
        [
          [a, yBar + slope * (a - xBar)],
          [b, yBar + slope * (b - xBar)],
        ],
        attrs,
      );
    };

    const veil = (plot, text) => {
      const [x0, x1] = plot.x.domain;
      const [y0, y1] = plot.y.domain;
      plot.text((x0 + x1) / 2, (y0 + y1) / 2, text, {
        class: "plot-note",
        "text-anchor": "middle",
        style: "font-size: 14px;",
      });
    };

    function render() {
      data = fwlData(base, settings);
      fit = fwlFit(data);
      const { xs, zs, ys } = data;
      const xReach = reach([...xs, ...zs], 3, 0.5);
      for (const p of [p1.plot, p2.plot, p3.plot]) {
        p.clear("data");
        p.clear("overlay");
      }

      // Panel 1: the raw comparison.
      p1.plot.setDomains(
        [-xReach, xReach],
        [-reach(ys, 4, 2), reach(ys, 4, 2)],
      );
      lineThrough(p1.plot, fit.raw.slope, fit.raw.xBar, fit.raw.yBar, {
        class: "fit-line",
      });
      if (revealed)
        lineThrough(p1.plot, fit.multiple, fit.raw.xBar, fit.raw.yBar, {
          style:
            "stroke: var(--analysis); stroke-width: 2; stroke-dasharray: 7 5;",
        });
      xs.forEach((x, i) => dot(p1.plot, x, ys[i], i));
      p1.plot.setLabel(
        `Scatter of y against x for ${FWL_N} observations with the raw least-squares line, slope ${fmt(fit.raw.slope, 2)}.`,
      );

      // Panel 2: x against z, the line, and the residuals.
      p2.plot.setDomains([-xReach, xReach], [-xReach, xReach]);
      if (revealed) {
        lineThrough(p2.plot, fit.xOnZ.slope, fit.xOnZ.xBar, fit.xOnZ.yBar, {
          style: "stroke: var(--ink); stroke-width: 2;",
        });
        zs.forEach((z, i) =>
          p2.plot.line(
            [
              [z, xs[i]],
              [z, fit.xOnZ.fitted[i]],
            ],
            {
              style: `stroke: ${i === selected ? "var(--accent)" : "var(--muted)"}; stroke-width: ${i === selected ? 2.5 : 1}; opacity: ${i === selected ? 1 : 0.6};`,
            },
          ),
        );
        zs.forEach((z, i) => dot(p2.plot, z, xs[i], i));
        p2.plot.setLabel(
          `Scatter of x against z with the least-squares line, slope ${fmt(fit.xOnZ.slope, 2)}; vertical strokes mark the residuals.`,
        );
      } else {
        veil(p2.plot, "Commit or skip the prediction to see this panel.");
        p2.plot.setLabel("Hidden until the prediction is made.");
      }

      // Panel 3: residual on residual.
      const xt = fit.xTilde;
      const yt = fit.yTilde;
      const tReach = reach(xt, 2, 0.5);
      const uReach = reach(yt, 2, 1);
      p3.plot.setDomains([-tReach, tReach], [-uReach, uReach]);
      if (revealed) {
        lineThrough(p3.plot, fit.fwl, 0, 0, {
          style: "stroke: var(--analysis); stroke-width: 2.5;",
        });
        xt.forEach((x, i) => dot(p3.plot, x, yt[i], i));
        p3.plot.setLabel(
          `Scatter of residual y against residual x with slope ${fmt(fit.fwl, 2)}.`,
        );
      } else {
        veil(p3.plot, "Commit or skip the prediction to see this panel.");
        p3.plot.setLabel("Hidden until the prediction is made.");
      }

      const diff = Math.abs(fit.multiple - fit.fwl);
      const values = revealed
        ? {
            raw: fmt(fit.raw.slope, 6),
            multiple: fmt(fit.multiple, 6),
            fwl: fmt(fit.fwl, 6),
            diff:
              diff === 0 ? "0" : `${diff.toExponential(1).replace("-", "−")}`,
            corr: fmt(fit.corrXZ, 2),
            which: String(selected + 1),
          }
        : {
            raw: fmt(fit.raw.slope, 6),
            multiple: "after the prediction",
            fwl: "after the prediction",
            diff: "–",
            corr: fmt(fit.corrXZ, 2),
            which: String(selected + 1),
          };
      for (const span of readouts.querySelectorAll("[data-bind]"))
        span.textContent = values[span.dataset.bind];
      caption.update({
        ...values,
        raw: fmt(fit.raw.slope, 2),
        fwl: revealed ? fmt(fit.fwl, 2) : "hidden for now",
      });
      if (revealed) {
        const change =
          Math.abs(fit.multiple) < Math.abs(fit.raw.slope)
            ? "flattens"
            : "steepens";
        verdict.textContent = `Holding z constant ${change} the slope from ${fmt(fit.raw.slope, 2)} to ${fmt(fit.multiple, 2)}. The coefficient from y on x and z, ${fmt(fit.multiple, 6)}, and the residual-on-residual slope, ${fmt(fit.fwl, 6)}, are the same number.`;
        const i = selected;
        follow.textContent = `Observation ${i + 1}: x ${fmt(xs[i], 2)}, z ${fmt(zs[i], 2)}, y ${fmt(ys[i], 2)}. With z taken out, x̃ ${fmt(xt[i], 2)} and ỹ ${fmt(yt[i], 2)}.`;
      } else {
        verdict.textContent = `The raw slope of y on x is ${fmt(fit.raw.slope, 2)}. The panels that hold z constant open once you have made your prediction.`;
        follow.textContent = `Observation ${selected + 1}: x ${fmt(xs[selected], 2)}, z ${fmt(zs[selected], 2)}, y ${fmt(ys[selected], 2)}.`;
      }
      verdictLive.update({});
    }

    // Clicking a panel selects the nearest point in that panel.
    const pickers = [
      [p1.plot, () => data.xs.map((x, i) => [x, data.ys[i]])],
      [p2.plot, () => data.zs.map((z, i) => [z, data.xs[i]])],
      [p3.plot, () => fit.xTilde.map((x, i) => [x, fit.yTilde[i]])],
    ];
    const listeners = pickers.map(([plot, coords]) => {
      const handler = (event) => {
        if (plot !== p1.plot && !revealed) return;
        const at = plot.fromEvent(event);
        if (!at) return;
        const pts = coords();
        let best = 0;
        let bestDistance = Infinity;
        pts.forEach(([a, b], i) => {
          const d =
            (plot.x(a) - plot.x(at.x)) ** 2 + (plot.y(b) - plot.y(at.y)) ** 2;
          if (d < bestDistance) {
            bestDistance = d;
            best = i;
          }
        });
        if (bestDistance > 30 ** 2) return;
        selected = best;
        pointSlider.set(best + 1, { silent: true });
        render();
      };
      plot.svg.addEventListener("click", handler);
      return () => plot.svg.removeEventListener("click", handler);
    });

    function reveal() {
      revealed = true;
      render();
    }

    render();

    const prediction = predictReveal({
      question:
        "In the top panel the raw slope of y on x is shown. Once z is held constant, will the slope of y on x be steeper, flatter or about the same?",
      choices: [
        { value: "steeper", label: "Steeper." },
        { value: "flatter", label: "Flatter." },
        { value: "same", label: "About the same." },
      ],
      gate: [parts.controls],
      onCommit: (guess) => {
        reveal();
        const raw = Math.abs(fit.raw.slope);
        const adjusted = Math.abs(fit.multiple);
        const answer =
          Math.abs(adjusted - raw) < 0.05 * raw
            ? "same"
            : adjusted < raw
              ? "flatter"
              : "steeper";
        return {
          shows: `the slope ${answer === "same" ? "barely moving" : answer === "flatter" ? "flattening" : "steepening"} from ${fmt(fit.raw.slope, 2)} to ${fmt(fit.multiple, 2)}: z raises y and moves with x, so the raw slope carried part of z's effect, and taking z out of both removes it`,
          correct: guess === answer,
        };
      },
    });
    parts.predict.append(prediction.node);
    prediction.node
      .querySelector(".figure-text-button")
      ?.addEventListener("click", reveal);

    const unguard = guardTouchSliders(root);
    const unrepair = repairFocus(root);
    return {
      destroy() {
        for (const remove of listeners) remove();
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
