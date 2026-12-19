import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  CONTRACT,
  DRILL_SETS,
  LABS,
  PAGES,
  PLANNED,
  RESOURCE_KINDS,
  START_HERE,
  STAGES,
  WORKSHEETS,
} from "../src/path-data.js";
import {
  describeProgress,
  resolveResource,
  stageProblems,
  stageProgress,
} from "../src/path-resources.js";
import { FIGURES } from "../src/figures/index.js";
import { PROBLEMS, PROBLEM_SETS } from "../src/console-problems/index.js";
import { LESSON_CATALOG } from "../src/lesson-catalog.js";
import { EXAMPLES } from "../src/console-examples.js";

const read = (file) => fs.readFileSync(file, "utf8");
const exists = (file) => {
  try {
    const stat = fs.statSync(file);
    return stat.isDirectory()
      ? fs.existsSync(path.join(file, "index.html"))
      : true;
  } catch {
    return false;
  }
};
const sentences = (text) =>
  text.split(/(?<=[.!?])\s+(?=[A-Z“"])/).filter((s) => s.trim()).length;

test("the eight stages carry the titles of the plan's table, in order", () => {
  const plan = read("docs/curriculum-path.md");
  const rows = [...plan.matchAll(/^\| (\d) \| ([^|]+) \| ([^|]+) \|$/gm)];
  assert.equal(rows.length, 8);
  assert.deepEqual(
    STAGES.map((s) => s.id),
    [0, 1, 2, 3, 4, 5, 6, 7],
  );
  for (const [, id, title, core] of rows) {
    const stage = STAGES[Number(id)];
    assert.equal(stage.title, title.trim());
    assert.equal(stage.core.join("; "), core.trim());
  }
});

test("every stage has an orientation, a contract, a figure, a drill set and a problem set", () => {
  for (const stage of STAGES) {
    const where = `Stage ${stage.id}`;
    const count = stage.orientation.reduce((n, p) => n + sentences(p), 0);
    assert.ok(count >= 3 && count <= 5, `${where}: ${count} sentences`);
    for (const paragraph of stage.orientation) {
      assert.doesNotMatch(paragraph, /\b[A-Z]{4,}\b/, `${where}: no capitals`);
      assert.doesNotMatch(paragraph, /tutor|student of mine/i, where);
    }
    assert.deepEqual(
      Object.keys(stage.contract).sort(),
      CONTRACT.map(([key]) => key).sort(),
      where,
    );
    for (const [key] of CONTRACT)
      assert.ok(stage.contract[key].length > 10, `${where}: ${key}`);
    for (const kind of ["figure", "drill-set", "problem-set"])
      assert.ok(
        stage.resources.some((ref) => ref.kind === kind),
        `${where} has a ${kind}`,
      );
  }
});

test("every reference resolves to a real resource unless it is planned", () => {
  const worksheets = read("Learn/Worksheets/index.html");
  const glossary = JSON.parse(read("assets/data/glossary.json"));
  const exists_ = {
    figure: (id) => FIGURES.some((f) => f.id === id),
    problem: (id) => PROBLEMS.some((p) => p.id === id),
    "problem-set": (id) => PROBLEM_SETS.some((s) => s.id === id),
    lesson: (id) => LESSON_CATALOG.some((l) => l.id === id),
    lab: (id) => Boolean(LABS[id]) && exists(LABS[id].path),
    worksheet: (id) =>
      Boolean(WORKSHEETS[id]) &&
      worksheets.includes(`<article class="sheet" id="${id}"`),
    example: (id) => EXAMPLES.some((e) => e.id === id),
    glossary: (id) =>
      glossary.some((g) => g.id === id) &&
      fs.existsSync(`Glossary/content/${id}.md`),
    page: (id) => id in PAGES && exists(id.split("#")[0]),
    "drill-set": () => false,
  };
  for (const stage of STAGES)
    for (const ref of stage.resources) {
      const where = `Stage ${stage.id} ${ref.kind}:${ref.id}`;
      assert.ok(RESOURCE_KINDS.includes(ref.kind), where);
      assert.equal(Object.keys(ref).sort().join(), "id,kind", where);
      if (PLANNED.has(`${ref.kind}:${ref.id}`)) continue;
      assert.ok(exists_[ref.kind](ref.id), `${where} does not exist`);
      const resolved = resolveResource(ref);
      assert.equal(resolved.missing, false, where);
      assert.ok(resolved.title && resolved.href, where);
    }
  for (const [id, page] of Object.entries(PAGES))
    assert.ok(exists(id), `${page} at ${id}`);
});

test("PLANNED lists exactly the resources other builders are creating, each placed on the Path", () => {
  const drills = [
    "sd-se",
    "paired-independent",
    "odds-probability",
    "logs-levels",
    "reference-category",
    "intercept-range",
    "read-output",
    "ovb-sign",
    "threat-names",
    "design-choice",
    "inference-unit",
    "licensed-claim",
    "time-series",
    "theory",
  ];
  const sets = [
    "foundations",
    "interpretation",
    "known-truth",
    "debugging",
    "designs-plus",
    "theory-sim",
    "capstones",
  ];
  assert.deepEqual(
    [...PLANNED].sort(),
    [
      ...drills.map((id) => `drill-set:${id}`),
      ...sets.map((id) => `problem-set:${id}`),
    ].sort(),
  );
  assert.deepEqual(Object.keys(DRILL_SETS).sort(), drills.slice().sort());
  const referenced = new Set(
    STAGES.flatMap((s) => s.resources.map((r) => `${r.kind}:${r.id}`)),
  );
  for (const item of PLANNED) assert.ok(referenced.has(item), item);
  for (const ref of [...PLANNED].map((item) => {
    const [kind, ...rest] = item.split(":");
    return { kind, id: rest.join(":") };
  })) {
    const resolved = resolveResource(ref);
    assert.equal(resolved.planned, true);
    assert.equal(resolved.missing, false);
    assert.doesNotMatch(
      resolved.title,
      /^[a-z-]+$/,
      "a planned item has a title",
    );
  }
});

test("every existing Console problem and set appears on the Path", () => {
  const onPath = new Set(
    STAGES.flatMap((s) => stageProblems(s).map((p) => p.id)),
  );
  for (const problem of PROBLEMS) assert.ok(onPath.has(problem.id), problem.id);
  const sets = new Set(
    STAGES.flatMap((s) =>
      s.resources.filter((r) => r.kind === "problem-set").map((r) => r.id),
    ),
  );
  for (const set of PROBLEM_SETS) assert.ok(sets.has(set.id), set.id);
  for (const figure of FIGURES)
    assert.ok(
      STAGES.some((s) =>
        s.resources.some((r) => r.kind === "figure" && r.id === figure.id),
      ),
      figure.id,
    );
});

test("where to start routes three kinds of learner to real stages", () => {
  assert.equal(START_HERE.length, 3);
  for (const route of START_HERE) {
    assert.ok(STAGES.some((s) => s.id === route.stage));
    assert.ok(route.who.length > 10 && route.advice.length > 30);
  }
  assert.deepEqual(
    START_HERE.map((r) => r.stage),
    [0, 2, 4],
  );
});

test("stage progress reads problem and drill records defensively", () => {
  const stage = STAGES[0];
  const problems = stageProblems(stage);
  assert.ok(problems.length >= 5);
  const first = problems[0];
  const done = Object.fromEntries(
    first.parts.map((part) => [part.id, { checked: true, answered: true }]),
  );
  const progress = stageProgress(
    stage,
    {
      [first.id]: { started: true, parts: done },
      [problems[1].id]: { started: true },
    },
    { "licensed-claim": { attempts: 12, correct: 9, streak: 3 } },
  );
  assert.equal(progress.problems, problems.length);
  assert.equal(progress.complete, 1);
  assert.equal(progress.started, 1);
  assert.equal(progress.attempts, 12);
  assert.equal(progress.correct, 9);
  assert.match(
    describeProgress(progress),
    /^1 of \d+ Console problems complete, 1 started; 12 drill items answered, 9 correct\.$/,
  );
  // Absent, malformed or impossible drill records count as nothing.
  for (const drills of [
    {},
    { "licensed-claim": null },
    { "licensed-claim": "many" },
    { "licensed-claim": { attempts: -4, correct: "x" } },
  ]) {
    const empty = stageProgress(stage, {}, drills);
    assert.equal(empty.attempts, 0);
    assert.equal(empty.correct, 0);
    assert.match(describeProgress(empty), /no drills answered yet/);
  }
  const capped = stageProgress(
    stage,
    {},
    {
      "licensed-claim": { attempts: 3, correct: 7 },
    },
  );
  assert.equal(capped.correct, 3, "correct never exceeds attempts");
});

test("pages with the main navigation list the Path first and Drills after Problems", () => {
  const pages = [
    "index.html",
    "Learn/index.html",
    "Learn/Problems/index.html",
    "Learn/Worksheets/index.html",
    "Learn/Path/index.html",
    "Learn/Figures/index.html",
  ];
  for (const file of pages) {
    const nav = read(file).match(
      /<nav aria-label="Main navigation">([\s\S]*?)<\/nav>/,
    )?.[1];
    assert.ok(nav, file);
    const links = [...nav.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a/g)].map(
      (m) => ({ href: m[1], text: m[2].trim() }),
    );
    const names = links.map((l) => l.text);
    assert.equal(names[0], "Path", file);
    assert.equal(names[names.indexOf("Problems") + 1], "Drills", file);
    const dir = path.dirname(file);
    const pathLink = links.find((l) => l.text === "Path").href;
    assert.equal(
      path.normalize(path.join(dir, pathLink)),
      path.normalize("Learn/Path/"),
      `${file} links to the Path`,
    );
    const drills = links.find((l) => l.text === "Drills").href;
    assert.equal(
      path.normalize(path.join(dir, drills)),
      path.normalize("Learn/Drills/"),
      `${file} links to the Drills`,
    );
  }
});
