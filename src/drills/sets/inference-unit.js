// The standard error follows the design: the level at which units were
// sampled or treatment assigned decides which errors may be correlated, and
// so which formula, which clusters, or which bootstrap resampling unit fits.
// The design effect 1 + (m − 1)ρ puts a number on what ignoring that costs,
// and a few clusters bring their own warning.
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

// Settings for "which standard error". Each lists its right answer and the
// tempting wrong ones, with what each wrong one gets wrong here.
const SE_SETTINGS = [
  {
    text: "A tutoring program was randomly assigned to 60 of 120 schools, and you regress the test scores of about 4,000 students on a treatment indicator.",
    right: "Clustered by school",
    why: "Treatment was assigned by school, and students in a school share teachers, peers and the assignment itself, so their errors are correlated.",
    wrong: [
      {
        text: "Heteroskedasticity-robust",
        feedback:
          "Robust standard errors treat the 4,000 students as independent. Students in one school share the assignment and much else, so the effective sample is much smaller and the robust standard error is too small.",
      },
      {
        text: "Clustered by classroom",
        feedback:
          "Treatment was assigned by school, not classroom. Classrooms in one school share the assignment, so clustering finer than the level of assignment still understates the standard error.",
      },
      {
        text: "Clustered by state",
        feedback:
          "The 120 schools sit in only three states, which would leave three clusters, far too few for the cluster formula. School, the level of assignment, is enough.",
      },
    ],
  },
  {
    text: "Some states raised their minimum wage during the decade and others did not. You regress county teen employment on a state minimum-wage indicator, with county and year fixed effects, using 3,000 counties over ten years.",
    right: "Clustered by state",
    why: "The policy varies by state, and counties in a state share the policy and state-level shocks that persist over years, so errors are correlated within state across counties and over time.",
    wrong: [
      {
        text: "Clustered by county",
        feedback:
          "County clusters allow for correlation over time within a county, but not across counties in the same state, which share the policy and state shocks. The policy varies by state, so cluster at that level.",
      },
      {
        text: "Heteroskedasticity-robust",
        feedback:
          "Robust standard errors treat the 30,000 county-years as independent. A state's policy and shocks persist over years and are shared by its counties, so the standard error would be far too small.",
      },
      {
        text: "Clustered by year",
        feedback:
          "The policy varies across states, and the dependence that matters is within a state over time. Ten year clusters would also be too few.",
      },
    ],
  },
  {
    text: "A survey drew 2,500 adults at random from a national list, one interview each, and you regress annual medical spending on age. Spending among older people varies far more than among younger people.",
    right: "Heteroskedasticity-robust",
    why: "People were sampled independently, one observation each, so errors are independent; what fails is the constant-variance assumption behind the conventional formula.",
    wrong: [
      {
        text: "Conventional",
        feedback:
          "The conventional formula assumes the error variance is the same at every age. Here it grows with age, so the conventional standard error is wrong; the robust one is not.",
      },
      {
        text: "Clustered by zip code",
        feedback:
          "Neither sampling nor anything else in this design ran through zip codes: people were drawn independently from a national list. Clustering by zip code answers a question the design does not raise.",
      },
      {
        text: "Clustered by age",
        feedback:
          "Age is the regressor, not a unit of sampling or assignment. Clustering by it treats all people of one age as a single draw, which the sampling did not do.",
      },
    ],
  },
  {
    text: "Households drawn at random from a national list were each randomly assigned, one by one, to receive a bill-payment reminder or not. Many of them happen to live in the same villages. You regress on-time payment, a 0 or 1 outcome, on the reminder indicator.",
    right: "Heteroskedasticity-robust",
    why: "Both sampling and assignment were at the household level, so households are the independent units; a 0 or 1 outcome makes the error variance differ with the regressor, which the robust formula allows.",
    wrong: [
      {
        text: "Clustered by village",
        feedback:
          "Clustering is called for when units were sampled or assigned in groups. Here households were drawn and assigned one by one, so village clustering is not needed; it only makes the standard error noisier and larger.",
      },
      {
        text: "Conventional",
        feedback:
          "With a 0 or 1 outcome the error variance is p(1 − p), which differs between the reminder and no-reminder groups whenever the reminder works. The conventional formula assumes it does not.",
      },
      {
        text: "Clustered by region",
        feedback:
          "Neither sampling nor assignment ran through regions. With only a handful of regions the cluster formula would also be unreliable.",
      },
    ],
  },
  {
    text: "You have ten years of data on 800 firms, which adopted new software in different years, and you regress productivity on an adoption indicator with firm and year fixed effects.",
    right: "Clustered by firm",
    why: "Adoption is decided by firm and persists, and a firm's shocks persist from year to year, so errors are correlated within firm over time.",
    wrong: [
      {
        text: "Heteroskedasticity-robust",
        feedback:
          "Robust standard errors treat each firm-year as independent. A firm's shocks persist and its treatment stays on once adopted, so the robust standard error is too small.",
      },
      {
        text: "Clustered by year",
        feedback:
          "Adoption varies by firm, and the dependence that matters is within a firm over time. Ten year clusters would also be too few.",
      },
      {
        text: "Clustered by firm-year",
        feedback:
          "A firm-year is a single observation, so clustering by it is the same as robust standard errors: it ignores correlation within a firm over time.",
      },
    ],
  },
  {
    text: "Within each of 40 schools, half the classrooms were randomly chosen for a new reading curriculum. You regress students' reading scores on a curriculum indicator with school fixed effects.",
    right: "Clustered by classroom",
    why: "The curriculum was assigned by classroom, and students in a classroom share the teacher and the assignment, so errors are correlated within classroom.",
    wrong: [
      {
        text: "Clustered by student",
        feedback:
          "With one score per student, clustering by student is the same as robust standard errors: it treats classmates as independent, though they share a teacher and the assignment.",
      },
      {
        text: "Heteroskedasticity-robust",
        feedback:
          "Robust standard errors treat students as independent. Classmates share the teacher and the assignment, so the standard error would be too small.",
      },
      {
        text: "Clustered by district",
        feedback:
          "The 40 schools sit in four districts, which would leave four clusters, far too few for the cluster formula. Classroom, the level of assignment, is the level that matters here.",
      },
    ],
  },
];

const whichSe = {
  id: "which-se",
  contrast: "se-choice",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(SE_SETTINGS);
    const options = [
      s.right,
      ...s.wrong.map((w) => ({ text: w.text, feedback: w.feedback })),
    ];
    return {
      prompt: `${s.text}\n\nWhich standard error fits this design?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng), {
        correct: `Right: ${s.right.toLowerCase()}. ${s.why}`,
      }),
      explanation: `${s.why} The standard error should allow for correlation at the level where units were sampled or treatment was assigned, and no finer.`,
      tool: `${s.right.toLowerCase()} standard errors`,
    };
  },
};

const countClusters = {
  id: "count-clusters",
  contrast: "few-clusters",
  generate(rng) {
    const r = bind(rng);
    if (rng() < 0.5) {
      const states = r.pick([6, 8, 10, 12, 15, 20, 25]);
      const counties = r.pick([12, 20, 25, 40, 60]);
      const years = r.pick([5, 8, 10, 12]);
      const answer = states;
      return {
        prompt: `A state policy is studied with a panel of ${counties} counties in each of ${states} states, observed yearly for ${years} years. Standard errors are clustered at the level the policy varies.\n\nHow many clusters does the cluster formula have to work with?`,
        kind: "number",
        answer,
        decimals: 0,
        feedback: {
          correct: `Right: the policy varies by state, so there are ${states} clusters, however many rows there are.`,
          mistakes: keepMistakes(
            answer,
            [
              {
                value: states * counties,
                message: `That counts counties. The policy varies by state, so counties in a state share it and are not independent: the clusters are the ${states} states.`,
              },
              {
                value: states * counties * years,
                message: `That counts rows. Clustering groups the rows by state, and the cluster formula's precision depends on the number of groups, ${states}.`,
              },
              {
                value: years,
                message: `That counts years. The policy varies across states, so the clusters are states.`,
              },
            ],
            0,
          ),
          default: "Count the units at the level where the policy varies.",
        },
        explanation:
          `The panel has ${prose(states * counties * years, 0)} rows but only ${states} states. With state clusters, the cluster-robust variance is built from ${states} sums, one per state, and its reliability depends on that number, not on the rows. ${states < 30 ? `${states} is few enough to worry about.` : ""}`.trim(),
      };
    }
    const schools = r.pick([10, 16, 20, 24, 30, 40, 50]);
    const classes = r.pick([3, 4, 5, 6]);
    const pupils = r.pick([20, 22, 25, 28]);
    const answer = schools;
    return {
      prompt: `A program is randomly assigned to schools. The study has ${schools} schools, each with ${classes} classrooms of ${pupils} students, and records one score per student.\n\nHow many independent units of assignment does the design have?`,
      kind: "number",
      answer,
      decimals: 0,
      feedback: {
        correct: `Right: ${schools} schools were assigned, so there are ${schools} clusters.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: schools * classes * pupils,
              message: `That counts students. Students in a school share its assignment, so they are not independent units of assignment; the schools are.`,
            },
            {
              value: schools * classes,
              message: `That counts classrooms. The program was assigned by school, so classrooms in one school share the assignment.`,
            },
            {
              value: classes * pupils,
              message: `That is the number of students per school, the cluster size m. The number of clusters is the number of schools.`,
            },
          ],
          0,
        ),
        default: "Count the units the program was assigned to.",
      },
      explanation: `There are ${prose(schools * classes * pupils, 0)} scores but only ${schools} assignments. Standard errors clustered by school, and any bootstrap, should treat the school as the unit, so the design's precision rests on ${schools} independent draws.`,
    };
  },
};

const designEffect = {
  id: "design-effect",
  contrast: "design-effect",
  generate(rng) {
    const r = bind(rng);
    const m = r.pick([10, 15, 20, 25, 30, 40, 50]);
    const rho = r.pick([0.02, 0.05, 0.08, 0.1, 0.15, 0.2]);
    const de = 1 + (m - 1) * rho;
    const askRatio = rng() < 0.5;
    const answer = askRatio ? Math.sqrt(de) : de;
    const decimals = 2;
    const mistakes = askRatio
      ? [
          {
            value: de,
            message: `That is the design effect, the ratio of variances. Standard errors are square roots, so the ratio of standard errors is √${prose(de, 2)}.`,
          },
          {
            value: Math.sqrt(1 + m * rho),
            message: `That uses m in place of m − 1: each student shares a classroom with m − 1 others, so the design effect is 1 + (m − 1)ρ.`,
          },
          {
            value: Math.sqrt(m * rho),
            message:
              "That leaves out the 1. The design effect is 1 + (m − 1)ρ, which is 1 when ρ = 0.",
          },
        ]
      : [
          {
            value: 1 + m * rho,
            message: `That uses m in place of m − 1. Each unit shares a cluster with m − 1 others; the design effect is 1 + (m − 1)ρ.`,
          },
          {
            value: (m - 1) * rho,
            message:
              "That leaves out the 1. The design effect is 1 + (m − 1)ρ, which is 1 when ρ = 0.",
          },
          {
            value: Math.sqrt(de),
            message:
              "That is the square root, the ratio of standard errors. The design effect itself is the ratio of variances, 1 + (m − 1)ρ.",
          },
        ];
    return {
      prompt: `Students are sampled in classrooms of ${m}, and the intraclass correlation of the outcome is ρ = ${prose(rho, 2)}. ${
        askRatio
          ? "By what factor is the true standard error of the sample mean larger than one that treats every student as independent?"
          : "What is the design effect, the ratio of the true variance of the mean to the variance under independent sampling?"
      } Give ${decimals} decimals.`,
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: askRatio
          ? `Right: √(1 + ${m - 1} × ${prose(rho, 2)}) = √${prose(de, 2)} = ${fixed(answer, decimals)}.`
          : `Right: 1 + (${m} − 1) × ${prose(rho, 2)} = ${fixed(answer, decimals)}.`,
        mistakes: keepMistakes(answer, mistakes, decimals),
        default: askRatio
          ? "The design effect is 1 + (m − 1)ρ; the standard error grows by its square root."
          : "The design effect is 1 + (m − 1)ρ.",
      },
      explanation: `Each student shares a classroom with ${m - 1} others whose outcomes are correlated at ${prose(rho, 2)}, so the variance of a mean is 1 + (${m} − 1)(${prose(rho, 2)}) = ${prose(de, 2)} times what independent sampling would give. The standard error grows by the square root, √${prose(de, 2)} = ${prose(Math.sqrt(de), 2)}. Even a small ρ matters when clusters are large.`,
    };
  },
};

const effectiveN = {
  id: "effective-n",
  contrast: "design-effect",
  generate(rng) {
    const r = bind(rng);
    const g = r.pick([20, 30, 40, 50, 60, 80]);
    const m = r.pick([10, 20, 25, 30, 50]);
    const rho = r.pick([0.03, 0.05, 0.1, 0.15, 0.2, 0.3]);
    const n = g * m;
    const de = 1 + (m - 1) * rho;
    const answer = n / de;
    return {
      prompt: `A survey interviews ${m} households in each of ${g} villages, ${prose(n, 0)} households in all. Household outcomes within a village have intraclass correlation ${prose(rho, 2)}.\n\nAbout how many independent households is the sample worth, for estimating a mean? Give a whole number.`,
      kind: "number",
      answer,
      decimals: 0,
      feedback: {
        correct: `Right: ${prose(n, 0)}/(1 + ${m - 1} × ${prose(rho, 2)}) = ${prose(n, 0)}/${prose(de, 2)} ≈ ${fixed(answer, 0)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: n,
              message: `That treats every household as independent. Households in a village are correlated, so ${prose(n, 0)} interviews carry less information than ${prose(n, 0)} independent draws.`,
            },
            {
              value: n * de,
              message: `That multiplies by the design effect. Correlation within villages makes the sample worth fewer independent households, so divide.`,
            },
            {
              value: g,
              message: `That counts villages, which would be right only if households in a village were perfect copies (ρ = 1). With ρ = ${prose(rho, 2)} each village is worth more than one household.`,
            },
          ],
          0,
        ),
        default:
          "Divide the number of households by the design effect, 1 + (m − 1)ρ.",
      },
      explanation: `The design effect is 1 + (${m} − 1)(${prose(rho, 2)}) = ${prose(de, 2)}, so the variance of the mean is what ${prose(answer, 0)} independent households would give. The effective sample lies between the ${g} villages and the ${prose(n, 0)} households, closer to the first as ρ rises.`,
    };
  },
};

const coverageWrongUnit = {
  id: "coverage-wrong-unit",
  contrast: "design-effect",
  generate(rng) {
    const r = bind(rng);
    const m = r.pick([10, 20, 25, 30, 40]);
    const rho = r.pick([0.02, 0.05, 0.1, 0.2]);
    const de = 1 + (m - 1) * rho;
    const cover = (z) => 100 * (2 * jStat.normal.cdf(z, 0, 1) - 1);
    const answer = cover(1.96 / Math.sqrt(de));
    const decimals = 1;
    return {
      prompt: `Treatment is assigned by school, with ${m} students per school and an intraclass correlation of ${prose(rho, 2)} in the regression errors. An analyst reports 95% intervals, ±1.96 standard errors, using standard errors that treat students as independent. In large samples, the estimate is normal with its true standard error.\n\nWhat share of those intervals cover the true effect? Give a percentage to one decimal.`,
      kind: "number",
      answer,
      decimals,
      unit: "%",
      feedback: {
        correct: `Right: the reported standard error is too small by √${prose(de, 2)}, so ±1.96 reported standard errors is ±${prose(1.96 / Math.sqrt(de), 3)} true ones, which covers ${fixed(answer, 1)}%.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: 95,
              message:
                "95% holds only if the standard error is right. Ignoring the correlation within schools makes it too small, so the intervals are too narrow and miss more often.",
            },
            {
              value: 95 / de,
              message:
                "Coverage does not scale with the design effect. The interval is too narrow by √(design effect), and coverage is the normal probability inside that narrower band.",
            },
            {
              value: cover(1.96 / de),
              message: `That shrinks the interval by the design effect. It shrinks by the ratio of standard errors, √${prose(de, 2)}.`,
            },
          ],
          decimals,
        ),
        default:
          "The reported interval is ±1.96 × SE/√(design effect) in true standard errors; find the normal probability inside it.",
      },
      explanation: `The design effect is 1 + (${m} − 1)(${prose(rho, 2)}) = ${prose(de, 2)}, so the true standard error is ${prose(Math.sqrt(de), 3)} times the reported one. A nominal 95% interval is then only ±${prose(1.96 / Math.sqrt(de), 3)} true standard errors wide, and covers ${fixed(answer, 1)}% of the time. The interval looks precise because it counts students as if they were schools.`,
    };
  },
};

const fewClusters = {
  id: "few-clusters",
  contrast: "few-clusters",
  generate(rng) {
    const r = bind(rng);
    const g = r.pick([8, 9, 10, 12, 14]);
    const treated = r.int(2, 4);
    const units = r.pick([
      {
        big: "provinces",
        one: "province",
        small: "cities",
        smallOne: "city",
        y: "youth employment",
      },
      {
        big: "states",
        one: "state",
        small: "counties",
        smallOne: "county",
        y: "hospital admissions",
      },
      {
        big: "school districts",
        one: "school district",
        small: "schools",
        smallOne: "school",
        y: "test scores",
      },
    ]);
    const options = [
      `Cluster by ${units.one}, but get p-values from a wild cluster bootstrap or randomization inference, and say how few clusters there are`,
      `Cluster by ${units.one} with the usual cluster-robust formula; it is consistent`,
      `Cluster by ${units.smallOne} instead, to get more clusters`,
      "Use heteroskedasticity-robust standard errors, since clustering is unreliable here",
    ];
    const feedback = {
      1: `The cluster-robust formula is consistent as the number of clusters grows. With ${g} clusters, ${treated} of them treated, it is biased downward and its t-tests reject a true null far more often than they claim.`,
      2: `The policy varies by ${units.one}, so ${units.small} in one ${units.one} share it and its shocks. More clusters at the wrong level make the standard error smaller, not more honest.`,
      3: `Robust standard errors ignore the correlation within ${units.big} entirely, which is worse than an imperfect cluster correction, not better.`,
    };
    return {
      prompt: `A policy was adopted by ${treated} of ${g} ${units.big}. You regress ${units.y}, measured across hundreds of ${units.small}, on the policy indicator with ${units.one} and year fixed effects.\n\nHow should you do inference?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: the clustering level is fixed by the design, and with few clusters the inference method has to change, not the level.",
      }),
      explanation: `The policy varies by ${units.one}, so that is the clustering level whatever its count. With ${g} clusters and ${treated} treated, the usual cluster formula understates uncertainty, and a wild cluster bootstrap or randomization inference over which ${units.big} were treated gives more honest p-values. Even these methods strain when only one or two clusters are treated: ${treated} treated ${units.big} can carry only so much evidence.`,
      tool: "the design's clustering level, with a wild cluster bootstrap or randomization inference",
    };
  },
};

const BOOT = [
  {
    text: "You estimate the median difference in test scores between 30 schools that received a program and 30 that did not, using every student's score.",
    right: "Schools, each with all its students",
    why: "the program was assigned by school, and students in a school are correlated",
    wrong: [
      {
        text: "Students, ignoring their schools",
        feedback:
          "Resampling students breaks up the schools, so each bootstrap sample looks like thousands of independent draws. The spread of the bootstrap medians then understates the uncertainty, as robust standard errors would.",
      },
      {
        text: "Classrooms, ignoring their schools",
        feedback:
          "Classrooms in one school share its assignment. Resampling them treats them as independent and understates the uncertainty.",
      },
    ],
  },
  {
    text: "You estimate a productivity effect with a panel of 400 firms over twelve years and want a bootstrap standard error.",
    right: "Firms, each with all twelve of its years",
    why: "a firm's errors are correlated over time",
    wrong: [
      {
        text: "Firm-years, one row at a time",
        feedback:
          "Resampling rows scatters a firm's years across bootstrap samples, so the correlation over time disappears from them and the standard error is too small.",
      },
      {
        text: "Years, each with all 400 firms",
        feedback:
          "That allows for shocks shared within a year but not for a firm's persistence over time, and twelve years make few clusters.",
      },
    ],
  },
  {
    text: "You estimate the mean of a monthly inflation series over 30 years and want a bootstrap standard error. Inflation this month is strongly correlated with last month's.",
    right: "Blocks of consecutive months",
    why: "nearby months are correlated, and blocks keep that correlation inside each bootstrap sample",
    wrong: [
      {
        text: "Single months, drawn independently",
        feedback:
          "Drawing months one at a time destroys the correlation between neighbors, so the bootstrap treats 360 correlated months as 360 independent ones and understates the uncertainty.",
      },
      {
        text: "Calendar months: all Januaries as one unit, all Februaries as another",
        feedback:
          "That groups months a year apart and separates neighbors, which are the months that are correlated, so the bootstrap samples lose the dependence the series has.",
      },
    ],
  },
  {
    text: "You compare 150 pairs of twins, one of whom got extra schooling, and estimate the mean within-pair difference in earnings.",
    right: "Pairs, each with both twins",
    why: "the twins in a pair share family and genes, and the estimator compares them",
    wrong: [
      {
        text: "Individuals, ignoring their pairs",
        feedback:
          "Resampling individuals splits pairs apart, so the bootstrap samples no longer contain the within-pair comparisons the estimator uses.",
      },
      {
        text: "Families' birth years",
        feedback:
          "Birth year is not how the data were drawn or compared. The pair is the unit: the twins were sampled together and the estimator compares them.",
      },
    ],
  },
];

const bootstrapUnit = {
  id: "bootstrap-unit",
  contrast: "resample-unit",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(BOOT);
    const options = [s.right, ...s.wrong];
    return {
      prompt: `${s.text}\n\nWhat should the bootstrap resample?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng), {
        correct: `Right: ${s.right.toLowerCase()}, because ${s.why}.`,
      }),
      explanation: `A bootstrap mimics how the data were drawn, so it must resample units that are close to independent of one another, keeping intact whatever is correlated within them. Here ${s.why}, so it resamples ${s.right.toLowerCase()}.`,
      tool: `a bootstrap that resamples ${s.right.toLowerCase()}`,
    };
  },
};

const T_SETTINGS = [
  {
    text: "A tutoring program was randomly assigned to schools, and test scores are regressed on the treatment indicator",
    right: "school",
    columns: ["Conventional", "Robust", "Clustered by school"],
  },
  {
    text: "A state policy is studied with a panel of counties over ten years, with county and year fixed effects",
    right: "state",
    columns: ["Conventional", "Robust", "Clustered by state"],
  },
  {
    text: "Firms adopted new software in different years, and productivity is regressed on an adoption indicator with firm and year fixed effects",
    right: "firm",
    columns: ["Conventional", "Robust", "Clustered by firm"],
  },
];

const tWithRightSe = {
  id: "t-with-right-se",
  contrast: "se-choice",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(T_SETTINGS);
    const b = round(r.uniform(0.8, 4), 3);
    const conv = round(b / r.uniform(4, 7), 3);
    const rob = round(conv * r.uniform(1.05, 1.3), 3);
    const clu = round(rob * r.uniform(1.6, 3), 3);
    const answer = b / clu;
    const decimals = 2;
    return {
      prompt: `${s.text}. The coefficient is ${prose(b, 3)}; the table gives three standard errors for it.\n\nWhat t statistic should you report? Give ${decimals} decimals.`,
      display: {
        kind: "table",
        columns: s.columns,
        rows: [[fixed(conv, 3), fixed(rob, 3), fixed(clu, 3)]],
      },
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: `Right: ${prose(b, 3)}/${fixed(clu, 3)} = ${fixed(answer, decimals)}, using the standard error clustered by ${s.right}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: b / conv,
              message: `That uses the conventional standard error, which assumes independent, equal-variance errors. Treatment varies by ${s.right}, so errors are correlated within ${s.right} and only the clustered standard error allows for it.`,
            },
            {
              value: b / rob,
              message: `That uses the robust standard error, which allows unequal variances but still treats observations as independent. Errors are correlated within ${s.right}, the level at which treatment varies.`,
            },
            {
              value: b * clu,
              message:
                "That multiplies by the standard error. The t statistic divides the coefficient by it.",
            },
          ],
          decimals,
        ),
        default: `Divide the coefficient by the standard error that matches the design: clustered by ${s.right}.`,
      },
      explanation: `Treatment varies by ${s.right}, so the standard error must allow for errors correlated within ${s.right}. The clustered standard error, ${fixed(clu, 3)}, is about ${prose(clu / conv, 1)} times the conventional one, and the t statistic falls from ${prose(b / conv, 1)} to ${fixed(answer, decimals)}. The coefficient is the same in all three; only the claim about its precision changes.`,
    };
  },
};

export default {
  id: "inference-unit",
  title: "The unit of dependence",
  stage: 4,
  level: "Intermediate",
  summary:
    "Find the level at which units were sampled or treatment assigned, and choose conventional, robust, clustered or bootstrap standard errors to match; compute the design effect and what ignoring it costs.",
  skills: [
    "robust standard errors",
    "clustered standard errors",
    "design effect",
    "few clusters",
    "bootstrap resampling unit",
  ],
  items: [
    whichSe,
    tWithRightSe,
    countClusters,
    designEffect,
    effectiveN,
    coverageWrongUnit,
    fewClusters,
    bootstrapUnit,
  ],
};
