// Paired or independent. The same kind of numbers can come from units
// measured twice or from two separate groups, and the test, its degrees of
// freedom and its t statistic all follow from which. The commonest slip,
// counting each unit twice, is a listed mistake wherever it can be made, and
// the hypotheses are written from a stated claim before any p-value is read.
import jstat from "jstat";
import {
  bind,
  choiceFields,
  fixed,
  keepMistakes,
  prose,
  round,
  shuffleChoices,
} from "../generate.js";

const { jStat } = jstat;

// Units measured before and after a change. `claim` is the direction the
// change is hoped to move the outcome: -1 lowers it, +1 raises it.
const STORIES = [
  {
    units: "clinics",
    unit: "clinic",
    measure: "average wait (minutes)",
    what: "wait",
    first: "March",
    second: "June",
    a: "March",
    b: "June",
    change: "a new booking system",
    claimText: "the new booking system shortens waits",
    changedText: "waits changed after the new booking system",
    claim: -1,
    mean: [22, 40],
    sd: [5, 11],
    d: 1,
  },
  {
    units: "students",
    unit: "student",
    measure: "score on a 50-point quiz",
    what: "score",
    first: "a pretest",
    second: "a posttest",
    a: "pretest",
    b: "posttest",
    change: "a week of tutoring",
    claimText: "the week of tutoring raises scores",
    changedText: "scores changed after the week of tutoring",
    claim: 1,
    mean: [24, 36],
    sd: [5, 9],
    d: 1,
  },
  {
    units: "households",
    unit: "household",
    measure: "weekly electricity use (kilowatt-hours)",
    what: "electricity use",
    first: "the month before a smart meter was installed",
    second: "the month after",
    a: "before",
    b: "after",
    change: "a smart meter",
    claimText: "smart meters reduce electricity use",
    changedText: "electricity use changed after the smart meters went in",
    claim: -1,
    mean: [140, 220],
    sd: [25, 50],
    d: 0,
  },
  {
    units: "stores",
    unit: "store",
    measure: "weekly sales (thousands of dollars)",
    what: "sales",
    first: "the four weeks before a new layout",
    second: "the four weeks after",
    a: "before",
    b: "after",
    change: "a new layout",
    claimText: "the new layout increases sales",
    changedText: "sales changed after the new layout",
    claim: 1,
    mean: [40, 90],
    sd: [8, 20],
    d: 1,
  },
];

const SIZES = [12, 15, 18, 20, 24, 30, 40, 60, 120];

// Descriptions of a design. `paired` says whether the two columns come from
// the same units (or matched pairs); `why` is the sentence that settles it.
const DESIGNS = [
  {
    paired: true,
    text: (s, n) =>
      `The same ${n} ${s.units} recorded their ${s.measure} in ${s.first} and again in ${s.second}, after ${s.change}.`,
    why: (s) =>
      `Each ${s.unit} appears in both columns, so its two numbers share whatever makes that ${s.unit} high or low.`,
  },
  {
    paired: true,
    text: (s, n) =>
      `${n * 2} ${s.units} were sorted into ${n} pairs that look alike before the study. In each pair a coin decided which one got ${s.change}, and both recorded their ${s.measure} in ${s.second}.`,
    why: (s) =>
      `The ${s.units} were matched before the coin was tossed, so each pair is one comparison: the two numbers in a pair belong together even though they come from different ${s.units}.`,
  },
  {
    paired: false,
    text: (s, n) =>
      `${n} ${s.units} got ${s.change} and ${n} other ${s.units} did not. Both groups recorded their ${s.measure} in ${s.second}.`,
    why: (s) =>
      `Each ${s.unit} appears once, in one group or the other. Equal group sizes do not make a pairing: no ${s.unit} in one group belongs with any particular ${s.unit} in the other.`,
  },
  {
    paired: false,
    text: (s, n) =>
      `In ${s.first}, a survey drew ${n} ${s.units} at random and recorded their ${s.measure}. In ${s.second}, after ${s.change}, a fresh random draw of ${n} ${s.units} was surveyed the same way.`,
    why: (s) =>
      `The two draws are different ${s.units}. Two dates and two columns of equal length do not make a pairing; only the same ${s.unit}, or a matched pair, does.`,
  },
];

const whichDesign = {
  id: "which-design",
  contrast: "paired-independent",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES);
    const design = r.pick(DESIGNS);
    const n = r.pick(SIZES);
    const options = [
      `Paired: each row holds two numbers that belong together, so the test works with the ${n} differences`,
      `Independent: two separate groups, compared with a two-sample t test`,
      `Paired, because the two columns have the same number of ${story.units}`,
      `Independent, because the two columns were recorded at different times`,
    ];
    const correct = design.paired ? 0 : 1;
    const feedback = design.paired
      ? {
          1: `${design.why(story)} Treating the columns as independent groups throws away that link and leaves the variation between ${story.units} in the standard error.`,
          2: `Paired is right, but not for that reason. Two separate groups of ${n} would have equal columns too. What makes a pairing is that the two numbers in a row come from the same ${story.unit} or a matched pair.`,
          3: `Timing does not decide it. ${design.why(story)}`,
        }
      : {
          0: `${design.why(story)} There is no row to take a difference within.`,
          2: `Equal group sizes are a coincidence of the design, not a pairing. ${design.why(story)}`,
          3: `Independent is right, but not because of the dates: the same ${story.units} measured at two times would be paired. ${design.why(story)}`,
        };
    return {
      prompt: `${design.text(story, n)}\n\nWhich analysis does this design call for?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, correct, rng, feedback), {
        correct: design.paired
          ? "Right: the two numbers in each row belong together."
          : "Right: each unit appears once, in one group.",
      }),
      explanation: design.paired
        ? `${design.why(story)} The paired t test works with the ${n} within-pair differences, which removes what the two numbers share, and has ${n - 1} degrees of freedom.`
        : `${design.why(story)} The comparison is between two independent groups, and the pooled two-sample t test has ${n} + ${n} − 2 = ${2 * n - 2} degrees of freedom.`,
      tool: design.paired
        ? "a paired t test on the within-pair differences"
        : "a two-sample t test on two independent groups",
    };
  },
};

const dfPaired = {
  id: "df-paired",
  contrast: "paired-df",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES);
    const n = r.pick(SIZES);
    const answer = n - 1;
    return {
      prompt: `A data set holds ${2 * n} numbers: the ${story.measure} of ${n} ${story.units}, each recorded in ${story.first} and again in ${story.second}.\n\nAnalyzed as a paired t test, how many degrees of freedom does the test have?`,
      kind: "number",
      answer,
      decimals: 0,
      feedback: {
        correct: `Right: ${n} differences, so ${n} − 1 = ${answer}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: 2 * n - 2,
              message: `That counts each ${story.unit} twice. The ${2 * n} numbers come from only ${n} ${story.units}; the paired test reduces them to ${n} differences, and the degrees of freedom are ${n} − 1.`,
            },
            {
              value: 2 * n - 1,
              message: `That treats the ${2 * n} numbers as one sample of ${2 * n} independent values. They are ${n} ${story.units} measured twice, so there are ${n} differences and ${n} − 1 degrees of freedom.`,
            },
            {
              value: n,
              message: `There are ${n} differences, but one degree of freedom goes to estimating their mean before their spread is measured: ${n} − 1.`,
            },
            {
              value: n - 2,
              message: `A paired test estimates one mean, the mean difference, so it loses one degree of freedom, not two: ${n} − 1.`,
            },
          ],
          0,
        ),
        default: `A paired t test is a one-sample t test on the differences: count the differences and subtract one.`,
      },
      explanation: `The paired test turns each ${story.unit}'s two numbers into one difference, leaving ${n} values. It is a one-sample t test on those ${n} differences, so it has ${n} − 1 = ${answer} degrees of freedom, however many numbers the file holds.`,
    };
  },
};

const dfIndependent = {
  id: "df-independent",
  contrast: "paired-df",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES);
    const n1 = r.pick(SIZES);
    const n2 = rng() < 0.5 ? n1 : r.pick(SIZES.filter((s) => s !== n1));
    const answer = n1 + n2 - 2;
    const small = Math.min(n1, n2);
    return {
      prompt: `A data set holds ${n1 + n2} numbers: the ${story.measure} of ${n1} ${story.units} that got ${story.change} and of ${n2} different ${story.units} that did not, all recorded in ${story.second}.\n\nAnalyzed with a pooled two-sample t test (equal variances assumed), how many degrees of freedom does the test have?`,
      kind: "number",
      answer,
      decimals: 0,
      feedback: {
        correct: `Right: ${n1} + ${n2} − 2 = ${answer}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: small - 1,
              message:
                n1 === n2
                  ? `That is the paired count, as if each ${story.unit} in one group were matched with one in the other. These are ${n1 + n2} different ${story.units}, each contributing its own information, and the pooled test has ${n1} + ${n2} − 2 degrees of freedom.`
                  : `min(n₁, n₂) − 1 is a conservative bound some textbooks use for Welch's test, which does not pool the variances. The pooled test has ${n1} + ${n2} − 2 degrees of freedom.`,
            },
            {
              value: n1 + n2 - 1,
              message: `The pooled test estimates two means, one per group, so it loses two degrees of freedom: ${n1} + ${n2} − 2.`,
            },
            {
              value: n1 + n2,
              message: `Each group's mean is estimated before its spread is measured, which costs one degree of freedom per group: ${n1} + ${n2} − 2.`,
            },
          ],
          0,
        ),
        default: `The pooled two-sample test has (n₁ − 1) + (n₂ − 1) degrees of freedom.`,
      },
      explanation: `Each group contributes its own deviations from its own mean: ${n1} − 1 from one and ${n2} − 1 from the other, so ${answer} in all. Had the same ${n1} ${story.units} been measured twice instead, the paired test would have only ${n1 - 1}.`,
    };
  },
};

/** Before and after columns with correlated spreads, rounded as reported. */
function drawColumns(r, story) {
  const n = r.pick([10, 12, 15, 16, 20, 25, 30]);
  const d = story.d;
  const sdA = round(r.uniform(...story.sd), d);
  const sdB = round(sdA * r.uniform(0.85, 1.15), d);
  const rho = r.uniform(0.6, 0.92);
  const sdDiffRaw = Math.sqrt(sdA ** 2 + sdB ** 2 - 2 * rho * sdA * sdB);
  const sdDiff = Math.max(10 ** -d, round(sdDiffRaw, d));
  const meanA = round(r.uniform(...story.mean), d);
  const shift = story.claim * r.uniform(0.5, 1.1) * sdDiffRaw;
  const meanB = round(meanA + shift, d);
  const meanDiff = round(meanB - meanA, d);
  return { n, d, sdA, sdB, sdDiff, meanA, meanB, meanDiff };
}

function columnsTable(story, c) {
  return {
    kind: "table",
    columns: ["Column", "n", "Mean", "SD"],
    rows: [
      [capital(story.a), c.n, fixed(c.meanA, c.d), fixed(c.sdA, c.d)],
      [capital(story.b), c.n, fixed(c.meanB, c.d), fixed(c.sdB, c.d)],
      ["Difference", c.n, fixed(c.meanDiff, c.d), fixed(c.sdDiff, c.d)],
    ],
  };
}

const capital = (text) => text[0].toUpperCase() + text.slice(1);

const tStats = (c) => ({
  paired: c.meanDiff / (c.sdDiff / Math.sqrt(c.n)),
  twoSample:
    (c.meanB - c.meanA) / Math.sqrt(c.sdA ** 2 / c.n + c.sdB ** 2 / c.n),
});

const pairedOrTwoSampleT = {
  id: "paired-or-two-sample-t",
  contrast: "paired-independent",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES);
    const c = drawColumns(r, story);
    const { paired, twoSample } = tStats(c);
    const askPaired = rng() < 0.5;
    const intro = `The same ${c.n} ${story.units} recorded their ${story.measure} in ${story.first} and in ${story.second}. The table summarizes both columns and the ${c.n} differences, ${story.b} minus ${story.a}; SD is the standard deviation.`;
    if (askPaired) {
      const answer = paired;
      return {
        prompt: `${intro}\n\nWhat is the paired t statistic for the mean difference? Give two decimals.`,
        display: columnsTable(story, c),
        kind: "number",
        answer,
        decimals: 2,
        feedback: {
          correct: `Right: ${fixed(c.meanDiff, c.d)}/(${fixed(c.sdDiff, c.d)}/√${c.n}) = ${fixed(answer, 2)}.`,
          mistakes: keepMistakes(
            answer,
            [
              {
                value: twoSample,
                message: `That is the two-sample t, built from the two columns' standard deviations as if they came from different ${story.units}. The paired test uses the standard deviation of the differences, ${fixed(c.sdDiff, c.d)}.`,
              },
              {
                value: c.meanDiff / c.sdDiff,
                message: `That divides by the standard deviation of the differences. The t statistic divides by their standard error, ${fixed(c.sdDiff, c.d)}/√${c.n}.`,
              },
              {
                value: c.meanDiff / (c.sdDiff / c.n),
                message: `The standard error divides the standard deviation by √n, not by n.`,
              },
              {
                value: -answer,
                message: `Check the sign: the differences are ${story.b} − ${story.a} and average ${fixed(c.meanDiff, c.d)}, so t has that sign too.`,
              },
            ],
            2,
          ),
          default: `The paired t is the mean difference over its standard error: d̄/(s_d/√n), using the row for the differences.`,
        },
        explanation: `A paired test is a one-sample test on the differences. Their standard error is ${fixed(c.sdDiff, c.d)}/√${c.n} = ${prose(c.sdDiff / Math.sqrt(c.n), 3)}, and ${fixed(c.meanDiff, c.d)} divided by it is ${fixed(answer, 2)}. Had the columns come from different ${story.units}, the same means would give t = ${fixed(twoSample, 2)}.`,
      };
    }
    const answer = twoSample;
    return {
      prompt: `${intro}\n\nSuppose instead that the two columns had come from two separate groups of ${c.n} ${story.units}, with the same means and standard deviations. What would the two-sample t statistic for the difference in means (${story.b} minus ${story.a}) be? Give two decimals.`,
      display: columnsTable(story, c),
      kind: "number",
      answer,
      decimals: 2,
      feedback: {
        correct: `Right: ${fixed(c.meanB - c.meanA, c.d)}/√(${fixed(c.sdA, c.d)}²/${c.n} + ${fixed(c.sdB, c.d)}²/${c.n}) = ${fixed(answer, 2)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: paired,
              message: `That is the paired t, which uses the standard deviation of the differences. Separate groups have no differences to take; the standard error comes from the two columns' standard deviations.`,
            },
            {
              value: (c.meanB - c.meanA) / Math.sqrt(c.sdA ** 2 + c.sdB ** 2),
              message: `Each variance must be divided by its group's size before adding: √(s₁²/n₁ + s₂²/n₂).`,
            },
            {
              value: (c.meanB - c.meanA) / ((c.sdA + c.sdB) / Math.sqrt(c.n)),
              message: `Standard deviations do not add; variances do. The standard error is √(s₁²/n₁ + s₂²/n₂).`,
            },
            {
              value: -answer,
              message: `Check the sign: the difference is ${story.b} minus ${story.a}, ${fixed(c.meanB - c.meanA, c.d)}, so t has that sign too.`,
            },
          ],
          2,
        ),
        default: `The two-sample t is the difference in means over √(s₁²/n₁ + s₂²/n₂).`,
      },
      explanation: `With equal group sizes the pooled and unpooled standard errors agree: √(${fixed(c.sdA, c.d)}²/${c.n} + ${fixed(c.sdB, c.d)}²/${c.n}) = ${prose(Math.sqrt(c.sdA ** 2 / c.n + c.sdB ** 2 / c.n), 3)}, so t = ${fixed(answer, 2)}. Analyzed as paired, the same numbers give ${fixed(paired, 2)}, because the differences vary far less than either column.`,
    };
  },
};

const whyPairedDiffers = {
  id: "why-paired-differs",
  contrast: "paired-independent",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES);
    const c = drawColumns(r, story);
    const { paired, twoSample } = tStats(c);
    const options = [
      `Each ${story.unit}'s two numbers share its own persistent level, and differencing removes it, so the differences vary much less than either column`,
      `The paired test uses more observations`,
      `The mean difference is larger in the paired analysis`,
      `A paired test always gives a t further from zero than a two-sample test on the same numbers`,
    ];
    const feedback = {
      1: `It uses fewer: ${c.n} differences and ${c.n - 1} degrees of freedom, against ${2 * c.n - 2} for the two-sample test. The gain comes from a smaller standard error, not from more data.`,
      2: `The numerator is the same in both: the mean of the differences equals the difference of the means, ${fixed(c.meanDiff, c.d)}. Only the standard error changes.`,
      3: `Only when the two measurements move together. If ${story.units} that were high in ${story.first} tended to be low in ${story.second}, the differences would vary more than either column and the paired t would be closer to zero.`,
    };
    return {
      prompt: `The same ${c.n} ${story.units} recorded their ${story.measure} in ${story.first} and in ${story.second}. Analyzed as paired, t = ${fixed(paired, 2)}. Analyzed as if the columns came from two separate groups, t = ${fixed(twoSample, 2)}. The table shows both columns and the differences, ${story.b} minus ${story.a}; SD is the standard deviation.\n\nWhy is the paired t so much further from zero?`,
      display: columnsTable(story, c),
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: differencing removes what each unit carries into both measurements.",
      }),
      explanation: `The standard deviation of the differences, ${fixed(c.sdDiff, c.d)}, is much smaller than either column's (${fixed(c.sdA, c.d)} and ${fixed(c.sdB, c.d)}), because ${story.units} that are high in one period tend to be high in the other. The variance of a difference is s₁² + s₂² − 2·cov, and the paired test gets to subtract the covariance; the two-sample test cannot.`,
    };
  },
};

const sidedP = {
  id: "one-or-two-sided-p",
  contrast: "sidedness",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES);
    const df = r.pick([9, 11, 14, 19, 24, 29, 39, 59]);
    let absT;
    let p2;
    for (let tries = 0; tries < 50; tries += 1) {
      absT = round(r.uniform(1.0, 2.6), 2);
      p2 = round(2 * (1 - jStat.studentt.cdf(absT, df)), 3);
      if (p2 >= 0.02 && p2 <= 0.33) break;
    }
    const kind = r.pick(["with", "with", "against", "two-sided"]);
    // The sign of t that agrees with the claim, for d = b − a.
    const agree = story.claim;
    const t = (kind === "against" ? -agree : agree) * absT;
    const claim =
      kind === "two-sided"
        ? `The question is whether ${story.changedText}, in either direction.`
        : `The claim to test is that ${story.claimText}.`;
    const ha =
      kind === "two-sided" ? "μ_d ≠ 0" : agree < 0 ? "μ_d < 0" : "μ_d > 0";
    const half = round(p2 / 2, 4);
    const answer =
      kind === "two-sided" ? p2 : kind === "with" ? half : round(1 - half, 4);
    const mistakes = [
      kind !== "two-sided" && {
        value: p2,
        message: `That is the two-sided p-value. The claim names a direction, so only one tail counts.`,
      },
      kind !== "with" && {
        value: half,
        message:
          kind === "two-sided"
            ? `Halving gives a one-sided p-value. The question allows a change in either direction, so both tails count and the p-value is the two-sided ${fixed(p2, 3)}.`
            : `That is the area in the tail t points to, but t points away from the claim: the sample moved the other way. Under Ha: ${ha}, the p-value is the area on the claim's side, 1 − ${fixed(p2, 3)}/2.`,
      },
      kind === "with" && {
        value: round(1 - half, 4),
        message: `That is the tail on the wrong side. t = ${fixed(t, 2)} lies in the direction of the claim, so the p-value is the smaller tail, ${fixed(p2, 3)}/2.`,
      },
      p2 * 2 <= 1 && {
        value: round(2 * p2, 4),
        message: `The reported p-value is already two-sided; doubling it counts both tails twice.`,
      },
    ].filter(Boolean);
    return {
      prompt: `The same ${df + 1} ${story.units} recorded their ${story.measure} in ${story.first} and in ${story.second}. For the differences d = ${story.b} − ${story.a}, a paired test gives t = ${fixed(t, 2)} with ${df} degrees of freedom, and the software reports the two-sided p-value P>|t| = ${fixed(p2, 3)}.\n\n${claim} What p-value goes with that alternative? Give four decimals.`,
      kind: "number",
      answer,
      decimals: 4,
      feedback: {
        correct: `Right: under Ha: ${ha}, the p-value is ${fixed(answer, 4)}.`,
        mistakes: keepMistakes(answer, mistakes, 4),
        default: `Write Ha first. A two-sided alternative keeps the reported p; a one-sided one takes half of it if t points the claim's way, and one minus that half if it does not.`,
      },
      explanation:
        kind === "two-sided"
          ? `The question allows a change either way, so Ha: μ_d ≠ 0 and both tails count: the reported ${fixed(p2, 3)} is the answer.`
          : kind === "with"
            ? `The claim gives Ha: ${ha}, and t = ${fixed(t, 2)} points that way, so the p-value is the one tail beyond it, half the two-sided figure: ${fixed(answer, 4)}.`
            : `The claim gives Ha: ${ha}, but t = ${fixed(t, 2)} points the other way. The p-value is the probability, under H0, of a t at least this favorable to Ha, which is everything on the claim's side of ${fixed(t, 2)}: 1 − ${fixed(p2, 3)}/2 = ${fixed(answer, 4)}. Data that move against a claim cannot support it.`,
    };
  },
};

const writeHypotheses = {
  id: "write-hypotheses",
  contrast: "sidedness",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES);
    const n = r.pick(SIZES);
    const flip = rng() < 0.5;
    const dText = flip
      ? `d = ${story.a} − ${story.b}`
      : `d = ${story.b} − ${story.a}`;
    const twoSided = rng() < 0.3;
    // The sign of μ_d under the claim, given how d is defined.
    const sign = flip ? -story.claim : story.claim;
    const less = "H0: μ_d = 0 against Ha: μ_d < 0";
    const more = "H0: μ_d = 0 against Ha: μ_d > 0";
    const both = "H0: μ_d = 0 against Ha: μ_d ≠ 0";
    const right = twoSided ? both : sign < 0 ? less : more;
    const options = twoSided
      ? [
          both,
          less,
          more,
          "H0: μ_d ≠ 0 against Ha: μ_d = 0",
          "H0: d̄ = 0 against Ha: d̄ ≠ 0, where d̄ is the sample mean difference",
        ]
      : [
          right,
          sign < 0 ? more : less,
          both,
          sign < 0
            ? "H0: μ_d < 0 against Ha: μ_d = 0"
            : "H0: μ_d > 0 against Ha: μ_d = 0",
          `H0: d̄ = 0 against Ha: d̄ ${sign < 0 ? "<" : ">"} 0, where d̄ is the sample mean difference`,
        ];
    const direction = sign < 0 ? "negative" : "positive";
    const feedback = twoSided
      ? {
          1: `The question asks whether ${story.what} changed, in either direction. A one-sided alternative would ignore a change the other way.`,
          2: `The question asks whether ${story.what} changed, in either direction. A one-sided alternative would ignore a change the other way.`,
          3: `The null is the statement of no change that the test can reject; the claim goes in the alternative. A test cannot establish equality.`,
          4: `Hypotheses are about the population mean difference μ_d. The sample mean d̄ is known as soon as the data are in; there is nothing to test about it.`,
        }
      : {
          1: `With ${dText}, the claim makes d ${direction}. That alternative points the other way.`,
          2: `The claim names a direction, so the alternative does too. A two-sided test would also count evidence that ${story.what} moved the wrong way.`,
          3: `That puts the claim in the null. The null is the statement of no change; the claim is the alternative the data must support.`,
          4: `Hypotheses are about the population mean difference μ_d. The sample mean d̄ is known as soon as the data are in; there is nothing to test about it.`,
        };
    return {
      prompt: `The same ${n} ${story.units} recorded their ${story.measure} in ${story.first} and in ${story.second}. For each ${story.unit}, ${dText}, and μ_d is the population mean of d.\n\n${
        twoSided
          ? `The question is whether ${story.changedText}, in either direction.`
          : `The claim is that ${story.claimText}.`
      } Which hypotheses should the test use?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: twoSided
          ? "Right: no direction is claimed, so the alternative is two-sided."
          : "Right: the claim is the alternative, with its sign worked out from how d is defined.",
      }),
      explanation: twoSided
        ? `With no direction claimed, Ha is μ_d ≠ 0 and both tails count. The null always holds the equality: it is the position of no change that the data can reject.`
        : `The claim goes in Ha. With ${dText}, "${story.claimText}" means μ_d is ${direction}, so Ha: μ_d ${sign < 0 ? "<" : ">"} 0. Defining d the other way would flip the sign but not the claim.`,
    };
  },
};

export default {
  id: "paired-independent",
  title: "Paired or independent",
  stage: 1,
  level: "Introductory",
  summary:
    "Decide whether two sets of numbers come from the same units or from different ones, what that does to the test and its degrees of freedom, and which tail a stated claim puts the p-value in.",
  skills: [
    "paired t test",
    "two-sample t test",
    "degrees of freedom",
    "one- and two-sided p-values",
    "writing H0 and Ha",
  ],
  items: [
    whichDesign,
    dfPaired,
    dfIndependent,
    pairedOrTwoSampleT,
    whyPairedDiffers,
    sidedP,
    writeHypotheses,
  ],
};
