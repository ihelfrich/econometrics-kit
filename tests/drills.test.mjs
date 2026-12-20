import test from "node:test";
import assert from "node:assert/strict";
import { DRILL_SETS, drillSetById } from "../src/drills/index.js";
import { drillItemErrors, drillSetErrors } from "../src/drills/schema.js";
import {
  answerText,
  grade,
  interleave,
  makeItem,
} from "../src/drills/engine.js";
import {
  fakeRegressOutput,
  fixed,
  keepMistakes,
  shuffleChoices,
  softwareNumber,
} from "../src/drills/generate.js";
import { seededRandom } from "../src/labs/regression-model.js";

// Every set and every generator in it is held to the same contract, so a set
// written later is tested here without a test of its own.

const IDS = [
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
  "cluster-power",
  "many-tests",
  "survey-weights",
  "control-roles",
];
const SEEDS = 300;

test("the registry holds exactly the eighteen sets", () => {
  assert.deepEqual(DRILL_SETS.map((s) => s.id).sort(), [...IDS].sort());
  for (const id of IDS) assert.equal(drillSetById(id)?.id, id);
  assert.equal(drillSetById("no-such-set"), null);
});

/** Text fields of an item, so that NaN or undefined in a template shows up. */
const texts = (item) =>
  [
    item.prompt,
    item.explanation,
    item.tool,
    item.unit,
    item.display?.text,
    ...(item.display?.columns ?? []),
    ...(item.display?.rows ?? []).flat().map(String),
    ...(item.choices ?? []),
    item.feedback.correct,
    item.feedback.default,
    ...Object.values(item.feedback.choices ?? {}),
    ...(item.feedback.mistakes ?? []).map((m) => m.message),
  ].filter((t) => t !== undefined);

for (const set of DRILL_SETS)
  test(`drill set "${set.id}" holds together`, () => {
    assert.deepEqual(drillSetErrors(set), []);
    set.items.forEach((generator, index) => {
      for (let n = 0; n < SEEDS; n += 1) {
        const seed = (n * 2654435761 + 17) >>> 0;
        const item = makeItem(set, index, seed);
        const where = `${set.id}/${generator.id} seed ${seed}`;
        assert.deepEqual(drillItemErrors(item), [], where);
        for (const text of texts(item))
          assert.doesNotMatch(text, /NaN|undefined|Infinity|\[object/, where);
        // The same seed gives the same item.
        assert.deepEqual(
          JSON.stringify(makeItem(set, index, seed)),
          JSON.stringify(item),
          `${where}: not reproducible`,
        );
        if (item.kind === "choice") {
          assert.equal(new Set(item.choices).size, item.choices.length, where);
          assert.equal(grade(item, item.correct).correct, true, where);
          assert.equal(grade(item, String(item.correct)).correct, true, where);
          item.choices.forEach((_, i) => {
            if (i === item.correct) return;
            const verdict = grade(item, i);
            assert.equal(verdict.correct, false, `${where}: choice ${i}`);
            assert.ok(
              item.feedback.choices?.[i],
              `${where}: wrong choice ${i} has no feedback`,
            );
            assert.equal(verdict.message, item.feedback.choices[i], where);
          });
          assert.equal(grade(item, null).correct, false);
        } else {
          const d = item.decimals ?? 2;
          assert.ok(Number.isFinite(item.answer), where);
          assert.equal(
            grade(item, fixed(item.answer, d)).correct,
            true,
            `${where}: ${fixed(item.answer, d)} for ${item.answer}`,
          );
          assert.equal(grade(item, answerText(item)).correct, true, where);
          for (const mistake of item.feedback.mistakes ?? []) {
            assert.ok(Number.isFinite(mistake.value), where);
            const verdict = grade(item, fixed(mistake.value, d));
            assert.equal(verdict.correct, false, `${where}: ${mistake.value}`);
            assert.equal(verdict.message, mistake.message, where);
          }
          const far = item.answer + Math.max(1, Math.abs(item.answer)) * 3 + 7;
          assert.equal(grade(item, fixed(far, d)).correct, false, where);
          assert.equal(grade(item, "1/2").correct, false);
          assert.equal(grade(item, "").correct, false);
        }
      }
    });
  });

test("interleaving mixes sets and never repeats an item back to back", () => {
  for (let seed = 1; seed <= 60; seed += 1) {
    const count = 40;
    const groups = [
      DRILL_SETS,
      [drillSetById("sd-se"), drillSetById("odds-probability")],
      [drillSetById("sd-se")],
      [drillSetById("theory"), drillSetById("sd-se")],
    ];
    for (const sets of groups) {
      const sequence = interleave(sets, seed, count);
      assert.equal(sequence.length, count);
      assert.deepEqual(interleave(sets, seed, count), sequence);
      const ids = new Set(sets.map((s) => s.id));
      for (const [i, entry] of sequence.entries()) {
        assert.ok(ids.has(entry.setId));
        const set = drillSetById(entry.setId);
        assert.ok(set.items[entry.itemIndex], "item index in range");
        assert.ok(Number.isInteger(entry.seed) && entry.seed >= 0);
        if (i === 0) continue;
        const before = sequence[i - 1];
        assert.ok(
          before.setId !== entry.setId || before.itemIndex !== entry.itemIndex,
          `seed ${seed}: the same item twice in a row at ${i}`,
        );
        if (sets.length > 1)
          assert.notEqual(before.setId, entry.setId, "neighbours share a set");
      }
      // Each set's generators all appear before any repeats.
      if (sets.length === 1) {
        const first = sequence.slice(0, sets[0].items.length);
        assert.equal(
          new Set(first.map((e) => e.itemIndex)).size,
          sets[0].items.length,
        );
      }
    }
  }
  assert.deepEqual(interleave([], 1, 5), []);
});

test("grading reads numbers the way people type them", () => {
  const item = {
    kind: "number",
    answer: 1234.5,
    decimals: 1,
    feedback: {
      correct: "Right.",
      default: "No.",
      mistakes: [{ value: 12.3, message: "Slip." }],
    },
  };
  for (const typed of ["1234.5", "1,234.5", " 1234.50 ", "$1234.5", "1234.5%"])
    assert.equal(grade(item, typed).correct, true, typed);
  assert.equal(grade(item, "1234.6").correct, false);
  assert.equal(grade(item, "12.3").message, "Slip.");
  assert.equal(grade(item, "twelve").correct, false);
});

test("software output agrees with itself", () => {
  const { text, rows } = fakeRegressOutput({
    depvar: "lwage",
    coefficients: [
      { name: "education", b: 0.1013251, se: 0.0069415 },
      { name: "_cons", b: 0.8712121, se: 0.1023456 },
    ],
    n: 586,
    r2: 0.2882,
    rmse: 0.43722,
  });
  assert.match(text, /Number of obs\s+=\s+586/);
  assert.match(text, /F\(1, 584\)/);
  assert.match(text, /education \|\s+\.1013251\s+\.0069415\s+14\.60\s+0\.000/);
  assert.ok(Math.abs(rows[0].t - 0.1013251 / 0.0069415) < 1e-12);
  assert.ok(rows[0].lo < rows[0].b && rows[0].b < rows[0].hi);
  assert.ok(
    Math.abs((rows[0].hi - rows[0].b) / rows[0].se - 1.964) < 0.001,
    "the 95% interval uses t with n - k - 1 degrees of freedom",
  );
  const robust = fakeRegressOutput({
    depvar: "y",
    coefficients: [
      { name: "x", b: 2, se: 1 },
      { name: "_cons", b: 1, se: 1 },
    ],
    n: 30,
    robust: true,
  });
  assert.match(robust.text, /^Linear regression/);
  assert.match(robust.text, /Robust/);
  for (const line of text.split("\n")) assert.ok(line.length <= 78, line);
  assert.equal(softwareNumber(0.1013251), ".1013251");
  assert.equal(softwareNumber(-0.5), "-.5");
  assert.equal(softwareNumber(1234.5), "1234.5");
  assert.equal(softwareNumber(0), "0");
});

test("helpers: shuffled choices keep their feedback, mistakes stay apart", () => {
  const rng = seededRandom(5);
  for (let i = 0; i < 50; i += 1) {
    const shuffled = shuffleChoices(["a", "b", "c", "d"], 2, rng, {
      0: "not a",
      1: "not b",
      3: "not d",
    });
    assert.equal(shuffled.choices[shuffled.correct], "c");
    for (const [index, message] of Object.entries(shuffled.feedback))
      assert.equal(message, `not ${shuffled.choices[index]}`);
    assert.equal(shuffled.feedback[shuffled.correct], undefined);
  }
  const kept = keepMistakes(
    1,
    [
      { value: 1.004, message: "too close to the answer" },
      { value: 2, message: "kept" },
      { value: 2.005, message: "too close to another mistake" },
      { value: NaN, message: "not a number" },
    ],
    2,
  );
  assert.deepEqual(
    kept.map((m) => m.message),
    ["kept"],
  );
});
