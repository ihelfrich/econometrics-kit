// Runs the Console's session off the page's thread, so a long do-file can be
// stopped by ending the worker. Messages are answered in the order they
// came, each with its own id; a file being read reports its progress.
import { createConsoleSession } from "./console-session.js";
import { giveFile, readBlob } from "./console-files.js";
import { problemById } from "./console-problems/index.js";
import {
  checkPart,
  answerPart,
  predictionOutcome,
} from "./console-problems/evaluate.js";

const session = createConsoleSession();
async function answer(data) {
  const { id, kind, source, dataset } = data;
  if (kind === "take") {
    // A file the student added, read here so that the page stays free.
    const bytes = await readBlob(data.file, (loaded, total) =>
      self.postMessage({ id, progress: { loaded, total } }),
    );
    return giveFile(session, data.name, data.as, bytes);
  }
  if (kind === "peek") return session.peek(data.request);
  if (kind === "sample-exclusions")
    return session.sampleExclusions(data.request);
  if (kind === "sample-route-rows")
    return session.sampleRouteRows(data.request);
  if (kind === "map-sample-capture")
    return session.captureMapSample(data.request);
  if (kind === "map-sample-compare")
    return session.compareMapSamples(data.request);
  if (kind === "map-diagnostic-rows")
    return session.mapDiagnosticRows(data.request);
  if (kind === "map-diagnostic-point")
    return session.mapDiagnosticPoint(data.request);
  if (kind === "map-sample-forget")
    return session.forgetMapSample(data.request);
  if (kind === "map-sample-clear") return session.clearMapSamples();
  if (kind === "pair-sample-rows") return session.pairSampleRows(data.request);
  if (kind === "model-diagnostic-rows")
    return session.modelDiagnosticRows(data.request);
  if (kind === "model-diagnostic-point")
    return session.modelDiagnosticPoint(data.request);
  if (
    kind === "problem-check" ||
    kind === "problem-answer" ||
    kind === "problem-predict"
  ) {
    // A check runs the student's do-file through the part in a fresh
    // session when the do-file marks its parts, and otherwise reads the live
    // session; answers are judged against a fresh run of the worked solution.
    const problem = problemById(data.problemId);
    if (!problem || !problem.parts[data.part])
      throw new Error(`No such problem part: ${data.problemId} ${data.part}`);
    // A prediction is set beside the same fresh run of the solution.
    return kind === "problem-check"
      ? checkPart(session, problem, data.part, { source: data.source })
      : kind === "problem-predict"
        ? predictionOutcome(problem, data.part, data.response)
        : answerPart(problem, data.part, data.input);
  }
  if (kind === "read") return { file: session.readFile(data.name) };
  // A long run says now and then where it is.
  return kind === "run"
    ? session.run(source, {
        doFile: data.doFile,
        stopAfter: data.stopAfter ?? -1,
        endless: true,
        // A run put back after Stop is quiet; any other says what it has
        // printed as it goes, so that Stop keeps it.
        ...(data.quiet
          ? {}
          : {
              progress: (progress) => self.postMessage({ id, progress }),
              stream: (stream) => self.postMessage({ id, stream }),
            }),
      })
    : kind === "file"
      ? session.addFile(data.name, data.text)
      : kind === "data"
        ? session.addData(data.name, data.bytes)
        : kind === "binary"
          ? session.addBinary(data.name, data.bytes)
          : kind === "remove"
            ? session.removeFile(data.name)
            : kind === "export"
              ? session.exportData(data.canonical ? new Date(0) : undefined)
              : session.reset(dataset);
}
let queue = Promise.resolve();
self.onmessage = ({ data }) => {
  queue = queue.then(async () => {
    try {
      self.postMessage({ id: data.id, ok: true, ...(await answer(data)) });
    } catch (error) {
      // A file that cannot be read, or a fault in the interpreter itself.
      self.postMessage({
        id: data.id,
        ok: false,
        message: String(error?.message ?? error),
      });
    }
  });
};
self.postMessage({ ready: true });
