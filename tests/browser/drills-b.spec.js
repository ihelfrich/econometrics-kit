import { test, expect } from "@playwright/test";
import { drillSetById } from "../../src/drills/index.js";
import { interleave, makeItem } from "../../src/drills/engine.js";
import { fixed } from "../../src/drills/generate.js";

// Each set opens from its URL at seed 1 and takes one right answer. The
// first item comes from the same seeded sequence the page draws.
const firstItem = (setId, seed) => {
  const set = drillSetById(setId);
  const [entry] = interleave([set], seed, 200);
  return makeItem(set, entry.itemIndex, entry.seed);
};

const SETS = [
  "ovb-sign",
  "threat-names",
  "design-choice",
  "inference-unit",
  "time-series",
  "theory",
];

for (const id of SETS) {
  test(`the ${id} set opens at seed 1 and marks a right answer`, async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const set = drillSetById(id);
    const item = firstItem(id, 1);
    await page.goto(`/Learn/Drills/?set=${id}&seed=1`);
    const practice = page.locator("#drill-practice");
    await expect(practice.locator("h2")).toHaveText(set.title);
    await expect(practice.locator(".drill-prompt")).toHaveText(item.prompt);
    if (item.kind === "number") {
      await practice
        .getByLabel("Your answer")
        .fill(fixed(item.answer, item.decimals ?? 2));
    } else {
      await practice
        .locator(`.drill-choice[data-index="${item.correct}"] input`)
        .check();
    }
    await practice.getByRole("button", { name: "Check" }).click();
    await expect(practice.locator(".drill-feedback")).toContainText("Right.");
    await expect(practice.locator(".drill-explain")).toContainText(
      item.explanation,
    );
    expect(errors).toEqual([]);
  });
}
