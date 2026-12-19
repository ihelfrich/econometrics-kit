// Stage 5: weak instruments. Sliders set the first-stage strength π, the
// endogeneity ρ and the sample size n; a chunked Monte Carlo draws OLS and
// 2SLS estimates and builds two histograms against the truth. As π falls,
// 2SLS drifts toward OLS and grows heavy tails.
import { histogram, normalStream, seededRandom } from "./math.js";
import {
  chunkedRunner,
  createPlot,
  drawControls,
  el,
  figureFrame,
  fmt,
  guardTouchSliders,
  liveCaption,
  predictReveal,
  prefersReducedMotion,
  repairFocus,
  sliderRow,
} from "./support.js";

export const WEAK_IV_SEED = 2026;
export const IV_REPLICATIONS = 1000;
export const IV_BETA = 1;
export const PI_VALUES = [0, 0.02, 0.05, 0.1, 0.15, 0.2, 0.3, 0.5, 0.75, 1];
export const N_VALUES = [50, 100, 200, 500, 1000];
export const IV_START = { pi: 0.5, rho: 0.5, n: 200 };
const FRAME = [-1, 3];
const BINS = 40;

/**
 * One sample: z, v and e standard normal; u = ρv + √(1 − ρ²)e, so corr(u, v)
 * = ρ; x = πz + v; y = βx + u. Returns the OLS slope of y on x, the 2SLS
 * (here, instrumental-variables) slope cov(z, y)/cov(z, x), both with a
 * constant, and the first-stage F, the squared t statistic on π̂.
 */
export function ivReplication(normal, { pi, rho, n }) {
  const tail = Math.sqrt(1 - rho * rho);
  let sz = 0;
  let sx = 0;
  let sy = 0;
  let szz = 0;
  let szx = 0;
  let szy = 0;
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const z = normal();
    const v = normal();
    const u = rho * v + tail * normal();
    const x = pi * z + v;
    const y = IV_BETA * x + u;
    sz += z;
    sx += x;
    sy += y;
    szz += z * z;
    szx += z * x;
    szy += z * y;
    sxx += x * x;
    sxy += x * y;
  }
  const Szz = szz - (sz * sz) / n;
  const Szx = szx - (sz * sx) / n;
  const Szy = szy - (sz * sy) / n;
  const Sxx = sxx - (sx * sx) / n;
  const Sxy = sxy - (sx * sy) / n;
  const piHat = Szx / Szz;
  const firstStageRSS = Math.max(0, Sxx - piHat * Szx);
  const s2 = firstStageRSS / (n - 2);
  return {
    ols: Sxy / Sxx,
    tsls: Szy / Szx,
    F: (piHat * piHat * Szz) / s2,
  };
}

/** The value at quantile q of sorted values (linear interpolation, type 7). */
export function quantile(sorted, q) {
  if (!sorted.length) return NaN;
  const at = (sorted.length - 1) * q;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo);
}

/**
 * The order-statistic interval for a median from R draws: ranks
 * R/2 ∓ 1.96·√R/2, about a 95% Monte Carlo interval with no assumption about
 * the shape of the distribution, which matters when it has heavy tails.
 */
export function medianInterval(sorted) {
  const r = sorted.length;
  const half = 1.96 * Math.sqrt(r) * 0.5;
  const lo = Math.max(0, Math.floor(r / 2 - half) - 1);
  const hi = Math.min(r - 1, Math.ceil(r / 2 + half) - 1);
  return [sorted[lo], sorted[hi]];
}

/** Summaries of a set of replications. */
export function ivSummary(draws) {
  const byKey = (key) => draws.map((d) => d[key]).sort((a, b) => a - b);
  const ols = byKey("ols");
  const tsls = byKey("tsls");
  const F = byKey("F");
  const count = draws.length;
  return {
    count,
    olsMedian: quantile(ols, 0.5),
    tslsMedian: quantile(tsls, 0.5),
    tslsInterval: medianInterval(tsls),
    medianBias: quantile(tsls, 0.5) - IV_BETA,
    tslsIQR: quantile(tsls, 0.75) - quantile(tsls, 0.25),
    medianF: quantile(F, 0.5),
    weakShare: F.filter((f) => f < 10).length / count,
    farShare: tsls.filter((b) => Math.abs(b - IV_BETA) > 1).length / count,
    outside: {
      ols: ols.filter((b) => b < FRAME[0] || b >= FRAME[1]).length,
      tsls: tsls.filter((b) => b < FRAME[0] || b >= FRAME[1]).length,
    },
  };
}

/** The whole Monte Carlo at once, from one seeded stream (for tests). */
export function simulateIV(
  { pi, rho, n },
  reps = IV_REPLICATIONS,
  seed = WEAK_IV_SEED,
) {
  const normal = normalStream(seededRandom(seed));
  return Array.from({ length: reps }, () =>
    ivReplication(normal, { pi, rho, n }),
  );
}

/** Where OLS settles in large samples: β + ρ/(1 + π²), since var(x) = π² + 1. */
export function olsLimit(pi, rho) {
  return IV_BETA + rho / (1 + pi * pi);
}

const pct = (share) =>
  share > 0.99 && share < 1
    ? "more than 99%"
    : share > 0 && share < 0.01
      ? "under 1%"
      : `${Math.round(share * 100)}%`;

const figure = {
  id: "weak-iv",
  title: "Weak instruments",
  stage: 5,
  summary:
    "Set the strength of the first stage and watch a Monte Carlo of two-stage least squares drift toward OLS and grow heavy tails.",
  mount(root, { seed = WEAK_IV_SEED } = {}) {
    const parts = figureFrame(root, {
      id: figure.id,
      title: figure.title,
      notice: [
        "The regressor x is endogenous: its own error shares a correlation ρ = 0.5 with the error in y, so least squares is biased. On the seeded run of 1,000 samples of 200, with a strong instrument (π = 0.5, a typical first-stage F of 49.9), the OLS estimates center on 1.40 and the 2SLS estimates on 1.00, the truth. Now turn π down to zero. The 2SLS median moves to 1.48, beside OLS at 1.50, and nothing about the instrument's validity has changed: z is still unrelated to the error in y. What changed is the denominator of cov(z, y)/cov(z, x). When z barely moves x, the sample covariance of z and x is mostly chance correlation between z and x's own error, and that same chance correlation reaches y through ρ, so the ratio ends up estimating what OLS estimates.",
        "The tails are the second lesson, and with one instrument they arrive before the median moves much. At π = 0.1 the typical F is 2.1 and the 2SLS median is still 1.12, but about a quarter of the estimates land more than 1 from the truth; at π = 0 nearly half do, while OLS stays tightly wrong. A denominator near zero now and then makes an estimate enormous, and just-identified 2SLS has no finite mean at all, which is why the figure reports medians. The first-stage F is the warning light. The old rule of thumb asks for F above 10, though a t-test with honest 5% size needs a far stronger first stage (Lee, McCrary, Moreira and Porter, 2022, put the bar near 105).",
      ],
      computes: `<p>Each of the ${IV_REPLICATIONS.toLocaleString("en")} samples draws <var>n</var> observations of <var>z</var>, <var>v</var> and <var>e</var>, independent standard normals, and sets</p>
<ul>
<li><var>u</var> = ρ<var>v</var> + √(1 − ρ²)<var>e</var>, so the two errors have correlation ρ;</li>
<li>first stage <var>x</var> = π<var>z</var> + <var>v</var>; outcome <var>y</var> = β<var>x</var> + <var>u</var>, with β = 1.</li>
</ul>
<p>In each sample, with a constant in every regression:</p>
<ul>
<li>OLS: <var>b</var> = cov(<var>x</var>, <var>y</var>)/var(<var>x</var>), which converges to β + ρ/(1 + π²).</li>
<li>2SLS with one instrument: <var>b</var> = cov(<var>z</var>, <var>y</var>)/cov(<var>z</var>, <var>x</var>), which converges to β when π ≠ 0.</li>
<li>First-stage F: the square of the <var>t</var> statistic on π̂ in the regression of <var>x</var> on <var>z</var>, with conventional standard errors.</li>
</ul>
<p>The histograms show the estimates between −1 and 3 in bins of 0.1; estimates outside that frame are counted beneath. Medians are reported because just-identified 2SLS has no finite mean. The Monte Carlo interval for a median is the pair of order statistics at ranks <var>R</var>/2 ∓ 1.96√<var>R</var>/2. All draws come from one seeded stream of the Kit's generator, so the seeded run is the same in every browser.</p>`,
    });

    const plotOptions = (label, xLabel) => ({
      width: 640,
      height: 210,
      margin: { top: 14, right: 18, bottom: 42, left: 56 },
      x: FRAME,
      y: [0, 1],
      xLabel,
      yLabel: "Samples",
      label,
    });
    const olsPlot = createPlot(
      plotOptions("Histogram of the OLS estimates", "OLS estimate of β"),
    );
    const tslsPlot = createPlot(
      plotOptions("Histogram of the 2SLS estimates", "2SLS estimate of β"),
    );
    const outsideNote = el("p", { class: "figure-help" });
    parts.drawing.append(olsPlot.svg, tslsPlot.svg, outsideNote);

    let params = { ...IV_START };
    let drawSeed = seed;
    let draws = [];
    let settled = null;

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
      readout("True β", "beta"),
      readout("Median OLS estimate", "olsMedian"),
      readout("Median 2SLS estimate", "tslsMedian"),
      readout("Median bias of 2SLS", "medianBias"),
      readout("First-stage F in a typical draw", "medianF"),
      readout("Draws with F below 10", "weakShare"),
      readout("2SLS estimates more than 1 from β", "farShare"),
    );
    const verdict = el("p", { class: "figure-verdict" });
    const progress = el("p", { class: "figure-progress", role: "status" });
    const piSlider = sliderRow({
      label: "First-stage strength π",
      values: PI_VALUES,
      value: IV_START.pi,
      format: (v) => fmt(v, 2),
      describe: (v) => `π ${fmt(v, 2)}`,
      onInput: (v) => {
        params.pi = v;
        run();
      },
    });
    const rhoSlider = sliderRow({
      label: "Endogeneity ρ",
      min: 0,
      max: 0.9,
      step: 0.1,
      value: IV_START.rho,
      format: (v) => fmt(v, 1),
      describe: (v) => `correlation of the errors ${fmt(v, 1)}`,
      onInput: (v) => {
        params.rho = v;
        run();
      },
    });
    const nSlider = sliderRow({
      label: "Sample size n",
      values: N_VALUES,
      value: IV_START.n,
      format: (v) => String(v),
      describe: (v) => `${v} observations in each sample`,
      onInput: (v) => {
        params.n = v;
        run();
      },
    });
    const runControls = drawControls({
      seed,
      noun: "run",
      onDraw: (newSeed) => {
        drawSeed = newSeed;
        run();
      },
    });
    parts.controls.append(
      piSlider.row,
      rhoSlider.row,
      nSlider.row,
      readouts,
      verdict,
      progress,
      runControls.node,
    );
    parts.caption.innerHTML = `Two histograms of <span data-bind="count"></span> estimates of β from samples of <span data-bind="n"></span>, with π = <span data-bind="pi"></span> and ρ = <span data-bind="rho"></span>. The solid line marks the truth, β = 1; the dashed line marks the median OLS estimate, <span data-bind="olsMedian"></span>, on both panels, so the drift of 2SLS toward it can be seen.`;
    const caption = liveCaption(parts.caption);
    const verdictLive = liveCaption(verdict, {
      announce: () => verdict.textContent,
      delay: 300,
    });
    const runner = chunkedRunner();
    let normal = null;

    function drawHistogram(plot, values, color, olsMedian) {
      plot.clear("data");
      plot.clear("overlay");
      const inside = values.filter((v) => v >= FRAME[0] && v < FRAME[1]);
      const hist = histogram(inside, FRAME[0], FRAME[1], BINS);
      const peak = Math.max(10, ...hist.counts);
      plot.setDomains(FRAME, [0, Math.ceil((peak * 1.1) / 10) * 10]);
      for (let k = 0; k < BINS; k++) {
        if (!hist.counts[k]) continue;
        const lo = FRAME[0] + k * hist.width;
        plot.rect(lo, 0, lo + hist.width, hist.counts[k], {
          class: "bar",
          style: `fill: ${color}`,
        });
      }
      const top = plot.y.domain[1];
      plot.line(
        [
          [IV_BETA, 0],
          [IV_BETA, top],
        ],
        { layer: "overlay", style: "stroke: var(--ink); stroke-width: 2" },
      );
      plot.text(IV_BETA + 0.04, top * 0.9, "truth", {
        class: "plot-note",
        style:
          "paint-order: stroke; stroke: #fff; stroke-width: 4px; stroke-linejoin: round",
      });
      if (Number.isFinite(olsMedian)) {
        plot.line(
          [
            [olsMedian, 0],
            [olsMedian, top],
          ],
          {
            layer: "overlay",
            style:
              "stroke: var(--accent); stroke-width: 2; stroke-dasharray: 6 4",
          },
        );
        plot.text(olsMedian + 0.04, top * 0.72, "OLS median", {
          class: "plot-note",
          style:
            "fill: var(--accent); paint-order: stroke; stroke: #fff; stroke-width: 4px; stroke-linejoin: round",
        });
      }
    }

    function drawAll() {
      const olsValues = draws.map((d) => d.ols);
      const tslsValues = draws.map((d) => d.tsls);
      const summary = draws.length ? ivSummary(draws) : null;
      drawHistogram(olsPlot, olsValues, "#8fa4aa", summary?.olsMedian ?? NaN);
      drawHistogram(
        tslsPlot,
        tslsValues,
        "var(--analysis)",
        summary?.olsMedian ?? NaN,
      );
      outsideNote.textContent = summary
        ? summary.outside.tsls + summary.outside.ols === 0
          ? "Every estimate falls inside the frame from −1 to 3."
          : `Outside the frame from −1 to 3: ${summary.outside.ols} OLS and ${summary.outside.tsls} 2SLS estimates.`
        : "";
      caption.update({
        count: draws.length.toLocaleString("en"),
        n: String(params.n),
        pi: fmt(params.pi, 2),
        rho: fmt(params.rho, 1),
        olsMedian: summary ? fmt(summary.olsMedian, 2) : "…",
      });
      return summary;
    }

    function finish() {
      const s = drawAll();
      const values = {
        beta: fmt(IV_BETA, 2),
        olsMedian: fmt(s.olsMedian, 2),
        tslsMedian: fmt(s.tslsMedian, 2),
        medianBias: fmt(s.medianBias, 2),
        medianF: fmt(s.medianF, 1),
        weakShare: pct(s.weakShare),
        farShare: pct(s.farShare),
      };
      for (const span of readouts.querySelectorAll("[data-bind]"))
        span.textContent = values[span.dataset.bind];
      progress.removeAttribute("aria-busy");
      progress.textContent = `${s.count.toLocaleString("en")} samples of ${params.n} drawn. Monte Carlo interval for the 2SLS median: ${fmt(s.tslsInterval[0], 2)} to ${fmt(s.tslsInterval[1], 2)}.`;
      verdict.textContent = describe(s);
      verdictLive.update({});
      settled?.(s);
      settled = null;
    }

    function describe(s) {
      const gap = Math.abs(s.olsMedian - IV_BETA);
      const share = gap > 0.02 ? Math.abs(s.medianBias) / gap : 0;
      const strength =
        s.medianF >= 30
          ? `the first stage is strong (typical F ${fmt(s.medianF, 1)})`
          : s.medianF >= 10
            ? `the first stage is moderate (typical F ${fmt(s.medianF, 1)}, below 10 in ${pct(s.weakShare)} of draws)`
            : `the instrument is weak (typical F ${fmt(s.medianF, 1)}, below 10 in ${pct(s.weakShare)} of draws)`;
      if (params.rho === 0)
        return `With ρ = 0, x is not endogenous: OLS and 2SLS both center on the truth (medians ${fmt(s.olsMedian, 2)} and ${fmt(s.tslsMedian, 2)}), and ${strength}. Here the only cost of 2SLS is its wider spread.`;
      const drift =
        share >= 0.75
          ? "2SLS has drifted almost all the way to OLS"
          : share >= 0.25
            ? `2SLS has covered ${pct(share)} of the distance to OLS`
            : "2SLS centers near the truth";
      return `With π = ${fmt(params.pi, 2)}, ${strength}. ${drift}: median ${fmt(s.tslsMedian, 2)} against OLS at ${fmt(s.olsMedian, 2)} and a truth of 1, with ${pct(s.farShare)} of its estimates more than 1 from the truth.`;
    }

    function run() {
      draws = [];
      normal = normalStream(seededRandom(drawSeed));
      for (const span of readouts.querySelectorAll("[data-bind]"))
        span.textContent = "…";
      const p = { ...params };
      if (prefersReducedMotion()) {
        runner.cancel();
        for (let i = 0; i < IV_REPLICATIONS; i++)
          draws.push(ivReplication(normal, p));
        finish();
        return;
      }
      progress.setAttribute("aria-busy", "true");
      runner.run({
        total: IV_REPLICATIONS,
        step: () => draws.push(ivReplication(normal, p)),
        onProgress: (done, total) => {
          if (done < total) {
            const s = drawAll();
            progress.textContent = `Drawing samples: ${done.toLocaleString("en")} of ${total.toLocaleString("en")}. Median 2SLS so far ${fmt(s.tslsMedian, 2)}.`;
          }
        },
        onDone: () => finish(),
      });
    }

    /** Run at a given π and resolve with the summary once the run is done. */
    function runAt(pi) {
      return new Promise((resolve) => {
        settled = resolve;
        params.pi = pi;
        piSlider.set(pi, { silent: true });
        run();
      });
    }

    // The seeded run is computed at once, so the text and the figure agree.
    normal = normalStream(seededRandom(drawSeed));
    for (let i = 0; i < IV_REPLICATIONS; i++)
      draws.push(ivReplication(normal, params));
    finish();

    const prediction = predictReveal({
      question:
        "Turn the first stage down until π is zero. Where will the median 2SLS estimate land?",
      choices: [
        { value: "truth", label: "At the truth, 1: 2SLS is consistent." },
        { value: "ols", label: "Near the median OLS estimate." },
        {
          value: "zero",
          label: "Near zero, because the instrument explains nothing.",
        },
      ],
      gate: [parts.controls],
      onCommit: async (guess) => {
        const s = await runAt(0);
        return {
          shows: `the 2SLS median at ${fmt(s.tslsMedian, 2)}, beside the OLS median at ${fmt(s.olsMedian, 2)} and far from the truth of 1, with the first-stage F below 10 in ${pct(s.weakShare)} of draws`,
          correct: guess === "ols",
        };
      },
    });
    parts.predict.append(prediction.node);

    const unguard = guardTouchSliders(root);
    const unrepair = repairFocus(root);
    return {
      destroy() {
        runner.cancel();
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
