// A read-only account of fitted models. Sample identities belong to the fit,
// not to the dataset currently in memory, which may have changed since.
function sampleIds(model) {
  if (!model?.fitRowIds || !model?.sample) return null;
  const ids = new Set();
  for (const row of model.sample) {
    const id = model.fitRowIds[row];
    if (id === undefined) return null;
    ids.add(id);
  }
  return ids;
}

export function modelAudit(session) {
  const stored = [...(session.storedEstimates ?? [])],
    models = stored.map(([name, entry]) => ({ name, model: entry.model }));
  if (
    session.estimates &&
    !models.some(({ model }) => model === session.estimates)
  )
    models.push({ name: "Current", model: session.estimates });
  const records = models.map(({ name, model }) => ({
    name,
    command: model.shownFit?.command ?? model.command ?? "",
    outcome: model.depvar ?? "",
    observations: model.N ?? model.sample?.length ?? null,
    covariance:
      model.vce === "cluster" && model.clusterName
        ? `clustered by ${model.clusterName}`
        : (model.vceName ?? model.vce ?? "not recorded"),
    weight: model.wtype ?? null,
    sample: sampleIds(model),
  }));
  const comparisons = [];
  for (let i = 0; i < records.length; i++)
    for (let j = i + 1; j < records.length; j++) {
      const a = records[i],
        b = records[j];
      if (!a.sample || !b.sample) {
        comparisons.push({ a: a.name, b: b.name, overlap: null });
        continue;
      }
      let shared = 0;
      for (const id of a.sample) if (b.sample.has(id)) shared++;
      comparisons.push({
        a: a.name,
        b: b.name,
        overlap: shared,
        onlyA: a.sample.size - shared,
        onlyB: b.sample.size - shared,
      });
    }
  return {
    models: records.map(({ sample, ...record }) => ({
      ...record,
      sampleKnown: sample !== null,
    })),
    comparisons,
  };
}
