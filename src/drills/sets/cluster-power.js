// Planning a trial that assigns whole groups. The design effect turns an
// intraclass correlation into a loss of information, the effective sample
// size says what the people are worth, and the minimum detectable effect
// shows why the number of clusters, more than their size, sets precision.
import {
  bind,
  choiceFields,
  fixed,
  keepMistakes,
  prose,
  round,
  shuffleChoices,
  zCritical,
} from "../generate.js";

const SETTINGS = [
  { cluster: "school", clusters: "schools", person: "pupil", people: "pupils" },
  {
    cluster: "clinic",
    clusters: "clinics",
    person: "patient",
    people: "patients",
  },
  {
    cluster: "village",
    clusters: "villages",
    person: "household",
    people: "households",
  },
  {
    cluster: "branch office",
    clusters: "branch offices",
    person: "client",
    people: "clients",
  },
  {
    cluster: "classroom",
    clusters: "classrooms",
    person: "student",
    people: "students",
  },
];

const designEffect = {
  id: "design-effect",
  contrast: "design-effect",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(SETTINGS);
    const m = r.pick([10, 15, 20, 25, 30, 40, 50]);
    const rho = r.pick([0.02, 0.05, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25]);
    const answer = round(1 + (m - 1) * rho, 2);
    return {
      prompt: `A trial will randomize ${s.clusters}, with ${m} ${s.people} in each. Outcomes of ${s.people} in the same ${s.cluster} have an intraclass correlation of ${prose(rho, 2)}.\n\nWhat is the design effect, the factor by which clustering multiplies the variance of a mean?`,
      kind: "number",
      answer,
      decimals: 2,
      feedback: {
        correct: `Right: 1 + (${m} - 1) × ${prose(rho, 2)} = ${fixed(answer, 2)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: round(1 + m * rho, 2),
              message: `That uses m instead of m - 1. Each ${s.person} shares the ${s.cluster} with ${m - 1} others, so the design effect is 1 + (m - 1)ρ.`,
            },
            {
              value: round(m * rho, 2),
              message:
                "The design effect starts from 1, the variance with no clustering at all, and adds (m - 1)ρ.",
            },
            {
              value: round(Math.sqrt(1 + (m - 1) * rho), 2),
              message:
                "That is the factor for the standard error. The design effect is a ratio of variances, 1 + (m - 1)ρ itself.",
            },
          ],
          2,
        ),
        default:
          "Use 1 + (m - 1)ρ, with m the cluster size and ρ the intraclass correlation.",
      },
      explanation: `The design effect is 1 + (m - 1)ρ = ${fixed(answer, 2)}. Even a small correlation matters when it is multiplied by the ${m - 1} other ${s.people} in each ${s.cluster}, so a clustered trial needs its sample size multiplied by this factor to match the precision of a trial that randomized ${s.people} one by one.`,
    };
  },
};

const effectiveN = {
  id: "effective-n",
  contrast: "design-effect",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(SETTINGS);
    const k = r.pick([20, 30, 40, 50, 60, 80]);
    const m = r.pick([10, 20, 25, 30, 40]);
    const rho = r.pick([0.05, 0.08, 0.1, 0.15, 0.2]);
    const n = k * m;
    const deff = 1 + (m - 1) * rho;
    const answer = round(n / deff, 0);
    return {
      prompt: `A survey interviewed ${m} ${s.people} in each of ${k} ${s.clusters}, ${n.toLocaleString("en-US")} in all. The intraclass correlation of the outcome is ${prose(rho, 2)}.\n\nHow many independently sampled ${s.people} would give the same precision for a mean? Round to the nearest whole number.`,
      kind: "number",
      answer,
      decimals: 0,
      tolerance: 1,
      feedback: {
        correct: `Right: ${n.toLocaleString("en-US")} / ${fixed(deff, 2)} ≈ ${answer}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: round(n * deff, 0),
              message:
                "Clustering makes each interview worth less, not more: divide by the design effect.",
            },
            {
              value: k,
              message: `The ${k} ${s.clusters} are a floor only when ρ is 1. With ρ = ${prose(rho, 2)}, ${s.people} in a ${s.cluster} still add some information.`,
            },
            {
              value: round(n / Math.sqrt(deff), 0),
              message:
                "Variance falls with n, so divide n by the design effect itself, not by its square root.",
            },
          ],
          0,
          1,
        ),
        default: "Divide the sample size by the design effect, 1 + (m - 1)ρ.",
      },
      explanation: `The design effect is 1 + ${m - 1} × ${prose(rho, 2)} = ${fixed(deff, 2)}, so ${n.toLocaleString("en-US")} clustered ${s.people} carry the information of about ${answer} independent ones. Effective sample size is the honest figure to report beside a clustered survey's headline count.`,
    };
  },
};

const mdeScaling = {
  id: "mde-scaling",
  contrast: "mde",
  generate(rng) {
    const r = bind(rng);
    const mde = round(r.uniform(0.15, 0.45), 2);
    const factor = r.pick([2, 3, 4, 9]);
    const answer = round(mde / Math.sqrt(factor), 3);
    const s = r.pick(SETTINGS);
    return {
      prompt: `A trial that randomizes ${s.clusters} can detect an effect of ${fixed(mde, 2)} standard deviations with 80 percent power. The funder offers enough money to recruit ${factor} times as many ${s.clusters}, each the same size as before.\n\nWhat will the minimum detectable effect be, in standard deviations? Give three decimals.`,
      kind: "number",
      answer,
      decimals: 3,
      feedback: {
        correct: `Right: ${fixed(mde, 2)}/√${factor} = ${fixed(answer, 3)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: round(mde / factor, 3),
              message: `The detectable effect is proportional to a standard error, which falls with the square root of the number of ${s.clusters}, not in proportion to it.`,
            },
            {
              value: mde,
              message: `More ${s.clusters} do shrink the detectable effect; it is more people in the same ${s.clusters} that run into the floor set by ρ.`,
            },
          ],
          3,
        ),
        default:
          "The minimum detectable effect falls with the square root of the number of clusters.",
      },
      explanation: `Holding cluster size fixed, the variance of the estimate falls in proportion to the number of ${s.clusters}, so the minimum detectable effect falls with its square root: ${fixed(mde, 2)}/√${factor} = ${fixed(answer, 3)}. Halving a detectable effect takes four times the ${s.clusters}.`,
    };
  },
};

const clustersOrSize = {
  id: "clusters-or-size",
  contrast: "mde",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(SETTINGS);
    const k = r.pick([20, 30, 40]);
    const m = r.pick([20, 25, 30]);
    const rho = r.pick([0.05, 0.1, 0.15, 0.2]);
    const mult = zCritical(95) + 0.8416;
    const mde = (kk, mm) =>
      mult * Math.sqrt((rho + (1 - rho) / mm) / (0.25 * kk));
    const base = mde(k, m);
    const moreClusters = mde(2 * k, m);
    const morePeople = mde(k, 2 * m);
    const options = [
      `Double the ${s.clusters} to ${2 * k}: the detectable effect falls from ${fixed(base, 2)} to ${fixed(moreClusters, 2)}`,
      `Double the ${s.people} per ${s.cluster} to ${2 * m}: the detectable effect falls from ${fixed(base, 2)} to ${fixed(morePeople, 2)}`,
      `Either: both double the sample to ${(2 * k * m).toLocaleString("en-US")}, so they buy the same precision`,
    ];
    const feedback = {
      1: `More ${s.people} per ${s.cluster} only shrink the within-${s.cluster} term, (1 - ρ)/m. The between-${s.cluster} term ρ stays, so the gain is small: ${fixed(base, 2)} to ${fixed(morePeople, 2)}.`,
      2: `The total sample is the same, but the information is not. Clustering means the number of ${s.clusters} sets precision far more than their size.`,
    };
    return {
      prompt: `A trial randomizes ${k} ${s.clusters} with ${m} ${s.people} each, half to treatment; the intraclass correlation is ${prose(rho, 2)}. The budget allows one of two expansions, and each doubles the number of ${s.people} measured.\n\nWhich lowers the minimum detectable effect more?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: `Right: ${fixed(moreClusters, 2)} against ${fixed(morePeople, 2)} standard deviations.`,
      }),
      explanation: `The variance of the estimate is proportional to (ρ + (1 - ρ)/m)/K. Doubling K halves all of it; doubling m halves only the part that ${s.people} within a ${s.cluster} can average away. With ρ = ${prose(rho, 2)} and m = ${m}, that part is small already.`,
    };
  },
};

const analysisUnit = {
  id: "ignored-clustering",
  contrast: "design-effect",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(SETTINGS);
    const m = r.pick([20, 25, 30, 40]);
    const rho = r.pick([0.1, 0.15, 0.2]);
    const deff = 1 + (m - 1) * rho;
    const ratio = Math.sqrt(deff);
    const options = [
      `Too small, by a factor of about ${fixed(ratio, 1)}, so the test rejects far more often than 5 percent`,
      "About right, because the estimate itself is unbiased",
      `Too large, because ${s.people} in the same ${s.cluster} are similar`,
    ];
    const feedback = {
      1: "An unbiased estimate can still come with a wrong standard error. Here the formula assumes independent observations and the data are not.",
      2: `Similarity within ${s.clusters} reduces the information in the data, which makes the true standard error larger than the conventional formula says, not smaller.`,
    };
    return {
      prompt: `A program was assigned to whole ${s.clusters}, ${m} ${s.people} each, and the outcome has an intraclass correlation of ${prose(rho, 2)}. The analyst estimates the effect by regressing the outcome on treatment with conventional standard errors, treating every ${s.person} as independent.\n\nWhat is wrong with the standard error?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: `Right: the design effect is ${fixed(deff, 2)}, so the standard error is understated by about √${fixed(deff, 2)} ≈ ${fixed(ratio, 1)}.`,
      }),
      explanation: `Treatment varies only across ${s.clusters}, so the data hold far fewer independent pieces of evidence about it than they hold ${s.people}. The conventional standard error is too small by about the square root of the design effect, √${fixed(deff, 2)} ≈ ${fixed(ratio, 1)}; cluster by ${s.cluster}, the unit of assignment.`,
    };
  },
};

export default {
  id: "cluster-power",
  title: "Clusters, design effects and detectable effects",
  stage: 1,
  level: "Intermediate",
  summary:
    "Turn an intraclass correlation into a design effect and an effective sample size, and see why more clusters beat bigger ones when a trial is planned.",
  skills: [
    "design effects",
    "effective sample size",
    "minimum detectable effects",
    "clusters against cluster size",
  ],
  items: [designEffect, effectiveN, analysisUnit, mdeScaling, clustersOrSize],
};
