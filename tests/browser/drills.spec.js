import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drillSetById } from "../../src/drills/index.js";
import { interleave, makeItem } from "../../src/drills/engine.js";
import { fixed } from "../../src/drills/generate.js";

// The page draws its sequence from the seed in the URL, so the test can
// work out which item comes first with the same code.
const firstItem = (setId, seed) => {
  const set = drillSetById(setId);
  const [entry] = interleave([set], seed, 200);
  return makeItem(set, entry.itemIndex, entry.seed);
};
const seedWhere = (setId, wanted) => {
  for (let seed = 1; seed < 5000; seed += 1)
    if (wanted(firstItem(setId, seed))) return seed;
  throw new Error(`no seed found for ${setId}`);
};

test("the Drills page lists the sets by stage and passes an audit", async ({
  page,
}) => {
  await page.goto("/Learn/Drills/");
  await expect(page.locator("h1")).toHaveText("Drills");
  await expect(
    page.locator('nav[aria-label="Main navigation"] a', { hasText: "Drills" }),
  ).toHaveAttribute("aria-current", "page");
  const navTexts = await page
    .locator('nav[aria-label="Main navigation"] a')
    .allTextContents();
  expect(navTexts.map((t) => t.trim())).toEqual([
    "Path",
    "Practice",
    "Console",
    "Problems",
    "Drills",
    "Worksheets",
    "Analysis labs",
    "Reference",
    "Saved work",
  ]);
  await expect(page.locator(".drill-set-card")).toHaveCount(14);
  await expect(
    page.locator(".drill-stage h3", { hasText: "Stage 1: Variation" }),
  ).toBeVisible();
  const card = page.locator('.drill-set-card[data-set="sd-se"]');
  await expect(card).toContainText("Standard deviation or standard error");
  await expect(card).toContainText("Not tried yet");
  await expect(page.locator("#drill-practice")).toBeHidden();
  const audit = await new AxeBuilder({ page }).analyze();
  expect(audit.violations).toEqual([]);
});

test("a right answer is marked and counted", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const seed = seedWhere("odds-probability", (item) => item.kind === "number");
  const item = firstItem("odds-probability", seed);
  await page.goto(`/Learn/Drills/?set=odds-probability&seed=${seed}`);
  const practice = page.locator("#drill-practice");
  await expect(practice.locator("h2")).toHaveText(
    "Odds, probabilities and logit effects",
  );
  await expect(practice.locator(".drill-prompt")).toHaveText(item.prompt);
  await expect(practice.locator(".drill-tally")).toHaveText("Not tried yet");
  await practice
    .getByLabel("Your answer")
    .fill(fixed(item.answer, item.decimals ?? 2));
  await practice.getByRole("button", { name: "Check" }).click();
  await expect(practice.locator(".drill-feedback")).toContainText("Right.");
  await expect(practice.locator(".drill-explain")).toContainText(
    item.explanation,
  );
  await expect(practice.locator(".drill-tally")).toHaveText("1 try, 1 right");
  await expect(practice.locator(".drill-explain")).not.toContainText("null");
  await expect(practice.getByRole("button", { name: "Next" })).toBeFocused();
  await expect(
    page.locator(
      '.drill-set-card[data-set="odds-probability"] .drill-set-tally',
    ),
  ).toHaveText("1 try, 1 right");
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("ek-drills-v1")),
  );
  expect(stored).toEqual({
    sets: { "odds-probability": { attempts: 1, correct: 1, streak: 1 } },
  });

  // Another like this: the same kind of item with new numbers.
  await practice.getByRole("button", { name: "Another like this" }).click();
  await expect(practice.locator(".drill-feedback")).toHaveText("");
  await expect(practice.getByLabel("Your answer")).toBeEnabled();
  await expect(practice.getByLabel("Your answer")).toHaveValue("");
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

test("a wrong answer gets the feedback written for that slip", async ({
  page,
}) => {
  // The classic slip: a probability multiplied by an odds ratio.
  const seed = seedWhere(
    "odds-probability",
    (item) =>
      item.itemId === "odds-ratio-baseline" &&
      item.feedback.mistakes.some((m) =>
        /multiplies the probability/.test(m.message),
      ),
  );
  const item = firstItem("odds-probability", seed);
  const slip = item.feedback.mistakes.find((m) =>
    /multiplies the probability/.test(m.message),
  );
  await page.goto(`/Learn/Drills/?set=odds-probability&seed=${seed}`);
  const practice = page.locator("#drill-practice");
  await expect(practice.locator(".drill-unit")).toHaveText("%");
  await practice.getByLabel("Your answer").fill(fixed(slip.value, 1));
  await practice.getByRole("button", { name: "Check" }).click();
  await expect(practice.locator(".drill-feedback")).toContainText("Not quite.");
  await expect(practice.locator(".drill-feedback")).toContainText(slip.message);
  await expect(practice.locator(".drill-answer-text")).toContainText(
    `${fixed(item.answer, 1)}%`,
  );
  await expect(practice.locator(".drill-tally")).toHaveText("1 try, 0 right");
  await expect(practice.locator(".drill-explain")).not.toContainText("null");

  // A wrong choice, picked from the keyboard, gets that choice's note.
  const choiceSeed = seedWhere("sd-se", (it) => it.kind === "choice");
  const choiceItem = firstItem("sd-se", choiceSeed);
  const wrong = choiceItem.correct === 0 ? 1 : 0;
  await page.goto(`/Learn/Drills/?set=sd-se&seed=${choiceSeed}`);
  await page.locator(".drill-prompt").click();
  await page.keyboard.press(String(wrong + 1));
  await expect(
    page.locator(`.drill-choice[data-index="${wrong}"] input`),
  ).toBeChecked();
  await page.keyboard.press("Enter");
  await expect(page.locator(".drill-feedback")).toContainText(
    choiceItem.feedback.choices[wrong],
  );
  await expect(
    page.locator(`.drill-choice[data-index="${choiceItem.correct}"]`),
  ).toHaveClass(/is-answer/);
  await expect(
    page.locator(`.drill-choice[data-index="${wrong}"]`),
  ).toHaveClass(/is-wrong/);
  await expect(page.locator(".drill-choice input").first()).toBeDisabled();
});

test("interleave mode mixes the ticked sets", async ({ page }) => {
  await page.goto("/Learn/Drills/");
  await page
    .getByRole("button", { name: "Interleave the ticked sets" })
    .click();
  await expect(page.locator("#drill-mix-status")).toContainText(
    "Tick at least two",
  );
  await page
    .locator('.drill-set-card[data-set="sd-se"]')
    .getByLabel("Include in a mix")
    .check();
  await page
    .locator('.drill-set-card[data-set="odds-probability"]')
    .getByLabel("Include in a mix")
    .check();
  await page
    .getByRole("button", { name: "Interleave the ticked sets" })
    .click();
  const practice = page.locator("#drill-practice");
  await expect(practice.locator("h2")).toHaveText("A mix of 2 sets");
  await expect(practice.locator("h2")).toBeFocused();
  await expect(page).toHaveURL(
    /mix=sd-se%2Codds-probability|mix=sd-se,odds-probability/,
  );
  const titles = [
    "This item: Standard deviation or standard error",
    "This item: Odds, probabilities and logit effects",
  ];
  const seen = [];
  for (let n = 0; n < 6; n += 1) {
    const from = (await practice.locator(".drill-from").textContent()).trim();
    expect(titles).toContain(from);
    if (seen.length) expect(from).not.toBe(seen.at(-1));
    seen.push(from);
    // Answer anything, then move on.
    const radio = practice.locator(".drill-choice input").first();
    if (await radio.count()) await radio.check();
    else await practice.getByLabel("Your answer").fill("0");
    await practice.getByRole("button", { name: "Check" }).click();
    await expect(practice.locator(".drill-feedback")).toContainText(
      /Right\.|Not quite\./,
    );
    await practice.getByRole("button", { name: "Next" }).click();
  }
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("ek-drills-v1")),
  );
  expect(
    stored.sets["sd-se"].attempts + stored.sets["odds-probability"].attempts,
  ).toBe(6);
});

test("an unknown set says so", async ({ page }) => {
  await page.goto("/Learn/Drills/?set=no-such-set");
  await expect(page.locator("#drill-mix-status")).toContainText(
    'No drill set has the id "no-such-set"',
  );
  await expect(page.locator("#drill-practice")).toBeHidden();
});
