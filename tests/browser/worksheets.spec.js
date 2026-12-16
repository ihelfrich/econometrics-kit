import { test, expect } from "@playwright/test";
test("worksheets check answers, explore a trend, and retain notes locally", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/Learn/Worksheets/");
  await expect(page.locator(".sheet")).toHaveCount(5);
  await page.locator("#bias form button").click();
  await expect(page.locator("#bias .feedback")).toContainText(
    "Choose or enter",
  );
  await page.selectOption("#bias-answer", "negative");
  await page.locator("#bias form button").click();
  await expect(page.locator("#bias .feedback")).toContainText("Not quite");
  await page.selectOption("#bias-answer", "lower");
  await page.locator("#bias form button").click();
  await expect(page.locator("#bias .feedback")).toContainText("lower than");
  await page.fill("#did-answer", "0");
  await page.locator("#did form button").click();
  await expect(page.locator("#did .feedback")).toContainText("Not quite");
  await page.fill("#did-answer", "6.0");
  await page.locator("#did form button").click();
  await expect(page.locator("#did .feedback")).toContainText(
    "6 percentage points",
  );
  await page.locator("#comparison-rate").focus();
  await page.keyboard.press("End");
  await expect(page.locator("#explore-output")).toContainText("75%");
  await expect(page.locator("#explore-output")).toContainText(
    "-3 percentage points",
  );
  await page.fill("#rd-answer", "4");
  await page.locator("#rd form button").click();
  await expect(page.locator("#rd .feedback")).toContainText("+4");
  await page.selectOption("#prob-answer", "points");
  await page.locator("#probability form button").click();
  await expect(page.locator("#probability .feedback")).toContainText(
    "8-percentage-point",
  );
  await page.selectOption("#panel-answer", "time-invariant");
  await page.locator("#panel form button").click();
  await expect(page.locator("#panel .feedback")).toContainText(
    "time-invariant",
  );
  await page.fill("#did-note", "Parallel trends");
  await page.reload();
  await expect(page.locator("#did-note")).toHaveValue("Parallel trends");
  expect(errors).toEqual([]);
});
test("storage denial is reported and the page remains usable", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    }),
  );
  await page.goto("/Learn/Worksheets/");
  await expect(page.locator("#storage-status")).toContainText("unavailable");
  await page.fill("#bias-note", "No storage");
  await page.selectOption("#bias-answer", "lower");
  await page.locator("#bias form button").click();
  await expect(page.locator("#bias .feedback")).toContainText("lower than");
});
test("navigation and responsive width", async ({ page }) => {
  await page.goto("/");
  if (await page.locator(".app-nav-menu summary").isVisible()) {
    await page.locator(".app-nav-menu summary").click();
  }
  await expect(
    page.getByRole("link", { name: "Worksheets", exact: true }),
  ).toHaveAttribute("href", "Learn/Worksheets/");
  await page.goto("/Learn/Worksheets/");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "Regression discontinuity" }).click();
  await expect(page).toHaveURL(/#rd$/);
  const consoleLink = page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Console", exact: true });
  await expect(consoleLink).toHaveAttribute("href", "../../Console/");
  await consoleLink.click();
  await expect(page).toHaveURL(/\/Console\/$/);
});
test("feedback follows edits and printing respects worked-answer choices", async ({
  page,
}) => {
  await page.goto("/Learn/Worksheets/");
  await page.selectOption("#bias-answer", "lower");
  await page.locator("#bias form button").click();
  await expect(page.locator("#bias .feedback")).toContainText("lower than");
  await page.selectOption("#bias-answer", "negative");
  await expect(page.locator("#bias .feedback")).toBeEmpty();
  await page.fill("#did-answer", "6");
  await page.locator("#did form button").click();
  await page.fill("#did-answer", "7");
  await expect(page.locator("#did .feedback")).toBeEmpty();
  await page.locator("#rd summary").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#rd details")).toHaveAttribute("open", "");
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await expect(page.locator("#bias details")).not.toHaveAttribute("open", "");
  await expect(page.locator("#bias details p")).toBeHidden();
  await expect(page.locator("#rd details p")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await expect(page.locator("#rd details")).toHaveAttribute("open", "");
});
test("respects reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/Learn/Worksheets/");
  await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
});
