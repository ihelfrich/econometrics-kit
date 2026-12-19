// Making, marking and mixing drill items. An item is fixed by its set, the
// position of its generator in the set, and a seed, so a sequence of items
// can be stored or shared as those three numbers.
import { seededRandom } from "../labs/regression-model.js";
import { toleranceOf } from "./schema.js";
import { fixed } from "./generate.js";

/** The item a set's generator makes from a seed, with where it came from. */
export function makeItem(set, itemIndex, seed) {
  const generator = set.items[itemIndex];
  if (!generator) throw new Error(`${set.id} has no item ${itemIndex}`);
  const item = generator.generate(seededRandom(seed >>> 0));
  return {
    ...item,
    setId: set.id,
    itemId: generator.id,
    itemIndex,
    contrast: generator.contrast ?? null,
    seed: seed >>> 0,
  };
}

/** The right answer as a learner would see it written. */
export function answerText(item) {
  if (item.kind === "choice") return item.choices[item.correct];
  const unit = item.unit ? (item.unit === "%" ? "%" : ` ${item.unit}`) : "";
  return `${fixed(item.answer, item.decimals ?? 2)}${unit}`;
}

/** A typed number, forgiving of spaces, thousands commas, $ and a trailing %. */
export function readNumber(input) {
  const text = String(input ?? "")
    .trim()
    .replace(/^\$/, "")
    .replace(/%$/, "")
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .trim();
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/**
 * Mark a response. A choice response is the index of the choice; a number
 * response is the text typed. Listed mistakes are matched before the answer,
 * so a known slip gets its own message.
 */
export function grade(item, response) {
  const feedback = item.feedback;
  if (item.kind === "choice") {
    if (response === null || response === undefined || response === "")
      return {
        correct: false,
        message: "Choose an answer first.",
        empty: true,
      };
    const index = Number(response);
    if (index === item.correct)
      return { correct: true, message: feedback.correct };
    return {
      correct: false,
      message: feedback.choices?.[index] || feedback.default,
    };
  }
  const value = readNumber(response);
  if (value === null)
    return {
      correct: false,
      message:
        "Enter a number written with digits and a decimal point, such as 0.25, not a fraction or a formula.",
      empty: true,
    };
  const tolerance = toleranceOf(item) + 1e-9;
  const mistake = (feedback.mistakes ?? []).find(
    (m) => Math.abs(value - m.value) <= tolerance,
  );
  if (mistake) return { correct: false, message: mistake.message };
  if (Math.abs(value - item.answer) <= tolerance)
    return { correct: true, message: feedback.correct };
  return { correct: false, message: feedback.default };
}

/**
 * A mixed sequence of `count` items from several sets: { setId, itemIndex,
 * seed } each. Every item has a fresh seed; no two neighbours come from the
 * same generator, and when more than one set is given no two neighbours come
 * from the same set. Each set's generators are dealt from a shuffled deck, so
 * all of them turn up before any repeats.
 */
export function interleave(sets, seed, count) {
  const rng = seededRandom(seed >>> 0);
  const usable = sets.filter((set) => set.items.length > 0);
  if (!usable.length) return [];
  const decks = new Map();
  const deal = (set, avoid) => {
    let deck = decks.get(set.id) ?? [];
    if (!deck.length) {
      deck = set.items.map((_, i) => i);
      for (let i = deck.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      // A fresh deck never starts with the item just shown.
      if (deck.length > 1 && deck.at(-1) === avoid)
        [deck[0], deck[deck.length - 1]] = [deck[deck.length - 1], deck[0]];
    }
    const index = deck.pop();
    decks.set(set.id, deck);
    return index;
  };
  const sequence = [];
  let last = null;
  for (let n = 0; n < count; n += 1) {
    const choices =
      usable.length > 1 && last
        ? usable.filter((set) => set.id !== last.setId)
        : usable;
    const set = choices[Math.floor(rng() * choices.length)];
    const itemIndex = deal(set, last?.setId === set.id ? last.itemIndex : -1);
    last = {
      setId: set.id,
      itemIndex,
      seed: Math.floor(rng() * 4294967296),
    };
    sequence.push(last);
  }
  return sequence;
}

/** A seed for a new item, from the page's own randomness. */
export const freshSeed = (avoid) => {
  let seed;
  do seed = Math.floor(Math.random() * 4294967296);
  while (seed === avoid);
  return seed;
};
