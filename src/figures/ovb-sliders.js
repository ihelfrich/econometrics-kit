// Stages 0 and 4: omitted-variable bias and its sign. Sliders set γ, the
// effect of an omitted z on y, and δ, the slope of z on x. The scatter shows
// the short regression (y on x) and the long one (y on x and z); the readout
// checks bias = γ·δ against the actual short-minus-long difference; a sign
// chart places the setting in one of four quadrants. A second world, in which
// x has no effect at all, leaves exactly the same records.
import { normalStream, olsFit, olsTwo, seededRandom } from "./math.js";
import {
  clamp,
  createPlot,
  drawControls,
  el,
  figureFrame,
  fmt,
  guardTouchSliders,
  liveCaption,
  nextId,
  predictReveal,
  prefersReducedMotion,
  repairFocus,
  sliderRow,
  svgEl,
} from "./support.js";

export const OVB_SEED = 2026;
export const OVB_N = 80;
export const OVB_BETA = 1;
export const OVB_START = Object.freeze({ gamma: 2, delta: 0.5 });
export const OVB_NEXT = Object.freeze({ gamma: 2, delta: -0.5 });
const GAMMA_RANGE = [-3, 3];
const DELTA_RANGE = [-1.5, 1.5];

/** The seeded standard normals behind every setting. */
export function ovbBase(seed = OVB_SEED, n = OVB_N) {
  const normal = normalStream(seededRandom(seed));
  const x = [];
  const w = [];
  const u = [];
  for (let i = 0; i < n; i++) {
    x.push(normal());
    w.push(normal());
    u.push(normal());
  }
  return { x, w, u };
}

/**
 * World A, where x has an effect: z = δx + w and y = βx + γz + u, β = 1.
 * World B, where it has none: z′ = (βx + γz)/k and y = 0·x + k·z′ + u, with
 * k = √((β + γδ)² + γ²), the population SD of βx + γz, so z′ has variance 1.
 * Both worlds give the same y for every observation; only the unrecorded z
 * differs. Returns the records and the world's own γ, δ and β.
 */
export function ovbWorld(base, { gamma, delta }, world = "A") {
  const xs = base.x.slice();
  const zA = xs.map((x, i) => delta * x + base.w[i]);
  if (world === "A") {
    const ys = xs.map((x, i) => OVB_BETA * x + gamma * zA[i] + base.u[i]);
    return { xs, zs: zA, ys, gamma, delta, beta: OVB_BETA };
  }
  const k = Math.sqrt((OVB_BETA + gamma * delta) ** 2 + gamma ** 2);
  const zs = xs.map((x, i) => (OVB_BETA * x + gamma * zA[i]) / k);
  const ys = zs.map((z, i) => k * z + base.u[i]);
  return {
    xs,
    zs,
    ys,
    gamma: k,
    delta: (OVB_BETA + gamma * delta) / k,
    beta: 0,
  };
}

/**
 * The short and long regressions and the two sides of the exact identity
 * short − long = γ̂ · δ̂, where γ̂ is the long regression's coefficient on z
 * and δ̂ the slope of z on x.
 */
export function ovbFit({ xs, zs, ys }) {
  const short = olsFit(xs, ys);
  const zOnX = olsFit(xs, zs);
  let long = null;
  try {
    long = olsTwo(xs, zs, ys);
  } catch {
    // z is x rescaled (world B with γ = 0): the long regression is undefined.
  }
  return {
    short,
    long,
    gammaHat: long ? long.bz : NaN,
    deltaHat: zOnX.slope,
    product: long ? long.bz * zOnX.slope : NaN,
    difference: long ? short.slope - long.bx : NaN,
  };
}

const signWord = (v) => (v > 0 ? "positive" : v < 0 ? "negative" : "zero");

const figure = {
  id: "ovb-sliders",
  title: "The sign of an omitted-variable bias",
  stage: 4,
  summary:
    "Set how an omitted variable moves y and how it moves with x, predict the sign of the bias, then see the short and long regressions disagree by exactly γ times δ.",
  mount(root, { seed = OVB_SEED } = {}) {
    const openingBase = ovbBase(OVB_SEED);
    const opening = ovbFit(ovbWorld(openingBase, OVB_START));
    const next = ovbFit(ovbWorld(openingBase, OVB_NEXT));
    const parts = figureFrame(root, {
      id: figure.id,
      title: figure.title,
      notice: [
        `Eighty seeded observations are made with a true effect of x on y of 1. A second variable, z, raises y by γ = 2 for each unit and rises with x at δ = 0.5. Leave z out and the short regression of y on x has slope ${fmt(opening.short.slope, 2)}; put it in and the long regression's coefficient on x is ${fmt(opening.long.bx, 2)}, as close to 1 as 80 observations allow. The population bias is γ·δ = 2 × 0.5 = 1. In the sample the bias is γ̂·δ̂ = ${fmt(opening.gammaHat, 3)} × ${fmt(opening.deltaHat, 3)} = ${fmt(opening.product, 6)}, and the short slope minus the long one is ${fmt(opening.difference, 6)}. The two agree to every digit shown because, within a sample, the decomposition is an identity, not an approximation.`,
        `The sign of the bias is the sign of γ times the sign of δ, and the chart beside the sliders puts each setting in its quadrant. Keep γ at 2 but let z fall as x rises, δ = −0.5, and the bias turns negative: the short slope drops to ${fmt(next.short.slope, 2)}, the wrong sign for an effect that is still 1. A confounder can hide an effect or reverse it, and the scatter gives no hint that it has.`,
        "That last point is the reason for the second world. In world B, x does nothing at all, and an unrecorded variable carries the whole association. Switch between the worlds: every point stays where it is, so the short regression is the same in both. Only z, which the records do not contain, tells the worlds apart. Two explanations that leave the same records cannot be separated by those records, however many of them you collect.",
      ],
      computes: `<p>World A: <var>x</var>, <var>w</var> and <var>u</var> are independent standard normals from the Kit's seeded generator, <var>z</var> = δ<var>x</var> + <var>w</var> and <var>y</var> = 1·<var>x</var> + γ<var>z</var> + <var>u</var>.</p>
<ul>
<li>Short regression: least squares of <var>y</var> on a constant and <var>x</var>, slope <var>b̃</var>.</li>
<li>Long regression: least squares of <var>y</var> on a constant, <var>x</var> and <var>z</var>, coefficients <var>b̂</var> on <var>x</var> and γ̂ on <var>z</var>.</li>
<li>Auxiliary regression: <var>z</var> on a constant and <var>x</var>, slope δ̂.</li>
<li>The identity <var>b̃</var> − <var>b̂</var> = γ̂·δ̂ holds exactly in every sample. Its population counterpart is plim <var>b̃</var> = β + γ·Cov(<var>x</var>, <var>z</var>)/Var(<var>x</var>) = β + γδ.</li>
<li>World B: <var>z</var>′ = (<var>x</var> + γ<var>z</var>)/<var>k</var> and <var>y</var> = <var>k</var>·<var>z</var>′ + <var>u</var>, with <var>k</var> = √((1 + γδ)² + γ²) so that <var>z</var>′ has variance 1. Here x has no effect, z′ has effect <var>k</var> and slope (1 + γδ)/<var>k</var> on <var>x</var>, and <var>y</var> is the same number as in world A for every observation.</li>
</ul>`,
    });

    let base = ovbBase(seed);
    let settings = { ...OVB_START };
    let world = "A";
    let animation = null;

    // The scatter with the short and long lines.
    const plot = createPlot({
      width: 640,
      height: 400,
      x: [-3.5, 3.5],
      y: [-10, 10],
      xLabel: "x",
      yLabel: "y",
      label: "",
    });
    // The sign chart: δ across, γ up.
    const chart = createPlot({
      width: 320,
      height: 260,
      margin: { top: 12, right: 12, bottom: 42, left: 46 },
      x: DELTA_RANGE,
      y: GAMMA_RANGE,
      xLabel: "δ, slope of z on x",
      yLabel: "γ, effect of z on y",
      label: "",
    });
    chart.svg.style.maxWidth = "360px";
    parts.drawing.append(plot.svg);

    // Quadrants, drawn once.
    const quadrant = (x0, y0, x1, y1, up, text, tx, ty) => {
      chart.rect(x0, y0, x1, y1, {
        layer: "grid",
        style: `fill: ${up ? "var(--analysis-soft)" : "var(--accent-soft)"};`,
      });
      chart.text(tx, ty, text, {
        layer: "grid",
        class: "plot-note",
        "text-anchor": "middle",
      });
    };
    const drawQuadrants = () => {
      quadrant(0, 0, 1.5, 3, true, "bias up", 0.75, 2.5);
      quadrant(-1.5, -3, 0, 0, true, "bias up", -0.75, -2.7);
      quadrant(-1.5, 0, 0, 3, false, "bias down", -0.75, 2.5);
      quadrant(0, -3, 1.5, 0, false, "bias down", 0.75, -2.7);
      chart.line(
        [
          [0, -3],
          [0, 3],
        ],
        { layer: "grid", class: "axis-line" },
      );
      chart.line(
        [
          [-1.5, 0],
          [1.5, 0],
        ],
        { layer: "grid", class: "axis-line" },
      );
    };
    drawQuadrants();
    // Quadrant fills sit beneath the grid lines and labels.
    for (const rect of [
      ...chart.layers.grid.querySelectorAll("rect"),
    ].reverse())
      chart.layers.grid.prepend(rect);
    const marker = svgEl(
      "g",
      { class: "ovb-marker", "aria-hidden": "true" },
      svgEl("circle", {
        r: 20,
        style: "fill: transparent; touch-action: none; cursor: grab;",
      }),
      svgEl("circle", {
        r: 7,
        style:
          "fill: var(--ink); stroke: #fff; stroke-width: 2; pointer-events: none;",
      }),
    );
    chart.layers.overlay.append(marker);

    // Controls.
    const worldName = nextId("ovb-world");
    const worldField = el("fieldset", { class: "figure-predict-choices" });
    worldField.style.margin = "0";
    worldField.append(
      el("legend", {
        text: "The world that made the records",
        style: "font-weight: 600; margin-bottom: 4px; padding: 0;",
      }),
    );
    const worldInputs = [
      ["A", "World A: x raises y by 1"],
      ["B", "World B: x does nothing"],
    ].map(([value, label]) => {
      const id = nextId("ovb-world-choice");
      const input = el("input", {
        type: "radio",
        id,
        name: worldName,
        value,
        checked: value === "A",
      });
      input.addEventListener("change", () => {
        if (!input.checked) return;
        world = value;
        gammaSlider.input.disabled = world === "B";
        deltaSlider.input.disabled = world === "B";
        render();
      });
      worldField.append(
        el("label", { for: id }, input, el("span", { text: label })),
      );
      return input;
    });
    const gammaSlider = sliderRow({
      label: "Effect of z on y, γ",
      min: GAMMA_RANGE[0],
      max: GAMMA_RANGE[1],
      step: 0.1,
      value: OVB_START.gamma,
      format: (v) => fmt(v, 1),
      describe: (v) => `z changes y by ${fmt(v, 1)} per unit`,
      onInput: (v) => {
        stopAnimation();
        settings.gamma = v;
        render();
      },
    });
    const deltaSlider = sliderRow({
      label: "Slope of z on x, δ",
      min: DELTA_RANGE[0],
      max: DELTA_RANGE[1],
      step: 0.05,
      value: OVB_START.delta,
      describe: (v) => `z changes by ${fmt(v, 2)} per unit of x`,
      onInput: (v) => {
        stopAnimation();
        settings.delta = v;
        render();
      },
    });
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
      readout("True effect of x, β", "beta"),
      readout("Short slope, y on x", "short"),
      readout("Long coefficient on x", "long"),
      readout("Population bias, γ·δ", "bias"),
      readout("In this sample, γ̂·δ̂", "product"),
      readout("Short minus long", "difference"),
    );
    const verdict = el("p", { class: "figure-verdict" });
    const draws = drawControls({
      seed,
      noun: "sample",
      onDraw: (newSeed) => {
        base = ovbBase(newSeed);
        render();
      },
    });
    const chartHelp = el("p", {
      class: "figure-help",
      text: "Drag the dot in the chart to set δ and γ together, or use the sliders.",
    });
    parts.controls.append(
      worldField,
      gammaSlider.row,
      deltaSlider.row,
      chart.svg,
      chartHelp,
      readouts,
      verdict,
      draws.node,
    );
    parts.caption.innerHTML = `<span data-bind="n"></span> observations of x and y. The solid red line is the short regression of y on x, slope <span data-bind="short"></span>; the dashed blue line is the long regression's coefficient on x, <span data-bind="long"></span>, which uses z, a variable the records leave out. <span data-bind="world"></span>`;
    const caption = liveCaption(parts.caption);
    const verdictLive = liveCaption(verdict, {
      announce: () => verdict.textContent,
    });

    const lineThrough = (slope, xBar, yBar, attrs) => {
      const [a, b] = plot.x.domain;
      plot.line(
        [
          [a, yBar + slope * (a - xBar)],
          [b, yBar + slope * (b - xBar)],
        ],
        attrs,
      );
    };

    function render() {
      const records = ovbWorld(base, settings, world);
      const fit = ovbFit(records);
      const { xs, ys } = records;
      const yReach = Math.max(
        6,
        Math.ceil((Math.max(...ys.map(Math.abs)) * 1.08) / 2) * 2,
      );
      plot.setDomains([-3.5, 3.5], [-yReach, yReach]);
      plot.clear("data");
      plot.clear("overlay");
      xs.forEach((x, i) =>
        plot.point(x, ys[i], {
          r: 3.4,
          style: "fill: var(--analysis); opacity: 0.6;",
        }),
      );
      lineThrough(fit.short.slope, fit.short.xBar, fit.short.yBar, {
        class: "fit-line",
        layer: "overlay",
      });
      if (fit.long)
        lineThrough(fit.long.bx, fit.short.xBar, fit.short.yBar, {
          layer: "overlay",
          style:
            "stroke: var(--series-5); stroke-width: 2.5; stroke-dasharray: 8 6;",
        });
      const longText = fit.long ? fmt(fit.long.bx, 2) : "undefined";
      plot.setLabel(
        `Scatter of ${OVB_N} observations of y against x, with the short regression line, slope ${fmt(fit.short.slope, 2)}, and the long regression's slope on x, ${longText}.`,
      );

      const g = records.gamma;
      const d = records.delta;
      const shownG = clamp(g, ...GAMMA_RANGE);
      const shownD = clamp(d, ...DELTA_RANGE);
      marker.setAttribute(
        "transform",
        `translate(${chart.x(shownD)} ${chart.y(shownG)})`,
      );
      const bias = g * d;
      chart.setLabel(
        `Sign chart: δ = ${fmt(d, 2)} and γ = ${fmt(g, 2)} put the setting in the ${bias > 0 ? "bias up" : bias < 0 ? "bias down" : "no bias"} region.`,
      );

      const values = {
        beta: String(records.beta),
        short: fmt(fit.short.slope, 2),
        long: longText,
        bias: `${fmt(g, 2)} × ${fmt(d, 2)} = ${fmt(bias, 2)}`,
        product: fit.long ? fmt(fit.product, 6) : "undefined",
        difference: fit.long ? fmt(fit.difference, 6) : "undefined",
      };
      for (const span of readouts.querySelectorAll("[data-bind]"))
        span.textContent = values[span.dataset.bind];
      caption.update({
        ...values,
        n: String(OVB_N),
        world:
          world === "A"
            ? "These records come from world A, where x raises y by 1."
            : "These records come from world B, where x has no effect; every point is where world A put it.",
      });
      const direction =
        Math.abs(bias) < 1e-9
          ? "so the short regression has no bias in the population"
          : bias > 0
            ? "so the short slope is biased upward"
            : "so the short slope is biased downward";
      const effect =
        g > 0 ? "raises y" : g < 0 ? "lowers y" : "has no effect on y";
      const moves =
        d > 0
          ? "rises as x rises"
          : d < 0
            ? "falls as x rises"
            : "does not move with x";
      const zMoves = `Here z ${effect} (γ = ${fmt(g, 2)}) and ${moves} (δ = ${fmt(d, 2)}), ${direction}`;
      const check = `In this sample γ̂·δ̂ = ${fmt(fit.product, 6)} and short minus long = ${fmt(fit.difference, 6)}, the same to the last digit.`;
      verdict.textContent = !fit.long
        ? `With γ = 0, world B's z′ is x itself, rescaled, so even a record of z′ could not separate the two: the long regression is undefined. The records are those of world A, point for point, and the short slope is ${fmt(fit.short.slope, 2)} in both worlds.`
        : world === "A"
          ? `${zMoves}: the short slope is ${fmt(fit.short.slope, 2)} against a long coefficient of ${fmt(fit.long.bx, 2)} and a true effect of 1. ${check}`
          : `In world B x has no effect, and an unrecorded z′ carries the whole slope: its effect is ${fmt(g, 2)} and it moves ${fmt(d, 2)} per unit of x, so γ·δ = ${fmt(bias, 2)}. The records are those of world A with γ = ${fmt(settings.gamma, 1)} and δ = ${fmt(settings.delta, 2)}, point for point, and the short slope is again ${fmt(fit.short.slope, 2)}; the long coefficient, which needs z′, is ${longText}. ${check}`;
      verdictLive.update({});
      return fit;
    }

    function stopAnimation() {
      if (animation) cancelAnimationFrame(animation);
      animation = null;
    }

    function setSettings(next, { fromChart = false } = {}) {
      settings = { ...settings, ...next };
      gammaSlider.set(settings.gamma, { silent: true });
      deltaSlider.set(settings.delta, { silent: true });
      // Read back the snapped slider values so the figure and sliders agree.
      if (fromChart)
        settings = { gamma: gammaSlider.get(), delta: deltaSlider.get() };
      return render();
    }

    function glide(to) {
      return new Promise((resolve) => {
        stopAnimation();
        const from = { ...settings };
        if (prefersReducedMotion()) {
          resolve(setSettings(to));
          return;
        }
        const start = performance.now();
        const tick = (now) => {
          const k = Math.min(1, (now - start) / 900);
          const eased = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
          if (k < 1) {
            setSettings({
              gamma: from.gamma + (to.gamma - from.gamma) * eased,
              delta: from.delta + (to.delta - from.delta) * eased,
            });
            animation = requestAnimationFrame(tick);
          } else {
            animation = null;
            resolve(setSettings(to));
          }
        };
        animation = requestAnimationFrame(tick);
      });
    }

    // Dragging in the sign chart sets δ and γ together.
    let drag = null;
    const fromChart = (event) => {
      const at = chart.fromEvent(event);
      if (!at) return;
      setSettings(
        {
          delta: clamp(at.x, ...DELTA_RANGE),
          gamma: clamp(at.y, ...GAMMA_RANGE),
        },
        { fromChart: true },
      );
    };
    const down = (event) => {
      if (world !== "A") return;
      if (event.pointerType === "touch" && !marker.contains(event.target))
        return;
      if (event.button !== 0 && event.pointerType === "mouse") return;
      stopAnimation();
      drag = event.pointerId;
      try {
        chart.svg.setPointerCapture(event.pointerId);
      } catch {
        // Without capture the drag still follows inside the chart.
      }
      fromChart(event);
      event.preventDefault();
    };
    const moveDrag = (event) => {
      if (drag !== event.pointerId) return;
      fromChart(event);
    };
    const up = () => {
      drag = null;
    };
    chart.svg.addEventListener("pointerdown", down);
    chart.svg.addEventListener("pointermove", moveDrag);
    chart.svg.addEventListener("pointerup", up);
    chart.svg.addEventListener("pointercancel", up);

    render();

    const prediction = predictReveal({
      question:
        "The figure opens with δ = 0.5, and the short slope sits above the true effect of 1. Next, z will still raise y (γ = 2) but fall as x rises (δ = −0.5). Before the lines move: where will the short regression's slope land?",
      choices: [
        { value: "above", label: "Above 1." },
        { value: "on", label: "At about 1." },
        { value: "below", label: "Below 1." },
      ],
      gate: [parts.controls],
      onCommit: async (guess) => {
        if (world !== "A") {
          world = "A";
          worldInputs[0].checked = true;
          gammaSlider.input.disabled = false;
          deltaSlider.input.disabled = false;
        }
        setSettings({ ...OVB_START });
        const fit = await glide({ ...OVB_NEXT });
        const bias = OVB_NEXT.gamma * OVB_NEXT.delta;
        return {
          shows: `the short slope falling to ${fmt(fit.short.slope, 2)} while the long coefficient stays at ${fmt(fit.long.bx, 2)}: γ is ${signWord(OVB_NEXT.gamma)} and δ is ${signWord(OVB_NEXT.delta)}, so the bias γ·δ = ${fmt(bias, 2)} is negative, as large as the effect itself`,
          correct: guess === "below",
        };
      },
    });
    parts.predict.append(prediction.node);

    const unguard = guardTouchSliders(root);
    const unrepair = repairFocus(root);
    return {
      destroy() {
        stopAnimation();
        chart.svg.removeEventListener("pointerdown", down);
        chart.svg.removeEventListener("pointermove", moveDrag);
        chart.svg.removeEventListener("pointerup", up);
        chart.svg.removeEventListener("pointercancel", up);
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
