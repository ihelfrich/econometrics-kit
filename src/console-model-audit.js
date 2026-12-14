// A read-only account of fitted models. Sample identities belong to the fit,
// not to the dataset currently in memory, which may have changed since.
import { coefficientSpace, stripeName } from "./runtime/estimation.js";
import { invttail } from "./runtime/distributions.js";
import { invnormal } from "./runtime/functions.js";
import { isMissing } from "./runtime/values.js";
const MAX_MODELS = 20;
// Fit-time inputs stay with their model. Display choices and the active
// e(sample) marker remain dynamic and are read on every audit refresh.
const fitMaterialCache = new WeakMap();
const pairDataCache = new WeakMap();
const recorded = (value) =>
  Number.isFinite(value) && !isMissing(value) ? value : null;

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

function sampleMarkerChanged(session, model, fitIds) {
  if (model !== session.estimates || !fitIds || !session.data) return null;
  const data = session.data;
  if (
    data.esampleOf !== model ||
    data.esample?.length !== data.n ||
    data.rowIds?.length !== data.n
  )
    return null;
  // Compare only rows still present. Dropping a fitted row does not make
  // the current marker disagree with the fit for the rows that remain.
  for (let i = 0; i < data.n; i++)
    if (Boolean(data.esample[i]) !== fitIds.has(data.rowIds[i])) return true;
  return false;
}

function coefficients(model) {
  try {
    const space = coefficientSpace(model);
    const df = recorded(model.df_r);
    // An interval uses the fit's own covariance matrix and the reference
    // distribution used by its coefficient table.
    const critical =
      (model.command === "regress" ||
        model.command === "areg" ||
        (model.command === "xtreg" && model.dist === "t")) &&
      df > 0
        ? recorded(invttail(df, 0.025))
        : (model.command === "xtreg" && model.dist === "z") ||
            (["logit", "probit", "poisson"].includes(model.command) &&
              model.converged === true)
          ? recorded(invnormal(0.975))
          : null;
    return space.entries.map((entry, index) => {
      const estimate = space.b[index],
        variance = space.V[index]?.[index],
        status = entry.omitted
          ? "omitted"
          : /(?:^|#)\d+b(?:\.|[LFDS])/.test(entry.name)
            ? "base"
            : "estimated",
        standardError =
          Number.isFinite(variance) && !isMissing(variance) && variance >= 0
            ? Math.sqrt(variance)
            : null,
        interval =
          status === "estimated" &&
          recorded(estimate) !== null &&
          standardError !== null &&
          critical !== null
            ? {
                lower: recorded(estimate - critical * standardError),
                upper: recorded(estimate + critical * standardError),
              }
            : null;
      return {
        term: stripeName(entry),
        estimate:
          Number.isFinite(estimate) && !isMissing(estimate) ? estimate : null,
        standardError,
        interval:
          interval && interval.lower !== null && interval.upper !== null
            ? interval
            : null,
        status,
      };
    });
  } catch {
    // An unsupported result stays visible as unavailable rather than
    // acquiring another model's coefficients or guessed uncertainty.
    return null;
  }
}

// Describe only terms whose fit-time source variables and expanded level
// names are both known. A later rename or import may rebind model.columns;
// dataName, recorded when the fit was made, remains the authority here.
function termConstruction(model, coefficientRows) {
  if (!coefficientRows || !Array.isArray(model.columns)) return null;
  try {
    const entries = coefficientSpace(model).entries,
      terms = [];
    if (entries.length !== coefficientRows.length) return null;
    for (const [index, entry] of entries.entries()) {
      const name = entry.name,
        term = coefficientRows[index].term,
        status = coefficientRows[index].status;
      if (name === "_cons") {
        terms.push({ term, construction: "A constant equal to 1", status });
        continue;
      }
      const column = model.columns[entry.index],
        components = column?.term?.components;
      if (column?.name !== name || !Array.isArray(components)) continue;
      const named = name.split("#");
      if (named.length !== components.length) continue;
      const parts = components.map((component, k) => {
        const source = component.dataName;
        if (typeof source !== "string" || !source) return null;
        if (!component.factor) return `the value of ${source}`;
        const level = /^(-?\d+)(?:b|bn|o)?\.(.+)$/.exec(named[k]);
        return level?.[2] === source
          ? `an indicator that ${source} equals ${level[1]}`
          : null;
      });
      if (parts.some((part) => part === null)) continue;
      terms.push({
        term,
        construction:
          parts.length === 1 ? parts[0] : parts.join(" multiplied by "),
        status,
      });
    }
    return { terms, unavailable: entries.length - terms.length };
  } catch {
    return null;
  }
}

function preparationTrail(model) {
  const held = model.preparationTrail;
  if (
    !held ||
    !Number.isSafeInteger(held.total) ||
    held.total < 0 ||
    !Array.isArray(held.commands) ||
    held.commands.length > held.total
  )
    return null;
  return {
    total: held.total,
    omitted: held.total - held.commands.length,
    commands: held.commands.map((entry) => ({
      text: entry.text,
      shortened: entry.shortened === true,
    })),
  };
}

function panelWithinVariation(model) {
  if (
    model.command !== "xtreg" ||
    model.xt !== "fe" ||
    !Array.isArray(model.withinVariation)
  )
    return null;
  try {
    const space = coefficientSpace(model);
    if (model.withinVariation.length !== space.entries.length) return null;
    return space.entries.flatMap((entry, index) => {
      if (entry.omitted || entry.name === "_cons" || !model.estimable?.[index])
        return [];
      const held = model.withinVariation[index];
      return [
        {
          term: stripeName(entry),
          rawWithinRms: recorded(held?.rawWithinRms),
          conditionalWithinRms: recorded(held?.conditionalWithinRms),
          retainedShare: recorded(held?.retainedShare),
        },
      ];
    });
  } catch {
    return null;
  }
}

function regressionConditionalVariation(model) {
  if (model.command !== "regress" || !Array.isArray(model.conditionalVariation))
    return null;
  try {
    const space = coefficientSpace(model);
    if (model.conditionalVariation.length !== space.entries.length) return null;
    return space.entries.flatMap((entry, index) => {
      if (entry.omitted || entry.name === "_cons" || !model.estimable?.[index])
        return [];
      const held = model.conditionalVariation[index];
      return [
        {
          term: stripeName(entry),
          rawRms: recorded(held?.rawRms),
          conditionalRms: recorded(held?.conditionalRms),
          retainedShare: recorded(held?.retainedShare),
        },
      ];
    });
  } catch {
    return null;
  }
}

function publicSampleAudit(model) {
  if (!model.sampleAudit) return null;
  // The per-row reason mask stays in the worker until a particular page is
  // requested; routine model summaries transfer only the stage counts.
  const { exclusionReason, ...summary } = model.sampleAudit;
  return summary;
}

// One description of each fit-time exclusion stage serves both the single
// model route and the pairwise explanation of a changed sample.
export function sampleStageSteps(audit) {
  const selection = [
    audit.rowsInMemory - audit.selectedByCommand,
    "outside this command's if, in, or by selection",
    1,
  ];
  if (audit.kind === "xtreg")
    return [
      selection,
      [
        audit.selectedByCommand - audit.afterPanelId,
        `missing panel ID ${audit.panelVariable}`,
        2,
      ],
      [
        audit.afterPanelId - audit.afterTime,
        `missing time value ${audit.timeVariable}`,
        3,
      ],
      [
        audit.afterTime - audit.afterCluster,
        `missing cluster value ${audit.clusterVariable}`,
        4,
      ],
      [audit.afterCluster - audit.afterWeight, "missing or zero weight", 5],
      [
        audit.afterWeight - audit.completeCases,
        "missing outcome or predictor value",
        6,
      ],
    ];
  if (audit.kind === "areg")
    return [
      selection,
      [
        audit.selectedByCommand - audit.completeCases,
        "missing outcome or predictor value",
        2,
      ],
      [
        audit.completeCases - audit.afterAbsorb,
        `missing absorbed ID ${audit.absorbVariable}`,
        3,
      ],
      [
        audit.afterAbsorb - audit.afterCluster,
        `missing cluster value ${audit.clusterVariable}`,
        4,
      ],
      [audit.afterCluster - audit.afterWeight, "missing or zero weight", 5],
    ];
  if (audit.kind === "likelihood")
    return [
      selection,
      [
        audit.selectedByCommand - audit.afterWeight,
        "missing or zero weight",
        2,
      ],
      [
        audit.afterWeight - audit.afterCluster,
        `missing cluster value ${audit.clusterVariable}`,
        3,
      ],
      [
        audit.afterCluster - audit.completeCases,
        "missing outcome or predictor value",
        4,
      ],
      [
        audit.completeCases - audit.distinctUsed,
        "excluded by perfect prediction",
        5,
      ],
    ];
  if (audit.kind === "regress")
    return [
      selection,
      [
        audit.selectedByCommand - audit.completeCases,
        "missing outcome or predictor value",
        2,
      ],
      [audit.completeCases - audit.afterCluster, "missing cluster value", 3],
      [
        audit.afterCluster - audit.afterWeight,
        "missing, zero, or disallowed weight",
        4,
      ],
    ];
  return null;
}

function fitValueAudit(model, held) {
  const ids = model.fitRowIds;
  if (
    !held ||
    !(held.rows instanceof Uint32Array) ||
    !(held.values instanceof Float64Array) ||
    !ids ||
    held.rows.length !== held.values.length
  )
    return { summary: null, source: null };
  let minimum = Infinity,
    maximum = -Infinity;
  for (let i = 0; i < held.rows.length; i++) {
    const id = ids[held.rows[i]],
      value = held.values[i];
    if (id === undefined || !Number.isFinite(value))
      return { summary: null, source: null };
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
  }
  return {
    summary: held.rows.length
      ? { distinctRows: held.rows.length, minimum, maximum }
      : null,
    source: { rows: held.rows, values: held.values, ids },
  };
}

function fitValueMap(source) {
  if (!source) return null;
  const values = new Map();
  for (let i = 0; i < source.rows.length; i++)
    values.set(source.ids[source.rows[i]], source.values[i]);
  return values;
}

function compareFitValues(left, right, shared, leftCache) {
  if (!shared || !left || !right) return null;
  // Most specifications use the same observations in the same order. Their
  // fit identities can be compared directly without allocating a lookup.
  if (left.rows.length === shared && right.rows.length === shared) {
    let aligned = true;
    for (let i = 0; i < shared; i++)
      if (left.ids[left.rows[i]] !== right.ids[right.rows[i]]) {
        aligned = false;
        break;
      }
    if (aligned) {
      let different = 0;
      for (let i = 0; i < shared; i++)
        if (left.values[i] !== right.values[i]) different++;
      return { compared: shared, different };
    }
  }
  const leftValues = (leftCache.values ??= fitValueMap(left));
  let compared = 0,
    different = 0;
  for (let i = 0; i < right.rows.length; i++) {
    const id = right.ids[right.rows[i]];
    if (leftValues.has(id)) {
      compared++;
      if (leftValues.get(id) !== right.values[i]) different++;
    }
  }
  return compared === shared ? { compared, different } : null;
}

function compareInputWeights(a, b, shared, leftCache) {
  let result = null;
  if (a.weight === b.weight && shared) {
    result = !a.weight
      ? { compared: shared, different: 0 }
      : compareFitValues(
          a.inputWeightSource,
          b.inputWeightSource,
          shared,
          leftCache,
        );
  }
  return {
    sameInputWeights: result ? result.different === 0 : null,
    inputWeightRowsCompared: result?.compared ?? null,
    differentInputWeightRows: result?.different ?? null,
  };
}

function compareOutcomeValues(a, b, shared, leftCache) {
  const result = compareFitValues(
    a.outcomeSource,
    b.outcomeSource,
    shared,
    leftCache,
  );
  return {
    sameOutcomeValues: result ? result.different === 0 : null,
    outcomeRowsCompared: result?.compared ?? null,
    differentOutcomeRows: result?.different ?? null,
  };
}

function designFingerprintAudit(model) {
  const held = model.designFingerprint,
    ids = model.fitRowIds;
  if (
    !held ||
    !(held.rows instanceof Uint32Array) ||
    !(held.hashes instanceof Uint32Array) ||
    !Array.isArray(held.names) ||
    !ids ||
    held.hashes.length !== held.rows.length * 2 ||
    held.names.some((name) => typeof name !== "string") ||
    held.rows.some((row) => ids[row] === undefined)
  )
    return null;
  return { ...held, ids };
}

function compareDesignFingerprints(a, b, shared, leftCache) {
  const unknown = {
    sameDesignFingerprint: null,
    designFingerprintRowsCompared: null,
    differentDesignFingerprintRows: null,
  };
  const left = a.designFingerprintSource,
    right = b.designFingerprintSource;
  if (
    !shared ||
    !left ||
    !right ||
    left.names.length !== right.names.length ||
    left.names.some((name, i) => name !== right.names[i])
  )
    return unknown;
  const differs = (i, j) =>
    left.hashes[i * 2] !== right.hashes[j * 2] ||
    left.hashes[i * 2 + 1] !== right.hashes[j * 2 + 1];
  if (left.rows.length === shared && right.rows.length === shared) {
    let aligned = true;
    for (let i = 0; i < shared; i++)
      if (left.ids[left.rows[i]] !== right.ids[right.rows[i]]) {
        aligned = false;
        break;
      }
    if (aligned) {
      let different = 0;
      for (let i = 0; i < shared; i++) if (differs(i, i)) different++;
      return {
        sameDesignFingerprint: different === 0,
        designFingerprintRowsCompared: shared,
        differentDesignFingerprintRows: different,
      };
    }
  }
  let leftRows = leftCache.rows;
  if (!leftRows) {
    leftRows = new Map();
    for (let i = 0; i < left.rows.length; i++)
      leftRows.set(left.ids[left.rows[i]], i);
    leftCache.rows = leftRows;
  }
  let compared = 0,
    different = 0;
  for (let j = 0; j < right.rows.length; j++) {
    const i = leftRows.get(right.ids[right.rows[j]]);
    if (i === undefined) continue;
    compared++;
    if (differs(i, j)) different++;
  }
  return compared === shared
    ? {
        sameDesignFingerprint: different === 0,
        designFingerprintRowsCompared: compared,
        differentDesignFingerprintRows: different,
      }
    : unknown;
}

function fitMaterial(model) {
  const cached = fitMaterialCache.get(model);
  if (
    cached?.fitRowIds === model.fitRowIds &&
    cached?.fitSample === model.sample &&
    cached?.inputWeights === model.inputWeights &&
    cached?.outcomeValues === model.outcomeValues &&
    cached?.designFingerprint === model.designFingerprint &&
    cached?.weight === (model.wtype ?? null)
  )
    return cached;
  const weights = fitValueAudit(model, model.inputWeights),
    outcome = fitValueAudit(model, model.outcomeValues),
    design = designFingerprintAudit(model);
  const material = {
    fitRowIds: model.fitRowIds,
    fitSample: model.sample,
    inputWeights: model.inputWeights,
    outcomeValues: model.outcomeValues,
    designFingerprint: model.designFingerprint,
    weight: model.wtype ?? null,
    sample: sampleIds(model),
    exclusionReason: model.sampleAudit?.exclusionReason ?? null,
    sampleAudit: publicSampleAudit(model),
    inputWeightSummary: weights.summary,
    inputWeightSource: weights.source,
    outcomeValueSummary: outcome.summary,
    outcomeSource: outcome.source,
    designFingerprintColumns: design?.names.length ?? null,
    designFingerprintSource: design,
  };
  fitMaterialCache.set(model, material);
  return material;
}

function exclusionBreakdown(included, other) {
  if (!included.sample || !other.sample) return null;
  const onlyHere = new Set();
  for (const id of included.sample) if (!other.sample.has(id)) onlyHere.add(id);
  if (!onlyHere.size) return [];
  const codes = other.exclusionReason,
    ids = other.fitRowIds,
    steps = other.sampleAudit && sampleStageSteps(other.sampleAudit);
  if (
    !(codes instanceof Uint8Array) ||
    ids?.length !== codes.length ||
    !steps ||
    steps.some(([count]) => !Number.isSafeInteger(count) || count < 0) ||
    steps.reduce((total, [count]) => total + count, 0) !==
      other.sampleAudit.rowsInMemory - other.sampleAudit.distinctUsed
  )
    return null;
  const counts = new Map(),
    matched = new Set();
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!onlyHere.has(id)) continue;
    matched.add(id);
    counts.set(codes[i], (counts.get(codes[i]) ?? 0) + 1);
  }
  const known = steps
    .map(([unused, reason, stage]) => ({
      stage,
      reason,
      count: counts.get(stage) ?? 0,
    }))
    .filter(({ count }) => count > 0);
  const unexplained = [...counts].reduce(
    (total, [stage, count]) =>
      total +
      (steps.some(([, , knownStage]) => knownStage === stage) ? 0 : count),
    0,
  );
  if (unexplained)
    known.push({
      stage: null,
      reason: "fit-time exclusion reason unavailable",
      count: unexplained,
    });
  if (matched.size < onlyHere.size)
    known.push({
      stage: null,
      reason: "not present in the other fit's source data",
      count: onlyHere.size - matched.size,
    });
  return known;
}

function pairFitData(a, b) {
  let right = pairDataCache.get(a);
  if (!right) {
    right = new WeakMap();
    pairDataCache.set(a, right);
  }
  const cached = right.get(b);
  if (cached) return cached;
  const weightCache = { values: null },
    outcomeCache = { values: null },
    designCache = { rows: null };
  let shared = 0;
  if (a.sample && b.sample)
    for (const id of a.sample) if (b.sample.has(id)) shared++;
  const data = {
    overlap: a.sample && b.sample ? shared : null,
    ...(a.sample && b.sample
      ? {
          onlyA: a.sample.size - shared,
          onlyB: b.sample.size - shared,
          onlyAReasons: exclusionBreakdown(a, b),
          onlyBReasons: exclusionBreakdown(b, a),
        }
      : {}),
    ...compareInputWeights(a, b, shared, weightCache),
    ...compareOutcomeValues(a, b, shared, outcomeCache),
    ...compareDesignFingerprints(a, b, shared, designCache),
  };
  right.set(b, data);
  return data;
}

function listedModels(session) {
  const stored = [...(session.storedEstimates ?? [])],
    models = stored.slice(-MAX_MODELS).map(([name, entry]) => ({
      name,
      model: entry.model,
    }));
  let olderModels = Math.max(0, stored.length - MAX_MODELS);
  if (
    session.estimates &&
    !models.some(({ model }) => model === session.estimates)
  ) {
    const held = stored.find(([, entry]) => entry.model === session.estimates);
    if (held) {
      models.push({ name: held[0], model: held[1].model });
      olderModels--;
    } else
      models.push({
        name: models.some(({ name }) => name === "Current")
          ? "Current (unstored)"
          : "Current",
        model: session.estimates,
      });
  }
  return { models, olderModels };
}

/** A page of fit-time exclusions, with current locations only where the
 * original observation still exists in the dataset now in memory. */
export function sampleExclusions(
  session,
  { modelIndex, modelName, stage, from = 0, count = 50 },
) {
  const entry = listedModels(session).models[modelIndex],
    model = entry?.model,
    codes = model?.sampleAudit?.exclusionReason,
    ids = model?.fitRowIds;
  if (
    entry?.name !== modelName ||
    !["regress", "areg", "xtreg", "logit", "probit", "poisson"].includes(
      model?.command,
    ) ||
    !(codes instanceof Uint8Array) ||
    !ids ||
    ids.length !== codes.length ||
    !Number.isInteger(stage) ||
    stage < 1 ||
    stage >
      (model.command === "xtreg"
        ? 6
        : model.command === "areg" ||
            ["logit", "probit", "poisson"].includes(model.command)
          ? 5
          : 4) ||
    !Number.isInteger(from) ||
    from < 0
  )
    throw new Error(
      "This fit's exclusion list is unavailable; open Models again.",
    );
  const limit = Math.min(50, Math.max(1, Math.floor(Number(count) || 50))),
    rows = [];
  let seen = 0;
  for (let i = 0; i < codes.length; i++)
    if (codes[i] === stage) {
      if (seen >= from && rows.length < limit)
        rows.push({ fitObservation: i + 1, rowId: ids[i] });
      seen++;
    }
  const currentIds = session.data?.rowIds,
    wanted = new Map(rows.map(({ rowId }, k) => [rowId, k]));
  if (currentIds?.length === session.data.n)
    for (let i = 0; i < currentIds.length; i++) {
      const k = wanted.get(currentIds[i]);
      if (k !== undefined) rows[k].currentObservation = i + 1;
    }
  return {
    total: seen,
    from,
    rows: rows.map(({ fitObservation, currentObservation }) => ({
      fitObservation,
      currentObservation: currentObservation ?? null,
    })),
  };
}

/** A bounded, fit-time snapshot for a Map card. The observation numbers refer
 * to the dataset as it stood at fit time; current row positions are deliberately
 * omitted because they can change after the next Map step. */
export function sampleRouteRows(
  session,
  { modelIndex, modelName, limit = 12 },
) {
  const entry = listedModels(session).models[modelIndex],
    model = entry?.model,
    audit = model?.sampleAudit,
    codes = audit?.exclusionReason,
    stages = audit && sampleStageSteps(audit);
  if (
    entry?.name !== modelName ||
    !(codes instanceof Uint8Array) ||
    !model.fitRowIds ||
    model.fitRowIds.length !== codes.length ||
    !stages ||
    codes.length !== audit.rowsInMemory ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 50
  )
    throw new Error("This fit's sample route is unavailable.");
  const rows = stages.map(([expected, reason, stage]) => ({
    stage,
    reason,
    expected,
    total: 0,
    fitObservations: [],
  }));
  const byStage = new Map(rows.map((row) => [row.stage, row]));
  let used = 0;
  for (let i = 0; i < codes.length; i++) {
    const code = codes[i];
    if (code === 0) {
      used++;
      continue;
    }
    const row = byStage.get(code);
    if (!row) throw new Error("This fit's sample route is inconsistent.");
    row.total++;
    if (row.fitObservations.length < limit) row.fitObservations.push(i + 1);
  }
  if (
    used !== audit.distinctUsed ||
    rows.some((row) => row.total !== row.expected)
  )
    throw new Error("This fit's sample route is inconsistent.");
  return {
    total: codes.length,
    used,
    stages: rows
      .filter(({ total }) => total > 0)
      .map(({ stage, reason, total, fitObservations }) => ({
        stage,
        reason,
        total,
        fitObservations,
      })),
  };
}

/** Keep row identities on the session side for a Map run. The page receives
 * only a bounded list of observation numbers and reasons. */
export function captureMapSample(session, request) {
  const route = sampleRouteRows(session, request),
    entry = listedModels(session).models[request.modelIndex],
    model = entry?.model,
    ids = model?.fitRowIds,
    codes = model?.sampleAudit?.exclusionReason,
    used = fitMaterial(model).sample;
  if (
    entry?.name !== request.modelName ||
    !used ||
    ids?.length !== route.total ||
    codes?.length !== route.total ||
    used.size !== route.used
  )
    throw new Error("This fit's sample identities are unavailable.");
  // A bounded ledger keeps several ordinary fits inspectable without making
  // a large dataset duplicate itself for every Map model.
  if (route.total > 100_000) return { route, held: null };
  const seen = new Set();
  for (let i = 0; i < ids.length; i++) {
    if (seen.has(ids[i]) || used.has(ids[i]) !== (codes[i] === 0))
      throw new Error("This fit's sample identities are inconsistent.");
    seen.add(ids[i]);
  }
  let diagnostic = null;
  try {
    const plot = modelDiagnosticRows(session, request),
      source = model.fitDiagnostics,
      outcomes = model.outcomeValues;
    diagnostic = {
      plot,
      rows: source.rows.slice(),
      fitted: source.fitted.slice(),
      residuals: source.residuals.slice(),
      observed:
        outcomes?.rows?.length === source.rows.length &&
        outcomes?.values?.length === source.rows.length &&
        source.rows.every((row, at) => outcomes.rows[at] === row)
          ? Float64Array.from(outcomes.values)
          : null,
    };
  } catch {
    // Estimators without retained observation diagnostics still have a
    // usable sample route and comparison.
  }
  return {
    route,
    held: {
      ids: ids.slice(),
      codes: codes.slice(),
      used: new Set(used),
      reasons: new Map(
        route.stages.map(({ stage, reason }) => [stage, reason]),
      ),
      diagnostic,
    },
  };
}

/** Fit-specific diagnostics for an unstored Map model. A requested point is
 * resolved through its fit-time row identity, never through current order. */
export function capturedMapDiagnosticRows(held, fitObservation = null) {
  const diagnostic = held?.diagnostic;
  if (!diagnostic)
    throw new Error(
      "Fit-time observation diagnostics are unavailable for this Map fit.",
    );
  const plot = diagnostic.plot;
  if (fitObservation === null) return plot;
  if (!Number.isSafeInteger(fitObservation) || fitObservation < 1)
    throw new Error("That fit-time observation number is invalid.");
  const at = diagnostic.rows.indexOf(fitObservation - 1);
  if (at < 0) return plot;
  if (plot.points.some((point) => point.at === at)) return plot;
  return {
    ...plot,
    points: [
      ...plot.points,
      {
        at,
        fitObservation,
        fitted: diagnostic.fitted[at],
        residual: diagnostic.residuals[at],
      },
    ].sort((a, b) => a.at - b.at),
  };
}

export function capturedMapDiagnosticPoint(session, held, at) {
  const diagnostic = held?.diagnostic;
  if (
    !diagnostic ||
    !Number.isInteger(at) ||
    at < 0 ||
    at >= diagnostic.rows.length
  )
    throw new Error("That Map fit observation is unavailable.");
  const fitRow = diagnostic.rows[at],
    rowId = held.ids[fitRow],
    current = session.data?.rowIds?.indexOf(rowId) ?? -1,
    observed = diagnostic.observed?.[at];
  return {
    fitObservation: fitRow + 1,
    observed: Number.isFinite(observed) ? observed : null,
    fitted: diagnostic.fitted[at],
    residual: diagnostic.residuals[at],
    currentObservation: current < 0 ? null : current + 1,
  };
}

/** Exact overlap and fit-time exclusions for two Map fits, even after both
 * have ceased to be the active model. Neither fit borrows current row order. */
export function compareCapturedMapSamples(left, right, limit = 12) {
  if (
    !left ||
    !right ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 50
  )
    throw new Error("These Map samples are unavailable; rerun the Map.");
  const difference = (source, other) => {
    const rows = [];
    let total = 0;
    for (let i = 0; i < source.ids.length; i++) {
      if (source.codes[i] !== 0 || other.used.has(source.ids[i])) continue;
      total++;
      if (rows.length < limit)
        rows.push({ fitObservation: i + 1, rowId: source.ids[i] });
    }
    const wanted = new Map(rows.map((row, k) => [row.rowId, k]));
    for (let i = 0; i < other.ids.length; i++) {
      const k = wanted.get(other.ids[i]);
      if (k === undefined) continue;
      rows[k].reason =
        other.reasons.get(other.codes[i]) ??
        "fit-time exclusion reason unavailable";
    }
    return {
      total,
      rows: rows.map(({ fitObservation, reason }) => ({
        fitObservation,
        reason: reason ?? "not present in the other fit's source data",
      })),
    };
  };
  const onlyLeft = difference(left, right),
    onlyRight = difference(right, left),
    shared = left.used.size - onlyLeft.total;
  if (shared !== right.used.size - onlyRight.total || shared < 0)
    throw new Error("These Map samples are inconsistent.");
  return { shared, onlyLeft, onlyRight };
}

/** Rows used by one fit but not the other, in the first fit's original order.
 * Keep row identities inside the worker; the interface receives only fit and
 * current observation numbers, plus the other fit's recorded exclusion. */
export function pairSampleRows(
  session,
  { modelIndex, modelName, otherIndex, otherName, from = 0, count = 50 },
) {
  const listed = listedModels(session).models,
    first = listed[modelIndex],
    other = listed[otherIndex];
  if (
    first?.name !== modelName ||
    other?.name !== otherName ||
    modelIndex === otherIndex ||
    !Number.isInteger(from) ||
    from < 0
  )
    throw new Error("This model pair is unavailable; open Models again.");
  const firstMaterial = fitMaterial(first.model),
    otherMaterial = fitMaterial(other.model),
    ids = firstMaterial.fitRowIds,
    fitRows = firstMaterial.fitSample,
    otherSample = otherMaterial.sample;
  if (!firstMaterial.sample || !otherSample || !ids || !fitRows)
    throw new Error(
      "Fit-time sample identities are unavailable for this pair.",
    );
  const limit = Math.min(50, Math.max(1, Math.floor(Number(count) || 50))),
    otherIds = otherMaterial.fitRowIds,
    codes = otherMaterial.exclusionReason,
    stages = otherMaterial.sampleAudit
      ? sampleStageSteps(otherMaterial.sampleAudit)
      : null,
    validRoute =
      codes instanceof Uint8Array &&
      codes.length === otherIds?.length &&
      stages?.every(([n]) => Number.isSafeInteger(n) && n >= 0) &&
      stages.reduce((sum, [n]) => sum + n, 0) ===
        otherMaterial.sampleAudit.rowsInMemory -
          otherMaterial.sampleAudit.distinctUsed,
    reasonByStage = new Map(
      validRoute ? stages.map(([, reason, stage]) => [stage, reason]) : [],
    );
  const rows = [];
  let total = 0;
  for (const fitRow of fitRows) {
    const rowId = ids[fitRow];
    if (rowId === undefined || otherSample.has(rowId)) continue;
    if (total >= from && rows.length < limit)
      rows.push({ fitObservation: fitRow + 1, rowId });
    total++;
  }
  const currentIds = session.data?.rowIds,
    wanted = new Map(rows.map(({ rowId }, k) => [rowId, k]));
  if (otherIds)
    for (let i = 0; i < otherIds.length; i++) {
      const k = wanted.get(otherIds[i]);
      if (k !== undefined)
        rows[k].reason =
          reasonByStage.get(codes?.[i]) ??
          "fit-time exclusion reason unavailable";
    }
  for (const row of rows)
    row.reason ??= "not present in the other fit's source data";
  if (currentIds?.length === session.data.n)
    for (let i = 0; i < currentIds.length; i++) {
      const k = wanted.get(currentIds[i]);
      if (k !== undefined) rows[k].currentObservation = i + 1;
    }
  return {
    total,
    from,
    rows: rows.map(({ fitObservation, currentObservation, reason }) => ({
      fitObservation,
      currentObservation: currentObservation ?? null,
      reason,
    })),
  };
}

function diagnosticFit(session, { modelIndex, modelName }) {
  const listed = listedModels(session).models[modelIndex],
    model = listed?.model,
    held = model?.fitDiagnostics;
  if (
    listed?.name !== modelName ||
    !["regress", "xtreg", "logit", "probit", "poisson"].includes(
      model?.command,
    ) ||
    !(held?.rows instanceof Uint32Array) ||
    !(held.fitted instanceof Float64Array) ||
    !(held.residuals instanceof Float64Array) ||
    held.rows.length !== held.fitted.length ||
    held.rows.length !== held.residuals.length ||
    !model.fitRowIds
  )
    throw new Error(
      "Fit-time diagnostics are unavailable for this model. Supported regression, panel, and nonlinear fits retain finite diagnostics for at most 100,000 distinct source rows.",
    );
  return { model, held };
}

/** A bounded plot sample; limits use every distinct fitted source row. */
export function modelDiagnosticRows(session, request) {
  const { held } = diagnosticFit(session, request),
    n = held.rows.length,
    limit = 500,
    indices = new Set();
  if (n <= limit) for (let i = 0; i < n; i++) indices.add(i);
  else {
    // Spread observations over the fit order, then retain the twenty most
    // extreme absolute residuals so the display does not hide them.
    for (let i = 0; i < 480; i++) indices.add(Math.floor((i * (n - 1)) / 479));
    const extremes = [];
    for (let i = 0; i < n; i++) {
      const magnitude = Math.abs(held.residuals[i]);
      if (extremes.length === 20 && magnitude <= extremes.at(-1).magnitude)
        continue;
      extremes.push({ at: i, magnitude });
      extremes.sort((a, b) => b.magnitude - a.magnitude || a.at - b.at);
      if (extremes.length > 20) extremes.pop();
    }
    for (const extreme of extremes) indices.add(extreme.at);
  }
  let minFitted = Infinity,
    maxFitted = -Infinity,
    minResidual = Infinity,
    maxResidual = -Infinity;
  for (let i = 0; i < n; i++) {
    minFitted = Math.min(minFitted, held.fitted[i]);
    maxFitted = Math.max(maxFitted, held.fitted[i]);
    minResidual = Math.min(minResidual, held.residuals[i]);
    maxResidual = Math.max(maxResidual, held.residuals[i]);
  }
  return {
    total: n,
    points: [...indices]
      .sort((a, b) => a - b)
      .map((at) => ({
        at,
        fitObservation: held.rows[at] + 1,
        fitted: held.fitted[at],
        residual: held.residuals[at],
      })),
    range: { minFitted, maxFitted, minResidual, maxResidual },
  };
}

/** Resolve one plotted source identity against today's data only on request. */
export function modelDiagnosticPoint(session, request) {
  const { model, held } = diagnosticFit(session, request),
    at = request.at;
  if (!Number.isInteger(at) || at < 0 || at >= held.rows.length)
    throw new Error("That fitted observation is unavailable.");
  const rowId = model.fitRowIds[held.rows[at]],
    current = session.data?.rowIds?.indexOf(rowId) ?? -1,
    source = model.outcomeValues,
    observed =
      source?.rows?.[at] === held.rows[at] &&
      Number.isFinite(source?.values?.[at])
        ? source.values[at]
        : null;
  return {
    fitObservation: held.rows[at] + 1,
    observed,
    fitted: held.fitted[at],
    residual: held.residuals[at],
    currentObservation: current < 0 ? null : current + 1,
  };
}

export function modelAudit(session) {
  const { models, olderModels } = listedModels(session);
  const materials = models.map(({ model }) => fitMaterial(model));
  const records = models.map(({ name, model }, k) => {
    const material = materials[k];
    const coefficientRows = coefficients(model);
    return {
      name,
      command: model.shownFit?.command ?? model.command ?? "",
      estimator: model.command ?? "",
      hasConstant: model.command === "regress" ? model.constant === true : null,
      specification:
        typeof model.shownFit?.body === "string"
          ? `${model.shownFit.command} ${model.shownFit.body.trim()}`.trim()
          : null,
      outcome: model.depvar ?? "",
      observations: model.N ?? model.sample?.length ?? null,
      covariance:
        model.vce === "cluster" && model.clusterName
          ? `clustered by ${model.clusterName}`
          : (model.vceName ?? model.vce ?? "not recorded"),
      weight: model.wtype ?? null,
      weightExpression:
        typeof model.wexp === "string"
          ? model.wexp.replace(/^=\s*/, "").trim()
          : null,
      inputWeightSummary: material.inputWeightSummary,
      outcomeValueSummary: material.outcomeValueSummary,
      designFingerprintColumns: material.designFingerprintColumns,
      clusters: Number.isInteger(model.clusters) ? model.clusters : null,
      warnings: Array.isArray(model.warnings) ? model.warnings : [],
      reference:
        (model.command === "regress" ||
          model.command === "areg" ||
          (model.command === "xtreg" && model.dist === "t")) &&
        recorded(model.df_r) !== null
          ? `t(${model.df_r})`
          : model.command === "xtreg" && model.dist === "z"
            ? "normal"
            : ["logit", "probit", "poisson"].includes(model.command)
              ? "normal"
              : null,
      coefficientScale:
        model.command === "logit"
          ? "log odds"
          : model.command === "probit"
            ? "probit index"
            : model.command === "poisson"
              ? "log mean"
              : ["regress", "areg", "xtreg"].includes(model.command)
                ? "outcome units"
                : null,
      convergence: ["logit", "probit", "poisson"].includes(model.command)
        ? {
            converged: model.converged === true,
            iterations: Number.isInteger(model.iterations)
              ? model.iterations
              : null,
            perfectExcluded: Number.isInteger(model.perfectExcluded)
              ? model.perfectExcluded
              : null,
            logLikelihood: recorded(model.ll),
            pseudoRSquared: recorded(model.r2_p),
          }
        : null,
      fit:
        model.command === "regress" || model.command === "areg"
          ? {
              rSquared: recorded(model.r2),
              adjustedRSquared: recorded(model.r2_a),
              rootMse: recorded(model.rmse),
            }
          : model.command === "xtreg"
            ? {
                panelEstimator: model.xt ?? null,
                panels: Number.isInteger(model.N_g) ? model.N_g : null,
                withinRSquared: recorded(model.r2_w),
                betweenRSquared: recorded(model.r2_b),
                overallRSquared: recorded(model.r2_o),
              }
            : null,
      sampleAudit:
        model.command === "regress" ||
        model.command === "areg" ||
        model.command === "xtreg" ||
        ["logit", "probit", "poisson"].includes(model.command)
          ? publicSampleAudit(model)
          : null,
      coefficients: coefficientRows,
      termConstruction: termConstruction(model, coefficientRows),
      preparationTrail: preparationTrail(model),
      withinVariation: panelWithinVariation(model),
      conditionalVariation: regressionConditionalVariation(model),
      sample: material.sample,
    };
  });
  records.forEach((record, k) => {
    record.sampleMarkerChanged = sampleMarkerChanged(
      session,
      models[k].model,
      record.sample,
    );
  });
  const comparisons = [];
  for (let i = 0; i < records.length; i++) {
    const a = records[i];
    for (let j = i + 1; j < records.length; j++) {
      const b = records[j],
        choices = {
          sameEstimator:
            a.estimator && b.estimator ? a.estimator === b.estimator : null,
          sameCoefficientScale:
            a.coefficientScale && b.coefficientScale
              ? a.coefficientScale === b.coefficientScale
              : null,
          sameTerms:
            a.coefficients && b.coefficients
              ? a.coefficients
                  .map((c) => `${c.term}\0${c.status}`)
                  .sort()
                  .join("\0") ===
                b.coefficients
                  .map((c) => `${c.term}\0${c.status}`)
                  .sort()
                  .join("\0")
              : null,
          sameCovarianceAndWeightType:
            a.covariance === "not recorded" || b.covariance === "not recorded"
              ? null
              : a.covariance === b.covariance && a.weight === b.weight,
          sameReference:
            a.reference === null || b.reference === null
              ? null
              : a.reference === b.reference,
          sameWeightExpression:
            a.weight !== b.weight
              ? null
              : !a.weight
                ? true
                : a.weightExpression === null || b.weightExpression === null
                  ? null
                  : a.weightExpression === b.weightExpression,
          sameOutcome: a.outcome && b.outcome ? a.outcome === b.outcome : null,
        };
      comparisons.push({
        a: a.name,
        b: b.name,
        ...choices,
        ...pairFitData(materials[i], materials[j]),
      });
    }
  }
  return {
    olderModels,
    models: records.map(({ sample, ...record }) => ({
      ...record,
      sampleKnown: sample !== null,
    })),
    comparisons,
  };
}
