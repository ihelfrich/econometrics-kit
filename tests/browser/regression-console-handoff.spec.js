import { expect, test } from "@playwright/test";

test("current regression choices open as a runnable Console project and the lab stays intact", async ({
  page,
}) => {
  await page.goto("/Labs/Regression/");
  await page.locator("#parameter-beta").fill("2.5");
  await page.locator("#robust-covariance").check();
  await expect(page.locator("#lab-console-summary")).toContainText(
    "HC1 robust standard errors",
  );
  const popupPromise = page.waitForEvent("popup");
  await page.locator("#open-lab-console").click();
  const consolePage = await popupPromise;
  await expect(consolePage.locator("#console-project-arrival")).toBeVisible();
  await expect(consolePage.locator("#console-source")).toHaveValue(
    /beta=2\.5[\s\S]*clear asdouble[\s\S]*vce\(robust\)/,
  );
  await consolePage.locator("#console-project-next").click();
  await expect(consolePage.locator("#console-output")).toContainText(
    "(results adjusted are active now)",
    { timeout: 30000 },
  );
  await expect(page.locator("#parameter-beta")).toHaveValue("2.5");
  await expect(page.locator("#robust-covariance")).toBeChecked();
  await expect(page.locator("#coefficient-comparison")).toContainText("2.637");
  if (page.viewportSize().width <= 600) {
    const cards = page.locator(
      "#coefficient-comparison .model-comparison-card",
    );
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(1)).toContainText("Residual df");
    await expect(cards.nth(1)).toContainText("97");
    await expect(page.locator("#coefficient-comparison table")).toBeHidden();
  } else {
    await expect(page.locator("#coefficient-comparison table")).toBeVisible();
  }
  await expect(page.locator("#lab-console-status")).toContainText(
    "this lab stays open",
  );
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#download-lab-project").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("regression-lab-console.zip");
  await expect(page.locator("#lab-console-status")).toContainText(
    "Open the ZIP in Console",
  );
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    await page.evaluate(() => document.documentElement.clientWidth),
  );
});
