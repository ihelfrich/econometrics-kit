import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function expectFullWidthBridge(page) {
  const heading = await page.locator(".lab-heading").boundingBox();
  const bridge = await page.locator(".lab-console-bridge").boundingBox();
  expect(bridge.width).toBeGreaterThan(heading.width * 0.95);
  expect(Math.abs(bridge.x - heading.x)).toBeLessThan(3);
}

test("Data lab sends the selected merge and reshape into runnable Console projects", async ({
  page,
}) => {
  await page.goto("/Labs/Data/");
  await expectFullWidthBridge(page);
  await expect(page.locator("#data-console-summary")).toContainText("Merge");
  const mergePopup = page.waitForEvent("popup");
  await page.locator("#open-data-console").click();
  const mergeConsole = await mergePopup;
  await expect(mergeConsole.locator("#console-project-arrival")).toBeVisible();
  await expect(mergeConsole.locator("#console-source")).toHaveValue(
    /merge m:1 customer/,
  );
  await mergeConsole.locator("#console-project-next").click();
  await expect(mergeConsole.locator("#console-output")).toContainText(
    "merge m:1 customer",
    { timeout: 30000 },
  );
  await expect(mergeConsole.locator("#console-output")).not.toContainText(
    "r(198)",
  );
  await page.locator("#mode-reshape").click();
  await expect(page.locator("#data-console-summary")).toContainText("Reshape");
  const reshapePopup = page.waitForEvent("popup");
  await page.locator("#open-data-console").click();
  const reshapeConsole = await reshapePopup;
  await expect(reshapeConsole.locator("#console-source")).toHaveValue(
    /reshape long/,
  );
  await reshapeConsole.locator("#console-project-next").click();
  await expect(reshapeConsole.locator("#console-output")).toContainText(
    "reshape long",
    { timeout: 30000 },
  );
  await expect(page.locator("#mode-reshape")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
});

test("a Data project remains downloadable offline after its project module was cached", async ({
  page,
  context,
}) => {
  await page.goto("/Labs/Data/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  const first = page.waitForEvent("download");
  await page.locator("#download-data-console").click();
  await first;
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  const offline = page.waitForEvent("download");
  await page.locator("#download-data-console").click();
  expect((await offline).suggestedFilename()).toBe(
    "econometrics-kit-data-console.zip",
  );
  await context.setOffline(false);
});

test("Data lab blocks transfer after a failed operation", async ({ page }) => {
  await page.goto("/Labs/Data/");
  await page.locator(".data-experiments > summary").click();
  await page.locator("#merge-duplicate").check();
  await expect(page.locator("#open-data-console")).toBeDisabled();
  await expect(page.locator("#download-data-console")).toBeDisabled();
  await expect(page.locator("#data-console-summary")).toContainText(
    "Resolve the operation error",
  );
});

test("Inference lab sends the selected sample and covariance script to Console", async ({
  page,
}) => {
  await page.goto("/Labs/Inference/");
  await expectFullWidthBridge(page);
  await page.locator("#sample-number").fill("8");
  await page.locator("#sample-number").dispatchEvent("change");
  await expect(page.locator("#inference-console-summary")).toContainText(
    "Sample 8",
  );
  const popup = page.waitForEvent("popup");
  await page.locator("#open-inference-console").click();
  const consolePage = await popup;
  await expect(consolePage.locator("#console-project-arrival")).toBeVisible();
  await expect(consolePage.locator("#console-source")).toHaveValue(
    /sample 8[\s\S]*regress y x, vce\(cluster cluster\)/,
  );
  await consolePage.locator("#console-project-next").click();
  await expect(consolePage.locator("#console-output")).toContainText(
    "regress y x, vce(cluster cluster)",
    { timeout: 30000 },
  );
  await expect(consolePage.locator("#console-output")).not.toContainText(
    "r(198)",
  );
  await expect(page.locator("#sample-number")).toHaveValue("8");
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
});
