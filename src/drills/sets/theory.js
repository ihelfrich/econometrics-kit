// What large-sample theory says and what a simulation can show of it:
// unbiased against consistent, read from formulas and from a table of
// simulated estimates; the Monte Carlo error of a simulated coverage rate;
// the delta method; the scaling that makes the central limit theorem work;
// the likelihood-ratio statistic; and the cases where the bootstrap fails.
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

/** A number in prose with a typographic minus. */
const signed = (x, d) => (x < 0 ? `−${prose(-x, d)}` : prose(x, d));

const COMBOS = [
  "Unbiased and consistent",
  "Unbiased but not consistent",
  "Biased but consistent",
  "Biased and not consistent",
];
const comboIndex = (unbiased, consistent) =>
  (unbiased ? 0 : 2) + (consistent ? 0 : 1);

// Estimators of a population mean μ (or of σ², or of an upper bound θ) from
// an independent sample of size n, with the reasons for each property.
const ESTIMATORS = [
  {
    text: "the first observation, X₁, as an estimator of the mean μ",
    unbiased: true,
    consistent: false,
    bias: "E[X₁] = μ, so it is unbiased",
    cons: "its variance is σ² whatever n is, so it never concentrates around μ",
  },
  {
    text: "(X₁ + Xₙ)/2, the average of the first and last observations, as an estimator of μ",
    unbiased: true,
    consistent: false,
    bias: "its expectation is (μ + μ)/2 = μ",
    cons: "it uses two observations however large n is, so its variance stays at σ²/2",
  },
  {
    text: "the sample mean plus 1/n, as an estimator of μ",
    unbiased: false,
    consistent: true,
    bias: "its expectation is μ + 1/n, not μ",
    cons: "the bias 1/n and the variance σ²/n both go to zero as n grows",
  },
  {
    text: "the sample variance with divisor n instead of n − 1, as an estimator of σ²",
    unbiased: false,
    consistent: true,
    bias: "its expectation is σ²(n − 1)/n, a little below σ²",
    cons: "the factor (n − 1)/n goes to one and the variance to zero as n grows",
  },
  {
    text: "the largest observation, as an estimator of θ when the data are uniform on 0 to θ",
    unbiased: false,
    consistent: true,
    bias: "it can never exceed θ, and its expectation is θn/(n + 1)",
    cons: "with more draws the largest one creeps up to θ, and its spread shrinks to zero",
  },
  {
    text: "the sample mean, as an estimator of μ",
    unbiased: true,
    consistent: true,
    bias: "E[X̄] = μ for every n",
    cons: "its variance σ²/n goes to zero, so it concentrates around μ",
  },
  {
    text: "the sample mean plus 1, as an estimator of μ",
    unbiased: false,
    consistent: false,
    bias: "its expectation is μ + 1",
    cons: "it concentrates around μ + 1, not μ, however large n is",
  },
  {
    text: "the slope from regressing wages on schooling alone, as an estimator of schooling's effect, when ability raises wages and goes with schooling",
    unbiased: false,
    consistent: false,
    bias: "it is centered on the effect plus γδ, the omitted-variable bias",
    cons: "more data pin down the effect plus γδ ever more precisely, not the effect itself",
  },
];

const unbiasedConsistent = {
  id: "unbiased-consistent",
  contrast: "unbiased-consistent",
  generate(rng) {
    const r = bind(rng);
    const e = r.pick(ESTIMATORS);
    const correct = comboIndex(e.unbiased, e.consistent);
    const feedback = {};
    COMBOS.forEach((_, i) => {
      if (i === correct) return;
      const saysUnbiased = i < 2;
      const saysConsistent = i % 2 === 0;
      const parts = [];
      if (saysUnbiased !== e.unbiased)
        parts.push(
          `${e.unbiased ? "It is unbiased" : "It is biased"}: ${e.bias}.`,
        );
      if (saysConsistent !== e.consistent)
        parts.push(
          `${e.consistent ? "It is consistent" : "It is not consistent"}: ${e.cons}.`,
        );
      feedback[i] = parts.join(" ");
    });
    return {
      prompt: `Data are an independent sample X₁, …, Xₙ. Consider ${e.text}.\n\nWhich describes it?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(COMBOS, correct, rng, feedback), {
        correct: `Right: ${COMBOS[correct].toLowerCase()}.`,
      }),
      explanation: `Unbiasedness is about the center of the sampling distribution at a fixed n: ${e.bias}. Consistency is about where it ends up as n grows: ${e.cons}. Neither property implies the other.`,
    };
  },
};

const simulationTable = {
  id: "simulation-table",
  contrast: "unbiased-consistent",
  generate(rng) {
    const r = bind(rng);
    const kind = r.int(0, 3);
    const unbiased = kind < 2;
    const consistent = kind % 2 === 0;
    // Only the unbiased, inconsistent estimator keeps its spread; the biased,
    // inconsistent one concentrates, but on the wrong value.
    const shrinks = kind !== 1;
    const theta = r.pick([2, 5, 10, 20]);
    const sigma = round(theta * r.uniform(0.3, 0.6), 1);
    const ns = [10, 40, 160, 640];
    const reps = 2000;
    const bias0 = round(theta * r.uniform(0.08, 0.2), 2);
    const rows = ns.map((n) => {
      const sd = shrinks ? sigma / Math.sqrt(n) : sigma;
      const bias = unbiased ? 0 : consistent ? (bias0 * 10) / n : bias0;
      const noise = r.normalish(0, sd / Math.sqrt(reps));
      return [
        String(n),
        fixed(theta + bias + noise, 3),
        fixed(sd * r.uniform(0.97, 1.03), 3),
      ];
    });
    const correct = comboIndex(unbiased, consistent);
    const meanText = unbiased
      ? `the mean of the estimates sits at ${theta} at every n, within Monte Carlo error`
      : consistent
        ? `the mean of the estimates misses ${theta} by an amount that shrinks as n grows`
        : `the mean of the estimates misses ${theta} by about ${prose(bias0, 2)} at every n`;
    const spreadText = shrinks
      ? "the spread halves each time n is multiplied by four"
      : "the spread does not shrink as n grows";
    const consistencyText = {
      0: "Both the bias and the spread go to zero, so the estimates pile up on the true value.",
      1: "The spread does not shrink, so the estimates never pile up on the true value, however large n is.",
      2: "The bias shrinks toward zero and so does the spread, so the estimates pile up on the true value.",
      3: `The spread shrinks, but the mean stays about ${prose(bias0, 2)} away from ${theta}: the estimates pile up on the wrong value.`,
    }[kind];
    const feedback = {};
    COMBOS.forEach((_, i) => {
      if (i === correct) return;
      const parts = [];
      if (i < 2 !== unbiased)
        parts.push(`Look at the mean column: ${meanText}.`);
      if ((i % 2 === 0) !== consistent) parts.push(consistencyText);
      if (kind === 2 && i === 0)
        parts.push(
          "A shrinking bias makes an estimator consistent, not unbiased: at any fixed n it is still off.",
        );
      feedback[i] = parts.join(" ");
    });
    return {
      prompt: `An estimator of a parameter whose true value is ${theta} was simulated ${prose(reps, 0)} times at each sample size. The table gives the mean of the ${prose(reps, 0)} estimates and their standard deviation.\n\nWhat does the simulation suggest about the estimator?`,
      display: {
        kind: "table",
        columns: ["n", "Mean of estimates", "SD of estimates"],
        rows,
      },
      kind: "choice",
      ...choiceFields(shuffleChoices(COMBOS, correct, rng, feedback), {
        correct: `Right: ${COMBOS[correct].toLowerCase()}.`,
      }),
      explanation:
        `The mean column checks bias: ${meanText}. For consistency, read both columns together. ${consistencyText} ${kind === 3 ? "A shrinking spread alone is not consistency." : ""}`.trim(),
    };
  },
};

const mcSe = {
  id: "mc-se",
  contrast: "monte-carlo",
  generate(rng) {
    const r = bind(rng);
    const reps = r.pick([200, 500, 1000, 2000, 5000, 10000]);
    const hits = Math.round(reps * r.uniform(0.88, 0.97));
    const p = hits / reps;
    const answer = 100 * Math.sqrt((p * (1 - p)) / reps);
    const decimals = answer < 0.5 ? 3 : 2;
    return {
      prompt: `A simulation draws ${prose(reps, 0)} samples and builds a 95% confidence interval from each; ${prose(hits, 0)} of them cover the true value, a coverage of ${prose(100 * p, 2)}%.\n\nWhat is the Monte Carlo standard error of that coverage rate, in percentage points? Give ${decimals} decimals.`,
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: `Right: √(${prose(p, 4)} × ${prose(1 - p, 4)}/${prose(reps, 0)}) = ${prose(answer / 100, 5)}, or ${fixed(answer, decimals)} points.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: (100 * p * (1 - p)) / reps,
              message:
                "That is the variance of the coverage rate, times 100. The standard error is its square root.",
            },
            {
              value: (100 * Math.sqrt(p * (1 - p))) / reps,
              message: `That divides by the number of replications. A proportion's standard error divides by its square root: √(p(1 − p)/R).`,
            },
            {
              value: 100 * Math.sqrt(p * (1 - p)),
              message: `That is the standard deviation of a single interval's cover-or-miss outcome. The coverage rate averages ${prose(reps, 0)} of them, so divide by √${prose(reps, 0)}.`,
            },
          ],
          decimals,
        ),
        default:
          "Each replication either covers or misses, so the coverage rate is a proportion: its standard error is √(p(1 − p)/R).",
      },
      explanation: `Each replication is an independent cover-or-miss trial, so the simulated coverage is a sample proportion with standard error √(p(1 − p)/R) = ${fixed(answer, decimals)} points. Report it with the coverage: ${prose(100 * p, 2)}% ± ${prose(2 * answer, 2)} points spans what the true coverage could plausibly be.`,
    };
  },
};

const coverageVerdict = {
  id: "coverage-verdict",
  contrast: "monte-carlo",
  generate(rng) {
    const r = bind(rng);
    let reps;
    let hits;
    let z;
    // Keep away from the boundary, so the verdict is not a coin flip.
    do {
      reps = r.pick([200, 500, 1000, 2000, 5000]);
      hits = Math.round(
        reps * r.pick([0.9, 0.92, 0.93, 0.94, 0.945, 0.955, 0.96, 0.97]),
      );
      z = (hits / reps - 0.95) / Math.sqrt((0.95 * 0.05) / reps);
    } while (Math.abs(z) > 1.4 && Math.abs(z) < 2.6);
    const p = hits / reps;
    const se = Math.sqrt((0.95 * 0.05) / reps);
    const verdict = z <= -2.6 ? 0 : z >= 2.6 ? 2 : 1;
    const options = [
      "It under-covers: 95% is more than two Monte Carlo standard errors above the simulated rate",
      "Its coverage is consistent with 95%: the gap is within Monte Carlo error",
      "It over-covers: the simulated rate is more than two Monte Carlo standard errors above 95%",
      p < 0.95
        ? "It under-covers, because the simulated rate is below 95%"
        : "It over-covers, because the simulated rate is above 95%",
    ];
    const zText = prose(Math.abs(z), 1);
    const zUnits = `${zText} Monte Carlo standard error${zText === "1" ? "" : "s"}`;
    const gap = `The gap is ${prose(100 * Math.abs(p - 0.95), 2)} points, and the Monte Carlo standard error is ${prose(100 * se, 2)} points, so the gap is ${zUnits}`;
    const feedback = {};
    options.forEach((_, i) => {
      if (i === verdict) return;
      if (i === 3)
        feedback[i] =
          verdict === 1
            ? `${gap}: well within what ${prose(reps, 0)} replications produce by chance. A simulated rate always differs from the truth a little.`
            : `The conclusion is right, but not for that reason: any simulated rate differs from 95% a little. ${gap}, which chance alone rarely produces.`;
      else feedback[i] = `${gap}.`;
    });
    return {
      prompt: `${prose(hits, 0)} of ${prose(reps, 0)} simulated 95% confidence intervals cover the true value: ${prose(100 * p, 2)}%.\n\nWhat can you conclude about the interval's coverage?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, verdict, rng, feedback), {
        correct: `Right: the gap is ${zUnits}.`,
      }),
      explanation: `If the true coverage were 95%, the simulated rate would have standard error √(0.95 × 0.05/${prose(reps, 0)}) = ${prose(100 * se, 2)} points. The observed rate is ${zUnits} from 95%, so ${
        verdict === 1
          ? "the simulation cannot tell this interval from an exact one. More replications would sharpen the comparison."
          : `the interval ${verdict === 0 ? "covers less" : "covers more"} than it claims.`
      }`,
    };
  },
};

const deltaMethod = {
  id: "delta-method",
  contrast: "delta-method",
  generate(rng) {
    const r = bind(rng);
    const kind = r.pick(["log", "square", "inverse", "ratio", "ratio"]);
    const givenVariance = kind !== "ratio" && rng() < 0.4;
    if (kind === "ratio") {
      const a = round(r.uniform(0.8, 3), 3);
      const b = round(r.uniform(0.04, 0.15), 3);
      const sa = round(a * r.uniform(0.08, 0.2), 3);
      const sb = round(b * r.uniform(0.08, 0.2), 3);
      const corr = r.pick([-0.4, -0.2, 0.2, 0.4, 0.6]);
      const cov = round(corr * sa * sb, 5);
      const g = a / b;
      const variance =
        sa ** 2 / b ** 2 + (a ** 2 * sb ** 2) / b ** 4 - (2 * a * cov) / b ** 3;
      const answer = Math.sqrt(variance);
      const noCov = Math.sqrt(sa ** 2 / b ** 2 + (a ** 2 * sb ** 2) / b ** 4);
      const decimals = 2;
      return {
        prompt: `A choice model gives a coefficient of ${prose(a, 3)} on a quality score (standard error ${prose(sa, 3)}) and ${prose(b, 3)} on a price discount in dollars (standard error ${prose(sb, 3)}); their estimated covariance is ${cov < 0 ? "−" : ""}${prose(Math.abs(cov), 5)}. The willingness to pay for a point of quality is their ratio, ${prose(a, 3)}/${prose(b, 3)} = ${prose(g, 2)} dollars.\n\nWhat is its delta-method standard error? Give ${decimals} decimals.`,
        kind: "number",
        answer,
        decimals,
        feedback: {
          correct: `Right: √(${prose(sa, 3)}²/${prose(b, 3)}² + ${prose(a, 3)}² × ${prose(sb, 3)}²/${prose(b, 3)}⁴ − 2 × ${prose(a, 3)} × (${cov < 0 ? "−" : ""}${prose(Math.abs(cov), 5)})/${prose(b, 3)}³) = ${fixed(answer, decimals)}.`,
          mistakes: keepMistakes(
            answer,
            [
              {
                value: noCov,
                message: `That leaves out the covariance term. With a covariance of ${cov < 0 ? "−" : ""}${prose(Math.abs(cov), 5)}, the variance of the ratio ${cov < 0 ? "gains" : "loses"} 2 × (a/b³) × |Cov|.`,
              },
              {
                value: sa / sb,
                message:
                  "That is the ratio of the standard errors. The delta method linearizes a/b around the estimates: its gradient is (1/b, −a/b²).",
              },
              {
                value: variance,
                message:
                  "That is the variance of the ratio. The standard error is its square root.",
              },
              {
                value: sa / b,
                message:
                  "That allows only for the uncertainty in the numerator. The denominator is estimated too, and it matters most, because a small denominator amplifies its error.",
              },
            ],
            decimals,
          ),
          default:
            "With gradient (1/b, −a/b²), Var(a/b) ≈ Var(a)/b² + a²Var(b)/b⁴ − 2a·Cov(a, b)/b³.",
        },
        explanation: `The gradient of a/b is (1/b, −a/b²). Var(a/b) ≈ Var(a)/b² + a²Var(b)/b⁴ − 2a·Cov(a, b)/b³ = ${prose(variance, 3)}, so the standard error is ${fixed(answer, decimals)}. A ratio with a small, noisily estimated denominator has a wide and skewed sampling distribution, which the delta method's symmetric interval only approximates.`,
      };
    }
    const theta = round(r.uniform(1.5, 8), 2);
    const se = round(theta * r.uniform(0.04, 0.15), 3);
    const spec = {
      log: {
        g: `log θ̂ = ${prose(Math.log(theta), 4)}`,
        what: "the natural log of the estimate",
        deriv: 1 / theta,
        dText: `1/θ̂ = ${prose(1 / theta, 4)}`,
        slip: {
          value: Math.log(se),
          message:
            "That takes the log of the standard error. The delta method multiplies the standard error by the slope of the log at θ̂, 1/θ̂.",
        },
      },
      square: {
        g: `θ̂² = ${prose(theta ** 2, 3)}`,
        what: "the square of the estimate",
        deriv: 2 * theta,
        dText: `2θ̂ = ${prose(2 * theta, 2)}`,
        slip: {
          value: se ** 2,
          message:
            "That squares the standard error. The delta method multiplies the standard error by the slope of θ² at θ̂, which is 2θ̂.",
        },
      },
      inverse: {
        g: `1/θ̂ = ${prose(1 / theta, 4)}`,
        what: "the reciprocal of the estimate",
        deriv: 1 / theta ** 2,
        dText: `1/θ̂² = ${prose(1 / theta ** 2, 4)}`,
        slip: {
          value: 1 / se,
          message:
            "That inverts the standard error. The delta method multiplies the standard error by the size of the slope of 1/θ at θ̂, 1/θ̂².",
        },
      },
    }[kind];
    const answer = spec.deriv * se;
    const decimals = answer < 0.1 ? 4 : 3;
    const spread = givenVariance
      ? `variance ${prose(se ** 2, 6)}`
      : `standard error ${prose(se, 3)}`;
    const mistakes = [
      spec.slip,
      {
        value: se,
        message: `That is the standard error of θ̂ itself. A function of θ̂ stretches or shrinks it by the function's slope, here ${spec.dText}.`,
      },
      ...(givenVariance
        ? [
            {
              value: spec.deriv * se ** 2,
              message:
                "That multiplies the variance by the slope. Take the square root of the variance first, or multiply the variance by the squared slope and then take the root.",
            },
            {
              value: spec.deriv ** 2 * se ** 2,
              message:
                "That is the variance of the function. The standard error is its square root.",
            },
          ]
        : []),
    ];
    return {
      prompt: `An estimate is θ̂ = ${prose(theta, 2)}, with ${spread}. You report ${spec.what}, ${spec.g}.\n\nWhat is its delta-method standard error? Give ${decimals} decimals.`,
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: `Right: |g′(θ̂)| × SE = ${spec.dText} × ${prose(se, 3)} = ${fixed(answer, decimals)}.`,
        mistakes: keepMistakes(answer, mistakes, decimals),
        default: "SE(g(θ̂)) ≈ |g′(θ̂)| × SE(θ̂).",
      },
      explanation: `Near θ̂ the function is close to a straight line with slope g′(θ̂) = ${spec.dText}, so it scales the estimate's sampling spread by that slope: ${spec.dText.split(" = ")[1]} × ${prose(se, 3)} = ${fixed(answer, decimals)}. The approximation is good when the standard error is small relative to how fast the slope changes.`,
    };
  },
};

const cltStandardize = {
  id: "clt-standardize",
  contrast: "clt",
  generate(rng) {
    const r = bind(rng);
    if (rng() < 0.5) {
      const options = ["√n(X̄ − μ)/σ", "(X̄ − μ)/σ", "X̄", "n(X̄ − μ)/σ"];
      const feedback = {
        1: "Without the √n this shrinks to zero as n grows, because X̄ converges to μ. Its distribution collapses to a point rather than settling on a bell.",
        2: "X̄ itself converges to μ, so its distribution collapses to a single point; it has to be centered and scaled up to show a shape.",
        3: "Scaling by n instead of √n blows the spread up without limit: the variance of n(X̄ − μ)/σ is n.",
      };
      return {
        prompt:
          "X₁, …, Xₙ are independent draws from a skewed distribution with mean μ and finite standard deviation σ.\n\nWhich quantity has a distribution that approaches the standard normal as n grows?",
        kind: "choice",
        ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
          correct:
            "Right: centering at μ and scaling by √n/σ keeps the variance at one for every n.",
        }),
        explanation:
          "X̄ − μ has variance σ²/n, which goes to zero; multiplying by √n/σ holds the variance at one, and the central limit theorem says the shape then approaches the normal, whatever the skew of the draws. Consistency is the collapse of X̄ onto μ; the CLT is the shape of the fluctuation, at the √n scale.",
      };
    }
    const mu = r.pick([50, 100, 12, 30]);
    const sigma = round(mu * r.uniform(0.2, 0.5), 1);
    const n = r.pick([25, 36, 49, 64, 100, 144]);
    const xbar = round(
      mu + r.pick([1, -1]) * r.uniform(0.8, 2.6) * (sigma / Math.sqrt(n)),
      2,
    );
    const answer = (xbar - mu) / (sigma / Math.sqrt(n));
    const decimals = 2;
    return {
      prompt: `Draws come from a skewed distribution with mean ${mu} and standard deviation ${prose(sigma, 1)}. A sample of ${n} has mean ${prose(xbar, 2)}.\n\nWhat is the standardized sample mean, the value to compare with the standard normal? Give ${decimals} decimals.`,
      kind: "number",
      answer,
      decimals,
      feedback: {
        correct: `Right: (${prose(xbar, 2)} − ${mu})/(${prose(sigma, 1)}/√${n}) = ${fixed(answer, decimals)}.`,
        mistakes: keepMistakes(
          answer,
          [
            {
              value: (xbar - mu) / sigma,
              message: `That divides by σ, the spread of single draws. The mean of ${n} draws varies by σ/√${n}.`,
            },
            {
              value: (xbar - mu) / (sigma / n),
              message: `That divides by σ/n. The standard deviation of the mean is σ/√n.`,
            },
            {
              value: (xbar - mu) / (sigma ** 2 / n),
              message:
                "That divides by the variance of the mean, σ²/n. Standardize with its square root, σ/√n.",
            },
          ],
          decimals,
        ),
        default: "Subtract μ and divide by σ/√n.",
      },
      explanation: `The sample mean has standard deviation σ/√n = ${prose(sigma, 1)}/${Math.sqrt(n)} = ${prose(sigma / Math.sqrt(n), 3)}, so it sits ${fixed(answer, decimals)} of those from μ. The CLT is what licenses reading that number on the standard normal scale even though the draws are skewed.`,
    };
  },
};

const likelihoodRatio = {
  id: "likelihood-ratio",
  contrast: "likelihood-ratio",
  generate(rng) {
    const r = bind(rng);
    const kR = r.int(2, 5);
    const q = r.int(1, 4);
    const kU = kR + q;
    const llR = -round(r.uniform(400, 1800), 2);
    const crit = jStat.chisquare.inv(0.95, q);
    const lr =
      rng() < 0.5 ? r.uniform(0.2, 0.75) * crit : r.uniform(1.4, 4) * crit;
    const llU = round(llR + lr / 2, 2);
    const stat = 2 * (llU - llR);
    const reject = stat > crit;
    if (rng() < 0.5) {
      const decimals = 2;
      return {
        prompt: `A logit model of loan default with ${kR} parameters has log likelihood ${signed(llR, 2)}. Adding ${q} more regressors, ${kU} parameters in all, raises it to ${signed(llU, 2)}.\n\nWhat is the likelihood-ratio statistic for the ${q} added coefficients? Give ${decimals} decimals.`,
        kind: "number",
        answer: stat,
        decimals,
        feedback: {
          correct: `Right: 2 × (${signed(llU, 2)} − (${signed(llR, 2)})) = ${fixed(stat, decimals)}, on ${q} degree${q === 1 ? "" : "s"} of freedom.`,
          mistakes: keepMistakes(
            stat,
            [
              {
                value: llU - llR,
                message:
                  "That is the gain in log likelihood. The statistic doubles it: LR = 2(ℓ_U − ℓ_R).",
              },
              {
                value: -stat,
                message:
                  "That subtracts the wrong way. The unrestricted model's log likelihood is the higher one, so LR = 2(ℓ_U − ℓ_R) is positive.",
              },
              {
                value: 2 * (llU + llR),
                message:
                  "That adds the log likelihoods. The statistic is twice their difference.",
              },
              {
                value: llU / llR,
                message:
                  "That is a ratio of log likelihoods. The likelihood ratio is a ratio of likelihoods, which on the log scale is a difference: LR = 2(ℓ_U − ℓ_R).",
              },
            ],
            decimals,
          ),
          default: "LR = 2(ℓ_unrestricted − ℓ_restricted).",
        },
        explanation: `The statistic is twice the gain in log likelihood from relaxing the restrictions, ${fixed(stat, decimals)}. Under the null that the ${q} added coefficients are zero it is approximately χ² with ${q} degree${q === 1 ? "" : "s"} of freedom, one per restriction, whose 5% critical value is ${prose(crit, 2)}.`,
      };
    }
    const wrongDf = q === 1 ? kU : q + 1;
    const critWrong = jStat.chisquare.inv(0.95, wrongDf);
    const s = (x) => fixed(x, 2);
    const options = [
      `LR = ${s(stat)} on ${q} degree${q === 1 ? "" : "s"} of freedom; ${reject ? "above" : "below"} the 5% critical value ${s(crit)}, so ${reject ? "reject" : "do not reject"} the restrictions`,
      `LR = ${s(stat)} on ${q} degree${q === 1 ? "" : "s"} of freedom; ${reject ? "below" : "above"} the 5% critical value ${s(crit)}, so ${reject ? "do not reject" : "reject"} the restrictions`,
      `LR = ${s(stat / 2)} on ${q} degree${q === 1 ? "" : "s"} of freedom; compare it with ${s(crit)}`,
      `LR = ${s(stat)} on ${wrongDf} degrees of freedom; compare it with ${s(critWrong)}`,
    ];
    const feedback = {
      1: `${s(stat)} is ${reject ? "above" : "below"} ${s(crit)}, so the restrictions are ${reject ? "rejected" : "not rejected"} at 5%.`,
      2: `That halves the statistic. LR is twice the gain in log likelihood, 2 × ${s(llU - llR)} = ${s(stat)}.`,
      3: `The degrees of freedom are the number of restrictions, ${kU} − ${kR} = ${q}, not ${q === 1 ? "the unrestricted model's parameter count" : "one more than that"}.`,
    };
    return {
      prompt: `A logit model of loan default with ${kR} parameters has log likelihood ${signed(llR, 2)}. Adding ${q} more regressors, ${kU} parameters in all, raises it to ${signed(llU, 2)}.\n\nWhich is the correct likelihood-ratio test of the ${q} added coefficients at 5%?`,
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
        correct: `Right: 2 × ${s(llU - llR)} = ${s(stat)} on ${q} degree${q === 1 ? "" : "s"} of freedom.`,
      }),
      explanation: `LR = 2(ℓ_U − ℓ_R) = ${s(stat)}, and its null distribution is approximately χ² with as many degrees of freedom as restrictions, ${q}. The 5% critical value is ${s(crit)}, so the ${q} coefficients are ${reject ? "jointly significant" : "not jointly significant"}.`,
    };
  },
};

const FAILS = [
  {
    text: "The sample maximum of 200 draws, as an estimate of the upper end θ of a uniform distribution on 0 to θ",
    why: "a bootstrap sample contains the original maximum about 63% of the time, so the bootstrap distribution has a lump at one value, while the true sampling distribution of the maximum is continuous; the statistic depends on the edge of the support, which resampling cannot reach past",
  },
  {
    text: "The mean of 500 draws from a distribution so heavy-tailed that its variance is infinite",
    why: "with infinite variance the sample mean does not have a normal limit at the √n rate, and the bootstrap distribution does not settle on the true sampling distribution",
  },
  {
    text: "A variance component estimated at its boundary of zero in a random-effects model",
    why: "when the true value sits on the edge of the parameter space, the estimator piles up at the boundary and the bootstrap misses that shape",
  },
  {
    text: "The mean of 300 monthly returns that are strongly autocorrelated, resampling single months independently",
    why: "drawing months one at a time destroys the correlation between neighbors, so the bootstrap understates the variance of the mean; a block bootstrap is needed",
  },
];

const WORKS = [
  {
    text: "The mean of 500 independent incomes, which are skewed but have finite variance",
    why: "a smooth statistic of independent draws with finite variance is exactly the case the bootstrap handles",
  },
  {
    text: "A regression slope from 1,000 independently sampled households, resampling households",
    why: "households are the independent units, and resampling them keeps each household's x and y together, which also allows for heteroskedasticity",
  },
  {
    text: "The ratio of two sample means from 400 independent units, with a denominator far from zero",
    why: "a smooth function of means, with its denominator away from zero, is a case where the bootstrap is consistent",
  },
  {
    text: "The correlation between two variables in 300 independent pairs, with finite fourth moments",
    why: "the correlation is a smooth function of sample moments, and the finite fourth moments keep its sampling distribution well behaved",
  },
];

const bootstrapValidity = {
  id: "bootstrap-validity",
  contrast: "bootstrap",
  generate(rng) {
    const r = bind(rng);
    const fail = r.pick(FAILS);
    const works = r.shuffle(WORKS).slice(0, 3);
    const options = [
      fail.text,
      ...works.map((w) => ({
        text: w.text,
        feedback: `The bootstrap works here: ${w.why}.`,
      })),
    ];
    return {
      prompt:
        "In which case does the ordinary bootstrap, which resamples observations independently with replacement, fail to approximate the sampling distribution?",
      kind: "choice",
      ...choiceFields(shuffleChoices(options, 0, rng), {
        correct: `Right: ${fail.why}.`,
      }),
      explanation: `The ordinary bootstrap works for smooth statistics of independent draws with enough moments. It fails here because ${fail.why}. Edges of the support, boundaries, infinite variance and dependence are the standard exceptions.`,
    };
  },
};

export default {
  id: "theory",
  title: "Theory by simulation",
  stage: 7,
  level: "Advanced",
  summary:
    "Tell unbiased from consistent, read both from a simulation, put a Monte Carlo error on a simulated coverage rate, apply the delta method, standardize for the central limit theorem, compute a likelihood-ratio test, and say when the bootstrap fails.",
  skills: [
    "unbiasedness and consistency",
    "Monte Carlo error",
    "delta method",
    "central limit theorem",
    "likelihood-ratio test",
    "bootstrap",
  ],
  items: [
    unbiasedConsistent,
    simulationTable,
    mcSe,
    coverageVerdict,
    deltaMethod,
    cltStandardize,
    likelihoodRatio,
    bootstrapValidity,
  ],
};
