import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function openControls(page) {
  const disclosure = page.locator("#iv-controls-disclosure");
  if ((await disclosure.getAttribute("open")) === null)
    await disclosure.locator(":scope > summary").click();
}

test("current IV sample, candidate and covariance open as a runnable Console project", async ({
  page,
}) => {
  await page.goto("/Labs/IV/");
  await openControls(page);
  await page.locator("#iv-scenario").selectOption("weak");
  await page.locator("#iv-tab-uncertainty").click();
  await page.locator("#iv-candidate").fill("1.3");
  await expect(page.locator("#iv-console-summary")).toContainText(
    "candidate b = 1.300",
  );
  const popupPromise = page.waitForEvent("popup");
  await page.locator("#open-iv-console").click();
  const consolePage = await popupPromise;
  await expect(consolePage.locator("#console-project-arrival")).toBeVisible();
  await expect(consolePage.locator("#console-source")).toHaveValue(
    /clear asdouble[\s\S]*pi=0\.06[\s\S]*ivregress 2sls y \(x = z\), small[\s\S]*ar_outcome = y - \(1\.3\)\*x/,
  );
  await consolePage.locator("#console-project-next").click();
  await expect(consolePage.locator("#console-output")).toContainText(
    "generate double ar_outcome = y - (1.3)*x",
    { timeout: 30000 },
  );
  await expect(consolePage.locator("#console-output")).not.toContainText(
    "r(198)",
  );
  await expect(consolePage.locator("#console-output")).toContainText(
    "F(1, 298)",
  );
  await expect(page.locator("#iv-scenario")).toHaveValue("weak");
  await expect(page.locator("#iv-candidate")).toHaveValue("1.3");
  await expect(page.locator("#iv-set")).toHaveText("All real values");
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#download-iv-project").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("econometrics-kit-iv-console.zip");
  await expect(page.locator("#iv-console-status")).toContainText(
    "Open the ZIP in Console",
  );
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    await page.evaluate(() => document.documentElement.clientWidth),
  );
});

test("invalid candidate blocks project transfer and the bridge names an exclusion failure", async ({
  page,
}) => {
  await page.goto("/Labs/IV/");
  await page.locator("#iv-tab-uncertainty").click();
  await page.locator("#iv-candidate").fill("");
  await expect(page.locator("#open-iv-console")).toBeDisabled();
  await expect(page.locator("#download-iv-project")).toBeDisabled();
  await page.locator("#iv-candidate").fill("1");
  await openControls(page);
  await page.locator("#iv-scenario").selectOption("invalid");
  await expect(page.locator("#iv-console-summary")).toContainText(
    "no valid-instrument causal interpretation",
  );
  await expect(page.locator("#open-iv-console")).toBeEnabled();
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
});

test("the IV project remains downloadable from a cached lab while offline", async ({
  page,
  context,
}) => {
  await page.goto("/Labs/IV/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#download-iv-project")).toBeEnabled();
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#download-iv-project").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("econometrics-kit-iv-console.zip");
  await expect(page.locator("#iv-console-status")).toContainText(
    "Open the ZIP in Console",
  );
  await context.setOffline(false);
});
