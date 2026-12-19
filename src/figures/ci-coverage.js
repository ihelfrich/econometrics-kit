// Stages 1, 4 and 7: coverage of confidence intervals, and what happens to it
// when the unit of dependence is wrong. A program reaches half of G schools;
// each school has 20 pupils. Each replication estimates the program's effect
// and builds two 95 percent intervals from the same estimate: one with the
// conventional standard error, one with the cluster-robust standard error.
import { criticalValue, normalStream, seededRandom } from "./math.js";
import {
  chunkedRunner,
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
} from "./support.js";

export const COVERAGE_SEED = 2026;
export const REPLICATIONS = 2000;
export const PUPILS_PER_SCHOOL = 20;
export const SCHOOL_COUNTS = [6, 10, 20, 30, 50];
export const TRUE_EFFECT = 0.2;
export const LEVEL = 0.95;
export const START = Object.freeze({ schools: 30, icc: 0.1 });
const SHOWN = 100;

/**
 * One simulated study. Schools 0 … G/2 − 1 get the program. A pupil's score
 * is TRUE_EFFECT · program + √ρ · (school shock) + √(1 − ρ) · (own shock),
 * so the total variance is 1 and ρ is the intraclass correlation. With
 * independent data ρ is 0, but the school shocks are still drawn so that a
 * seed gives the same pupils whatever ρ is.
 *
 * The estimate is the slope on the program dummy (the difference in means).
 * Returns the estimate, the conventional standard error (s² (1/n₁ + 1/n₀),
 * s² = SSR / (n − 2)) and the cluster-robust one (CR1: the sandwich with
 * school sums of scores, times G/(G − 1) · (n − 1)/(n − 2)).
 */
export function simulateStudy(
  normal,
  { schools, icc, pupils = PUPILS_PER_SCHOOL },
) {
  const g = schools;
  const m = pupils;
  const n = g * m;
  const treated = g / 2;
  const shared = Math.sqrt(icc);
  const own = Math.sqrt(1 - icc);
  const sums = new Float64Array(g);
  const squares = new Float64Array(g);
  for (let s = 0; s < g; s++) {
    const shock = shared * normal();
    const base = (s < treated ? TRUE_EFFECT : 0) + shock;
    let sum = 0;
    let sq = 0;
    for (let i = 0; i < m; i++) {
      const y = base + own * normal();
      sum += y;
      sq += y * y;
    }
    sums[s] = sum;
    squares[s] = sq;
  }
  let sum1 = 0;
  let sum0 = 0;
  for (let s = 0; s < g; s++) {
    if (s < treated) sum1 += sums[s];
    else sum0 += sums[s];
  }
  const n1 = treated * m;
  const n0 = n - n1;
  const mean1 = sum1 / n1;
  const mean0 = sum0 / n0;
  const estimate = mean1 - mean0;
  // Residuals are deviations from each arm's mean.
  let ssr = 0;
  let scores = 0;
  const xBar = n1 / n;
  for (let s = 0; s < g; s++) {
    const armMean = s < treated ? mean1 : mean0;
    // Σ (y − ȳ_arm)² within the school, from its sum and sum of squares.
    ssr += squares[s] - 2 * armMean * sums[s] + m * armMean * armMean;
    const residualSum = sums[s] - m * armMean;
    const x = s < treated ? 1 : 0;
    scores += ((x - xBar) * residualSum) ** 2;
  }
  const sxx = (n1 * n0) / n;
  const conventional = Math.sqrt((ssr / (n - 2)) * (1 / n1 + 1 / n0));
  const correction = (g / (g - 1)) * ((n - 1) / (n - 2));
  const clustered = Math.sqrt((correction * scores) / (sxx * sxx));
  return { estimate, conventional, clustered };
}

/** The design effect of equal clusters: 1 + (m − 1)ρ. */
export const designEffect = (icc, pupils = PUPILS_PER_SCHOOL) =>
  1 + (pupils - 1) * icc;

/** Critical values for the two intervals: t on n − 2 and on G − 1 df. */
export function criticalValues(schools, pupils = PUPILS_PER_SCHOOL) {
  return {
    conventional: criticalValue(LEVEL, schools * pupils - 2),
    clustered: criticalValue(LEVEL, schools - 1),
  };
}

/** Whether an interval estimate ± crit · se covers the true effect. */
export const covers = (estimate, se, crit) =>
  Math.abs(estimate - TRUE_EFFECT) <= crit * se;

/**
 * A whole run, computed at once: the studies and both coverage rates with
 * their Monte Carlo standard errors √(p(1 − p)/R). Used for the opening
 * draw and by the tests; the figure runs the same steps in chunks.
 */
export function coverageRun({
  seed = COVERAGE_SEED,
  schools = START.schools,
  icc = START.icc,
  clustered = true,
  reps = REPLICATIONS,
} = {}) {
  const normal = normalStream(seededRandom(seed));
  const settings = { schools, icc: clustered ? icc : 0 };
  const crit = criticalValues(schools);
  const studies = [];
  let hitsConventional = 0;
  let hitsClustered = 0;
  for (let r = 0; r < reps; r++) {
    const study = simulateStudy(normal, settings);
    studies.push(study);
    if (covers(study.estimate, study.conventional, crit.conventional))
      hitsConventional += 1;
    if (covers(study.estimate, study.clustered, crit.clustered))
      hitsClustered += 1;
  }
  return {
    studies,
    conventional: rate(hitsConventional, reps),
    clustered: rate(hitsClustered, reps),
  };
}

function rate(hits, reps) {
  const p = hits / reps;
  return { hits, reps, coverage: p, se: Math.sqrt((p * (1 - p)) / reps) };
}

const pct = (p, digits = 1) => fmt(100 * p, digits);

const figure = {
  id: "ci-coverage",
  title: "Coverage of confidence intervals",
  stage: 1,
  summary:
    "Run thousands of 95 percent intervals and count how often they cover the truth, with the right and the wrong unit of dependence.",
  mount(root, { seed = COVERAGE_SEED } = {}) {
    const parts = figureFrame(root, {
      id: figure.id,
      title: figure.title,
      notice: [
        "A 95 percent interval makes a promise about a procedure, not about any one interval: repeat the study many times and about 95 of every 100 intervals should contain the true effect. The figure checks the promise by repeating a study 2,000 times. A program reaches half of 30 schools, 20 pupils in each, and its true effect is 0.20 standard deviations. When every pupil's score is independent of every other, conventional intervals cover the truth in 95.4 percent of the 2,000 seeded studies, within Monte Carlo error of 95.",
        "Now let pupils in a school share a shock, a good principal or a flu outbreak, with intraclass correlation 0.10. The estimate is computed exactly as before, but the conventional standard error still counts 600 independent pupils, when the shared shocks make them worth about 600/2.9 ≈ 207. On the seeded run the conventional intervals cover the truth only 73.0 percent of the time. Cluster-robust intervals, built from school totals with a t on G − 1 degrees of freedom, cover 94.8 percent. The program was assigned to schools, so schools are the units that supply independent information, and the standard error has to count schools.",
        "Slide the number of schools down to 6 and the cluster-robust variance has only six school totals to learn from: its coverage falls to 92.7 percent on the seeded run, even with the t correction, and to 91.3 percent when the pupils are independent. Few clusters are a problem of their own. The usual remedies, the wild cluster bootstrap and randomization inference, are beyond this figure.",
      ],
      computes: `<p>Each replication simulates one study. School <var>s</var> = 1, …, <var>G</var> has <var>m</var> = 20 pupils; the first <var>G</var>/2 schools get the program (<var>x</var> = 1). A pupil's score is <var>y</var> = 0.20<var>x</var> + √ρ·<var>c</var><sub><var>s</var></sub> + √(1 − ρ)·<var>e</var><sub><var>i</var></sub>, with <var>c</var> and <var>e</var> independent standard normals, so ρ is the intraclass correlation and the scores have variance 1. Independent data set ρ = 0.</p>
<ul>
<li>Estimate: the least-squares slope of <var>y</var> on <var>x</var>, which is the difference between the two arms' means.</li>
<li>Conventional standard error: √( <var>s</var>² (1/<var>n</var><sub>1</sub> + 1/<var>n</var><sub>0</sub>) ), with <var>s</var>² the sum of squared residuals over <var>n</var> − 2. Interval: estimate ± <var>t</var><sub>0.975, <var>n</var>−2</sub> × SE.</li>
<li>Cluster-robust standard error (CR1): √( <var>c</var> Σ<sub><var>s</var></sub> (Σ<sub><var>i</var>∈<var>s</var></sub> (<var>x</var><sub><var>i</var></sub> − <var>x̄</var>) <var>ê</var><sub><var>i</var></sub>)² ) / Σ(<var>x</var><sub><var>i</var></sub> − <var>x̄</var>)², with <var>c</var> = <var>G</var>/(<var>G</var> − 1) · (<var>n</var> − 1)/(<var>n</var> − 2). Interval: estimate ± <var>t</var><sub>0.975, <var>G</var>−1</sub> × SE.</li>
<li>Coverage: the share of the <var>R</var> = 2,000 intervals that contain 0.20, with Monte Carlo standard error √( <var>p</var>(1 − <var>p</var>)/<var>R</var> ), about 0.5 points near 95 percent.</li>
<li>Design effect: 1 + (<var>m</var> − 1)ρ, the factor by which shared shocks inflate the variance of a mean of equal clusters; <var>n</var> divided by it is the effective number of independent pupils.</li>
</ul>
<p>Both intervals in a replication come from the same simulated study, so switching between them changes only the widths. The drawing shows the first ${SHOWN} intervals of the run. Every draw comes from the Kit's seeded generator.</p>`,
    });

    // State.
    let schools = START.schools;
    let icc = START.icc;
    let clusteredData = false;
    let robust = false;
    let drawSeed = seed;
    let studies = [];
    let hits = { conventional: 0, clustered: 0 };
    let crit = criticalValues(schools);
    let settled = null;

    // The drawing: a stack of intervals around the true effect.
    const plot = createPlot({
      width: 640,
      height: 440,
      margin: { top: 16, right: 18, bottom: 46, left: 56 },
      x: [-0.4, 0.8],
      y: [0, SHOWN + 1],
      xLabel: "Estimated effect, with its 95 percent interval",
      yLabel: `Study (first ${SHOWN} of ${REPLICATIONS.toLocaleString("en")})`,
      label: "",
    });
    parts.drawing.append(plot.svg);

    // Controls.
    const radioGroup = (legend, name, options, onChange) => {
      const fieldset = el("fieldset", { class: "figure-predict-choices" });
      fieldset.style.margin = "0";
      fieldset.append(
        el("legend", {
          text: legend,
          style: "font-weight: 600; margin-bottom: 4px; padding: 0;",
        }),
      );
      const groupName = nextId(name);
      const inputs = options.map((option, i) => {
        const id = nextId(name);
        const input = el("input", {
          type: "radio",
          id,
          name: groupName,
          value: option.value,
          checked: i === 0,
        });
        input.addEventListener("change", () => {
          if (input.checked) onChange(option.value);
        });
        fieldset.append(
          el("label", { for: id }, input, el("span", { text: option.label })),
        );
        return input;
      });
      return {
        node: fieldset,
        set(value) {
          for (const input of inputs) input.checked = input.value === value;
        },
      };
    };
    const dataChoice = radioGroup(
      "The data",
      "coverage-data",
      [
        { value: "independent", label: "Independent pupils" },
        { value: "clustered", label: "Pupils share a school shock" },
      ],
      (value) => {
        clusteredData = value === "clustered";
        iccSlider.input.disabled = !clusteredData;
        run();
      },
    );
    const intervalChoice = radioGroup(
      "The interval",
      "coverage-se",
      [
        { value: "conventional", label: "Conventional" },
        { value: "clustered", label: "Cluster-robust" },
      ],
      (value) => {
        robust = value === "clustered";
        render();
        report();
      },
    );
    const iccSlider = sliderRow({
      label: "Intraclass correlation ρ",
      min: 0,
      max: 0.5,
      step: 0.01,
      value: START.icc,
      describe: (v) => `intraclass correlation ${fmt(v, 2)}`,
      onInput: (v) => {
        icc = v;
        if (clusteredData) run();
      },
    });
    iccSlider.input.disabled = true;
    const schoolSlider = sliderRow({
      label: "Schools G",
      values: SCHOOL_COUNTS,
      value: START.schools,
      format: (v) => String(v),
      describe: (v) => `${v} schools of ${PUPILS_PER_SCHOOL} pupils`,
      onInput: (v) => {
        schools = v;
        run();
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
      readout("Conventional coverage", "conv"),
      readout("Cluster-robust coverage", "clus"),
      readout("Design effect, 1 + (m − 1)ρ", "deff"),
      readout("Effective pupils, n ÷ design effect", "eff"),
    );
    const verdict = el("p", { class: "figure-verdict" });
    const progress = el("p", { class: "figure-progress", role: "status" });
    const draws = drawControls({
      seed,
      noun: "run of studies",
      onDraw: (newSeed) => {
        drawSeed = newSeed;
        run();
      },
    });
    parts.controls.append(
      dataChoice.node,
      iccSlider.row,
      schoolSlider.row,
      intervalChoice.node,
      readouts,
      verdict,
      progress,
      draws.node,
    );
    parts.caption.innerHTML = `The first ${SHOWN} of <span data-bind="count"></span> simulated studies, each with its <span data-bind="kind"></span> 95 percent interval. The dashed vertical line is the true effect, 0.20; the <span data-bind="misses"></span> intervals drawn thick and red miss it.`;
    const caption = liveCaption(parts.caption);
    const verdictLive = liveCaption(verdict, {
      announce: () => verdict.textContent,
      delay: 300,
    });

    const runner = chunkedRunner();
    let normal = null;

    function settings() {
      return { schools, icc: clusteredData ? icc : 0 };
    }

    function shownKind() {
      return robust ? "clustered" : "conventional";
    }

    function domainFor() {
      // One scale for both kinds of interval, so switching compares widths.
      let reach = 0.3;
      for (const s of studies.slice(0, SHOWN)) {
        reach = Math.max(
          reach,
          Math.abs(s.estimate - TRUE_EFFECT) +
            Math.max(
              crit.conventional * s.conventional,
              crit.clustered * s.clustered,
            ),
        );
      }
      const step = reach > 1 ? 0.5 : 0.2;
      const half = Math.ceil((reach * 1.05) / step) * step;
      return [TRUE_EFFECT - half, TRUE_EFFECT + half];
    }

    function render() {
      plot.clear("data");
      plot.clear("overlay");
      plot.setDomains(domainFor(), [0, SHOWN + 1]);
      const kind = shownKind();
      const c = crit[kind];
      let misses = 0;
      const shown = studies.slice(0, SHOWN);
      shown.forEach((s, i) => {
        const se = s[kind];
        const hit = covers(s.estimate, se, c);
        if (!hit) misses += 1;
        const row = SHOWN - i;
        plot.line(
          [
            [s.estimate - c * se, row],
            [s.estimate + c * se, row],
          ],
          {
            style: hit
              ? "stroke: var(--analysis); stroke-width: 2; opacity: 0.75;"
              : "stroke: var(--accent); stroke-width: 3.5;",
            "data-miss": hit ? null : "true",
          },
        );
        plot.point(s.estimate, row, {
          r: 1.8,
          style: `fill: ${hit ? "var(--ink)" : "var(--accent-dark)"};`,
        });
      });
      plot.line(
        [
          [TRUE_EFFECT, 0],
          [TRUE_EFFECT, SHOWN + 1],
        ],
        { class: "mean-line", layer: "overlay" },
      );
      plot.setLabel(
        `${shown.length} confidence intervals stacked from top to bottom; ${misses} of them miss the true effect of 0.20.`,
      );
      caption.update({
        count: studies.length.toLocaleString("en"),
        kind: robust ? "cluster-robust" : "conventional",
        misses: String(misses),
      });
    }

    function rates() {
      const count = studies.length;
      const make = (h) => {
        const p = count ? h / count : NaN;
        return { coverage: p, se: Math.sqrt((p * (1 - p)) / count) };
      };
      return {
        conventional: make(hits.conventional),
        clustered: make(hits.clustered),
      };
    }

    function report() {
      const r = rates();
      const rho = clusteredData ? icc : 0;
      const deff = designEffect(rho);
      const n = schools * PUPILS_PER_SCHOOL;
      const values = {
        conv: `${pct(r.conventional.coverage)}% (± ${pct(r.conventional.se)})`,
        clus: `${pct(r.clustered.coverage)}% (± ${pct(r.clustered.se)})`,
        deff: fmt(deff, 2),
        eff: `${Math.round(n / deff)} of ${n}`,
      };
      for (const span of readouts.querySelectorAll("[data-bind]"))
        span.textContent = values[span.dataset.bind];
      const kind = shownKind();
      const shown = r[kind];
      const data = clusteredData
        ? `pupils in ${schools} schools share a shock (ρ = ${fmt(icc, 2)})`
        : `all ${n} pupils in ${schools} schools are independent`;
      const label = robust ? "cluster-robust" : "conventional";
      const gap = shown.coverage - LEVEL;
      const judgement =
        Math.abs(gap) <= 2 * shown.se
          ? "within Monte Carlo error of the promised 95"
          : gap < 0
            ? `${fmt(-100 * gap, 1)} points short of the promised 95`
            : `${fmt(100 * gap, 1)} points above the promised 95`;
      verdict.textContent = `When ${data}, ${pct(shown.coverage)} percent of ${studies.length.toLocaleString("en")} ${label} intervals cover the true effect (Monte Carlo error ${pct(shown.se)} points), ${judgement}.`;
      verdictLive.update({});
    }

    function tally(study) {
      studies.push(study);
      if (covers(study.estimate, study.conventional, crit.conventional))
        hits.conventional += 1;
      if (covers(study.estimate, study.clustered, crit.clustered))
        hits.clustered += 1;
    }

    function progressText(done) {
      const r = rates()[shownKind()];
      return done < REPLICATIONS
        ? `Running studies: ${done.toLocaleString("en")} of ${REPLICATIONS.toLocaleString("en")}. Coverage so far ${pct(r.coverage)}% (Monte Carlo error ${pct(r.se)}).`
        : `${REPLICATIONS.toLocaleString("en")} studies run. Coverage ${pct(r.coverage)}% (Monte Carlo error ${pct(r.se)} points).`;
    }

    function finish() {
      progress.removeAttribute("aria-busy");
      progress.textContent = progressText(studies.length);
      render();
      report();
      settled?.(rates());
      settled = null;
    }

    function begin() {
      studies = [];
      hits = { conventional: 0, clustered: 0 };
      crit = criticalValues(schools);
      normal = normalStream(seededRandom(drawSeed));
    }

    function run() {
      begin();
      const now = settings();
      for (const span of readouts.querySelectorAll("[data-bind]"))
        span.textContent = "…";
      if (prefersReducedMotion()) {
        runner.cancel();
        for (let r = 0; r < REPLICATIONS; r++)
          tally(simulateStudy(normal, now));
        finish();
        return;
      }
      progress.setAttribute("aria-busy", "true");
      let lastDraw = 0;
      runner.run({
        total: REPLICATIONS,
        step: () => tally(simulateStudy(normal, now)),
        onProgress: (done) => {
          progress.textContent = progressText(done);
          if (done - lastDraw >= 250 || (lastDraw === 0 && done >= SHOWN)) {
            lastDraw = done;
            render();
          }
        },
        onDone: finish,
      });
    }

    /** Run with given data and resolve with the coverage rates when done. */
    function runWith({ clustered: cl }) {
      return new Promise((resolve) => {
        settled = resolve;
        clusteredData = cl;
        dataChoice.set(cl ? "clustered" : "independent");
        iccSlider.input.disabled = !cl;
        run();
      });
    }

    // The seeded run is computed at once, so the text and figure agree.
    begin();
    for (let r = 0; r < REPLICATIONS; r++)
      tally(simulateStudy(normal, settings()));
    finish();

    const prediction = predictReveal({
      question:
        "The run below treats every pupil as independent. Suppose instead that pupils in a school share a shock, with intraclass correlation 0.10, and the intervals stay conventional. What share of the 95 percent intervals will cover the true effect?",
      choices: [
        { value: "95", label: "About 95 percent, as promised." },
        { value: "90", label: "About 90 percent." },
        { value: "75", label: "About 75 percent." },
        { value: "50", label: "About half." },
      ],
      gate: [parts.controls],
      onCommit: async (guess) => {
        robust = false;
        intervalChoice.set("conventional");
        if (icc !== START.icc) {
          icc = START.icc;
          iccSlider.set(START.icc, { silent: true });
        }
        const before = rates().conventional.coverage;
        const wasClustered = clusteredData;
        const after = (await runWith({ clustered: true })).conventional
          .coverage;
        return {
          shows: `${pct(after)} percent of conventional intervals covering the truth${wasClustered ? "" : `, down from ${pct(before)} percent with independent pupils`}: the shared shocks make 600 pupils worth about 207 independent ones, and the conventional standard error does not know it`,
          correct: guess === "75",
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
