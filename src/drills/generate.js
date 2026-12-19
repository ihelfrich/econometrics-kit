// Helpers for writing drill generators. A generator receives `rng`, a
// function returning uniforms in [0, 1), and builds one item from it. Every
// helper that draws takes the generator first, so an item depends on nothing
// but its seed; bind(rng) returns the same helpers with the generator filled
// in, for generators that draw a lot.
import jstat from "jstat";
const { jStat } = jstat;

/** One element of a list, uniformly. */
export const pick = (rng, list) => list[Math.floor(rng() * list.length)];

/** An integer from lo to hi, both included. */
export const int = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

/** A uniform number between lo and hi. */
export const uniform = (rng, lo, hi) => lo + (hi - lo) * rng();

/** A draw that is roughly normal (Box-Muller), with the mean and SD given. */
export function normalish(rng, mean = 0, sd = 1) {
  const u = 1 - rng();
  return (
    mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng())
  );
}

/** A copy of a list in random order. */
export function shuffle(rng, list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** The helpers above with the generator filled in. */
export const bind = (rng) => ({
  pick: (list) => pick(rng, list),
  int: (lo, hi) => int(rng, lo, hi),
  uniform: (lo, hi) => uniform(rng, lo, hi),
  normalish: (mean, sd) => normalish(rng, mean, sd),
  shuffle: (list) => shuffle(rng, list),
});

/** x rounded to d decimals, without the binary drift of x * 10^d. */
export function round(x, d = 0) {
  if (!Number.isFinite(x)) return x;
  // Shift by editing the exponent, so 1.005 rounds to 1.01 as written.
  const shift = (value, by) => {
    const [mantissa, exponent = "0"] = String(value).split("e");
    return Number(`${mantissa}e${Number(exponent) + by}`);
  };
  return Math.sign(x) * shift(Math.round(shift(Math.abs(x), d)), -d);
}

/** x as text with d decimals, never "-0.00". */
export function fixed(x, d = 2) {
  const text = round(x, d).toFixed(d);
  return /^-0\.?0*$/.test(text) ? text.slice(1) : text;
}

/** A number in prose: d decimals, trailing zeros dropped, thousands separated. */
export function prose(x, d = 2) {
  const [whole, part] = fixed(x, d).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const trimmed = (part ?? "").replace(/0+$/, "");
  return trimmed ? `${grouped}.${trimmed}` : grouped;
}

/**
 * A number the way Stata's %9.0g prints it in output tables: up to seven
 * significant digits, no leading zero before the point, at most `width`
 * characters.
 */
export function softwareNumber(x, width = 9) {
  if (x === 0) return "0";
  if (!Number.isFinite(x)) return ".";
  for (let digits = 7; digits >= 1; digits -= 1) {
    const magnitude = Math.floor(Math.log10(Math.abs(x)));
    const decimals = Math.max(0, digits - 1 - magnitude);
    let text = round(x, decimals).toFixed(decimals);
    if (text.includes(".")) text = text.replace(/0+$/, "").replace(/\.$/, "");
    text = text.replace(/^(-?)0\./, "$1.");
    if (text.length <= width) return text;
  }
  return x.toExponential(2);
}

const pad = (text, width) => String(text).padStart(width);
const name12 = (name) =>
  name.length > 12 ? `${name.slice(0, 11)}~` : name.padStart(12);

/** Two-sided p-value and critical value of a t (df finite) or normal reference. */
function reference(df) {
  return df === Infinity
    ? {
        p: (t) => 2 * (1 - jStat.normal.cdf(Math.abs(t), 0, 1)),
        q: (level) => jStat.normal.inv(1 - (1 - level / 100) / 2, 0, 1),
      }
    : {
        p: (t) => 2 * (1 - jStat.studentt.cdf(Math.abs(t), df)),
        q: (level) => jStat.studentt.inv(1 - (1 - level / 100) / 2, df),
      };
}

/**
 * The text of a Stata-style `regress` (or `logit`) table, built from the
 * coefficients and standard errors given, with t (or z), p and the interval
 * computed from them so that every column agrees with every other.
 *
 * {
 *   depvar, coefficients: [{ name, b, se }] (put _cons last),
 *   n, r2, rmse (regress), robust (regress: header without the ANOVA table),
 *   model: "regress" | "logit", ll and pseudoR2 (logit), level (default 95)
 * }
 *
 * Returns { text, rows }, where each row holds the numbers as computed
 * ({ name, b, se, t, p, lo, hi }), so an item can ask about any cell.
 */
export function fakeRegressOutput({
  depvar,
  coefficients,
  n,
  r2 = 0,
  rmse = 1,
  robust = false,
  model = "regress",
  ll = -100,
  pseudoR2 = 0.05,
  level = 95,
}) {
  const k = coefficients.filter((c) => c.name !== "_cons").length;
  const logit = model === "logit";
  const dfr = logit ? Infinity : n - k - 1;
  const ref = reference(dfr);
  const critical = ref.q(level);
  const rows = coefficients.map(({ name, b, se }) => {
    const t = b / se;
    return {
      name,
      b,
      se,
      t,
      p: ref.p(t),
      lo: b - critical * se,
      hi: b + critical * se,
    };
  });
  const line = "-".repeat(78);
  const header = [];
  if (logit) {
    const ll0 = ll / (1 - pseudoR2);
    const chi2 = 2 * (ll - ll0);
    const p = 1 - jStat.chisquare.cdf(chi2, k);
    header.push(
      `Logistic regression${" ".repeat(37)}Number of obs = ${pad(n, 6)}`,
      `${" ".repeat(56)}${`LR chi2(${k})`.padEnd(13)} = ${pad(fixed(chi2, 2), 6)}`,
      `${" ".repeat(56)}Prob > chi2   = ${pad(fixed(p, 4), 6)}`,
      `${`Log likelihood = ${fixed(ll, 3)}`.padEnd(56)}Pseudo R2     = ${pad(fixed(pseudoR2, 4), 6)}`,
      "",
    );
  } else if (robust) {
    const F =
      rows.filter((r) => r.name !== "_cons").reduce((s, r) => s + r.t ** 2, 0) /
      k;
    const p = 1 - jStat.centralF.cdf(F, k, dfr);
    const right = (label, value) =>
      `${" ".repeat(48)}${label.padEnd(17)} = ${pad(value, 10)}`;
    header.push(
      `${"Linear regression".padEnd(48)}${"Number of obs".padEnd(17)} = ${pad(n, 10)}`,
      right(`F(${k}, ${dfr})`, fixed(F, 2)),
      right("Prob > F", fixed(p, 4)),
      right("R-squared", fixed(r2, 4)),
      right("Root MSE", softwareNumber(rmse, 6)),
      "",
    );
  } else {
    const rss = rmse ** 2 * dfr;
    const tss = rss / (1 - r2);
    const mss = tss - rss;
    const F = mss / k / (rss / dfr);
    const p = 1 - jStat.centralF.cdf(F, k, dfr);
    const adj = 1 - (1 - r2) * ((n - 1) / dfr);
    const ss = (label, s, df) =>
      `${label.padStart(12)} | ${pad(softwareNumber(s, 10), 11)} ${pad(df, 9)} ${pad(softwareNumber(s / df, 10), 11)}`;
    const stat = (label, value) => `   ${label.padEnd(15)} = ${pad(value, 9)}`;
    header.push(
      `      Source |       SS           df       MS   ${stat("Number of obs", n)}`,
      `-------------+----------------------------------${stat(`F(${k}, ${dfr})`, fixed(F, 2))}`,
      `${ss("Model", mss, k)}${stat("Prob > F", fixed(p, 4))}`,
      `${ss("Residual", rss, dfr)}${stat("R-squared", fixed(r2, 4))}`,
      `-------------+----------------------------------${stat("Adj R-squared", fixed(adj, 4))}`,
      `${ss("Total", tss, n - 1)}${stat("Root MSE", softwareNumber(rmse, 6))}`,
      "",
    );
  }
  const statName = logit ? "z" : "t";
  const seLabel = robust && !logit ? "Robust" : "";
  const body = [
    line,
    ...(seLabel ? [`${" ".repeat(13)}|${" ".repeat(14)}${seLabel}`] : []),
    `${name12(depvar)} | Coefficient  Std. err.      ${statName}    P>|${statName}|     [${level}% conf. interval]`,
    "-------------+----------------------------------------------------------------",
    ...rows.map(
      (r) =>
        `${name12(r.name)} | ${pad(softwareNumber(r.b), 10)} ${pad(softwareNumber(r.se), 10)} ${pad(fixed(r.t, 2), 8)} ${pad(fixed(r.p, 3), 7)} ${pad(softwareNumber(r.lo), 12)} ${pad(softwareNumber(r.hi), 11)}`,
    ),
    line,
  ];
  return { text: [...header, ...body].join("\n"), rows };
}

/** The text of a Stata-style `summarize` table for one or more variables. */
export function fakeSummarizeOutput(variables) {
  return [
    "    Variable |        Obs        Mean    Std. dev.       Min        Max",
    "-------------+---------------------------------------------------------",
    ...variables.map(
      ({ name, n, mean, sd, min, max }) =>
        `${name12(name)} | ${pad(n, 10)} ${pad(softwareNumber(mean), 11)} ${pad(softwareNumber(sd), 11)} ${pad(softwareNumber(min), 10)} ${pad(softwareNumber(max), 10)}`,
    ),
  ].join("\n");
}

/**
 * Put choices in random order. `options` holds strings or { text, feedback }
 * objects; `feedback`, when given, maps original indices to messages. Returns
 * the choices as strings, the new index of the correct one, and the feedback
 * keyed by new indices (the correct choice carries none).
 */
export function shuffleChoices(options, correctIndex, rng, feedback = {}) {
  const order = shuffle(
    rng,
    options.map((_, i) => i),
  );
  const choices = [];
  const messages = {};
  let correct = -1;
  order.forEach((from, to) => {
    const option = options[from];
    choices.push(typeof option === "string" ? option : option.text);
    if (from === correctIndex) correct = to;
    else {
      const message =
        (typeof option === "object" && option.feedback) || feedback[from];
      if (message) messages[to] = message;
    }
  });
  return { choices, correct, feedback: messages };
}

/**
 * The choice fields of an item from shuffleChoices' result: choices, correct
 * and feedback, with the messages for a right answer and for any wrong
 * choice that has no message of its own.
 */
export function choiceFields(
  { choices, correct, feedback },
  { correct: right = "Right.", default: otherwise } = {},
) {
  return {
    choices,
    correct,
    feedback: {
      correct: right,
      choices: feedback,
      default: otherwise ?? "Not this one. The explanation below says why.",
    },
  };
}

/**
 * Choices for a numeric question: the right value and distractors, each
 * formatted with `format`, with any distractor that would print the same as
 * the answer or as an earlier distractor left out, then shuffled.
 * distractors: [{ value, feedback }].
 */
export function numericChoices(rng, answer, distractors, format) {
  const seen = new Set([format(answer)]);
  const options = [{ text: format(answer) }];
  for (const d of distractors) {
    const text = format(d.value);
    if (!Number.isFinite(d.value) || seen.has(text)) continue;
    seen.add(text);
    options.push({ text, feedback: d.feedback });
  }
  return shuffleChoices(options, 0, rng);
}

/**
 * The listed mistakes worth keeping for a number item: finite, and at least
 * one unit of the last decimal (or twice the tolerance, when an item sets a
 * wider one) away from the answer and from every mistake kept before them, so a rounded answer can never be read as a mistake, nor
 * one mistake as another.
 */
export function keepMistakes(answer, mistakes, decimals, tolerance = 0) {
  const gap = Math.max(10 ** -decimals, 2 * tolerance);
  const kept = [];
  for (const m of mistakes) {
    if (!Number.isFinite(m.value)) continue;
    if (Math.abs(m.value - answer) <= gap * 1.0001) continue;
    if (kept.some((k) => Math.abs(k.value - m.value) <= gap * 1.0001)) continue;
    kept.push(m);
  }
  return kept;
}

/** The two-sided critical value of t with df degrees of freedom. */
export const tCritical = (df, level = 95) =>
  jStat.studentt.inv(1 - (1 - level / 100) / 2, df);

/** The two-sided critical value of the standard normal. */
export const zCritical = (level = 95) =>
  jStat.normal.inv(1 - (1 - level / 100) / 2, 0, 1);
