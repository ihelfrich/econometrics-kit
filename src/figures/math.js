// The arithmetic behind the figures, kept apart from the drawing so tests can
// check it against values worked by hand. Every random draw comes from the
// Kit's one seeded generator.
import jstat from "jstat";
import { seededRandom } from "../labs/regression-model.js";

const { jStat } = jstat;

export { seededRandom };

/** A standard normal stream from a seeded uniform stream (Box–Muller). */
export function normalStream(random) {
  let spare = null;
  return () => {
    if (spare !== null) {
      const value = spare;
      spare = null;
      return value;
    }
    const radius = Math.sqrt(-2 * Math.log(1 - random()));
    const angle = 2 * Math.PI * random();
    spare = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  };
}

export function mean(values) {
  let total = 0;
  for (const value of values) total += value;
  return total / values.length;
}

/** Sample standard deviation, with n − 1 in the denominator. */
export function sampleSD(values) {
  const centre = mean(values);
  let total = 0;
  for (const value of values) total += (value - centre) ** 2;
  return Math.sqrt(total / (values.length - 1));
}

/** Population standard deviation, with n in the denominator. */
export function populationSD(values) {
  const centre = mean(values);
  let total = 0;
  for (const value of values) total += (value - centre) ** 2;
  return Math.sqrt(total / values.length);
}

/**
 * Least squares of y on a constant and x. Returns the coefficients, fitted
 * values, residuals, the residual variance s² = SSR / (n − 2) and the
 * conventional standard error of the slope.
 */
export function olsFit(xs, ys) {
  const n = xs.length;
  if (n !== ys.length) throw new Error("x and y must have the same length.");
  if (n < 3) throw new Error("A line needs at least three points.");
  const xBar = mean(xs);
  const yBar = mean(ys);
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (xs[i] - xBar) ** 2;
    sxy += (xs[i] - xBar) * (ys[i] - yBar);
  }
  if (sxx === 0) throw new Error("x does not vary, so the slope is undefined.");
  const slope = sxy / sxx;
  const intercept = yBar - slope * xBar;
  const fitted = xs.map((x) => intercept + slope * x);
  const residuals = ys.map((y, i) => y - fitted[i]);
  let ssr = 0;
  for (const e of residuals) ssr += e * e;
  const s2 = ssr / (n - 2);
  return {
    n,
    intercept,
    slope,
    xBar,
    yBar,
    sxx,
    fitted,
    residuals,
    s2,
    slopeSE: Math.sqrt(s2 / sxx),
  };
}

/** Diagonal of the hat matrix for a regression on a constant and x. */
export function leverage(xs) {
  const n = xs.length;
  const xBar = mean(xs);
  let sxx = 0;
  for (const x of xs) sxx += (x - xBar) ** 2;
  return xs.map((x) => 1 / n + (x - xBar) ** 2 / sxx);
}

/**
 * Cook's distance for each point of a simple regression (p = 2 parameters):
 * D_i = e_i² / (p s²) · h_ii / (1 − h_ii)².
 */
export function cooksDistance(xs, ys) {
  const fit = olsFit(xs, ys);
  const h = leverage(xs);
  return fit.residuals.map(
    (e, i) => ((e * e) / (2 * fit.s2)) * (h[i] / (1 - h[i]) ** 2),
  );
}

/** The fit with point i left out. */
export function fitWithout(xs, ys, i) {
  return olsFit(
    xs.filter((_, j) => j !== i),
    ys.filter((_, j) => j !== i),
  );
}

/**
 * How much the slope moves when point i's y moves by dy, with nothing
 * refitted by hand: dy · (x_i − x̄) / Sxx.
 */
export function slopeShift(xs, i, dy) {
  const xBar = mean(xs);
  let sxx = 0;
  for (const x of xs) sxx += (x - xBar) ** 2;
  return (dy * (xs[i] - xBar)) / sxx;
}

/**
 * The scatter for the leverage figure: n points on 0–10 with one point
 * further out, y = 2 + 0.5x + N(0, 1). Coordinates are rounded to one
 * decimal so the figure, the keyboard steps and the prose agree.
 */
export function leveragePoints(seed, n = 20) {
  const random = seededRandom(seed);
  const normal = normalStream(random);
  const round = (v) => Math.round(v * 10) / 10;
  const points = [];
  for (let i = 0; i < n - 1; i++) {
    const x = round(0.5 + 8.5 * ((i + random()) / (n - 1)));
    points.push({ x, y: round(2 + 0.5 * x + normal()) });
  }
  const far = round(13 + random());
  points.push({ x: far, y: round(2 + 0.5 * far + normal()) });
  return points;
}

/**
 * The population for the sampling figure: a fixed, right-skewed set of
 * weekly hours of paid work (N values), the same for every seed of the
 * sample stream so the data's spread never changes.
 */
export function hoursPopulation(size = 2000, seed = 1901) {
  const random = seededRandom(seed);
  const normal = normalStream(random);
  const values = [];
  while (values.length < size) {
    // Nobody in the population works more than 80 hours; redraw instead.
    const hours = Math.exp(3.3 + 0.45 * normal());
    if (hours <= 80) values.push(Math.round(hours * 10) / 10);
  }
  return values;
}

/** One sample of size n, drawn with replacement, and its mean. */
export function sampleMean(population, n, random) {
  let total = 0;
  for (let i = 0; i < n; i++)
    total += population[Math.floor(random() * population.length)];
  return total / n;
}

/** One sample of size n, drawn with replacement, as an array. */
export function drawSample(population, n, random) {
  return Array.from(
    { length: n },
    () => population[Math.floor(random() * population.length)],
  );
}

/** reps sample means of size n from a seeded stream. */
export function sampleMeans(population, n, reps, seed) {
  const random = seededRandom(seed);
  return Array.from({ length: reps }, () => sampleMean(population, n, random));
}

/**
 * A running mean and its Monte Carlo standard error, updated one value at a
 * time (Welford), so a long simulation can report as it goes.
 */
export function runningMoments() {
  let count = 0;
  let centre = 0;
  let m2 = 0;
  return {
    add(value) {
      count += 1;
      const delta = value - centre;
      centre += delta / count;
      m2 += delta * (value - centre);
    },
    get count() {
      return count;
    },
    get mean() {
      return count ? centre : NaN;
    },
    get sd() {
      return count > 1 ? Math.sqrt(m2 / (count - 1)) : NaN;
    },
    /** Monte Carlo standard error of the running mean. */
    get se() {
      return count > 1 ? Math.sqrt(m2 / (count - 1) / count) : NaN;
    },
    /** Approximate Monte Carlo standard error of the running SD. */
    get sdSE() {
      return count > 1
        ? Math.sqrt(m2 / (count - 1)) / Math.sqrt(2 * (count - 1))
        : NaN;
    },
  };
}

/** Bin values into equal-width bins on [lo, hi); values outside are clamped. */
export function histogram(values, lo, hi, bins) {
  const counts = new Array(bins).fill(0);
  const width = (hi - lo) / bins;
  for (const value of values) {
    const k = Math.min(bins - 1, Math.max(0, Math.floor((value - lo) / width)));
    counts[k] += 1;
  }
  return { counts, width, lo, hi };
}

// ------------------------------------------------- t and normal distributions

/**
 * The two-sided critical value for a confidence level (0.95 for 95 percent):
 * the (1 + level)/2 quantile of t with df degrees of freedom, or of the
 * standard normal when df is Infinity.
 */
export function criticalValue(level, df = Infinity) {
  const p = (1 + level) / 2;
  return Number.isFinite(df)
    ? jStat.studentt.inv(p, df)
    : jStat.normal.inv(p, 0, 1);
}

/** Two-sided p-value of a t statistic (standard normal when df is Infinity). */
export function twoSidedP(t, df = Infinity) {
  const tail = Number.isFinite(df)
    ? 1 - jStat.studentt.cdf(Math.abs(t), df)
    : 1 - jStat.normal.cdf(Math.abs(t), 0, 1);
  return Math.max(0, 2 * tail);
}

/** Density of t with df degrees of freedom (standard normal when Infinity). */
export function tDensity(t, df = Infinity) {
  return Number.isFinite(df)
    ? jStat.studentt.pdf(t, df)
    : jStat.normal.pdf(t, 0, 1);
}

// ------------------------------------------- regression on two regressors

/** Residuals of values after least squares on a constant and on. */
export function residualize(values, on) {
  return olsFit(on, values).residuals;
}

/**
 * Least squares of y on a constant, x and z, solved from the centred normal
 * equations (not by partialling out, so it can check Frisch–Waugh–Lovell).
 * Returns { intercept, bx, bz }.
 */
export function olsTwo(xs, zs, ys) {
  const n = xs.length;
  if (n !== zs.length || n !== ys.length)
    throw new Error("x, z and y must have the same length.");
  const xBar = mean(xs);
  const zBar = mean(zs);
  const yBar = mean(ys);
  let sxx = 0;
  let szz = 0;
  let sxz = 0;
  let sxy = 0;
  let szy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - xBar;
    const dz = zs[i] - zBar;
    const dy = ys[i] - yBar;
    sxx += dx * dx;
    szz += dz * dz;
    sxz += dx * dz;
    sxy += dx * dy;
    szy += dz * dy;
  }
  const det = sxx * szz - sxz * sxz;
  if (!(Math.abs(det) > 1e-12 * sxx * szz))
    throw new Error(
      "x and z move together exactly, so neither slope is defined.",
    );
  const bx = (sxy * szz - szy * sxz) / det;
  const bz = (szy * sxx - sxy * sxz) / det;
  return { intercept: yBar - bx * xBar - bz * zBar, bx, bz };
}

/** Sample correlation of two lists. */
export function correlation(a, b) {
  const aBar = mean(a);
  const bBar = mean(b);
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < a.length; i++) {
    sab += (a[i] - aBar) * (b[i] - bBar);
    saa += (a[i] - aBar) ** 2;
    sbb += (b[i] - bBar) ** 2;
  }
  return sab / Math.sqrt(saa * sbb);
}
