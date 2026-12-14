import { sampleStageSteps } from "./console-model-audit.js";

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
  const changes = comparableScale
    ? (left.coefficients ?? []).flatMap((row) => {
        const other = rightTerms.get(row.term);
        return row.status === "estimated" &&
          other &&
          Number.isFinite(row.estimate) &&
          Number.isFinite(other.estimate)
          ? [{ term: row.term, left: row.estimate, right: other.estimate }]
          : [];
      })
    : [];
  return {
    overlap,
    comparableScale: Boolean(comparableScale),
    changes,
    inferenceChanged:
      left.covariance !== right.covariance ||
      left.reference !== right.reference ||
      left.weight !== right.weight ||
      left.weightExpression !== right.weightExpression,
  };
}
