// Testing many hypotheses at once. The chance of at least one false
// positive grows quickly with the number of tests; Bonferroni and Holm
// control it, Holm with more power; and a pre-specified index tests a family
// of outcomes with a single test.
import {
  bind,
  choiceFields,
  fixed,
  keepMistakes,
  prose,
  round,
  shuffleChoices,
} from "../generate.js";

const STUDIES = [
  {
    what: "a school-meals pilot",
    outcomes: "attendance, test scores, behavior and health",
  },
  {
    what: "a cash-transfer program",
    outcomes: "spending, savings, schooling, health and employment",
  },
  {
    what: "a housing-voucher experiment",
    outcomes: "earnings, crime, health and children's schooling",
  },
  {
    what: "a job-training trial",
    outcomes: "employment, earnings, hours and job quality",
  },
  {
    what: "a tutoring program",
    outcomes: "reading, mathematics, attendance and course grades",
  },
];

const familyWise = {
  id: "family-wise",
  contrast: "many-tests",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(STUDIES);
    const k = r.pick([6, 8, 10, 12, 15, 20]);
    const answer = round(1 - 0.95 ** k, 2);
    return {
      prompt: `An evaluation of ${s.what} tests ${k} outcomes, among them ${s.outcomes}, each at the 5 percent level. Suppose the program affects none of them and the tests are independent.\n\nWhat is the probability that at least one outcome comes out significant? Give two decimals.`,
      kind: "number",
      answer,
      decimals: 2,
      feedback: {
        correct: `Right: 1 - 0.95^${k} = ${fixed(answer, 2)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: 0.05,
              message:
                "5 percent is the chance for one test. With several chances, compute 1 minus the chance that every test stays below the line.",
            },
            {
              value: round(0.05 * k, 2),
              message: `${k} × 0.05 is the expected number of false rejections. The probability of at least one is 1 - 0.95^${k}, which is smaller and can never exceed 1.`,
            },
          ],
          2,
        ),
        default:
          "The probability that none rejects is 0.95 raised to the number of tests; subtract it from 1.",
      },
      explanation: `Each test stays quiet with probability 0.95, so all ${k} stay quiet with probability 0.95^${k} = ${fixed(0.95 ** k, 2)}, and at least one rejects with probability ${fixed(answer, 2)}. An evaluation that reports whichever outcomes came out significant will report something about a useless program that often.`,
    };
  },
};

const bonferroni = {
  id: "bonferroni",
  contrast: "corrections",
  generate(rng) {
    const r = bind(rng);
    const k = r.pick([4, 5, 8, 10, 20]);
    const alpha = r.pick([0.05, 0.1]);
    const answer = alpha / k;
    const d = 4;
    return {
      prompt: `A pre-analysis plan names ${k} primary outcomes and promises to keep the chance of any false rejection among them at ${prose(alpha * 100, 0)} percent using Bonferroni.\n\nWhat p-value must each outcome beat? Give four decimals.`,
      kind: "number",
      answer: round(answer, d),
      decimals: d,
      feedback: {
        correct: `Right: ${prose(alpha, 2)}/${k} = ${fixed(answer, d)}.`,
        mistakes: keepMistakes(
          round(answer, d),
          [
            {
              value: alpha,
              message:
                "That is the level for one test. Bonferroni divides it among the tests in the family.",
            },
            {
              value: round(1 - (1 - alpha) ** (1 / k), d),
              message:
                "That is the Šidák threshold, which assumes independent tests. Bonferroni is the simpler α/k, which needs no assumption.",
            },
          ],
          d,
        ),
        default:
          "Bonferroni divides the family-wise level by the number of tests.",
      },
      explanation: `Bonferroni tests each of the ${k} outcomes at ${prose(alpha, 2)}/${k} = ${fixed(answer, d)}. The chance of any false rejection is then at most ${k} × ${fixed(answer, d)} = ${prose(alpha, 2)}, whatever the correlation between the tests.`,
    };
  },
};

const holm = {
  id: "holm-count",
  contrast: "corrections",
  generate(rng) {
    const r = bind(rng);
    const k = r.pick([4, 5, 6]);
    // Build sorted p-values that make Holm and Bonferroni disagree often.
    const ps = [];
    let p = r.uniform(0.001, 0.008);
    for (let i = 0; i < k; i += 1) {
      ps.push(round(Math.min(p, 0.95), 4));
      p = p * r.uniform(1.15, 2.5) + r.uniform(0, 0.01);
    }
    ps.sort((a, b) => a - b);
    let holmCount = 0;
    for (let i = 0; i < k; i += 1) {
      if (ps[i] < 0.05 / (k - i)) holmCount += 1;
      else break;
    }
    const bonfCount = ps.filter((v) => v < 0.05 / k).length;
    const raw = ps.filter((v) => v < 0.05).length;
    const mistakes = keepMistakes(
      holmCount,
      [
        {
          value: bonfCount,
          message: `${bonfCount} is the Bonferroni count, which tests every p-value against 0.05/${k}. Holm relaxes the threshold after each rejection: 0.05/${k}, then 0.05/${k - 1}, and so on.`,
        },
        {
          value: raw,
          message: `${raw} is the number below 0.05 with no correction at all. Holm compares the smallest with 0.05/${k} and stops at the first failure.`,
        },
      ],
      0,
    );
    return {
      prompt: `An evaluation tests ${k} outcomes. Sorted from smallest, their p-values are:\n${ps.map((v) => fixed(v, 4)).join(", ")}\n\nHow many does Holm's procedure reject at a family-wise level of 5 percent?`,
      kind: "number",
      answer: holmCount,
      decimals: 0,
      feedback: {
        correct: `Right: ${holmCount}.`,
        mistakes,
        default: `Compare the smallest p-value with 0.05/${k}, the next with 0.05/${k - 1}, and so on, stopping at the first that fails.`,
      },
      explanation: `Holm's thresholds are ${Array.from({ length: k }, (_, i) => fixed(0.05 / (k - i), 4)).join(", ")}. The procedure rejects ${holmCount}, against ${bonfCount} for Bonferroni and ${raw} with no correction. It controls the same family-wise error rate as Bonferroni and never rejects fewer.`,
    };
  },
};

const indexChoice = {
  id: "index-or-separate",
  contrast: "many-tests",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(STUDIES);
    const options = [
      "Standardize each outcome by the control group's mean and SD, average them into one pre-specified index, and test the index; report the separate outcomes as a description",
      "Report the outcomes that came out significant, since those are where the program worked",
      "Test each outcome at 5 percent and conclude the program failed unless most of them are significant",
      "Drop the outcomes with large p-values and re-estimate on the rest",
    ];
    const feedback = {
      1: "Picking the significant outcomes after the fact is the forking path the corrections exist to prevent; with several outcomes, some reach significance by chance alone.",
      2: "Each test has modest power, so a real effect on every outcome often shows up as a scatter of significant and insignificant results. Counting them reads noise as a verdict.",
      3: "Choosing outcomes by their p-values biases every estimate that follows and makes the remaining p-values meaningless.",
    };
    return {
      prompt: `An evaluation of ${s.what} measured several outcomes of one kind (${s.outcomes}), all expected to move in the same direction. Each test alone has about 30 percent power.\n\nWhat should the primary analysis be?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: "Right: one pre-specified index, one test.",
      }),
      explanation:
        "Averaging standardized outcomes averages away much of each one's noise while the shared effect remains, so the index has more power than any of its parts and needs no correction. It works when the components share a direction and were chosen in advance, as in Kling, Liebman and Katz (2007).",
    };
  },
};

const expected = {
  id: "expected-false",
  contrast: "many-tests",
  generate(rng) {
    const r = bind(rng);
    const k = r.pick([20, 40, 50, 60, 100]);
    const alpha = r.pick([0.05, 0.1]);
    const answer = round(k * alpha, 1);
    return {
      prompt: `A team runs ${k} subgroup comparisons on a trial whose program has no effect in any subgroup, testing each at the ${prose(alpha * 100, 0)} percent level.\n\nHow many subgroups would you expect to show a significant effect? Give one decimal.`,
      kind: "number",
      answer,
      decimals: 1,
      feedback: {
        correct: `Right: ${k} × ${prose(alpha, 2)} = ${fixed(answer, 1)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: 0,
              message:
                "The program does nothing, but each test still rejects with probability α. Over many tests, false rejections accumulate.",
            },
            {
              value: round(1 - (1 - alpha) ** k, 1),
              message:
                "That is the probability of at least one rejection. The expected number is the number of tests times α.",
            },
          ],
          1,
        ),
        default:
          "The expected number of false rejections is the number of tests times the level.",
      },
      explanation: `Each of the ${k} tests rejects with probability ${prose(alpha, 2)} when there is nothing to find, so about ${prose(answer, 1)} subgroups will look affected by chance. A subgroup finding that was not named in advance needs a correction or a fresh sample before anyone acts on it.`,
    };
  },
};

export default {
  id: "many-tests",
  title: "Many outcomes, many tests",
  stage: 1,
  level: "Intermediate",
  summary:
    "Count the false positives that many tests produce, apply Bonferroni and Holm, and choose a summary index when outcomes form a family.",
  skills: [
    "family-wise error",
    "Bonferroni and Holm",
    "expected false positives",
    "summary indices",
  ],
  items: [familyWise, expected, bonferroni, holm, indexChoice],
};
