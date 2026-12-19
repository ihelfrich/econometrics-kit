// What the evidence licenses. Each item gives a short design and a result
// and asks for the strongest claim the evidence supports: an association, a
// prediction, an average effect for the sample, an intent-to-treat effect, a
// complier effect, an effect at a cutoff, or none. Every wrong claim's
// feedback names the assumption it would need; claims that understate the
// design are wrong too, and say so.
import {
  bind,
  choiceFields,
  fixed,
  keepMistakes,
  prose,
  round,
  shuffleChoices,
} from "../generate.js";

const STEM = "What is the strongest claim this evidence licenses?";
const UNDER =
  "That claims too little. The question asks for the strongest claim the evidence supports.";

// Observational comparisons: who chose the treatment, the outcome, the
// controls, and a confounder the controls do not capture.
const OBSERVATIONAL = [
  {
    units: "students",
    did: "used the campus tutoring center",
    didNot: "did not",
    doing: "Using the tutoring center",
    y: "grade point average",
    yUnits: "grade points",
    d: [0.12, 0.35],
    dd: 2,
    controls: "high-school GPA and major",
    confounder:
      "motivation: students who seek out tutoring may work harder in every course",
  },
  {
    units: "workers",
    did: "completed an evening certificate course",
    didNot: "did not",
    doing: "Completing the course",
    y: "hourly wage",
    yUnits: "dollars an hour",
    d: [0.9, 2.4],
    dd: 2,
    controls: "education, experience and industry",
    confounder:
      "ambition and employer support: the workers who enroll may be the ones already on the way up",
  },
  {
    units: "households",
    did: "installed a smart thermostat",
    didNot: "did not",
    doing: "Installing a smart thermostat",
    y: "monthly electricity use",
    yUnits: "kilowatt-hours",
    d: [-60, -25],
    dd: 0,
    controls: "house size and number of occupants",
    confounder:
      "concern about energy use: the households that buy one may also turn lights off and buy efficient appliances",
  },
];

const observational = {
  id: "observational",
  contrast: "claim-design",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(OBSERVATIONAL);
    const n = r.int(800, 6000);
    const d = round(r.uniform(...s.d), s.dd);
    const amount = `${prose(Math.abs(d), s.dd)} ${s.yUnits}`;
    const dir = d < 0 ? "lower" : "higher";
    const options = [
      `Among these ${s.units}, those who ${s.did} had ${s.y} about ${amount} ${dir} on average than comparable ${s.units} who ${s.didNot}, with ${s.controls} held fixed`,
      `${s.doing} changed ${s.y} by about ${amount} for these ${s.units}`,
      `Offering ${s.units} the chance to take part would change average ${s.y} by about ${amount}`,
      `None: without random assignment the data support no claim about ${s.y}`,
    ];
    const feedback = {
      1: `An effect needs the ${s.units} who ${s.did} to be like those who did not in everything that matters once ${s.controls} are held fixed. An obvious gap is ${s.confounder}. Controls only remove what they measure.`,
      2: `Nothing was offered to anyone; the ${s.units} chose for themselves. An offer's effect needs the offer to be assigned, ideally at random.`,
      3: `${UNDER} A conditional difference in means is a fact about these ${s.units}; describing it needs no experiment. What it cannot do without more assumptions is say what would happen if the choice were changed.`,
    };
    return {
      prompt: `A survey of ${prose(n, 0)} ${s.units} records whether each ${s.did}. A regression of ${s.y} on that indicator, controlling for ${s.controls}, gives a coefficient of ${prose(d, s.dd)} (95% interval excludes zero).\n\n${STEM}`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: "Right: a conditional association, and no more.",
      }),
      explanation: `The ${s.units} chose whether to take part, so the coefficient compares groups that may differ in ways ${s.controls} do not capture, such as ${s.confounder}. It licenses a description: the gap among comparable ${s.units}. An effect claim would need no confounding after the controls, which the design does not provide.`,
    };
  },
};

const PREDICTION = [
  {
    units: "patients",
    y: "readmission within 30 days",
    one: "patient",
    went: "was readmitted",
    wentNot: "was not",
    feature: "the number of emergency visits in the past year",
    lever: "Reducing a patient's emergency visits",
    years: ["2021", "2023", "2024"],
    newer: "a hospital in another state",
  },
  {
    units: "loan applicants",
    y: "default within two years",
    one: "applicant",
    went: "defaulted",
    wentNot: "did not",
    feature: "the number of recent credit inquiries",
    lever: "Discouraging applicants from making credit inquiries",
    years: ["2019", "2021", "2022"],
    newer: "a recession year with different lending rules",
  },
  {
    units: "first-year students",
    y: "leaving before the second year",
    one: "student",
    went: "left",
    wentNot: "did not",
    feature: "absences in the first month",
    lever: "Cutting a student's first-month absences",
    years: ["2020", "2022", "2023"],
    newer: "a college that just abolished attendance records",
  },
];

const prediction = {
  id: "prediction",
  contrast: "claim-design",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(PREDICTION);
    const auc = round(r.uniform(0.74, 0.86), 2);
    const [from, to, test] = s.years;
    const options = [
      `For new ${s.units} like those of ${test}, the model ranks the risk of ${s.y} with about the accuracy measured on the held-out year`,
      `${s.lever} would lower the risk of ${s.y}`,
      `The model will rank risk as well for ${s.newer}`,
      `None: a model whose coefficients are not causal licenses no claim`,
    ];
    const feedback = {
      1: `A strong predictor need not be a cause. ${capital(s.feature)} may stand in for things that drive ${s.y}, and changing it would leave those untouched. The causal claim needs ${s.feature} to be as good as randomly assigned given the other variables, which nothing here establishes.`,
      2: `The held-out test covers ${s.units} like those of ${test}. Carrying the accuracy to ${s.newer} needs the relationship between the predictors and ${s.y} to stay the same there, which the test cannot check.`,
      3: `${UNDER} Accuracy on records the model never saw is direct evidence about forecasting; it needs no causal reading of the coefficients.`,
    };
    return {
      prompt: `A model is fitted to records of ${s.units} from ${from} to ${to} to predict ${s.y}. On ${test}'s ${s.units}, held out from fitting, it ranks a randomly chosen ${s.one} who ${s.went} above a randomly chosen one who ${s.wentNot} ${prose(100 * auc, 0)}% of the time (an AUC of ${fixed(auc, 2)}). Its largest coefficient is on ${s.feature}.\n\n${STEM}`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: "Right: a prediction, for cases like the held-out ones.",
      }),
      explanation: `A held-out test licenses a forecasting claim for new cases drawn the way the test cases were. It says nothing about what would happen if ${s.feature} were changed, and it covers other settings only if the relationship is stable there.`,
    };
  },
};

const EXPERIMENTS = [
  {
    units: "job seekers",
    source: "volunteers at two job centers in one city",
    broad: "all job seekers in the country",
    treatment: "a weekly coaching session",
    raised: "The coaching sessions",
    y: "the number of job interviews in three months",
    avg: "the average number of job interviews in three months",
    yUnits: "interviews",
    d: [0.4, 1.4],
    dd: 1,
  },
  {
    units: "households",
    source: "customers of one utility who agreed to join a pilot",
    broad: "every household in the state",
    treatment:
      "a monthly report comparing their energy use with their neighbors'",
    raised: "The neighbor-comparison reports",
    y: "monthly electricity use",
    avg: "average monthly electricity use",
    yUnits: "kilowatt-hours",
    d: [-30, -10],
    dd: 0,
  },
  {
    units: "ninth graders",
    source: "students at four schools that volunteered for the study",
    broad: "all ninth graders",
    treatment: "a daily text-message reminder to do homework",
    raised: "The reminders",
    y: "the homework completion rate",
    avg: "the average homework completion rate",
    yUnits: "percentage points",
    d: [3, 9],
    dd: 1,
  },
];

const capital = (text) => text[0].toUpperCase() + text.slice(1);

const randomized = {
  id: "randomized",
  contrast: "claim-design",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(EXPERIMENTS);
    const n = 2 * r.int(150, 900);
    const d = round(r.uniform(...s.d), s.dd);
    const amount = `${prose(Math.abs(d), s.dd)} ${s.yUnits}`;
    const verb = d < 0 ? "lowered" : "raised";
    const options = [
      `${s.raised} ${verb} ${s.y} by about ${amount} on average among the ${prose(n, 0)} ${s.units} in the experiment`,
      `${s.raised} ${verb} ${s.y} by about ${amount} for each of the ${s.units} in the experiment`,
      `${s.raised} would ${d < 0 ? "lower" : "raise"} ${s.y} by about ${amount} on average for ${s.broad}`,
      `Only that ${s.units} who got ${s.treatment} differed from the rest in ${s.y}; random assignment does not show an effect`,
    ];
    const feedback = {
      1: `An experiment identifies an average. Some ${s.units} may have gained more, some less, some nothing; the effect for each one is the same as the average only if effects do not vary, which the design cannot check.`,
      2: `The ${s.units} were ${s.source}. Carrying the effect to ${s.broad} needs them to be like that population in whatever shapes the effect, an assumption about external validity that random assignment does not provide.`,
      3: `${UNDER} Random assignment makes the two groups alike on average in everything, measured or not, so the difference in means is an effect for these ${s.units}, not just an association.`,
    };
    return {
      prompt: `${prose(n, 0)} ${s.units}, ${s.source}, were split by lottery: half got ${s.treatment} and half did not, and everyone assigned to it took it. After three months, the difference in ${s.avg} is ${prose(d, s.dd)} ${s.yUnits} (95% interval excludes zero).\n\n${STEM}`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: "Right: an average effect for the people in the experiment.",
      }),
      explanation: `Random assignment with full take-up makes the difference in means an unbiased estimate of the average effect among these ${s.units}. Going further, to each person or to ${s.broad}, needs assumptions about effect variation or about how the sample was drawn.`,
    };
  },
};

// Offers assigned by lottery, with take-up short of complete.
const OFFERS = [
  {
    units: "families",
    offer: "a housing voucher",
    take: "used the voucher",
    one: "family",
    y: "children's school attendance",
    avg: "children's average school attendance",
    yUnits: "percentage points",
    itt: [1.2, 3.6],
    dd: 1,
  },
  {
    units: "adults",
    offer: "free enrollment in a health plan",
    take: "enrolled",
    one: "adult",
    y: "the number of doctor visits in a year",
    avg: "the average number of doctor visits in a year",
    yUnits: "visits",
    itt: [0.3, 0.9],
    dd: 2,
  },
  {
    units: "smallholder farmers",
    offer: "a subsidized crop-insurance policy",
    take: "bought the policy",
    one: "farmer",
    y: "spending on fertilizer",
    avg: "average spending on fertilizer",
    yUnits: "dollars",
    itt: [18, 60],
    dd: 0,
  },
];

/** A lottery, its take-up in each arm and the difference by assignment. */
function drawOffer(r, { crossover } = {}) {
  const s = r.pick(OFFERS);
  const n = 2 * r.int(400, 3000);
  const pT = round(r.uniform(0.35, 0.8), 2);
  const pC = crossover ? round(r.uniform(0.05, 0.2), 2) : 0;
  const itt = round(r.uniform(...s.itt), s.dd);
  return { s, n, pT, pC, itt, late: itt / (pT - pC) };
}

const offerText = ({ s, n, pT, pC }) =>
  `${prose(n, 0)} ${s.units} entered a lottery for ${s.offer}. Among the winners, ${prose(100 * pT, 0)}% ${s.take}; among the losers, ${pC ? `${prose(100 * pC, 0)}% ${s.take} through another route` : `none could`}.`;

const intentToTreat = {
  id: "intent-to-treat",
  contrast: "itt-late",
  generate(rng) {
    const r = bind(rng);
    const o = drawOffer(r, { crossover: rng() < 0.4 });
    const { s, itt, pT, pC } = o;
    const amount = `${prose(itt, s.dd)} ${s.yUnits}`;
    const options = [
      `Winning the lottery, being offered ${s.offer}, raised ${s.avg} by about ${amount}`,
      `Taking up ${s.offer} raised ${s.y} by about ${amount}`,
      `The gap in ${s.y} between ${s.units} who ${s.take} and those who did not is the effect of ${s.offer}`,
      `None: with take-up of only ${prose(100 * pT, 0)}%, the lottery no longer shows an effect`,
    ];
    const feedback = {
      1: `Only ${prose(100 * (pT - pC), 0)}% of the ${s.units} were moved by winning, so the effect of taking it up is spread thin in the comparison by assignment. Reading ${amount} as the effect of taking it up needs everyone to comply; scaled for take-up it is about ${prose(o.late, s.dd)}, and only for compliers.`,
      2: `Who ${s.take} was chosen, not assigned. Comparing takers with non-takers needs take-up to be as good as random, and ${s.units} who choose ${s.offer} may differ in ways that also move ${s.y}.`,
      3: `${UNDER} The lottery is still random, so comparing winners with losers, whatever they then did, is a clean causal effect: the effect of the offer.`,
    };
    return {
      prompt: `${offerText(o)} ${capital(s.avg)} among winners exceeds that among losers by ${amount} (95% interval excludes zero).\n\n${STEM}`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: the comparison by assignment is the intent-to-treat effect.",
      }),
      explanation: `Comparing everyone by what the lottery assigned keeps the randomization intact, so ${amount} is the effect of the offer, the intent-to-treat effect. Turning it into the effect of taking up ${s.offer} needs more: dividing by the difference in take-up, under assumptions that the offer works only through take-up.`,
      tool: "the intent-to-treat comparison, by assignment",
    };
  },
};

const waldEstimate = {
  id: "complier-effect",
  contrast: "itt-late",
  generate(rng) {
    const r = bind(rng);
    const o = drawOffer(r, { crossover: rng() < 0.6 });
    const { s, itt, pT, pC, late } = o;
    const decimals = s.dd === 0 ? 1 : 2;
    const first = pT - pC;
    return {
      prompt: `${offerText(o)} ${capital(s.avg)} among winners exceeds that among losers by ${prose(itt, s.dd)} ${s.yUnits}.\n\nAssuming the lottery affects ${s.y} only through take-up, what is the average effect of taking it up for compliers, the ${s.units} who ${s.take} because they won? Give ${decimals === 1 ? "one decimal" : "two decimals"}.`,
      kind: "number",
      answer: late,
      decimals,
      feedback: {
        correct: `Right: ${prose(itt, s.dd)}/(${fixed(pT, 2)} − ${fixed(pC, 2)}) = ${fixed(late, decimals)}.`,
        mistakes: keepMistakes(
          late,
          [
            {
              value: itt,
              message: `That is the effect of winning, the intent-to-treat effect. Only ${prose(100 * first, 0)}% of ${s.units} were moved into taking it up by winning, so the effect per complier is the intent-to-treat effect divided by ${fixed(first, 2)}.`,
            },
            {
              value: itt / pT,
              message: `That divides by take-up among winners alone. Some losers also ${s.take}, so the lottery moved take-up by ${fixed(pT, 2)} − ${fixed(pC, 2)} = ${fixed(first, 2)}.`,
            },
            {
              value: itt * first,
              message: `The intent-to-treat effect is the complier effect times the share of compliers, so the complier effect divides by that share rather than multiplying.`,
            },
            {
              value: itt / (pT + pC),
              message: `The denominator is the difference in take-up between winners and losers, not the sum.`,
            },
          ],
          decimals,
        ),
        default:
          "Divide the difference in outcomes by the difference in take-up between winners and losers.",
      },
      explanation: `Winning raised take-up ${pC ? `by ${fixed(pT, 2)} − ${fixed(pC, 2)} = ${fixed(first, 2)}` : `from zero to ${fixed(pT, 2)}`}. If winning changes ${s.y} only through take-up (exclusion), no one takes it up because they lost (monotonicity), and the lottery is random, the whole ${prose(itt, s.dd)} comes from compliers, so their average effect is ${prose(itt, s.dd)}/${fixed(first, 2)} = ${fixed(late, decimals)}, an effect for compliers and for no one else.`,
    };
  },
};

const complierClaim = {
  id: "complier-claim",
  contrast: "itt-late",
  generate(rng) {
    const r = bind(rng);
    const o = drawOffer(r, { crossover: true });
    const { s, itt, pT, pC, late } = o;
    const amount = `${prose(late, s.dd)} ${s.yUnits}`;
    const options = [
      `Taking up ${s.offer} changed ${s.y} by about ${amount} on average for compliers, the ${s.units} who take it up if they win and not otherwise`,
      `Taking up ${s.offer} changed ${s.y} by about ${amount} on average for all ${s.units} in the lottery`,
      `Taking up ${s.offer} changed ${s.y} by about ${amount} on average for every ${s.one} who ${s.take}`,
      `Being offered ${s.offer} changed ${s.y} by about ${amount}`,
    ];
    const feedback = {
      1: `The lottery moves only the compliers. Those who would never take it up, and those who would get it anyway, contribute nothing to the estimate, so extending it to everyone needs their effects to equal the compliers', which the design cannot check.`,
      2: `Those who ${s.take} include the ${prose(100 * pC, 0)}% who would have taken it up even after losing. The lottery says nothing about their effect, so the estimate covers them only if their effect matches the compliers'.`,
      3: `That is the effect of the offer, which is smaller: the instrumental-variables estimate times the share of compliers, ${prose(late, s.dd)} × ${fixed(pT - pC, 2)} ≈ ${prose(itt, s.dd)}.`,
    };
    return {
      prompt: `${offerText(o)} Using the lottery as an instrument for take-up, the estimated effect of taking it up on ${s.y} is ${amount}.\n\n${STEM}`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: "Right: a local average effect, for compliers.",
      }),
      explanation: `The instrumental-variables estimate divides the effect of winning by the effect of winning on take-up. Under random assignment, exclusion and monotonicity, it is the average effect for compliers, the ${prose(100 * (pT - pC), 0)}% whose take-up the lottery decided, and says nothing directly about anyone else.`,
    };
  },
};

const CUTOFFS = [
  {
    units: "students",
    run: "their entrance-exam score",
    runPlain: "the entrance-exam score",
    the: "The scholarship",
    cut: [70, 80],
    benefit: "a merit scholarship",
    y: "the probability of finishing college",
    yUnits: "percentage points",
    d: [4, 10],
    dd: 1,
    far: "students who scored far below the cutoff",
    sort: "retook the exam until they cleared it",
  },
  {
    units: "firms",
    run: "their number of employees",
    runPlain: "the number of employees",
    the: "The hiring credit",
    cut: [50, 50],
    benefit: "a state hiring credit",
    y: "investment per worker",
    yUnits: "thousand dollars",
    d: [0.6, 2.4],
    dd: 2,
    far: "firms with hundreds of employees",
    sort: "added just enough workers to clear the line",
  },
  {
    units: "towns",
    run: "their population",
    runPlain: "population",
    the: "The larger council and pay scale",
    cut: [5000, 5000],
    benefit: "a larger council and a higher pay scale for its members",
    y: "spending per resident",
    yUnits: "dollars",
    d: [30, 90],
    dd: 0,
    far: "large cities",
    sort: "reported inflated population counts to clear the threshold",
  },
];

const atCutoff = {
  id: "at-cutoff",
  contrast: "cutoff",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(CUTOFFS);
    const cut = r.int(...s.cut);
    const d = round(r.uniform(...s.d), s.dd);
    const amount = `${prose(d, s.dd)} ${s.yUnits}`;
    const sorted = rng() < 0.3;
    const evidence = sorted
      ? `But the number of ${s.units} piles up just on the qualifying side of ${prose(cut, 0)}, with a matching gap on the other side; records show that many ${s.sort}.`
      : `The number of ${s.units} changes smoothly through ${prose(cut, 0)}, and characteristics measured before the rule applied show no jump there.`;
    const options = [
      `${s.the} changed ${s.y} by about ${amount} for ${s.units} near the cutoff`,
      `${s.the} changes ${s.y} by about ${amount} for ${s.units} at every level of ${s.runPlain}`,
      `No effect claim at the cutoff: the ${s.units} on either side sorted themselves, so the jump compares unlike groups`,
      `${s.the} would change ${s.y} by about ${amount} for ${s.far}`,
    ];
    const correct = sorted ? 2 : 0;
    const feedback = sorted
      ? {
          0: `An effect at the cutoff needs ${s.units} just above and just below to be comparable, which fails when they can choose their side. The pile-up shows that many ${s.sort}, and those ${s.units} may differ in ways that also move ${s.y}.`,
          1: `This reaches past the cutoff, and even at the cutoff the comparison fails: the ${s.units} sorted themselves across it.`,
          3: `This extrapolates far from the cutoff, and even at the cutoff the comparison fails: the ${s.units} sorted themselves across it.`,
        }
      : {
          1: `The design compares ${s.units} just either side of ${prose(cut, 0)}. Carrying the effect to other values of ${s.runPlain} needs it not to vary with ${s.runPlain}, which the data near the cutoff cannot show.`,
          2: `The evidence says the opposite. The smooth count and the balanced characteristics are the checks for sorting, and both pass, so ${s.units} just either side are comparable and the jump is an effect there.`,
          3: `There are no comparable ${s.units} without the benefit far from the cutoff. ${capital(s.far)} may respond quite differently; the estimate is local to ${prose(cut, 0)}.`,
        };
    return {
      prompt: `${capital(s.units)} qualify for ${s.benefit} when ${s.run} reaches ${prose(cut, 0)}. Plotting ${s.y} against ${s.runPlain} shows a jump of ${amount} at ${prose(cut, 0)}. ${evidence}\n\n${STEM}`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, correct, rng, feedback), {
        correct: sorted
          ? "Right: sorting at the cutoff breaks the comparison."
          : "Right: an effect at the cutoff, and only there.",
      }),
      explanation: sorted
        ? `A discontinuity design needs ${s.units} unable to place themselves precisely on one side, so that those just above and just below are alike. Here many ${s.sort}, so the jump mixes the benefit's effect with whatever distinguishes the ${s.units} who sorted.`
        : `If ${s.units} cannot place themselves precisely, those just either side of ${prose(cut, 0)} are alike in everything but the benefit, and the jump of ${amount} is its effect there. Away from the cutoff the design has no comparison, so the claim is local.`,
    };
  },
};

const NONE = [
  {
    setup: (n) =>
      `All ${n} patients in a clinic's study took a new anti-nausea drug after surgery, and PCT% were free of nausea the next morning.`,
    options: [
      "The drug prevented nausea in about PCT% of these patients",
      "Patients who take the drug are less likely to have nausea than patients who do not",
      "Giving the drug to more patients would raise the share free of nausea",
    ],
    feedback: [
      "An effect needs to know how many would have been free of nausea without the drug, and every patient took it. With no untreated group, nothing is compared.",
      "An association needs variation in who took the drug. Everyone took it, so there is no one to compare them with.",
      "That is a causal claim about the drug, and the study has no untreated patients to estimate it from.",
    ],
    why: "Every patient took the drug, so the study describes these patients but compares nothing.",
  },
  {
    setup: (n) =>
      `A business magazine studied the ${n} most valuable startups founded in the last decade and found that PCT% of their founders had left college without a degree.`,
    options: [
      "Leaving college without a degree raises a founder's chance of building a valuable startup",
      "Among founders, those without a degree are more likely to build a valuable startup",
      "A founder without a degree should be expected to build a more valuable startup",
    ],
    feedback: [
      "An effect needs founders who left college and founders who did not, whose startups succeeded and failed. The study kept only the successes.",
      "An association between leaving college and success needs some failures to compare with. Dropouts may be just as common, or more common, among founders whose startups failed.",
      "A prediction needs the success rate among founders without a degree, which the study cannot give: it saw only startups that succeeded.",
    ],
    why: "The study selected on the outcome: every startup in it succeeded, so it cannot compare success rates across founders.",
  },
];

const noClaim = {
  id: "no-claim",
  contrast: "claim-design",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(NONE);
    const n = r.pick([60, 80, 120, 150, 200]);
    const pct = String(r.int(30, 75));
    const fill = (text) => text.replaceAll("PCT", pct);
    const options = [
      "None of these: the evidence describes the group studied but compares nothing",
      ...s.options.map(fill),
    ];
    const feedback = Object.fromEntries(
      s.feedback.map((message, i) => [i + 1, fill(message)]),
    );
    return {
      prompt: `${fill(s.setup(n))}\n\n${STEM}`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: with nothing to compare, no comparative claim is licensed.",
      }),
      explanation: `${s.why} The ${pct}% is a fair description of the group studied; every claim that compares, predicts or attributes needs a second group the design does not have.`,
    };
  },
};

export default {
  id: "licensed-claim",
  title: "What the evidence licenses",
  stage: 0,
  level: "Intermediate",
  summary:
    "Given a design and a result, name the strongest claim it supports: an association, a prediction, an average effect for the sample, an intent-to-treat or complier effect, an effect at a cutoff, or none, and the assumption every stronger claim would need.",
  skills: [
    "description, prediction and intervention",
    "external validity",
    "intent-to-treat and complier effects",
    "regression discontinuity",
    "selection on the outcome",
  ],
  items: [
    observational,
    prediction,
    randomized,
    intentToTreat,
    waldEstimate,
    complierClaim,
    atCutoff,
    noClaim,
  ],
};
