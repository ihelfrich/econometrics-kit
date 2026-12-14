import { sampleStageSteps } from "./console-model-audit.js";
import { KINDS, linesOf, stepOf } from "./console-map-model.js";

const MAX_PORTABLE_COEFFICIENTS = 64;

// The portable record contains summaries, not live model objects or row data.
// A full result can have thousands of terms; the Results log and clean rerun
// carry the complete output while this bounded record keeps the Map readable.
export function portableMapFits(map, fits, states) {
  return [...fits].flatMap(([stepId, fit]) => {
    const step = stepOf(map, stepId);
    if (!step || !KINDS[step.kind].model || states.get(stepId) !== "done")
      return [];
    return [
      {
        stepId,
        mapCommand: linesOf(step).join("\n"),
        fit: {
          command: fit.command,
          estimator: fit.estimator,
          outcome: fit.outcome,
          observations: fit.observations,
          covariance: fit.covariance,
          clusters: fit.clusters,
          reference: fit.reference,
          weight: fit.weight,
          weightExpression: fit.weightExpression,
          coefficientScale: fit.coefficientScale,
          warningCount: fit.warnings?.length ?? 0,
          warnings: fit.warnings?.slice(0, 20) ?? [],
          fit: fit.fit,
          convergence: fit.convergence,
          sampleAudit: fit.sampleAudit,
          coefficientCount: fit.coefficients?.length ?? 0,
          coefficients:
            fit.coefficients?.slice(0, MAX_PORTABLE_COEFFICIENTS) ?? [],
        },
      },
    ];
  });
}

const shortText = (value, limit = 4000) =>
  typeof value === "string" && value.length <= limit;
const count = (value) =>
  value === null || (Number.isSafeInteger(value) && value >= 0);
const finiteOrNull = (value) => value === null || Number.isFinite(value);

export function validPortableMapFits(records, map) {
  if (!Array.isArray(records) || records.length > map.steps.length)
    return false;
  const ids = new Set();
  return records.every((record) => {
    if (!record || typeof record !== "object" || Array.isArray(record))
      return false;
    const { stepId, mapCommand, fit } = record;
    const step = stepOf(map, stepId);
    const requested = String(step?.fields.command ?? "")
      .trim()
      .split(/[\s,]+/)[0];
    if (
      !Number.isSafeInteger(stepId) ||
      ids.has(stepId) ||
      !step ||
      !KINDS[step.kind].model ||
      mapCommand !== linesOf(step).join("\n") ||
      !fit ||
      !shortText(fit.command, 120) ||
      (requested && fit.command.trim().split(/[\s,]+/)[0] !== requested) ||
      !shortText(fit.estimator, 120) ||
      !shortText(fit.outcome, 200) ||
      fit.outcome !== String(step.fields.outcome ?? "").trim() ||
      !count(fit.observations) ||
      !shortText(fit.covariance, 200) ||
      !count(fit.clusters) ||
      (fit.reference !== null && !shortText(fit.reference, 120)) ||
      (fit.weight !== null && !shortText(fit.weight, 120)) ||
      (fit.weightExpression !== null && !shortText(fit.weightExpression)) ||
      (fit.coefficientScale !== null &&
        !shortText(fit.coefficientScale, 120)) ||
      !Array.isArray(fit.warnings) ||
      !count(fit.warningCount) ||
      fit.warnings.length > 20 ||
      fit.warnings.length !== Math.min(fit.warningCount, 20) ||
      !fit.warnings.every((message) => shortText(message)) ||
      !count(fit.coefficientCount) ||
      !Array.isArray(fit.coefficients) ||
      fit.coefficients.length > MAX_PORTABLE_COEFFICIENTS ||
      fit.coefficients.length !==
        Math.min(fit.coefficientCount, MAX_PORTABLE_COEFFICIENTS) ||
      !fit.coefficients.every(
        (row) =>
          row &&
          shortText(row.term, 200) &&
          shortText(row.status, 40) &&
          finiteOrNull(row.estimate) &&
          finiteOrNull(row.standardError) &&
          (row.interval === null ||
            (row.interval &&
              Number.isFinite(row.interval.lower) &&
              Number.isFinite(row.interval.upper) &&
              row.interval.lower <= row.interval.upper)),
      ) ||
      (fit.sampleAudit !== null && !sampleRoute(fit))
    )
      return false;
    ids.add(stepId);
    return true;
  });
}

// A Map step receives the worker's fit-time account immediately after it runs.
// The active model can change later, so a previous step must never borrow the
// current session's sample or covariance details.
export function fitFromMemory(memory, requestedCommand = "") {
  const models = memory?.modelAudit?.models;
  if (!Array.isArray(models)) return null;
  const fit = models.at(-1);
  if (!fit || !/^Current(?: \(unstored\))?$/.test(fit.name)) return null;
  const requested = requestedCommand.trim().split(/[\s,]+/)[0],
    fitted = String(fit.command ?? "")
      .trim()
      .split(/[\s,]+/)[0];
  return !requested || requested === fitted ? fit : null;
}

export function sampleRoute(fit) {
  const audit = fit?.sampleAudit;
  if (!audit) return null;
  const steps = sampleStageSteps(audit);
  if (
    !Number.isSafeInteger(audit.rowsInMemory) ||
    audit.rowsInMemory <= 0 ||
    !Number.isSafeInteger(audit.distinctUsed) ||
    audit.distinctUsed < 0 ||
    audit.distinctUsed > audit.rowsInMemory ||
    !steps ||
    !steps.every(([count]) => Number.isSafeInteger(count) && count >= 0) ||
    audit.rowsInMemory - steps.reduce((sum, [count]) => sum + count, 0) !==
      audit.distinctUsed
  )
    return null;
  return {
    total: audit.rowsInMemory,
    used: audit.distinctUsed,
    stages: steps.filter(([count]) => count > 0),
  };
}

// Counts shown on a card belong to that step's run. A model's fit-time audit
// takes precedence over the row count in memory after the command.
export function rowFlow({
  fit,
  observations,
  parentObservations,
  root = false,
}) {
  const route = sampleRoute(fit);
  if (route)
    return {
      kind: "fit",
      label: `${route.used.toLocaleString()} of ${route.total.toLocaleString()} distinct rows used at fit`,
      used: route.used,
      total: route.total,
    };
  if (!Number.isSafeInteger(observations) || observations < 0) return null;
  const count = observations.toLocaleString();
  if (root)
    return { kind: "rows", label: `${count} rows in memory after this step` };
  if (
    !Number.isSafeInteger(parentObservations) ||
    parentObservations < 0 ||
    observations === parentObservations
  )
    return null;
  const difference = Math.abs(
    observations - parentObservations,
  ).toLocaleString();
  return {
    kind: "rows",
    label: `${count} rows in memory after this step (${difference} ${observations < parentObservations ? "fewer" : "more"} than parent step)`,
  };
}

export function compareMapFits(left, right) {
  if (!left || !right) return null;
  const sampleA = left.sample instanceof Set ? left.sample : null,
    sampleB = right.sample instanceof Set ? right.sample : null;
  let overlap = null;
  if (sampleA && sampleB) {
    const small = sampleA.size < sampleB.size ? sampleA : sampleB,
      large = small === sampleA ? sampleB : sampleA;
    let shared = 0;
    for (const id of small) if (large.has(id)) shared++;
    overlap = {
      shared,
      onlyLeft: sampleA.size - shared,
      onlyRight: sampleB.size - shared,
    };
  }
  const comparableScale =
    left.coefficientScale &&
    right.coefficientScale &&
    left.coefficientScale === right.coefficientScale &&
    left.outcome === right.outcome;
  const rightTerms = new Map(
    (right.coefficients ?? [])
      .filter((row) => row.status === "estimated")
      .map((row) => [row.term, row]),
  );
  const coefficientRows = comparableScale
    ? (left.coefficients ?? []).flatMap((row) => {
        const other = rightTerms.get(row.term);
        return row.status === "estimated" &&
          other &&
          Number.isFinite(row.estimate) &&
          Number.isFinite(other.estimate)
          ? [
              {
                term: row.term,
                left: {
                  estimate: row.estimate,
                  interval: validInterval(row.interval),
                },
                right: {
                  estimate: other.estimate,
                  interval: validInterval(other.interval),
                },
              },
            ]
          : [];
      })
    : [];
  const fitMeasures = [
    ["rSquared", "R²"],
    ["adjustedRSquared", "Adjusted R²"],
    ["rootMse", "Root MSE"],
    ["withinRSquared", "Within R²"],
    ["betweenRSquared", "Between R²"],
    ["overallRSquared", "Overall R²"],
    ["pseudoRSquared", "Pseudo R²"],
    ["logLikelihood", "Log likelihood"],
  ].flatMap(([key, label]) => {
    const leftValue = left.fit?.[key] ?? left.convergence?.[key];
    const rightValue = right.fit?.[key] ?? right.convergence?.[key];
    return Number.isFinite(leftValue) && Number.isFinite(rightValue)
      ? [{ key, label, left: leftValue, right: rightValue }]
      : [];
  });
  return {
    overlap,
    comparableScale: Boolean(comparableScale),
    coefficientRows,
    changes: coefficientRows.map(({ term, left, right }) => ({
      term,
      left: left.estimate,
      right: right.estimate,
    })),
    fitMeasures,
    inferenceChanged:
      left.covariance !== right.covariance ||
      left.clusters !== right.clusters ||
      left.reference !== right.reference ||
      left.weight !== right.weight ||
      left.weightExpression !== right.weightExpression,
  };
}

function validInterval(interval) {
  return interval &&
    Number.isFinite(interval.lower) &&
    Number.isFinite(interval.upper) &&
    interval.lower <= interval.upper
    ? { lower: interval.lower, upper: interval.upper }
    : null;
}
