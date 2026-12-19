// Stage 1: the standard deviation of the data against the standard error of
// the mean. A fixed population of weekly hours sits in the top panel; the
// bottom panel builds up a histogram of 1,000 sample means of size n.
import {
  drawSample,
  hoursPopulation,
  histogram,
  mean,
  populationSD,
  runningMoments,
  sampleMean,
  sampleSD,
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
  monteCarlo,
  predictReveal,
  prefersReducedMotion,
  repairFocus,
  sliderRow,
} from "./support.js";

export const SAMPLING_SEED = 2026;
export const POPULATION_SEED = 1901;
export const SAMPLE_SIZES = [4, 9, 16, 25, 36, 49, 64, 100, 144, 225, 400];
export const REPLICATIONS = 1000;
const START_N = 25;
const HOURS = [0, 80];
const BIN = 0.5;

const figure = {
  id: "sampling-se",
  title: "The spread of the data and the spread of the mean",
  stage: 1,
  summary:
    "Draw samples from a fixed population and watch the spread of the sample means shrink with n while the spread of the data stays put.",
  mount(root, { seed = SAMPLING_SEED } = {}) {
    const population = hoursPopulation(2000, POPULATION_SEED);
    const mu = mean(population);
    const sigma = populationSD(population);
    const parts = figureFrame(root, {
      id: figure.id,
      title: figure.title,
      notice: [
        `Two spreads are on screen, and they answer different questions. The top panel is the data: 2,000 weekly hours of paid work, with mean ${fmt(mu, 1)} and standard deviation ${fmt(sigma, 1)} hours. That spread describes people, and it does not shrink when you collect more of them. The bottom panel is the sampling distribution of the mean. On the seeded draw, 1,000 samples of 25 people give means that spread only 2.71 hours, close to the ${fmt(sigma / Math.sqrt(25), 2)} that σ/√n predicts.`,
        `Move n and watch which numbers change. The standard deviation within one sample, s, is an estimate of σ: it wanders around ${fmt(sigma, 0)} from sample to sample, more tightly as n grows, but it does not shrink toward zero. The standard error does, with the square root of n, so quadrupling the sample halves it: at n = 100 the seeded means spread 1.27 hours. A standard error is a statement about the estimate, not about the people in the data.`,
      ],
      computes: `<p>Each sample takes <var>n</var> values at random, with replacement, from the 2,000 hours in the top panel and records their mean <var>x̄</var>. The figure repeats this ${REPLICATIONS.toLocaleString("en")} times for every setting.</p>
<ul>
<li>Standard deviation of the data: σ = √( Σ (<var>x</var><sub><var>i</var></sub> − μ)² / <var>N</var> ), with <var>N</var> = 2,000.</li>
<li>Standard deviation within one sample: <var>s</var> = √( Σ (<var>x</var><sub><var>i</var></sub> − <var>x̄</var>)² / (<var>n</var> − 1) ).</li>
<li>Standard error of the mean: σ / √<var>n</var>, the spread theory predicts for <var>x̄</var>.</li>
<li>Spread of the sample means: the standard deviation of the ${REPLICATIONS.toLocaleString("en")} values of <var>x̄</var>. Its Monte Carlo error is about SD / √(2(<var>R</var> − 1)) after <var>R</var> samples.</li>
</ul>
<p>The population and the samples come from the Kit's seeded generator, so the seeded draw is the same in every browser.</p>`,
    });

    // The drawing: the data above, the sample means below, on one scale.
    const top = createPlot({
      width: 640,
      height: 220,
      x: HOURS,
      y: [0, 1],
      xLabel: "Weekly hours of paid work",
      yLabel: "People",
      label: "Histogram of the population of weekly hours",
    });
    const bottom = createPlot({
      width: 640,
      height: 240,
      x: HOURS,
      y: [0, 1],
      xLabel: "Mean hours in a sample",
      yLabel: "Samples",
      label: "Histogram of sample means",
    });
    parts.drawing.append(top.svg, bottom.svg);

    const popHist = histogram(population, HOURS[0], HOURS[1], 40);
    top.setDomains(HOURS, [0, Math.max(...popHist.counts) * 1.1]);
    for (let k = 0; k < popHist.counts.length; k++) {
      const lo = HOURS[0] + k * popHist.width;
      top.rect(lo, 0, lo + popHist.width, popHist.counts[k], {
        class: "bar bar-data",
      });
    }
    top.rect(mu - sigma, 0, mu + sigma, top.y.domain[1], {
      class: "spread-band",
      layer: "overlay",
    });
    top.line(
      [
        [mu, 0],
        [mu, top.y.domain[1]],
      ],
      { class: "mean-line", layer: "overlay" },
    );
    top.text(mu + sigma + 1, top.y.domain[1] * 0.85, "±1 SD of the data", {
      class: "plot-note",
    });

    // Readouts and controls.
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
      readout("SD of the data, σ", "sigma"),
      readout("SD within one sample, s", "s"),
      readout("Standard error, σ/√n", "se"),
      readout("Spread of the sample means", "spread"),
    );
    const verdict = el("p", { class: "figure-verdict" });
    let n = START_N;
    let means = [];
    let moments = runningMoments();
    let drawSeed = seed;
    let settled = null;

    const slider = sliderRow({
      label: "Sample size n",
      values: SAMPLE_SIZES,
      value: START_N,
      format: (v) => String(v),
      describe: (v) => `${v} people in each sample`,
      onInput: (v) => {
        n = v;
        run();
      },
    });
    const draws = drawControls({
      seed,
      noun: "draw of samples",
      onDraw: (newSeed) => {
        drawSeed = newSeed;
        run();
      },
    });
    const sim = monteCarlo({
      total: REPLICATIONS,
      sample: () => {
        const value = sampleMean(population, n, random);
        means.push(value);
        return value;
      },
      describe: (s) =>
        s.count < REPLICATIONS
          ? `Drawing samples: ${s.count.toLocaleString("en")} of ${REPLICATIONS.toLocaleString("en")}. Spread so far ${fmt(s.sd, 2)} (Monte Carlo error ${fmt(sdError(s), 2)}).`
          : `${REPLICATIONS.toLocaleString("en")} samples of ${n} drawn. Their means spread ${fmt(s.sd, 2)} hours (Monte Carlo error ${fmt(sdError(s), 2)}).`,
      onProgress: () => drawMeans(),
      onDone: () => finish(),
    });
    let random = seededRandom(drawSeed);

    parts.controls.append(slider.row, readouts, verdict, sim.node, draws.node);
    parts.caption.innerHTML = `The top panel holds the population: 2,000 weekly hours, mean <span data-bind="mu"></span>, standard deviation <span data-bind="sigma"></span>. The bottom panel holds <span data-bind="count"></span> means of samples of <span data-bind="n"></span>, drawn on the same scale; the shaded bands mark one standard deviation either side of each centre.`;
    const caption = liveCaption(parts.caption);
    const verdictLive = liveCaption(verdict, {
      announce: () => verdict.textContent,
      delay: 300,
    });

    function sdError(s) {
      return s.count > 1 ? s.sd / Math.sqrt(2 * (s.count - 1)) : NaN;
    }

    function oneSampleSD() {
      // A separate stream so s does not disturb the seeded means.
      const sample = drawSample(population, n, seededRandom(drawSeed + 1));
      return n > 1 ? sampleSD(sample) : NaN;
    }

    function drawMeans() {
      bottom.clear("data");
      bottom.clear("overlay");
      const hist = histogram(
        means,
        HOURS[0],
        HOURS[1],
        (HOURS[1] - HOURS[0]) / BIN,
      );
      const peak = Math.max(10, ...hist.counts);
      bottom.setDomains(HOURS, [0, Math.ceil((peak * 1.15) / 10) * 10]);
      for (let k = 0; k < hist.counts.length; k++) {
        if (!hist.counts[k]) continue;
        const lo = HOURS[0] + k * BIN;
        bottom.rect(lo, 0, lo + BIN, hist.counts[k], {
          class: "bar bar-means",
        });
      }
      if (means.length > 1) {
        const centre = mean(means);
        const spread = sampleSD(means);
        bottom.rect(centre - spread, 0, centre + spread, bottom.y.domain[1], {
          class: "spread-band",
          layer: "overlay",
        });
      }
      bottom.line(
        [
          [mu, 0],
          [mu, bottom.y.domain[1]],
        ],
        { class: "mean-line", layer: "overlay" },
      );
      caption.update({
        mu: `${fmt(mu, 1)} hours`,
        sigma: `${fmt(sigma, 1)} hours`,
        count: means.length.toLocaleString("en"),
        n: String(n),
      });
    }

    function finish() {
      drawMeans();
      const spread = sampleSD(means);
      const se = sigma / Math.sqrt(n);
      for (const span of readouts.querySelectorAll("[data-bind]")) {
        const key = span.dataset.bind;
        span.textContent = {
          sigma: `${fmt(sigma, 2)} hours`,
          s: `${fmt(oneSampleSD(), 2)} hours`,
          se: `${fmt(se, 2)} hours`,
          spread: `${fmt(spread, 2)} hours`,
        }[key];
      }
      verdict.textContent = `With n = ${n}, the sample means spread ${fmt(spread, 2)} hours around the population mean; the data spread ${fmt(sigma / spread, 1)} times as widely.`;
      verdictLive.update({});
      settled?.({ n, spread });
      settled = null;
    }

    function run() {
      means = [];
      moments = runningMoments();
      random = seededRandom(drawSeed);
      for (const span of readouts.querySelectorAll("[data-bind]"))
        span.textContent = "…";
      if (prefersReducedMotion()) {
        sim.cancel();
        for (let i = 0; i < REPLICATIONS; i++) {
          const value = sampleMean(population, n, random);
          means.push(value);
          moments.add(value);
        }
        sim.node.textContent = `${REPLICATIONS.toLocaleString("en")} samples of ${n} drawn. Their means spread ${fmt(moments.sd, 2)} hours (Monte Carlo error ${fmt(moments.sd / Math.sqrt(2 * (REPLICATIONS - 1)), 2)}).`;
        finish();
        return;
      }
      sim.run(moments);
    }

    /** Run at a given n and resolve with the spread once the run is done. */
    function runAt(value) {
      return new Promise((resolve) => {
        settled = resolve;
        n = value;
        slider.set(value, { silent: true });
        run();
      });
    }

    // The seeded draw is computed at once, so the text and figure agree.
    for (let i = 0; i < REPLICATIONS; i++) {
      const value = sampleMean(population, n, random);
      means.push(value);
      moments.add(value);
    }
    sim.node.textContent = `${REPLICATIONS.toLocaleString("en")} samples of ${n} drawn. Their means spread ${fmt(moments.sd, 2)} hours (Monte Carlo error ${fmt(moments.sd / Math.sqrt(2 * (REPLICATIONS - 1)), 2)}).`;
    finish();

    const prediction = predictReveal({
      question:
        "If n quadruples, from 25 to 100, what happens to the spread of the sample means?",
      choices: [
        { value: "quarter", label: "It shrinks to a quarter." },
        { value: "half", label: "It halves." },
        { value: "little", label: "It shrinks, but by less than half." },
        { value: "same", label: "It stays about the same." },
      ],
      gate: [parts.controls],
      onCommit: async (guess) => {
        if (n !== START_N) await runAt(START_N);
        const before = sampleSD(means);
        const { spread: after } = await runAt(START_N * 4);
        const ratio = after / before;
        return {
          shows: `the spread falling from ${fmt(before, 2)} to ${fmt(after, 2)} hours, ${ratio > 0.4 && ratio < 0.6 ? "about half" : `${fmt(ratio, 2)} times`} what it was, because the standard error moves with √n`,
          correct: guess === "half",
        };
      },
    });
    parts.predict.append(prediction.node);

    const unguard = guardTouchSliders(root);
    const unrepair = repairFocus(root);
    return {
      destroy() {
        sim.cancel();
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
