// Matching a setting to the design whose assumption it can support, saying
// what that assumption is, rejecting instruments with a specific exclusion
// argument, and writing a difference-in-differences or a discontinuity as a
// regression with each coefficient named.
import {
  bind,
  choiceFields,
  fakeRegressOutput,
  fixed,
  keepMistakes,
  prose,
  round,
  shuffleChoices,
} from "../generate.js";

const NAME = {
  rct: "A randomized experiment",
  rd: "A regression discontinuity",
  did: "Difference-in-differences",
  iv: "Instrumental variables",
  fe: "Panel fixed effects",
  soo: "Matching or regression on observed characteristics",
};

const lower = (text) => text[0].toLowerCase() + text.slice(1);

/** What each design needs from a setting, for a wrong pick. */
const NEED = {
  rct: "A randomized experiment needs the treatment itself assigned by chance.",
  rd: "A regression discontinuity needs a rule that switches treatment on at a cutoff in some measured score.",
  did: "Difference-in-differences needs units that adopt and units that do not, each observed before and after.",
  iv: "Instrumental variables need something that shifts the treatment and affects the outcome through no other path.",
  fe: "Panel fixed effects need repeated observations of the same units, with the confounding differences fixed over time.",
  soo: "Matching or regression on observed characteristics needs every reason for treatment that also affects the outcome to be measured.",
};

/** The assumption each design rests on, as an option and in prose. */
const ASSUMPTION = {
  rct: "Assignment by chance makes treatment independent of what each unit's outcome would have been",
  rd: "Units just above and just below the cutoff are comparable: nothing else jumps there, and no one can place themselves precisely on one side",
  did: "Parallel trends: without the policy, the outcomes of adopters and non-adopters would have moved together",
  iv: "The instrument moves the treatment and affects the outcome only through it, and is as good as randomly assigned",
  fe: "The unobserved differences that bias the comparison are constant over time within each unit",
  soo: "Selection on observables: among units alike on the measured characteristics, treatment is as good as random, and both treated and untreated units exist",
};

// A plausible-sounding wrong assumption for each design, with what it gets wrong.
const TRAP = {
  rct: {
    text: "The treated and control groups are the same size",
    feedback:
      "Group sizes affect precision, not bias. What randomization buys is that assignment is unrelated to what the outcomes would have been.",
  },
  rd: {
    text: "Units far above and far below the cutoff are comparable",
    feedback:
      "Only units near the cutoff need to be comparable. The design says nothing about units far from it, which is also why its estimate applies only at the cutoff.",
  },
  did: {
    text: "Adopters and non-adopters had the same level of the outcome before the policy",
    feedback:
      "Difference-in-differences allows different levels; differencing removes them. What it needs is that the gap would have stayed the same without the policy.",
  },
  iv: {
    text: "The instrument is uncorrelated with the treatment",
    feedback:
      "An instrument uncorrelated with the treatment is useless: it must move the treatment. It is the outcome's other causes it must be unrelated to.",
  },
  fe: {
    text: "The unobserved differences are uncorrelated with the regressors",
    feedback:
      "If they were, pooled least squares would already be fine. Fixed effects allow the unobservables to be correlated with the regressors, provided they do not change over time.",
  },
  soo: {
    text: "Treatment was assigned at random",
    feedback:
      "If it were, there would be no need to condition on anything. The assumption is weaker: treatment is as good as random only among units alike on the measured characteristics.",
  },
};

// Settings, each with what it supplies and, where a design is tempting but
// wrong, a note for that design in place of the generic one.
const SETTINGS = [
  {
    design: "rct",
    text: "A city had more applicants than places in a summer jobs program and filled the places by lottery; everyone offered a place took it. You want the program's effect on arrests the next year.",
    supplies: "a lottery that decided who got a place",
  },
  {
    design: "rct",
    text: "An online retailer showed a new checkout page to a randomly chosen half of its visitors for a week. You want the page's effect on purchases.",
    supplies: "random assignment of the page itself",
  },
  {
    design: "rd",
    text: "Students who score 70 or more on a placement test go into an advanced math track; those below 70 do not, without exception. You want the track's effect on college enrollment.",
    supplies: "a cutoff at 70 points that decides the track",
    notes: {
      soo: "The score that decides the track is measured, but no student below 70 has a counterpart with the same score above it, so matching has no one to match. The comparison has to be made at the cutoff.",
    },
  },
  {
    design: "rd",
    text: "Towns with at least 50,000 residents in the census receive a federal transit grant; smaller towns do not. You want the grant's effect on bus ridership.",
    supplies: "a population threshold of 50,000 that decides the grant",
    notes: {
      soo: "Population, which decides the grant, is measured, but no town below 50,000 has a counterpart with the same population above it, so matching has no one to match. The comparison has to be made at the threshold.",
    },
  },
  {
    design: "did",
    text: "One state raised its minimum wage in April; a neighboring state with a similar economy did not. You have fast-food employment in both states in February and in November.",
    supplies: "an adopter and a non-adopter, each observed before and after",
    exclude: ["fe"],
  },
  {
    design: "did",
    text: "A baseball league added a pitch clock to its top division in 2023; its second division did not. You have game lengths in both divisions for 2021 to 2024.",
    supplies:
      "a division that adopted and one that did not, each observed before and after",
    exclude: ["fe"],
  },
  {
    design: "did",
    text: "Counties adopted text-message reminders for court dates in different years between 2015 and 2020, and some never adopted them. You have each county's yearly rate of missed court dates from 2012 to 2022.",
    supplies:
      "staggered adoption, with counties that never adopted observed throughout",
    exclude: ["fe"],
    extra:
      "With adoption staggered, compare each adopting cohort with counties not yet or never treated; a single two-way fixed-effects coefficient can weight some comparisons negatively when effects grow over time.",
  },
  {
    design: "iv",
    text: "You want the effect of military service on later earnings. Men were drafted according to a lottery number drawn at random, but many volunteered and some with low numbers avoided service.",
    supplies: "a random lottery number that shifts service without deciding it",
    notes: {
      rct: "The lottery is random, but it assigned draft eligibility, not service. Comparing men by lottery number gives the effect of eligibility; the effect of service needs the lottery as an instrument for it.",
    },
  },
  {
    design: "iv",
    text: "You want the effect of a heart procedure on survival. Among patients from similar neighborhoods, those who live relatively closer to a hospital that offers it are more likely to receive it, and that relative distance is unrelated to their health.",
    supplies: "relative distance, which shifts who gets the procedure",
  },
  {
    design: "fe",
    text: "You have ten years of data on the same 500 firms and want the effect of union coverage on productivity. Firms differ in management quality, which you cannot measure but which changes little over the decade.",
    supplies:
      "repeated observations of the same firms, with an unmeasured difference that does not change",
    exclude: ["did"],
  },
  {
    design: "fe",
    text: "You follow 3,000 workers for eight years and want the effect of union membership on wages. Workers differ in ambition, which is unmeasured but stable over those years.",
    supplies:
      "repeated observations of the same workers, with an unmeasured difference that does not change",
    exclude: ["did"],
  },
  {
    design: "soo",
    text: "A training program enrolled applicants by age, schooling, prior earnings and months unemployed, all recorded in your data. Among applicants alike on those four, enrollment depended only on which caseworker happened to see them.",
    supplies:
      "an enrollment rule based on recorded characteristics, with chance deciding among similar applicants",
  },
  {
    design: "soo",
    text: "Surgeons chose between two procedures using the patient's age, blood tests and imaging, all recorded in your data. Among patients alike on those, the choice depended only on which surgeon was on call that day.",
    supplies:
      "a treatment choice based on recorded characteristics, with chance deciding among similar patients",
  },
];

const whichDesign = {
  id: "which-design",
  contrast: "design-fit",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(SETTINGS);
    const others = r
      .shuffle(
        Object.keys(NAME).filter(
          (d) => d !== s.design && !(s.exclude ?? []).includes(d),
        ),
      )
      .slice(0, 3);
    const keys = [s.design, ...others];
    const feedback = Object.fromEntries(
      others.map((d, i) => [
        i + 1,
        s.notes?.[d] ??
          `${NEED[d]} This setting supplies ${s.supplies}, which calls for ${lower(NAME[s.design])}.`,
      ]),
    );
    return {
      prompt: `${s.text}\n\nWhich design fits this setting?`,
      kind: "choice",
      ...choiceFields(
        shuffleChoices(
          keys.map((d) => NAME[d]),
          0,
          rng,
          feedback,
        ),
        { correct: `Right: ${lower(NAME[s.design])}.` },
      ),
      explanation: `The setting supplies ${s.supplies}. ${NEED[s.design]} The design rests on one assumption: ${lower(ASSUMPTION[s.design])}.${s.extra ? ` ${s.extra}` : ""}`,
      tool: lower(NAME[s.design]),
    };
  },
};

const whichAssumption = {
  id: "which-assumption",
  contrast: "design-assumption",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(SETTINGS);
    const others = r
      .shuffle(
        Object.keys(NAME).filter(
          (d) => d !== s.design && !(s.exclude ?? []).includes(d),
        ),
      )
      .slice(0, 2);
    const options = [
      ASSUMPTION[s.design],
      { text: TRAP[s.design].text, feedback: TRAP[s.design].feedback },
      ...others.map((d) => ({
        text: ASSUMPTION[d],
        feedback: `That assumption belongs to ${lower(NAME[d])}. The design here is ${lower(NAME[s.design])}, which needs a different one. ${ASSUMPTION[s.design]}.`,
      })),
    ];
    return {
      prompt: `${s.text}\n\nYou use ${lower(NAME[s.design])}. What must be true for it to recover the effect?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng), {
        correct: `Right: that is the assumption behind ${lower(NAME[s.design])}.`,
      }),
      explanation: `${ASSUMPTION[s.design]}. In this setting the design works from ${s.supplies}. The assumption is what turns that comparison into an effect, and it is the claim a skeptical reader will test first.${s.extra ? ` ${s.extra}` : ""}`,
    };
  },
};

// Candidate instruments. `bad` candidates fail the exclusion restriction for
// the reason given; `irrelevant` ones fail the first stage.
const INSTRUMENTS = [
  {
    treatment: "military service",
    short: "service",
    chosen: "men chose or avoided service for reasons you cannot fully measure",
    outcome: "later earnings",
    good: {
      name: "The draft lottery number",
      why: "it was drawn at random and shifted who served, and a number on a list has no other route to earnings",
    },
    bad: [
      {
        name: "Whether the man's father served",
        why: "a father's service shapes family income, connections and values, which affect the son's earnings directly",
      },
      {
        name: "The man's state of residence at 18",
        why: "states differ in their labor markets and wage levels, which affect earnings directly",
      },
    ],
    irrelevant: {
      name: "The last digit of his phone number",
      why: "it has nothing to do with who served, so it isolates no variation in service",
    },
  },
  {
    treatment: "years of schooling",
    short: "schooling",
    chosen:
      "people choose their schooling for reasons you cannot fully measure",
    outcome: "wages",
    good: {
      name: "Winning a lottery for a tuition voucher",
      why: "the draw was random and raised schooling among winners, and the voucher could be spent only on tuition",
    },
    bad: [
      {
        name: "Parents' years of schooling",
        why: "parents' schooling raises their children's wages through ability, connections and the home they grew up in",
      },
      {
        name: "The number of books at home at age ten",
        why: "books at home reflect family resources and early skills that raise wages directly",
      },
    ],
    irrelevant: {
      name: "The worker's shoe size",
      why: "it does not move schooling, so the first stage is zero",
    },
  },
  {
    treatment: "class size",
    short: "class size",
    chosen: "schools set class sizes for reasons you cannot fully measure",
    outcome: "test scores",
    good: {
      name: "A rule that splits a grade into two classes once enrollment passes 40",
      why: "enrollment just past 40 sharply cuts class size, while a few more students in the grade have no other effect on scores",
    },
    bad: [
      {
        name: "The school's spending per pupil",
        why: "spending buys smaller classes but also books, buildings and programs that raise scores directly",
      },
      {
        name: "Median parental income in the district",
        why: "parental income raises scores directly, through tutoring, nutrition and support at home",
      },
    ],
    irrelevant: {
      name: "The color of the school's front door",
      why: "it does not move class size, so the first stage is zero",
    },
  },
  {
    treatment: "a heart procedure",
    short: "the procedure",
    chosen:
      "doctors and patients choose it for reasons you cannot fully measure",
    outcome: "survival",
    good: {
      name: "Relative distance to a hospital that offers the procedure, among patients from similar neighborhoods",
      why: "it shifts who receives the procedure and, among similar neighborhoods, is unrelated to patients' health",
    },
    bad: [
      {
        name: "The patient's severity score at admission",
        why: "severity drives survival directly, since sicker patients die more often whatever is done",
      },
      {
        name: "The hospital's overall quality rating",
        why: "a better hospital improves survival through everything it does, not only through this procedure",
      },
    ],
    irrelevant: {
      name: "The last digit of the patient's chart number",
      why: "it does not move who receives the procedure, so the first stage is zero",
    },
  },
  {
    treatment: "police presence",
    short: "police presence",
    chosen: "cities deploy officers for reasons you cannot fully measure",
    outcome: "street crime",
    good: {
      name: "Days when a national terror alert raised police deployment downtown",
      why: "the alert put more officers on the street for reasons unrelated to local crime",
    },
    bad: [
      {
        name: "Last year's crime rate in the district",
        why: "crime persists, so last year's crime predicts this year's directly, not only through deployment",
      },
      {
        name: "The district's unemployment rate",
        why: "unemployment affects crime directly, through lost income and idle time",
      },
    ],
    irrelevant: {
      name: "The district's alphabetical position in the city's list",
      why: "it does not move deployment, so the first stage is zero",
    },
  },
];

const pickInstrument = {
  id: "pick-instrument",
  contrast: "instrument",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(INSTRUMENTS);
    const [b1, b2] = s.bad;
    const options = [
      s.good.name,
      {
        text: b1.name,
        feedback: `Reject it: ${b1.why}, so the exclusion restriction fails.`,
      },
      {
        text: b2.name,
        feedback: `Reject it: ${b2.why}, so the exclusion restriction fails.`,
      },
    ];
    return {
      prompt: `You want the effect of ${s.treatment} on ${s.outcome}, but ${s.chosen}. Each of these candidates is related to ${s.short}.\n\nWhich could serve as an instrument?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng), {
        correct: `Right: ${s.good.why}.`,
      }),
      explanation: `An instrument must move the treatment and reach the outcome through no other path. ${s.good.name} does: ${s.good.why}. ${b1.name} fails because ${b1.why}. ${b2.name} fails because ${b2.why}.`,
      tool: lower(s.good.name),
    };
  },
};

const whyReject = {
  id: "why-reject",
  contrast: "instrument",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(INSTRUMENTS);
    const irrelevant = rng() < 0.3;
    const c = irrelevant ? s.irrelevant : r.pick(s.bad);
    const options = [
      `It affects ${s.outcome} through a path other than ${s.short}: the exclusion restriction fails`,
      `It does not move ${s.short}: the first stage is zero`,
      `It is correlated with ${s.short}, which disqualifies an instrument`,
      "Nothing: it is a valid instrument",
    ];
    const feedback = irrelevant
      ? {
          0: `There is no reason to think it affects ${s.outcome} at all. Its problem comes first: ${c.why}.`,
          2: `Correlation with the treatment is what an instrument needs, not what disqualifies it. This candidate lacks even that: ${c.why}.`,
          3: `An instrument has to move the treatment, and ${c.why}.`,
        }
      : {
          1: `It does move ${s.short}; that part is fine. The trouble is the other path: ${c.why}.`,
          2: `Correlation with the treatment is required: it is the first stage. What disqualifies this candidate is that ${c.why}.`,
          3: `It fails the exclusion restriction: ${c.why}.`,
        };
    return {
      prompt: `A study of the effect of ${s.treatment} on ${s.outcome} proposes this instrument: ${lower(c.name)}.\n\nWhat is wrong with it?`,
      kind: "choice",
      ...choiceFields(
        shuffleChoices(options, irrelevant ? 1 : 0, rng, feedback),
        {
          correct: irrelevant
            ? "Right: an instrument that does not move the treatment identifies nothing."
            : "Right: it reaches the outcome by another path.",
        },
      ),
      explanation: irrelevant
        ? `An instrument works only through the variation it creates in the treatment, and ${c.why}. A weak but nonzero first stage is a problem of its own; a zero one leaves nothing to estimate.`
        : `The exclusion restriction says the instrument affects ${s.outcome} only through ${s.short}. Here ${c.why}, so the instrumental-variables estimate would mix that path into the effect of ${s.short}. No first-stage statistic can detect this; it has to be argued from the setting.`,
    };
  },
};

const DID = [
  {
    text: "One state raised its minimum wage in April; a neighboring state did not. You have employment at fast-food restaurants in both states in February and in November.",
    treat: "the restaurant is in the state that raised its wage",
    post: "the observation is from November",
    unit: "restaurant",
    y: "full-time-equivalent employment per restaurant",
    means: [17, 23],
    change: [-2, 2],
    effect: [-1.5, 3],
    dec: 1,
  },
  {
    text: "A city introduced a tax on sugary drinks in 2017; a similar nearby city did not. You have soda sales per store in both cities in 2016 and 2018.",
    treat: "the store is in the city with the tax",
    post: "the observation is from 2018",
    unit: "store",
    y: "weekly soda sales per store, in liters",
    means: [300, 450],
    change: [-20, 20],
    effect: [-80, -20],
    dec: 0,
  },
  {
    text: "A baseball league added a pitch clock to its top division in 2023; its second division did not. You have game lengths in both divisions in 2022 and 2023.",
    treat: "the game is in the top division",
    post: "the game is from 2023",
    unit: "game",
    y: "game length, in minutes",
    means: [175, 190],
    change: [-4, 3],
    effect: [-28, -15],
    dec: 1,
  },
];

const didWrite = {
  id: "did-write",
  contrast: "write-equation",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(DID);
    const full =
      "y_it = β0 + β1·Treat_i + β2·Post_t + β3·(Treat_i × Post_t) + ε_it";
    const wrong = r
      .shuffle([
        {
          text: "y_it = β0 + β1·Treat_i + β2·Post_t + ε_it; the effect is β2",
          feedback:
            "Without the interaction nothing in the model lets the treated group change differently from the rest. β2 is the change over time that both groups share.",
        },
        {
          text: "y_it = β0 + β1·Post_t + β2·(Treat_i × Post_t) + ε_it; the effect is β2",
          feedback:
            "Leaving out Treat_i forces the two groups to start at the same level, so β2 absorbs whatever gap existed before the policy.",
        },
        {
          text: "y_it = β0 + β1·Treat_i + β2·(Treat_i × Post_t) + ε_it; the effect is β2",
          feedback:
            "Leaving out Post_t denies the comparison group any change over time, so β2 absorbs the change that both groups share.",
        },
      ])
      .slice(0, 2);
    const options = [
      `${full}; the effect is β3`,
      {
        text: `${full}; the effect is β1`,
        feedback:
          "That is the right equation, but β1 is the gap between the groups before the policy. The effect is β3, the extra change in the treated group.",
      },
      ...wrong,
    ];
    return {
      prompt: `${s.text}\n\nLet Treat_i = 1 if ${s.treat}, and Post_t = 1 if ${s.post}. Which regression estimates the policy's effect, and which coefficient is it?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng), {
        correct:
          "Right: β3 is the treated group's change minus the comparison group's change.",
      }),
      explanation: `In the full model β0 is the comparison group's mean before, β1 the gap between groups before, β2 the comparison group's change, and β3 how much more the treated group changed. Under parallel trends, β3 is the effect of the policy on the treated ${s.unit}s.`,
    };
  },
};

const RD = [
  {
    text: "Students who score at least 70 on a placement test go into an advanced math track. You want the track's effect on college enrollment.",
    r: "score",
    c: 70,
    who: "students",
  },
  {
    text: "Towns with at least 50,000 residents receive a federal transit grant. You want the grant's effect on bus ridership.",
    r: "population, in thousands",
    c: 50,
    who: "towns",
  },
  {
    text: "Students with a grade-point average of at least 3.0 receive a state scholarship. You want the scholarship's effect on graduating within four years.",
    r: "grade-point average",
    c: 3,
    who: "students",
  },
  {
    text: "People become eligible for public health insurance at age 65. You want eligibility's effect on doctor visits, using age in years and months.",
    r: "age",
    c: 65,
    who: "people",
  },
];

const rdWrite = {
  id: "rd-write",
  contrast: "write-equation",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(RD);
    const c = prose(s.c, 1);
    const full = `y_i = β0 + β1·D_i + β2·(r_i − ${c}) + β3·D_i·(r_i − ${c}) + ε_i, fitted to ${s.who} near the cutoff`;
    const extra = r.pick([
      {
        text: "y_i = β0 + β1·D_i + ε_i, fitted to everyone; the effect is β1",
        feedback: `That compares all ${s.who} above the cutoff with all below, so it mixes the effect with every way ${s.who} far apart on r_i differ. The jump is measured where the two lines meet the cutoff.`,
      },
      {
        text: "y_i = β0 + β1·r_i + ε_i; the effect is β1",
        feedback:
          "β1 is the slope in the running variable, not a jump at the cutoff. Without D_i the model has no way to show a break.",
      },
    ]);
    const options = [
      `${full}; the effect is β1`,
      {
        text: `${full}; the effect is β3`,
        feedback:
          "β3 is the change in the slope at the cutoff. The effect is the jump in the level, β1.",
      },
      {
        text: `y_i = β0 + β1·D_i + β2·r_i + β3·D_i·r_i + ε_i, fitted to ${s.who} near the cutoff; the effect is β1`,
        feedback: `With r_i uncentered and slopes that differ on each side, β1 is the gap between the two lines at r_i = 0, far from the cutoff. The jump at ${c} is β1 + β3 × ${c}; centering r_i at the cutoff makes it β1.`,
      },
      extra,
    ];
    return {
      prompt: `${s.text}\n\nLet r_i be ${s.r} and D_i = 1 if r_i ≥ ${c}. Which regression estimates the effect at the cutoff, and which coefficient is it?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng), {
        correct:
          "Right: with r_i centered at the cutoff, β1 is the jump there.",
      }),
      explanation: `Centering the running variable at ${c} puts both lines' intercepts at the cutoff, so β1 is the jump there; β2 is the slope below, and β3 how much the slope changes above. The estimate is local: it describes ${s.who} near ${c}, not those far from it.`,
    };
  },
};

const didFromMeans = {
  id: "did-from-means",
  contrast: "did-arithmetic",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(DID);
    const cPre = round(r.uniform(...s.means), s.dec);
    const tPre = round(cPre + r.uniform(-0.15, 0.15) * cPre, s.dec);
    const shared = r.uniform(...s.change);
    const cPost = round(cPre + shared, s.dec);
    const tPost = round(tPre + shared + r.uniform(...s.effect), s.dec);
    const answer = tPost - tPre - (cPost - cPre);
    const decimals = s.dec;
    return {
      prompt: `${s.text}\n\nThe table gives mean ${s.y}. What is the difference-in-differences estimate of the effect? ${decimals === 0 ? "Give a whole number." : `Give ${decimals} decimal${decimals === 1 ? "" : "s"}.`}`,
      display: {
        kind: "table",
        columns: ["Group", "Before", "After"],
        rows: [
          ["Treated", fixed(tPre, decimals), fixed(tPost, decimals)],
          ["Comparison", fixed(cPre, decimals), fixed(cPost, decimals)],
        ],
      },
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: `Right: (${fixed(tPost, decimals)} − ${fixed(tPre, decimals)}) − (${fixed(cPost, decimals)} − ${fixed(cPre, decimals)}) = ${fixed(answer, decimals)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: tPost - cPost,
              message:
                "That is the gap between the groups after the policy. It includes any gap that was there before; subtract the gap before.",
            },
            {
              value: tPost - tPre,
              message:
                "That is the treated group's change over time. It includes the change the comparison group shows too; subtract that.",
            },
            {
              value: -answer,
              message:
                "That subtracts the treated group's change from the comparison group's. The effect is the treated change minus the comparison change.",
            },
            {
              value: tPost - tPre + (cPost - cPre),
              message:
                "That adds the two changes. The comparison group's change is what the treated group would have done anyway, so subtract it.",
            },
          ],
          decimals,
        ),
        default:
          "Take the treated group's change from before to after, and subtract the comparison group's change.",
      },
      explanation: `The comparison group changed by ${fixed(cPost - cPre, decimals)}, which stands in for what the treated group would have done without the policy. The treated group changed by ${fixed(tPost - tPre, decimals)}, so the estimate is the difference, ${fixed(answer, decimals)}. It is the effect only if the two groups would have moved in parallel.`,
    };
  },
};

const RD_JUMP = [
  {
    depvar: "enroll",
    y: "the share enrolling in college, in percentage points",
    run: "score",
    c: 70,
    unit: "test point",
    b: [0.4, 0.9],
    db: [0.08, 0.3],
    jump: [3, 9],
    cons: [-10, 20],
    rmse: [30, 45],
  },
  {
    depvar: "visits",
    y: "doctor visits per year",
    run: "age",
    c: 65,
    unit: "year of age",
    b: [0.05, 0.15],
    db: [0.01, 0.06],
    jump: [0.3, 0.9],
    cons: [-2, 2],
    rmse: [3, 6],
  },
];

const rdJump = {
  id: "rd-jump",
  contrast: "write-equation",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(RD_JUMP);
    const b = round(r.uniform(...s.b), 4);
    const db = r.pick([1, -1]) * round(r.uniform(...s.db), 4);
    const jump = round(r.uniform(...s.jump), 3);
    const bD = round(jump - db * s.c, 4);
    const cons = round(r.uniform(...s.cons), 3);
    const output = fakeRegressOutput({
      depvar: s.depvar,
      coefficients: [
        { name: "above", b: bD, se: Math.abs(bD) * r.uniform(0.3, 0.6) + 0.5 },
        { name: s.run, b, se: b * r.uniform(0.1, 0.3) },
        {
          name: `above_${s.run}`,
          b: db,
          se: Math.abs(db) * r.uniform(0.3, 0.8) + 0.01,
        },
        { name: "_cons", b: cons, se: r.uniform(1, 4) },
      ],
      n: r.int(800, 4000),
      r2: r.uniform(0.05, 0.25),
      rmse: r.uniform(...s.rmse),
    });
    const answer = bD + db * s.c;
    const decimals = 2;
    return {
      prompt: `A discontinuity design regresses ${s.y} (${s.depvar}) on above, equal to 1 when ${s.run} ≥ ${s.c}; on ${s.run} itself, not centered; and on their product above_${s.run}. The cutoff is ${s.c}.\n\nWhat is the estimated jump at the cutoff? Give ${decimals} decimals.`,
      display: { kind: "output", text: output.text },
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: `Right: ${prose(bD, 4)} + (${prose(db, 4)}) × ${s.c} = ${fixed(answer, decimals)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: bD,
              message: `That is the coefficient on above, which is the gap between the two lines at ${s.run} = 0, far outside the data. At the cutoff the gap is that coefficient plus above_${s.run} × ${s.c}.`,
            },
            {
              value: db,
              message: `That is the change in slope at the cutoff, per ${s.unit}. The jump in level is above + above_${s.run} × ${s.c}.`,
            },
            {
              value: bD - db * s.c,
              message: `Check the sign: above the cutoff the slope is ${s.run} + above_${s.run}, so the gap at ${s.c} is above plus above_${s.run} × ${s.c}.`,
            },
            {
              value: bD + cons,
              message:
                "That is the intercept of the line above the cutoff, at zero, not a jump at the cutoff.",
            },
          ],
          decimals,
        ),
        default: `Write each side's line and take their difference at ${s.run} = ${s.c}.`,
      },
      explanation: `Writing each coefficient by its name, the fitted line below the cutoff is _cons + ${s.run} × x; above it, (_cons + above) + (${s.run} + above_${s.run}) × x. Their gap at x = ${s.c} is above + above_${s.run} × ${s.c} = ${fixed(answer, decimals)}. Centering ${s.run} at ${s.c} before the regression would have printed this number as the coefficient on above.`,
    };
  },
};

export default {
  id: "design-choice",
  title: "Which design fits the setting",
  stage: 5,
  level: "Intermediate",
  summary:
    "Match a setting to the design whose assumption it can support, reject instruments with a specific exclusion argument, and write a difference-in-differences or a discontinuity as a regression with each coefficient named.",
  skills: [
    "research design",
    "identifying assumption",
    "instrument validity",
    "difference-in-differences as a regression",
    "regression discontinuity as a regression",
  ],
  items: [
    whichDesign,
    whichAssumption,
    pickInstrument,
    whyReject,
    didWrite,
    didFromMeans,
    rdWrite,
    rdJump,
  ],
};
