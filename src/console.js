// The Console page: a do-file editor on the new runtime. The session runs in
// a worker so that a long do-file can be stopped; if a worker cannot start
// it runs in the page. The do-file text is kept between visits under a key
// no other page reads, and the files the student adds in this browser's
// IndexedDB.
import { COMMANDS } from "./runtime/commands.js";
import { GRAPH_SERIES } from "./runtime/graph-palette.js";
import { readableBytes } from "./runtime/values.js";
import { LIBRARY } from "./console-datasets.js";
import { createConsoleSession, missingFile } from "./console-session.js";
import { EXAMPLES } from "./console-examples.js";
import { highlight } from "./console-highlight.js";
import { lineAt, offsetOf, pieces, shift } from "./console-links.js";
import { mountMap } from "./console-map.js";
import { createFox } from "./console-fox.js";
import { mountProblemPanel } from "./console-problem-panel.js";
import { SNIPPETS } from "./console-snippets.js";
import {
  PROJECT_ZIP_LIMIT,
  projectZip,
  readProjectZip,
} from "./console-project.js";
import { doName } from "./console-map-model.js";
import {
  ACCEPT,
  fileKind,
  giveFile,
  loadCommand,
  megabytes,
  openShelf,
  readBlob,
  refusal,
} from "./console-files.js";
import { picture, typeOf } from "./console-picture.js";
import {
  adviseRecord,
  commandParts,
  distance,
  nearest,
  resolveCommand,
} from "./console-hints.js";
import { HELP, LANGUAGE, helpUrl } from "./console-help.js";
import { mountBrowser } from "./console-browse.js";
import { splitCommands } from "./runtime/dofile.js";
import { commandLines } from "./runtime/echo.js";
import { errorText } from "./console-wrap.js";
import { actionTrail, describeActionTrail } from "./console-action-trail.js";
import { sampleStageSteps } from "./console-model-audit.js";
import { mountDiagnosticPlot } from "./console-diagnostic-plot.js";
import { takeConsoleHandoff } from "./console-handoff.js";
import {
  captureReplay,
  replayJournal,
  runReplay,
  sha256,
} from "./console-replay.js";

const KEY = "stataverse:console:v1",
  SCHEME_KEY = "stataverse:console:scheme",
  PROJECT_KEY = "stataverse:console:project:v1",
  MODE_KEY = "stataverse:console:mode",
  FOX_KEY = "stataverse:console:fox",
  MAX_OUTPUT = 400000;
const EXAMPLE = EXAMPLES[0].text;
// The commands, with the loops and prefixes, that help and the Commands
// list know.
const KNOWN = [...COMMANDS, ...LANGUAGE];
const $ = (id) => document.getElementById(id);
const source = $("console-source"),
  output = $("console-output"),
  status = $("console-status"),
  run = $("console-run"),
  runSelection = $("console-run-selection"),
  stop = $("console-stop"),
  reset = $("console-reset"),
  examples = $("console-example"),
  commandLine = $("console-command"),
  still = window.matchMedia("(prefers-reduced-motion: reduce)");
// File pickers and drops can arrive while the interpreter and browser file
// shelf are still opening. Apply them after restoration, so startup cannot
// replace the chosen project's status or reset its new session.
let finishStartup;
const startupReady = new Promise((resolve) => {
  finishStartup = resolve;
});

// ----- where the session runs -----
// Every question to the session has its own id and its own answer; the
// worker answers them in the order they were asked, so nothing asked while
// a run is going is lost, and nothing overtakes the run.
let worker = null,
  local = null,
  sequence = 0,
  previousSession = null;
const waiting = new Map();
/** Rejects every question still waiting, as when the worker is ended. */
function abandon(error) {
  const lost = [...waiting.values()];
  waiting.clear();
  for (const each of lost) each.reject(error);
  return lost.length;
}
function activateWorker(candidate) {
  candidate.onerror = () => {
    candidate.terminate();
    if (worker !== candidate) {
      if (previousSession?.worker === candidate) {
        previousSession.worker = null;
        $("console-return-session").hidden = true;
        status.textContent =
          "The previous session stopped in the background and cannot be restored. The current session is unchanged.";
      }
      return;
    }
    worker = null;
    const lost = abandon(
      Object.assign(new Error("the interpreter stopped unexpectedly"), {
        lost: true,
      }),
    );
    if (!lost)
      restart(
        "The interpreter stopped unexpectedly. The session was cleared; the do-file text is unchanged.",
      );
  };
  candidate.onmessage = ({ data: reply }) => {
    const asked = waiting.get(reply.id);
    if (!asked) return;
    if (reply.progress) return asked.progress?.(reply.progress);
    if (reply.stream) return asked.stream?.(reply.stream);
    waiting.delete(reply.id);
    if (reply.ok) asked.resolve(reply);
    else asked.reject(new Error(reply.message));
  };
  worker = candidate;
}
function startWorker() {
  return new Promise((resolve) => {
    let candidate;
    const fail = () => {
      candidate?.terminate();
      resolve(false);
    };
    try {
      // The worker carries the page's stamp, so the two are always a pair.
      candidate = new Worker(
        new URL(
          `./console-worker.js${new URL(import.meta.url).search}`,
          import.meta.url,
        ),
        { type: "module" },
      );
    } catch {
      return resolve(false);
    }
    const timer = setTimeout(fail, 8000);
    candidate.onerror = () => {
      clearTimeout(timer);
      fail();
    };
    candidate.onmessage = ({ data }) => {
      if (!data.ready) return;
      clearTimeout(timer);
      activateWorker(candidate);
      resolve(true);
    };
  });
}
/** A file read and given to the session in the page, when there is no worker. */
async function takeHere(message, progress) {
  const bytes = await readBlob(message.file, (loaded, total) =>
    progress?.({ loaded, total }),
  );
  return giveFile(local, message.name, message.as, bytes);
}
/** A problem check, answer or prediction, when there is no worker: the page's own session. */
async function answerProblemHere(message) {
  local ??= createConsoleSession();
  const [{ problemById }, { checkPart, answerPart, predictionOutcome }] =
    await Promise.all([
      import("./console-problems/index.js"),
      import("./console-problems/evaluate.js"),
    ]);
  const problem = problemById(message.problemId);
  if (!problem?.parts[message.part])
    throw new Error(`No such problem part: ${message.problemId}`);
  return message.kind === "problem-check"
    ? checkPart(local, problem, message.part, { source: message.source })
    : message.kind === "problem-predict"
      ? predictionOutcome(problem, message.part, message.response)
      : answerPart(problem, message.part, message.input);
}
// What the session has been asked to do since it was last cleared, so that
// after Stop a new session can be brought back to where the old one was:
// the runs, and every file given or taken away, in order, with the files
// the session had when it was cleared. A file added again, or removed,
// after a run that read it is then read as that run read it.
let journal = [],
  journalBase = new Map();
const JOURNALED = new Set(["run", "file", "take", "binary", "remove"]);
async function recordRunOutcome(message, reply) {
  if (message.kind === "run") {
    message.rc = reply.rc;
    message.records = reply.output?.length ?? 0;
    message.outputHash = await sha256(JSON.stringify(reply.output ?? []));
  }
  return reply;
}
function ask(message, progress, stream, { kept = true } = {}) {
  if (kept && message.kind === "reset") {
    journal = [];
    journalBase = new Map(uploads);
  } else if (kept && JOURNALED.has(message.kind)) journal.push(message);
  if (!worker) {
    local ??= createConsoleSession();
    if (message.kind === "take") return takeHere(message, progress);
    if (
      message.kind === "problem-check" ||
      message.kind === "problem-answer" ||
      message.kind === "problem-predict"
    )
      return answerProblemHere(message);
    try {
      return Promise.resolve(
        message.kind === "run"
          ? local.run(message.source, { doFile: message.doFile })
          : message.kind === "file"
            ? local.addFile(message.name, message.text)
            : message.kind === "binary"
              ? local.addBinary(message.name, message.bytes)
              : message.kind === "remove"
                ? local.removeFile(message.name)
                : message.kind === "peek"
                  ? local.peek(message.request)
                  : message.kind === "sample-exclusions"
                    ? local.sampleExclusions(message.request)
                    : message.kind === "sample-route-rows"
                      ? local.sampleRouteRows(message.request)
                      : message.kind === "map-sample-capture"
                        ? local.captureMapSample(message.request)
                        : message.kind === "map-sample-compare"
                          ? local.compareMapSamples(message.request)
                          : message.kind === "map-diagnostic-rows"
                            ? local.mapDiagnosticRows(message.request)
                            : message.kind === "map-diagnostic-point"
                              ? local.mapDiagnosticPoint(message.request)
                              : message.kind === "map-sample-forget"
                                ? local.forgetMapSample(message.request)
                                : message.kind === "map-sample-clear"
                                  ? local.clearMapSamples()
                                  : message.kind === "pair-sample-rows"
                                    ? local.pairSampleRows(message.request)
                                    : message.kind === "model-diagnostic-rows"
                                      ? local.modelDiagnosticRows(
                                          message.request,
                                        )
                                      : message.kind ===
                                          "model-diagnostic-point"
                                        ? local.modelDiagnosticPoint(
                                            message.request,
                                          )
                                        : message.kind === "export"
                                          ? local.exportData(
                                              message.canonical
                                                ? new Date(0)
                                                : undefined,
                                            )
                                          : message.kind === "read"
                                            ? {
                                                file: local.readFile(
                                                  message.name,
                                                ),
                                              }
                                            : local.reset(message.dataset),
      ).then((reply) => recordRunOutcome(message, reply));
    } catch (error) {
      return Promise.reject(error);
    }
  }
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    waiting.set(id, {
      resolve: (reply) => resolve(recordRunOutcome(message, reply)),
      reject,
      progress,
      stream,
    });
    worker.postMessage({ ...message, id });
  });
}

// ----- the project: one or more do-files, kept between visits -----
/** The do-files of a kept project, or null; a file that is not one is left out. */
function readProject(raw) {
  try {
    const kept = JSON.parse(raw);
    if (!kept || !Array.isArray(kept.files)) return null;
    const files = kept.files
      .filter(
        (file) =>
          file &&
          typeof file.name === "string" &&
          /^[A-Za-z0-9_-]{1,60}\.do$/.test(file.name) &&
          typeof file.text === "string",
      )
      .map(({ name, text }) => ({ name, text }));
    if (!files.length) return null;
    return {
      files,
      active: Math.min(files.length - 1, Math.max(0, kept.active | 0)),
    };
  } catch {
    return null;
  }
}
function loadProject() {
  let kept = null;
  try {
    kept = readProject(localStorage.getItem(PROJECT_KEY));
  } catch {
    kept = null;
  }
  if (kept) return kept;
  let text = null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    text = null;
  }
  return {
    files: [
      {
        name: "main.do",
        text: typeof text === "string" && text.length < 200000 ? text : EXAMPLE,
      },
    ],
    active: 0,
  };
}
const project = loadProject();
// A deleted do-file can be brought back: from the status line at once, and
// from More for as long as the page is open.
const deleted = [];
// The do-files as this window last read or wrote them. Another window of
// the Console may change them: what it changed is taken in, what this one
// changed is kept, and a file both changed is kept twice, so that neither
// window's work is lost.
const textsOf = (files) => new Map(files.map(({ name, text }) => [name, text]));
let base = textsOf(project.files),
  written = null,
  scriptStorage = null;
function showScriptStorage(saved) {
  if (scriptStorage === saved) return;
  scriptStorage = saved;
  const notice = $("console-save-state");
  notice.dataset.state = saved ? "saved" : "error";
  notice.textContent = saved
    ? "Scripts are saved in this browser. The dataset and entered commands in memory are temporary."
    : "Scripts are not being saved in this browser. Download the project ZIP before leaving.";
}
/**
 * Takes in the do-files another window kept. Returns whether this window's
 * files changed.
 */
function merge(theirs) {
  const before = JSON.stringify(project.files),
    active = project.files[project.active],
    others = textsOf(theirs.files);
  for (const [name, text] of others) {
    const mine = project.files.find((file) => file.name === name),
      was = base.get(name);
    if (!mine) {
      // Added there, or changed there after it was deleted here.
      if (was === undefined || was !== text) project.files.push({ name, text });
    } else if (mine.text === text || text === was) continue;
    else if (mine.text === was) mine.text = text;
    else project.files.push({ name: freeName(name), text });
  }
  // Deleted there, and not changed here since.
  for (const file of [...project.files])
    if (
      !others.has(file.name) &&
      base.get(file.name) === file.text &&
      project.files.length > 1
    )
      project.files.splice(project.files.indexOf(file), 1);
  project.active = Math.max(0, project.files.indexOf(active));
  base = others;
  return JSON.stringify(project.files) !== before;
}
function save() {
  project.files[project.active].text = source.value;
  try {
    const kept = localStorage.getItem(PROJECT_KEY);
    if (kept && kept !== written) {
      const theirs = readProject(kept);
      if (theirs && merge(theirs)) {
        source.value = project.files[project.active].text;
        showTabs();
        paint();
      }
    }
    const next = JSON.stringify(project);
    localStorage.setItem(PROJECT_KEY, next);
    written = next;
    base = textsOf(project.files);
    showScriptStorage(true);
  } catch {
    // Keep the current scripts in memory and tell the user to export them.
    showScriptStorage(false);
  }
}
window.addEventListener("storage", (event) => {
  if (event.key !== PROJECT_KEY || !event.newValue) return;
  // Storage events are queued. A later write may already have superseded this one.
  try {
    if (
      event.storageArea !== localStorage ||
      localStorage.getItem(PROJECT_KEY) !== event.newValue
    )
      return;
  } catch {
    showScriptStorage(false);
    return;
  }
  const theirs = readProject(event.newValue);
  if (!theirs) return;
  project.files[project.active].text = source.value;
  const file = current(),
    at = source.selectionStart;
  const changed = merge(theirs);
  written = event.newValue;
  if (!changed) return;
  if (current() !== file || source.value !== file.text) {
    source.value = current().text;
    if (current() === file) source.setSelectionRange(at, at);
  }
  showTabs();
  paint();
  status.textContent =
    "Another window of the Console changed the do-files; its changes are here too.";
  // What only this window had goes back, for the other window to take in.
  if (JSON.stringify(project.files) !== JSON.stringify(theirs.files)) save();
});
/** A name no file in the project has yet, starting from a wanted one. */
function freeName(wanted, except = -1) {
  let name = doName(wanted);
  for (
    let k = 2;
    project.files.some((file, j) => j !== except && file.name === name);
    k++
  )
    name = doName(wanted).replace(/\.do$/, `_${k}.do`);
  return name;
}
function showTabs() {
  const list = $("console-tabs");
  list.textContent = "";
  project.files.forEach((file, k) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "console-tab";
    tab.textContent = file.name;
    tab.setAttribute("aria-pressed", String(k === project.active));
    tab.addEventListener("click", () => openFile(k));
    list.append(tab);
  });
  $("console-tab-name").value = project.files[project.active].name;
  $("console-tab-delete").disabled = project.files.length < 2;
  const restore = $("console-tab-restore");
  restore.hidden = !deleted.length;
  restore.textContent = deleted.length
    ? `Bring back ${deleted.at(-1).name}`
    : "";
  // One file needs no tabs; the bar appears with the second.
  $("console-tabs-bar").hidden = mapping || project.files.length < 2;
  run.textContent = mapping
    ? "Run map"
    : project.files.length > 1
      ? `Run ${project.files[project.active].name}`
      : "Run";
}
function openFile(k) {
  save();
  project.active = k;
  source.value = project.files[k].text;
  source.scrollTop = 0;
  save();
  showTabs();
  paint();
  point(0, false);
}
/**
 * Adds do-files to the project. One with the name of a file already there
 * and other text never replaces it: the added file takes a free name
 * (main_2.do), or, with `renameOld` (the map writing main.do and the files
 * it runs, whose names it uses), the file already there does. Returns the
 * names given and what to tell the student.
 */
function addDoFiles(files, { open = true, renameOld = false } = {}) {
  save();
  if (
    files.length &&
    project.files.length === 1 &&
    project.files[0].name === "main.do" &&
    project.files[0].text === EXAMPLE &&
    !files.some((file) => doName(file.name) === "main.do")
  )
    project.files.splice(0, 1);
  let first = -1;
  const names = [],
    notes = [];
  for (const file of files) {
    let name = doName(file.name),
      at = project.files.findIndex((each) => each.name === name);
    // An empty file, or the example do-file as the page first shows it,
    // holds no work of the student's and is simply replaced.
    const spare =
      at >= 0 &&
      (!project.files[at].text.trim() || project.files[at].text === EXAMPLE);
    if (spare) project.files[at].text = file.text;
    else if (at >= 0 && project.files[at].text !== file.text) {
      const free = freeName(name);
      if (renameOld) {
        notes.push(`The ${name} that was there is kept as ${free}.`);
        project.files[at].name = free;
      } else {
        notes.push(
          `${name} was already open with other text, so the added file is ${free}; neither was changed.`,
        );
        name = free;
      }
      at = -1;
    }
    if (at < 0) at = project.files.push({ name, text: file.text }) - 1;
    names.push(name);
    if (first < 0) first = at;
  }
  if (open && first >= 0) {
    project.active = first;
    source.value = project.files[first].text;
  }
  save();
  showTabs();
  paint();
  return { names, notes };
}
/** Gives the session every do-file, so that one can run another with do. */
async function shareFiles() {
  save();
  for (const file of project.files)
    await ask({ kind: "file", name: file.name, text: file.text });
}

// ----- the editor: line numbers and colour behind the text -----
const gutter = $("console-gutter"),
  painted = $("console-highlight"),
  band = $("console-band"),
  ghost = $("console-ghost"),
  fault = $("console-fault");
// Each file's marks: the line a command started on, and what it printed.
const marks = new WeakMap(),
  seen = new WeakMap();
let caret = 0,
  linked = [],
  typed = 0;
const current = () => project.files[project.active];
function marksOf(file = current()) {
  if (!marks.has(file)) marks.set(file, new Map());
  return marks.get(file);
}
function forget(mark) {
  for (const block of mark.blocks) {
    block.classList.remove("has-line", "is-linked");
    block.mark = null;
  }
}
/** Whether a block of the Results window still belongs to a line. */
const lineOf = (block) =>
  block?.mark && marksOf(block.file).get(block.mark.line) === block.mark
    ? block.mark.line
    : 0;
function paint() {
  const text = source.value,
    lines = text.split("\n").length,
    file = current(),
    was = seen.get(file);
  // Marks stay on their lines as the text around them changes.
  if (was !== undefined && was !== text)
    marks.set(file, shift(marksOf(file), was, text, forget));
  seen.set(file, text);
  gutter.textContent = "";
  if (lines > 3000)
    gutter.textContent = Array.from({ length: lines }, (_, k) => k + 1).join(
      "\n",
    );
  else
    for (let k = 1; k <= lines; k++) {
      const number = document.createElement("span");
      number.className = "gutter-line";
      number.textContent = k;
      gutter.append(number);
    }
  paintMarks();
  // Colour is skipped for a very long do-file; the text stays readable.
  const coloured = text.length < 60000;
  source.classList.toggle("is-coloured", coloured);
  painted.textContent = "";
  if (coloured) painted.append(highlight(text, COMMANDS), "\n");
  follow();
}
function follow() {
  gutter.scrollTop = source.scrollTop;
  painted.scrollTop = source.scrollTop;
  painted.scrollLeft = source.scrollLeft;
  place();
}
/** Shows in the gutter which lines have run, and which one stopped. */
function paintMarks() {
  const set = marksOf();
  for (const number of gutter.children) delete number.dataset.state;
  for (const [line, mark] of set) {
    const number = gutter.children[line - 1];
    if (number) number.dataset.state = mark.state;
  }
  gutter.children[caret - 1]?.classList.add("is-active");
}
// The bands behind the text: the line the caret is on, the line pointed at
// from the Results window, and the line that stopped the run.
let metrics = null;
function measure() {
  const style = getComputedStyle(source);
  metrics = {
    line: parseFloat(style.lineHeight) || 21,
    top: parseFloat(style.paddingTop) || 0,
  };
}
window.addEventListener("resize", () => {
  metrics = null;
  place();
});
function place() {
  if (!source.offsetParent) return;
  if (!metrics) measure();
  const put = (node, line, span = 1) => {
    node.hidden = !line;
    if (!line) return;
    node.style.height = `${metrics.line * span}px`;
    node.style.transform = `translateY(${metrics.top + (line - 1) * metrics.line - source.scrollTop}px)`;
  };
  let stopped = 0,
    span = 1;
  for (const [line, mark] of marksOf())
    if (mark.state === "error") {
      stopped = line;
      span = mark.span ?? 1;
    }
  put(band, caret);
  // A command continued with /// is marked on all its lines.
  put(fault, stopped, span);
  put(ghost, Number(ghost.dataset.line) || 0);
  band.classList.toggle("has-result", linked.length > 0);
}
/** Brings a block of the Results window into view if it is not already. */
function bring(block) {
  const box = output.getBoundingClientRect(),
    at = block.getBoundingClientRect();
  if (at.top >= box.top && at.bottom <= box.bottom) return;
  output.scrollTo({
    top: output.scrollTop + at.top - box.top - 12,
    behavior: still.matches ? "auto" : "smooth",
  });
}
/** Makes `line` the current line, and lights what it printed. */
function point(line, reveal) {
  gutter.children[caret - 1]?.classList.remove("is-active");
  caret = line;
  for (const block of linked) block.classList.remove("is-linked");
  linked = (marksOf().get(line)?.blocks ?? []).filter(
    (block) => block.isConnected,
  );
  for (const block of linked) block.classList.add("is-linked");
  gutter.children[caret - 1]?.classList.add("is-active");
  place();
  if (reveal && linked.length) bring(linked[0]);
}
/** Puts the caret on a line of the do-file and shows that line. */
function goTo(line) {
  const at = offsetOf(source.value, line);
  source.focus({ preventScroll: true });
  source.setSelectionRange(at, at);
  if (!metrics) measure();
  const top = (line - 1) * metrics.line;
  if (
    top < source.scrollTop ||
    top > source.scrollTop + source.clientHeight - 2 * metrics.line
  )
    source.scrollTop = Math.max(0, top - source.clientHeight / 3);
  source.scrollIntoView({ block: "nearest" });
  point(line, false);
  band.classList.remove("is-flash");
  void band.offsetWidth;
  band.classList.add("is-flash");
}
/** Replaces text in the editor so that the browser's undo can restore it. */
// Where the student last typed: the do-file or the command line.
let typingAt = "source";
/** Puts a name into the command line at its cursor, spaced as a word. */
function typeCommand(text) {
  const { selectionStart: start, selectionEnd: end, value } = commandLine,
    before = value.slice(0, start ?? value.length),
    after = value.slice(end ?? value.length),
    piece = `${before && !/[\s(]$/.test(before) ? " " : ""}${text}${after && !/^\s/.test(after) ? " " : after ? "" : " "}`;
  commandLine.focus();
  commandLine.setRangeText(
    piece,
    start ?? value.length,
    end ?? value.length,
    "end",
  );
}
function typeInto(text, selectAll) {
  source.focus();
  if (selectAll) source.select();
  let typed = false;
  try {
    typed = document.execCommand("insertText", false, text);
  } catch {
    typed = false;
  }
  if (!typed)
    source.setRangeText(
      text,
      source.selectionStart,
      source.selectionEnd,
      "end",
    );
  save();
  paint();
}
/** The whole lines the selection touches, or "" when nothing is selected. */
function selectedLines() {
  const { selectionStart: from, selectionEnd: to, value } = source;
  if (from === to) return "";
  const start = value.lastIndexOf("\n", from - 1) + 1,
    end = value.indexOf("\n", Math.max(from, to - 1));
  return value.slice(start, end < 0 ? value.length : end);
}

// ----- the variables -----
let known = null,
  opened = false,
  // The data in memory as last reported, for the hints under an error.
  memoryNow = { variables: [] },
  // How the Variables list is ordered: by a column, or as in the data.
  variableOrder = null,
  modelAuditNow = { models: [], comparisons: [] },
  plottedTerm = null,
  comparisonSelection = null,
  focusComparison = false,
  previousModelCount = 0;
const SVG_NS = "http://www.w3.org/2000/svg";
function svgElement(tag, attributes, content) {
  const element = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes))
    element.setAttribute(name, String(value));
  if (content !== undefined) element.textContent = content;
  return element;
}
function showCoefficientIntervals(models, term) {
  const root = $("console-interval-plot");
  root.replaceChildren();
  root.hidden = true;
  if (!term) return;
  root.tabIndex = -1;
  const rows = models.flatMap((model) => {
    const coefficient = model.coefficients?.find(
      (entry) => entry.term === term,
    );
    return coefficient?.interval ? [{ ...model, ...coefficient }] : [];
  });
  if (rows.length < 2) return;
  if (
    new Set(rows.map((row) => row.outcome)).size !== 1 ||
    new Set(rows.map((row) => row.coefficientScale)).size !== 1
  ) {
    root.textContent =
      "A shared interval plot needs the same outcome and coefficient scale. Compare the fit-time intervals in the table below.";
    root.hidden = false;
    return;
  }
  const low = Math.min(...rows.map((row) => row.interval.lower)),
    high = Math.max(...rows.map((row) => row.interval.upper)),
    spread = high - low || Math.max(1, Math.abs(high)) * 0.1,
    padding = spread * 0.08,
    domainLow = low - padding,
    domainHigh = high + padding,
    format = (value) => Number(value).toPrecision(5);
  if (!Number.isFinite(domainLow) || !Number.isFinite(domainHigh)) {
    root.textContent =
      "A shared plot is unavailable at this numeric range. The interval bounds remain in the table.";
    root.hidden = false;
    return;
  }
  const heading = document.createElement("h3"),
    note = document.createElement("p"),
    context = document.createElement("ul");
  heading.tabIndex = -1;
  heading.textContent = `95% intervals for ${term}`;
  note.textContent = `Coefficient scale: ${rows[0].coefficientScale}. Each interval uses its fit's covariance and reference distribution. These individual intervals do not give a confidence interval for the difference between estimates.`;
  const plotted = new Set(rows.map((row) => row.name)),
    pairs = (modelAuditNow.comparisons ?? []).filter(
      (pair) => plotted.has(pair.a) && plotted.has(pair.b),
    );
  if (pairs.some((pair) => pair.overlap === null))
    note.textContent += " Sample identity is unavailable for a comparison.";
  else if (pairs.some((pair) => pair.overlap === 0))
    note.textContent +=
      " At least two plotted fits share no source observations.";
  else if (pairs.some((pair) => pair.onlyA > 0 || pair.onlyB > 0))
    note.textContent += " The plotted fits use different samples.";
  if (rows.length !== models.length)
    note.textContent += ` ${models.length - rows.length} ${models.length - rows.length === 1 ? "model has" : "models have"} no interval for this term.`;
  context.className = "console-interval-context";
  const baseline = rows[0];
  for (const row of rows) {
    const pair =
        row === baseline
          ? null
          : pairs.find(
              (candidate) =>
                (candidate.a === baseline.name && candidate.b === row.name) ||
                (candidate.b === baseline.name && candidate.a === row.name),
            ),
      shared = pair?.overlap,
      onlyHere =
        pair?.a === row.name
          ? pair.onlyA
          : pair?.b === row.name
            ? pair.onlyB
            : null,
      sample =
        row === baseline
          ? "reference fit"
          : shared === null || shared === undefined
            ? "sample overlap unavailable"
            : `${shared} shared source rows; ${onlyHere} only in this fit`,
      count = Number.isFinite(row.observations)
        ? `reported N=${row.observations}`
        : "reported N unavailable";
    row.sampleContext = sample;
    row.shortContext =
      row === baseline
        ? `${count} · reference`
        : shared === null || shared === undefined
          ? `${count} · overlap unknown`
          : `${count} · ${shared} shared`;
    const item = document.createElement("li");
    item.textContent = `${row.name}: ${count}; ${sample}; ${row.covariance ?? "covariance unavailable"}; ${row.reference ?? "reference unavailable"}${row.weight ? `; ${row.weight} weights` : ""}.`;
    context.append(item);
  }
  function draw(narrow) {
    const width = narrow ? 340 : 680,
      left = narrow ? 20 : 175,
      right = narrow ? 320 : 650,
      top = narrow ? 90 : 66,
      step = narrow ? 72 : 52,
      bottom = top + (rows.length - 1) * step + 25,
      x = (value) =>
        left +
        ((value - domainLow) / (domainHigh - domainLow)) * (right - left),
      svg = svgElement("svg", {
        viewBox: `0 0 ${width} ${bottom}`,
        role: "img",
        class: narrow ? "console-interval-narrow" : "console-interval-wide",
        "aria-label": `95% confidence intervals for ${term}, outcome ${rows[0].outcome}, scale ${rows[0].coefficientScale}. ${rows.map((row) => `${row.name}: ${format(row.estimate)}, from ${format(row.interval.lower)} to ${format(row.interval.upper)}; ${row.shortContext}; ${row.covariance}; ${row.reference}`).join("; ")}.`,
      });
    svg.append(
      svgElement("line", {
        x1: left,
        x2: right,
        y1: 34,
        y2: 34,
        class: "console-interval-axis",
      }),
    );
    for (const [value, anchor] of [
      [domainLow, "start"],
      [domainHigh, "end"],
    ])
      svg.append(
        svgElement(
          "text",
          {
            x: x(value),
            y: 24,
            "text-anchor": anchor,
            class: "console-interval-tick",
          },
          format(value),
        ),
      );
    if (domainLow <= 0 && domainHigh >= 0) {
      svg.append(
        svgElement("line", {
          x1: x(0),
          x2: x(0),
          y1: 34,
          y2: bottom - 12,
          class: "console-interval-zero",
        }),
      );
      if (x(0) - left > 45 && right - x(0) > 45)
        svg.append(
          svgElement(
            "text",
            {
              x: x(0),
              y: 24,
              "text-anchor": "middle",
              class: "console-interval-tick",
            },
            "0",
          ),
        );
    }
    for (const [index, row] of rows.entries()) {
      const y = top + index * step,
        from = x(row.interval.lower),
        to = x(row.interval.upper),
        color = GRAPH_SERIES[index % GRAPH_SERIES.length];
      svg.append(
        svgElement(
          "text",
          { x: 8, y: y + (narrow ? -32 : -5), class: "console-interval-name" },
          row.name.length > 23 ? `${row.name.slice(0, 22)}…` : row.name,
        ),
        svgElement(
          "text",
          {
            x: 8,
            y: y + (narrow ? -17 : 11),
            class: "console-interval-sample",
          },
          row.shortContext,
        ),
        svgElement("line", {
          x1: from,
          x2: to,
          y1: y,
          y2: y,
          stroke: color,
          class: "console-interval-whisker",
        }),
        svgElement("line", {
          x1: from,
          x2: from,
          y1: y - 5,
          y2: y + 5,
          stroke: color,
          class: "console-interval-cap",
        }),
        svgElement("line", {
          x1: to,
          x2: to,
          y1: y - 5,
          y2: y + 5,
          stroke: color,
          class: "console-interval-cap",
        }),
        svgElement("circle", {
          cx: x(row.estimate),
          cy: y,
          r: 5,
          fill: color,
          class: "console-interval-point",
        }),
      );
    }
    return svg;
  }
  const wide = draw(false),
    narrow = draw(true),
    download = document.createElement("button");
  download.type = "button";
  download.className = "quiet-button console-interval-download";
  download.textContent = "Download SVG";
  download.addEventListener("click", () => {
    const copy = wide.cloneNode(true),
      colors = getComputedStyle(root),
      color = (name, fallback) =>
        colors.getPropertyValue(name).trim() || fallback,
      ink = color("--ink", "#182434"),
      muted = color("--muted", "#5a687a"),
      paper = color("--pane", "#fff"),
      height = wide.viewBox.baseVal.height,
      style = svgElement(
        "style",
        {},
        `text{font-family:Arial,sans-serif}.console-interval-axis,.console-interval-zero{stroke:${muted};stroke-width:1}.console-interval-zero{stroke-dasharray:3 3}.console-interval-tick,.console-interval-sample{fill:${muted};font-size:11px}.console-interval-name{fill:${ink};font-size:12px}.console-interval-whisker,.console-interval-cap{stroke-width:2}.console-interval-point{stroke:${paper};stroke-width:2}`,
      );
    copy.setAttribute("xmlns", SVG_NS);
    copy.setAttribute("width", "680");
    copy.setAttribute("height", String(height));
    copy.prepend(
      style,
      svgElement("rect", { width: 680, height, fill: paper }),
      svgElement("desc", {}, `${heading.textContent}. ${note.textContent}`),
    );
    const blob = new Blob([new XMLSerializer().serializeToString(copy)], {
        type: "image/svg+xml;charset=utf-8",
      }),
      url = URL.createObjectURL(blob),
      link = document.createElement("a");
    link.href = url;
    link.download = `coefficient-${term.replace(/[^a-z0-9_-]+/gi, "-").slice(0, 60) || "term"}-95-ci.svg`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  root.append(heading, note, download, wide, narrow, context);
  root.hidden = false;
}
function showCoefficients() {
  const root = $("console-coefficient-table"),
    allModels = modelAuditNow.models ?? [],
    models =
      focusComparison && comparisonSelection
        ? comparisonSelection
            .map((name) => allModels.find((model) => model.name === name))
            .filter(Boolean)
        : allModels,
    filter = $("console-model-term-filter").value.trim().toLowerCase(),
    names = [
      ...new Set(
        models.flatMap((model) =>
          (model.coefficients ?? []).map((coefficient) => coefficient.term),
        ),
      ),
    ],
    matching = names.filter((name) => name.toLowerCase().includes(filter)),
    shown = matching.slice(0, 40),
    format = (value) => (value === null ? "—" : Number(value).toPrecision(5));
  const intervalCounts = new Map();
  for (const model of models)
    for (const coefficient of model.coefficients ?? [])
      if (coefficient.interval)
        intervalCounts.set(
          coefficient.term,
          (intervalCounts.get(coefficient.term) ?? 0) + 1,
        );
  const plotTerms = new Set(
    names.filter((name) => (intervalCounts.get(name) ?? 0) >= 2),
  );
  if (!plotTerms.has(plottedTerm))
    plottedTerm =
      [...plotTerms].find((name) => name !== "_cons") ??
      [...plotTerms][0] ??
      null;
  root.replaceChildren();
  root.tabIndex = names.length ? 0 : -1;
  showCoefficientIntervals(models, plottedTerm);
  $("console-model-tools").hidden =
    names.length === 0 || (models.length === 1 && names.length <= 8 && !filter);
  if (!names.length) return;
  const table = document.createElement("table"),
    caption = document.createElement("caption"),
    description = document.createElement("p"),
    head = document.createElement("thead"),
    heading = document.createElement("tr"),
    body = document.createElement("tbody");
  if (models.length === 1) table.className = "console-model-table-single";
  description.className = "console-model-table-description";
  description.textContent =
    models.length === 1
      ? `Fit-time coefficients (standard errors) and 95% intervals where supported.${matching.length > shown.length ? ` Showing ${shown.length} of ${matching.length} terms; narrow the search to see more.` : ""}`
      : `${focusComparison && comparisonSelection ? `Focused on ${comparisonSelection.join(" and ")}. ` : ""}Fit-time coefficients (standard errors) and 95% t or normal intervals where supported. Inspect each specification for coefficient scale and convergence. ${matching.length > shown.length ? `Showing ${shown.length} of ${matching.length} matching terms; narrow the search to see more.` : `${matching.length} matching ${matching.length === 1 ? "term" : "terms"}.`}${plotTerms.size ? " Select Plot beside a term to compare its intervals." : ""}`;
  caption.className = "sr-only";
  caption.textContent = `${description.textContent}${models.length === 1 && models[0].coefficientScale ? ` Coefficient scale: ${models[0].coefficientScale}.` : ""}`;
  table.append(caption);
  for (const label of ["Term", ...models.map((model) => model.name)]) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = label;
    heading.append(cell);
  }
  head.append(heading);
  table.append(head);
  for (const name of shown) {
    const row = document.createElement("tr"),
      label = document.createElement("th");
    label.scope = "row";
    label.append(name);
    if (plotTerms.has(name)) {
      const plot = document.createElement("button");
      plot.type = "button";
      plot.className = "console-model-plot-action";
      plot.textContent = "Plot";
      plot.setAttribute("aria-label", `Plot intervals for ${name}`);
      plot.setAttribute("aria-pressed", String(plottedTerm === name));
      plot.addEventListener("click", () => {
        plottedTerm = name;
        showCoefficients();
        const figure = $("console-interval-plot");
        figure.scrollIntoView({ block: "start" });
        (figure.querySelector("h3") ?? figure).focus({ preventScroll: true });
      });
      label.append(plot);
    }
    row.append(label);
    for (const model of models) {
      const cell = document.createElement("td"),
        coefficient = model.coefficients?.find((entry) => entry.term === name);
      if (!coefficient) cell.textContent = "—";
      else if (coefficient.status !== "estimated")
        cell.textContent = coefficient.status;
      else {
        const value = document.createElement("span"),
          interval = document.createElement("span");
        value.textContent = `${format(coefficient.estimate)} (${format(coefficient.standardError)})`;
        interval.className = "console-model-cell-interval";
        interval.textContent = coefficient.interval
          ? `95% CI [${format(coefficient.interval.lower)}, ${format(coefficient.interval.upper)}]`
          : "95% interval unavailable";
        cell.append(value, interval);
      }
      row.append(cell);
    }
    body.append(row);
  }
  table.append(body);
  root.append(description);
  if (models.length > 1) {
    const hint = document.createElement("p");
    hint.className = "console-model-table-hint";
    hint.textContent = "Swipe sideways to read every model and interval.";
    root.append(hint);
  }
  root.append(table);
}
async function appendSampleExclusions(
  root,
  modelIndex,
  modelName,
  stage,
  from,
) {
  const reply = await ask({
      kind: "sample-exclusions",
      request: { modelIndex, modelName, stage, from, count: 50 },
    }),
    list = root.querySelector("ul") ?? document.createElement("ul");
  if (!list.parentNode) {
    const note = document.createElement("p");
    note.textContent =
      "Observation numbers at fit are fixed. A surviving row opens with its current values, which may have changed.";
    root.append(note, list);
  }
  for (const row of reply.rows) {
    const item = document.createElement("li");
    item.textContent = `Fit observation ${row.fitObservation}; `;
    if (row.currentObservation === null)
      item.append("no longer in the data in memory.");
    else {
      item.append(`current observation ${row.currentObservation} `);
      const open = document.createElement("button");
      open.type = "button";
      open.className = "console-sample-action";
      open.textContent = "View current row";
      open.addEventListener("click", () =>
        browser.open(`in ${row.currentObservation}`, false),
      );
      item.append(open);
    }
    list.append(item);
  }
  root.querySelector(".console-sample-more")?.remove();
  if (from + reply.rows.length < reply.total) {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "console-sample-more console-sample-action";
    more.textContent = `Show next ${Math.min(50, reply.total - from - reply.rows.length)} observations`;
    more.addEventListener("click", async () => {
      more.disabled = true;
      try {
        await appendSampleExclusions(
          root,
          modelIndex,
          modelName,
          stage,
          from + reply.rows.length,
        );
      } catch (error) {
        more.disabled = false;
        root.append(` ${error.message}`);
      }
    });
    root.append(more);
  }
}

async function appendPairSampleRows(root, first, other, from) {
  const reply = await ask({
      kind: "pair-sample-rows",
      request: {
        modelIndex: first.index,
        modelName: first.name,
        otherIndex: other.index,
        otherName: other.name,
        from,
        count: 50,
      },
    }),
    list = root.querySelector("ul") ?? document.createElement("ul");
  if (!root.isConnected) return;
  if (!list.parentNode) {
    const note = document.createElement("p");
    note.textContent =
      "Fit observation numbers and exclusion reasons are fixed at estimation. Current row numbers and values may have changed.";
    root.append(note, list);
  }
  for (const row of reply.rows) {
    const item = document.createElement("li"),
      label = document.createElement("strong");
    label.textContent = `Fit observation ${row.fitObservation}`;
    item.append(label, ` · ${row.reason} in ${other.name} · `);
    if (row.currentObservation === null)
      item.append("no longer in the data in memory.");
    else {
      item.append(`current observation ${row.currentObservation} `);
      const open = document.createElement("button");
      open.type = "button";
      open.className = "console-sample-action";
      open.textContent = "View current row";
      open.addEventListener("click", () =>
        browser.open(`in ${row.currentObservation}`, false),
      );
      item.append(open);
    }
    list.append(item);
  }
  root.querySelector(".console-sample-more")?.remove();
  if (from + reply.rows.length < reply.total) {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "console-sample-more console-sample-action";
    more.textContent = `Show next ${Math.min(50, reply.total - from - reply.rows.length)} observations`;
    more.addEventListener("click", async () => {
      more.disabled = true;
      try {
        await appendPairSampleRows(
          root,
          first,
          other,
          from + reply.rows.length,
        );
      } catch (error) {
        more.disabled = false;
        root.append(` ${error.message}`);
      }
    });
    root.append(more);
  }
}

function comparisonText(pair, order = [pair.a, pair.b]) {
  const [first, second] = order,
    onlyFirst = first === pair.a ? pair.onlyA : pair.onlyB,
    onlySecond = second === pair.b ? pair.onlyB : pair.onlyA,
    firstReasons = first === pair.a ? pair.onlyAReasons : pair.onlyBReasons,
    secondReasons = second === pair.b ? pair.onlyBReasons : pair.onlyAReasons;
  const description =
    pair.overlap === null
      ? `${first} and ${second}: sample identity unavailable.`
      : `${first} and ${second}: ${pair.overlap} shared observations; ${onlyFirst} only in ${first}; ${onlySecond} only in ${second}.`;
  const reasonsFor = (count, included, excluded, reasons) =>
    !count
      ? ""
      : reasons === null || reasons === undefined
        ? ` Fit-time reasons for rows only in ${included} are unavailable.`
        : ` Rows only in ${included} did not enter ${excluded}: ${reasons.map(({ count: n, reason }) => `${n} ${reason}`).join("; ")}.`;
  const sampleReasons =
    pair.overlap === null
      ? ""
      : reasonsFor(onlyFirst, first, second, firstReasons) +
        reasonsFor(onlySecond, second, first, secondReasons);
  const changed = [
    pair.sameEstimator === false ? "estimator" : null,
    pair.sameCoefficientScale === false ? "coefficient scale" : null,
    pair.sameOutcome === false ? "outcome variable" : null,
    pair.differentOutcomeRows
      ? `outcome values on ${pair.differentOutcomeRows} of ${pair.outcomeRowsCompared} shared observations`
      : null,
    pair.differentDesignFingerprintRows
      ? `predictor design fingerprints on ${pair.differentDesignFingerprintRows} of ${pair.designFingerprintRowsCompared} shared observations`
      : null,
    pair.sameTerms === false ? "terms or estimability" : null,
    pair.sameCovarianceAndWeightType === false
      ? "covariance choice or weight type"
      : null,
    pair.sameReference === false
      ? "reference distribution or degrees of freedom"
      : null,
    pair.sameWeightExpression === false ? "weight expression" : null,
    pair.differentInputWeightRows
      ? `input weight values on ${pair.differentInputWeightRows} of ${pair.inputWeightRowsCompared} shared observations`
      : null,
  ].filter(Boolean);
  const unknown = [
    pair.sameEstimator,
    pair.sameCoefficientScale,
    pair.sameOutcome,
    pair.sameOutcomeValues,
    pair.sameDesignFingerprint,
    pair.sameTerms,
    pair.sameCovarianceAndWeightType,
    pair.sameReference,
    pair.sameWeightExpression,
    pair.sameInputWeights,
  ].some((value) => value === null);
  return `${description}${sampleReasons} ${changed.length ? `Also changed: ${changed.join(", ")}.` : unknown ? "Some model choices or fit-time values are unavailable for comparison." : "Estimator, coefficient scale, outcome variable and values, terms, estimability, covariance choice, weight type, reference distribution, and input weights on shared observations match. No predictor fingerprint difference was detected."}`;
}

// A short reading order for the pairwise evidence. A recorded match is not a
// test that the two estimates or their causal interpretations are equivalent.
function comparisonChangeMap(pair, selectedModels) {
  const [first, second] = selectedModels;
  const root = document.createElement("section"),
    heading = document.createElement("h4"),
    list = document.createElement("dl");
  root.className = "console-compare-change-map";
  heading.textContent = "What changed between these fits?";
  list.className = "console-compare-change-list";
  const record = (label, state, text) => {
    const row = document.createElement("div"),
      term = document.createElement("dt"),
      badge = document.createElement("span"),
      detail = document.createElement("dd");
    row.dataset.state = state;
    term.textContent = label;
    badge.textContent =
      state === "changed"
        ? "Changed"
        : state === "same"
          ? "No detected change"
          : "Not fully known";
    detail.textContent = text;
    term.append(badge);
    row.append(term, detail);
    list.append(row);
  };
  const sample =
    pair.overlap === null
      ? ["unknown", "Fit-time row identities are unavailable."]
      : pair.onlyA || pair.onlyB
        ? [
            "changed",
            `${pair.overlap} shared rows; ${pair.onlyA} only in ${pair.a}; ${pair.onlyB} only in ${pair.b}.`,
          ]
        : ["same", `${pair.overlap} shared source rows in both fits.`];
  record("Sample", ...sample);
  const outcomeChanged =
    pair.sameOutcome === false || pair.sameOutcomeValues === false;
  record(
    "Outcome",
    outcomeChanged
      ? "changed"
      : pair.sameOutcome === true && pair.sameOutcomeValues === true
        ? "same"
        : "unknown",
    pair.sameOutcome === false
      ? `${first.outcome || "Unknown outcome"} versus ${second.outcome || "unknown outcome"}.`
      : pair.differentOutcomeRows
        ? `Recorded outcome values differ on ${pair.differentOutcomeRows} of ${pair.outcomeRowsCompared} shared rows.`
        : pair.sameOutcomeValues === true
          ? "The outcome name and recorded values match on shared rows."
          : "Shared-row outcome values could not be compared.",
  );
  const designFlags = [
    pair.sameEstimator,
    pair.sameCoefficientScale,
    pair.sameTerms,
    pair.sameDesignFingerprint,
  ];
  const designChanges = [
    pair.sameEstimator === false ? "estimator" : null,
    pair.sameCoefficientScale === false ? "coefficient scale" : null,
    pair.sameTerms === false ? "terms or estimability" : null,
    pair.sameDesignFingerprint === false
      ? `predictor design on ${pair.differentDesignFingerprintRows} shared rows`
      : null,
  ].filter(Boolean);
  record(
    "Design",
    designChanges.length
      ? "changed"
      : designFlags.every((flag) => flag === true)
        ? "same"
        : "unknown",
    designChanges.length
      ? `Changed: ${designChanges.join(", ")}.`
      : pair.sameDesignFingerprint === true
        ? "Estimator, scale, and terms match where recorded; no predictor fingerprint difference detected on shared rows."
        : "Estimator, scale, terms, or shared-row design could not all be compared.",
  );
  const weightTypeChanged = first.weight !== second.weight,
    weightChanged =
      weightTypeChanged ||
      pair.sameWeightExpression === false ||
      pair.sameInputWeights === false;
  record(
    "Weights",
    weightChanged
      ? "changed"
      : !first.weight && !second.weight
        ? "same"
        : pair.sameWeightExpression === true && pair.sameInputWeights === true
          ? "same"
          : "unknown",
    weightTypeChanged
      ? `Weight type differs: ${first.weight || "none"} versus ${second.weight || "none"}.`
      : pair.differentInputWeightRows
        ? `Input weights differ on ${pair.differentInputWeightRows} of ${pair.inputWeightRowsCompared} shared rows.`
        : pair.sameWeightExpression === false
          ? "Weight expressions differ."
          : !first.weight && !second.weight
            ? "Neither fit records weights."
            : pair.sameInputWeights === true
              ? "Weight expressions and recorded input weights match on shared rows."
              : "Input weights on shared rows could not be compared.",
  );
  const covarianceKnown =
    first.covariance !== "not recorded" && second.covariance !== "not recorded";
  const inferenceChanged =
    covarianceKnown && first.covariance !== second.covariance;
  record(
    "Inference",
    inferenceChanged || pair.sameReference === false
      ? "changed"
      : covarianceKnown && pair.sameReference === true
        ? "same"
        : "unknown",
    `Covariance: ${first.covariance || "unavailable"} versus ${second.covariance || "unavailable"}. Reference: ${first.reference || "unavailable"} versus ${second.reference || "unavailable"}.`,
  );
  root.append(heading, list);
  return root;
}

function sampleOverlapFigure(pair, order, inspectUnique) {
  const figure = document.createElement("figure"),
    heading = document.createElement("figcaption");
  figure.className = "console-sample-overlap";
  heading.textContent = "How the fitted samples overlap";
  figure.append(heading);
  const state = document.createElement("span");
  state.className = "console-sample-overlap-state";
  heading.append(state);
  if (pair.overlap === null) {
    state.textContent = "Overlap unavailable";
    state.dataset.kind = "unknown";
    const unavailable = document.createElement("p");
    unavailable.textContent =
      "Fit-time row identities are unavailable for this pair, so sample overlap cannot be plotted.";
    figure.append(unavailable);
    return figure;
  }
  const firstIsA = order[0] === pair.a,
    counts = [
      firstIsA ? pair.onlyA : pair.onlyB,
      pair.overlap,
      firstIsA ? pair.onlyB : pair.onlyA,
    ],
    total = counts.reduce((sum, count) => sum + count, 0),
    count = (value) => value.toLocaleString("en-US"),
    names = [`Only ${order[0]}`, "Shared", `Only ${order[1]}`],
    kinds = ["first", "shared", "second"];
  if (
    !counts.every((value) => Number.isSafeInteger(value) && value >= 0) ||
    !Number.isSafeInteger(total) ||
    total === 0
  ) {
    state.textContent = "Overlap unavailable";
    state.dataset.kind = "unknown";
    const unavailable = document.createElement("p");
    unavailable.textContent =
      "The fit-time row counts cannot form a reliable overlap chart.";
    figure.append(unavailable);
    return figure;
  }
  state.textContent =
    counts[0] || counts[2] ? "Different fitted rows" : "Same fitted rows";
  state.dataset.kind = counts[0] || counts[2] ? "different" : "same";
  const bar = document.createElement("div"),
    legend = document.createElement("dl"),
    note = document.createElement("p");
  bar.className = "console-sample-overlap-bar";
  bar.setAttribute("aria-hidden", "true");
  legend.className = "console-sample-overlap-legend";
  for (let i = 0; i < counts.length; i++) {
    const segment = document.createElement("span"),
      item = document.createElement("div"),
      term = document.createElement("dt"),
      value = document.createElement("dd"),
      swatch = document.createElement("span");
    segment.className = `console-sample-overlap-${kinds[i]}`;
    segment.style.width = `${(counts[i] / total) * 100}%`;
    segment.hidden = counts[i] === 0;
    bar.append(segment);
    swatch.className = `console-sample-overlap-swatch console-sample-overlap-${kinds[i]}`;
    swatch.setAttribute("aria-hidden", "true");
    if ((i === 0 || i === 2) && counts[i]) {
      const inspect = document.createElement("button"),
        side = i === 0 ? 0 : 1;
      inspect.type = "button";
      inspect.className = "console-sample-overlap-action";
      inspect.textContent = names[i];
      inspect.setAttribute(
        "aria-label",
        `${names[i]}: inspect ${count(counts[i])} source rows`,
      );
      inspect.addEventListener("click", () => inspectUnique(side));
      term.append(swatch, inspect);
    } else term.append(swatch, names[i]);
    value.textContent = count(counts[i]);
    item.append(term, value);
    legend.append(item);
  }
  note.textContent = `${count(total)} distinct source rows across the two fits. Bar widths show shares of that union, not reported N or model weights. Select an Only group to inspect its rows.`;
  figure.append(bar, legend, note);
  return figure;
}

function comparisonModelCard(model) {
  const card = document.createElement("article"),
    heading = document.createElement("h4"),
    command = document.createElement("code"),
    facts = document.createElement("dl"),
    fit = model.fit,
    convergence = model.convergence,
    format = (value) =>
      Number.isFinite(value) ? Number(value).toPrecision(4) : "unavailable",
    fitMeasures =
      fit && "withinRSquared" in fit
        ? `Panel ${fit.panelEstimator ?? "estimator unavailable"}; ${fit.panels ?? "?"} panels; within R² ${format(fit.withinRSquared)}; between R² ${format(fit.betweenRSquared)}; overall R² ${format(fit.overallRSquared)}`
        : fit
          ? `R² ${format(fit.rSquared)}; adjusted R² ${format(fit.adjustedRSquared)}; root MSE ${format(fit.rootMse)}`
          : convergence
            ? `${convergence.converged ? "Converged" : "Did not converge"}; log likelihood ${format(convergence.logLikelihood)}; pseudo R² ${format(convergence.pseudoRSquared)}`
            : "Fit measures unavailable";
  card.className = "console-compare-model";
  heading.textContent = model.name;
  command.textContent =
    model.specification ?? model.command ?? "Command unavailable";
  const rows = [
    [
      "Sample",
      `reported N ${model.observations ?? "unavailable"}${model.sampleAudit ? `; ${model.sampleAudit.distinctUsed} of ${model.sampleAudit.rowsInMemory} source rows at fit` : "; source-row route unavailable"}`,
    ],
    [
      "Inference",
      `${model.covariance ?? "covariance unavailable"}; ${model.reference ?? "reference unavailable"}${model.clusters !== null ? `; ${model.clusters} clusters` : ""}`,
    ],
    [
      "Weights",
      model.weight
        ? `${model.weight}; ${model.weightExpression ?? "expression unavailable"}`
        : "None recorded",
    ],
    ["Fit", fitMeasures],
  ];
  for (const [label, value] of rows) {
    const row = document.createElement("div"),
      term = document.createElement("dt"),
      definition = document.createElement("dd");
    term.textContent = label;
    definition.textContent = value;
    row.append(term, definition);
    facts.append(row);
  }
  card.append(heading, command, facts);
  if (model.warnings?.length) {
    const warning = document.createElement("p");
    warning.className = "console-compare-warning";
    warning.textContent = model.warnings.join(" ");
    card.append(warning);
  }
  return card;
}

function showModelAudit(audit = { models: [], comparisons: [] }) {
  modelAuditNow = audit;
  const root = $("console-model-audit"),
    models = audit.models ?? [],
    comparisons = audit.comparisons ?? [];
  root.replaceChildren();
  const coefficientTools = $("console-model-tools"),
    coefficientTable = $("console-coefficient-table");
  // With one fit, put its three familiar coefficient rows within the first
  // inspection screen. For pairs, show the sample and change evidence first.
  if (models.length === 1) root.before(coefficientTools, coefficientTable);
  else root.after(coefficientTools, coefficientTable);
  const inspect = $("console-inspect-models");
  const jump = $("console-inspect-from-editor");
  $("console-compare-jump").hidden = comparisons.length === 0;
  inspect.hidden = models.length === 0;
  inspect.textContent = `Inspect ${models.length === 1 ? "model" : `models (${models.length})`}`;
  jump.hidden = models.length === 0;
  jump.textContent =
    models.length === 1 ? "Model ↓" : `Models (${models.length}) ↓`;
  $("console-model-count").textContent = models.length
    ? `${models.length} recent fitted ${models.length === 1 ? "model" : "models"}${audit.olderModels ? `; ${audit.olderModels} older (use estimates table to inspect them)` : ""}`
    : "No fitted models.";
  $("console-model-overview-label").textContent = models.length
    ? `${models.length} fitted ${models.length === 1 ? "model" : "models"}`
    : "No fitted models";
  $("console-model-overview").dataset.state = models.length ? "ready" : "empty";
  if (!models.length) {
    comparisonSelection = null;
    focusComparison = false;
    previousModelCount = 0;
    const prompt = document.createElement("p");
    prompt.textContent =
      "Run a model to inspect its sample, assumptions, and coefficients.";
    root.append(prompt);
    showCoefficients();
    return;
  }
  if (models.length < 2) {
    comparisonSelection = null;
    focusComparison = false;
  } else if (
    !comparisonSelection ||
    comparisonSelection[0] === comparisonSelection[1] ||
    comparisonSelection.some(
      (name) => !models.some((model) => model.name === name),
    )
  )
    comparisonSelection = models.slice(-2).map((model) => model.name);
  if (models.length > 3 && previousModelCount <= 3) focusComparison = true;
  previousModelCount = models.length;
  const heading = document.createElement("h3");
  heading.textContent = models.length === 1 ? "Fitted model" : "Specifications";
  const list = document.createElement("ul");
  list.className = "console-model-list";
  for (const [modelIndex, model] of models.entries()) {
    const item = document.createElement("li"),
      title = document.createElement("strong"),
      compact = document.createElement("span"),
      facts = document.createElement("dl");
    item.className = "console-model-card";
    title.textContent = model.name;
    const fit = model.fit;
    compact.className = "console-model-compact";
    const compactPrimary = document.createElement("span"),
      compactSecondary = document.createElement("span");
    compactPrimary.textContent = `${model.command || "model"} · outcome ${model.outcome || "unknown"} · reported N ${model.observations ?? "?"}`;
    compactSecondary.textContent = `${model.covariance} covariance${model.clusters !== null ? ` · ${model.clusters} clusters` : ""}${model.weight ? ` · ${model.weight}${model.weightExpression ? ` = ${model.weightExpression}` : " (expression unavailable)"}` : ""}${model.reference ? ` · ${model.reference} reference` : ""}${model.coefficientScale && model.coefficientScale !== "outcome units" ? ` · ${model.coefficientScale} coefficients` : ""}${fit?.rSquared !== null && fit?.rSquared !== undefined ? ` · R² ${fit.rSquared.toFixed(3)}` : ""}${fit?.rootMse !== null && fit?.rootMse !== undefined ? ` · root MSE ${fit.rootMse.toPrecision(4)}` : ""}${model.sampleKnown ? "" : " · sample identity unavailable"}`;
    compact.append(compactPrimary, compactSecondary);
    facts.className = "console-model-facts";
    const addFact = (label, value) => {
      const entry = document.createElement("div"),
        term = document.createElement("dt"),
        description = document.createElement("dd");
      term.textContent = label;
      description.textContent = value;
      entry.append(term, description);
      facts.append(entry);
    };
    addFact(
      "Estimator",
      model.command === "xtreg" && fit?.panelEstimator
        ? `xtreg, ${fit.panelEstimator}`
        : model.command || "model",
    );
    addFact("Outcome", model.outcome || "Unknown");
    addFact("Reported N", String(model.observations ?? "?"));
    addFact(
      "Inference",
      `${model.covariance} covariance${model.clusters !== null ? ` · ${model.clusters} clusters` : ""}${model.reference ? ` · ${model.reference} reference` : ""}`,
    );
    if (fit?.rSquared !== null && fit?.rSquared !== undefined)
      addFact("R²", fit.rSquared.toFixed(3));
    if (fit?.rootMse !== null && fit?.rootMse !== undefined)
      addFact("Root MSE", fit.rootMse.toPrecision(4));
    if (model.weight)
      addFact(
        "Weight",
        `${model.weight}${model.weightExpression ? ` = ${model.weightExpression}` : " (expression unavailable)"}`,
      );
    if (model.coefficientScale && model.coefficientScale !== "outcome units")
      addFact("Coefficient scale", `${model.coefficientScale} coefficients`);
    if (!model.sampleKnown) addFact("Sample identity", "Unavailable");
    item.append(title, compact, facts);
    if (model.sampleAudit) {
      const audit = model.sampleAudit,
        used = audit.distinctUsed,
        total = audit.rowsInMemory;
      if (
        Number.isSafeInteger(used) &&
        Number.isSafeInteger(total) &&
        total > 0 &&
        used >= 0 &&
        used <= total
      ) {
        const overview = document.createElement("div"),
          label = document.createElement("span"),
          meter = document.createElement("meter"),
          excluded = total - used;
        overview.className = "console-model-sample-overview";
        label.textContent = `${used.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} source rows used at fit · ${excluded.toLocaleString("en-US")} excluded`;
        meter.min = 0;
        meter.max = total;
        meter.value = used;
        meter.setAttribute(
          "aria-label",
          `${model.name} fit-time source rows used`,
        );
        overview.append(label, meter);
        item.append(overview);
      }
    }
    if (model.command === "xtreg" && fit) {
      const summary = document.createElement("p"),
        estimator =
          { fe: "fixed effects", re: "random effects", be: "between effects" }[
            fit.panelEstimator
          ] ?? "panel model",
        shown = (value) => (value === null ? "unavailable" : value.toFixed(3));
      summary.className = "console-model-panel-fit";
      summary.textContent = `Panel fit (${estimator}): ${fit.panels === null ? "panel count unavailable" : `${fit.panels.toLocaleString("en-US")} panels`}; within R² ${shown(fit.withinRSquared)}, between R² ${shown(fit.betweenRSquared)}, overall R² ${shown(fit.overallRSquared)}.`;
      item.append(summary);
    }
    if (model.convergence) {
      const convergence = model.convergence,
        summary = document.createElement("p");
      summary.className = convergence.converged
        ? "console-model-convergence"
        : "console-model-sample-warning";
      summary.textContent = `${convergence.converged ? "Converged" : "Convergence not achieved"}${convergence.iterations === null ? "" : ` after ${convergence.iterations} ${convergence.iterations === 1 ? "iteration" : "iterations"}`}. Log likelihood ${convergence.logLikelihood === null ? "unavailable" : convergence.logLikelihood.toPrecision(6)}; pseudo R² ${convergence.pseudoRSquared === null ? "unavailable" : convergence.pseudoRSquared.toPrecision(4)}.${convergence.perfectExcluded ? ` ${convergence.perfectExcluded} complete-case ${convergence.perfectExcluded === 1 ? "row was" : "rows were"} excluded by perfect prediction.` : ""}${convergence.converged ? "" : " Coefficients and standard errors are provisional; 95% intervals are suppressed."}`;
      item.append(summary);
    }
    for (const [variation, within] of [
      [model.conditionalVariation, false],
      [model.withinVariation, true],
    ]) {
      if (!variation?.length) continue;
      const details = document.createElement("details"),
        heading = document.createElement("summary"),
        explanation = document.createElement("p"),
        terms = document.createElement("ul");
      details.className = within
        ? "console-model-within-variation"
        : "console-model-conditional-variation";
      heading.textContent = within
        ? "Variation behind FE coefficients"
        : "Variation behind OLS coefficients";
      explanation.textContent = within
        ? "For each slope, the retained share is the weighted within-panel variation left after the other fitted slopes are projected out. RMS values are in the predictor’s units. This describes the fitted design; it does not establish exogeneity or a causal effect."
        : `For each slope, the retained share is its fitted-sample variation left after the other estimated predictors are projected out${model.hasConstant ? " and the mean is removed" : " (about zero, because this model has no constant)"}. The RMS values use the fit's weights and are in the predictor's units. This describes separation among included predictors; it does not establish exogeneity, precision, or a causal effect.`;
      details.append(heading, explanation, terms);
      let shown = 0;
      const appendTerms = () => {
        for (const term of variation.slice(shown, shown + 10)) {
          const row = document.createElement("li"),
            label = document.createElement("strong");
          label.textContent = `${term.term}: `;
          row.append(label);
          const raw = within ? term.rawWithinRms : term.rawRms;
          const conditional = within
            ? term.conditionalWithinRms
            : term.conditionalRms;
          if (
            term.retainedShare === null ||
            raw === null ||
            conditional === null
          ) {
            row.append("conditional variation unavailable");
          } else {
            const meter = document.createElement("meter");
            meter.min = 0;
            meter.max = 1;
            meter.value = term.retainedShare;
            meter.setAttribute(
              "aria-label",
              `${term.term} retained ${within ? "within " : ""}variation`,
            );
            const percent = 100 * term.retainedShare,
              shownPercent =
                percent > 0 && percent < 0.05
                  ? percent.toExponential(2)
                  : percent.toFixed(1);
            row.append(
              `${shownPercent}% retained · raw RMS ${raw.toPrecision(4)} · conditional RMS ${conditional.toPrecision(4)} `,
              meter,
            );
          }
          terms.append(row);
        }
        shown = Math.min(shown + 10, variation.length);
      };
      appendTerms();
      if (variation.length > 10) {
        const more = document.createElement("button");
        more.type = "button";
        more.textContent = "Show next 10 terms";
        more.addEventListener("click", () => {
          appendTerms();
          if (shown === variation.length) more.remove();
        });
        details.append(more);
      }
      item.append(details);
    }
    if (model.inputWeightSummary) {
      const held = model.inputWeightSummary,
        summary = document.createElement("p"),
        format = (value) =>
          value.toLocaleString("en-US", { maximumSignificantDigits: 6 });
      summary.textContent = `Input weights at fit: ${format(held.minimum)} to ${format(held.maximum)} across ${held.distinctRows.toLocaleString("en-US")} distinct source observations, before estimator scaling.`;
      item.append(summary);
    }
    if (model.outcomeValueSummary || model.designFingerprintColumns !== null) {
      const details = document.createElement("details"),
        summary = document.createElement("summary");
      details.className = "console-model-fit-data";
      summary.textContent = "Fit-time outcome and design";
      details.append(summary);
      if (model.outcomeValueSummary) {
        const held = model.outcomeValueSummary,
          note = document.createElement("p"),
          format = (value) =>
            value.toLocaleString("en-US", { maximumSignificantDigits: 6 });
        note.textContent = `Outcome at fit: ${format(held.minimum)} to ${format(held.maximum)} across ${held.distinctRows.toLocaleString("en-US")} distinct source observations.`;
        details.append(note);
      }
      if (model.designFingerprintColumns !== null) {
        const note = document.createElement("p");
        note.textContent = `Predictor fingerprint at fit: ${model.designFingerprintColumns} realized design ${model.designFingerprintColumns === 1 ? "column" : "columns"}.`;
        details.append(note);
      }
      item.append(details);
    }
    if (model.termConstruction?.terms.length) {
      const details = document.createElement("details"),
        summary = document.createElement("summary"),
        intro = document.createElement("p"),
        search = document.createElement("input"),
        count = document.createElement("p"),
        list = document.createElement("dl"),
        { terms, unavailable } = model.termConstruction;
      details.className = "console-model-term-construction";
      summary.textContent = "How model terms were formed";
      intro.textContent =
        "These are the model terms recorded at fit. They do not reconstruct earlier data cleaning or generated-variable formulas.";
      search.type = "search";
      search.placeholder = "Find a term or source variable";
      search.setAttribute("aria-label", `Find terms in ${model.name}`);
      count.className = "console-model-term-count";
      list.className = "console-model-term-list";
      const render = () => {
        const query = search.value.trim().toLocaleLowerCase(),
          matching = terms.filter((term) =>
            `${term.term} ${term.construction}`
              .toLocaleLowerCase()
              .includes(query),
          );
        list.replaceChildren();
        for (const term of matching.slice(0, 40)) {
          const row = document.createElement("div"),
            name = document.createElement("dt"),
            code = document.createElement("code"),
            status = document.createElement("span"),
            definition = document.createElement("dd");
          code.textContent = term.term;
          status.className = `console-model-term-status is-${term.status}`;
          status.textContent =
            term.status === "base"
              ? "Reference"
              : term.status === "omitted"
                ? "Omitted"
                : "Estimated";
          definition.textContent = term.construction;
          name.append(code, status);
          row.append(name, definition);
          list.append(row);
        }
        count.textContent = `${matching.length} ${matching.length === 1 ? "term" : "terms"} match${matching.length > 40 ? "; showing the first 40" : ""}${unavailable ? ` · ${unavailable} term ${unavailable === 1 ? "recipe is" : "recipes are"} unavailable` : ""}.`;
      };
      search.addEventListener("input", render);
      render();
      details.append(summary, intro, search, count, list);
      item.append(details);
    }
    if (model.preparationTrail?.total) {
      const details = document.createElement("details"),
        summary = document.createElement("summary"),
        intro = document.createElement("p"),
        search = document.createElement("input"),
        count = document.createElement("p"),
        list = document.createElement("ol"),
        { commands, omitted } = model.preparationTrail;
      details.className = "console-model-preparation";
      summary.textContent = "Data preparation before this fit";
      intro.textContent =
        "Selected commands that completed before this fit. The trail may include earlier datasets or omit other changes; it does not prove variable lineage.";
      search.type = "search";
      search.placeholder = "Find a variable or command";
      search.setAttribute(
        "aria-label",
        `Find preparation commands for ${model.name}`,
      );
      count.className = "console-model-term-count";
      list.className = "console-model-preparation-list";
      const render = () => {
        const query = search.value.trim().toLocaleLowerCase(),
          matching = commands.filter((entry) =>
            entry.text.toLocaleLowerCase().includes(query),
          );
        list.replaceChildren();
        for (const entry of matching) {
          const row = document.createElement("li"),
            code = document.createElement("code");
          code.textContent = entry.text;
          row.append(code);
          if (entry.shortened)
            row.append(" · command shortened at 1,000 characters");
          list.append(row);
        }
        count.textContent = `${matching.length} recorded ${matching.length === 1 ? "command" : "commands"} match${omitted ? ` · ${omitted} earlier ${omitted === 1 ? "command is" : "commands are"} outside this view` : ""}.`;
      };
      search.addEventListener("input", render);
      render();
      details.append(summary, intro, search, count, list);
      item.append(details);
    }
    for (const message of model.warnings ?? []) {
      const warning = document.createElement("p");
      warning.className = "console-model-sample-warning";
      warning.textContent = message;
      item.append(warning);
    }
    if (model.specification) {
      const details = document.createElement("details"),
        summary = document.createElement("summary"),
        code = document.createElement("code");
      details.className = "console-model-command";
      summary.textContent = "Fitted command";
      code.textContent = model.specification;
      details.append(summary, code);
      item.append(details);
    }
    if (model.sampleMarkerChanged) {
      const warning = document.createElement("p");
      warning.className = "console-model-sample-warning";
      warning.textContent =
        "The active e(sample) marker differs from this fit's sample. Refit or restore saved estimates before commands that use e(sample).";
      item.append(warning);
    }
    if (model.sampleAudit) {
      const audit = model.sampleAudit,
        count = (n) => n.toLocaleString("en-US"),
        details = document.createElement("details"),
        summary = document.createElement("summary"),
        stages = document.createElement("ul");
      details.className = "console-sample-route";
      stages.className = "console-sample-stages";
      summary.textContent = `Sample route: ${count(audit.distinctUsed)} of ${count(audit.rowsInMemory)} rows in memory at fit`;
      details.append(summary);
      const steps = sampleStageSteps(audit) ?? [];
      const routeConsistent =
        Number.isSafeInteger(audit.rowsInMemory) &&
        audit.rowsInMemory > 0 &&
        Number.isSafeInteger(audit.distinctUsed) &&
        steps.every(([n]) => Number.isSafeInteger(n) && n >= 0) &&
        audit.rowsInMemory - steps.reduce((sum, [n]) => sum + n, 0) ===
          audit.distinctUsed;
      if (!routeConsistent) {
        const warning = document.createElement("p");
        warning.className = "console-model-sample-warning";
        warning.textContent =
          "The sample-route counts do not reconcile, so the attrition chart is unavailable.";
        details.append(warning);
      }
      let remaining = audit.rowsInMemory;
      for (const [n, reason, stage] of steps) {
        remaining -= n;
        if (!n) continue;
        const row = document.createElement("li");
        row.className = "console-sample-stage";
        row.textContent = `${count(n)} ${reason}`;
        if (routeConsistent) {
          const progress = document.createElement("div"),
            remainingLabel = document.createElement("span"),
            meter = document.createElement("meter");
          progress.className = "console-sample-stage-progress";
          remainingLabel.textContent = `${count(remaining)} of ${count(audit.rowsInMemory)} source rows remain`;
          meter.className = "console-sample-stage-meter";
          meter.min = 0;
          meter.max = audit.rowsInMemory;
          meter.value = remaining;
          meter.setAttribute(
            "aria-label",
            `${model.name}: source rows remaining after ${reason}`,
          );
          progress.append(remainingLabel, meter);
          row.append(progress);
        }
        if (
          reason === "missing outcome or predictor value" &&
          audit.missingVariables?.length
        ) {
          const variables = document.createElement("ul");
          for (const field of audit.missingVariables) {
            const entry = document.createElement("li");
            entry.textContent = `${count(field.missingRows)} missing ${field.role} ${field.name}`;
            variables.append(entry);
          }
          if (
            audit.missingVariables.reduce(
              (total, field) => total + field.missingRows,
              0,
            ) > n
          ) {
            const overlap = document.createElement("li");
            overlap.textContent =
              "Some rows are missing more than one model variable.";
            variables.append(overlap);
          }
          row.append(variables);
        }
        if (stage && model.sampleKnown) {
          const show = document.createElement("button"),
            observations = document.createElement("div");
          show.type = "button";
          show.className = "console-sample-action";
          show.textContent = "Inspect observations";
          observations.className = "console-sample-observations";
          show.setAttribute(
            "aria-label",
            `Inspect observations excluded for ${reason} in ${model.name}`,
          );
          show.addEventListener("click", async () => {
            show.disabled = true;
            try {
              await appendSampleExclusions(
                observations,
                modelIndex,
                model.name,
                stage,
                0,
              );
              show.remove();
            } catch (error) {
              show.disabled = false;
              observations.textContent = error.message;
            }
          });
          row.append(" ", show, observations);
        }
        stages.append(row);
      }
      if (!stages.childElementCount) {
        const row = document.createElement("li");
        row.textContent = "Every row in memory at fit entered this estimate.";
        stages.append(row);
      }
      details.append(stages);
      item.append(details);
    }
    if (
      ["regress", "xtreg", "logit", "probit", "poisson"].includes(model.command)
    ) {
      const details = document.createElement("details"),
        summary = document.createElement("summary"),
        content = document.createElement("div");
      details.className = "console-model-diagnostics";
      const panelMode =
        model.command === "xtreg" ? model.fit?.panelEstimator : null;
      const binaryMode = ["logit", "probit"].includes(model.command),
        countMode = model.command === "poisson";
      summary.textContent = panelMode
        ? `Inspect ${panelMode.toUpperCase()} observation residuals and conditional fitted values`
        : binaryMode
          ? "Inspect fit-time probabilities and outcome residuals"
          : countMode
            ? "Inspect fit-time mean counts and outcome residuals"
            : "Inspect fit-time residuals and fitted values";
      content.className = "console-model-diagnostic-content";
      let loaded = false;
      details.addEventListener("toggle", async () => {
        if (!details.open || loaded) return;
        loaded = true;
        content.textContent = "Preparing the fit-time plot…";
        const request = { modelIndex, modelName: model.name };
        try {
          const data = await ask({
            kind: "model-diagnostic-rows",
            request,
          });
          if (!details.isConnected) return;
          const note = document.createElement("p"),
            figure = document.createElement("div");
          note.className = "console-diagnostic-note";
          note.textContent = `${data.points.length.toLocaleString("en-US")} of ${data.total.toLocaleString("en-US")} distinct fitted source rows shown. ${data.total > data.points.length ? "Points are spread across fit order and include the 20 largest absolute residuals. " : ""}Axes use all fitted rows. Dot size does not show weights; plotted values are fixed at fit.${panelMode ? ` Fitted is xb plus the estimated panel effect (xbu); residual is the observation-level e prediction.${panelMode === "be" ? " Between effects estimates coefficients from panel means; these dots are source observations, not the group-mean estimation residuals." : ""}` : ""}${binaryMode ? ` Each fitted value is a ${model.command === "logit" ? "logistic" : "normal-CDF"} probability; residual is the observed 0 or 1 minus that probability. These points show individual errors, not calibration or causal validity.` : ""}${countMode ? " Each fitted value is the Poisson conditional mean count; residual is the observed count minus that mean. These are raw response residuals, not Pearson or deviance residuals." : ""}${model.convergence && !model.convergence.converged ? " This fit did not converge; its displayed predictions are provisional." : ""}`;
          figure.className = "console-diagnostic-figure";
          content.replaceChildren(note, figure);
          mountDiagnosticPlot(figure, data, {
            modelName: model.name,
            outcome: model.outcome,
            fittedLabel: panelMode
              ? "Conditional fitted value (xbu)"
              : binaryMode
                ? "Predicted probability"
                : countMode
                  ? "Predicted mean count"
                  : "Fitted value",
            residualLabel: panelMode
              ? "Observation residual (e)"
              : binaryMode || countMode
                ? "Outcome minus prediction"
                : "Residual",
            inspect: (at) =>
              ask({
                kind: "model-diagnostic-point",
                request: { ...request, at },
              }),
            openRow: (observation) => browser.open(`in ${observation}`, false),
            download: (svg) => {
              hand(
                new TextEncoder().encode(svg),
                "fit-time-residuals.svg",
                "image/svg+xml",
              );
              status.textContent = "Downloaded the plotted diagnostic SVG.";
            },
          });
        } catch (error) {
          content.textContent = error.message;
          loaded = false;
        }
      });
      details.append(summary, content);
      item.append(details);
    }
    const destinations = [
      ["Sample", ".console-sample-route", "sample"],
      ["Terms", ".console-model-term-construction", "terms"],
      ["Preparation", ".console-model-preparation", "preparation"],
      ["Plot", ".console-model-diagnostics", "plot"],
    ];
    const available = destinations
      .map(([label, selector, kind]) => ({
        label,
        kind,
        target: item.querySelector(selector),
      }))
      .filter(({ target }) => target);
    if (available.length > 1) {
      const navigation = document.createElement("nav"),
        caption = document.createElement("span");
      navigation.className = "console-model-explore";
      navigation.setAttribute("aria-label", `Explore ${model.name} fit`);
      caption.textContent = "Explore this fit";
      navigation.append(caption);
      for (const { label, kind, target } of available) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `console-model-explore-${kind}`;
        button.textContent = `${label} ↓`;
        button.addEventListener("click", () => {
          target.open = true;
          target.querySelector("summary")?.focus({ preventScroll: true });
          target.scrollIntoView({ block: "start" });
        });
        navigation.append(button);
      }
      (item.querySelector(".console-model-sample-overview") ?? facts).after(
        navigation,
      );
    }
    list.append(item);
  }
  if (comparisons.length) {
    const workspace = document.createElement("section"),
      compareHeading = document.createElement("h3"),
      controls = document.createElement("div"),
      selectedModels = document.createElement("div"),
      overlap = document.createElement("div"),
      summary = document.createElement("details"),
      summaryHeading = document.createElement("summary"),
      discordant = document.createElement("section"),
      download = document.createElement("button"),
      all = document.createElement("details"),
      allSummary = document.createElement("summary"),
      pairs = document.createElement("ul");
    workspace.className = "console-compare-workspace";
    workspace.id = "console-comparison";
    compareHeading.textContent = "Compare two fits";
    compareHeading.id = "console-comparison-title";
    compareHeading.tabIndex = -1;
    controls.className = "console-compare-controls";
    selectedModels.className = "console-compare-models";
    overlap.className = "console-compare-overlap";
    summary.className = "console-compare-summary";
    summaryHeading.textContent = "Full comparison record";
    summary.append(summaryHeading);
    discordant.className = "console-compare-discordant";
    download.type = "button";
    download.className = "quiet-button";
    download.textContent = "Download comparison summary";
    all.className = "console-compare-all";
    allSummary.textContent = `All ${comparisons.length} pairwise checks`;
    all.append(allSummary);
    const selectedPair = () =>
      comparisons.find(
        (pair) =>
          (pair.a === comparisonSelection[0] &&
            pair.b === comparisonSelection[1]) ||
          (pair.b === comparisonSelection[0] &&
            pair.a === comparisonSelection[1]),
      );
    const selected = () =>
      comparisonSelection.map((name) =>
        models.find((model) => model.name === name),
      );
    const render = () => {
      selectedModels.replaceChildren(...selected().map(comparisonModelCard));
      const pair = selectedPair();
      const detail = document.createElement("p");
      detail.textContent = comparisonText(pair, comparisonSelection);
      summary.replaceChildren(summaryHeading, detail);
      changeMap.replaceWith(
        (changeMap = comparisonChangeMap(pair, selected())),
      );
      discordant.replaceChildren();
      if (pair.overlap === null) {
        overlap.replaceChildren(sampleOverlapFigure(pair, comparisonSelection));
        return;
      }
      const counts = [
          comparisonSelection[0] === pair.a ? pair.onlyA : pair.onlyB,
          comparisonSelection[1] === pair.b ? pair.onlyB : pair.onlyA,
        ],
        rowActions = [];
      for (const side of [0, 1]) {
        if (!counts[side]) continue;
        const first = models.findIndex(
            (model) => model.name === comparisonSelection[side],
          ),
          other = models.findIndex(
            (model) => model.name === comparisonSelection[1 - side],
          ),
          button = document.createElement("button"),
          rows = document.createElement("div");
        button.type = "button";
        button.className = "quiet-button";
        button.textContent = `Inspect ${counts[side]} rows only in ${comparisonSelection[side]}`;
        rows.className = "console-compare-discordant-rows";
        rows.tabIndex = -1;
        rowActions[side] = { button, rows };
        button.addEventListener("click", async () => {
          button.disabled = true;
          try {
            await appendPairSampleRows(
              rows,
              { index: first, name: comparisonSelection[side] },
              { index: other, name: comparisonSelection[1 - side] },
              0,
            );
            button.remove();
            rows.focus({ preventScroll: true });
            rows.scrollIntoView({ block: "nearest" });
          } catch (error) {
            button.disabled = false;
            rows.textContent = error.message;
          }
        });
        discordant.append(button, rows);
      }
      overlap.replaceChildren(
        sampleOverlapFigure(pair, comparisonSelection, (side) => {
          const action = rowActions[side];
          if (!action) return;
          if (action.button.isConnected) action.button.click();
          else {
            action.rows.focus({ preventScroll: true });
            action.rows.scrollIntoView({ block: "nearest" });
          }
        }),
      );
    };
    const select = (side) => {
      const label = document.createElement("label"),
        field = document.createElement("select");
      field.id = `console-compare-${side}`;
      label.htmlFor = field.id;
      label.textContent = side === "a" ? "First fit" : "Second fit";
      for (const model of models) {
        const option = document.createElement("option");
        option.value = model.name;
        option.textContent = model.name;
        field.append(option);
      }
      field.value = comparisonSelection[side === "a" ? 0 : 1];
      controls.append(label, field);
      return field;
    };
    const first = select("a"),
      second = select("b");
    let changeMap = document.createElement("section");
    let focus;
    if (models.length > 2) {
      const label = document.createElement("label");
      focus = document.createElement("input");
      focus.type = "checkbox";
      focus.id = "console-compare-focus";
      focus.checked = focusComparison;
      label.htmlFor = focus.id;
      label.className = "console-compare-focus";
      label.append(focus, " Focus this pair in the table and plot");
      controls.append(label);
      focus.addEventListener("change", () => {
        focusComparison = focus.checked;
        showCoefficients();
      });
    }
    const update = (side) => {
      const before = [...comparisonSelection];
      comparisonSelection = [first.value, second.value];
      if (comparisonSelection[0] === comparisonSelection[1]) {
        if (side === "a") second.value = before[0];
        else first.value = before[1];
        comparisonSelection = [first.value, second.value];
      }
      if (focus) {
        focusComparison = true;
        focus.checked = true;
      }
      render();
      showCoefficients();
    };
    first.addEventListener("change", () => update("a"));
    second.addEventListener("change", () => update("b"));
    render();
    download.addEventListener("click", () => {
      const chosen = selected(),
        payload = {
          format: "econometrics-kit-model-comparison",
          schemaVersion: 1,
          exportedAt: new Date().toISOString(),
          models: chosen,
          comparison: selectedPair(),
          selectedOrder: [...comparisonSelection],
          olderModelsOutsideView: audit.olderModels ?? 0,
          note: "Fit-time summary only. Download the project ZIP to preserve data, scripts, and software version for a clean rerun.",
        },
        filePart = (name) =>
          name.replace(/[^a-z0-9_-]+/gi, "-").slice(0, 32) || "fit";
      hand(
        new TextEncoder().encode(JSON.stringify(payload, null, 2) + "\n"),
        `model-comparison-${filePart(chosen[0].name)}-${filePart(chosen[1].name)}.json`,
        "application/json",
      );
      status.textContent = `Downloaded the fit-time comparison of ${chosen[0].name} and ${chosen[1].name}. Download the project ZIP for a clean rerun.`;
    });
    for (const pair of comparisons) {
      const item = document.createElement("li");
      item.textContent = comparisonText(pair);
      pairs.append(item);
    }
    all.append(pairs);
    workspace.append(
      compareHeading,
      controls,
      overlap,
      changeMap,
      summary,
      selectedModels,
      discordant,
      download,
      all,
    );
    root.append(workspace);
  }
  if (models.length > 3) {
    const specifications = document.createElement("details"),
      summary = document.createElement("summary");
    specifications.className = "console-compare-specifications";
    summary.textContent = `Inspect all ${models.length} fitted specifications`;
    specifications.append(summary, heading, list);
    root.append(specifications);
  } else root.append(heading, list);
  if (comparisons.length) {
    const details = document.createElement("details"),
      summary = document.createElement("summary"),
      note = document.createElement("p");
    details.className = "console-compare-method-note";
    summary.textContent = "How sample and design comparisons work";
    note.textContent = `Overlap counts distinct source rows used when each model was fitted. Reported N can differ with frequency weights. A sample change can move a coefficient even when the specification is unchanged. Differing predictor fingerprints establish changed fit-time design values; matching fingerprints cannot prove equality because hashes can collide.${models.some((model) => model.command === "xtreg") ? " Within, between, and overall panel R² summarize different variation; compare like measures and samples." : ""}`;
    details.append(summary, note);
    root.append(details);
  }
  showCoefficients();
}
function jumpToModels() {
  jumpToDrawer("drawer-models");
}
$("console-compare-jump").addEventListener("click", () => {
  const heading = $("console-comparison-title");
  if (!heading) return;
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ block: "start" });
});
function jumpToDrawer(id) {
  const drawer = $(id);
  // Let the jump use the drawer's full height before calculating scroll range.
  drawer.classList.add("console-jump-open");
  drawer.open = true;
  drawer.scrollIntoView({ block: "start" });
  drawer.querySelector("summary").focus({ preventScroll: true });
  requestAnimationFrame(() => drawer.classList.remove("console-jump-open"));
}
$("console-inspect-models").addEventListener("click", jumpToModels);
$("console-inspect-from-editor").addEventListener("click", jumpToModels);
$("console-model-overview").addEventListener("click", jumpToModels);
$("console-data-overview").addEventListener("click", () =>
  jumpToDrawer(memoryNow.variables.length ? "drawer-variables" : "drawer-data"),
);
$("console-model-term-filter").addEventListener("input", showCoefficients);
function showVariables(memory) {
  memoryNow = memory;
  showModelAudit(memory.modelAudit);
  const table = $("console-variable-table"),
    body = table.querySelector("tbody"),
    before = known;
  known = new Set(memory.variables.map((v) => v.name));
  body.textContent = "";
  const rows = memory.variables.map((variable, k) => ({ ...variable, k }));
  if (variableOrder) {
    const { key, descending } = variableOrder,
      sign = descending ? -1 : 1;
    rows.sort(
      (a, b) =>
        sign *
          String(a[key] ?? "").localeCompare(String(b[key] ?? ""), "en", {
            numeric: true,
          }) || a.k - b.k,
    );
  }
  for (const th of table.querySelectorAll("th[data-key]"))
    th.setAttribute(
      "aria-sort",
      variableOrder?.key === th.dataset.key
        ? variableOrder.descending
          ? "descending"
          : "ascending"
        : "none",
    );
  for (const variable of rows) {
    const row = document.createElement("tr"),
      name = document.createElement("td"),
      insert = document.createElement("button");
    row.dataset.search =
      `${variable.name} ${variable.label} ${variable.valueLabel}`.toLowerCase();
    insert.type = "button";
    insert.className = "console-name";
    insert.textContent = variable.name;
    insert.title = `Put ${variable.name} where you are typing`;
    insert.addEventListener("click", () => {
      // In the map a name goes to the field last used there.
      if (mapping) {
        if (!map.insert(variable.name))
          status.textContent =
            "Select a field in a step first; the name goes there.";
      } else if (typingAt === "command" && !commandLine.disabled)
        // As in Stata, a name clicked while a command is being typed goes
        // into the command.
        typeCommand(variable.name);
      else typeInto(variable.name, false);
    });
    name.append(insert);
    row.append(name);
    // A variable this run created is marked for a moment.
    if (before && !before.has(variable.name)) row.className = "is-new";
    // In the order of Stata's Variables window.
    for (const text of [variable.label, variable.type, variable.format]) {
      const cell = document.createElement("td");
      cell.textContent = text;
      row.append(cell);
    }
    // A value label shows what its numbers stand for, on request, in a
    // row of its own under the variable.
    const labelCell = document.createElement("td"),
      pairs = memory.labels?.[variable.valueLabel];
    row.append(labelCell);
    body.append(row);
    if (variable.valueLabel && pairs?.values.length) {
      const toggle = document.createElement("button"),
        values = document.createElement("tr"),
        cell = document.createElement("td");
      toggle.type = "button";
      toggle.className = "console-label-toggle";
      toggle.textContent = variable.valueLabel;
      toggle.setAttribute("aria-expanded", "false");
      toggle.title = `What the values of ${variable.valueLabel} stand for`;
      values.className = "console-label-row";
      values.hidden = true;
      values.dataset.search = row.dataset.search;
      cell.colSpan = 5;
      cell.textContent =
        `${variable.valueLabel}: ` +
        pairs.values.map(([value, text]) => `${value} = ${text}`).join("; ") +
        (pairs.count > pairs.values.length
          ? `; and ${pairs.count - pairs.values.length} more`
          : "");
      values.append(cell);
      toggle.addEventListener("click", () => {
        const open = toggle.getAttribute("aria-expanded") !== "true";
        toggle.setAttribute("aria-expanded", String(open));
        values.hidden = !open;
      });
      labelCell.append(toggle);
      body.append(values);
    } else labelCell.textContent = variable.valueLabel ?? "";
  }
  // On a phone the rows are laid out as cards (console.css), which takes
  // a table's own roles away in some browsers; they are given explicitly.
  table.setAttribute("role", "table");
  for (const part of table.querySelectorAll("thead, tbody"))
    part.setAttribute("role", "rowgroup");
  for (const row of table.querySelectorAll("tr"))
    row.setAttribute("role", "row");
  for (const cell of table.querySelectorAll("th"))
    cell.setAttribute("role", "columnheader");
  for (const cell of table.querySelectorAll("td"))
    cell.setAttribute("role", "cell");
  table.hidden = !memory.variables.length;
  $("console-variable-tools").hidden = !memory.variables.length;
  filterVariables();
  // The list opens by itself the first time there is something in it.
  if (memory.variables.length && !opened) {
    opened = true;
    $("drawer-variables").open = true;
  }
  map.setNames(
    memory.variables
      .map((variable) => variable.name)
      // estimates store keeps a marker variable that is not the student's.
      .filter((name) => !name.startsWith("_est_")),
  );
  // Each file in the session's folder can be downloaded: a dataset saved
  // with save, a CSV from export delimited, a log, a workbook.
  const folder = $("console-files");
  folder.textContent = memory.files.length ? "" : "none";
  memory.files.forEach((name, k) => {
    const link = document.createElement("button");
    link.type = "button";
    link.className = "console-file-link";
    link.textContent = name;
    // Named as a copy to keep, not as the Download of Your files.
    link.setAttribute("aria-label", `Save a copy of ${name} to this computer`);
    link.title = `Save a copy of ${name} to this computer`;
    link.addEventListener("click", () => downloadFile(name));
    folder.append(...(k ? [", "] : []), link);
  });
  $("browse-summary").textContent = memory.variables.length
    ? `Sort, search and edit the ${memory.observations.toLocaleString("en-US")} observations`
    : "";
  $("console-memory").textContent = memory.variables.length
    ? `${memory.observations.toLocaleString("en-US")} observations, ${memory.variables.length} variable${memory.variables.length === 1 ? "" : "s"}${memory.sortedBy.length ? `, sorted by ${memory.sortedBy.join(" ")}` : ""}.`
    : "No data in memory.";
  $("console-data-overview-label").textContent = memory.variables.length
    ? `${memory.observations.toLocaleString("en-US")} rows · ${memory.variables.length} variables`
    : "Choose data";
  $("console-data-overview-action").textContent = memory.variables.length
    ? "Inspect variables →"
    : "Add or inspect data →";
  $("console-data-overview").dataset.state = memory.variables.length
    ? "ready"
    : "empty";
}

/** Shows the variables whose name or labels hold what is typed. */
function filterVariables() {
  const wanted = $("console-variable-filter").value.trim().toLowerCase(),
    rows = [
      ...document.querySelectorAll(
        "#console-variable-table tbody tr:not(.console-label-row)",
      ),
    ];
  let shown = 0;
  for (const row of rows) {
    row.hidden = !!wanted && !row.dataset.search.includes(wanted);
    // A value label's own row goes with its variable.
    const values = row.nextElementSibling;
    if (values?.classList.contains("console-label-row"))
      values.hidden =
        row.hidden ||
        row
          .querySelector(".console-label-toggle")
          ?.getAttribute("aria-expanded") !== "true";
    if (!row.hidden) shown++;
  }
  $("console-variable-found").textContent = !wanted
    ? ""
    : shown
      ? `${shown} of ${rows.length} variables.`
      : "No variable matches.";
}
$("console-variable-filter").addEventListener("input", filterVariables);
for (const th of document.querySelectorAll(
  "#console-variable-table th[data-key]",
))
  th.querySelector("button").addEventListener("click", () => {
    const key = th.dataset.key;
    variableOrder =
      variableOrder?.key !== key
        ? { key, descending: false }
        : variableOrder.descending
          ? null
          : { key, descending: true };
    showVariables(memoryNow);
  });

// ----- the results -----
function append(text, className) {
  const span = document.createElement("span");
  if (className) span.className = className;
  span.textContent = text;
  output.append(span);
}
// Mark numbers and table rules so both result schemes can style them without
// changing the text of the log.
// A table rule is marked too, so that it can be drawn as a line.
function linesOf(text, plain) {
  const block = document.createElement("span");
  if (plain || text.length > 20000) {
    block.textContent = text;
    return block;
  }
  for (const piece of pieces(text)) {
    if (piece.kind === "text") {
      block.append(piece.text);
      continue;
    }
    const span = document.createElement("span");
    span.className = `console-${piece.kind}`;
    span.textContent = piece.text;
    block.append(span);
  }
  return block;
}
// Marks in a graph appear in turn: points, then lines, then bars. The rules
// travel inside the image, which is still shown as an image.
const DRAWN = `<style>
@keyframes pop{from{opacity:0;transform:scale(.2)}}
@keyframes draw{from{stroke-dasharray:0 4000}to{stroke-dasharray:4000 0}}
@keyframes show{from{opacity:0}}
circle{transform-box:fill-box;transform-origin:center;animation:pop .45s cubic-bezier(.2,.9,.3,1.4) backwards}
circle:nth-of-type(5n+2){animation-delay:.08s}circle:nth-of-type(5n+3){animation-delay:.16s}
circle:nth-of-type(5n+4){animation-delay:.24s}circle:nth-of-type(5n){animation-delay:.32s}
polyline,path{animation:draw 1.1s .3s ease-out backwards}
rect[fill-opacity]{animation:show .5s ease-out backwards}
rect[fill-opacity]:nth-of-type(4n+3){animation-delay:.1s}rect[fill-opacity]:nth-of-type(4n){animation-delay:.2s}
rect[fill-opacity]:nth-of-type(4n+1){animation-delay:.3s}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>`;
function graphOf(graph) {
  // The SVG is produced by this site's own code from numbers and escaped
  // text, and is shown as an image, not inserted as markup.
  const figure = document.createElement("img"),
    svg = still.matches
      ? graph.svg
      : graph.svg.replace(/(<svg[^>]*>)/, `$1${DRAWN}`);
  figure.className = "console-graph";
  figure.alt = graph.description;
  // The image takes its height before it is decoded, from its proportions,
  // so that Results can scroll a new graph into view as soon as it is
  // added rather than to where an empty image ends.
  const box = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(graph.svg);
  if (box) {
    figure.width = Math.round(Number(box[1]));
    figure.height = Math.round(Number(box[2]));
  }
  figure.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  return figure;
}
/**
 * A record as Stata's log has it: the command, then what it printed, and
 * a blank line, which a comment or a blank line of the do-file has not, nor
 * output that ends with one already, as a table does.
 */
const recordText = (record) =>
  [...commandLines(record, record.width), ...shownLines(record)].join("\n") +
  (record.comment || record.lines.at(-1) === "" ? "" : "\n");
/** How many lines at the end of a record are its error. */
const faultOf = (record) =>
  record.rc ? Math.min(record.lines.length, record.fault ?? 2) : 0;
/**
 * A record's lines as Results shows them: an error message wider than the
 * linesize is broken as Stata breaks it (each line stays one entry).
 */
function shownLines(record) {
  const red = new Set(record.errorLines ?? []),
    from = record.lines.length - faultOf(record);
  return record.lines.map((line, k) =>
    k >= from || red.has(k)
      ? errorText(line, record.width ?? 79, record.command).join("\n")
      : line,
  );
}
/** A short name for a command, for the labels of its buttons. */
const brief = (command) =>
  command.length > 40 ? `${command.slice(0, 38)}…` : command;
function toolButton(text, label, act) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "console-tool";
  button.textContent = text;
  // The name a screen reader gives begins with the words on the button.
  if (label) button.setAttribute("aria-label", label);
  button.addEventListener("click", act);
  return button;
}
/** A command's entry in the help: what it does, how to write it, a link. */
function helpCard(name) {
  const card = document.createElement("span"),
    [summary, syntax] = HELP[name] ?? [],
    link = document.createElement("a");
  card.className = "console-help-card";
  if (summary) {
    const what = document.createElement("span"),
      how = document.createElement("code");
    what.className = "console-help-what";
    what.textContent = summary;
    how.textContent = syntax;
    card.append(what, how);
  }
  link.href = helpUrl(name);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = `Full reference for ${name}`;
  card.append(link);
  return card;
}
/** Opens the Commands list on one command's help. */
function showHelp(name) {
  const drawer = $("drawer-commands"),
    filter = $("console-filter");
  drawer.open = true;
  filter.value = name;
  filter.dispatchEvent(new CustomEvent("input", { detail: { only: true } }));
  const item = items[names.indexOf(name)];
  if (!item) return;
  const button = item.querySelector("button");
  if (button.getAttribute("aria-expanded") !== "true") button.click();
  item.scrollIntoView({ block: "center" });
  focusSoon(button);
}
/**
 * Focuses an element in a drawer that is opening: its content can take
 * the focus only once the opening has begun, so this tries for a moment.
 */
function focusSoon(element, tries = 20) {
  element.focus({ preventScroll: true });
  if (document.activeElement !== element && tries > 0)
    setTimeout(() => focusSoon(element, tries - 1), 30);
}
/** What the hints know of the session: names, value labels and files. */
const hintContext = () => ({
  commands: KNOWN,
  variables: memoryNow.variables,
  labels: memoryNow.labels ?? {},
  files: memoryNow.files ?? [],
  observations: memoryNow.observations,
});
/**
 * The plain hint under a command, with its help and a fix: under one that
 * failed, what went wrong; under one that ran, a note when its result
 * often surprises.
 */
function hintNode(record) {
  const advice = adviseRecord(record, hintContext());
  if (!advice) return null;
  const hint = document.createElement("span"),
    label = document.createElement("strong");
  hint.className = "console-hint";
  hint.setAttribute("role", "note");
  label.textContent = "Hint";
  hint.append(label, " ", advice.text);
  if (advice.fix)
    hint.append(
      " ",
      toolButton(
        `Try ${advice.fix}`,
        `Try ${advice.fix} (puts it at the command line)`,
        () => {
          commandLine.value = advice.fix;
          commandLine.focus();
        },
      ),
    );
  if (advice.help && names.includes(advice.help))
    hint.append(
      " ",
      toolButton(`help ${advice.help}`, "", () => showHelp(advice.help)),
    );
  return hint;
}
/**
 * What help was asked about: a command or topic, "" for help alone, or
 * null when the record is not a help command.
 */
function helpAsked(record) {
  const { word, rest } = commandParts(record.command);
  if (record.rc || resolveCommand(word, COMMANDS) !== "help") return null;
  return rest.trim().split(/\s+/)[0] ?? "";
}
/**
 * help on something that is not a command here: the site's reference library
 * topic, or, for help alone, its contents and the Commands list.
 */
function topicCard(topic) {
  const card = document.createElement("span"),
    what = document.createElement("span"),
    link = document.createElement("a");
  card.className = "console-help-card";
  what.className = "console-help-what";
  what.textContent = topic
    ? `${topic} is not a command that runs here; the full reference may have a page on it. The Commands list shows what runs here.`
    : "The Commands list shows every command that runs here, each with a line of help. Open the analysis-script library for worked examples.";
  link.href = topic ? helpUrl(topic) : helpUrl("contents");
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = topic
    ? `Full reference for ${topic}`
    : "Full reference contents";
  card.append(
    what,
    toolButton("Open the Commands list", "", () => {
      const drawer = $("drawer-commands"),
        filter = $("console-filter");
      drawer.open = true;
      filter.value = "";
      filter.dispatchEvent(new Event("input"));
      drawer.scrollIntoView({ block: "start" });
      focusSoon(filter);
    }),
    " ",
    link,
  );
  return card;
}
/** One command and what it printed, as it appears in the Results window. */
function recordNode(record) {
  // A comment, a blank line or #delimit in a do-file is echoed as Stata
  // echoes it, with no tools and no blank line after it.
  if (record.comment) {
    const block = document.createElement("span"),
      command = document.createElement("span");
    block.className = "console-record is-comment";
    block.text = recordText(record);
    command.className = "console-command";
    // Cut at the linesize as a command is; a blank line is a prompt alone.
    command.textContent = commandLines(record, record.width).join("\n");
    block.append(command, "\n");
    if (record.lines.length)
      block.append(linesOf(record.lines.join("\n") + "\n"));
    return block;
  }
  const block = document.createElement("span"),
    command = document.createElement("span"),
    tools = document.createElement("span"),
    graphs = record.graphs ?? (record.graph ? [record.graph] : []);
  block.className = "console-record";
  block.text = recordText(record);
  command.className = "console-command";
  // A loop is echoed as Stata echoes it: its lines, numbered, once. A
  // line wider than the linesize goes on after "> ", as in Stata.
  command.textContent = commandLines(record, record.width).join("\n");
  // Copy what one command printed, or save its graph; shown on pointing
  // or focus, and always on a touch screen.
  tools.className = "console-tools";
  tools.append(
    toolButton("Copy", `Copy the results of ${brief(record.command)}`, () =>
      copyText(block.text, "The command and its results were copied."),
    ),
  );
  graphs.forEach((graph, k) =>
    tools.append(
      toolButton(
        graphs.length > 1 ? `Save graph ${k + 1}` : "Save graph",
        `${graphs.length > 1 ? `Save graph ${k + 1}` : "Save graph"} of ${brief(record.command)} as an SVG file`,
        () => {
          hand(
            new TextEncoder().encode(graph.svg),
            `graph${k ? k + 1 : ""}.svg`,
            "image/svg+xml",
          );
          status.textContent = "Saved the graph as an SVG file.";
        },
      ),
    ),
  );
  block.append(command, tools, "\n");
  if (record.lines.length) {
    // Only the error is shown as one: what a loop or a command printed
    // before it failed is ordinary output, as in Stata.
    const fault = faultOf(record),
      shown = shownLines(record),
      printed = shown.slice(0, shown.length - fault),
      wrong = shown.slice(shown.length - fault);
    const lines = document.createElement("span");
    lines.className = "console-lines";
    // Lines the command printed in Stata's error style, as display as
    // error and capture noisily print them, are red too.
    const red = new Set(record.errorLines ?? []);
    for (let k = 0; k < printed.length;) {
      let end = k + 1;
      while (end < printed.length && red.has(end) === red.has(k)) end++;
      const piece = linesOf(
        printed.slice(k, end).join("\n") + "\n",
        red.has(k),
      );
      if (red.has(k)) piece.classList.add("console-error");
      lines.append(piece);
      k = end;
    }
    if (wrong.length) {
      const error = linesOf(wrong.join("\n") + "\n", true);
      error.classList.add("console-error");
      lines.append(error);
    }
    lines.style.setProperty("--rows", Math.min(record.lines.length, 14));
    block.append(lines);
  }
  const hint = hintNode(record);
  if (hint) block.append(hint);
  // help shows this site's entry for the command, and Stata's own help;
  // a topic that is not a command, such as datetime, links to Stata's
  // help for it, and help alone to its contents.
  const asked = helpAsked(record);
  if (asked !== null) {
    const name = asked && resolveCommand(asked, KNOWN);
    if (name) block.append(helpCard(name), "\n");
    else {
      block.append(topicCard(asked), "\n");
      // A misspelt command is offered its right spelling; a short topic
      // such as mi or i is not taken for a command it happens to resemble.
      const lower = asked.toLowerCase(),
        typo = nearest(asked, names).filter(
          (name) =>
            distance(lower, name.toLowerCase()) <=
            Math.max(1, Math.floor(asked.length / 4)),
        );
      if (asked.length >= 3 && typo.length) {
        const hint = hintNode({
          command: `help ${asked}`,
          lines: [`command ${asked} is unrecognized`],
          rc: 199,
        });
        if (hint) block.append(hint);
      }
    }
  }
  for (const graph of graphs) block.append(graphOf(graph), "\n");
  // A comment or a blank line of the do-file is followed directly by the
  // next line, as in Stata's log; a command by a blank line.
  if (!record.comment) block.append("\n");
  return block;
}
/**
 * Adds records to the Results window. `origin` says where they came from:
 * lines of a do-file ({ file, from, to }) or a step of the map ({ step }).
 */
function show(records, origin, more = false) {
  const set = origin?.file ? marksOf(origin.file) : null;
  // The first part of a run clears the marks of the lines it covers; the
  // parts that follow add to them.
  if (set && !more)
    for (const [line, mark] of [...set])
      if (line > origin.from && line <= origin.to) {
        forget(mark);
        set.delete(line);
      }
  const fresh = new Map(),
    blocks = [],
    // A long run arrives at once; a short one is typed and printed.
    lively = !still.matches && records.length <= 60;
  records.forEach((record, k) => {
    const block = recordNode(record);
    if (lively) {
      block.classList.add("is-arriving");
      block.style.setProperty("--wait", `${Math.min(k * 90, 1400)}ms`);
      block.style.setProperty(
        "--keys",
        Math.min(record.command.length + 2, 40),
      );
    }
    if (origin?.step !== undefined) block.dataset.step = origin.step;
    if (set && record.line) {
      const line = record.line + origin.from;
      let mark = fresh.get(line);
      if (!mark) {
        mark = {
          line,
          state: "done",
          blocks: [],
          wait: Math.min(k * 90, 1400),
        };
        fresh.set(line, mark);
        set.set(line, mark);
      }
      if (record.rc) {
        mark.state = "error";
        // The lines a /// continues the command onto, echoed with >.
        const continued = (record.echo ?? []).findIndex(
          (line) => !line.startsWith(">"),
        );
        mark.span =
          1 + (continued < 0 ? (record.echo?.length ?? 0) : continued);
      }
      mark.blocks.push(block);
      block.mark = mark;
      block.file = origin.file;
      block.classList.add("has-line");
      // The keyboard's way back to the line, as a click on the command is.
      block
        .querySelector(".console-tools")
        ?.append(
          toolButton(
            "Go to line",
            `Go to line of ${brief(record.command)} in the do-file`,
            () => backTo(block),
          ),
        );
    }
    output.append(block);
    blocks.push(block);
  });
  if (set && origin.file === current()) {
    paintMarks();
    // The gutter fills in as the results arrive.
    if (lively)
      for (const [line, mark] of fresh) {
        const number = gutter.children[line - 1];
        if (!number) continue;
        number.classList.add("is-arriving");
        number.style.setProperty("--wait", `${mark.wait}ms`);
      }
    point(caret, false);
  }
  if (output.textContent.length > MAX_OUTPUT) {
    while (output.textContent.length > MAX_OUTPUT / 2 && output.firstChild)
      output.firstChild.remove();
    output.prepend(
      "(earlier results were removed to keep the page responsive)\n\n",
    );
  }
  offerKeeping();
  // New results that fit are shown whole; longer ones start at their top.
  const first = blocks.find((block) => block.isConnected);
  // A run that stopped ends at its error, so that is what is shown.
  if (records.at(-1)?.rc) output.scrollTop = output.scrollHeight;
  else if (first && output.scrollHeight - first.offsetTop > output.clientHeight)
    output.scrollTop = first.offsetTop - output.offsetTop - 8;
  else output.scrollTop = output.scrollHeight;
}
/** Run selection is offered only while lines are selected in the editor. */
function offerSelection() {
  runSelection.hidden = mapping || run.disabled || !selectedLines().trim();
}
function busy(running) {
  run.disabled = running;
  reset.disabled = running;
  examples.disabled = running;
  // The command line stays open during a run: what is typed and entered
  // then waits its turn, as in Stata's Command window, and no keystroke is
  // lost.
  // (It starts closed, until the session is ready.)
  if (!running) commandLine.disabled = false;
  map.setBusy(running);
  $("console-download").disabled = running;
  $("console-download-shortcut").disabled = running;
  $("console-download-data").disabled = running;
  for (const button of document.querySelectorAll(
    "#console-datasets button, #console-own button",
  ))
    button.disabled = running;
  browser.setBusy(running);
  offerSelection();
  stop.hidden = !running || !worker;
  status.dataset.state = running ? "running" : "idle";
  isRunning = running;
  showProgress(running);
  if (!running) for (const done of idle.splice(0)) done();
}
// ----- how far a long run has got -----
// A run that lasts more than a moment shows the line it has reached, how
// many commands have run and how long it has taken, with how to stop it.
// The text is not announced as it changes; the status line says Running.
const progress = {
  started: 0,
  line: 0,
  commands: 0,
  lines: 0,
  from: 0,
  timer: null,
};
function showProgress(running) {
  const box = $("console-progress");
  clearInterval(progress.timer);
  if (!running) {
    box.hidden = true;
    return;
  }
  Object.assign(progress, { started: performance.now(), line: 0, commands: 0 });
  progress.timer = setInterval(drawProgress, 250);
}
function drawProgress() {
  const seconds = (performance.now() - progress.started) / 1000;
  if (seconds < 0.6) return;
  const box = $("console-progress"),
    bar = $("console-progress-bar");
  box.hidden = false;
  if (progress.lines > 1 && progress.line) {
    bar.max = progress.lines;
    bar.value = Math.min(progress.line, progress.lines);
  } else bar.removeAttribute("value");
  const at = progress.from + progress.line,
    where =
      progress.line && progress.lines > 1
        ? progress.from
          ? `line ${at} (the selection is lines ${progress.from + 1}–${progress.from + progress.lines}), `
          : `line ${at} of ${progress.lines}, `
        : "";
  $("console-progress-text").textContent =
    `${where ? `At ${where}` : ""}${progress.commands ? `${progress.commands.toLocaleString("en-US")} command${progress.commands === 1 ? "" : "s"} run, ` : ""}${seconds.toFixed(1)} s.${worker ? " Stop, or Ctrl or ⌘ + ., ends the run." : ""}`.replace(
      /^./,
      (c) => c.toUpperCase(),
    );
}

// Whether a run is going, and what waits for it to end.
let isRunning = false;
const idle = [];
const whenIdle = () =>
  isRunning ? new Promise((resolve) => idle.push(resolve)) : Promise.resolve();

/**
 * browse, edit and help print a note where the runtime has no editor or
 * help files; the Console opens its browser or shows its help instead, so
 * the note is left out, and Results show what Stata's do.
 */
const NOTES =
  /^\((browse|edit) opens Stata's Data Editor|^\(Stata's help files are not included/;
function quietNotes(record) {
  if (record.comment) return record;
  const { word, rest } = commandParts(record.command),
    name = resolveCommand(word, COMMANDS);
  if (record.rc || !["browse", "edit", "help"].includes(name)) return record;
  // browse and edit give what they show after macros are expanded; the
  // text typed is the fallback.
  return {
    ...record,
    lines: record.lines.filter((line) => !NOTES.test(line)),
    opens: name,
    where: record.opened?.where ?? rest.trim(),
    labels: record.opened?.labels ?? true,
  };
}
// A byte that is not UTF-8 is shown as U+FFFD, as the session shows it in
// what a run returns at its end.
const readable1 = (line) => readableBytes(line);
const readable = (record) => ({
  ...record,
  lines: record.lines.map(readable1),
});
// Where the run that Stop ended was stopped: the do-file line, or 0.
let stopped = null;
/** Runs text in the session and shows what it printed; null after a fault. */
async function perform(text, origin) {
  let result;
  // What the run has printed so far, shown as it comes when a run is long;
  // after Stop, all of it stays, as Stata keeps it.
  const message = { kind: "run", source: text, doFile: origin != null },
    heard = {
      shown: 0,
      waiting: [],
      timer: 0,
      node: 0,
      line: 0,
      command: "",
      echo: [],
      partial: [],
      // How many commands the run had finished when it last said so: Stop
      // puts the session back to that point, which is what Results show.
      count: 0,
    },
    flush = () => {
      clearTimeout(heard.timer);
      heard.timer = 0;
      const batch = heard.waiting.splice(0);
      if (!batch.length) return;
      show(batch.map(quietNotes), origin, heard.shown > 0);
      heard.shown += batch.length;
    };
  try {
    // What the command line runs keeps its locals for the next command;
    // the do-file, a selection of it and the map's steps run as do-files.
    progress.lines = origin?.file ? text.split("\n").length : 0;
    // A selection's lines are counted as the editor's gutter numbers them.
    progress.from = origin?.file ? origin.from : 0;
    result = await ask(
      message,
      ({ line, commands }) => {
        progress.line = line;
        progress.commands = commands;
      },
      (piece) => {
        heard.count = piece.count ?? heard.count;
        if (!piece.records) {
          heard.partial = piece.partial;
          return;
        }
        heard.waiting.push(...piece.records.map(readable));
        Object.assign(heard, {
          node: piece.node,
          line: piece.line,
          command: piece.command,
          echo: piece.echo,
          partial: [],
        });
        heard.timer ||= setTimeout(flush, 300);
      },
    );
    // How the run ended, so that putting it back after a Stop can tell
    // whether it ran the same way again.
    message.rc = result.rc;
    message.records = result.output.length;
  } catch (error) {
    if (error.stopped) {
      // Break: every command that had finished when Stop was pressed (as
      // far as Results show) took effect, inside a loop or a do-file too,
      // and a new session is brought to that point; the one stopped is
      // shown with what it printed, then --Break-- and r(1), as Stata
      // shows it.
      message.stopAfter = heard.count;
      heard.waiting.push({
        command: heard.command || text.trim().split("\n")[0],
        echo: heard.echo,
        lines: [...heard.partial.map(readable1), "--Break--", "r(1);"],
        rc: 1,
        ...(origin?.file && heard.line ? { line: heard.line } : {}),
      });
      flush();
      stopped = {
        line: origin?.file && heard.line ? heard.line + origin.from : 0,
      };
      return null;
    }
    clearTimeout(heard.timer);
    // Put back after a Stop, this run is expected to fail the same way.
    message.faulted = true;
    // Anything that is not a Stata error is a fault in the interpreter.
    append(
      `\nThe interpreter stopped unexpectedly: ${error.message}\n`,
      "console-error",
    );
    fox.idle();
    if (error.lost) {
      status.textContent = "The interpreter stopped. Starting a new session…";
      await restart(
        "The interpreter stopped unexpectedly. The session was cleared; the do-file text is unchanged. Please report the do-file that caused this.",
      );
    } else
      status.textContent =
        "The interpreter stopped unexpectedly. Please report the do-file that caused this.";
    status.dataset.state = "error";
    busy(false);
    return null;
  }
  clearTimeout(heard.timer);
  memoryNow = result.memory;
  const records = result.output.map(quietNotes);
  show(records.slice(heard.shown), origin, heard.shown > 0);
  showVariables(result.memory);
  // browse and edit open the data browser, as they open Stata's editor.
  const opened = records.findLast(
    (record) => !record.rc && /^(browse|edit)$/.test(record.opens ?? ""),
  );
  if (opened)
    browser.open(opened.where, opened.opens === "edit", opened.labels);
  else browser.refresh();
  if (result.made?.length) await keepMade(result.made);
  if (result.written?.length) await keepWritten(result.written);
  return result;
}
/** The commands a run ran: its records, less the comments it echoed. */
const ran = (result) =>
  result.output.filter((record) => !record.comment).length;
/**
 * Whether commands of a run that stopped at an error finished before it:
 * those a loop, a program or a do-file ran count, the one that failed and
 * a captured one do not.
 */
const tookEffect = (result) => (result.finished ?? ran(result) - 1) > 0;
function finish(rc, commands, started, output = [], before = commands > 1) {
  const seconds = ((performance.now() - started) / 1000).toFixed(2),
    missing = rc === 601 ? missingFile(output) : "";
  status.textContent = rc
    ? `Stopped at an error, return code ${rc}.${before ? " Commands before it took effect." : ""}`
    : `Ran ${commands} command${commands === 1 ? "" : "s"} in ${seconds} seconds.`;
  if (missing) {
    // Files are found without regard to case, as Stata finds them on macOS
    // and Windows, but the Console's files are not in folders.
    const base = missing.replace(/^.*[\\/]/, ""),
      have = [...uploads.keys()].find(
        (name) => name.toLowerCase() === base.toLowerCase(),
      );
    if (have && base !== missing)
      status.textContent += ` ${have} is among your files, but files here are not in folders: name it without the folder, as ${have}.`;
    else if (!have)
      status.textContent += ` ${missing} is not among your files: open Data and add it. ${shelf ? "Files you add are kept in this browser until you remove them." : "This browser is not keeping added files, so they are gone after a reload."}`;
  }
  busy(false);
  status.dataset.state = rc ? "error" : "done";
  if (rc) {
    const last = output.findLast((record) => record.rc);
    fox.failed(rc, last ? adviseRecord(last, hintContext())?.text : undefined);
  } else fox.done();
  // On a narrow screen the results are below the editor; go to them.
  if (!mapping && window.matchMedia("(max-width: 900px)").matches)
    $("results-title").scrollIntoView({ block: "start" });
}
function begin() {
  save();
  if ($("console-project-next").dataset.action === "run")
    $("console-project-arrival").hidden = true;
  busy(true);
  status.textContent = "Running…";
  fox.running();
  return performance.now();
}

async function execute(text = source.value, what = "do-file") {
  if (isRunning) {
    status.textContent =
      "A run is still going. Wait for it to end, or select Stop.";
    return;
  }
  if (!text.trim()) {
    status.textContent = `The ${what} is empty.`;
    return;
  }
  // What is run from the do-file is tied to the lines it came from.
  const file = current(),
    from =
      what === "selection"
        ? lineAt(
            source.value,
            Math.min(source.selectionStart, source.selectionEnd),
          ) - 1
        : 0,
    origin =
      what === "do-file" && text === source.value
        ? { file, from: 0, to: Infinity }
        : what === "selection"
          ? { file, from, to: from + text.split("\n").length }
          : null;
  const started = begin();
  // Every do-file of the project is there for do, run and include.
  await shareFiles();
  const result = await perform(text, origin);
  if (result)
    finish(result.rc, ran(result), started, result.output, tookEffect(result));
  return result;
}

/**
 * Runs the steps of a map one at a time, so that each card can show whether
 * it ran. A model that ran is then asked for its coefficients, which the
 * card shows beside its variables; that question prints nothing.
 */
async function runSteps(entries, mark) {
  if (!entries.length) {
    status.textContent = "No step in the map is filled in yet.";
    return;
  }
  const started = begin();
  let commands = 0;
  for (const entry of entries) {
    mark(entry.id, "running", undefined, entry.guard);
    const result = await perform(entry.lines.join("\n"), { step: entry.id });
    if (!result) return mark(entry.id, "error", undefined, entry.guard);
    const earlier = commands > 0;
    commands += ran(result);
    mark(entry.id, result.rc ? "error" : "done", result, entry.guard);
    if (result.rc)
      return finish(
        result.rc,
        commands,
        started,
        result.output,
        earlier || tookEffect(result),
      );
    if (!entry.guard) await map.captureFitRows(entry.id, result.memory);
    const terms = entry.guard ? [] : map.termsOf(entry.id);
    if (terms.length) {
      const estimates = {};
      for (const term of terms) {
        try {
          const reply = await ask({
              kind: "run",
              source: `display %9.3g _b[${term}]`,
            }),
            value = reply.output.at(-1)?.lines.join("").trim();
          if (!reply.rc && value) estimates[term] = value;
        } catch {
          break;
        }
      }
      map.setEstimates(entry.id, estimates);
    }
  }
  finish(0, commands, started);
}

/**
 * A new worker with the student's files, and a new session in it. With
 * `replay`, what the old session was asked to do since it was cleared is
 * done again, quietly and in order: the files it had then, each run and
 * each file added or removed since, so that the new one holds the same
 * data, results, macros and logs; the run that was stopped is done up to
 * where Stop found it. Each run is checked to end as it ended before; one
 * that does not is named in the status, for the data may then differ.
 * Returns false when the session could not be put back.
 */
async function restart(message, replay = false) {
  const steps = replay ? journal.slice() : [],
    base = replay ? new Map(journalBase) : new Map();
  await startWorker();
  if (!steps.length) {
    for (const [name, file] of uploads)
      await sendUpload(name, file).catch(() => {});
    await newSession(message);
    return true;
  }
  let memory = null,
    differs = null;
  try {
    // The files the session had when it was last cleared; the journal
    // gives and takes away the rest as they were.
    for (const [name, file] of base)
      await sendUpload(name, file, null, { kept: false }).catch(() => {});
    memory = (
      await ask({ kind: "reset", dataset: "" }, null, null, { kept: false })
    ).memory;
    for (const step of steps) {
      let reply;
      try {
        reply = await ask({ ...step, quiet: true }, null, null, {
          kept: false,
        });
      } catch (error) {
        // Only a worker that has died ends the putting back. A file that
        // cannot be read again (changed on disk since), or a run that
        // fails in the interpreter where it did not before, is named.
        if (error.lost || !worker) throw error;
        if (!step.faulted)
          differs ??=
            step.kind === "run"
              ? `${step.source.trim().split("\n")[0]} stopped in the interpreter this time`
              : `${step.name} could not be read again`;
        continue;
      }
      memory = reply.memory ?? memory;
      if (
        step.kind === "run" &&
        step.stopAfter === undefined &&
        step.rc !== undefined &&
        (reply.rc !== step.rc || reply.output.length !== step.records)
      )
        differs ??= `${step.source.trim().split("\n")[0]} ended differently this time (return code ${reply.rc}, not ${step.rc})`;
    }
  } catch (error) {
    journal = [];
    journalBase = new Map(uploads);
    if (!worker) await startWorker();
    for (const [name, file] of uploads)
      await sendUpload(name, file, null, { kept: false }).catch(() => {});
    await newSession(
      `Stopped. The session could not be put back as it was (${error.message}), so it was cleared: the data in memory are gone; the do-file text and Results are unchanged.`,
    );
    return false;
  }
  journal = steps;
  journalBase = base;
  known = null;
  showVariables(memory);
  status.textContent = differs
    ? `${message} But in putting the session back, ${differs}, so the data may not be as they were: check them before going on.`
    : message;
  return true;
}
async function newSession(message) {
  const result = await ask({ kind: "reset", dataset: "" });
  ranTyped.length = 0;
  openedHistory = "";
  known = null;
  showVariables(result.memory);
  status.textContent = message;
}

for (const example of EXAMPLES) {
  const option = document.createElement("option");
  let group = [...examples.children].find((g) => g.label === example.group);
  if (!group) {
    group = document.createElement("optgroup");
    group.label = example.group;
    examples.append(group);
  }
  option.value = example.id;
  option.textContent = example.title;
  group.append(option);
}

// ----- the datasets: a name and a Load button, the rest on request -----
for (const entry of Object.values(LIBRARY)) {
  const item = document.createElement("li"),
    more = document.createElement("details"),
    title = document.createElement("summary"),
    name = document.createElement("code"),
    about = document.createElement("p"),
    load = document.createElement("button");
  name.textContent = entry.id;
  title.append(name, entry.title);
  about.textContent = `${entry.data.rows.length.toLocaleString("en-US")} rows, ${entry.data.columns.length} variables. ${entry.description}`;
  more.append(title, about);
  load.type = "button";
  load.className = "quiet-button";
  load.textContent = "Load";
  load.setAttribute("aria-label", `Load ${entry.id}`);
  load.addEventListener("click", async () => {
    if (!mayReplaceData(`Load ${entry.id} in their place`)) return;
    await execute(`sysuse ${entry.id}, clear\ndescribe`, "command");
    $("results-title").scrollIntoView({ block: "start" });
  });
  item.append(more, load);
  $("console-datasets").append(item);
}

// ----- Ols the fox -----
const foxSeat = $("fox-seat"),
  foxSwitch = $("console-fox"),
  fox = createFox({ host: foxSeat, says: $("fox-says"), still });
function setFox(shown) {
  foxSeat.hidden = !shown;
  foxSwitch.setAttribute("aria-pressed", String(shown));
  if (!shown) $("fox-says").textContent = "";
}
try {
  setFox(localStorage.getItem(FOX_KEY) !== "hidden");
} catch {
  setFox(true);
}
foxSwitch.addEventListener("click", () => {
  const shown = foxSeat.hidden;
  setFox(shown);
  try {
    localStorage.setItem(FOX_KEY, shown ? "shown" : "hidden");
  } catch {
    // The choice then lasts for this visit only.
  }
});

// ----- write the do-file, or build it as a map -----
let mapStorage;
function showMapStorage(saved) {
  if (mapStorage === saved) return;
  mapStorage = saved;
  const notice = $("map-save-state");
  notice.dataset.state = saved === null ? "new" : saved ? "saved" : "error";
  notice.textContent =
    saved === null
      ? "This starting Map is in this tab. Edit it to save steps in this browser, or download a Map project ZIP."
      : saved
        ? "Map steps are saved in this browser. Fit-time details require a rerun after reopening."
        : "Map steps are not being saved in this browser. Download a Map project ZIP before leaving.";
}
const map = mountMap({
    steps: $("map-steps"),
    links: $("map-links"),
    canvas: $("map-canvas"),
    starter: $("map-starter"),
    code: $("mapcode-view"),
    names: $("map-names"),
    library: LIBRARY,
    uploads: () =>
      [...uploads].filter(([, file]) => !file.made).map(([name]) => name),
    run: runSteps,
    render: recordNode,
    colour: (text) => highlight(text, COMMANDS),
    openModels: jumpToModels,
    captureSample: (request) => ask({ kind: "map-sample-capture", request }),
    compareSamples: (request) => ask({ kind: "map-sample-compare", request }),
    diagnosticRows: (request) => ask({ kind: "map-diagnostic-rows", request }),
    diagnosticPoint: (request) =>
      ask({ kind: "map-diagnostic-point", request }),
    openRow: (observation) => browser.open(`in ${observation}`, false),
    downloadDiagnostic: (svg) =>
      hand(
        new TextEncoder().encode(svg),
        "map-fit-residuals.svg",
        "image/svg+xml",
      ),
    forgetSample: (request) => ask({ kind: "map-sample-forget", request }),
    clearSamples: () => ask({ kind: "map-sample-clear" }),
    onSaveState: showMapStorage,
    // A card lights what it printed in the Results window.
    pointed(id, on) {
      for (const block of output.querySelectorAll(".console-record[data-step]"))
        block.classList.toggle(
          "is-linked",
          on && Number(block.dataset.step) === id,
        );
    },
  }),
  layout = document.querySelector(".console-layout");
let mapping = false;
// ----- the data browser: browse and edit -----
const browser = mountBrowser({
  drawer: $("drawer-browse"),
  ask,
  async run(command) {
    ranTyped.push(command);
    await execute(command, "command");
  },
  onOpen() {
    $("drawer-browse").scrollIntoView({ block: "nearest" });
  },
});
$("console-browse").addEventListener("click", () => {
  browser.open("", false);
  $("drawer-browse").scrollIntoView({ block: "start" });
});
function setMode(toMap) {
  mapping = toMap;
  $("map-save-state").hidden = !toMap;
  layout.classList.toggle("is-mapping", toMap);
  $("console-map").hidden = !toMap;
  $("console-mapcode").hidden = !toMap;
  document.querySelector(".console-code").hidden = toMap;
  $("console-example-pick").hidden = toMap;
  $("map-starter-pick").hidden = !toMap;
  for (const group of document.querySelectorAll("[data-for]"))
    group.hidden = (group.dataset.for === "map") !== toMap;
  showTabs();
  offerSelection();
  $("editor-title").textContent = toMap ? "Map" : "Do-file";
  $("console-edit-script").textContent = toMap
    ? "Back to map ↑"
    : "Edit script ↑";
  $("console-mode-write").setAttribute("aria-pressed", String(!toMap));
  $("console-mode-map").setAttribute("aria-pressed", String(toMap));
  $("console-download-shortcut").textContent = toMap
    ? "Download Map project ZIP"
    : "Download project ZIP";
  $("console-download").textContent = toMap
    ? "Download Map project (.zip)"
    : "Download project (.zip)";
  if (toMap) map.draw();
  else paint();
  $("map-restore-previous").hidden = !map.hasPrevious();
  try {
    localStorage.setItem(MODE_KEY, toMap ? "map" : "write");
  } catch {
    // The choice then lasts for this visit only.
  }
}
$("console-mode-write").addEventListener("click", () => setMode(false));
$("console-mode-map").addEventListener("click", () => setMode(true));
$("map-tidy").addEventListener("click", () => map.tidy());
$("map-restore-previous").addEventListener("click", () => {
  if (!map.restorePrevious()) return;
  setMode(true);
  status.textContent =
    "Returned to the previous Map. Run it to recreate fit evidence for this version.";
});
$("map-export").addEventListener("click", () => {
  const files = map.files();
  setMode(false);
  const { notes } = addDoFiles(files, { renameOld: true });
  status.textContent = [
    files.length > 1
      ? `The map was written to ${files.length} do-files. Run main.do to run them all.`
      : "The map was written to main.do.",
    ...notes,
  ].join(" ");
});
source.value = project.files[project.active].text;
save();
showTabs();
paint();

// ----- the do-files of the project -----
$("console-tab-new").addEventListener("click", () => {
  save();
  project.active = project.files.push({ name: freeName("part"), text: "" }) - 1;
  source.value = "";
  save();
  showTabs();
  paint();
  source.focus();
  status.textContent = `Started ${project.files[project.active].name}. More has Rename.`;
});
$("console-tab-name").addEventListener("change", (event) => {
  const file = project.files[project.active],
    name = freeName(event.target.value, project.active);
  status.textContent = name === file.name ? "" : `${file.name} is now ${name}.`;
  file.name = name;
  save();
  showTabs();
});
function bringBack() {
  const file = deleted.pop();
  if (!file) return;
  save();
  file.name = freeName(file.name);
  project.active = project.files.push(file) - 1;
  source.value = file.text;
  save();
  showTabs();
  paint();
  status.textContent = `${file.name} is back.`;
}
$("console-tab-delete").addEventListener("click", () => {
  if (project.files.length < 2) return;
  save();
  const [gone] = project.files.splice(project.active, 1);
  deleted.push(gone);
  project.active = Math.max(0, project.active - 1);
  source.value = project.files[project.active].text;
  save();
  showTabs();
  paint();
  status.textContent = `${gone.name} was deleted. `;
  const undo = document.createElement("button");
  undo.type = "button";
  undo.className = "quiet-button";
  undo.textContent = "Undo";
  undo.addEventListener("click", bringBack);
  status.append(undo);
});
$("console-tab-restore").addEventListener("click", bringBack);

// ----- a menu of command patterns -----
const insert = $("console-insert");
for (const group of SNIPPETS) {
  const section = document.createElement("optgroup");
  section.label = group.group;
  group.items.forEach(([label, text], k) => {
    const option = new Option(
      `${label}: ${text.split("\n")[0]}`,
      `${group.group}\n${k}`,
    );
    section.append(option);
  });
  insert.append(section);
}
insert.addEventListener("change", () => {
  const [name, index] = insert.value.split("\n"),
    item = SNIPPETS.find((group) => group.group === name)?.items[index];
  insert.value = "";
  if (!item) return;
  // A pattern that opens a file the student added names the one added
  // last of that kind; with none added, its placeholder is selected, to be
  // typed over.
  const placeholder = /myfile\.(csv|dta)/.exec(item[1]),
    own = placeholder
      ? [...uploads]
          .filter(
            ([name, file]) =>
              !file.made &&
              !name.includes('"') &&
              (placeholder[1] === "dta"
                ? /\.dta$/i.test(name)
                : /\.(csv|tsv|txt)$/i.test(name)),
          )
          .sort((a, b) => !a[1].written - !b[1].written)
          .at(-1)?.[0]
      : undefined,
    text = own ? item[1].replace(placeholder[0], own) : item[1];
  // The pattern goes on a line of its own: at the cursor when it is at the
  // start of a line, otherwise under the line it is in, which is kept
  // whole.
  const { selectionStart: cursor, value } = source,
    end = value.indexOf("\n", cursor),
    at =
      cursor === 0 || value[cursor - 1] === "\n"
        ? cursor
        : end < 0
          ? value.length
          : end + 1,
    before = at > 0 && value[at - 1] !== "\n" ? "\n" : "";
  source.setSelectionRange(at, at);
  typeInto(`${before}${text}\n`, false);
  if (own)
    status.textContent = `Inserted "${item[0]}" for ${own}, the last ${placeholder[1] === "dta" ? ".dta" : "text"} file you added.`;
  else if (placeholder) {
    const from = at + before.length + placeholder.index;
    source.setSelectionRange(from, from + placeholder[0].length);
    status.textContent = `Inserted "${item[0]}". Type the name of your file over ${placeholder[0]}, and add the file in Data.`;
  } else
    status.textContent = `Inserted "${item[0]}". Change the names to your own.`;
});

// ----- copying the results -----
/** Puts text on the clipboard, with a fallback for browsers that refuse. */
async function copyText(text, done) {
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    area.remove();
  }
  status.textContent = copied
    ? done
    : "This browser did not allow copying. Select the text in Results and copy it.";
}
/** Every record in the Results window, as one log. */
const allResults = () =>
  [...output.querySelectorAll(".console-record")]
    .map((block) => block.text ?? "")
    .join("\n");
function offerKeeping() {
  const any = !!output.querySelector(".console-record");
  $("console-copy-all").hidden = !any;
  $("console-save-log").hidden = !any;
}
$("console-copy-all").addEventListener("click", () =>
  copyText(allResults(), "All the results were copied."),
);
$("console-save-log").addEventListener("click", () => {
  hand(new TextEncoder().encode(allResults()), "results.log", "text/plain");
  status.textContent =
    "Downloaded results.log: every command in Results and what it printed.";
});

// ----- the whole project as a folder to run in Stata -----
function hand(bytes, name, type) {
  const link = document.createElement("a"),
    url = URL.createObjectURL(new Blob([bytes], { type }));
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
async function downloadProject() {
  save();
  try {
    status.textContent = "Preparing the project and its analysis trail…";
    if (
      [...uploads.values()].reduce((size, file) => size + file.blob.size, 0) >=
      PROJECT_ZIP_LIMIT
    )
      throw Error("Added files alone reach the 60 MB project reopen limit.");
    const files = mapping ? map.files() : project.files,
      added = [];
    for (const [name, file] of uploads)
      added.push({
        name,
        made: file.made,
        written: !!file.written,
        data: new Uint8Array(await file.blob.arrayBuffer()),
      });
    const trail = await currentTrail();
    let captured;
    try {
      const snapshot = journal.some((step) => step.kind === "run")
        ? await ask({ kind: "export", canonical: true }, null, null, {
            kept: false,
          })
        : null;
      captured = await captureReplay(
        journal.slice(),
        new Map(journalBase),
        added,
        fileKind,
        memoryNow.modelAudit,
        snapshot
          ? {
              dataSha256: await sha256(snapshot.bytes),
              memorySha256: await sha256(JSON.stringify(snapshot.memory)),
            }
          : null,
      );
    } catch (error) {
      captured = {
        reason: `Clean rerun could not be captured: ${error.message}`,
      };
    }
    let replay = captured.manifest ? captured : null;
    let replayNote = captured.reason ?? "";
    let bytes;
    try {
      bytes = projectZip(
        files,
        added,
        new Date(),
        [openedHistory, ...ranTyped].filter(Boolean).join("\n"),
        allResults(),
        trail,
        replay,
        memoryNow.modelAudit,
        mapping ? map.snapshot() : null,
        mapping ? map.evidence() : null,
      );
    } catch (error) {
      if (!replay || !/60 MB reopen limit/.test(error.message)) throw error;
      replay = null;
      replayNote =
        "Historical file versions exceeded the 60 MB limit, so this ZIP has the analysis trail but no clean rerun.";
      bytes = projectZip(
        files,
        added,
        new Date(),
        [openedHistory, ...ranTyped].filter(Boolean).join("\n"),
        allResults(),
        trail,
        null,
        memoryNow.modelAudit,
        mapping ? map.snapshot() : null,
        mapping ? map.evidence() : null,
      );
    }
    document.body.dataset.downloaded = String(bytes.length);
    hand(bytes, "analysis-project.zip", "application/zip");
    status.textContent = `Downloaded analysis-project.zip with ${files.length} do-file${files.length === 1 ? "" : "s"} and all ${added.length} added file${added.length === 1 ? "" : "s"}. It includes entered commands, the analysis trail, ${mapping ? "the linked Map, " : ""}${mapping && map.evidence().length ? "read-only Map fit summaries, " : ""}${memoryNow.modelAudit?.models?.length ? "a saved model audit, " : ""}and ${replay ? "a clean rerun you can verify after reopening" : "no clean rerun"}. ${replayNote}`;
  } catch (error) {
    status.textContent = `Project ZIP was not downloaded: ${error.message} Your files are still listed in Data; download them individually there.`;
  }
}
$("console-download").addEventListener("click", downloadProject);
$("console-download-shortcut").addEventListener("click", downloadProject);
$("console-open-project").addEventListener("click", () =>
  $("console-project-file").click(),
);
let openedReplay = null,
  openedReplayFiles = [],
  openedReplayScripts = [],
  openedReplayHistory = "",
  openedModelAudit = null,
  openedMap = null,
  openedMapEvidence = null,
  replayCheck = null;
function showSavedModelAudit(snapshot) {
  const details = $("console-saved-model-audit"),
    content = $("console-saved-model-audit-content");
  details.hidden = !snapshot;
  content.replaceChildren();
  if (!snapshot) return;
  const note = document.createElement("p");
  note.textContent = `Recorded with Econometrics Kit ${snapshot.engineVersion} on ${new Date(snapshot.capturedAt).toLocaleString()}. ${snapshot.audit.models.length} fit${snapshot.audit.models.length === 1 ? "" : "s"} saved.`;
  content.append(note, ...snapshot.audit.models.map(comparisonModelCard));
  if (snapshot.audit.comparisons.length) {
    const heading = document.createElement("h4"),
      list = document.createElement("ul");
    heading.textContent = "Fit-time comparisons";
    for (const pair of snapshot.audit.comparisons) {
      const item = document.createElement("li");
      item.textContent = comparisonText(pair);
      list.append(item);
    }
    content.append(heading, list);
  }
}
const verifyProject = $("console-verify-project");
const discardReplay = $("console-discard-replay");
const returnSession = $("console-return-session");
discardReplay.addEventListener("click", () => {
  if (replayCheck?.phase !== "verified") return;
  replayCheck.abort(Error("Verified copy discarded."));
  replayCheck = null;
  discardReplay.hidden = true;
  verifyProject.textContent = "Verify clean rerun of opened project";
  status.textContent =
    "The verified copy was discarded. The current session is unchanged.";
});
async function useVerifiedReplay() {
  const ready = replayCheck;
  if (ready?.phase !== "verified") return;
  if (isRunning) await whenIdle();
  if (isRunning || waiting.size) {
    status.textContent =
      "Wait for the current session to finish, then try again.";
    return;
  }
  if (typedBlock.length) {
    status.textContent =
      "Finish or dismiss the open command block before changing sessions.";
    return;
  }
  if (!mayReplaceData("Use the verified project in their place")) return;
  save();
  let restored;
  try {
    restored = await replayJournal(ready.replay, ready.files);
  } catch (error) {
    status.textContent = `The verified session was not used: ${error.message}`;
    return;
  }
  if (replayCheck !== ready || isRunning || waiting.size) {
    status.textContent =
      "The verified session is no longer ready, or the current session became busy. Nothing was replaced.";
    return;
  }
  const adoptedUploads = new Map(
    ready.files.map((file) => [
      file.name,
      {
        blob: new Blob([file.data]),
        made: file.made,
        written: file.written,
      },
    ]),
  );
  try {
    await shelf?.replaceAll(adoptedUploads);
  } catch (error) {
    status.textContent = `The verified session was not used: this browser could not save its files (${error.message}). The current session is unchanged.`;
    return;
  }
  if (replayCheck !== ready || isRunning || waiting.size) {
    try {
      await shelf?.replaceAll(uploads);
      status.textContent =
        "The verified session is no longer ready, or the current session became busy. Nothing was replaced.";
    } catch {
      status.textContent =
        "The current session is unchanged, but its files could not be restored in this browser. Download a project ZIP before leaving this tab.";
    }
    return;
  }
  if (previousSession?.worker) previousSession.worker.terminate();
  previousSession = {
    worker,
    local,
    journal: journal.slice(),
    journalBase: new Map(journalBase),
    uploads: new Map(uploads),
    memory: memoryNow,
    outputNodes: [...output.childNodes],
    ranTyped: ranTyped.slice(),
    openedHistory,
    openedTrails: openedTrails.slice(),
    openedReplay,
    openedReplayFiles,
    openedReplayScripts,
    openedReplayHistory,
    openedModelAudit,
    commandText: commandLine.value,
    projectFiles: project.files.map((file) => ({
      file,
      name: file.name,
      text: file.text,
    })),
    projectActive: project.active,
    sourceText: source.value,
  };
  activateWorker(ready.candidate);
  local = null;
  journal = restored.steps;
  journalBase = restored.base;
  uploads.clear();
  for (const [name, file] of adoptedUploads) uploads.set(name, file);
  previousSession.adoptedUploads = new Map(uploads);
  ranTyped.length = 0;
  openedHistory = ready.history;
  openedTrails = [];
  openedReplay = null;
  openedReplayFiles = [];
  openedReplayScripts = [];
  openedReplayHistory = "";
  const restoredScripts = addDoFiles(ready.scripts, {
    open: true,
    renameOld: true,
  });
  previousSession.adoptedProject = JSON.stringify(project.files);
  replayCheck = null;
  verifyProject.hidden = true;
  verifyProject.textContent = "Verify clean rerun of opened project";
  discardReplay.hidden = true;
  returnSession.hidden = false;
  commandLine.value = "";
  output.replaceChildren();
  show(ready.checked.records.map(quietNotes), null);
  offerKeeping();
  known = null;
  showVariables(ready.checked.memory);
  browser.refresh();
  showUploads();
  status.textContent = `Using the verified project: ${ready.checked.memory.observations.toLocaleString("en-US")} observations and ${ready.checked.outcomes.length} recorded runs. Its scripts are in ${restoredScripts.names.join(", ")}; previous scripts remain in their own tabs. The earlier session can be restored in this tab.${ready.checked.truncated ? " Older results were shortened in the Results window; the project ZIP retains its saved log." : ""}`;
}
returnSession.addEventListener("click", async () => {
  if (!previousSession) return;
  if (replayCheck) {
    replayCheck.abort(Error("Returning to the previous session."));
    replayCheck = null;
    verifyProject.textContent = "Verify clean rerun of opened project";
    discardReplay.hidden = true;
  }
  if (isRunning) await whenIdle();
  if (isRunning || waiting.size) {
    status.textContent =
      "Wait for the current session to finish, then try again.";
    return;
  }
  save();
  if (
    JSON.stringify(project.files) !== previousSession.adoptedProject &&
    !window.confirm(
      "Do-files changed since the verified project was opened. Return to the previous session and discard those newer edits? Download the project first if you need them.",
    )
  )
    return;
  if (
    (uploads.size !== previousSession.adoptedUploads.size ||
      [...uploads].some(
        ([name, file]) => previousSession.adoptedUploads.get(name) !== file,
      )) &&
    !window.confirm(
      "Files changed since the verified project was opened. Return to the previous session and replace those newer files in this browser? Download them or the project first if you need them.",
    )
  )
    return;
  if (!mayReplaceData("Return to the previous session")) return;
  const prior = previousSession;
  if (!prior.worker && !prior.local) {
    status.textContent =
      "The previous session is no longer available in this tab.";
    return;
  }
  try {
    await shelf?.replaceAll(prior.uploads);
  } catch (error) {
    status.textContent = `The previous session was not restored: this browser could not save its files (${error.message}). The verified session is unchanged.`;
    return;
  }
  worker?.terminate();
  worker = null;
  local = prior.local;
  if (prior.worker) activateWorker(prior.worker);
  journal = prior.journal;
  journalBase = prior.journalBase;
  uploads.clear();
  for (const [name, file] of prior.uploads) uploads.set(name, file);
  ranTyped.splice(0, ranTyped.length, ...prior.ranTyped);
  openedHistory = prior.openedHistory;
  openedTrails = prior.openedTrails;
  openedReplay = prior.openedReplay;
  openedReplayFiles = prior.openedReplayFiles;
  openedReplayScripts = prior.openedReplayScripts;
  openedReplayHistory = prior.openedReplayHistory;
  openedModelAudit = prior.openedModelAudit;
  showSavedModelAudit(openedModelAudit);
  for (const entry of prior.projectFiles) {
    entry.file.name = entry.name;
    entry.file.text = entry.text;
  }
  project.files.splice(
    0,
    project.files.length,
    ...prior.projectFiles.map((entry) => entry.file),
  );
  project.active = prior.projectActive;
  source.value = prior.sourceText;
  save();
  showTabs();
  paint();
  commandLine.value = prior.commandText;
  output.replaceChildren(...prior.outputNodes);
  offerKeeping();
  known = null;
  showVariables(prior.memory);
  browser.refresh();
  showUploads();
  previousSession = null;
  returnSession.hidden = true;
  verifyProject.hidden = !openedReplay;
  status.textContent = "The previous in-memory session is back.";
});
verifyProject.addEventListener("click", async () => {
  if (replayCheck?.phase === "verified") {
    await useVerifiedReplay();
    return;
  }
  if (replayCheck) {
    replayCheck.abort(Error("Clean rerun cancelled."));
    return;
  }
  if (!openedReplay) return;
  const replay = openedReplay,
    replayFiles = openedReplayFiles;
  let candidate, timer;
  const pending = new Map();
  let nextId = 0,
    readyResolve,
    readyReject,
    closed = false,
    keepCandidate = false;
  const ready = new Promise((resolve, reject) => {
    readyResolve = resolve;
    readyReject = reject;
  });
  const abort = (error) => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    candidate?.terminate();
    readyReject(error);
    for (const request of pending.values()) request.reject(error);
    pending.clear();
  };
  replayCheck = { phase: "verifying", abort };
  verifyProject.textContent = "Cancel clean rerun";
  status.textContent = "Starting a separate interpreter for the saved project…";
  try {
    candidate = new Worker(
      new URL(
        `./console-worker.js${new URL(import.meta.url).search}`,
        import.meta.url,
      ),
      { type: "module" },
    );
    timer = setTimeout(
      () => abort(Error("The clean rerun interpreter did not start.")),
      8000,
    );
    candidate.onerror = () => {
      abort(Error("The clean rerun interpreter stopped unexpectedly."));
      if (replayCheck?.phase === "verified") {
        replayCheck = null;
        verifyProject.textContent = "Verify clean rerun of opened project";
        discardReplay.hidden = true;
        status.textContent =
          "The verified session stopped before it could be used. The current session is unchanged.";
      }
    };
    candidate.onmessage = ({ data: reply }) => {
      if (reply.ready) {
        clearTimeout(timer);
        readyResolve();
        return;
      }
      if (reply.progress || reply.stream) return;
      const request = pending.get(reply.id);
      if (!request) return;
      pending.delete(reply.id);
      if (reply.ok) request.resolve(reply);
      else request.reject(Error(reply.message));
    };
    await ready;
    const send = (message) => {
      if (closed) return Promise.reject(Error("Clean rerun was cancelled."));
      return new Promise((resolve, reject) => {
        const id = ++nextId;
        pending.set(id, { resolve, reject });
        candidate.postMessage({ ...message, id });
      });
    };
    const checked = await runReplay(
      replay,
      replayFiles,
      send,
      ({ run, total }) => {
        status.textContent = `Verifying saved run ${run} of ${total} in a separate interpreter…`;
      },
    );
    if (
      replay.manifest.expectedDataSha256 &&
      replay.manifest.expectedMemorySha256
    ) {
      replayCheck = {
        phase: "verified",
        candidate,
        checked,
        replay,
        files: replayFiles,
        scripts: openedReplayScripts,
        history: openedReplayHistory,
        abort,
      };
      keepCandidate = true;
      verifyProject.textContent = "Use verified session";
      discardReplay.hidden = false;
      status.textContent = `Clean rerun verified: ${checked.outcomes.length} saved run${checked.outcomes.length === 1 ? "" : "s"}, final data, and model audit agree. Choose Use verified session to work with it. Your current session is unchanged.`;
    } else
      status.textContent = `Clean rerun verified: ${checked.outcomes.length} saved run${checked.outcomes.length === 1 ? "" : "s"} produced the recorded results and model audit. This older archive has no final data fingerprint, so it cannot replace the current session.`;
  } catch (error) {
    status.textContent = `Clean rerun did not verify: ${error.message} Your current session was not changed.`;
  } finally {
    if (!keepCandidate) {
      abort(Error("Clean rerun finished."));
      replayCheck = null;
      verifyProject.textContent = "Verify clean rerun of opened project";
      discardReplay.hidden = true;
    }
  }
});
async function openProjectBytes(bytes) {
  await startupReady;
  $("console-project-arrival").hidden = true;
  if (replayCheck) {
    replayCheck.abort(Error("Another project was opened."));
    replayCheck = null;
    verifyProject.textContent = "Verify clean rerun of opened project";
    discardReplay.hidden = true;
  }
  try {
    const {
      scripts,
      files,
      enteredCommands,
      actionHistory,
      replay,
      savedModelAudit,
      savedMap,
      savedMapEvidence,
      engineVersion,
    } = readProjectZip(bytes);
    if (isRunning) await whenIdle();
    const data = files.filter((entry) => !entry.made);
    const fileNotes = data.length
      ? await takeFiles(
          data.map((entry) => new File([entry.data], entry.name)),
          { autoLoad: !replay },
        )
      : [];
    for (const entry of files.filter((item) => item.made)) {
      if (uploads.has(entry.name)) continue;
      const blob = new Blob([entry.data]);
      uploads.set(entry.name, {
        blob,
        made: entry.made,
        written: entry.written,
      });
      await shelve(entry.name, blob, entry.made, entry.written);
    }
    showUploads();
    const historyScript =
      enteredCommands.trim() && enteredCommands.length < 199_700
        ? [
            {
              name: "entered_commands.do",
              text:
                "* Entered commands from this project. Review before running; failed commands may be included.\n* Editor runs may have occurred between these entries.\n\n" +
                enteredCommands,
            },
          ]
        : [];
    openedHistory = historyScript.length ? "" : enteredCommands;
    openedTrails = actionHistory?.sessions ?? [];
    openedReplay = replay;
    openedReplayFiles = files;
    openedReplayScripts = scripts;
    openedReplayHistory = enteredCommands;
    openedModelAudit = savedModelAudit;
    openedMap = savedMap;
    openedMapEvidence = savedMapEvidence;
    showSavedModelAudit(savedModelAudit);
    verifyProject.hidden = !replay;
    showTrail(actionHistory);
    const added = addDoFiles([...scripts, ...historyScript]);
    if (added.names.length) setMode(false);
    const historyNote = enteredCommands.trim()
      ? historyScript.length
        ? `Entered commands are in ${added.names.at(-1)}; review them before rerunning.`
        : "Entered commands remain in the ZIP but exceed the editor limit."
      : "";
    status.textContent = `Opened ${added.names.join(", ")} from a project made with Econometrics Kit ${engineVersion ?? "an unknown version"}. ${replay ? "Choose Verify clean rerun in Project to check the recorded analysis in a separate interpreter." : "Run the do-file to recreate results."} ${savedMap ? `The linked Map can be opened separately${savedMapEvidence ? " with read-only fit summaries" : ""}; rerun it for live fit-time details.` : ""} ${actionHistory ? "The saved analysis trail is available below." : ""} ${savedModelAudit ? "The saved model audit is available below as a read-only snapshot." : ""} ${historyNote} ${[...fileNotes, ...added.notes].join(" ")}`;
    if (added.names.length) {
      const hasLabDrafts = scripts.some(
        (script) => script.name === "lab-editor-drafts.do",
      );
      $("console-project-arrival-title").textContent =
        `Project imported: ${added.names[0]}`;
      $("console-project-arrival-note").textContent = replay
        ? `This project includes saved results as a read-only snapshot. Verify a clean rerun before using them as live results.${savedMap ? " Open its linked Map to review or edit the steps." : ""}`
        : `Your project files and do-file are open, but the analysis commands have not run. Review the do-file, then run it to recreate results.${savedMap ? " Its linked Map is available to open separately." : ""}${hasLabDrafts ? " Saved step edits are in lab-editor-drafts.do; review them separately. They will not run with this do-file." : ""}`;
      $("console-project-open-map").hidden = !savedMap;
      const next = $("console-project-next");
      next.dataset.action = replay ? "verify" : "run";
      if (hasLabDrafts) next.dataset.runName = added.names[0];
      else delete next.dataset.runName;
      next.textContent = replay ? "Verify clean rerun" : "Run do-file";
      $("console-project-inspect-data").hidden =
        !!replay || !memoryNow.variables.length;
      const arrival = $("console-project-arrival");
      arrival.hidden = false;
      if (window.matchMedia("(max-width: 900px)").matches) {
        arrival.focus({ preventScroll: true });
        arrival.scrollIntoView({ block: "start" });
      }
    }
  } catch (error) {
    status.textContent = `Project was not opened: ${error.message}`;
  }
}
$("console-project-next").addEventListener("click", (event) => {
  const { action, runName } = event.currentTarget.dataset;
  if (action === "run" && runName) {
    const index = project.files.findIndex((file) => file.name === runName);
    if (index < 0) {
      status.textContent = `The imported ${runName} is no longer open. Review the project tabs before running a do-file.`;
      return;
    }
    openFile(index);
  }
  $("console-project-arrival").hidden = true;
  if (action === "verify") verifyProject.click();
  else if (action === "run" || action === "run-map") run.click();
});
$("console-project-review").addEventListener("click", () => {
  jumpToArea("console-editor");
});
$("console-project-inspect-data").addEventListener("click", () => {
  $("console-data-overview").click();
});
$("console-project-open-map").addEventListener("click", () => {
  if (!openedMap || !map.load(openedMap, openedMapEvidence)) {
    status.textContent =
      "The saved Map could not be opened. The current Map is unchanged.";
    return;
  }
  setMode(true);
  $("console-project-open-map").hidden = true;
  const next = $("console-project-next");
  if (next.dataset.action === "run") {
    next.dataset.action = "run-map";
    next.textContent = "Run saved Map";
  }
  $("console-project-arrival-note").textContent = openedReplay
    ? `The linked Map is open${openedMapEvidence ? " with read-only fit summaries" : ""}. Verify the recorded analysis separately, or run this Map to recreate its fit-time details. The previous Map is available from More.`
    : `The linked Map is open${openedMapEvidence ? " with read-only fit summaries" : ""}. Run it to recreate live results and fit-time details. The previous Map is available from More.`;
  status.textContent = `The project's linked Map is open${openedMapEvidence ? " with read-only fit summaries" : ""}. Your previous Map is available from More${map.previousDurable() ? " after reopening" : " for this visit"}. Run this Map to recreate fit-time results and diagnostics.`;
});
$("console-project-file").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (file) await openProjectBytes(new Uint8Array(await file.arrayBuffer()));
});
const handoffToken = new URL(location.href).searchParams.get("lab-project");
if (handoffToken) {
  window.history.replaceState(null, "", location.pathname + location.hash);
  takeConsoleHandoff(handoffToken)
    .then((bytes) => {
      if (!bytes) {
        status.textContent =
          "The lab transfer expired or was already opened. Download the project ZIP from the lab and open it here.";
        return;
      }
      return openProjectBytes(bytes);
    })
    .catch((error) => {
      status.textContent = `The lab transfer could not be opened: ${error.message}. Download the project ZIP from the lab instead.`;
    });
}
function showTrail(trail) {
  const details = $("console-action-trail");
  details.hidden = !trail;
  if (!trail) return;
  $("console-action-trail-text").textContent = describeActionTrail(trail);
}
async function currentTrail() {
  if (isRunning) await whenIdle();
  if (!journal.length && !journalBase.size && !openedTrails.length) return null;
  if (!journal.length && !journalBase.size)
    return {
      format: "econometrics-kit-action-trail",
      formatVersion: 1,
      replayable: false,
      sessions: openedTrails,
    };
  return actionTrail(
    journal.slice(),
    new Map(journalBase),
    openedTrails.slice(),
  );
}
$("console-view-trail").addEventListener("click", async () => {
  try {
    const trail = await currentTrail();
    if (!trail) {
      status.textContent = "This session has no recorded actions yet.";
      return;
    }
    showTrail(trail);
    const details = $("console-action-trail");
    details.open = true;
    details.scrollIntoView({ block: "nearest" });
  } catch (error) {
    status.textContent = `The analysis trail could not be shown: ${error.message}`;
  }
});

// ----- what runs here, with a filter -----
// Each name opens its entry: what it does, how to write it, and what to expect.
const names = [...new Set(KNOWN.map((command) => command.name))].sort(),
  list = $("console-commands"),
  items = names.map((name) => {
    const item = document.createElement("li"),
      button = document.createElement("button"),
      code = document.createElement("code");
    button.type = "button";
    button.className = "console-help-name";
    button.setAttribute("aria-expanded", "false");
    code.textContent = name;
    button.append(code);
    button.addEventListener("click", () => {
      const open = button.getAttribute("aria-expanded") !== "true";
      button.setAttribute("aria-expanded", String(open));
      item.classList.toggle("is-open", open);
      if (open && !item.querySelector(".console-help-card"))
        item.append(helpCard(name));
    });
    item.dataset.search = `${name} ${HELP[name]?.[0] ?? ""}`.toLowerCase();
    item.append(button);
    list.append(item);
    return item;
  });
$("console-filter").addEventListener("input", (event) => {
  const wanted = event.target.value.trim().toLowerCase(),
    // One command's help, opened from a hint, shows that command alone.
    only = !!event.detail?.only;
  // The command of that name first, then those whose names begin with or
  // hold what is typed, then those whose description has a word that
  // begins with it: regress before ivregress, and graph finds twoway.
  const word = new RegExp(
      `\\b${wanted.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
    ),
    rank = (name, k) =>
      name === wanted
        ? 0
        : name.startsWith(wanted)
          ? 1
          : name.includes(wanted)
            ? 2
            : !only && word.test(items[k].dataset.search)
              ? 3
              : 4;
  const ranked = names
    .map((name, k) => ({ name, k, rank: wanted ? rank(name, k) : 0 }))
    .filter((each) => each.rank < 4)
    .sort((x, y) => x.rank - y.rank || x.name.localeCompare(y.name));
  const byName = ranked.filter((each) => each.rank < 3),
    byUse = ranked.filter((each) => each.rank === 3),
    shown = new Set(ranked.map((each) => each.k));
  items.forEach((item, k) => {
    item.hidden = !!wanted && !shown.has(k);
  });
  // The list is in that order while something is typed, and in the
  // alphabet's order when the filter is empty.
  for (const each of ranked) list.append(items[each.k]);
  const advice =
    wanted && !byName.length
      ? adviseRecord(
          {
            command: wanted,
            lines: [`command ${wanted} is unrecognized`],
            rc: 199,
          },
          { commands: KNOWN },
        )
      : null;
  $("console-found").textContent = !wanted
    ? ""
    : byName.length
      ? `${ranked.length} of ${names.length} commands match${byUse.length ? `: ${byName.length} by name, then ${byUse.length} by what they do` : ""}.`
      : `No command here is called ${wanted}.${
          byUse.length
            ? ` ${byUse.length === 1 ? "This one does" : `These ${byUse.length} do`} what you describe.`
            : advice?.suggest.length
              ? ` ${advice.text.replace(" The Commands list shows what runs here.", "")}`
              : " It may be written differently, or not be available here."
        }`;
});

// ----- the colours of the Results window -----
const scheme = $("console-scheme"),
  frame = $("console-window");
function setScheme(night) {
  frame.dataset.scheme = night ? "night" : "standard";
  scheme.setAttribute("aria-pressed", String(night));
}
try {
  setScheme(["classic", "night"].includes(localStorage.getItem(SCHEME_KEY)));
} catch {
  setScheme(false);
}
scheme.addEventListener("click", () => {
  const night = frame.dataset.scheme !== "night";
  setScheme(night);
  try {
    localStorage.setItem(SCHEME_KEY, night ? "night" : "standard");
  } catch {
    // The choice then lasts for this visit only.
  }
});

run.addEventListener("click", () => (mapping ? map.runAll() : execute()));
const emptyRun = $("console-empty-run");
const syncEmptyRun = () => {
  emptyRun.disabled = run.disabled;
};
new MutationObserver(syncEmptyRun).observe(run, {
  attributes: true,
  attributeFilter: ["disabled"],
});
syncEmptyRun();
emptyRun.addEventListener("click", () => run.click());
function jumpToArea(id) {
  const area = $(id);
  area.focus({ preventScroll: true });
  area.scrollIntoView({ block: "start" });
}
$("console-see-results").addEventListener("click", () =>
  jumpToArea("console-results"),
);
$("console-edit-script").addEventListener("click", () =>
  jumpToArea("console-editor"),
);
runSelection.addEventListener("click", () =>
  execute(selectedLines(), "selection"),
);
// Whether a Stop is being dealt with: the run ended and the session being
// put back. Pressing Stop again then changes nothing, as pressing Break
// twice changes nothing in Stata.
let restoring = false;
stop.addEventListener("click", async () => {
  // What was typed to run after this run is dropped with it.
  entered.length = 0;
  if (restoring) {
    status.textContent =
      "Stop was pressed: the session is being put back as it was when the run stopped. This ends by itself.";
    return;
  }
  restoring = true;
  // Ending the worker is the only way to interrupt it. What the run has
  // already said (what it printed, how far it got) is let in first, so
  // that the point it is put back to is the one Results show.
  await new Promise((resolve) => setTimeout(resolve, 60));
  worker?.terminate();
  worker = null;
  stopped = null;
  abandon(Object.assign(new Error("stopped"), { stopped: true }));
  // The run's own ending (what it printed, where it stopped) comes first.
  await new Promise((resolve) => setTimeout(resolve, 0));
  fox.idle();
  const where = stopped?.line ? ` on line ${stopped.line}` : "";
  status.textContent = `Stopped${where}. Putting the session back as it was when the run stopped (the commands run since it was last cleared are run again, which takes about as long as they took)…`;
  await restart(
    `Stopped${where} (--Break--). Commands that finished before you pressed Stop remain in effect.`,
    true,
  );
  restoring = false;
  busy(false);
});
// Ctrl or ⌘ + . stops a run.
document.addEventListener("keydown", (event) => {
  if (
    (event.ctrlKey || event.metaKey) &&
    event.key === "." &&
    isRunning &&
    !stop.hidden
  ) {
    event.preventDefault();
    stop.click();
  }
});
reset.addEventListener("click", async () => {
  if (isRunning || !mayReplaceData("Clear the session")) return;
  output.textContent = "";
  offerKeeping();
  for (const file of project.files) {
    marksOf(file).forEach(forget);
    marks.delete(file);
  }
  linked = [];
  paintMarks();
  place();
  fox.idle();
  fox.say("");
  await newSession(
    `The session was cleared. The do-file text is unchanged${uploads.size ? ", and your files, those the session wrote among them, are still here" : ""}.`,
  );
});
examples.addEventListener("change", () => {
  const example = EXAMPLES.find((e) => e.id === examples.value);
  examples.value = "";
  if (!example) return;
  // The do-file holds the student's work: the example opens beside it.
  const own = source.value.trim();
  if (own && !EXAMPLES.some((each) => each.text.trim() === own)) {
    const { names } = addDoFiles([
      { name: `${example.id}.do`, text: example.text },
    ]);
    source.setSelectionRange(0, 0);
    source.scrollTop = 0;
    follow();
    status.textContent = `Opened "${example.title}" as ${names[0]}, in a tab of its own; your do-file is unchanged.`;
    return;
  }
  typeInto(example.text, true);
  source.setSelectionRange(0, 0);
  source.scrollTop = 0;
  follow();
  status.textContent = `Loaded "${example.title}". Undo in the do-file brings the text before it back.`;
});
// Tab indents, as in Stata's Do-file Editor, and Shift+Tab takes the indent
// away; after Escape, Tab moves on from the editor, so that the keyboard can
// always leave it.
let tabLeaves = false;
source.addEventListener("keydown", (event) => {
  if (event.key === "Escape") tabLeaves = true;
  else if (event.key !== "Tab") tabLeaves = false;
  if (
    event.key !== "Tab" ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    tabLeaves
  )
    return;
  event.preventDefault();
  indent(event.shiftKey);
});
source.addEventListener("blur", () => {
  tabLeaves = false;
});
/** Indents the lines of the selection by four spaces, or takes four away. */
function indent(back) {
  const { selectionStart: from, selectionEnd: to, value } = source;
  if (!back && from === to) {
    typeInto("    ", false);
    return;
  }
  const start = value.lastIndexOf("\n", from - 1) + 1,
    end = to > from && value[to - 1] === "\n" ? to - 1 : to,
    lines = value.slice(start, end).split("\n"),
    changed = lines.map((line) =>
      back ? line.replace(/^( {1,4}|\t)/, "") : `    ${line}`,
    ),
    text = changed.join("\n");
  if (text === lines.join("\n")) return;
  source.setSelectionRange(start, end);
  typeInto(text, false);
  // A caret stays where it was in its line; a selection holds the lines.
  if (from === to) {
    const at = Math.max(start, from + changed[0].length - lines[0].length);
    source.setSelectionRange(at, at);
  } else source.setSelectionRange(start, start + text.length);
}
source.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    if (run.disabled) return;
    if (event.shiftKey && selectedLines().trim())
      execute(selectedLines(), "selection");
    else execute();
  }
});
source.addEventListener("input", () => {
  typed = performance.now();
  save();
  paint();
});
source.addEventListener("scroll", follow);
document.addEventListener("selectionchange", () => {
  if (document.activeElement !== source) return;
  offerSelection();
  const line = lineAt(source.value, source.selectionStart);
  // Moving to a line shows what it printed; typing does not move Results.
  if (line !== caret) point(line, performance.now() - typed > 400);
});
source.addEventListener("focus", () => {
  typingAt = "source";
});
commandLine.addEventListener("focus", () => {
  typingAt = "command";
});
source.addEventListener("focus", () =>
  point(lineAt(source.value, source.selectionStart), false),
);
// From the Results window back to the do-file: pointing at a block shows
// its line, and selecting its command goes there.
function hint(block) {
  const line =
    block && block.file === current() && !mapping ? lineOf(block) : 0;
  if (Number(ghost.dataset.line || 0) === line) return;
  gutter.children[Number(ghost.dataset.line) - 1]?.classList.remove(
    "is-pointed",
  );
  ghost.dataset.line = line || "";
  gutter.children[line - 1]?.classList.add("is-pointed");
  place();
}
output.addEventListener("pointerover", (event) => {
  const block = event.target.closest?.(".console-record");
  hint(block);
  if (mapping && block?.dataset.step && map.hovering())
    map.point(Number(block.dataset.step), true);
});
output.addEventListener("pointerleave", () => hint(null));
output.addEventListener("click", (event) => {
  const block = event.target.closest?.(".console-command")?.parentElement;
  if (!block || !getSelection().isCollapsed) return;
  if (mapping) {
    if (block.dataset.step) map.reveal(Number(block.dataset.step));
    return;
  }
  backTo(block);
});
/** Goes from a block of Results to the line of the do-file it came from. */
function backTo(block) {
  const line = lineOf(block),
    k = project.files.indexOf(block.file);
  if (!line || k < 0 || mapping) return;
  if (k !== project.active) openFile(k);
  goTo(line);
}

// ----- the command line under the results -----
const history = [],
  // Every command run from the command line or a Load button, so that the
  // project zip carries the files they used.
  ranTyped = [];
let openedHistory = "";
let openedTrails = [];
let recalled = 0,
  // What was being typed when Up first recalled an earlier command.
  draft = "",
  // The lines of a loop, program or other block typed so far: as in
  // Stata's Command window, it runs once it is closed.
  typedBlock = [];
/**
 * What closes the block text leaves open: "}" for a loop or an if, "end"
 * for a program or input, or "" when nothing is left open. A } that closes
 * nothing is left for the run to report.
 */
function leftOpen(text) {
  const open = [];
  for (const { text: line } of splitCommands(text)) {
    if (open.at(-1) === "end") {
      if (line === "end") open.pop();
      continue;
    }
    if (
      /^pr(?:o(?:g(?:r(?:am?)?)?)?)?\s+(?:de(?:f(?:i(?:ne?)?)?)?\s+)?[A-Za-z_]\w*\s*(?:,.*)?$/.test(
        line,
      ) &&
      !/^pr\w*\s+(drop|dir|list)\b/.test(line)
    ) {
      open.push("end");
      continue;
    }
    if (/^inp(?:ut?)?(\s|$)/.test(line)) {
      open.push("end");
      continue;
    }
    if (/^\}/.test(line)) {
      if (open.at(-1) !== "}") return "";
      open.pop();
    }
    if (/\{$/.test(line)) open.push("}");
  }
  return open.at(-1) ?? "";
}
// The lines of the open block, shown at the foot of Results as Stata shows
// them while they are typed.
let pending = null;
function setOpened(lines, closer = "}") {
  typedBlock = lines;
  if (lines.length) {
    if (!pending) {
      pending = document.createElement("span");
      pending.className = "console-pending";
    }
    pending.textContent = `${lines.map((line, k) => (k ? `  ${k + 1}. ${line}` : `. ${line}`)).join("\n")}\n`;
    output.append(pending);
    output.scrollTop = output.scrollHeight;
  } else {
    pending?.remove();
    pending = null;
  }
  document.querySelector(".console-dot").textContent = typedBlock.length
    ? `${typedBlock.length + 1}.`
    : ".";
  commandLine.placeholder = typedBlock.length
    ? `the next line, or ${closer} to finish`
    : "type a command, press Enter";
}
$("console-prompt").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = commandLine.value.trim();
  if (!text && !typedBlock.length) return;
  if (text && history.at(-1) !== text) history.push(text);
  recalled = history.length;
  draft = "";
  commandLine.value = "";
  const lines = [...typedBlock, text],
    closer = leftOpen(lines.join("\n"));
  if (closer) {
    // As in Stata's Command window, the block runs when it is closed;
    // until then Results shows its lines as they are typed.
    setOpened(lines, closer);
    status.textContent = `${typedBlock[0]} is open: type its lines, then ${closer} on a line of its own to run it. Escape drops it.`;
    return;
  }
  setOpened([]);
  runTyped(lines.join("\n"));
});
// Commands entered while a run is going, in the order they were entered.
// Stop drops them.
const entered = [];
function runTyped(whole) {
  if (isRunning) {
    entered.push(whole);
    status.textContent =
      entered.length === 1
        ? "The command you entered runs when this run ends."
        : `The ${entered.length} commands you entered run when this run ends, in order.`;
    idle.push(() => {
      const next = entered.shift();
      if (next !== undefined) runTyped(next);
    });
    return;
  }
  ranTyped.push(whole);
  execute(whole, "command").then(() => commandLine.focus());
}
commandLine.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && typedBlock.length) {
    event.preventDefault();
    status.textContent = `The block ${typedBlock[0]} was dropped; nothing in it ran.`;
    setOpened([]);
    return;
  }
  // Ctrl or ⌘ + Enter runs the do-file from the editor; here, where Enter
  // runs the command, it runs the command too rather than doing nothing.
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    $("console-prompt").requestSubmit();
    return;
  }
  // Up and Down walk through the commands typed here, as in Stata. What
  // was being typed is kept, and Down past the newest command brings it
  // back, as a shell does.
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  if (!history.length) return;
  event.preventDefault();
  if (recalled === history.length) draft = commandLine.value;
  recalled = Math.max(
    0,
    Math.min(history.length, recalled + (event.key === "ArrowUp" ? -1 : 1)),
  );
  commandLine.value = history[recalled] ?? draft;
  const end = commandLine.value.length;
  commandLine.setSelectionRange(end, end);
});
// ----- the student's own files -----
// Kept on the page as well as in the session, so that they can go into a
// downloaded project and be given to a new session after Stop; and kept in
// this browser's IndexedDB, so that they are there on the next visit. Each
// is { blob, made }: made is true for a graph that graph export wrote.
const uploads = new Map();
let shelf = null;
async function shelve(name, blob, made = false, written = false) {
  try {
    await shelf?.put(name, blob, made, written);
    return true;
  } catch {
    return false;
  }
}
function showUploads() {
  const list = $("console-own");
  list.textContent = "";
  for (const [name, file] of uploads) {
    const item = document.createElement("li"),
      title = document.createElement("code"),
      size = document.createElement("span"),
      buttons = [];
    title.textContent = name;
    size.className = "console-own-size";
    size.textContent = file.made
      ? `${megabytes(file.blob.size)}, made by graph export`
      : file.written
        ? `${megabytes(file.blob.size)}, written by this session`
        : megabytes(file.blob.size);
    if (!file.made && loadCommand(name)) {
      // formats.xpf holds value labels for import sasxport5; it is not
      // loaded on its own.
      const load = document.createElement("button"),
        build = document.createElement("button"),
        command = loadCommand(name);
      load.textContent = `Load ${name}`;
      load.addEventListener("click", () => {
        if (!mayReplaceData(`Load ${name} in their place`)) return;
        ranTyped.push(command);
        execute(`${command}\ndescribe`, "command");
      });
      build.textContent = "Start a map from it";
      build.addEventListener("click", () => {
        setMode(true);
        map.startFrom(name);
        $("main").scrollIntoView({ block: "start" });
      });
      buttons.push(load, build);
    }
    const download = document.createElement("button");
    download.textContent = `Download ${name}`;
    download.addEventListener("click", async () =>
      hand(
        new Uint8Array(await file.blob.arrayBuffer()),
        name,
        file.blob.type ||
          (/\.(log|txt|csv|do|smcl)$/i.test(name)
            ? "text/plain"
            : "application/octet-stream"),
      ),
    );
    buttons.push(download);
    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${name}`);
    remove.addEventListener("click", async () => {
      if (isRunning) return;
      uploads.delete(name);
      await shelf?.remove(name).catch(() => {});
      const result = await ask({ kind: "remove", name });
      showVariables(result.memory);
      showUploads();
      status.textContent = `${name} was removed from this browser.`;
    });
    buttons.push(remove);
    for (const button of buttons) {
      button.type = "button";
      button.className = "quiet-button";
      button.disabled = isRunning;
    }
    item.append(title, size, ...buttons);
    list.append(item);
  }
  $("console-kept").textContent = !uploads.size
    ? ""
    : shelf
      ? "Your files are kept in this browser's storage for this site, on this device only, until you remove them. They are not uploaded anywhere."
      : "This browser is not keeping added files (its storage is off, as in some private windows), so add them again after a reload.";
  if (mapping) map.draw();
}
/** Gives the session one of the student's files; progress as it is read. */
function sendUpload(name, file, progress, options) {
  if (file.made)
    return file.blob
      .arrayBuffer()
      .then((buffer) =>
        ask(
          { kind: "binary", name, bytes: new Uint8Array(buffer) },
          null,
          null,
          options,
        ),
      );
  return ask(
    { kind: "take", name, file: file.blob, as: fileKind(name) },
    progress,
    null,
    options,
  );
}
/** Graphs written by graph export, made into files and kept. */
async function keepMade(made) {
  const kept = [];
  for (const each of made) {
    try {
      const blob = new Blob([await picture(each)], {
        type: typeOf(each.format),
      });
      uploads.set(each.name, { blob, made: true });
      await shelve(each.name, blob, true);
      // The session gets the file's bytes, so that a later run reads the
      // PNG or PDF as Stata would; an SVG it already has as text.
      if (each.format !== "svg")
        await ask({
          kind: "binary",
          name: each.name,
          bytes: new Uint8Array(await blob.arrayBuffer()),
        }).catch(() => {});
      kept.push(each.name);
    } catch {
      status.textContent = `${each.name} could not be drawn as ${each.format.toUpperCase()} in this browser.`;
    }
  }
  if (kept.length) showUploads();
}
/**
 * Files that save, export, putexcel or log using wrote: kept as the
 * student's own files are, in this browser and in a new session, since in
 * Stata they are on disk and neither clear all nor quitting removes them.
 */
async function keepWritten(names) {
  let lost = "";
  for (const name of names) {
    let file = null;
    try {
      file = (await ask({ kind: "read", name })).file;
    } catch {
      file = null;
    }
    if (!file) continue;
    const blob = new Blob([file.bytes ?? file.text]);
    uploads.set(name, { blob, made: false, written: true });
    if (!(await shelve(name, blob, false, true)) && shelf) lost = name;
  }
  showUploads();
  if (lost)
    status.textContent += ` ${lost} could not be kept in this browser (its storage is full), so it is here for this visit only: save a copy from Data.`;
}
/**
 * Whether the data in memory may be replaced: when they have changed since
 * they were last saved, the student is asked first, as Stata's File > Open
 * asks, and as use without clear refuses with r(4).
 */
function mayReplaceData(what) {
  if (!memoryNow.changed) return true;
  if (
    window.confirm(
      `The data in memory have changed since they were last saved. ${what}, and lose the changes?`,
    )
  )
    return true;
  status.textContent =
    "Nothing was replaced: the data in memory are as they were. Save them with save, or download them from Data, first.";
  return false;
}
// Leaving the page loses the data in memory, as quitting Stata does: the
// browser asks first when they have changed since they were last saved,
// as Stata warns on exit, or while a run is going on.
window.addEventListener("beforeunload", (event) => {
  if (!memoryNow.changed && !isRunning) return;
  event.preventDefault();
  event.returnValue = "";
});
/** Takes files from the picker or a drop. Returns what to tell the student. */
async function takeFiles(list, { autoLoad = true, report = null } = {}) {
  const notes = [],
    scripts = [];
  let loaded = "",
    loadedName = "";
  // A file added during a run is taken when the run ends.
  if (isRunning) {
    status.textContent = `${list.map((file) => file.name).join(", ")} will be added when the run ends.`;
    await whenIdle();
  }
  for (const file of list) {
    // The name is kept as it is, apart from anything like a folder.
    const name = file.name.replace(/[\\/]+/g, "_"),
      kind = fileKind(name),
      refused = refusal(file.name, file.size);
    if (refused) {
      notes.push(refused);
      continue;
    }
    // A file of the same name is not replaced without asking, as the
    // operating system asks before a file in Stata's folder is overwritten.
    if (kind !== "do" && uploads.has(name)) {
      const was = uploads.get(name);
      if (
        !window.confirm(
          `${name} is already among your files${was.written ? " (the session wrote it)" : was.made ? " (graph export made it)" : ""}. Replace it with the file you chose?`,
        )
      ) {
        notes.push(`${name} was not added: the ${name} already here is kept.`);
        continue;
      }
    }
    if (kind === "do") {
      // The editor keeps do-files of up to 200,000 characters.
      const text = file.size < 1_000_000 ? await file.text() : null;
      if (text === null || text.length >= 200000 || text.includes("\0"))
        notes.push(
          text?.includes("\0")
            ? `${file.name} is not a text file, so it was not added.`
            : `${file.name} is longer than the editor holds (200,000 characters).`,
        );
      else scripts.push({ name, text });
      continue;
    }
    try {
      const big = file.size > 2_000_000,
        result = await sendUpload(
          name,
          { blob: file, made: false },
          big
            ? ({ loaded, total }) => {
                status.textContent = `Reading ${file.name}: ${Math.floor((100 * loaded) / total)}% of ${megabytes(total)}…`;
              }
            : null,
        );
      if (big) status.textContent = `Read ${file.name}.`;
      // A file added again is the last added, as the status says.
      uploads.delete(name);
      uploads.set(name, { blob: file, made: false });
      report?.accepted.push({ sourceName: file.name, name });
      const kept = await shelve(name, file);
      showVariables(result.memory);
      notes.push(
        kind === "dta"
          ? `Added ${name}: ${result.rows.toLocaleString("en-US")} rows, ${result.variables} variables.`
          : `Added ${name}.`,
      );
      if (shelf && !kept)
        notes.push(
          `${name} could not be kept in this browser (its storage is full), so it is here for this visit only.`,
        );
      // When several are added together, the first that can be loaded is
      // the one loaded, and the note names it.
      if (!loaded && loadCommand(name)) {
        loaded = loadCommand(name);
        loadedName = name;
      }
    } catch (error) {
      notes.push(`${file.name}: ${error.message}.`);
    }
  }
  if (scripts.length) {
    const added = addDoFiles(scripts);
    for (let i = 0; i < scripts.length; i++)
      report?.accepted.push({
        sourceName: scripts[i].name,
        name: added.names[i],
      });
    notes.push(
      `Opened ${added.names.join(", ")} in the do-file editor.`,
      ...added.notes,
    );
  }
  showUploads();
  // One data file is loaded straight away when memory is empty, so there
  // is something to see. Data already in memory are never replaced: adding
  // a file to the folder does not touch memory in Stata, and it may be a
  // file to merge.
  const empty = !memoryNow.variables.length && !(memoryNow.observations > 0);
  if (loaded && !isRunning && (!empty || !autoLoad))
    notes.push(
      `The data in memory are unchanged; ${loaded} loads it in their place.`,
    );
  else if (loaded && !isRunning) {
    ranTyped.push(loaded);
    const ran = await execute(`${loaded}\ndescribe`, "command");
    notes.push(
      ran && !ran.rc
        ? `${loadedName} is in memory now; the command that loaded it is in Results.`
        : `The command that loads ${loadedName}, ${loaded}, stopped at an error; see Results.`,
    );
  }
  if (notes.length) status.textContent = notes.join(" ");
  return notes;
}
// The host site's practice bridge uses this acknowledged handoff. A browser
// drop still follows the same path, but cannot report which files were kept.
window.econometricsKitImportFiles = async (files) => {
  if (!Array.isArray(files) || !files.every((file) => file instanceof File))
    throw Error("The handoff did not provide browser files.");
  await startupReady;
  const report = { accepted: [] };
  const notes = await takeFiles(files, { report });
  return { ...report, notes };
};
/** The files kept from earlier visits, given to the new session. */
async function restoreFiles() {
  shelf = await openShelf();
  let kept = [];
  try {
    kept = (await shelf?.list()) ?? [];
  } catch {
    kept = [];
  }
  const lost = [];
  for (const file of kept) {
    try {
      const result = await sendUpload(file.name, file, ({ loaded, total }) => {
        status.textContent = `Reading ${file.name} from this browser: ${Math.floor((100 * loaded) / total)}%…`;
      });
      uploads.set(file.name, {
        blob: file.blob,
        made: file.made,
        written: !!file.written,
      });
      showVariables(result.memory);
    } catch {
      // A file that cannot be read back is taken off the shelf, so that it
      // is reported once, not on every visit.
      lost.push(file.name);
      await shelf?.remove(file.name).catch(() => {});
    }
  }
  showUploads();
  return { count: uploads.size, lost };
}
// The picker offers every kind of file the page takes.
$("console-file").accept = ACCEPT;
$("console-file").addEventListener("change", async (event) => {
  const list = [...event.target.files];
  event.target.value = "";
  await startupReady;
  await takeFiles(list);
});
// Files dropped anywhere on the page are taken the same way.
let dragging = 0;
const carriesFiles = (event) =>
  [...(event.dataTransfer?.types ?? [])].includes("Files");
document.addEventListener("dragenter", (event) => {
  if (!carriesFiles(event)) return;
  dragging++;
  document.body.classList.add("is-dropping");
});
document.addEventListener("dragleave", (event) => {
  if (!carriesFiles(event)) return;
  dragging = Math.max(0, dragging - 1);
  if (!dragging) document.body.classList.remove("is-dropping");
});
document.addEventListener("dragover", (event) => {
  if (carriesFiles(event)) event.preventDefault();
});
document.addEventListener("drop", async (event) => {
  if (!carriesFiles(event)) return;
  event.preventDefault();
  dragging = 0;
  document.body.classList.remove("is-dropping");
  const list = [...event.dataTransfer.files];
  await startupReady;
  await takeFiles(list);
});

$("console-count").textContent = `${names.length} run here`;

// ----- the More menu: closes after a choice, on Escape and on a click away -----
const more = $("console-more");
more.addEventListener("click", (event) => {
  if (event.target.closest("button:not(.console-switch)")) more.open = false;
});
// The menu opens under its button and is moved in from the edge of a narrow
// screen, so that none of it is off the page.
more.addEventListener("toggle", () => {
  const panel = more.querySelector(".console-menu-panel");
  panel.style.translate = "";
  if (!more.open) return;
  const box = panel.getBoundingClientRect(),
    room = document.documentElement.clientWidth;
  const shift =
    box.right > room - 8
      ? Math.max(room - 8 - box.right, 8 - box.left)
      : box.left < 8
        ? 8 - box.left
        : 0;
  if (shift) panel.style.translate = `${Math.round(shift)}px 0`;
});
for (const control of more.querySelectorAll("select, input"))
  control.addEventListener("change", () => {
    more.open = false;
  });
document.addEventListener("click", (event) => {
  if (more.open && !more.contains(event.target)) more.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !more.open) return;
  more.open = false;
  more.querySelector("summary").focus();
});
/** A file of the session's folder, as the browser's download. */
async function downloadFile(name) {
  let file = null;
  try {
    file = (await ask({ kind: "read", name })).file;
  } catch {
    file = null;
  }
  if (!file) {
    status.textContent = `${name} is no longer in this session.`;
    return;
  }
  const bytes = file.bytes ?? new TextEncoder().encode(file.text),
    type = /\.(log|txt|csv|do|smcl)$/i.test(name)
      ? "text/plain"
      : "application/octet-stream";
  hand(bytes, name, type);
  status.textContent = `Downloaded ${name}.`;
}
$("console-download-data").addEventListener("click", async () => {
  const result = await ask({ kind: "export" });
  if (!result.memory.variables.length) {
    status.textContent = "There is no data in memory to download.";
    return;
  }
  hand(result.bytes, "data.dta", "application/octet-stream");
  status.textContent = `Downloaded data.dta: ${result.memory.observations.toLocaleString("en-US")} observations and ${result.memory.variables.length} variables.`;
});

await startWorker();
await newSession("Ready.");
{
  const { count, lost } = await restoreFiles();
  if (count || lost.length)
    status.textContent = [
      "Ready.",
      count
        ? `Your file${count === 1 ? " is" : "s are"} here from this browser: ${[...uploads.keys()].join(", ")}.`
        : "",
      lost.length
        ? `${lost.join(", ")} could not be read back and ${lost.length === 1 ? "was" : "were"} removed from this browser; add ${lost.length === 1 ? "it" : "them"} again.`
        : "",
    ]
      .filter(Boolean)
      .join(" ");
}
try {
  if (localStorage.getItem(MODE_KEY) === "map") setMode(true);
} catch {
  // The page then opens on the do-file.
}
document.body.dataset.consoleRunner = worker ? "worker" : "page";
busy(false);
finishStartup();
{
  // A problem from the Problems page: the page opens with its panel, and the
  // starter do-file arrives the way an Example does, beside the student's
  // own text when there is any.
  const wanted = new URL(location.href).searchParams.get("problem");
  if (wanted)
    mountProblemPanel({
      root: $("console-problem"),
      problemId: wanted,
      ask: (message) => ask(message),
      editor: {
        openStarter(problem, { again }) {
          save();
          const name = `${problem.id}.do`;
          const own = source.value.trim();
          if (
            again ||
            (own && !EXAMPLES.some((each) => each.text.trim() === own))
          ) {
            const { names, notes } = addDoFiles([
              { name, text: problem.starter },
            ]);
            source.setSelectionRange(0, 0);
            source.scrollTop = 0;
            follow();
            return [
              `The starter is open as ${names[0]}, in a tab of its own; your other do-files are unchanged.`,
              ...notes,
            ].join(" ");
          }
          typeInto(problem.starter, true);
          source.setSelectionRange(0, 0);
          source.scrollTop = 0;
          follow();
          return "The starter do-file is in the editor. Undo in the do-file brings the text before it back.";
        },
        text() {
          return source.value;
        },
        insertSolution(text, part, problem) {
          // The part's own lines, from its "* Part a" comment to the next
          // part's, become the worked solution, so that a check, which runs
          // the do-file through the part, sees it and not the blanks it
          // replaced. Undo in the do-file brings them back. Without those
          // comments it goes at the end of the do-file.
          const value = source.value;
          const marker = (id, from = 0) => {
            const found = new RegExp(
              `^[ \\t]*\\*+[ \\t]*part[ \\t]+${id}\\b.*$`,
              "im",
            ).exec(value.slice(from));
            return found
              ? {
                  at: from + found.index,
                  end: from + found.index + found[0].length,
                }
              : null;
          };
          const index = problem ? problem.parts.indexOf(part) : -1;
          const own = index >= 0 ? marker(part.id) : null;
          const next =
            own && problem.parts[index + 1]
              ? marker(problem.parts[index + 1].id, own.end)
              : null;
          source.focus();
          if (own) {
            const from = own.end + 1;
            const to = next ? next.at : value.length;
            const body = `${text}\n${next ? "\n" : ""}`;
            source.setSelectionRange(Math.min(from, value.length), to);
            typeInto(value.length < from ? `\n${body}` : body, false);
            // The solution starts just after the part's comment line.
            source.setSelectionRange(from, from + text.length);
            offerSelection();
            follow();
            return `Part ${part.id} of your do-file now holds the worked solution, selected. Undo in the do-file brings your own lines back. Run the do-file, then check the part.`;
          }
          source.setSelectionRange(value.length, value.length);
          const gap = !value || value.endsWith("\n") ? "" : "\n";
          const lead = `${gap}\n* Worked solution, part ${part.id}\n`;
          const from = value.length + lead.length;
          typeInto(`${lead}${text}\n`, false);
          // Selected, so that Run selection runs just the solution even when
          // blanks above it would stop the whole do-file.
          source.setSelectionRange(from, from + text.length);
          offerSelection();
          follow();
          return `The solution for part ${part.id} is at the end of your do-file and selected. Use Run selection to run it, then check the part.`;
        },
      },
    });
}
