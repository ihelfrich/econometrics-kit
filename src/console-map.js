// The page side of the Console's map: steps drawn as cards joined by lines,
// beside the do-files they write. The cards are ordinary form controls in
// the order they run, so the map can be read and filled in from the
// keyboard; dragging only rearranges it.
import {
  GROUPS,
  KINDS,
  STARTERS,
  addStep,
  build,
  complete,
  fieldsOf,
  fileOf,
  files,
  followsModel,
  linesOf,
  pathTo,
  removeStep,
  restore,
  rootOf,
  sequence,
  stepOf,
} from "./console-map-model.js";
import {
  compareMapFits,
  fitFromMemory,
  portableMapFits,
  rowFlow,
  sampleRoute,
  validPortableMapFits,
} from "./console-map-evidence.js";
import { mountDiagnosticPlot } from "./console-diagnostic-plot.js";

const KEY = "stataverse:console:map:v1",
  BACKUP_KEY = "econometrics-kit:console:previous-map:v1",
  VIEW_KEY = "econometrics-kit:console:map-view:v1",
  WIDTH = 252,
  ACROSS = 64,
  DOWN = 18,
  EDGE = 16,
  SVG = "http://www.w3.org/2000/svg";
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export function mountMap({
  steps,
  links,
  canvas,
  starter,
  code,
  names,
  library,
  uploads,
  run,
  render,
  colour,
  openModels = () => {},
  captureSample = async () => null,
  compareSamples = async () => null,
  diagnosticRows = async () => null,
  diagnosticPoint = async () => null,
  openRow = () => {},
  downloadDiagnostic = () => {},
  forgetSample = async () => {},
  clearSamples = async () => {},
  onSaveState = () => {},
  pointed = () => {},
}) {
  let map = null,
    focused = null,
    fresh = new Set(),
    shown = null,
    busy = false,
    known = [],
    selected = null,
    compared = null,
    scale = 1,
    laidOut = false;
  const shell = canvas.closest(".console-map"),
    scroll = shell.querySelector(".map-scroll"),
    stage = shell.querySelector(".map-stage"),
    inspector = shell.querySelector(".map-inspector"),
    inspectorContent = inspector.querySelector(".map-inspector-content"),
    inspectorClose = inspector.querySelector("#map-inspector-close"),
    phone = matchMedia("(max-width: 600px)"),
    jump = shell.querySelector("#map-jump"),
    zoomLevel = shell.querySelector("#map-zoom-level"),
    overview = shell.querySelector("#map-overview-board"),
    overviewLinks = shell.querySelector("#map-overview-links"),
    overviewViewport = shell.querySelector("#map-overview-viewport"),
    overviewSummary = shell.querySelector("#map-overview-summary"),
    overviewNodes = new Map(),
    evidenceTrail = shell.querySelector("#map-evidence-trail"),
    trailNodes = new Map();
  let inspectorOpener = null;
  function closeInspector(restoreFocus = true) {
    if (!restoreFocus) inspectorOpener = null;
    if (inspector.matches(":modal")) inspector.close();
  }
  function syncInspector() {
    if (phone.matches) {
      if (inspector.open && !inspector.matches(":modal")) inspector.close();
    } else {
      if (inspector.matches(":modal")) inspector.close();
      if (!inspector.open) inspector.show();
    }
  }
  inspectorClose.addEventListener("click", () => closeInspector());
  inspector.addEventListener("close", () => {
    if (phone.matches) inspectorOpener?.focus({ preventScroll: true });
    inspectorOpener = null;
  });
  phone.addEventListener("change", syncInspector);
  syncInspector();
  let canvasWidth = 0,
    canvasHeight = 0,
    storedView = null,
    overviewFrame = 0,
    overviewGeometry = null;
  try {
    storedView = JSON.parse(localStorage.getItem(VIEW_KEY));
  } catch {
    // A missing or old view uses the first visible layout.
  }
  const clamp = (value) => Math.min(1.8, Math.max(0.01, value));
  function saveView() {
    try {
      localStorage.setItem(
        VIEW_KEY,
        JSON.stringify({
          scale,
          left: scroll.scrollLeft,
          top: scroll.scrollTop,
        }),
      );
    } catch {
      // Navigation still works for this visit.
    }
    scheduleOverviewViewport();
  }
  function paintOverviewViewport() {
    overviewFrame = 0;
    if (!overviewGeometry || !scroll.clientWidth) return;
    const { x, y, width, height, unit } = overviewGeometry;
    const visibleWidth = Math.min(width, (scroll.clientWidth / scale) * unit),
      visibleHeight = Math.min(height, (scroll.clientHeight / scale) * unit);
    overviewViewport.style.left = `${x + Math.min(width - visibleWidth, (scroll.scrollLeft / scale) * unit)}px`;
    overviewViewport.style.top = `${y + Math.min(height - visibleHeight, (scroll.scrollTop / scale) * unit)}px`;
    overviewViewport.style.width = `${Math.max(2, visibleWidth)}px`;
    overviewViewport.style.height = `${Math.max(2, visibleHeight)}px`;
  }
  function scheduleOverviewViewport() {
    if (!overviewFrame)
      overviewFrame = requestAnimationFrame(paintOverviewViewport);
  }
  function renderView() {
    canvas.style.transform = `scale(${scale})`;
    stage.style.width = `${canvasWidth * scale}px`;
    stage.style.height = `${canvasHeight * scale}px`;
    zoomLevel.value = `${Math.round(scale * 100)}%`;
    zoomLevel.textContent = zoomLevel.value;
    scheduleOverviewViewport();
  }
  function zoom(next, x = scroll.clientWidth / 2, y = scroll.clientHeight / 2) {
    const old = scale;
    scale = clamp(next);
    const left = ((scroll.scrollLeft + x) / old) * scale - x,
      top = ((scroll.scrollTop + y) / old) * scale - y;
    renderView();
    scroll.scrollLeft = left;
    scroll.scrollTop = top;
    saveView();
  }
  function fit() {
    if (!scroll.clientWidth || !canvasWidth) return;
    scale = clamp(
      Math.min(
        1,
        (scroll.clientWidth - 28) / canvasWidth,
        (scroll.clientHeight - 28) / canvasHeight,
      ),
    );
    renderView();
    scroll.scrollLeft = 0;
    scroll.scrollTop = 0;
    saveView();
  }
  shell
    .querySelector("#map-zoom-in")
    .addEventListener("click", () => zoom(scale * 1.2));
  shell
    .querySelector("#map-zoom-out")
    .addEventListener("click", () => zoom(scale / 1.2));
  shell.querySelector("#map-fit").addEventListener("click", fit);
  overview.addEventListener("click", (event) => {
    if (event.target.closest("button") || !overviewGeometry) return;
    const { x, y, unit } = overviewGeometry,
      box = overview.getBoundingClientRect(),
      mapX = (event.clientX - box.left - x) / unit,
      mapY = (event.clientY - box.top - y) / unit;
    scroll.scrollLeft = mapX * scale - scroll.clientWidth / 2;
    scroll.scrollTop = mapY * scale - scroll.clientHeight / 2;
    saveView();
  });
  scroll.addEventListener("scroll", saveView, { passive: true });
  scroll.addEventListener(
    "wheel",
    (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = scroll.getBoundingClientRect();
      zoom(
        scale * Math.exp(-event.deltaY * 0.005),
        event.clientX - rect.left,
        event.clientY - rect.top,
      );
    },
    { passive: false },
  );
  // Dragging the empty grid moves the view; cards keep their own controls.
  scroll.addEventListener("pointerdown", (event) => {
    if (
      event.button ||
      event.pointerType === "touch" ||
      ![scroll, stage, canvas, links, steps].includes(event.target)
    )
      return;
    const startX = event.clientX,
      startY = event.clientY,
      left = scroll.scrollLeft,
      top = scroll.scrollTop;
    scroll.setPointerCapture(event.pointerId);
    scroll.classList.add("is-panning");
    const move = (e) => {
      scroll.scrollLeft = left - (e.clientX - startX);
      scroll.scrollTop = top - (e.clientY - startY);
    };
    const end = () => {
      scroll.removeEventListener("pointermove", move);
      scroll.removeEventListener("pointerup", end);
      scroll.removeEventListener("pointercancel", end);
      scroll.classList.remove("is-panning");
      saveView();
    };
    scroll.addEventListener("pointermove", move);
    scroll.addEventListener("pointerup", end);
    scroll.addEventListener("pointercancel", end);
  });
  // Cards show their command; the one being edited also shows its fields.
  const open = new Set(),
    cards = new Map(),
    states = new Map(),
    results = new Map(),
    fits = new Map(),
    savedSnapshotIds = new Set(),
    fitRows = new Map(),
    paths = new Map();
  let previousMap = null,
    previousDurable = false,
    mapReadFailed = false,
    savedSnapshotMeta = null;
  try {
    map = restore(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    map = null;
    mapReadFailed = true;
  }
  try {
    previousMap = restore(JSON.parse(localStorage.getItem(BACKUP_KEY)));
    previousDurable = !!previousMap;
  } catch {
    // An old backup must not discard the current Map.
  }
  const loadedMap = !!map;
  map ??= build(STARTERS[0].tree);
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(map));
      onSaveState(true);
      return true;
    } catch {
      onSaveState(false);
      return false;
    }
  };
  const keepPrevious = () => {
    previousMap = restore(map);
    previousDurable = false;
    try {
      localStorage.setItem(BACKUP_KEY, JSON.stringify(previousMap));
      previousDurable = true;
    } catch {
      // Return to the previous Map remains available in this tab.
    }
  };
  const replaceMap = (saved, evidence = null) => {
    const restored = restore(saved);
    if (!restored) return false;
    if (evidence && !validPortableMapFits(evidence.fits, restored))
      return false;
    keepPrevious();
    map = restored;
    selected = null;
    compared = null;
    laidOut = false;
    storedView = null;
    scale = 1;
    states.clear();
    results.clear();
    fits.clear();
    savedSnapshotIds.clear();
    fitRows.clear();
    savedSnapshotMeta = evidence;
    for (const { stepId, fit } of evidence?.fits ?? []) {
      fits.set(stepId, fit);
      savedSnapshotIds.add(stepId);
    }
    open.clear();
    void clearSamples().catch(() => {});
    save();
    known = [];
    draw();
    return true;
  };
  onSaveState(mapReadFailed ? false : loadedMap ? true : null);

  // ----- where each card sits -----
  function arrange() {
    if (!cards.size || !steps.offsetParent) return;
    const height = (step) => cards.get(step.id).offsetHeight,
      children = (step) => map.steps.filter((s) => s.parent === step.id),
      span = (step) => {
        const below = children(step);
        return Math.max(
          height(step),
          below.reduce((sum, child) => sum + span(child), 0) +
            DOWN * Math.max(0, below.length - 1),
        );
      },
      at = new Map();
    const place = (step, depth, top) => {
      const below = children(step);
      // A step sits level with the first step after it, so the map reads
      // from the top left and the first step is in view when it opens.
      at.set(step.id, { x: EDGE + depth * (WIDTH + ACROSS), y: top });
      let y = top;
      for (const child of below) {
        place(child, depth + 1, y);
        y += span(child) + DOWN;
      }
    };
    place(rootOf(map), 0, EDGE);
    let right = 0,
      bottom = 0;
    for (const step of map.steps) {
      // A card the student has moved stays where it was put.
      const spot =
        step.x === undefined ? at.get(step.id) : { x: step.x, y: step.y };
      const card = cards.get(step.id);
      card.style.left = `${spot.x}px`;
      card.style.top = `${spot.y}px`;
      right = Math.max(right, spot.x + WIDTH);
      bottom = Math.max(bottom, spot.y + card.offsetHeight);
    }
    canvasWidth = right + EDGE;
    canvasHeight = bottom + EDGE;
    canvas.style.width = `${canvasWidth}px`;
    canvas.style.height = `${canvasHeight}px`;
    links.setAttribute("width", right + EDGE);
    links.setAttribute("height", bottom + EDGE);
    join();
    renderView();
    if (!laidOut) {
      laidOut = true;
      if (storedView && Number.isFinite(storedView.scale)) {
        scale = clamp(storedView.scale);
        renderView();
        scroll.scrollLeft = Number(storedView.left) || 0;
        scroll.scrollTop = Number(storedView.top) || 0;
      } else if (matchMedia("(max-width: 600px)").matches) {
        scale = 0.85;
        renderView();
        saveView();
      } else fit();
    }
    drawOverview();
  }
  function overviewLabel(step, position, positions) {
    const state =
      states.get(step.id) ?? (savedSnapshotIds.has(step.id) ? "saved" : "");
    const flow = flowOf(step);
    const parent = positions.get(step.parent);
    return `step ${position}, ${KINDS[step.kind].title}${parent ? `, after step ${parent}` : ""}: ${state === "done" ? "completed" : state === "running" ? "running" : state === "error" ? "error" : state === "saved" ? "saved summary; rerun for a live fit" : "not run"}${flow ? `, ${flow.label}` : ""}${compared === step.id ? ", comparison fit" : ""}`;
  }
  function drawEvidenceTrail(order) {
    evidenceTrail.replaceChildren();
    trailNodes.clear();
    for (const [index, { id }] of order.entries()) {
      const step = stepOf(map, id),
        button = el("button", "map-trail-step"),
        top = el("span", "map-trail-top"),
        title =
          step.kind === "model"
            ? String(step.fields.command || "Model")
            : KINDS[step.kind].title,
        meter = el("span", "map-trail-meter"),
        fill = el("span", "map-trail-fill"),
        detail = el("span", "sr-only");
      button.type = "button";
      button.dataset.kind = step.kind;
      detail.id = `map-trail-detail-${index}`;
      button.setAttribute("aria-describedby", detail.id);
      top.append(
        el("span", "map-trail-number", String(index + 1).padStart(2, "0")),
        el("strong", "map-trail-title", title),
      );
      meter.setAttribute("aria-hidden", "true");
      meter.append(fill);
      button.append(top, el("span", "map-trail-metric"), meter, detail);
      button.addEventListener("click", () => reveal(id));
      evidenceTrail.append(button);
      trailNodes.set(id, button);
    }
  }
  evidenceTrail.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const button = event.target.closest(".map-trail-step"),
      order = [...trailNodes],
      current = order.findIndex(([, node]) => node === button);
    if (current < 0) return;
    event.preventDefault();
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? order.length - 1
          : Math.max(
              0,
              Math.min(
                order.length - 1,
                current + (event.key === "ArrowRight" ? 1 : -1),
              ),
            );
    const [id, target] = order[next];
    target.focus();
    reveal(id);
  });
  function updateEvidenceTrail(order, positions) {
    const chain = new Set();
    for (
      let step = stepOf(map, selected);
      step;
      step = stepOf(map, step.parent)
    )
      chain.add(step.id);
    for (const { id } of order) {
      const step = stepOf(map, id),
        button = trailNodes.get(id);
      if (!button) continue;
      const flow = flowOf(step),
        saved = savedSnapshotIds.has(id),
        state = states.get(id) ?? (saved ? "saved" : ""),
        metric = button.querySelector(".map-trail-metric"),
        meter = button.querySelector(".map-trail-meter");
      button.dataset.state = state;
      button.classList.toggle("is-selected", selected === id);
      button.classList.toggle("is-in-path", chain.has(id));
      button.classList.toggle("is-compared", compared === id);
      if (selected === id) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      if (flow?.kind === "fit") {
        metric.textContent = `${saved ? "Saved · " : ""}${flow.used.toLocaleString()} / ${flow.total.toLocaleString()} fit rows`;
        meter.hidden = false;
        meter.firstElementChild.style.width = `${(100 * flow.used) / flow.total}%`;
      } else {
        metric.textContent =
          flow?.label ??
          (state === "error"
            ? "Stopped here"
            : state === "running"
              ? "Running"
              : state === "done"
                ? "Completed"
                : "Not run");
        meter.hidden = true;
      }
      const label = overviewLabel(step, positions.get(id), positions);
      button.querySelector(".sr-only").textContent = label;
      button.title = label;
      if (selected === id) {
        const left = button.offsetLeft,
          right = left + button.offsetWidth;
        if (left < evidenceTrail.scrollLeft) evidenceTrail.scrollLeft = left;
        else if (right > evidenceTrail.scrollLeft + evidenceTrail.clientWidth)
          evidenceTrail.scrollLeft = right - evidenceTrail.clientWidth;
      }
    }
  }
  function updateOverviewStatus() {
    const order = sequence(map).filter((entry) => !entry.guard),
      positions = new Map(order.map(({ id }, index) => [id, index + 1])),
      stepsById = new Map(map.steps.map((step) => [step.id, step])),
      done = order.filter(({ id }) => states.get(id) === "done").length,
      errors = order.filter(({ id }) => states.get(id) === "error").length,
      running = order.find(({ id }) => states.get(id) === "running"),
      current = stepsById.get(running?.id ?? selected);
    overviewSummary.textContent = `${done} of ${order.length} completed${errors ? `; ${errors} need attention` : ""}. ${running ? "Running" : "Selected"}: ${current ? describe(current) : "none"}.`;
    for (const [id, node] of overviewNodes) {
      const step = stepsById.get(id);
      node.dataset.state = states.get(id) ?? "";
      node.classList.toggle("is-compared", compared === id);
      node.setAttribute(
        "aria-label",
        overviewLabel(step, positions.get(id), positions),
      );
      if (selected === id) node.setAttribute("aria-current", "step");
      else node.removeAttribute("aria-current");
    }
    updateEvidenceTrail(order, positions);
  }
  function drawOverview() {
    const width = overview.clientWidth,
      height = overview.clientHeight;
    if (!width || !height || !canvasWidth || !canvasHeight) return;
    const unit = Math.min(
        (width - 20) / canvasWidth,
        (height - 16) / canvasHeight,
      ),
      graphWidth = canvasWidth * unit,
      graphHeight = canvasHeight * unit,
      x = (width - graphWidth) / 2,
      y = (height - graphHeight) / 2,
      center = (id) => {
        const card = cards.get(id);
        return {
          x: x + (card.offsetLeft + WIDTH / 2) * unit,
          y: y + (card.offsetTop + Math.min(card.offsetHeight / 2, 30)) * unit,
        };
      };
    overviewGeometry = {
      x,
      y,
      width: graphWidth,
      height: graphHeight,
      unit,
    };
    overviewLinks.replaceChildren();
    overviewLinks.setAttribute("viewBox", `0 0 ${width} ${height}`);
    overview
      .querySelectorAll(".map-overview-node")
      .forEach((node) => node.remove());
    overviewNodes.clear();
    for (const step of map.steps) {
      if (step.parent !== null) {
        const start = center(step.parent),
          end = center(step.id),
          line = document.createElementNS(SVG, "path");
        line.setAttribute("d", `M${start.x} ${start.y} L${end.x} ${end.y}`);
        line.setAttribute("class", "map-overview-link");
        overviewLinks.append(line);
      }
      const spot = center(step.id),
        node = el("button", "map-overview-node");
      node.type = "button";
      node.style.left = `${spot.x}px`;
      node.style.top = `${spot.y}px`;
      node.addEventListener("click", (event) => {
        event.stopPropagation();
        reveal(step.id);
      });
      overview.append(node);
      overviewNodes.set(step.id, node);
    }
    updateOverviewStatus();
    scheduleOverviewViewport();
  }
  function join() {
    for (const step of map.steps) {
      if (step.parent === null) continue;
      const from = cards.get(step.parent),
        to = cards.get(step.id),
        x1 = from.offsetLeft + WIDTH,
        y1 = from.offsetTop + Math.min(from.offsetHeight / 2, 30),
        x2 = to.offsetLeft,
        y2 = to.offsetTop + Math.min(to.offsetHeight / 2, 30),
        bend = Math.max(24, Math.abs(x2 - x1) / 2);
      const path = paths.get(step.id),
        [out, into] = [path.nextSibling, path.nextSibling.nextSibling];
      path.setAttribute(
        "d",
        `M${x1} ${y1} C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2 - 7} ${y2}`,
      );
      out.setAttribute("cx", x1);
      out.setAttribute("cy", y1);
      into.setAttribute("cx", x2 - 7);
      into.setAttribute("cy", y2);
    }
  }

  // ----- the do-files the map writes, beside it -----
  let written = new Map();
  function write(changed) {
    const before = written;
    written = new Map();
    code.textContent = "";
    for (const file of files(map)) {
      const block = el("div", "mapcode-file"),
        listing = el("pre", "mapcode-lines");
      block.append(el("h3", "mapcode-name", file.name));
      if (!file.lines.length)
        listing.append(el("span", "mapcode-empty", "(nothing yet)"));
      file.lines.forEach((line, k) => {
        const row = el("span", "mapcode-line"),
          key = `${file.name}\n${k}`;
        row.dataset.step = line.step;
        row.append(colour(line.text));
        written.set(key, line.text);
        // A line that is new or different from a moment ago is marked.
        if (changed && before.size && before.get(key) !== line.text)
          row.classList.add("is-changed");
        listing.append(row, "\n");
      });
      block.append(listing);
      code.append(block);
    }
    if (shown !== null) point(shown, true);
  }
  /** Lights the lines a card wrote, and the card a line belongs to. */
  function point(id, on) {
    shown = on ? id : selected;
    for (const row of code.querySelectorAll(".mapcode-line"))
      row.classList.toggle(
        "is-linked",
        shown !== null && Number(row.dataset.step) === shown,
      );
    for (const [key, item] of cards)
      item.classList.toggle("is-linked", shown !== null && key === shown);
    pointed(shown, shown !== null);
  }
  /**
   * After reveal() scrolls, whatever lands under a pointer that has not
   * moved receives enter and leave events, and would take the light from the
   * card just revealed. Hover counts again once the pointer itself moves.
   */
  let parked = false;
  document.addEventListener("pointermove", (event) => {
    if (event.movementX || event.movementY) parked = false;
  });
  const hover = (id, on) => {
    if (!parked) point(id, on);
  };
  /** Brings a card into view and lights it, from somewhere else. */
  function reveal(id) {
    const item = cards.get(id);
    if (!item) return;
    if (inspector.matches(":modal")) {
      select(id);
      inspectorContent.querySelector("h3")?.focus();
      return;
    }
    parked = true;
    point(id, true);
    select(id);
    if (matchMedia("(max-width: 600px)").matches && scale < 0.75) zoom(0.85);
    item.scrollIntoView({ block: "nearest", inline: "nearest" });
    item.classList.remove("is-found");
    void item.offsetWidth;
    item.classList.add("is-found");
  }
  code.addEventListener("click", (event) => {
    const row = event.target.closest(".mapcode-line");
    if (!row) return;
    const id = Number(row.dataset.step),
      item = cards.get(id);
    if (!item) return;
    point(id, true);
    select(id);
    item.scrollIntoView({ block: "center", inline: "center" });
    item.querySelector(".map-kind")?.focus();
  });

  // ----- the variable names, to put in a field -----
  function showNames(list) {
    known = list;
    names.textContent = "";
    for (const name of list) {
      const item = el("li"),
        button = el("button", "map-name", name);
      button.type = "button";
      button.title = `Put ${name} in the field you last used`;
      button.addEventListener("click", () => insert(name));
      item.append(button);
      names.append(item);
    }
    if (!list.length) names.append(el("li", "map-names-none", "none yet"));
  }
  /** The names in the dataset the first step loads, before anything runs. */
  function expected() {
    const dataset = rootOf(map).fields.dataset ?? "";
    return library[dataset]?.data.columns.map((column) => column.name) ?? [];
  }
  function insert(name) {
    const step = focused && stepOf(map, focused.id),
      control = step
        ? cards.get(step.id)?.querySelector(`[data-field="${focused.field}"]`)
        : null;
    if (!control || control.options || control.closest("[hidden]"))
      return false;
    const before = control.value;
    control.value =
      before && !/[\s(=]$/.test(before) ? `${before} ${name}` : before + name;
    control.dispatchEvent(new Event("input", { bubbles: true }));
    control.focus();
    return true;
  }

  // ----- one card -----
  function describe(step) {
    const position = sequence(map)
      .filter((entry) => !entry.guard)
      .findIndex((entry) => entry.id === step.id);
    return `step ${position + 1}, ${KINDS[step.kind].title}`;
  }
  function highlightComparison(id) {
    compared = id;
    for (const [key, item] of cards)
      item.classList.toggle("is-compared", key === id);
    updateOverviewStatus();
  }
  function select(id) {
    const step = stepOf(map, id);
    if (!step) return;
    selected = id;
    highlightComparison(null);
    point(id, true);
    const chain = new Set();
    for (let node = step; node; node = stepOf(map, node.parent))
      chain.add(node.id);
    for (const [key, item] of cards) {
      item.classList.toggle("is-selected", key === id);
      item.classList.toggle("is-in-path", chain.has(key));
    }
    for (const [key, path] of paths)
      path.classList.toggle("is-selected", chain.has(key));
    jump.value = String(id);
    updateOverviewStatus();
    inspectorContent.textContent = "";
    const title = el(
        "h3",
        "",
        `${describe(step)} · ${KINDS[step.kind].group ?? "Data"}`,
      ),
      status = savedSnapshotIds.has(id)
        ? "Saved fit snapshot · read-only"
        : states.get(id) || "Not run this visit",
      statusLine = el(
        "p",
        "map-inspector-status",
        `${status} · ${chain.size - 1} preceding step${chain.size === 2 ? "" : "s"} on this path`,
      ),
      command = el(
        "pre",
        "map-inspector-command",
        linesOf(step).join("\n") || "Complete this step to see its command.",
      ),
      relations = el("div", "map-inspector-relations"),
      parent = step.parent === null ? null : stepOf(map, step.parent),
      children = map.steps.filter((entry) => entry.parent === id);
    title.tabIndex = -1;
    inspectorContent.append(title, statusLine, command);
    if (parent) {
      const button = el("button", "", `← ${describe(parent)}`);
      button.type = "button";
      button.addEventListener("click", () => reveal(parent.id));
      relations.append(button);
    }
    for (const child of children) {
      const button = el("button", "", `${describe(child)} →`);
      button.type = "button";
      button.addEventListener("click", () => reveal(child.id));
      relations.append(button);
    }
    if (relations.childElementCount) inspectorContent.append(relations);
    const sourceLine = code.querySelector(`.mapcode-line[data-step="${id}"]`);
    if (sourceLine) {
      const button = el("button", "map-inspector-code", "Show in do-file ↓");
      button.type = "button";
      button.addEventListener("click", () => {
        closeInspector(false);
        point(id, true);
        sourceLine.tabIndex = -1;
        sourceLine.focus({ preventScroll: true });
        sourceLine.scrollIntoView({ block: "center", inline: "nearest" });
      });
      inspectorContent.append(button);
    }
    const result = results.get(id);
    if (result?.records.length) {
      const button = el(
        "button",
        "map-inspector-result",
        result.rc ? "View error output" : "View result",
      );
      button.type = "button";
      button.addEventListener("click", () => {
        closeInspector(false);
        const card = cards.get(id);
        openOutput(step, card, card.querySelector(".map-peek"));
      });
      inspectorContent.append(button);
    }
    const fit = fits.get(id);
    if (fit) showFitEvidence(id, fit);
  }
  const count = (value) => value.toLocaleString("en-US"),
    number = (value) =>
      value.toLocaleString("en-US", { maximumSignificantDigits: 4 });
  function sampleTrace(id, route, snapshot) {
    const trace = el("details", "map-sample-trace"),
      heading = el(
        "summary",
        "",
        `Audit sample exclusions · ${count(route.total - route.used)} rows`,
      ),
      content = el("div", "map-sample-trace-content"),
      note = el(
        "p",
        "map-sample-trace-note",
        "Each bar shows rows still eligible after that fit-time check. Select a stage to see the first excluded observation numbers.",
      ),
      list = el("ol");
    trace.append(heading);
    content.append(note);
    let remaining = route.total;
    for (const [removed, reason, stage] of route.stages) {
      remaining -= removed;
      const item = el("li"),
        button = el("button", "map-sample-stage"),
        label = el(
          "span",
          "map-sample-stage-label",
          `${count(removed)} removed · ${reason}`,
        ),
        left = el("strong", "", `${count(remaining)} remain`),
        rail = el("span", "map-sample-stage-rail"),
        survivor = el("span", "map-sample-stage-survivor"),
        detail = el("div", "map-sample-stage-detail");
      button.type = "button";
      button.setAttribute("aria-expanded", "false");
      detail.id = `map-sample-stage-${id}-${stage}`;
      button.setAttribute("aria-controls", detail.id);
      survivor.style.width = `${(100 * remaining) / route.total}%`;
      rail.setAttribute("aria-hidden", "true");
      rail.append(survivor);
      button.append(label, left, rail);
      detail.hidden = true;
      const held = snapshot?.stages.find((entry) => entry.stage === stage);
      if (held?.fitObservations.length) {
        detail.append(
          el(
            "p",
            "",
            `Fit-time observations: ${held.fitObservations.map(count).join(", ")}${held.total > held.fitObservations.length ? ` · first ${held.fitObservations.length} of ${count(held.total)}` : ""}.`,
          ),
        );
      } else
        detail.append(
          el(
            "p",
            "",
            "Exact excluded observation numbers were unavailable when this model ran.",
          ),
        );
      button.addEventListener("click", () => {
        detail.hidden = !detail.hidden;
        button.setAttribute("aria-expanded", String(!detail.hidden));
      });
      item.append(button, detail);
      list.append(item);
    }
    if (!route.stages.length)
      content.append(
        el("p", "map-sample-trace-all", "All source rows entered this fit."),
      );
    else content.append(list);
    content.append(
      el(
        "p",
        "map-sample-trace-caution",
        "Observation numbers refer to the data at fit time. This trace does not borrow from later models; editing an upstream Map step retires it until rerun.",
      ),
    );
    trace.append(content);
    return trace;
  }
  function showFitEvidence(id, fit) {
    const saved = savedSnapshotIds.has(id);
    const section = el("section", "map-fit-evidence"),
      heading = el("h4", "", saved ? "Saved fit evidence" : "Fit evidence"),
      identity = el(
        "p",
        "map-fit-identity",
        `${fit.command || "Model"} · ${fit.outcome || "outcome unavailable"} · N ${fit.observations ?? "unavailable"}`,
      );
    section.append(heading, identity);
    if (saved)
      section.append(
        el(
          "p",
          "map-fit-saved-note",
          `Recorded with Econometrics Kit ${savedSnapshotMeta.engineVersion} on ${new Date(savedSnapshotMeta.capturedAt).toLocaleString()}. This is a read-only summary from the project ZIP, not a live estimate. Run the Map to recreate fit-time row details.`,
        ),
      );
    const route = sampleRoute(fit);
    if (route) {
      const sample = el("div", "map-fit-sample"),
        label = el(
          "strong",
          "",
          `${count(route.used)} of ${count(route.total)} source rows used at fit`,
        ),
        meter = el("meter");
      meter.min = 0;
      meter.max = route.total;
      meter.value = route.used;
      meter.setAttribute("aria-label", "Source rows used in this fit");
      sample.append(label, meter);
      section.append(sample);
    } else
      section.append(
        el(
          "p",
          "map-fit-unavailable",
          "Fit-time sample route unavailable for this estimator.",
        ),
      );
    const inference = el("p", "map-fit-inference");
    inference.textContent = `${fit.covariance || "Covariance unavailable"}${fit.clusters !== null ? ` · ${count(fit.clusters)} clusters` : ""}${fit.reference ? ` · ${fit.reference} reference` : ""}${fit.weight ? ` · ${fit.weight} weights` : ""}`;
    section.append(inference);
    for (const message of fit.warnings ?? [])
      section.append(el("p", "map-fit-warning", message));
    if (saved && fit.warningCount > fit.warnings.length)
      section.append(
        el(
          "p",
          "map-fit-saved-note",
          `This snapshot keeps the first ${fit.warnings.length} of ${fit.warningCount} model warnings. See the saved Results log or rerun for the rest.`,
        ),
      );
    if (route) section.append(sampleTrace(id, route, fitRows.get(id)));
    const fitSnapshot = fitRows.get(id);
    if (fitSnapshot?.hasDiagnostic) {
      const details = el("details", "map-fit-diagnostics"),
        summary = el("summary", "", "Explore fit-time observation diagnostics"),
        content = el("div", "map-fit-diagnostic-content");
      details.append(summary, content);
      details.addEventListener("toggle", async () => {
        if (!details.open) return;
        const fitObservation = Number(details.dataset.fitObservation) || null;
        content.textContent = "Preparing the fit-time plot…";
        try {
          const data = await diagnosticRows({
            token: fitSnapshot.token,
            fitObservation,
          });
          if (!details.isConnected || !details.open) return;
          const panel = fit.fit?.panelEstimator,
            binary = ["logit", "probit"].includes(fit.estimator),
            countModel = fit.estimator === "poisson",
            note = el(
              "p",
              "console-diagnostic-note",
              `${count(data.points.length)} of ${count(data.total)} fitted source rows plotted. Axes use all fitted rows. Points are fixed at fit time; dot size does not encode weights.${panel ? " Panel fitted values include the estimated panel effect." : ""}${binary ? " Fitted values are predicted probabilities." : ""}${countModel ? " Fitted values are predicted mean counts." : ""}`,
            ),
            figure = el("div", "console-diagnostic-figure");
          content.replaceChildren(note, figure);
          mountDiagnosticPlot(figure, data, {
            modelName: describe(stepOf(map, id)),
            outcome: fit.outcome,
            fittedLabel: panel
              ? "Conditional fitted value (xbu)"
              : binary
                ? "Predicted probability"
                : countModel
                  ? "Predicted mean count"
                  : "Fitted value",
            residualLabel: panel
              ? "Observation residual (e)"
              : binary || countModel
                ? "Outcome minus prediction"
                : "Residual",
            initialFitObservation: fitObservation,
            inspect: (at) => diagnosticPoint({ token: fitSnapshot.token, at }),
            openRow: (observation) => {
              closeInspector(false);
              openRow(observation);
            },
            download: downloadDiagnostic,
          });
        } catch (error) {
          if (details.isConnected && details.open)
            content.textContent = error.message;
        }
      });
      section.append(details);
    }
    const rows = (fit.coefficients ?? []).filter(
      (row) => row.status === "estimated" && Number.isFinite(row.estimate),
    );
    if (rows.length) {
      const details = el("details", "map-fit-coefficients"),
        summary = el(
          "summary",
          "",
          `${rows.length} estimated coefficients · see intervals`,
        ),
        list = el("ul"),
        shown = rows.slice(0, 8),
        bounds = shown.flatMap((row) =>
          row.interval
            ? [row.interval.lower, row.interval.upper]
            : [row.estimate],
        ),
        lower = Math.min(0, ...bounds),
        upper = Math.max(0, ...bounds),
        span = upper - lower || 1,
        place = (value) => `${(100 * (value - lower)) / span}%`;
      for (const row of shown) {
        const item = el("li"),
          term = el("strong", "", row.term),
          values = el(
            "span",
            "",
            `${number(row.estimate)}${row.interval ? ` [${number(row.interval.lower)}, ${number(row.interval.upper)}]` : " · interval unavailable"}`,
          );
        item.append(term, values);
        if (row.interval) {
          const track = el("span", "map-fit-interval"),
            zero = el("span", "map-fit-zero"),
            bar = el("span", "map-fit-bar"),
            point = el("span", "map-fit-point");
          zero.style.left = place(0);
          bar.style.left = place(row.interval.lower);
          bar.style.width = `${(100 * (row.interval.upper - row.interval.lower)) / span}%`;
          point.style.left = place(row.estimate);
          track.setAttribute("aria-hidden", "true");
          track.append(zero, bar, point);
          item.append(track);
        }
        list.append(item);
      }
      if (rows.length > shown.length)
        list.append(
          el(
            "li",
            "",
            `${rows.length - shown.length} more coefficients in the model output.`,
          ),
        );
      details.append(summary, list);
      section.append(details);
    }
    if (saved && fit.coefficientCount > fit.coefficients.length)
      section.append(
        el(
          "p",
          "map-fit-saved-note",
          `This snapshot keeps the first ${fit.coefficients.length} of ${fit.coefficientCount} coefficient rows. See the saved Results log or rerun for the complete model.`,
        ),
      );
    const alternatives = [...fits].filter(([other]) => other !== id);
    if (alternatives.length) {
      const compare = el("div", "map-fit-compare"),
        label = el("label", "", "Compare with map fit"),
        chooser = el("select"),
        report = el("div", "map-fit-comparison");
      chooser.id = `map-compare-${id}`;
      label.htmlFor = chooser.id;
      for (const [other] of alternatives) {
        const step = stepOf(map, other);
        if (step)
          chooser.append(
            new Option(`${describe(step)} · step ${other}`, other),
          );
      }
      let compareSerial = 0;
      const update = async () => {
        const otherId = Number(chooser.value),
          other = fits.get(otherId),
          comparison = compareMapFits(fit, other);
        highlightComparison(other ? otherId : null);
        const serial = ++compareSerial;
        report.replaceChildren();
        if (!comparison) return;
        const leftToken = fitRows.get(id)?.token,
          rightToken = fitRows.get(otherId)?.token;
        let changed = null;
        if (leftToken && rightToken) {
          try {
            changed = await compareSamples({ leftToken, rightToken });
          } catch {
            // The count summary remains useful if the worker was restarted.
          }
        }
        if (serial !== compareSerial || !report.isConnected) return;
        const overlap = changed
          ? {
              shared: changed.shared,
              onlyLeft: changed.onlyLeft.total,
              onlyRight: changed.onlyRight.total,
            }
          : comparison.overlap;
        if (overlap) {
          const { shared, onlyLeft, onlyRight } = overlap;
          if (
            comparison.overlap &&
            (comparison.overlap.shared !== shared ||
              comparison.overlap.onlyLeft !== onlyLeft ||
              comparison.overlap.onlyRight !== onlyRight)
          ) {
            report.append(
              el("p", "map-fit-warning", "The sample records disagree."),
            );
            return;
          }
          report.append(
            el(
              "p",
              "",
              `${count(shared)} shared source rows · ${count(onlyLeft)} only in this fit · ${count(onlyRight)} only in the other fit.`,
            ),
          );
          const union = shared + onlyLeft + onlyRight;
          if (union) {
            const bar = el("div", "map-sample-overlap-bar");
            bar.setAttribute("role", "img");
            bar.setAttribute(
              "aria-label",
              `${count(onlyLeft)} only in this fit, ${count(shared)} shared, ${count(onlyRight)} only in the other fit`,
            );
            for (const [part, value] of [
              ["left", onlyLeft],
              ["shared", shared],
              ["right", onlyRight],
            ]) {
              const segment = el("span", `map-sample-overlap-${part}`);
              segment.style.width = `${(100 * value) / union}%`;
              bar.append(segment);
            }
            report.append(bar);
          }
          if (changed) {
            const details = el("details", "map-sample-differences"),
              summary = el("summary", "", "Inspect changed observations");
            details.append(summary);
            for (const [side, difference] of [
              ["This fit only", changed.onlyLeft],
              ["Other fit only", changed.onlyRight],
            ]) {
              const group = el("div", "map-sample-difference-group");
              group.append(
                el("h5", "", `${side} · ${count(difference.total)}`),
              );
              if (difference.total) {
                const list = el("ol");
                for (const row of difference.rows) {
                  const item = el(
                    "li",
                    "",
                    `Fit-time observation ${count(row.fitObservation)} · ${row.reason}`,
                  );
                  const target = side === "This fit only" ? id : otherId;
                  if (fitRows.get(target)?.hasDiagnostic) {
                    const inspect = el(
                      "button",
                      "map-fit-inspect-row",
                      "Inspect residual",
                    );
                    inspect.type = "button";
                    inspect.addEventListener("click", () => {
                      reveal(target);
                      const plot = inspectorContent.querySelector(
                        ".map-fit-diagnostics",
                      );
                      if (plot) {
                        plot.dataset.fitObservation = String(
                          row.fitObservation,
                        );
                        plot.open = true;
                      }
                    });
                    item.append(" ", inspect);
                  }
                  list.append(item);
                }
                group.append(list);
                if (difference.total > difference.rows.length)
                  group.append(
                    el(
                      "p",
                      "",
                      `Showing first ${count(difference.rows.length)} of ${count(difference.total)}.`,
                    ),
                  );
              }
              details.append(group);
            }
            report.append(details);
          } else if (leftToken && rightToken) {
            report.append(
              el(
                "p",
                "map-fit-caution",
                "Fit-time observation details are unavailable. Rerun the Map to recover them.",
              ),
            );
          }
        } else {
          const here = sampleRoute(fit),
            there = sampleRoute(other);
          report.append(
            el(
              "p",
              "",
              here && there
                ? `Rows used at fit: ${count(here.used)} here; ${count(there.used)} in the other fit. Individual overlap is unavailable.`
                : `Reported N: ${fit.observations ?? "unavailable"} here; ${other.observations ?? "unavailable"} in the other fit. Individual overlap is unavailable.`,
            ),
          );
        }
        const sampleMessage = changed
          ? changed.onlyLeft.total || changed.onlyRight.total
            ? "The fitted samples differ. A coefficient change may reflect both the specification and which rows were used."
            : "These fits use the same source rows. Compare the specification, weights, and estimator when reading coefficient changes."
          : "The fit counts alone cannot establish whether the same observations were used. Rerun the Map for an exact sample comparison.";
        report.append(el("p", "map-comparison-sample-note", sampleMessage));
        const assumptions = el("div", "map-comparison-assumptions");
        for (const [side, model] of [
          ["This fit", fit],
          ["Other fit", other],
        ]) {
          const item = el("div");
          item.append(
            el("strong", "", side),
            el(
              "span",
              "",
              `${model.estimator || model.command || "Estimator unavailable"} · ${model.covariance || "covariance unavailable"}${model.clusters !== null ? ` · ${count(model.clusters)} clusters` : ""}${model.reference ? ` · ${model.reference} reference` : ""}${model.weight ? ` · ${model.weight} weights` : ""}`,
            ),
          );
          assumptions.append(item);
        }
        report.append(assumptions);
        if (comparison.inferenceChanged)
          report.append(
            el(
              "p",
              "map-fit-warning",
              "Inference settings differ. Compare intervals under each fit's own covariance assumptions.",
            ),
          );
        if (comparison.fitMeasures.length) {
          const measures = el("div", "map-comparison-measures"),
            heading = el("h5", "", "Fit measures"),
            list = el("dl");
          for (const metric of comparison.fitMeasures) {
            const item = el("div");
            item.append(
              el("dt", "", metric.label),
              el(
                "dd",
                "",
                `${number(metric.left)} here · ${number(metric.right)} other`,
              ),
            );
            list.append(item);
          }
          measures.append(heading, list);
          report.append(measures);
        }
        if (comparison.comparableScale && comparison.coefficientRows.length) {
          const board = el("section", "map-comparison-board"),
            heading = el("h5", "", "Coefficient estimates and intervals"),
            legend = el(
              "p",
              "map-comparison-legend",
              "● This fit   ◆ Other fit · Each term has its own horizontal scale; lines are the intervals reported by each model.",
            );
          board.append(heading, legend);
          for (const row of comparison.coefficientRows.slice(0, 12)) {
            const item = el("div", "map-comparison-term"),
              bounds = [
                0,
                row.left.estimate,
                row.right.estimate,
                row.left.interval?.lower,
                row.left.interval?.upper,
                row.right.interval?.lower,
                row.right.interval?.upper,
              ].filter(Number.isFinite),
              minimum = Math.min(...bounds),
              maximum = Math.max(...bounds),
              padding = (maximum - minimum || 1) * 0.07,
              lower = minimum - padding,
              span = maximum - minimum + 2 * padding,
              place = (value) => `${(100 * (value - lower)) / span}%`,
              chart = el("div", "map-comparison-chart");
            chart.setAttribute("aria-hidden", "true");
            const zero = el("span", "map-comparison-zero");
            zero.style.left = place(0);
            chart.append(zero);
            for (const [side, estimate] of [
              ["left", row.left],
              ["right", row.right],
            ]) {
              const track = el(
                  "span",
                  `map-comparison-track map-comparison-${side}`,
                ),
                point = el("span", "map-comparison-point");
              point.style.left = place(estimate.estimate);
              if (estimate.interval) {
                const interval = el("span", "map-comparison-interval");
                interval.style.left = place(estimate.interval.lower);
                interval.style.width = `${(100 * (estimate.interval.upper - estimate.interval.lower)) / span}%`;
                track.append(interval);
              }
              track.append(point);
              chart.append(track);
            }
            const label = (side, estimate) =>
              `${side}: ${number(estimate.estimate)}${estimate.interval ? ` [${number(estimate.interval.lower)}, ${number(estimate.interval.upper)}]` : " · interval unavailable"}`;
            item.append(
              el("strong", "", row.term),
              chart,
              el("span", "map-comparison-value", label("This fit", row.left)),
              el("span", "map-comparison-value", label("Other fit", row.right)),
            );
            board.append(item);
          }
          if (comparison.coefficientRows.length > 12)
            board.append(
              el(
                "p",
                "map-fit-caution",
                `Showing 12 of ${count(comparison.coefficientRows.length)} shared estimated terms. See Results for the full models.`,
              ),
            );
          report.append(board);
        } else
          report.append(
            el(
              "p",
              "map-fit-caution",
              "No shared estimated coefficients on the same outcome scale are available to compare.",
            ),
          );
      };
      chooser.addEventListener("change", update);
      compare.append(label, chooser, report);
      section.append(compare);
      // A saved snapshot has no worker tokens, so its comparison resolves
      // synchronously. Attach the report before checking isConnected.
      queueMicrotask(() => void update());
    }
    if (!saved) {
      const fullAudit = el(
        "button",
        "map-fit-full-audit",
        "Open current and stored models ↓",
      );
      fullAudit.type = "button";
      fullAudit.addEventListener("click", () => {
        closeInspector(false);
        openModels();
      });
      section.append(fullAudit);
    }
    inspectorContent.append(section);
  }
  jump.addEventListener("change", () => reveal(Number(jump.value)));
  function refresh(step) {
    const card = cards.get(step.id),
      kind = KINDS[step.kind],
      lines = kind.file
        ? complete(step)
          ? [`do "${kind.file(step.fields)}"`]
          : []
        : linesOf(step);
    card.querySelector(".map-code").textContent = lines.length
      ? lines.join("\n")
      : "Fill in the fields above.";
    card.dataset.complete = String(complete(step));
    card.querySelector(".map-run").disabled = busy || !complete(step);
    card.shut();
    diagram(step, card);
    outcome(step, card);
  }
  // A model is also drawn as its variables with arrows to the outcome.
  function diagram(step, card) {
    const holder = card.querySelector(".map-paths");
    if (!holder) return;
    holder.textContent = "";
    const fields = step.fields,
      target = String(fields.outcome ?? "").trim(),
      endogenous =
        fields.command === "ivregress 2sls"
          ? String(fields.extra ?? "").split("=")[0]
          : "",
      terms = `${fields.predictors ?? ""} ${endogenous}`
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 8);
    holder.hidden = !target || !terms.length;
    if (holder.hidden) return;
    const from = el("span", "map-from");
    for (const term of terms) {
      const pill = el("span", "map-pill", term),
        estimate = step.estimates?.[term];
      if (estimate !== undefined) {
        pill.append(el("span", "map-estimate", estimate));
        pill.title = `Coefficient on ${term}: ${estimate}`;
      }
      from.append(pill);
    }
    holder.append(
      from,
      el("span", "map-arrow"),
      el("span", "map-pill map-outcome", target),
    );
  }
  // What the step printed when it last ran: an error on the card itself,
  // and the whole output behind a button.
  function flowOf(step) {
    if (savedSnapshotIds.has(step.id)) {
      const saved = rowFlow({ fit: fits.get(step.id) });
      return saved
        ? { ...saved, label: `Saved fit · ${saved.label}` }
        : { kind: "rows", label: "Saved fit · inspect the read-only summary" };
    }
    const result = results.get(step.id);
    if (states.get(step.id) !== "done" || result?.rc !== 0) return null;
    return rowFlow({
      fit: fits.get(step.id),
      observations: result.observations,
      parentObservations: results.get(step.parent)?.observations,
      root: step.parent === null,
    });
  }
  function outcome(step, card) {
    const result = results.get(step.id),
      peek = card.querySelector(".map-peek"),
      problem = card.querySelector(".map-problem"),
      flow = card.querySelector(".map-row-flow"),
      account = flowOf(step);
    flow.hidden = !account;
    flow.textContent = "";
    if (account) {
      flow.dataset.kind = account.kind;
      flow.dataset.snapshot = String(savedSnapshotIds.has(step.id));
      flow.append(el("span", "map-row-flow-label", account.label));
      if (account.kind === "fit") {
        const track = el("span", "map-row-flow-track");
        track.setAttribute("aria-hidden", "true");
        const fill = el("span", "map-row-flow-fill");
        fill.style.width = `${(account.used / account.total) * 100}%`;
        track.append(fill);
        flow.append(track);
      }
    }
    problem.hidden = !result?.rc;
    problem.textContent = result?.rc
      ? result.records
          .at(-1)
          .lines.filter((line) => line.trim())
          .slice(0, 3)
          .join(" ")
      : "";
    peek.hidden = !result || !result.records.length;
  }
  function closeOutput() {
    for (const panel of steps.querySelectorAll(".map-output")) panel.remove();
    for (const button of steps.querySelectorAll(".map-peek"))
      button.setAttribute("aria-expanded", "false");
    arrange();
  }
  function openOutput(step, card, button) {
    const already = card.querySelector(".map-output");
    closeOutput();
    if (already) return;
    const result = results.get(step.id);
    if (!result) return;
    const panel = el("div", "map-output"),
      close = el("button", "map-output-close", "Close"),
      log = el("pre", "map-output-log");
    close.type = "button";
    close.addEventListener("click", () => {
      closeOutput();
      button.focus();
    });
    panel.tabIndex = 0;
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", `What ${describe(step)} printed`);
    for (const record of result.records) log.append(render(record));
    panel.append(close, log);
    card.append(panel);
    button.setAttribute("aria-expanded", "true");
    arrange();
    panel.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  function card(step) {
    const kind = KINDS[step.kind],
      item = el("li", "map-step"),
      head = el("div", "map-head"),
      title = el("button", "map-kind", kind.title),
      label = describe(step);
    title.type = "button";
    item.dataset.kind = step.kind;
    item.dataset.state = states.get(step.id) ?? "";
    item.setAttribute("aria-label", label);
    // A card shows its title and its command. Selecting the title opens
    // the card: its fields, and what can be done with it.
    const form = el("div", "map-fields"),
      shut = () => {
        const visible = open.has(step.id) || !complete(step);
        form.hidden = !visible;
        item.classList.toggle("is-open", visible);
        title.setAttribute("aria-expanded", String(visible));
      };
    title.addEventListener("click", () => {
      if (item.dataset.dragged) return;
      select(step.id);
      if (open.has(step.id)) open.delete(step.id);
      else open.add(step.id);
      shut();
      arrange();
      if (!form.hidden) form.querySelector("input, select, textarea")?.focus();
    });
    item.shut = shut;
    head.append(title, el("span", "map-state"));
    item.append(head);
    drag(head, step, item);
    item.addEventListener("pointerenter", () => hover(step.id, true));
    item.addEventListener("pointerleave", () => hover(step.id, false));
    item.addEventListener("focusin", () => point(step.id, true));
    item.addEventListener("click", () => select(step.id));

    for (const field of fieldsOf(step)) {
      const wrap = el("label", "map-field"),
        caption = el("span", "", field.label);
      let control;
      if (field.type === "dataset") {
        control = el("select");
        control.append(new Option("no data (start empty)", ""));
        const site = el("optgroup");
        site.label = "This site's datasets";
        for (const entry of Object.values(library))
          site.append(new Option(`${entry.id}: ${entry.title}`, entry.id));
        control.append(site);
        // Do-files and formats.xpf (value labels for import sasxport5) are
        // not datasets.
        const own = uploads().filter((name) => !/\.(do|xpf)$/i.test(name));
        // A file named by a saved map is offered even before it is added
        // again, so that the choice is not silently changed.
        const wanted = fileOf(step.fields.dataset ?? "");
        if (wanted && !own.includes(wanted)) own.push(wanted);
        if (own.length) {
          const mine = el("optgroup");
          mine.label = "Your files";
          for (const name of own) mine.append(new Option(name, `file:${name}`));
          control.append(mine);
        }
      } else if (field.options) {
        control = el("select");
        for (const option of field.options) control.append(new Option(option));
      } else if (field.type === "lines") {
        control = el("textarea");
        control.rows = 3;
      } else {
        control = el("input");
        control.type = "text";
      }
      if (!control.options) {
        control.placeholder = field.placeholder ?? "";
        control.spellcheck = false;
        control.autocapitalize = "off";
        control.autocomplete = "off";
      }
      control.value = step.fields[field.id] ?? "";
      control.dataset.field = field.id;
      control.addEventListener("focus", () => {
        focused = { id: step.id, field: field.id };
      });
      control.addEventListener(control.options ? "change" : "input", () => {
        step.fields[field.id] = control.value;
        open.add(step.id);
        invalidate(step.id);
        save();
        // A choice can change which fields apply, so the map is drawn again.
        if (control.options) {
          draw({ id: step.id, field: field.id }, true);
          if (field.type === "dataset") showNames(expected());
        } else {
          refresh(step);
          arrange();
          write(true);
        }
      });
      wrap.append(caption, control);
      form.append(wrap);
    }
    const foot = el("div", "map-foot"),
      go = el("button", "map-run", "Run to here"),
      peek = el("button", "map-peek", "Result"),
      inspect = el("button", "map-inspect", "Inspect"),
      more = el("select", "map-add");
    go.type = "button";
    go.addEventListener("click", () => start(pathTo(map, step.id)));
    peek.type = "button";
    peek.hidden = true;
    peek.setAttribute("aria-expanded", "false");
    peek.addEventListener("click", () => openOutput(step, item, peek));
    inspect.type = "button";
    inspect.setAttribute("aria-label", `Inspect ${label}`);
    inspect.addEventListener("click", (event) => {
      event.stopPropagation();
      select(step.id);
      if (phone.matches) {
        inspectorOpener = inspect;
        if (!inspector.open) inspector.showModal();
        inspectorClose.focus();
      }
    });
    more.setAttribute("aria-label", `Add a step after ${label}`);
    more.append(new Option("+ Step", ""));
    for (const group of GROUPS) {
      const section = el("optgroup");
      section.label = group;
      for (const [id, next] of Object.entries(KINDS)) {
        if (id === "data" || next.group !== group) continue;
        if (next.needsModel && !followsModel(map, step.id)) continue;
        section.append(new Option(`${next.title}: ${next.hint}`, id));
      }
      if (section.children.length) more.append(section);
    }
    more.addEventListener("change", () => {
      if (!more.value) return;
      const added = addStep(map, step.id, more.value);
      fresh = new Set([added.id]);
      open.add(added.id);
      save();
      draw({ id: added.id }, true);
    });
    foot.append(go, more);
    if (step.parent !== null) {
      const remove = el("button", "map-remove", "Remove");
      remove.type = "button";
      remove.title = "Remove this step and the steps after it";
      remove.addEventListener("click", () => {
        invalidate(step.id);
        removeStep(map, step.id);
        save();
        draw(undefined, true);
      });
      foot.append(remove);
    }
    form.append(foot);
    item.append(form);
    if (kind.model) item.append(el("div", "map-paths"));
    item.append(el("code", "map-code"));
    const flow = el("div", "map-row-flow");
    flow.hidden = true;
    item.append(flow);
    const problem = el("p", "map-problem");
    problem.hidden = true;
    const actions = el("div", "map-step-actions");
    actions.append(inspect, peek);
    item.append(problem, actions);
    return item;
  }
  function invalidate(id) {
    const affected = new Set([id]);
    let added;
    do {
      added = false;
      for (const step of map.steps)
        if (affected.has(step.parent) && !affected.has(step.id)) {
          affected.add(step.id);
          added = true;
        }
    } while (added);
    for (const key of affected) {
      const step = stepOf(map, key);
      if (step) delete step.estimates;
      results.delete(key);
      fits.delete(key);
      savedSnapshotIds.delete(key);
      const token = fitRows.get(key)?.token;
      if (token) void forgetSample({ token }).catch(() => {});
      fitRows.delete(key);
      states.delete(key);
      const item = cards.get(key);
      if (item && step) {
        item.dataset.state = "";
        outcome(step, item);
        diagram(step, item);
      }
    }
    updateOverviewStatus();
    if (selected !== null && (affected.has(selected) || affected.has(compared)))
      select(selected);
  }
  function drag(handle, step, item) {
    handle.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      const startX = item.offsetLeft,
        startY = item.offsetTop;
      let moved = false;
      const move = (e) => {
        const x = Math.max(0, startX + (e.clientX - event.clientX) / scale),
          y = Math.max(0, startY + (e.clientY - event.clientY) / scale);
        if (!moved && Math.hypot(x - item.offsetLeft, y - item.offsetTop) < 5)
          return;
        moved = true;
        item.classList.add("is-dragged");
        item.style.left = `${x}px`;
        item.style.top = `${y}px`;
        join();
      };
      const end = () => {
        document.removeEventListener("pointermove", move);
        document.removeEventListener("pointerup", end);
        document.removeEventListener("pointercancel", end);
        item.classList.remove("is-dragged");
        if (!moved) return;
        // The click that ends a drag does not also open the card.
        item.dataset.dragged = "true";
        setTimeout(() => delete item.dataset.dragged, 0);
        step.x = item.offsetLeft;
        step.y = item.offsetTop;
        save();
        arrange();
      };
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", end);
      document.addEventListener("pointercancel", end);
    });
  }

  // ----- the whole map -----
  function draw(focus, changed = false) {
    compared = null;
    steps.textContent = "";
    links.textContent = "";
    overviewLinks.replaceChildren();
    overview
      .querySelectorAll(".map-overview-node")
      .forEach((node) => node.remove());
    overviewNodes.clear();
    overviewGeometry = null;
    cards.clear();
    paths.clear();
    // Cards go in the order they run, which is the order they are read in.
    const order = sequence(map).filter((entry) => !entry.guard);
    jump.textContent = "";
    for (const { id } of order) {
      const step = stepOf(map, id),
        item = card(step);
      jump.append(new Option(describe(step), String(id)));
      if (fresh.has(id)) item.classList.add("is-new");
      cards.set(id, item);
      steps.append(item);
      if (step.parent !== null) {
        const path = document.createElementNS(SVG, "path");
        path.setAttribute("class", "map-link");
        path.dataset.state = states.get(id) ?? "";
        if (fresh.has(id)) path.classList.add("is-new");
        paths.set(id, path);
        // A join has an end on each card it ties together.
        const join = document.createElementNS(SVG, "g");
        join.append(path);
        for (const r of [2.5, 3.5]) {
          const port = document.createElementNS(SVG, "circle");
          port.setAttribute("class", "map-port");
          port.setAttribute("r", r);
          join.append(port);
        }
        links.append(join);
      }
      refresh(step);
    }
    drawEvidenceTrail(order);
    if (fresh.size)
      // A new link is drawn in once; after that its dashes would leave gaps.
      setTimeout(() => {
        for (const node of [...cards.values(), ...paths.values()])
          node.classList.remove("is-new");
      }, 700);
    fresh = new Set();
    arrange();
    write(changed);
    if (selected !== null && stepOf(map, selected)) select(selected);
    else if (order.length) select(order[0].id);
    if (!known.length) showNames(expected());
    if (focus) {
      const target = cards
        .get(focus.id)
        ?.querySelector(
          focus.field ? `[data-field="${focus.field}"]` : "input, select",
        );
      target?.focus({ preventScroll: false });
    }
  }
  function mark(id, state, result, guard = false) {
    states.set(id, state);
    if (result) {
      // Guard commands (preserve, restore) share the card of their branch.
      const before = results.get(id);
      results.set(id, {
        rc: result.rc,
        records: [...(before?.records ?? []), ...result.output],
        observations: guard
          ? before?.observations
          : state === "done" &&
              Number.isSafeInteger(result.memory?.observations) &&
              result.memory.observations >= 0
            ? result.memory.observations
            : null,
      });
      if (!guard && state === "done" && KINDS[stepOf(map, id)?.kind]?.model) {
        const fit = fitFromMemory(
          result.memory,
          stepOf(map, id)?.fields.command ?? "",
        );
        if (fit) fits.set(id, fit);
      }
    }
    const item = cards.get(id);
    if (item) {
      item.dataset.state = state;
      const step = stepOf(map, id);
      if (step) outcome(step, item);
    }
    const path = paths.get(id);
    if (path) path.dataset.state = state;
    updateOverviewStatus();
    if (selected === id) select(id);
    if (state === "running")
      item?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  async function captureFitRows(id, memory) {
    if (!fits.has(id)) return;
    const models = memory?.modelAudit?.models;
    if (!Array.isArray(models)) return;
    const modelIndex = models.findLastIndex(({ name }) =>
      /^Current(?: \(unstored\))?$/.test(name),
    );
    if (modelIndex < 0) return;
    const modelName = models[modelIndex].name;
    try {
      const snapshot = await captureSample({
        modelIndex,
        modelName,
        limit: 12,
      });
      const route = sampleRoute(fits.get(id));
      if (
        snapshot &&
        route &&
        snapshot.total === route.total &&
        snapshot.used === route.used &&
        snapshot.stages.length === route.stages.length &&
        snapshot.stages.every(
          ({ stage, reason, total, fitObservations }) =>
            route.stages.some(
              ([expected, label, code]) =>
                code === stage && label === reason && expected === total,
            ) &&
            fitObservations.every(
              (observation) =>
                Number.isSafeInteger(observation) &&
                observation >= 1 &&
                observation <= route.total,
            ),
        )
      )
        fitRows.set(id, snapshot);
    } catch {
      // The fit remains valid even if its optional row-level trace cannot
      // be captured. Keep the count route and explain the missing detail.
    }
    if (selected === id) select(id);
  }
  async function start(entries) {
    if (busy) return;
    busy = true;
    try {
      closeOutput();
      await clearSamples().catch(() => {});
      states.clear();
      results.clear();
      fits.clear();
      savedSnapshotIds.clear();
      savedSnapshotMeta = null;
      fitRows.clear();
      for (const step of map.steps) mark(step.id, "");
      await run(
        entries.filter((entry) => entry.lines.length),
        mark,
      );
      arrange();
    } finally {
      busy = false;
    }
  }
  window.addEventListener("resize", arrange);

  for (const entry of STARTERS)
    starter.append(new Option(entry.title, entry.id));
  starter.addEventListener("change", () => {
    const chosen = STARTERS.find((entry) => entry.id === starter.value);
    starter.value = "";
    if (!chosen) return;
    map = build(chosen.tree);
    selected = null;
    laidOut = false;
    storedView = null;
    states.clear();
    results.clear();
    fits.clear();
    savedSnapshotIds.clear();
    savedSnapshotMeta = null;
    fitRows.clear();
    open.clear();
    fresh = new Set(map.steps.map((step) => step.id));
    save();
    showNames(expected());
    draw();
  });

  return {
    draw,
    captureFitRows,
    snapshot: () => restore(map),
    evidence: () => portableMapFits(map, fits, states),
    load: replaceMap,
    hasPrevious: () => !!previousMap,
    previousDurable: () => previousDurable,
    restorePrevious() {
      if (!previousMap) return false;
      return replaceMap(previousMap);
    },
    /** Whether hover may move the light, as in hover() above. */
    hovering: () => !parked,
    files: () =>
      files(map).map((file) => ({
        name: file.name,
        text: file.lines.map((line) => line.text).join("\n") + "\n",
      })),
    runAll: () => start(sequence(map)),
    tidy() {
      for (const step of map.steps) {
        delete step.x;
        delete step.y;
      }
      save();
      arrange();
    },
    setBusy(running) {
      busy = running;
      for (const step of map.steps) {
        const button = cards.get(step.id)?.querySelector(".map-run");
        if (button) button.disabled = running || !complete(step);
      }
    },
    setNames: (list) => showNames(list.length ? list : expected()),
    /** The plain variable names of a model step, for reading coefficients. */
    termsOf(id) {
      const step = stepOf(map, id);
      if (!step || !KINDS[step.kind].model) return [];
      const endogenous =
        step.fields.command === "ivregress 2sls"
          ? String(step.fields.extra ?? "").split("=")[0]
          : "";
      return `${step.fields.predictors ?? ""} ${endogenous}`
        .trim()
        .split(/\s+/)
        .filter((term) => /^[A-Za-z_]\w*$/.test(term))
        .slice(0, 8);
    },
    setEstimates(id, estimates) {
      const step = stepOf(map, id);
      if (!step) return;
      step.estimates = estimates;
      const item = cards.get(id);
      if (item) {
        diagram(step, item);
        arrange();
      }
    },
    /** Starts the map again from one of the student's files. */
    startFrom(name) {
      map = build(["data", { dataset: `file:${name}` }]);
      selected = null;
      laidOut = false;
      storedView = null;
      states.clear();
      results.clear();
      fits.clear();
      fitRows.clear();
      open.clear();
      save();
      known = [];
      draw();
    },
    insert,
    point,
    reveal,
  };
}
