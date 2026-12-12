import { expect, test } from "@playwright/test";

const wordmarkRoutes = [
  "/",
  "/Learn/",
  "/Console/",
  "/Labs/",
  "/Labs/IV/",
  "/Labs/Inference/",
  "/Labs/Data/",
  "/Labs/Regression/",
  "/Labs/Project/",
  "/MethodLab/",
  "/ScriptLibrary/builder.html",
  "/CodeLibrary/",
];

test("the Econometrics Kit mark and accessible wordmark are consistent across the main tools", async ({
  page,
}) => {
  for (const route of wordmarkRoutes) {
    await page.goto(route);
    const wordmark = page.locator(".wordmark");
    await expect(wordmark, route).toHaveAccessibleName("Econometrics Kit");
    const mark = wordmark.locator("img.brand-symbol");
    await expect(mark, route).toBeVisible();
    expect(
      await mark.evaluate((image) => image.complete && image.naturalWidth > 0),
      route,
    ).toBe(true);
  }
});

test("the legacy content-library navigation carries the new name and mark", async ({
  page,
}) => {
  await page.goto("/Workspace/");
  const brand = page.locator(".brand");
  await expect(brand).toHaveText("Econometrics Kit");
  expect(
    await brand.evaluate(
      (element) => getComputedStyle(element, "::before").backgroundImage,
    ),
  ).toContain("econometrics-kit-mark.svg");
});
