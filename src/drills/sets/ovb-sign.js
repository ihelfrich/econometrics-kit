// The sign of omitted-variable bias, argued from the two links that make it
// and checked to the last digit with b_short = b_long + γδ, where γ is the
// omitted variable's coefficient in the long regression and δ its slope on
// the included regressor. Two look-alike questions point opposite ways: an
// upward bias means the coefficient falls when the control is added.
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

// Settings in labor, policy, sports and health. Each names the outcome y,
// the included regressor x and the omitted variable z, gives the words for
// either sign of z's effect on y and of z's relation to x, and the ranges
// the numeric items draw from: b (the long slope), g (γ), d (δ).
const STORIES = [
  {
    units: "workers",
    y: "the hourly wage",
    x: "schooling",
    z: "ability",
    names: { y: "wage", x: "school", z: "ability" },
    xUnit: "year of schooling",
    zUnit: "standard deviation of a test score",
    effect: (s) =>
      `ability ${s > 0 ? "raises" : "lowers"} the wage at any given level of schooling`,
    relation: (s) =>
      `workers with more ability get ${s > 0 ? "more" : "less"} schooling`,
    b: [0.6, 2],
    g: [0.5, 2.5],
    d: [0.05, 0.3],
    cons: [2, 8],
    rmse: [4, 9],
    n: [400, 3000],
  },
  {
    units: "school districts",
    y: "the average math score",
    x: "spending per pupil",
    z: "parental income",
    names: { y: "math", x: "spend", z: "income" },
    xUnit: "thousand dollars of spending per pupil",
    zUnit: "ten thousand dollars of median parental income",
    effect: (s) =>
      `parental income ${s > 0 ? "raises" : "lowers"} scores at any given level of spending`,
    relation: (s) =>
      `districts with richer parents spend ${s > 0 ? "more" : "less"} per pupil`,
    b: [1.5, 6],
    g: [1, 4],
    d: [0.2, 0.9],
    cons: [200, 240],
    rmse: [8, 16],
    n: [150, 900],
  },
  {
    units: "teams",
    y: "the win percentage",
    x: "payroll",
    z: "market size",
    names: { y: "winpct", x: "payroll", z: "market" },
    xUnit: "ten million dollars of payroll",
    zUnit: "million people in the metropolitan area",
    effect: (s) =>
      `a bigger market ${s > 0 ? "raises" : "lowers"} the win percentage at any given payroll`,
    relation: (s) =>
      `teams in bigger markets spend ${s > 0 ? "more" : "less"} on payroll`,
    b: [1, 3.5],
    g: [0.5, 2],
    d: [0.2, 0.8],
    cons: [25, 40],
    rmse: [6, 11],
    n: [120, 600],
  },
  {
    units: "hospital wards",
    y: "mortality per 1,000 patients",
    x: "nurse staffing",
    z: "patient severity",
    names: { y: "mortality", x: "nurses", z: "severity" },
    xUnit: "nurse per ten beds",
    zUnit: "point on a severity index",
    effect: (s) =>
      `sicker patients die ${s > 0 ? "more" : "less"} often at any given staffing level`,
    relation: (s) =>
      `wards with sicker patients get ${s > 0 ? "more" : "fewer"} nurses`,
    b: [-4, -1],
    g: [1, 3],
    d: [0.3, 1.2],
    cons: [30, 60],
    rmse: [5, 12],
    n: [200, 1200],
  },
  {
    units: "job seekers",
    y: "weekly earnings",
    x: "hours of job training",
    z: "motivation",
    names: { y: "earnings", x: "training", z: "motive" },
    xUnit: "hour of training",
    zUnit: "standard deviation of a motivation score",
    effect: (s) =>
      `motivation ${s > 0 ? "raises" : "lowers"} earnings at any given amount of training`,
    relation: (s) =>
      `more motivated job seekers take ${s > 0 ? "more" : "less"} training`,
    b: [2, 8],
    g: [10, 40],
    d: [0.02, 0.1],
    cons: [400, 700],
    rmse: [90, 200],
    n: [300, 2000],
  },
];

const sign = (s) => (s > 0 ? "positive" : "negative");
const capitalize = (text) => text[0].toUpperCase() + text.slice(1);
const signed = (x, d) => (x < 0 ? `−${prose(-x, d)}` : prose(x, d));
/** An answer with d decimals and a typographic minus. */
const num = (x, d) => fixed(x, d).replace(/^-/, "−");

/** A story with its long slope, γ and δ drawn, each with a random sign for γ and δ. */
function draw(r, { randomSigns = true } = {}) {
  const story = r.pick(STORIES);
  const gs = randomSigns ? r.pick([1, 1, -1]) : 1;
  const ds = randomSigns ? r.pick([1, 1, -1]) : 1;
  const b = round(r.uniform(...story.b), 3);
  const g = gs * round(r.uniform(...story.g), 3);
  const d = ds * round(r.uniform(...story.d), 3);
  return { story, b, g, d };
}

/** Stata-style output for the short regression of y on x. */
function shortOutput(r, story, bShort) {
  const n = r.int(...story.n);
  const rmse = r.uniform(...story.rmse);
  // A floor keeps the standard error sensible when the slope is near zero.
  const floor = 0.1 * Math.abs(story.b[1] - story.b[0]);
  const se = (Math.abs(bShort) + floor) / r.uniform(3, 10);
  const t = bShort / se;
  return fakeRegressOutput({
    depvar: story.names.y,
    coefficients: [
      { name: story.names.x, b: bShort, se },
      { name: "_cons", b: r.uniform(...story.cons), se: r.uniform(0.5, 3) },
    ],
    n,
    // With one regressor, F = t², which pins down R-squared.
    r2: (t * t) / (t * t + n - 2),
    rmse,
  });
}

const biasSign = {
  id: "bias-sign",
  contrast: "bias-or-move",
  generate(rng) {
    const r = bind(rng);
    const story = r.pick(STORIES);
    // One time in five, one of the two links is zero.
    const zero = r.pick([null, null, null, null, "effect", "relation"]);
    const gs = zero === "effect" ? 0 : r.pick([1, -1]);
    const ds = zero === "relation" ? 0 : r.pick([1, -1]);
    const product = gs * ds;
    const effectText =
      zero === "effect"
        ? `${story.z} has no effect on ${story.y} once ${story.x} is held fixed`
        : story.effect(gs);
    const relationText =
      zero === "relation"
        ? `${story.z} is unrelated to ${story.x} across ${story.units}`
        : story.relation(ds);
    const options = [
      "Upward: the short regression's slope is too large",
      "Downward: the short regression's slope is too small",
      "No bias",
      `It depends on whether ${story.x} itself raises or lowers ${story.y}`,
    ];
    const correct = product > 0 ? 0 : product < 0 ? 1 : 2;
    const product2 = zero
      ? `one factor is zero`
      : `${sign(gs)} × ${sign(ds)} is ${sign(product)}`;
    const wrongWay = `The bias is (the effect of ${story.z} on ${story.y}) × (the slope of ${story.z} on ${story.x}). Here ${product2}, so the bias is ${product > 0 ? "upward" : product < 0 ? "downward" : "zero"}.`;
    const feedback = {
      0: wrongWay,
      1: wrongWay,
      2: `Bias vanishes only when one of the two links is zero. Here ${story.z} affects ${story.y} and moves with ${story.x}, so leaving it out loads part of its effect onto ${story.x}.`,
      3: `The bias does not depend on the true effect of ${story.x}. It is the product of ${story.z}'s effect on ${story.y} and its slope on ${story.x}; the true effect decides only whether the bias inflates or shrinks the estimate's size.`,
    };
    return {
      prompt: `A regression of ${story.y} on ${story.x} across ${story.units} leaves out ${story.z}. Suppose ${effectText}, and ${relationText}.\n\nWhich way is the coefficient on ${story.x} biased?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, correct, rng, feedback), {
        correct: zero
          ? "Right: with one link at zero, the product is zero."
          : `Right: the two signs multiply to a ${sign(product)} bias.`,
      }),
      explanation: zero
        ? `The short slope equals the long one plus γδ, where γ is ${story.z}'s effect on ${story.y} and δ its slope on ${story.x}. Here ${zero === "effect" ? "γ" : "δ"} is zero, so the two slopes agree on average, whatever the other link is.`
        : `The short slope equals the long one plus γδ, where γ is ${story.z}'s effect on ${story.y} holding ${story.x} fixed and δ is the slope of ${story.z} on ${story.x}. Here γ is ${sign(gs)} and δ is ${sign(ds)}, so the bias is ${sign(product)}: the short slope is too ${product > 0 ? "large" : "small"} as a signed number.`,
    };
  },
};

const addingControl = {
  id: "adding-control",
  contrast: "bias-or-move",
  generate(rng) {
    const r = bind(rng);
    const { story, b, g, d } = draw(r);
    const bShort = round(b + g * d, 4);
    const output = shortOutput(r, story, bShort);
    const falls = g * d > 0;
    const options = [
      "It falls",
      "It rises",
      "It stays where it is; only its standard error changes",
      "It changes sign",
    ];
    const wrongWay = `Adding ${story.z} removes the bias γδ from the short slope. Here γ is ${sign(g)} and δ is ${sign(d)}, so the bias was ${falls ? "upward" : "downward"} and taking it out moves the coefficient ${falls ? "down" : "up"}. ${falls ? "An upward bias means a fall when the control goes in, not a rise." : "A downward bias means a rise when the control goes in, not a fall."}`;
    const feedback = {
      0: wrongWay,
      1: wrongWay,
      2: `The coefficient moves whenever ${story.z} both affects ${story.y} and is related to ${story.x}. Here both links are nonzero, so b_long = b_short − γδ differs from b_short.`,
      3: `The signs say which way the coefficient moves, not how far. Whether it crosses zero depends on the sizes of γ, δ and the short slope, and nothing here says it does.`,
    };
    return {
      prompt: `Here is a regression of ${story.y} (${story.names.y}) on ${story.x} (${story.names.x}) across ${story.units}. You are about to add ${story.z}. Suppose ${story.effect(g)}, and ${story.relation(d)}.\n\nWhat happens to the coefficient on ${story.names.x}?`,
      display: { kind: "output", text: output.text },
      kind: "choice",
      ...choiceFields(shuffleChoices(options, falls ? 0 : 1, rng, feedback), {
        correct: `Right: the short slope carried a ${falls ? "positive" : "negative"} bias, so removing it moves the coefficient ${falls ? "down" : "up"}.`,
      }),
      explanation: `The long coefficient is b_short − γδ. With γ ${sign(g)} and δ ${sign(d)}, γδ is ${sign(g * d)}, so the coefficient on ${story.names.x} ${falls ? "falls" : "rises"} from ${signed(bShort, 4)}. ${falls ? "An upward bias and a falling coefficient" : "A downward bias and a rising coefficient"} are the same fact seen from the two regressions.`,
      tool: "the omitted-variable formula b_long = b_short − γδ, read for its sign",
    };
  },
};

const whatTheMoveMeans = {
  id: "what-the-move-means",
  contrast: "bias-or-move",
  generate(rng) {
    const r = bind(rng);
    const { story, b, g, d } = draw(r, { randomSigns: false });
    const bShort = round(b + g * d, 3);
    const gap = round(bShort - b, 3);
    const options = [
      `It is the bias from leaving out this measure of ${story.z}, γ̂δ̂ = ${signed(gap, 3)}. It says nothing about variables still left out.`,
      `The bias left in ${signed(b, 3)} is about the same size, so the true effect is near ${signed(b - gap, 3)}`,
      `${signed(b, 3)} is now unbiased, since the confounder is controlled`,
      "Nothing: a change of that size is within sampling noise",
    ];
    const feedback = {
      1: `Nothing ties the bias that remains to the bias removed. Variables still left out can push either way and by any amount, so extrapolating the move is a guess dressed as arithmetic.`,
      2: `Controlling for one measure of ${story.z} removes the bias that measure carries. Anything else left out, or the part of ${story.z} the measure misses, can still bias ${signed(b, 3)}.`,
      3: `The gap between the short and long slopes is not sampling noise. In the same sample it equals γ̂δ̂ exactly, to the last digit.`,
    };
    return {
      prompt: `A regression of ${story.y} on ${story.x} across ${story.units} gives a slope of ${signed(bShort, 3)} per ${story.xUnit}. Adding a measure of ${story.z} moves it to ${signed(b, 3)}.\n\nWhat does the change of ${signed(gap, 3)} tell you?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct:
          "Right: the move measures the bias that this control removed, and only that.",
      }),
      explanation: `In one sample, b_short − b_long = γ̂δ̂ holds exactly for least squares, so the move is the bias the added measure accounts for. It does not measure the bias that remains: a change in a coefficient across nested models is not an estimate of what is still missing.`,
    };
  },
};

const longFromShort = {
  id: "long-from-short",
  contrast: "ovb-arithmetic",
  generate(rng) {
    const r = bind(rng);
    const { story, b, g, d } = draw(r);
    const bShort = round(b + g * d, 4);
    const output = shortOutput(r, story, bShort);
    const answer = bShort - g * d;
    const decimals = 3;
    return {
      prompt: `Here is a regression of ${story.y} (${story.names.y}) on ${story.x} (${story.names.x}). When ${story.z} (${story.names.z}) is added, its coefficient is ${signed(g, 3)}, in units of ${story.y} per ${story.zUnit}. A regression of ${story.names.z} on ${story.names.x} in the same sample has slope ${signed(d, 3)}.\n\nWithout seeing the rest of the long regression, what is its coefficient on ${story.names.x}? Give ${decimals} decimals.`,
      display: { kind: "output", text: output.text },
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: `Right: ${signed(bShort, 4)} − (${signed(g, 3)}) × (${signed(d, 3)}) = ${num(answer, decimals)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: bShort + g * d,
              message: `That adds γδ. The short slope already contains the bias, b_short = b_long + γδ, so the long slope subtracts it.`,
            },
            {
              value: bShort - g,
              message: `That subtracts γ alone. The bias is γ times δ, the slope of ${story.names.z} on ${story.names.x}: ${story.z} matters for this coefficient only in proportion to how it moves with ${story.x}.`,
            },
            {
              value: g * d,
              message: `That is the bias, γδ. The question asks for the long slope, b_short − γδ.`,
            },
          ],
          decimals,
        ),
        default: `Use b_short = b_long + γδ and solve for b_long.`,
      },
      explanation: `For least squares in one sample, the short slope equals the long slope plus γ̂δ̂ exactly. So b_long = ${signed(bShort, 4)} − (${signed(g, 3)})(${signed(d, 3)}) = ${num(answer, decimals)}, which is what the long regression would print.`,
    };
  },
};

const shortFromMoments = {
  id: "short-from-moments",
  contrast: "ovb-arithmetic",
  generate(rng) {
    const r = bind(rng);
    const { story, b, g } = draw(r);
    const varX = round(r.uniform(2.5, 9), 2);
    const varZ = round(r.uniform(0.4, 1.6), 2);
    const corr = r.pick([1, 1, -1]) * r.uniform(0.2, 0.7);
    const cov = round(corr * Math.sqrt(varX * varZ), 2);
    const delta = cov / varX;
    const answer = b + g * delta;
    const decimals = 3;
    return {
      prompt: `In a population of ${story.units}, the long regression of ${story.y} on ${story.x} and ${story.z} has coefficients ${signed(b, 3)} on ${story.x} and ${signed(g, 3)} on ${story.z}. The table gives the variances and covariance of ${story.x} and ${story.z}.\n\nWhat is the slope of the short regression, of ${story.y} on ${story.x} alone? Give ${decimals} decimals.`,
      display: {
        kind: "table",
        columns: ["Var(x)", "Var(z)", "Cov(x, z)"],
        rows: [[prose(varX, 2), prose(varZ, 2), prose(cov, 2)]],
      },
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: `Right: δ = ${prose(cov, 2)}/${prose(varX, 2)} = ${prose(delta, 4)}, and ${signed(b, 3)} + (${signed(g, 3)})(${prose(delta, 4)}) = ${num(answer, decimals)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: b + (g * cov) / varZ,
              message: `That divides by Var(z). δ is the slope of z on x, so it divides the covariance by the variance of x, the regressor in that auxiliary regression.`,
            },
            {
              value: b + g * cov,
              message: `That multiplies γ by the covariance itself. δ is a slope, Cov(x, z)/Var(x).`,
            },
            {
              value: b - g * delta,
              message: `That subtracts the bias. The short slope is the long slope plus γδ.`,
            },
            {
              value: b + g * (cov / Math.sqrt(varX * varZ)),
              message: `That uses the correlation in place of δ. The bias uses the slope of z on x, Cov(x, z)/Var(x), which carries the units of both variables.`,
            },
          ],
          decimals,
        ),
        default: `δ, the slope of z on x, is Cov(x, z)/Var(x); the short slope is b_long + γδ.`,
      },
      explanation: `The short slope is b_long + γ·Cov(x, z)/Var(x). Here δ = ${prose(cov, 2)}/${prose(varX, 2)} = ${prose(delta, 4)}, so the bias is ${signed(g * delta, 4)} and the short slope is ${num(answer, decimals)}. Var(z) does not enter: what matters is how z moves with x, per unit of x.`,
    };
  },
};

// Fixed scenarios with plausible signs, each stated in the setting's own
// terms. trueSign is the sign of x's effect on y; g and d the signs of the
// two links.
const SCENARIOS = [
  {
    text: "Wards that treat sicker patients are given more nurses, and sicker patients are more likely to die at any staffing level. Suppose more nurses truly lower mortality.",
    regression:
      "mortality on nurses per bed, without a measure of patient severity",
    benefit: "the benefit of nurse staffing",
    trueSign: -1,
    g: 1,
    d: 1,
  },
  {
    text: "Among amateur marathoners, older runners log fewer training miles each week, and at a given mileage older runners finish more slowly. Suppose more training truly lowers finishing times.",
    regression: "finishing time on weekly miles, without age",
    benefit: "the benefit of training",
    trueSign: -1,
    g: 1,
    d: -1,
  },
  {
    text: "In a state's elementary schools, principals put children who need extra support into smaller classes, and those children score lower at any class size. Suppose smaller classes truly raise scores.",
    regression:
      "test scores on class size, without a measure of the children's needs",
    benefit: "the benefit of small classes",
    trueSign: -1,
    g: -1,
    d: -1,
  },
  {
    text: "Workers with more ability stay in school longer, and ability raises wages at any level of schooling. Suppose schooling truly raises wages.",
    regression: "wages on years of schooling, without a measure of ability",
    benefit: "the return to schooling",
    trueSign: 1,
    g: 1,
    d: 1,
  },
  {
    text: "Tennis players with a history of injury train fewer hours, and past injury lowers ranking points at any amount of training. Suppose training truly raises ranking points.",
    regression: "ranking points on training hours, without injury history",
    benefit: "the benefit of training",
    trueSign: 1,
    g: -1,
    d: -1,
  },
  {
    text: "Police send more patrols to blocks with many vacant buildings, and vacancy raises crime at any level of patrolling. Suppose patrols truly lower crime.",
    regression: "crime on patrol hours, without the vacancy rate",
    benefit: "the benefit of patrols",
    trueSign: -1,
    g: 1,
    d: 1,
  },
  {
    text: "City council members facing a close reelection race hold more town-hall meetings, and a close race raises turnout whatever the meetings do. Suppose town halls truly raise turnout.",
    regression:
      "turnout on the number of town halls, without the closeness of the race",
    benefit: "the effect of town halls",
    trueSign: 1,
    g: 1,
    d: 1,
  },
];

const overstateUnderstate = {
  id: "overstate-understate",
  contrast: "ovb-magnitude",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(SCENARIOS);
    const bias = s.g * s.d;
    const same = bias === s.trueSign;
    const options = [
      `It overstates ${s.benefit}`,
      `It understates ${s.benefit}, and could even reverse its sign`,
      `It gets ${s.benefit} right on average, because the omitted variable is only a control`,
      `It overstates ${s.benefit} in small samples, but not in large ones`,
    ];
    const biasWords = `here γ is ${sign(s.g)} and δ is ${sign(s.d)}, so the bias is ${sign(bias)}, while the true effect is ${sign(s.trueSign)}`;
    const feedback = {
      0: `${capitalize(biasWords)}. A bias against the true effect's sign shrinks the estimate toward zero, and past it if it is large enough.`,
      1: `${capitalize(biasWords)}. A bias with the same sign as the true effect pushes the estimate further from zero, so it exaggerates.`,
      2: `Leaving out a variable that affects the outcome and moves with the regressor biases the slope, whatever we call the variable.`,
      3: `Omitted-variable bias does not shrink with the sample. A larger sample estimates the biased quantity more precisely.`,
    };
    return {
      prompt: `${s.text}\n\nConsider a regression of ${s.regression}. What does it do to ${s.benefit}?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, same ? 0 : 1, rng, feedback), {
        correct: same
          ? "Right: the bias has the same sign as the effect, so it exaggerates it."
          : "Right: the bias runs against the effect, so it hides part of it.",
      }),
      explanation: `First the sign of the bias, then compare it with the sign of the effect. ${capitalize(biasWords)}; ${same ? "the two agree, so the estimate is further from zero than the truth" : "they disagree, so the estimate is pulled toward zero and may even cross it"}.`,
    };
  },
};

// For which-omission: an outcome, a regressor and four candidates, only the
// first of which biases the slope when left out.
const OMISSIONS = [
  {
    y: "wages",
    x: "years of schooling",
    confounder: {
      name: "Ability",
      text: "raises wages at any level of schooling, and more able people stay in school longer",
    },
    outcomeOnly: {
      name: "A hiring bonus",
      text: "a one-time bonus drawn by lottery at hiring, which raises first-year wages and has nothing to do with schooling",
    },
    regressorOnly: {
      name: "Distance to college",
      text: "how far the worker lived from a college as a teenager, which changed how much schooling they got but has no effect on wages once schooling is fixed",
    },
    channel: {
      name: "Occupation",
      text: "the job the worker holds, which schooling helps decide and which in turn sets the wage",
    },
  },
  {
    y: "days to recovery",
    x: "whether a patient received a new drug",
    confounder: {
      name: "Severity",
      text: "sicker patients take longer to recover, and doctors gave the drug mostly to sicker patients",
    },
    outcomeOnly: {
      name: "A genetic marker",
      text: "a marker that speeds recovery and is unrelated to who received the drug",
    },
    regressorOnly: {
      name: "The pharmacy",
      text: "which pharmacy filled the prescription, which tracks who received the drug but has no effect on recovery once the drug is taken",
    },
    channel: {
      name: "Blood pressure",
      text: "blood pressure a week into treatment, which the drug lowers and which in turn speeds recovery",
    },
  },
  {
    y: "free-throw percentage",
    x: "hours of practice",
    confounder: {
      name: "Coordination",
      text: "natural coordination raises the percentage at any amount of practice, and coordinated players practice more",
    },
    outcomeOnly: {
      name: "Arena altitude",
      text: "the altitude of the home arena, which affects shooting and has nothing to do with how much players practice",
    },
    regressorOnly: {
      name: "Weekend gym hours",
      text: "whether the player's school opens its gym on weekends, which raises practice hours but does not change shooting once practice is fixed",
    },
    channel: {
      name: "Shooting form",
      text: "a coach's rating of shooting form at season's end, which practice improves and which in turn raises the percentage",
    },
  },
];

const whichOmission = {
  id: "which-omission",
  contrast: "ovb-sign",
  generate(rng) {
    const r = bind(rng);
    const s = r.pick(OMISSIONS);
    const candidates = [
      s.confounder,
      s.outcomeOnly,
      s.regressorOnly,
      s.channel,
    ];
    const listed = r.shuffle(candidates);
    const feedback = {
      1: `${s.outcomeOnly.name} affects ${s.y} but is unrelated to ${s.x}, so its slope on ${s.x} is zero and so is the bias. Leaving it out only adds noise to the residual.`,
      2: `${s.regressorOnly.name} moves with ${s.x}, but with ${s.x} held fixed it does not change ${s.y}. Its effect is zero, so the bias, a product with that effect as one factor, is zero.`,
      3: `${s.channel.name} is a channel: ${s.x} changes it, and it changes ${s.y}. Leaving it out keeps the slope as the total effect of ${s.x}. Putting it in would measure only the part that runs through other channels, which answers a different question.`,
    };
    return {
      prompt: `A regression of ${s.y} on ${s.x} leaves out each of these in turn.\n\n${listed.map((c) => `• ${c.name}: ${c.text}.`).join("\n")}\n\nWhich omission biases the coefficient on ${s.x}?`,
      kind: "choice",
      ...choiceFields(
        shuffleChoices(
          candidates.map((c) => c.name),
          0,
          rng,
          feedback,
        ),
        {
          correct: `Right: ${s.confounder.name.toLowerCase()} affects ${s.y} and moves with ${s.x}, so both factors of the bias are nonzero.`,
        },
      ),
      explanation: `Omitted-variable bias needs both links: the variable must affect the outcome with ${s.x} held fixed, and it must be related to ${s.x}. Only ${s.confounder.name.toLowerCase()} has both. A channel is different again: it carries part of the effect, so controlling for it would change the estimand rather than remove a bias.`,
    };
  },
};

export default {
  id: "ovb-sign",
  title: "The sign of omitted-variable bias",
  stage: 4,
  level: "Intermediate",
  summary:
    "Argue the sign of an omitted-variable bias from its two links, say which way a coefficient moves when the control goes in, and check b_short = b_long + γδ to the last digit.",
  skills: [
    "omitted-variable bias",
    "direction of bias",
    "adding a control",
    "the omitted-variable formula",
  ],
  items: [
    biasSign,
    addingControl,
    whatTheMoveMeans,
    overstateUnderstate,
    whichOmission,
    longFromShort,
    shortFromMoments,
  ],
};
