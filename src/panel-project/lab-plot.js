// The project comparison uses each stored fit's own covariance and reference
// distribution. Positions are display coordinates, never new estimates.
const DESIGNS = [
  ["baseline", "Pooled"],
  ["firm_fe", "Firm effects"],
  ["all_fees", "Poisson"],
  ["date_screen", "Year-end screen"],
  ["uncapped", "Uncapped"],
];

const finite = (n) => typeof n === "number" && Number.isFinite(n);
const percent = (value, min, max) =>
  Math.max(0, Math.min(100, (100 * (value - min)) / (max - min)));

function groupOf(model) {
  if (
    model.outcome === "lnnas" &&
    ["regress", "areg", "xtreg"].includes(model.estimator) &&
    model.coefficientScale === "outcome units"
  )
    return "logFee";
  if (
    ["nas", "nas_m"].includes(model.outcome) &&
    model.estimator === "poisson" &&
    model.coefficientScale === "log mean"
  )
    return "poisson";
  return null;
}

/**
 * A two-scale chart from saved fit-time results. A wrong estimator, omitted
 * term, or unavailable interval never receives a guessed point or bar.
 */
export function projectComparisonPlot(audit, includedNames) {
  const included = new Set(includedNames);
  const models = new Map(
    (audit?.models ?? []).map((model) => [model.name, model]),
  );
  const groups = [
    {
      id: "logFee",
      title: "Log fee among positive-fee firm-years",
      axis: "Chair coefficient in log-fee units",
      items: [],
    },
    {
      id: "poisson",
      title: "Fee including zeros · Poisson",
      axis: "Chair coefficient on the log-mean scale",
      items: [],
    },
  ];
  const unavailable = [];
  for (const [name, label] of DESIGNS) {
    if (!included.has(name)) continue;
    const model = models.get(name),
      group = model && groupOf(model);
    if (!group) {
      unavailable.push({
        name,
        label,
        reason: "Outcome or estimator differs from this comparison",
      });
      continue;
    }
    const coefficient = model.coefficients?.find(
      (entry) =>
        entry.term === "dual_proxy" ||
        entry.term === `${model.outcome}:dual_proxy`,
    );
    if (
      coefficient?.status !== "estimated" ||
      !finite(coefficient.estimate) ||
      !finite(coefficient.interval?.lower) ||
      !finite(coefficient.interval?.upper) ||
      coefficient.interval.lower > coefficient.estimate ||
      coefficient.estimate > coefficient.interval.upper ||
      !model.reference
    ) {
      unavailable.push({
        name,
        label,
        reason: "Chair estimate or 95% interval unavailable",
      });
      continue;
    }
    groups
      .find((entry) => entry.id === group)
      .items.push({
        name,
        label,
        estimate: coefficient.estimate,
        lower: coefficient.interval.lower,
        upper: coefficient.interval.upper,
        reference: model.reference,
      });
  }
  for (const group of groups) {
    if (!group.items.length) continue;
    const rawMin = Math.min(0, ...group.items.map((item) => item.lower));
    const rawMax = Math.max(0, ...group.items.map((item) => item.upper));
    const span = rawMax - rawMin;
    const padding = span > 0 ? span * 0.08 : 0.001;
    group.min = rawMin - padding;
    group.max = rawMax + padding;
    if (!finite(group.min) || !finite(group.max) || group.max <= group.min) {
      unavailable.push(
        ...group.items.map(({ name, label }) => ({
          name,
          label,
          reason: "Interval range too large to draw",
        })),
      );
      group.items = [];
      continue;
    }
    group.zero = percent(0, group.min, group.max);
    for (const item of group.items) {
      item.left = percent(item.lower, group.min, group.max);
      item.right = percent(item.upper, group.min, group.max);
      item.point = percent(item.estimate, group.min, group.max);
    }
  }
  return { groups: groups.filter((group) => group.items.length), unavailable };
}
