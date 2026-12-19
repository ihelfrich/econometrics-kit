import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drillSetById } from "../../src/drills/index.js";
import { interleave, makeItem } from "../../src/drills/engine.js";
import { fixed } from "../../src/drills/generate.js";

// Each of these sets opens from its own address and marks a right answer.
// The page draws its sequence from the seed in the URL, so the test works
// out which item comes first with the same code.
const IDS = [
  "paired-independent",
  "logs-levels",
  "reference-category",
  "intercept-range",
  "read-output",
  "licensed-claim",
];

const firstItem = (setId, seed) => {
  const set = drillSetById(setId);
  const [entry] = interleave([set], seed, 200);
  return makeItem(set, entry.itemIndex, entry.seed);
};

for (const id of IDS)
  test(`the ${id} drills open and mark a right answer`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const item = firstItem(id, 1);
    await page.goto(`/Learn/Drills/?set=${id}&seed=1`);
    const practice = page.locator("#drill-practice");
    await expect(practice.locator("h2")).toHaveText(drillSetById(id).title);
    await expect(practice.locator(".drill-prompt")).toHaveText(item.prompt);
    if (item.display?.kind === "output")
      await expect(practice.locator(".drill-output")).toHaveText(
        item.display.text,
      );
    if (item.display?.kind === "table")
      await expect(practice.locator(".drill-table tbody tr")).toHaveCount(
        item.display.rows.length,
      );
    if (item.kind === "choice")
      await practice
        .locator(`.drill-choice[data-index="${item.correct}"] input`)
        .check();
    else
      await practice
        .getByLabel("Your answer")
        .fill(fixed(item.answer, item.decimals ?? 2));
    await practice.getByRole("button", { name: "Check" }).click();
    await expect(practice.locator(".drill-feedback")).toContainText("Right.");
    // The page shows its own "Right." in place of a leading "Right:".
    await expect(practice.locator(".drill-feedback")).toContainText(
      item.feedback.correct
        .replace(/^Right[.:]\s*/, "")
        .replace(/^[a-z]/, (c) => c.toUpperCase()),
    );
    await expect(practice.locator(".drill-explain")).toContainText(
      item.explanation,
    );
    await expect(practice.locator(".drill-tally")).toHaveText("1 try, 1 right");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    const audit = await new AxeBuilder({ page })
      .include("#drill-practice")
      .analyze();
    expect(audit.violations).toEqual([]);
    expect(errors).toEqual([]);
  });

test("counting each unit twice gets its own message", async ({ page }) => {
  let seed = 1;
  while (firstItem("paired-independent", seed).itemId !== "df-paired")
    seed += 1;
  const item = firstItem("paired-independent", seed);
  const slip = item.feedback.mistakes.find((m) => /twice/.test(m.message));
  await page.goto(`/Learn/Drills/?set=paired-independent&seed=${seed}`);
  const practice = page.locator("#drill-practice");
  await practice.getByLabel("Your answer").fill(fixed(slip.value, 0));
  await practice.getByRole("button", { name: "Check" }).click();
  await expect(practice.locator(".drill-feedback")).toContainText("Not quite.");
  await expect(practice.locator(".drill-feedback")).toContainText(slip.message);
  await expect(practice.locator(".drill-answer-text")).toContainText(
    fixed(item.answer, 0),
  );
});

test("table displays read as tables and pass an audit", async ({ page }) => {
  for (const id of ["paired-independent", "read-output"]) {
    let seed = 1;
    while (firstItem(id, seed).display?.kind !== "table") seed += 1;
    const item = firstItem(id, seed);
    await page.goto(`/Learn/Drills/?set=${id}&seed=${seed}`);
    const table = page.locator("#drill-practice .drill-table");
    await expect(table.locator("th")).toHaveText(item.display.columns);
    await expect(table.locator("tbody tr")).toHaveCount(
      item.display.rows.length,
    );
    const audit = await new AxeBuilder({ page })
      .include("#drill-practice")
      .analyze();
    expect(audit.violations).toEqual([]);
  }
});
