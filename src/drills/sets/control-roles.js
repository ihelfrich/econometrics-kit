// Which variables belong in a regression that estimates a policy's effect.
// A confounder must be controlled; a variable fixed before assignment in an
// experiment buys precision; a mediator, which the policy changes, removes
// part of the effect; a collider opens a path that was closed; and a
// variable that moves only the treatment adds noise without removing bias.
import {
  bind,
  choiceFields,
  fixed,
  keepMistakes,
  prose,
  round,
  shuffleChoices,
} from "../generate.js";

const ROLES = [
  "A confounder: control for it",
  "A pre-treatment covariate in an experiment: include it for precision",
  "A mediator the policy changes: leave it out when the target is the total effect",
  "A collider: leave it out, since conditioning on it creates a bias",
];

const WHY = [
  "A confounder affects both the treatment and the outcome, so leaving it out biases the comparison.",
  "A covariate measured before random assignment cannot be changed by the treatment, so it leaves the target alone and absorbs outcome variance.",
  "A mediator carries part of the policy's effect; holding it fixed removes that part, and can bias the rest when something unmeasured also drives it.",
  "A collider is caused by the treatment and by something else that affects the outcome; comparing people with the same value of it makes those two related.",
];

const CASES = [
  {
    role: 0,
    text: "Observational data on a city's after-school program, which families choose to join. The question is the program's effect on grades, and the candidate control is parents' education, measured at enrollment.",
    here: "Parents' education shapes both which families join and how children do in school.",
  },
  {
    role: 0,
    text: "Hospitals adopted a checklist at their own discretion. The question is its effect on surgical deaths, and the candidate control is each hospital's case mix of high-risk patients, measured before adoption.",
    here: "Hospitals with riskier patients both adopt differently and lose more patients.",
  },
  {
    role: 1,
    text: "Jobseekers were randomized to a coaching program. The question is its effect on earnings a year later, and the candidate control is each person's earnings in the year before randomization.",
    here: "Earlier earnings were fixed before the lottery and predict later earnings strongly.",
  },
  {
    role: 1,
    text: "Classrooms were randomized to a new curriculum. The question is its effect on spring test scores, and the candidate control is the fall test score taken before assignment.",
    here: "The fall score was fixed before assignment and predicts the spring score.",
  },
  {
    role: 2,
    text: "Tenants were randomized to receive legal aid in eviction cases. The question is the aid's effect on homelessness a year later, and the candidate control is whether the eviction case was dismissed.",
    here: "Legal aid works largely by getting cases dismissed, so dismissal is one of its channels.",
  },
  {
    role: 2,
    text: "Farmers were randomized to receive fertilizer vouchers. The question is the vouchers' effect on household income, and the candidate control is the amount of fertilizer the farm used that season.",
    here: "The vouchers raise income mainly by raising fertilizer use, so fertilizer use is the channel.",
  },
  {
    role: 3,
    text: "Students were randomized to a scholarship. The question is its effect on earnings at age 30, and the candidate control is whether the person was working at age 30, which depends on the scholarship and on health.",
    here: "Employment at 30 is caused by the scholarship and by health, which also drives earnings.",
  },
  {
    role: 3,
    text: "A study of a job-search subsidy, randomized among the unemployed, restricts the earnings comparison to people who found a job within six months, which depends on the subsidy and on unmeasured skill.",
    here: "Finding a job is caused by the subsidy and by skill, which also drives earnings.",
  },
];

const classify = {
  id: "classify-control",
  contrast: "control-role",
  generate(rng) {
    const r = bind(rng);
    const c = r.pick(CASES);
    const feedback = Object.fromEntries(
      [0, 1, 2, 3]
        .filter((i) => i !== c.role)
        .map((i) => [i, `${WHY[i]} ${c.here}`]),
    );
    return {
      prompt: `${c.text}\n\nWhat role does the candidate control play?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(ROLES, c.role, rng, feedback), {
        correct: `Right. ${c.here}`,
      }),
      explanation: `${WHY[c.role]} ${c.here} The test is timing and causation: what the variable causes, what causes it, and whether the treatment could have changed it.`,
    };
  },
};

const totalEffect = {
  id: "total-effect",
  contrast: "mediator-arithmetic",
  generate(rng) {
    const r = bind(rng);
    const direct = round(r.uniform(0.5, 2), 2);
    const shift = r.pick([0.1, 0.15, 0.2, 0.25, 0.3]);
    const premium = round(r.uniform(2, 5), 1);
    const answer = round(direct + shift * premium, 2);
    return {
      prompt: `A randomized training course raises hourly wages directly by $${fixed(direct, 2)}, and it also moves ${prose(shift * 100, 0)} percent of participants into skilled jobs, which pay $${fixed(premium, 2)} more an hour.\n\nWhat is the course's total effect on the average hourly wage, in dollars? Give two decimals.`,
      kind: "number",
      answer,
      decimals: 2,
      feedback: {
        correct: `Right: ${fixed(direct, 2)} + ${prose(shift, 2)} × ${fixed(premium, 2)} = ${fixed(answer, 2)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: direct,
              message:
                "That is the direct effect only. The course also works through the jobs it helps people reach.",
            },
            {
              value: round(direct + premium, 2),
              message: `Only ${prose(shift * 100, 0)} percent of participants move into skilled jobs, so the job channel adds ${prose(shift, 2)} × ${fixed(premium, 2)}, not the full premium.`,
            },
          ],
          2,
        ),
        default:
          "Add the direct effect to the share moved into skilled jobs times the skilled premium.",
      },
      explanation: `The total effect is the direct $${fixed(direct, 2)} plus $${fixed(shift * premium, 2)} through the jobs, $${fixed(answer, 2)} in all. A regression of wages on the course estimates this total; adding an indicator for a skilled job as a control would remove the job channel and, if an unmeasured trait also drives who gets skilled jobs, bias what is left.`,
    };
  },
};

const addCovariate = {
  id: "add-covariate",
  contrast: "control-role",
  generate(rng) {
    const r = bind(rng);
    const r2 = r.pick([0.3, 0.4, 0.5, 0.6]);
    const se = round(r.uniform(0.3, 0.6), 2);
    const newSe = round(se * Math.sqrt(1 - r2), 2);
    const options = [
      `The estimate stays centered on the same effect, and its standard error falls to about ${fixed(newSe, 2)}`,
      "The estimate changes to a different effect, since the comparison now holds the baseline fixed",
      "The standard error rises, because a control uses up a degree of freedom",
      "Nothing changes, because randomization already balances the baseline outcome",
    ];
    const feedback = {
      1: "A covariate fixed before random assignment is independent of treatment, so holding it fixed does not change what is compared; the target is still the average effect.",
      2: "One degree of freedom among hundreds is negligible. A covariate that explains outcome variance shrinks the residual variance, and the standard error with it.",
      3: "Randomization balances the baseline on average, which keeps the estimate unbiased either way. Adjusting still removes the variance it explains, so precision improves.",
    };
    return {
      prompt: `In a randomized trial the effect is estimated with a standard error of ${fixed(se, 2)}. The baseline outcome, measured before assignment, explains ${prose(r2 * 100, 0)} percent of the variance of the follow-up outcome within each arm. The analyst adds it as a control.\n\nWhat happens?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: `Right: the standard error scales by about √(1 - ${prose(r2, 2)}).`,
      }),
      explanation: `The residual variance falls by the share the covariate explains, so the standard error falls by about √(1 - R²): ${fixed(se, 2)} × √${prose(1 - r2, 2)} ≈ ${fixed(newSe, 2)}. Name the covariates in the analysis plan, so the choice cannot follow the results.`,
    };
  },
};

const instrumentControl = {
  id: "treatment-only",
  contrast: "control-role",
  generate(rng) {
    const r = bind(rng);
    const settings = [
      {
        text: "In observational data on a vocational program, the analyst considers controlling for each person's distance to the nearest training center, which affects whether people enroll but has no other link to their earnings.",
        thing: "distance",
      },
      {
        text: "In observational data on a vaccination campaign, the analyst considers controlling for the day of the week each person was contacted, which affects whether they were vaccinated but nothing else about their health.",
        thing: "the contact day",
      },
    ];
    const s = r.pick(settings);
    const options = [
      "Leave it out: it removes no confounding, takes away variation in the treatment, raises the standard error and can amplify any bias that remains",
      "Control for it: more controls always reduce bias",
      "Control for it: it predicts the treatment, so it must be a confounder",
    ];
    const feedback = {
      1: "A control reduces bias only if it is related to the outcome by some path other than through the treatment. This one is not.",
      2: "A confounder must affect the outcome too. A variable that moves only the treatment is a candidate instrument, which is a different job.",
    };
    return {
      prompt: `${s.text}\n\nShould it be a control?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: a variable that moves only the treatment belongs in an instrumental-variables design, if anywhere, not among the controls.",
      }),
      explanation: `Controlling for ${s.thing} throws away the part of the treatment's variation it explains, which is clean variation, and leaves a larger share of what remains driven by any unmeasured confounder. Such a variable can serve as an instrument instead, if it truly affects the outcome only through the treatment.`,
    };
  },
};

export default {
  id: "control-roles",
  title: "Good controls and bad controls",
  stage: 4,
  level: "Intermediate",
  summary:
    "Decide whether a candidate control is a confounder, a precision covariate, a mediator, a collider or a variable that moves only the treatment, and what including it does.",
  skills: [
    "confounders",
    "pre-treatment covariates",
    "mediators and colliders",
    "total and direct effects",
  ],
  items: [classify, addCovariate, totalEffect, instrumentControl],
};
