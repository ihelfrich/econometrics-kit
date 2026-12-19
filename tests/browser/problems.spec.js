import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const STARTER = "study-first-model";

test("the Problems page lists the sets with their problems and no empty headings", async ({
  page,
}) => {
  await page.goto("/Learn/Problems/");
  await expect(page.locator("h1")).toHaveText("Console problems");
  await expect(page.locator("#problems-summary")).toContainText("problem");
  const sets = page.locator(".problem-set");
  expect(await sets.count()).toBeGreaterThan(0);
  for (const set of await sets.all())
    expect(await set.locator(".problem-card").count()).toBeGreaterThan(0);
  const card = page.locator(".problem-card", {
    has: page.locator(`a[href$="?problem=${STARTER}"]`),
  });
  await expect(card).toContainText("Study hours and exam scores");
  await expect(card).toContainText("Introductory");
  await expect(card).toContainText("3 parts");
  await expect(card).toContainText("Not started");
  await expect(
    page.locator('nav[aria-label="Main navigation"] a', {
      hasText: "Problems",
    }),
  ).toHaveAttribute("aria-current", "page");
  const audit = await new AxeBuilder({ page }).analyze();
  expect(audit.violations).toEqual([]);
});

test("a problem opens in the Console, checks a part and marks an answer", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/Learn/Problems/");
  await page.locator(`a[href$="?problem=${STARTER}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/Console/\\?problem=${STARTER}`));
  await expect(page.locator("#console-status")).toContainText("Ready.");

  // The panel and the starter do-file.
  const panel = page.locator("#console-problem");
  await expect(panel).toBeVisible();
  await expect(panel.locator("h2")).toHaveText("Study hours and exam scores");
  await expect(page.locator("#console-source")).toHaveValue(
    /Part a: what is in memory\?/,
  );
  await expect(panel.locator(".problem-step")).toHaveCount(3);
  await expect(panel.locator('[aria-current="step"]')).toContainText(
    "Describe the data",
  );

  // Nothing has been run yet, so the check says what is missing.
  await panel.getByRole("button", { name: "Check this part" }).click();
  await expect(
    panel.locator(".problem-checks .is-failed").first(),
  ).toBeVisible();
  await expect(panel.locator(".problem-actions + [role=status]")).toContainText(
    "did not pass",
  );

  // Hints come one at a time.
  const hint = panel.getByRole("button", { name: /Show hint 1 of 2/ });
  await hint.click();
  await expect(panel.locator(".problem-hints li")).toHaveCount(1);
  await panel.getByRole("button", { name: /Show hint 2 of 2/ }).click();
  await expect(panel.locator(".problem-hints li")).toHaveCount(2);
  await expect(
    panel.getByRole("button", { name: "All hints shown" }),
  ).toBeDisabled();

  // Insert the worked solution, run just that, and check the part.
  await panel.getByText("Show worked solution").click();
  await expect(panel.locator(".problem-solution pre")).toContainText(
    "summarize hours attendance score",
  );
  await panel
    .getByRole("button", { name: "Insert this solution into the editor" })
    .click();
  // Part a's own lines become the solution; part b's blanks stay.
  const source = page.locator("#console-source");
  await expect(source).toHaveValue(
    /\* Part a:[^\n]*\nsysuse study, clear\nsummarize hours attendance score\n\n\* Part b:/,
  );
  await expect(source).not.toHaveValue(/\* Part a:[^\n]*\n____/);
  await expect(source).toHaveValue(/\* Part b:[^\n]*\n____/);
  await page.locator("#console-run-selection").click();
  await expect(page.locator("#console-status")).toContainText(
    /Ran \d+ command/,
  );
  await panel.getByRole("button", { name: "Check this part" }).click();
  await expect(panel.locator(".problem-actions + [role=status]")).toContainText(
    "Every check for part a passed",
  );
  await expect(panel.locator(".problem-checks .is-passed")).toHaveCount(2);

  // A wrong number gets feedback that names the mistake; the right one passes.
  const answer = panel.getByLabel(
    "How many students have a recorded exam score?",
  );
  await answer.fill("24");
  await panel.getByRole("button", { name: "Check answer" }).click();
  await expect(panel.locator(".problem-question [role=status]")).toContainText(
    "24 is the number of rows in memory",
  );
  await answer.fill("seven");
  await panel.getByRole("button", { name: "Check answer" }).click();
  await expect(panel.locator(".problem-question [role=status]")).toContainText(
    "Enter a number",
  );
  await answer.fill("23");
  await panel.getByRole("button", { name: "Check answer" }).click();
  await expect(panel.locator(".problem-question [role=status]")).toContainText(
    "Correct.",
  );
  await expect(panel.locator(".problem-progress")).toHaveText(
    "1 of 3 parts done",
  );
  await expect(
    panel.locator(".problem-step", { hasText: "Describe the data" }),
  ).toContainText("(done)");

  // The panel passes an accessibility audit, and nothing spills sideways.
  const audit = await new AxeBuilder({ page })
    .include("#console-problem")
    .analyze();
  expect(audit.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  // Progress is kept, and the starter is not loaded over the student's work.
  await page.goto(`/Console/?problem=${STARTER}`);
  await expect(page.locator("#console-status")).toContainText("Ready.");
  await expect(page.locator("#console-problem .problem-progress")).toHaveText(
    "1 of 3 parts done",
  );
  await expect(
    page.locator('#console-problem [aria-current="step"]'),
  ).toContainText("Count the complete cases");
  await expect(page.locator("#console-source")).toHaveValue(
    /\* Part a:[^\n]*\nsysuse study, clear\nsummarize hours attendance score/,
  );
  await page.goto("/Learn/Problems/");
  await expect(
    page.locator(".problem-card", { hasText: "Study hours" }),
  ).toContainText("1 of 3 parts done");
  expect(errors).toEqual([]);
});

test("the Console without a problem has no problem panel", async ({ page }) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toContainText("Ready.");
  await expect(page.locator("#console-problem")).toBeHidden();
});

test("an unknown problem says so and links to the list", async ({ page }) => {
  await page.goto("/Console/?problem=no-such-problem");
  const panel = page.locator("#console-problem");
  await expect(panel).toContainText("No problem has the id");
  await expect(panel.getByRole("link", { name: /Choose one/ })).toHaveAttribute(
    "href",
    "../Learn/Problems/",
  );
});
