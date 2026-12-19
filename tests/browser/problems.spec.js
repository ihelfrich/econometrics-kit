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

test("a part with a prediction asks for it first and compares it after the check", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/Console/?problem=wage-equation-experience");
  await expect(page.locator("#console-status")).toContainText("Ready.");
  const panel = page.locator("#console-problem");
  const check = panel.getByRole("button", { name: "Check this part" });

  // Check waits for a prediction or a skip.
  const guess = panel.getByLabel(/Before you run the model, guess/);
  await expect(guess).toBeVisible();
  await expect(check).toBeDisabled();
  await panel.getByRole("button", { name: "Commit my prediction" }).click();
  await expect(panel.locator(".problem-predict [role=status]")).toContainText(
    "Enter your guess as a number",
  );
  await guess.fill("8");
  await panel.getByRole("button", { name: "Commit my prediction" }).click();
  await expect(panel.locator(".problem-prediction-note")).toHaveText(
    "Your prediction: 8%. Check the part to see what your data give.",
  );
  await expect(panel.locator(".problem-predict")).toHaveCount(0);
  await expect(check).toBeEnabled();

  // Do the part, check it, and see the guess beside the data.
  await panel.getByText("Show worked solution").click();
  await panel
    .getByRole("button", { name: "Insert this solution into the editor" })
    .click();
  await page.locator("#console-run-selection").click();
  await expect(page.locator("#console-status")).toContainText(
    /Ran \d+ command/,
  );
  await check.click();
  await expect(panel.locator(".problem-actions + [role=status]")).toContainText(
    "Every check for part a passed",
  );
  const result = panel.locator(".problem-prediction-result");
  await expect(result).toContainText("You predicted 8%; your data give 10.8%.");
  await expect(result).toContainText("Because the outcome is ln(wage)");
  await expect(panel.locator(".problem-prediction-note")).toHaveText(
    "Your prediction: 8%.",
  );

  // The prediction is kept, and the comparison comes back on a later visit.
  const kept = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("ek-problems-v1"))[
        "wage-equation-experience"
      ].parts.a,
  );
  expect(kept).toMatchObject({
    checked: true,
    prediction: { response: "8", skipped: false },
  });
  await page.goto("/Console/?problem=wage-equation-experience");
  await expect(page.locator("#console-status")).toContainText("Ready.");
  await panel.locator(".problem-step", { hasText: "Log wage" }).click();
  await expect(panel.locator(".problem-prediction-result")).toContainText(
    "You predicted 8%; your data give 10.8%.",
  );
  const audit = await new AxeBuilder({ page })
    .include("#console-problem")
    .analyze();
  expect(audit.violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("a prediction can be skipped", async ({ page }) => {
  await page.goto("/Console/?problem=omitted-variable-identity");
  await expect(page.locator("#console-status")).toContainText("Ready.");
  const panel = page.locator("#console-problem");
  await panel
    .locator(".problem-step", { hasText: "The long regression" })
    .click();
  await expect(
    panel.getByRole("group", { name: /When union enters the regression/ }),
  ).toBeVisible();
  const check = panel.getByRole("button", { name: "Check this part" });
  await expect(check).toBeDisabled();
  await panel.getByRole("button", { name: "Skip the prediction" }).click();
  await expect(panel.locator(".problem-prediction-note")).toHaveText(
    "You skipped the prediction for this part.",
  );
  await expect(check).toBeEnabled();
});

test("a part without a prediction shows no stray text", async ({ page }) => {
  await page.goto("/Console/?problem=omitted-variable-identity");
  const part = page.locator("#console-problem .problem-part");
  await expect(part.locator("h3")).toContainText("Part a");
  // Part a has no prediction; nothing between the prompt and the actions.
  const text = await part.evaluate((node) =>
    [...node.childNodes]
      .filter((child) => child.nodeType === Node.TEXT_NODE)
      .map((child) => child.textContent.trim())
      .join(""),
  );
  expect(text).toBe("");
});
