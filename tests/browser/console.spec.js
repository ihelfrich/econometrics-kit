import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
import { strFromU8, strToU8, unzipSync } from "fflate";
import { zip } from "../../src/console-zip.js";
import { projectZip } from "../../src/console-project.js";
import { build as buildMap } from "../../src/console-map-model.js";

// Controls that are not needed at first sit in the More menu and in drawers.
async function menu(page, selector) {
  const more = page.locator("#console-more");
  if ((await more.getAttribute("open")) === null)
    await more.locator("summary").click();
  if (selector) await page.locator(selector).click();
}
async function drawer(page, id) {
  const box = page.locator(`#drawer-${id}`);
  if ((await box.getAttribute("open")) === null)
    await box.locator("> summary").click();
}
// A map card shows its fields and actions once its title is selected.
async function openCard(card) {
  if (
    (await card.locator(".map-kind").getAttribute("aria-expanded")) !== "true"
  )
    await card.locator(".map-kind").click();
}
async function addAfter(card, kind) {
  await openCard(card);
  await card.locator(".map-add").selectOption(kind);
}

test("fit-time diagnostic plot links sampled marks to surviving source rows", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 4
generate x = _n
generate y = 2 in 1
replace y = 4 in 2
replace y = 5 in 3
replace y = 8 in 4
regress y x
estimates store initial
gsort -x
replace y = 100 in 2
drop in 1`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    /Ran \d+ commands/,
  );
  await drawer(page, "models");
  const diagnostic = page.locator(".console-model-diagnostics");
  await diagnostic.locator("summary").click();
  const plot = diagnostic.locator(".console-diagnostic-plot");
  await expect(plot.locator("svg circle")).toHaveCount(4);
  await expect(plot.locator(".console-diagnostic-readout")).toContainText(
    "Fit observation 3: fitted 5.700, residual -0.7000. Current observation 1",
  );
  await expect(
    plot.locator(".console-diagnostic-decomposition strong"),
  ).toHaveText(["5.000", "5.700", "-0.7000"]);
  await expect(plot.locator(".console-diagnostic-guide")).toHaveCount(2);
  const plotWidth = Number(
    (await plot.locator("svg").getAttribute("viewBox")).split(" ")[2],
  );
  if (page.viewportSize().width < 500) {
    expect(plotWidth).toBeLessThanOrEqual(390);
    const axisLabel = await plot.locator("svg text").first().boundingBox();
    expect(axisLabel.height).toBeGreaterThanOrEqual(9);
  } else expect(plotWidth).toBe(640);
  await plot.locator("svg circle").nth(1).scrollIntoViewIfNeeded();
  const mark = await plot.locator("svg circle").nth(1).boundingBox();
  await page.mouse.click(mark.x + mark.width + 7, mark.y + mark.height + 7);
  await expect(plot.locator(".console-diagnostic-readout")).toContainText(
    "Fit observation 2: fitted 3.800, residual 0.2000. Current observation 2",
  );
  await expect(
    plot.locator(".console-diagnostic-decomposition strong"),
  ).toHaveText(["4.000", "3.800", "0.2000"]);
  await plot.getByRole("button", { name: "View current row" }).click();
  await expect(page.locator("#browse-where")).toHaveText("Showing browse in 2");
  await plot.locator("svg circle").nth(3).click();
  await expect(plot.locator(".console-diagnostic-readout")).toContainText(
    "The source row is no longer in the current data.",
  );
  await expect(
    plot.getByRole("button", { name: "View current row" }),
  ).toBeHidden();
  await plot.focus();
  await plot.press("ArrowRight");
  await expect(plot.locator(".console-diagnostic-readout")).toContainText(
    "Fit observation 1",
  );
  const download = page.waitForEvent("download");
  await plot.getByRole("button", { name: "Download plotted SVG" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("fit-time-residuals.svg");
  const svg = await fs.readFile(await file.path(), "utf8");
  expect(svg).toContain("Residuals against fitted values");
  expect(svg.match(/<circle/g)).toHaveLength(4);
  expect(svg).toContain("Selected fit observation 1");
  expect(svg.match(/console-diagnostic-guide/g).length).toBeGreaterThan(2);
  expect(svg).not.toContain('aria-hidden="true"');
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(accessibility.violations).toEqual([]);
});

test("panel models expose conditional observation diagnostics with the between-effects limit", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 24
generate id = ceil(_n/4)
generate t = mod(_n-1,4)+1
generate x = t + sin(_n/3) + id/10
generate y = 2 + .5*x + .3*id + .1*cos(_n)
xtset id t
xtreg y x, fe
estimates store fixed
xtreg y x, re
estimates store random
xtreg y x, be
estimates store between`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    /Ran \d+ commands/,
  );
  await drawer(page, "models");
  for (const [name, mode] of [
    ["fixed", "FE"],
    ["random", "RE"],
    ["between", "BE"],
  ]) {
    const card = page.locator(".console-model-card").filter({
      has: page.locator("strong", { hasText: name }),
    });
    const diagnostic = card.locator(".console-model-diagnostics");
    await diagnostic.locator("summary").click();
    await expect(diagnostic.locator("summary")).toContainText(
      `${mode} observation residuals and conditional fitted values`,
    );
    await expect(diagnostic.locator(".console-diagnostic-note")).toContainText(
      "Fitted is xb plus the estimated panel effect (xbu)",
    );
    await expect(
      diagnostic.locator(".console-diagnostic-plot svg circle"),
    ).toHaveCount(24);
    await expect(
      diagnostic.locator(".console-diagnostic-decomposition strong"),
    ).toHaveCount(3);
    if (mode === "BE")
      await expect(
        diagnostic.locator(".console-diagnostic-note"),
      ).toContainText(
        "these dots are source observations, not the group-mean estimation residuals",
      );
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("nonlinear fits expose outcome-scale diagnostics without relabeling the link index", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 30
generate double x = (_n-15)/6
generate yb = mod(_n,3)==0 | (x>0 & mod(_n,5)==0)
generate yc = mod(_n,4)
quietly logit yb x
estimates store logit_fit
quietly probit yb x
estimates store probit_fit
quietly poisson yc x
estimates store poisson_fit`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    /Ran \d+ commands/,
  );
  await drawer(page, "models");
  for (const [name, description, axis] of [
    ["logit_fit", "logistic probability", "Predicted probability"],
    ["probit_fit", "normal-CDF probability", "Predicted probability"],
    ["poisson_fit", "Poisson conditional mean count", "Predicted mean count"],
  ]) {
    const card = page.locator(".console-model-card").filter({
      has: page.locator("strong", { hasText: name }),
    });
    const diagnostic = card.locator(".console-model-diagnostics");
    await diagnostic.locator("summary").click();
    await expect(diagnostic.locator(".console-diagnostic-note")).toContainText(
      description,
    );
    await expect(
      diagnostic.locator("svg text").filter({ hasText: axis }),
    ).toBeVisible();
    await expect(diagnostic.locator("svg circle")).toHaveCount(30);
    await expect(
      diagnostic.locator(".console-diagnostic-decomposition strong"),
    ).toHaveCount(3);
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("Models explains fitted factor and interaction terms after a later rename", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 24
generate double x = _n/4
generate byte g = mod(_n,3)
generate double y = 1 + .6*x + .2*g + sin(_n)
quietly regress y x i.g c.x#i.g
estimates store original
rename x z`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    /Ran \d+ commands/,
  );
  await drawer(page, "models");
  const card = page.locator(".console-model-card").filter({
      has: page.locator("strong", { hasText: "original" }),
    }),
    details = card.locator(".console-model-term-construction"),
    explore = card.getByRole("navigation", { name: "Explore original fit" });
  await expect(explore.getByRole("button")).toHaveCount(4);
  await explore.getByRole("button", { name: "Terms ↓" }).click();
  await expect(details).toHaveAttribute("open", "");
  await expect(details.locator("summary")).toBeFocused();
  await expect(details).toContainText(
    "They do not reconstruct earlier data cleaning",
  );
  await expect(details.locator(".console-model-term-list")).toContainText(
    "an indicator that g equals 1 multiplied by the value of x",
  );
  await expect(
    details.locator(".console-model-term-status.is-base").first(),
  ).toContainText("Reference");
  await details
    .getByRole("searchbox", { name: "Find terms in original" })
    .fill("g equals 1");
  await expect(details.locator(".console-model-term-list > div")).toHaveCount(
    2,
  );
  const preparation = card.locator(".console-model-preparation");
  await explore.getByRole("button", { name: "Preparation ↓" }).click();
  await expect(preparation).toHaveAttribute("open", "");
  await expect(preparation.locator("summary")).toBeFocused();
  await expect(preparation).toContainText("does not prove variable lineage");
  await expect(preparation.locator("li")).toHaveCount(5);
  await expect(preparation.locator("ol")).toContainText(
    "generate double x = _n/4",
  );
  await expect(preparation.locator("ol")).not.toContainText("rename x z");
  await preparation
    .getByRole("searchbox", { name: "Find preparation commands for original" })
    .fill("generate double x");
  await expect(preparation.locator("li")).toHaveCount(1);
  await explore.getByRole("button", { name: "Sample ↓" }).click();
  await expect(card.locator(".console-sample-route")).toHaveAttribute(
    "open",
    "",
  );
  await explore.getByRole("button", { name: "Plot ↓" }).click();
  await expect(card.locator(".console-model-diagnostics")).toHaveAttribute(
    "open",
    "",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.setViewportSize({ width: 320, height: 780 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  for (const button of await explore.getByRole("button").all())
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
});

test("a saved classic Results preference opens the Night results view", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("stataverse:console:scheme", "classic"),
  );
  await page.goto("/Console/");
  await expect(page.locator("#console-window")).toHaveAttribute(
    "data-scheme",
    "night",
  );
  await expect(page.locator("#console-scheme")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#console-scheme")).toHaveText("Night results");
});

test("Results starts the current script and clears the guide after a run", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  const guide = page.locator(".console-empty-state");
  await expect(guide).toBeVisible();
  await expect(guide).toContainText("Export the project");
  const firstRun = page.getByRole("button", { name: "Run current script" });
  await expect(firstRun).toBeEnabled();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.locator("#console-source").fill("display 2 + 2");
  await firstRun.click();
  await expect(page.locator("#console-output")).toContainText("4");
  await expect(guide).toBeHidden();
});

test("analysis state leads from data to a fitted model and an export", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await expect(page.locator("#console-data-overview-label")).toHaveText(
    "Choose data",
  );
  await expect(page.locator("#console-model-overview-label")).toHaveText(
    "No fitted models",
  );
  await expect(page.locator("#console-save-state")).toContainText(
    "Scripts are saved in this browser",
  );
  await page.locator("#console-data-overview").click();
  await expect(page.locator("#drawer-data")).toHaveAttribute("open", "");
  await expect(page.locator("#drawer-data > summary")).toBeFocused();

  await page
    .locator("#console-source")
    .fill("clear\nset obs 6\ngenerate x = _n\ngenerate y = 2 * x\nregress y x");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 5 commands");
  await expect(page.locator("#console-data-overview-label")).toHaveText(
    "6 rows · 2 variables",
  );
  await expect(page.locator("#console-model-overview-label")).toHaveText(
    "1 fitted model",
  );
  await page.locator("#console-data-overview").click();
  await expect(page.locator("#drawer-variables")).toHaveAttribute("open", "");
  await expect(page.locator("#drawer-variables > summary")).toBeFocused();
  await page.locator("#console-model-overview").click();
  await expect(page.locator("#drawer-models")).toHaveAttribute("open", "");
  await expect(page.locator("#drawer-models > summary")).toBeFocused();
  await expect(page.locator("#console-model-audit")).toContainText("regress");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#console-download-shortcut").click(),
  ]);
  expect(download.suggestedFilename()).toBe("analysis-project.zip");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize().width);
  const scan = await new AxeBuilder({ page }).analyze();
  expect(scan.violations).toEqual([]);
});

test("A fitted model can be inspected from Results without storing it", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  const inspect = page.locator("#console-inspect-models");
  await expect(inspect).toBeHidden();
  await expect(page.locator("#console-model-audit")).toContainText(
    "Run a model to inspect its sample",
  );
  await page
    .locator("#console-source")
    .fill("clear\nset obs 6\ngenerate x = _n\ngenerate y = 2 * x\nregress y x");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 5 commands");
  await expect(inspect).toHaveText("Inspect model");
  await inspect.click();
  await expect(page.locator("#drawer-models")).toHaveAttribute("open", "");
  await expect(page.locator("#drawer-models > summary")).toBeFocused();
  await expect(page.locator("#drawer-models > summary")).toBeInViewport();
  expect(
    await page
      .locator("#drawer-models > summary")
      .evaluate((summary) => summary.getBoundingClientRect().top),
  ).toBeLessThan(150);
  await expect(page.locator("#console-model-audit")).toBeVisible();
  await expect(page.locator("#console-model-audit")).toContainText("regress");
  await expect(page.locator("#console-model-audit h3")).toHaveText(
    "Fitted model",
  );
  const facts = page.locator(".console-model-facts");
  await expect(facts.locator("dt")).toHaveText([
    "Estimator",
    "Outcome",
    "Reported N",
    "Inference",
    "R²",
    "Root MSE",
  ]);
  await expect(facts).toContainText("ols covariance");
  await expect(page.locator(".console-model-fit-data")).not.toHaveAttribute(
    "open",
  );
  await expect(page.locator(".console-compare-method-note")).toHaveCount(0);
  await expect(page.locator("#console-model-tools")).toBeHidden();
  await expect(page.locator("#console-coefficient-table")).toContainText("x");
  const tableWidth = await page
    .locator(".console-model-table-single")
    .evaluate((table) => table.getBoundingClientRect().width);
  expect(tableWidth).toBeGreaterThan(
    page.viewportSize().width <= 650 ? 280 : 600,
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize().width);
  await page.locator(".console-model-fit-data > summary").click();
  await expect(page.locator(".console-model-fit-data")).toContainText(
    "Predictor fingerprint at fit",
  );
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("the default model keeps its three coefficients in the first inspection view", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 9 commands");
  await page.locator("#console-inspect-models").click();
  await expect(
    page.locator(".console-model-table-single tbody tr"),
  ).toHaveCount(3);
  const position = await page.evaluate(() => ({
    modelTop: document.querySelector("#drawer-models").getBoundingClientRect()
      .top,
    lastCoefficientBottom: document
      .querySelector(".console-model-table-single tbody tr:last-child")
      .getBoundingClientRect().bottom,
    viewportHeight: innerHeight,
  }));
  expect(position.modelTop).toBeGreaterThanOrEqual(-2);
  expect(position.lastCoefficientBottom).toBeLessThanOrEqual(
    position.viewportHeight,
  );
});

test("The editor offers a direct route to fitted models", async ({ page }) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  const jump = page.locator("#console-inspect-from-editor");
  await expect(jump).toBeHidden();
  await expect(page.locator("#console-compare-jump")).toBeHidden();
  if ((page.viewportSize()?.width ?? 1000) <= 600) {
    expect(
      await page
        .locator("#console-output")
        .evaluate((node) => node.getBoundingClientRect().height),
    ).toBeLessThan(360);
  }
  await page
    .locator("#console-source")
    .fill("clear\nset obs 6\ngenerate x = _n\ngenerate y = 2 * x\nregress y x");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 5 commands");
  await expect(jump).toHaveText("Model ↓");
  await jump.click();
  await expect(page.locator("#drawer-models")).toHaveAttribute("open", "");
  await expect(page.locator("#drawer-models > summary")).toBeFocused();
  await expect(page.locator("#drawer-models > summary")).toBeInViewport();
  await expect(page.locator("#console-model-audit")).toContainText("regress");
  await expect(page.locator("#console-compare-jump")).toBeHidden();
});

test("Models drawer distinguishes specification and sample changes", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 6
generate x = _n
generate y = 2 * x
quietly regress y x if x <= 4
estimates store early
gsort -x
quietly regress y x if x >= 3
estimates store late`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 9 commands");
  await expect(page.locator("#console-inspect-models")).toHaveText(
    "Inspect models (2)",
  );
  await page.locator("#console-inspect-models").click();
  await expect(page.locator("#console-model-count")).toHaveText(
    "2 recent fitted models",
  );
  const compareJump = page.getByRole("button", {
    name: "Compare fitted samples",
  });
  await expect(compareJump).toBeVisible();
  await compareJump.click();
  await expect(page.locator("#console-comparison-title")).toBeFocused();
  const changeMap = page.locator(".console-compare-change-map");
  await expect(changeMap.locator("dt")).toContainText([
    "Sample",
    "Outcome",
    "Design",
    "Weights",
    "Inference",
  ]);
  await expect(
    changeMap.locator(".console-compare-change-list > div").first(),
  ).toHaveAttribute("data-state", "changed");
  await expect(changeMap).toContainText("2 shared rows");
  await expect(changeMap).toContainText("Neither fit records weights");
  await expect(page.locator("#console-model-audit")).toContainText(
    "2 shared observations; 2 only in early; 2 only in late",
  );
  const overlap = page.locator(".console-sample-overlap");
  await expect(overlap).toBeInViewport();
  await page.locator(".console-compare-summary > summary").click();
  await expect(page.locator(".console-compare-summary")).toHaveAttribute(
    "open",
    "",
  );
  await expect(overlap.locator("figcaption")).toContainText(
    "How the fitted samples overlap",
  );
  await expect(overlap.locator(".console-sample-overlap-state")).toHaveText(
    "Different fitted rows",
  );
  const overlapTop = await overlap.evaluate(
    (element) => element.getBoundingClientRect().top,
  );
  const cardsTop = await page
    .locator(".console-compare-models")
    .evaluate((element) => element.getBoundingClientRect().top);
  expect(overlapTop).toBeLessThan(cardsTop);
  await expect(overlap.locator("dt")).toHaveText([
    "Only early",
    "Shared",
    "Only late",
  ]);
  await expect(overlap.locator("dd")).toHaveText(["2", "2", "2"]);
  await expect(overlap).toContainText(
    "6 distinct source rows across the two fits",
  );
  const widths = await overlap
    .locator(".console-sample-overlap-bar span")
    .evaluateAll((segments) =>
      segments.map((segment) => segment.getBoundingClientRect().width),
    );
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(2);
  const onlyEarly = overlap.getByRole("button", {
    name: "Only early: inspect 2 source rows",
  });
  await onlyEarly.click();
  const earlyRows = page.locator(".console-compare-discordant-rows").first();
  await expect(earlyRows.locator("li")).toHaveCount(2);
  await expect(earlyRows).toBeFocused();
  await onlyEarly.click();
  await expect(earlyRows.locator("li")).toHaveCount(2);
  await expect(page.locator(".console-compare-summary")).toContainText(
    "Rows only in early did not enter late: 2 outside this command's if, in, or by selection",
  );
  await expect(page.locator(".console-compare-summary")).toContainText(
    "Rows only in late did not enter early: 2 outside this command's if, in, or by selection",
  );
  await expect(page.locator("#console-model-audit")).toContainText(
    "covariance choice, weight type, reference distribution, and input weights on shared observations match",
  );
  await expect(page.locator("#console-coefficient-table")).toContainText("x");
  await expect(page.locator("#console-coefficient-table")).toContainText(
    "early",
  );
  await expect(page.locator("#console-coefficient-table")).toContainText(
    "late",
  );
  await page.locator("#console-model-term-filter").fill("x");
  await expect(page.locator("#console-coefficient-table tbody tr")).toHaveCount(
    1,
  );
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("sample overlap shows zero shared rows explicitly", async ({ page }) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 10
generate x = _n
generate y = x + mod(_n, 2)
quietly regress y x if x <= 4
estimates store first
quietly regress y x if x >= 7
estimates store second`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 8 commands");
  await page.locator("#console-inspect-models").click();
  const overlap = page.locator(".console-sample-overlap");
  await expect(overlap.locator("dt")).toHaveText([
    "Only first",
    "Shared",
    "Only second",
  ]);
  await expect(overlap.locator("dd")).toHaveText(["4", "0", "4"]);
  await expect(overlap.locator(".console-sample-overlap-state")).toHaveText(
    "Different fitted rows",
  );
  await expect(
    overlap.locator(".console-sample-overlap-shared").first(),
  ).toBeHidden();
  await expect(overlap).toContainText("8 distinct source rows");
  await expect(overlap).not.toContainText("unavailable");
  await expect(
    page.locator('.console-compare-change-list > div[data-state="unknown"] dt'),
  ).toContainText(["Outcome", "Design"]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize().width);
});

test("Models comparison opens the actual rows unique to each fit", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 8
generate x = _n
generate y = 2*x
generate z = x
replace z = . in 7
quietly regress y x
estimates store broad
quietly regress y x z if _n<=7
estimates store narrow`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-inspect-models")).toHaveText(
    "Inspect models (2)",
  );
  await page.locator("#console-inspect-models").click();
  await page
    .getByRole("button", { name: "Inspect 2 rows only in broad" })
    .click();
  const rows = page.locator(".console-compare-discordant-rows li");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText(
    "Fit observation 7 · missing outcome or predictor value in narrow · current observation 7",
  );
  await expect(rows.last()).toContainText(
    "Fit observation 8 · outside this command's if, in, or by selection in narrow · current observation 8",
  );
  await rows.first().getByRole("button", { name: "View current row" }).click();
  await expect(page.locator("#drawer-browse")).toHaveAttribute("open", "");
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("Models comparison explains panel ID attrition in the interface and export", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 12
generate id = ceil(_n/3)
generate t = mod(_n-1,3)+1
generate x = _n
generate y = 2*x+id
replace id = . in 5
quietly regress y x
estimates store pooled
xtset id t
quietly xtreg y x, fe
estimates store panel`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "Ran 12 commands",
  );
  await page.locator("#console-inspect-models").click();
  await expect(page.locator(".console-compare-summary")).toContainText(
    "Rows only in pooled did not enter panel: 1 missing panel ID id",
  );
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download comparison summary" }).click(),
  ]);
  const exported = JSON.parse(await fs.readFile(await download.path(), "utf8"));
  expect(exported.comparison.onlyAReasons).toEqual([
    { stage: 2, reason: "missing panel ID id", count: 1 },
  ]);
});

test("four fits can be focused, compared, and exported without borrowing current data", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 12
generate x = _n
generate y = 2*x + mod(_n,2)
quietly regress y x
estimates store baseline
quietly regress y x if x<=8
estimates store early
replace y = y+4 if x>8
quietly regress y x
estimates store shifted
quietly regress y x if x>=4
estimates store late`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "Ran 13 commands",
  );
  await drawer(page, "models");
  const focus = page.locator("#console-compare-focus"),
    table = page.locator("#console-coefficient-table"),
    summary = page.locator(".console-compare-summary");
  await expect(focus).toBeChecked();
  await expect(page.locator("#console-compare-a")).toHaveValue("shifted");
  await expect(page.locator("#console-compare-b")).toHaveValue("late");
  await expect(table.locator("thead")).not.toContainText("baseline");
  await expect(page.locator(".console-compare-all")).not.toHaveAttribute(
    "open",
  );
  await expect(page.locator(".console-compare-all > summary")).toHaveText(
    "All 6 pairwise checks",
  );
  const specifications = page.locator(".console-compare-specifications");
  await expect(specifications).not.toHaveAttribute("open");
  await expect(specifications.locator("> summary")).toHaveText(
    "Inspect all 4 fitted specifications",
  );
  await specifications.locator("> summary").click();
  await expect(specifications.locator(".console-model-card")).toHaveCount(4);
  await specifications.locator("> summary").click();
  await page.locator("#console-compare-a").selectOption("late");
  await expect(page.locator("#console-compare-b")).toHaveValue("shifted");
  const changeMap = page.locator(".console-compare-change-map");
  await expect(changeMap.locator('[data-state="changed"] dt')).toContainText([
    "Sample",
    "Inference",
  ]);
  await expect(summary).toContainText(
    "late and shifted: 9 shared observations; 0 only in late; 3 only in shifted",
  );
  await expect(
    page.locator(".console-compare-method-note"),
  ).not.toHaveAttribute("open");
  await expect(page.locator(".console-sample-overlap dt")).toHaveText([
    "Only late",
    "Shared",
    "Only shifted",
  ]);
  await expect(page.locator(".console-sample-overlap dd")).toHaveText([
    "0",
    "9",
    "3",
  ]);
  await expect(
    page.locator(".console-sample-overlap-bar .console-sample-overlap-first"),
  ).toBeHidden();
  await page.locator("#console-compare-a").selectOption("baseline");
  await page.locator("#console-compare-b").selectOption("early");
  await expect(changeMap.locator('[data-state="changed"] dt')).toContainText([
    "Sample",
    "Inference",
  ]);
  await expect(changeMap).toContainText("Reference: t(10) versus t(6)");
  await expect(summary).toContainText(
    "8 shared observations; 4 only in baseline; 0 only in early",
  );
  await expect(page.locator(".console-sample-overlap dt")).toHaveText([
    "Only baseline",
    "Shared",
    "Only early",
  ]);
  await expect(page.locator(".console-sample-overlap dd")).toHaveText([
    "4",
    "8",
    "0",
  ]);
  await expect(table.locator("thead")).toContainText("baseline");
  await expect(table.locator("thead")).toContainText("early");
  await expect(table.locator("thead")).not.toContainText("shifted");
  const pairCards = page.locator(".console-compare-model");
  await expect(pairCards).toHaveCount(2);
  await expect(pairCards.first()).toContainText(
    "reported N 12; 12 of 12 source rows at fit",
  );
  await expect(pairCards.last()).toContainText(
    "reported N 8; 8 of 12 source rows at fit",
  );
  await expect(pairCards.first()).toContainText("R²");
  await expect(pairCards.first()).toContainText("ols; t(10)");
  await focus.uncheck();
  await expect(table.locator("thead")).toContainText("shifted");
  await focus.check();
  const readComparison = async () => {
    const wait = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Download comparison summary" })
      .click();
    const file = await wait;
    expect(file.suggestedFilename()).toBe(
      "model-comparison-baseline-early.json",
    );
    return JSON.parse(await fs.readFile(await file.path(), "utf8"));
  };
  const before = await readComparison();
  expect(before.models.map((model) => model.name)).toEqual([
    "baseline",
    "early",
  ]);
  expect(before.selectedOrder).toEqual(["baseline", "early"]);
  expect(before.comparison).toMatchObject({
    overlap: 8,
    onlyA: 4,
    onlyB: 0,
  });
  expect(before.models[0].specification).toContain("regress y x");
  expect(before.models[1].sampleAudit.distinctUsed).toBe(8);
  await page.locator("#console-source").fill("replace y = y+50");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 1 command");
  await expect(page.locator("#console-compare-a")).toHaveValue("baseline");
  await expect(page.locator("#console-compare-b")).toHaveValue("early");
  const after = await readComparison();
  delete before.exportedAt;
  delete after.exportedAt;
  expect(after).toEqual(before);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("Models drawer keeps panel fit measures from each saved estimate", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 24
generate id = ceil(_n/4)
generate t = mod(_n-1,4)+1
generate x = t + id/3
generate y = 1 + 0.8*x + mod(_n,3) + id/5
xtset id t
quietly xtreg y x, fe
estimates store within
quietly xtreg y x, re
estimates store random
replace y = y + 10 if id == 1`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "Ran 12 commands",
  );
  await drawer(page, "models");
  const summaries = page.locator(".console-model-panel-fit");
  await expect(summaries).toHaveCount(2);
  await expect(summaries.first()).toHaveText(
    "Panel fit (fixed effects): 6 panels; within R² 0.561, between R² 0.934, overall R² 0.638.",
  );
  await expect(summaries.last()).toHaveText(
    "Panel fit (random effects): 6 panels; within R² 0.561, between R² 0.934, overall R² 0.638.",
  );
  await expect(page.locator(".console-compare-model").first()).toContainText(
    "within R² 0.56",
  );
  await expect(
    page.locator(".console-compare-model").first(),
  ).not.toContainText("NaN");
  await expect(page.locator(".console-compare-model").last()).not.toContainText(
    "NaN",
  );
  await expect(page.locator("#console-model-audit")).toContainText(
    "Within, between, and overall panel R² summarize different variation",
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("Models drawer explains conditional within variation for FE slopes", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 24
generate id = ceil(_n/4)
generate t = mod(_n-1,4)+1
generate x = t + id/3 + mod(_n,3)/5
generate z = 0.7*t + sin(_n) + id/4
generate w = 1 + mod(id,3)
generate y = 1 + 0.8*x - 0.4*z + id/5 + mod(_n,3)
xtset id t
quietly xtreg y x z [aw=w], fe
estimates store weighted
replace y = y + 10 if id == 1`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "Ran 12 commands",
  );
  await drawer(page, "models");
  const variation = page.locator(".console-model-within-variation").first();
  await expect(variation).toHaveCount(1);
  await variation.locator("summary").click();
  await expect(variation).toContainText("34.2% retained");
  await expect(variation).toContainText("raw RMS 1.129");
  await expect(variation).toContainText("conditional RMS 0.6607");
  await expect(variation.locator("meter")).toHaveCount(2);
  await expect(variation).toContainText(
    "does not establish exogeneity or a causal effect",
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("Models drawer explains fit-time OLS variation after a data edit", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 24
generate double x = _n/4 + sin(_n)
generate double z = .7*x + cos(_n/2)
generate byte w = 1 + mod(_n,3)
generate double y = 1 + .8*x - .4*z + sin(2*_n)
quietly regress y x z [aw=w]
estimates store weighted
replace x = x + 100 in 1`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 9 commands");
  await drawer(page, "models");
  const variation = page
    .locator(".console-model-conditional-variation")
    .first();
  await expect(variation).toHaveCount(1);
  await variation.locator("summary").click();
  await expect(variation).toContainText("24.5% retained");
  await expect(variation).toContainText("raw RMS 1.759");
  await expect(variation).toContainText("conditional RMS 0.8703");
  await expect(variation.locator("meter")).toHaveCount(2);
  await expect(variation).toContainText(
    "does not establish exogeneity, precision, or a causal effect",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("Models drawer flags weak conditional within variation after a saved fit", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 240
generate id = ceil(_n/6)
generate t = mod(_n-1,6)+1
generate double x = t + sin(_n)
generate double z = x + 1e-5*cos(2*_n)
generate double y = 1 + 0.5*x - 0.3*z + id/5 + sin(3*_n)
generate w = 1 + mod(id,3)
xtset id t
quietly xtreg y x z [aw=w], fe
estimates store narrow
replace y = y + 4 if id == 1`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "Ran 12 commands",
  );
  await drawer(page, "models");
  const audit = page.locator("#console-model-audit");
  await expect(audit).toContainText(
    "Very little conditional within-panel variation remains for x, z",
  );
  const variation = audit.locator(".console-model-within-variation").first();
  await variation.locator("summary").click();
  await expect(variation).toContainText("1.42e-9% retained");
  await expect(variation).toContainText("conditional RMS");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("Models drawer exposes fitted commands and distinguishes weight expressions", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 12
generate x = _n
generate y = 1 + x + mod(_n, 2)
generate w1 = 1 + _n
generate w2 = 2 + _n
quietly regress y x [aw=w1]
estimates store first
quietly regress y x [aw=w2]
estimates store second`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "Ran 10 commands",
  );
  await drawer(page, "models");
  const audit = page.locator("#console-model-audit");
  await expect(audit).toContainText("aweight = w1");
  await expect(audit).toContainText("aweight = w2");
  await expect(audit).toContainText(
    "12 shared observations; 0 only in first; 0 only in second",
  );
  await expect(page.locator(".console-sample-overlap-state")).toHaveText(
    "Same fitted rows",
  );
  await expect(audit).toContainText(
    "Also changed: weight expression, input weight values on 12 of 12 shared observations.",
  );
  await expect(audit).toContainText(
    "Input weights at fit: 2 to 13 across 12 distinct source observations",
  );
  const commands = audit.locator(".console-model-command");
  await expect(commands).toHaveCount(2);
  await commands.first().locator("summary").click();
  await expect(commands.first().locator("code")).toHaveText(
    "regress y x [aw=w1]",
  );
  await expect(commands.last().locator("code")).toHaveText(
    "regress y x [aw=w2]",
  );
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("Models drawer detects changed weights behind the same expression", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 8
generate x = _n
generate y = x + mod(_n, 2)
generate w = _n + 1
quietly regress y x [aw=w]
estimates store first
replace w = w + 1 if _n <= 3
quietly regress y x [aw=w]
estimates store second`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "Ran 10 commands",
  );
  await drawer(page, "models");
  const audit = page.locator("#console-model-audit");
  await expect(audit).toContainText(
    "Input weights at fit: 2 to 9 across 8 distinct source observations",
  );
  await expect(audit).toContainText(
    "Input weights at fit: 3 to 9 across 8 distinct source observations",
  );
  await expect(audit).toContainText(
    "Also changed: input weight values on 3 of 8 shared observations.",
  );
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("Models drawer detects changed outcomes behind the same variable name", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page
    .locator("#console-source")
    .fill(
      `clear\nset obs 8\ngenerate x = _n\ngenerate y = x + mod(_n, 2)\nquietly regress y x\nestimates store first\nreplace y = y + 2 if _n <= 3\nquietly regress y x\nestimates store second`,
    );
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 9 commands");
  await drawer(page, "models");
  const audit = page.locator("#console-model-audit");
  await expect(audit).toContainText(
    "Outcome at fit: 2 to 8 across 8 distinct source observations",
  );
  await expect(audit).toContainText(
    "Outcome at fit: 4 to 8 across 8 distinct source observations",
  );
  await expect(audit).toContainText(
    "Also changed: outcome values on 3 of 8 shared observations.",
  );
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("Models drawer audits absorbed and panel fit inputs and intervals", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 12
generate id = ceil(_n/3)
generate t = mod(_n-1,3)+1
generate x = _n
generate y = 2*x + id + t + mod(_n,2)
generate w = id + 1
quietly areg y x [aw=w], absorb(id)
estimates store absorbed
xtset id t
replace y = y + 4 if t == 2
replace w = w + 1 if id == 1
quietly xtreg y x [aw=w], fe
estimates store panel`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "Ran 14 commands",
  );
  await drawer(page, "models");
  const audit = page.locator("#console-model-audit");
  await expect(audit).toContainText("Outcome at fit:");
  await expect(audit).toContainText("Input weights at fit:");
  await expect(audit).toContainText(
    "outcome values on 4 of 12 shared observations",
  );
  await expect(audit).toContainText(
    "input weight values on 3 of 12 shared observations",
  );
  await page.locator("#console-model-term-filter").fill("x");
  await expect(page.locator("#console-coefficient-table")).toContainText(
    "95% CI",
  );
  await expect(
    page.locator(
      "#console-interval-plot svg:visible .console-interval-whisker",
    ),
  ).toHaveCount(2);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("Models drawer flags changed fitted predictor inputs", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page
    .locator("#console-source")
    .fill(
      `clear\nset obs 8\ngenerate x = _n\ngenerate y = x + mod(_n, 2)\nquietly regress y x\nestimates store first\nreplace x = x + 2 if _n <= 3\nquietly regress y x\nestimates store second`,
    );
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 9 commands");
  await drawer(page, "models");
  const audit = page.locator("#console-model-audit");
  await expect(audit).toContainText(
    "Predictor fingerprint at fit: 1 realized design column",
  );
  await expect(audit).toContainText(
    "Also changed: predictor design fingerprints on 3 of 8 shared observations.",
  );
  await expect(audit).toContainText(
    "matching fingerprints cannot prove equality because hashes can collide",
  );
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("panel models show higher-level clustering and interval references", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 24
generate firm = ceil(_n / 4)
generate year = mod(_n - 1, 4) + 1
generate region = ceil(firm / 2)
generate x = year + firm / 3
generate y = 1 + 0.8*x + mod(_n, 3) + firm / 5
xtset firm year
quietly xtreg y x, fe vce(cluster region)
estimates store within
quietly xtreg y x, re vce(cluster region)`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "Ran 11 commands",
  );
  await drawer(page, "models");
  await expect(page.locator("#console-model-audit")).toContainText(
    "clustered by region",
  );
  const modelCards = page.locator(".console-model-card");
  await expect(
    modelCards.first().locator(".console-model-facts dd").first(),
  ).toHaveText("xtreg, fe");
  await expect(
    modelCards.last().locator(".console-model-facts dd").first(),
  ).toHaveText("xtreg, re");
  await expect(
    modelCards.first().locator(".console-model-facts"),
  ).toContainText("3 clusters");
  await expect(page.locator("#console-model-audit")).toContainText(
    "3 clusters",
  );
  await expect(page.locator("#console-model-audit")).toContainText("t(2)");
  await expect(page.locator("#console-model-audit")).toContainText("normal");
  await expect(page.locator("#console-model-audit")).toContainText(
    "Only 3 independent clusters",
  );
  await expect(page.locator("#console-model-audit")).toContainText(
    "Also changed: reference distribution or degrees of freedom.",
  );
  await expect(page.locator("#console-coefficient-table")).toContainText("x");
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(accessibility.violations).toEqual([]);
});

test("Models drawer explains panel fit exclusions after the data change", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 24
generate firm = ceil(_n / 4)
generate year = mod(_n - 1, 4) + 1
generate region = ceil(firm / 2)
generate x = year + firm / 3
generate y = 1 + 0.8*x + mod(_n, 3) + firm / 5
generate w = 1
replace firm = . if _n == 3
replace year = . if _n == 4
replace region = . if _n == 5
replace w = 0 if _n == 6
replace y = . if _n == 7
replace x = . if _n == 8
xtset firm year
quietly xtreg y x [aw=w] if _n >= 2, fe vce(cluster region)
estimates store within
replace y = y + 1`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "Ran 18 commands",
  );
  await drawer(page, "models");
  const route = page.locator(".console-sample-route");
  await expect(route.locator("summary")).toHaveText(
    "Sample route: 17 of 24 rows in memory at fit",
  );
  const overview = page.locator(".console-model-sample-overview");
  await expect(overview).toContainText(
    "17 of 24 source rows used at fit · 7 excluded",
  );
  await expect(overview.locator("meter")).toHaveAttribute("value", "17");
  await expect(overview.locator("meter")).toHaveAttribute("max", "24");
  await route.locator("summary").click();
  const stages = route.locator(".console-sample-stages > li");
  await expect(stages.first()).toContainText("23 of 24 source rows remain");
  await expect(stages.last()).toContainText("17 of 24 source rows remain");
  await expect(stages.last().locator("meter")).toHaveAttribute("value", "17");
  for (const note of [
    "1 outside this command's if, in, or by selection",
    "1 missing panel ID firm",
    "1 missing time value year",
    "1 missing cluster value region",
    "1 missing or zero weight",
    "2 missing outcome or predictor value",
    "1 missing outcome y",
    "1 missing predictor x",
  ])
    await expect(route).toContainText(note);
  const cluster = route.locator("> ul > li").filter({
    hasText: "missing cluster value region",
  });
  await cluster
    .getByRole("button", {
      name: /Inspect observations excluded for missing cluster value/,
    })
    .click();
  await expect(cluster).toContainText(
    "Fit observation 4; current observation 4",
  );
  await cluster.getByRole("button", { name: "View current row" }).click();
  await expect(page.locator("#browse-where")).toHaveText("Showing browse in 4");
  await expect(page.locator("#browse-table tbody tr")).toHaveCount(1);
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(accessibility.violations).toEqual([]);
});

test("Models drawer explains absorbed fit exclusions and opens a source row", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 24
generate group = ceil(_n/4)
generate year = mod(_n-1,4)+1
generate region = ceil(group/2)
generate x = year + group/3
generate y = 1 + 0.8*x + mod(_n,3) + group/5
generate w = 1
replace y = . if _n == 3
replace x = . if _n == 4
replace group = . if _n == 5
replace region = . if _n == 6
replace w = 0 if _n == 7
quietly areg y x [aw=w] if _n >= 2, absorb(group) vce(cluster region)
estimates store absorbed
replace y = y + 1`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "Ran 16 commands",
  );
  await drawer(page, "models");
  const route = page.locator(".console-sample-route");
  await expect(route.locator("summary")).toHaveText(
    "Sample route: 18 of 24 rows in memory at fit",
  );
  await route.locator("summary").click();
  for (const note of [
    "1 outside this command's if, in, or by selection",
    "2 missing outcome or predictor value",
    "1 missing outcome y",
    "1 missing predictor x",
    "1 missing absorbed ID group",
    "1 missing cluster value region",
    "1 missing or zero weight",
  ])
    await expect(route).toContainText(note);
  const absorbed = route.locator("> ul > li").filter({
    hasText: "missing absorbed ID group",
  });
  await absorbed.getByRole("button", { name: /Inspect observations/ }).click();
  await expect(absorbed).toContainText(
    "Fit observation 5; current observation 5",
  );
  await absorbed.getByRole("button", { name: "View current row" }).click();
  await expect(page.locator("#browse-where")).toHaveText("Showing browse in 5");
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(accessibility.violations).toEqual([]);
});

test("excluded panel rows remain inspectable when the worker is unavailable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.Worker = class {
      constructor() {
        throw new Error("Test blocked worker");
      }
    };
  });
  await page.goto("/Console/");
  await expect(page.locator("body")).toHaveAttribute(
    "data-console-runner",
    "page",
  );
  await page.locator("#console-source").fill(`clear
set obs 24
generate firm = ceil(_n / 4)
generate year = mod(_n - 1, 4) + 1
generate region = ceil(firm / 2)
generate x = year + firm / 3
generate y = 1 + 0.8*x + mod(_n, 3) + firm / 5
replace region = . if _n == 5
xtset firm year
quietly xtreg y x, fe vce(cluster region)`);
  await page.locator("#console-run").click();
  await drawer(page, "models");
  const route = page.locator(".console-sample-route");
  await route.locator("summary").click();
  const cluster = route.locator("> ul > li").filter({
    hasText: "missing cluster value region",
  });
  await cluster
    .getByRole("button", {
      name: /Inspect observations excluded for missing cluster value/,
    })
    .click();
  await expect(cluster).toContainText(
    "Fit observation 5; current observation 5",
  );
});

test("Models drawer compares fit-time 95% intervals on one coefficient", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 12
generate x = _n
generate group = ceil(_n / 3)
generate double y = 1 + 0.7*x + mod(_n, 3)
quietly regress y x
estimates store conventional
quietly regress y x, vce(cluster group)
estimates store clustered`);
  await page.locator("#console-run").click();
  await drawer(page, "models");
  const plot = page.locator("#console-interval-plot");
  await expect(plot).toBeVisible();
  await expect(plot).toContainText("95% intervals for x");
  await expect(page.locator("#console-model-term-filter")).toHaveValue("");
  await expect(plot.locator("svg:visible")).toHaveAttribute(
    "aria-label",
    /95% confidence intervals for x, outcome y.*conventional.*clustered/,
  );
  await expect(
    plot.locator("svg:visible .console-interval-whisker"),
  ).toHaveCount(2);
  await expect(
    plot.locator("svg:visible .console-interval-whisker").first(),
  ).toHaveAttribute("stroke", "#006f84");
  await expect(
    plot.locator("svg:visible .console-interval-whisker").last(),
  ).toHaveAttribute("stroke", "#b73720");
  const table = page.locator("#console-coefficient-table");
  await expect(table.locator(".console-model-table-description")).toBeVisible();
  expect(
    await table
      .locator(".console-model-table-description")
      .evaluate(
        (description) => description.scrollWidth <= description.clientWidth,
      ),
  ).toBe(true);
  await table.getByRole("button", { name: "Plot intervals for _cons" }).click();
  await expect(plot).toContainText("95% intervals for _cons");
  await expect(plot.locator("h3")).toBeFocused();
  await table.getByRole("button", { name: "Plot intervals for x" }).click();
  await expect(plot).toContainText("95% intervals for x");
  if (page.viewportSize().width <= 650)
    await expect(table.locator(".console-model-table-hint")).toBeVisible();
  await expect(table).toContainText("95% CI [0.50654, 0.83751]");
  await expect(table).toContainText("95% CI [0.63132, 0.71274]");
  await expect(page.locator("#console-model-audit")).toContainText(
    "12 shared observations",
  );
  await page
    .locator("#console-source")
    .fill("quietly regress y x if x <= 8\nestimates store restricted");
  await page.locator("#console-run").click();
  await expect(plot).toContainText("The plotted fits use different samples.");
  await expect(plot.locator(".console-interval-context li")).toHaveCount(3);
  await expect(plot).toContainText(
    "conventional: reported N=12; reference fit; ols; t(10).",
  );
  await expect(plot).toContainText(
    "clustered: reported N=12; 12 shared source rows; 0 only in this fit; clustered by group; t(3).",
  );
  await expect(plot).toContainText(
    "restricted: reported N=8; 8 shared source rows; 0 only in this fit; ols; t(6).",
  );
  await expect(plot.locator("svg:visible")).toHaveAttribute(
    "aria-label",
    /restricted:.*reported N=8 · 8 shared; ols; t\(6\)/,
  );
  await expect(
    plot.locator("svg:visible .console-interval-whisker"),
  ).toHaveCount(3);
  await expect(
    plot.locator("svg:visible .console-interval-whisker").last(),
  ).toHaveAttribute("stroke", "#192328");
  const waiting = page.waitForEvent("download");
  await plot.getByRole("button", { name: "Download SVG" }).click();
  const artifact = await waiting;
  expect(artifact.suggestedFilename()).toBe("coefficient-x-95-ci.svg");
  const svg = await (
    await import("node:fs/promises")
  ).readFile(await artifact.path(), "utf8");
  expect(svg).toContain("<svg");
  expect(svg).toContain("<style");
  expect(svg).toContain("95% intervals for x");
  expect(svg).toContain("The plotted fits use different samples.");
  expect(svg).toContain('stroke="#b73720"');
  expect(svg).toContain('stroke="#192328"');
  expect(svg).toContain("reported N=8 · 8 shared");
  expect(svg).toContain("clustered by group");
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("Models drawer keeps nonlinear convergence and coefficient scales explicit", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 100
generate x = (_n-50)/10
generate y = mod(_n,3) == 0 | (x > 0 & mod(_n,5) == 0)
generate z = _n == 1
replace y = 1 in 1
quietly logit y x z
estimates store separated
quietly logit y x if _n <= 80
estimates store restricted`);
  await page.locator("#console-run").click();
  await drawer(page, "models");
  const audit = page.locator("#console-model-audit"),
    plot = page.locator("#console-interval-plot");
  await expect(audit).toContainText(
    "1 complete-case row was excluded by perfect prediction.",
  );
  await expect(audit).toContainText("log odds coefficients");
  await page.locator("#console-model-term-filter").fill("x");
  await expect(plot).toContainText("Coefficient scale: log odds.");
  await expect(
    plot.locator("svg:visible .console-interval-whisker"),
  ).toHaveCount(2);
  await page.locator("#console-source").fill(`quietly logit y x, iterate(1)
estimates store stopped
quietly poisson y x
estimates store count`);
  await page.locator("#console-run").click();
  await expect(audit).toContainText(
    "Convergence not achieved after 1 iteration.",
  );
  await expect(audit).toContainText("95% intervals are suppressed.");
  await expect(audit).toContainText("log mean coefficients");
  await expect(audit).toContainText(
    "Also changed: estimator, coefficient scale",
  );
  await expect(page.locator("#console-compare-focus")).toBeChecked();
  await expect(plot).toContainText("Coefficient scale: log odds.");
  await expect(
    plot.locator("svg:visible .console-interval-whisker"),
  ).toHaveCount(2);
  await page.locator("#console-compare-focus").uncheck();
  await expect(plot).toContainText(
    "A shared interval plot needs the same outcome and coefficient scale.",
  );
  await expect(plot.locator("svg")).toHaveCount(0);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("Models drawer traces nonlinear sample exclusions after data changes", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 30
generate x = (_n-15)/5
generate y = 2*(mod(_n,3)==0)
generate z = _n==7
replace y = 2 in 7
generate w = 1
generate g = ceil(_n/5)
replace w = . in 2
replace g = . in 3
replace y = . in 4
replace x = . in 5
replace w = 0 in 6
quietly logit y x z if _n<=25 [pw=w], vce(cluster g)
estimates store binary`);
  await page.locator("#console-run").click();
  await drawer(page, "models");
  const audit = page.locator("#console-model-audit"),
    route = audit.locator(".console-sample-route").first();
  await expect(audit).toContainText(
    "Input weights at fit: 1 to 1 across 19 distinct source observations",
  );
  await expect(audit).toContainText(
    "Outcome at fit: 0 to 1 across 19 distinct source observations",
  );
  await expect(route.locator("summary")).toContainText(
    "19 of 30 rows in memory at fit",
  );
  await route.locator("summary").click();
  for (const reason of [
    "5 outside this command's if, in, or by selection",
    "2 missing or zero weight",
    "1 missing cluster value g",
    "2 missing outcome or predictor value",
    "1 excluded by perfect prediction",
  ])
    await expect(route).toContainText(reason);
  await expect(route).toContainText("1 missing outcome y");
  await expect(route).toContainText("1 missing predictor x");
  const exclusion = () =>
    route.getByRole("button", {
      name: "Inspect observations excluded for excluded by perfect prediction in binary",
    });
  await exclusion().click();
  await expect(route).toContainText("Fit observation 7; current observation 7");
  await page.locator("#console-source").fill("gsort -x");
  await page.locator("#console-run").click();
  await route.locator("summary").click();
  await exclusion().click();
  await expect(route).toContainText(
    "Fit observation 7; current observation 24",
  );
  await page.locator("#console-source").fill("drop if z == 1");
  await page.locator("#console-run").click();
  await route.locator("summary").click();
  await exclusion().click();
  await expect(route).toContainText(
    "Fit observation 7; no longer in the data in memory.",
  );
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("Models drawer explains fit-time exclusions and inference after data changes", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 12
generate x = _n
generate y = 2 * x
generate g = ceil(_n / 3)
generate w = 1
replace y = . if _n == 3
replace x = . if _n == 4
replace g = . if _n == 5
replace w = 0 if _n == 6
quietly regress y x [aw=w] if _n >= 2, vce(cluster g)
estimates store checked
replace y = y + 1`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "Ran 13 commands",
  );
  await drawer(page, "models");
  await expect(page.locator("#console-model-audit")).toContainText(
    "3 clusters",
  );
  await expect(page.locator("#console-model-audit")).toContainText(
    "t(2) reference",
  );
  await expect(page.locator("#console-model-audit")).toContainText("R² 1.000");
  const route = page.locator(".console-sample-route");
  await expect(route.locator("summary")).toHaveText(
    "Sample route: 7 of 12 rows in memory at fit",
  );
  await route.locator("summary").click();
  for (const note of [
    "1 outside this command's if, in, or by selection",
    "2 missing outcome or predictor value",
    "1 missing outcome y",
    "1 missing predictor x",
    "1 missing cluster value",
    "1 missing, zero, or disallowed weight",
  ])
    await expect(route).toContainText(note);
  const cluster = route.locator("> ul > li").filter({
    hasText: "missing cluster value",
  });
  await cluster
    .getByRole("button", {
      name: /Inspect observations excluded for missing cluster value/,
    })
    .click();
  await expect(cluster).toContainText(
    "Fit observation 5; current observation 5",
  );
  await cluster.getByRole("button", { name: "View current row" }).click();
  await expect(page.locator("#browse-where")).toHaveText("Showing browse in 5");
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("Models drawer warns when a failed fit changes the active sample marker", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 8
generate x = _n
generate y = 2 * x
quietly regress y x
estimates store good
regress y x if _n == 1`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-output")).toContainText("r(2001)");
  await drawer(page, "models");
  const warning = page.locator(".console-model-sample-warning");
  await expect(warning).toContainText(
    "The active e(sample) marker differs from this fit's sample",
  );
  await page.locator("#console-source").fill("estimates restore good");
  await page.locator("#console-run").click();
  await expect(warning).toHaveCount(0);
});

test("an excessive frequency weight reports the limit and keeps the prior model visible", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-source").fill(`clear
set obs 4
generate x = _n
generate y = x + mod(_n, 2)
generate w = 1
quietly regress y x
estimates store good
replace w = 500001 if _n == 1
regress y x [fw=w]`);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-output")).toContainText(
    "frequency weights exceed 500,000 expanded rows in browser regress",
  );
  await drawer(page, "models");
  await expect(page.locator("#console-model-count")).toHaveText(
    "1 recent fitted model",
  );
  await expect(page.locator(".console-sample-route summary")).toHaveText(
    "Sample route: 4 of 4 rows in memory at fit",
  );
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("script storage failure stays visible and project export still works", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "stataverse:console:project:v1")
        throw new DOMException("Storage full", "QuotaExceededError");
      return window.originalSetItem.call(this, key, value);
    };
  });
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  const notice = page.locator("#console-save-state");
  await expect(notice).toContainText("Scripts are not being saved");
  await page.locator("#console-source").fill("display 42");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 1 command");
  await expect(notice).toContainText("Download the project ZIP before leaving");
  const waiting = page.waitForEvent("download");
  await page.locator("#console-download-shortcut").click();
  const download = await waiting;
  await expect(page.locator("#console-status")).toContainText(
    "Downloaded analysis-project.zip",
  );
  const bytes = Buffer.concat(
    await (await download.createReadStream()).toArray(),
  );
  expect(strFromU8(unzipSync(bytes)["analysis-project/main.do"])).toBe(
    "display 42",
  );
  await page.evaluate(() => {
    Storage.prototype.setItem = window.originalSetItem;
  });
  await page.locator("#console-source").fill("display 43");
  await expect(notice).toContainText("Scripts are saved in this browser");
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

for (const fallback of [false, true])
  test(`the console runs a do-file on the new runtime through ${fallback ? "the page" : "a worker"}`, async ({
    page,
  }) => {
    if (fallback)
      await page.addInitScript(() => {
        window.Worker = class {
          constructor() {
            throw new Error("Test blocked worker");
          }
        };
      });
    await page.goto("/Console/");
    await expect(page.locator("body")).toHaveAttribute(
      "data-console-runner",
      fallback ? "page" : "worker",
    );
    await expect(page.locator("#console-status")).toHaveText("Ready.");
    const source = page.locator("#console-source");
    await expect(source).toHaveValue(/sysuse study, clear/);
    await page.locator("#console-run").click();
    const output = page.locator("#console-output");
    await expect(output).toContainText(". regress score hours attendance");
    await expect(output).toContainText("Number of obs   =");
    await expect(output).toContainText("F(  1,");
    const graph = output.locator("img.console-graph");
    await expect(graph).toHaveCount(1);
    await expect(graph).toHaveAttribute(
      "alt",
      /Graph of .* against Weekly study hours/,
    );
    expect(await graph.evaluate((image) => image.naturalWidth)).toBeGreaterThan(
      0,
    );
    await expect(page.locator("#console-memory")).toContainText(
      "24 observations, 6 variables",
    );
    await expect(
      page.locator("#console-variable-table tbody tr").last(),
    ).toContainText("passed");

    // An error stops the do-file, shows Stata's message and keeps the session.
    await source.fill("generate double z = hours / 2\ngenerate z = 1\ncount");
    await source.press("ControlOrMeta+Enter");
    await expect(output).toContainText("variable z already defined");
    await expect(output).toContainText("r(110);");
    await expect(page.locator("#console-status")).toContainText(
      "return code 110",
    );
    await expect(
      page.locator("#console-variable-table tbody tr").last(),
    ).toContainText("z");

    // Macros, loops and programs.
    await source.fill(
      "program define twice\n  args v\n  display \"`v' doubled is \" `v' * 2\nend\nforvalues i = 1/3 {\n  twice `i'\n}",
    );
    await page.locator("#console-run").click();
    await expect(output).toContainText("3 doubled is 6");

    // The text survives a reload; the session does not.
    await page.reload();
    await expect(page.locator("#console-status")).toHaveText("Ready.");
    await expect(source).toHaveValue(/program define twice/);
    await expect(page.locator("#console-memory")).toHaveText(
      "No data in memory.",
    );

    // Starting from a site dataset, and clearing the session.
    await drawer(page, "data");
    await page.getByRole("button", { name: "Load study" }).click();
    await expect(page.locator("#console-memory")).toContainText(
      "24 observations, 5 variables",
    );
    await source.fill("sysuse auto");
    await page.locator("#console-run").click();
    await expect(output).toContainText("This site's datasets are");
    await menu(page, "#console-reset");
    await expect(output).toHaveText("");

    const scan = await new AxeBuilder({ page }).analyze();
    expect(scan.violations.map((v) => v.id)).toEqual([]);
  });

test("a long do-file can be stopped, which keeps every command that finished, as Break does", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page
    .locator("#console-source")
    .fill(
      "clear\nset obs 200000\ngenerate id = _n\nforvalues i = 1/3000 {\n  generate double v`i' = sqrt(_n) * `i'\n}",
    );
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText("Running…");
  await expect(page.locator("#console-download-shortcut")).toBeDisabled();
  const stop = page.locator("#console-stop");
  await expect(stop).toBeVisible();
  // Stopped once the loop is running, as the progress line says.
  await expect(page.locator("#console-progress-text")).toContainText(
    /line [45] of 6/,
    { timeout: 20000 },
  );
  await stop.click();
  await expect(page.locator("#console-output")).toContainText("--Break--");
  await expect(page.locator("#console-status")).toContainText(
    "Stopped on line 4 (--Break--). Commands that finished before you pressed Stop remain in effect.",
    { timeout: 30000 },
  );
  // clear, set obs, generate and the loop's finished generates took
  // effect, as Break leaves them in Stata.
  await expect(page.locator("#console-memory")).toContainText(
    /200,000 observations, \d+ variables\./,
  );
  await expect(page.locator("#console-memory")).not.toContainText(
    "1 variable.",
  );
  await expect(stop).toBeHidden();
  // The new session works.
  await page.locator("#console-source").fill("display 6 * 7");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-output")).toContainText("42");
});

test("a worker that dies mid-run is replaced, and the next run works", async ({
  page,
}) => {
  // The worker is the real one, wrapped so that a do-file containing
  // __die__ ends it the way a crash would: an error event, then nothing.
  await page.route(/console-worker\.js/, (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.has("real")) return route.continue();
    url.searchParams.set("real", "1");
    return route.fulfill({
      contentType: "text/javascript",
      body: `await import(${JSON.stringify(url.href)});
const inner = self.onmessage;
self.onmessage = (event) => {
  if (event.data.kind === "run" && event.data.source.includes("__die__")) {
    self.close();
    throw new Error("worker died");
  }
  inner(event);
};`,
    });
  });
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await expect(page.locator("body")).toHaveAttribute(
    "data-console-runner",
    "worker",
  );
  const source = page.locator("#console-source"),
    output = page.locator("#console-output");
  await source.fill("display 1 // __die__");
  await page.locator("#console-run").click();
  await expect(output).toContainText("The interpreter stopped unexpectedly");
  await expect(page.locator("#console-status")).toContainText(
    "The session was cleared",
  );
  await expect(page.locator("#console-run")).toBeEnabled();
  await source.fill("display 6 * 7");
  await page.locator("#console-run").click();
  await expect(output).toContainText("42");
});

test("a student's own CSV file can be added and imported", async ({ page }) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await expect(page.locator("#console-files")).toContainText("study.csv");
  await page.locator("#console-file").setInputFiles({
    name: "my wages.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      'Worker,Wage,Region\n1,21.5,"North, coastal"\n2,,South\n3,30,North\n',
    ),
  });
  // The file is loaded at once, with the command that did it in Results.
  await expect(page.locator("#console-status")).toContainText(
    "Added my wages.csv.",
  );
  await expect(page.locator("#console-output")).toContainText(
    '. import delimited using "my wages.csv", clear',
  );
  await expect(page.locator("#console-memory")).toContainText(
    "3 observations, 3 variables",
  );
  await expect(page.locator("#console-files")).toContainText("my wages.csv");
  await expect(page.locator("#console-own li")).toHaveCount(1);
  await page
    .locator("#console-source")
    .fill('import delimited using "my wages.csv", clear\nsummarize wage\nlist');
  await page.locator("#console-run").click();
  const output = page.locator("#console-output");
  await expect(output).toContainText("(3 vars, 3 obs)");
  await expect(output).toContainText("North, coastal");
  await expect(page.locator("#console-memory")).toContainText(
    "3 observations, 3 variables",
  );
  // The file survives clearing the session.
  await menu(page, "#console-reset");
  await expect(page.locator("#console-files")).toContainText("my wages.csv");
});

test("the console's command line, examples and editor tools work", async ({
  page,
}) => {
  await page.goto("/Console/");
  const status = page.locator("#console-status"),
    output = page.locator("#console-output"),
    source = page.locator("#console-source"),
    command = page.locator("#console-command");
  await expect(status).toHaveText("Ready.");

  // One command at a time, against the same session, with history.
  await command.fill("sysuse wages, clear");
  await command.press("Enter");
  await expect(output).toContainText(". sysuse wages, clear");
  await command.fill("display 6 * 7");
  await command.press("Enter");
  await expect(output).toContainText("42");
  await expect(page.locator("#console-memory")).toContainText(
    "30 observations",
  );
  await expect(command).toBeEnabled();
  await command.press("ArrowUp");
  await expect(command).toHaveValue("display 6 * 7");
  await command.press("ArrowUp");
  await expect(command).toHaveValue("sysuse wages, clear");
  await command.fill("");

  // An example replaces the do-file, and the editor paints and numbers it.
  await page.locator("#console-example").selectOption("iv");
  await expect(source).toHaveValue(/ivregress 2sls y \(x = z\)/);
  await expect(status).toContainText("Loaded");
  await expect(
    page.locator("#console-highlight .hl-command").first(),
  ).toHaveText("clear");
  expect(await page.locator("#console-highlight").textContent()).toBe(
    (await source.inputValue()) + "\n",
  );
  await expect(page.locator("#console-gutter")).toContainText("14");
  await page.locator("#console-run").click();
  await expect(output).toContainText("First-stage regression summary");
  await expect(status).toHaveAttribute("data-state", "done");

  // Only the selected lines run.
  await source.fill("display 111\ndisplay 222\ndisplay 333");
  await source.evaluate((area) => {
    area.focus();
    area.setSelectionRange(14, 18);
    document.dispatchEvent(new Event("selectionchange"));
  });
  const selection = page.locator("#console-run-selection");
  await expect(selection).toBeVisible();
  await menu(page, "#console-reset");
  await source.evaluate((area) => {
    area.focus();
    area.setSelectionRange(14, 18);
    document.dispatchEvent(new Event("selectionchange"));
  });
  await selection.click();
  await expect(output).toContainText("222");
  await expect(output).not.toContainText("111");
  await expect(output).not.toContainText("333");

  // A variable's name goes into the do-file where the cursor is.
  await command.fill("sysuse study, clear");
  await command.press("Enter");
  await expect(page.locator("#console-memory")).toContainText(
    "24 observations",
  );
  await source.fill("summarize ");
  await page.locator(".console-name", { hasText: "attendance" }).click();
  await expect(source).toHaveValue("summarize attendance");

  // Night results is kept for the next visit.
  const scheme = page.locator("#console-scheme");
  await menu(page);
  await scheme.click();
  await expect(page.locator("#console-window")).toHaveAttribute(
    "data-scheme",
    "night",
  );
  await expect(page.locator(".console-number").first()).toBeVisible();
  await expect(page.locator("#console-window")).toHaveCSS(
    "background-color",
    "rgb(23, 25, 27)",
  );
  const night = await new AxeBuilder({ page })
    .include("#console-window")
    .analyze();
  expect(night.violations.map((v) => v.id)).toEqual([]);
  await page.reload();
  await expect(status).toHaveText("Ready.");
  await expect(scheme).toHaveAttribute("aria-pressed", "true");

  // The list of commands can be searched.
  await drawer(page, "commands");
  await page.locator("#console-filter").fill("marg");
  await expect(page.locator("#console-commands li:visible")).toHaveText([
    "margins",
    "marginsplot",
  ]);
  await page.locator("#console-filter").fill("reghdfe");
  await expect(page.locator("#console-found")).toContainText(
    "No command here is called reghdfe",
  );
});

test("results arrive at once when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-output")).toContainText("F(  1,");
  await expect(page.locator(".console-record.is-arriving")).toHaveCount(0);
  const graph = page.locator("img.console-graph");
  expect(await graph.getAttribute("src")).not.toContain("keyframes");
});

test("the map builds do-files from linked steps and runs them step by step", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-mode-map").click();
  await expect(page.locator("#console-download-shortcut")).toHaveText(
    "Download Map project ZIP",
  );
  await expect(page.locator("#console-map")).toBeVisible();
  await expect(page.locator(".console-code")).toBeHidden();
  const steps = page.locator(".map-step"),
    code = page.locator("#mapcode-view");
  await expect(steps).toHaveCount(7);
  await expect(page.locator(".map-link")).toHaveCount(6);
  await expect(steps.first().locator(".map-code")).toHaveText(
    "sysuse schools, clear",
  );
  // The do-file the map writes is beside it, a line for each command.
  await expect(code.locator(".mapcode-line")).toHaveCount(7);
  await expect(code).toContainText("main.do");
  // The dataset's variables are offered before anything has run.
  await expect(page.locator(".map-name")).toHaveCount(9);

  // Running the map marks each step and keeps each step's result on its card.
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText(/Ran 7 commands in/);
  await expect(page.locator('.map-step[data-state="done"]')).toHaveCount(7);
  await expect(page.locator("#console-output")).toContainText(
    ". regress posttest treated pretest ses, vce(cluster school)",
  );
  const firstModel = page.locator('.map-step[data-kind="model"]').first();
  await expect(firstModel.locator(".map-estimate").first()).toHaveText(
    /^-?[\d.]+$/,
  );
  await firstModel.locator(".map-peek").click();
  await expect(firstModel.locator(".map-output")).toContainText(
    "Std. err. adjusted for 24 clusters in school",
  );
  await firstModel.locator(".map-output-close").click();
  await expect(page.locator(".map-output")).toHaveCount(0);
  await firstModel.locator(".map-inspect").click();
  const evidence = page.locator("#map-inspector .map-fit-evidence");
  await expect(evidence).toContainText("Fit evidence");
  await expect(evidence).toContainText("source rows used at fit");
  await expect(evidence).toContainText("clustered by school");
  await evidence.locator(".map-fit-coefficients summary").click();
  await expect(evidence.locator(".map-fit-interval")).not.toHaveCount(0);
  await expect(evidence.locator(".map-fit-compare select")).toHaveCount(1);
  await expect(evidence.locator(".map-fit-comparison")).toContainText(
    "480 shared source rows · 0 only in this fit · 0 only in the other fit",
  );
  await expect(evidence.locator(".map-comparison-sample-note")).toContainText(
    "same source rows",
  );
  await expect(
    evidence.locator(".map-comparison-assumptions > div"),
  ).toHaveCount(2);
  await expect(evidence.locator(".map-comparison-term")).not.toHaveCount(0);
  await expect(evidence.locator(".map-comparison-chart")).not.toHaveCount(0);
  await expect(evidence.locator(".map-comparison-value").first()).toContainText(
    "This fit:",
  );
  await expect(page.locator('.map-step[data-kind="model"]').last()).toHaveClass(
    /is-compared/,
  );
  await expect(page.locator(".map-overview-node.is-compared")).toHaveAttribute(
    "aria-label",
    /comparison fit/,
  );
  await evidence.locator(".map-fit-full-audit").click();
  await expect(page.locator("#drawer-models")).toHaveAttribute("open", "");

  // A step added after a model can ask about that model; it starts open.
  const model = page.locator('.map-step[data-kind="model"]').last();
  await addAfter(model, "after");
  await expect(steps).toHaveCount(8);
  const fresh = page
    .locator(".map-step", { has: page.locator('[data-field="what"]:visible') })
    .last();
  await fresh.locator('[data-field="what"]').selectOption("estat ic");
  await expect(fresh.locator(".map-code")).toHaveText("estat ic");
  await expect(code.locator(".mapcode-line")).toHaveCount(8);
  await fresh.locator(".map-run").click();
  await expect(page.locator("#console-output")).toContainText(
    "Akaike's information criterion",
  );

  // A step that is not filled in says so and cannot be run alone.
  await addAfter(steps.first(), "generate");
  const empty = page.locator('.map-step[data-complete="false"]');
  await expect(empty).toHaveCount(1);
  await expect(empty.locator(".map-run")).toBeDisabled();
  // A variable chosen above the map goes to the field last used.
  await empty.locator('[data-field="expression"]').focus();
  await page.locator(".map-name", { hasText: /^pretest$/ }).click();
  await expect(empty.locator('[data-field="expression"]')).toHaveValue(
    "pretest",
  );
  await empty.locator('[data-field="name"]').fill("copy");
  await expect(
    page.locator(".map-code", { hasText: "generate copy = pretest" }),
  ).toHaveCount(1);
  // The line it wrote appears in the do-file, marked as just changed.
  await expect(
    code.locator(".mapcode-line", { hasText: "generate copy = pretest" }),
  ).toHaveCount(1);

  // Steps after "Start a do-file" go to a file of their own.
  const last = page.locator('.map-step[data-kind="generate"]');
  await addAfter(last, "file");
  const file = page.locator('.map-step[data-kind="file"]');
  await file.locator('[data-field="name"]').fill("checks");
  await addAfter(file, "look");
  await expect(code.locator(".mapcode-name")).toHaveText([
    "main.do",
    "checks.do",
  ]);
  await expect(code).toContainText('do "checks.do"');

  // The map is kept, and can be opened as do-files that run together.
  await page.reload();
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await expect(page.locator(".map-step")).toHaveCount(11);
  await menu(page, "#map-export");
  await expect(page.locator("#console-map")).toBeHidden();
  await expect(page.locator(".console-tab")).toHaveText([
    "main.do",
    "checks.do",
  ]);
  await expect(page.locator("#console-source")).toHaveValue(
    /^sysuse schools, clear\n[^]*estat ic\ngenerate copy = pretest\ndo "checks.do"\n$/,
  );
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText(/Ran \d+ commands/);
  await expect(page.locator("#console-output")).toContainText(
    '. do "checks.do"',
  );

  // Another starting map replaces it; a failing step says why on its card.
  await page.locator("#console-mode-map").click();
  await page.locator("#map-starter").selectOption("trial");
  await expect(page.locator(".map-step")).toHaveCount(7);
  const keep = page.locator('.map-step[data-kind="keep"]');
  await openCard(keep);
  await keep.locator('[data-field="condition"]').fill("nothing == 1");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText(/return code 111/);
  await expect(keep).toHaveAttribute("data-state", "error");
  await expect(keep.locator(".map-problem")).toContainText("nothing not found");
  await expect(page.locator("#fox-says")).toContainText("r(111)");
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("a Map project reopens its linked steps without replacing the previous Map or claiming live fits", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-mode-map").click();
  const model = page.locator('.map-step[data-kind="model"]').first();
  await openCard(model);
  await model.locator('[data-field="predictors"]').fill("treated pretest");
  await expect(page.locator("#mapcode-view")).toContainText(
    "regress posttest treated pretest, vce(cluster school)",
  );
  const downloadEvent = page.waitForEvent("download");
  await menu(page, "#console-download");
  const download = await downloadEvent;
  const archive = await fs.readFile(await download.path());
  expect(
    Object.hasOwn(unzipSync(archive), "analysis-project/session/map.json"),
  ).toBe(true);

  await page.locator("#map-starter").selectOption("panel");
  await expect(page.locator("#mapcode-view")).toContainText("sysuse firms");
  await page.locator("#console-project-file").setInputFiles({
    name: "analysis-project.zip",
    mimeType: "application/zip",
    buffer: archive,
  });
  await expect(page.locator("#console-project-open-map")).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("stataverse:console:map:v1")).steps[0]
          .fields.dataset,
    ),
  ).toBe("firms");
  await page.locator("#console-project-open-map").click();
  await expect(page.locator("#mapcode-view")).toContainText(
    "regress posttest treated pretest, vce(cluster school)",
  );
  await expect(page.locator('.map-step[data-state="done"]')).toHaveCount(0);
  await expect(page.locator(".map-fit-evidence")).toHaveCount(0);
  await expect(page.locator("#console-project-next")).toHaveText(
    "Run saved Map",
  );
  await page.locator("#console-project-next").click();
  await expect(page.locator("#console-status")).toContainText(/Ran 7 commands/);
  await expect(page.locator('.map-step[data-state="done"]')).toHaveCount(7);
  await expect(
    page.locator('.map-overview-node[data-state="done"]'),
  ).toHaveCount(7);
  await page.reload();
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await menu(page, "#map-restore-previous");
  await expect(page.locator("#mapcode-view")).toContainText("sysuse firms");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("a reopened Map shows read-only fit summaries until an edit or rerun", async ({
  page,
}) => {
  await page.addInitScript(
    (saved) => {
      localStorage.setItem("stataverse:console:map:v1", JSON.stringify(saved));
    },
    buildMap([
      "data",
      { dataset: "schools" },
      [
        "generate",
        { name: "sparse", expression: "pretest if _n > 12" },
        [
          "model",
          {
            command: "regress",
            outcome: "posttest",
            predictors: "treated sparse",
            options: "vce(cluster school)",
          },
        ],
        [
          "model",
          {
            command: "regress",
            outcome: "posttest",
            predictors: "treated pretest",
            options: "vce(cluster school)",
          },
        ],
      ],
    ]),
  );
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-mode-map").click();
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText(/Ran 4 commands in/);
  const pending = page.waitForEvent("download");
  await menu(page, "#console-download");
  const downloaded = await pending;
  const archive = await fs.readFile(await downloaded.path());
  const evidence = JSON.parse(
    strFromU8(unzipSync(archive)["analysis-project/session/map-evidence.json"]),
  );
  expect(evidence.fits).toHaveLength(2);
  expect(evidence.fits[0].fit.sampleAudit.distinctUsed).toBe(468);
  expect(evidence.fits[1].fit.sampleAudit.distinctUsed).toBe(480);

  await page.locator("#map-starter").selectOption("panel");
  await page.locator("#console-project-file").setInputFiles({
    name: "analysis-project.zip",
    mimeType: "application/zip",
    buffer: archive,
  });
  await expect(page.locator("#console-project-open-map")).toBeVisible();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.stack));
  await page.locator("#console-project-open-map").click();
  expect(pageErrors).toEqual([]);
  await expect(page.locator("#console-status")).toContainText(
    "linked Map is open with read-only fit summaries",
  );
  const models = page.locator('.map-step[data-kind="model"]');
  await expect(models.first().locator(".map-row-flow")).toContainText(
    "Saved fit · 468 of 480 distinct rows used at fit",
  );
  await expect(models.last().locator(".map-row-flow")).toContainText(
    "Saved fit · 480 of 480 distinct rows used at fit",
  );
  await expect(page.locator(".map-overview-node").nth(2)).toHaveAttribute(
    "aria-label",
    /Saved fit · 468 of 480 distinct rows used at fit/,
  );
  await expect(page.locator(".map-trail-step").nth(2)).toContainText(
    "Saved · 468 / 480 fit rows",
  );
  await expect(page.locator(".map-trail-step").nth(2)).toHaveAttribute(
    "title",
    /saved summary; rerun for a live fit/,
  );
  await expect(page.locator('.map-step[data-state="done"]')).toHaveCount(0);
  await models.first().locator(".map-inspect").click();
  const inspector = page.locator("#map-inspector");
  await expect(inspector.locator(".map-fit-saved-note").first()).toContainText(
    "read-only summary from the project ZIP, not a live estimate",
  );
  await expect(inspector.locator(".map-fit-comparison")).toContainText(
    "Individual overlap is unavailable",
  );
  await expect(inspector.locator(".map-comparison-sample-note")).toContainText(
    "counts alone cannot establish",
  );
  await expect(inspector.locator(".map-comparison-term")).not.toHaveCount(0);
  await expect(models.last()).toHaveClass(/is-compared/);
  await expect(inspector.locator(".map-fit-diagnostics")).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  if (await inspector.evaluate((node) => node.matches(":modal")))
    await inspector.locator("#map-inspector-close").click();
  const generate = page.locator('.map-step[data-kind="generate"]');
  await openCard(generate);
  await generate
    .locator('[data-field="expression"]')
    .fill("pretest if _n > 20");
  await expect(models.first().locator(".map-row-flow")).toBeHidden();
  await expect(models.last().locator(".map-row-flow")).toBeHidden();

  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText(/Ran 4 commands in/);
  await expect(models.first().locator(".map-row-flow")).toContainText(
    "460 of 480 distinct rows used at fit",
  );
  await expect(models.first().locator(".map-row-flow")).not.toContainText(
    "Saved fit",
  );
});

test("Map reports when browser storage cannot keep its steps", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "stataverse:console:map:v1")
        throw new DOMException("Storage is full", "QuotaExceededError");
      return write.call(this, key, value);
    };
  });
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-mode-map").click();
  await expect(page.locator("#map-save-state")).toHaveAttribute(
    "data-state",
    "new",
  );
  const model = page.locator('.map-step[data-kind="model"]').first();
  await openCard(model);
  await model.locator('[data-field="predictors"]').fill("treated pretest");
  await expect(page.locator("#map-save-state")).toHaveAttribute(
    "data-state",
    "error",
  );
  await expect(page.locator("#map-save-state")).toContainText(
    "Download a Map project ZIP before leaving",
  );
});

test("Map sample trace keeps fit-time excluded observations after a later fit", async ({
  page,
}) => {
  await page.addInitScript(
    (saved) => {
      localStorage.setItem("stataverse:console:map:v1", JSON.stringify(saved));
    },
    buildMap([
      "data",
      { dataset: "schools" },
      [
        "generate",
        { name: "sparse", expression: "pretest if _n > 12" },
        [
          "model",
          {
            command: "regress",
            outcome: "posttest",
            predictors: "treated sparse",
            options: "vce(cluster school)",
          },
        ],
        [
          "model",
          {
            command: "regress",
            outcome: "posttest",
            predictors: "treated pretest",
            options: "vce(cluster school)",
          },
        ],
      ],
    ]),
  );
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-mode-map").click();
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText(/Ran 4 commands in/);
  const models = page.locator('.map-step[data-kind="model"]');
  await expect(
    page.locator('.map-step[data-kind="data"] .map-row-flow'),
  ).toHaveText("480 rows in memory after this step");
  await expect(
    page.locator('.map-step[data-kind="generate"] .map-row-flow'),
  ).toBeHidden();
  await expect(models.first().locator(".map-row-flow")).toContainText(
    "468 of 480 distinct rows used at fit",
  );
  await expect(models.last().locator(".map-row-flow")).toContainText(
    "480 of 480 distinct rows used at fit",
  );
  await expect(page.locator(".map-trail-step").nth(2)).toContainText(
    "468 / 480 fit rows",
  );
  await expect(page.locator(".map-trail-step").nth(3)).toContainText(
    "480 / 480 fit rows",
  );
  await expect(page.locator(".map-overview-node").nth(2)).toHaveAttribute(
    "aria-label",
    /468 of 480 distinct rows used at fit/,
  );
  await models.first().locator(".map-inspect").click();
  const inspector = page.locator("#map-inspector");
  await expect(inspector.locator(".map-fit-sample")).toContainText(
    "468 of 480 source rows used at fit",
  );
  await expect(inspector.locator(".map-fit-comparison")).toContainText(
    "468 shared source rows · 0 only in this fit · 12 only in the other fit",
  );
  await inspector.locator(".map-fit-diagnostics summary").click();
  await expect(inspector.locator(".console-diagnostic-readout")).toContainText(
    "Fit observation",
  );
  await expect(inspector.locator(".console-diagnostic-note")).toContainText(
    "468 of 468 fitted source rows plotted",
  );
  await inspector.locator(".map-sample-differences summary").click();
  await expect(inspector.locator(".map-sample-differences")).toContainText(
    "Other fit only · 12",
  );
  await expect(inspector.locator(".map-sample-differences")).toContainText(
    "Fit-time observation 1 · missing outcome or predictor value",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const sampleAudit = inspector.locator(".map-sample-trace");
  await expect(sampleAudit).not.toHaveAttribute("open", "");
  await sampleAudit.locator("summary").click();
  const stage = inspector.locator(".map-sample-stage").first();
  await expect(stage).toContainText("12 removed");
  await stage.click();
  await expect(
    inspector.locator(".map-sample-stage-detail").first(),
  ).toContainText("1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12");
  await inspector
    .locator(".map-sample-difference-group")
    .last()
    .locator(".map-fit-inspect-row")
    .first()
    .click();
  await expect(inspector.locator(".console-diagnostic-readout")).toContainText(
    "Fit observation 1:",
  );
  await expect(inspector.locator(".console-diagnostic-note")).toContainText(
    "480 of 480 fitted source rows plotted",
  );
  if (await inspector.evaluate((node) => node.matches(":modal")))
    await inspector.locator("#map-inspector-close").click();
  await models.last().locator(".map-inspect").click();
  await expect(inspector.locator(".map-fit-sample")).toContainText(
    "480 of 480 source rows used at fit",
  );
  await expect(inspector.locator(".map-sample-stage")).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await inspector.locator(".map-fit-diagnostics summary").click();
  await expect(inspector.locator(".console-diagnostic-readout")).toContainText(
    "Fit observation",
  );
  await inspector.getByRole("button", { name: "View current row" }).click();
  await expect(page.locator("#browse-where")).toContainText(
    "Showing browse in",
  );
  if (page.viewportSize().width < 500)
    await expect(inspector).not.toHaveAttribute("open", "");
});

test("Map shows changed row count on a filtering step", async ({ page }) => {
  await page.addInitScript(
    (saved) => {
      localStorage.setItem("stataverse:console:map:v1", JSON.stringify(saved));
    },
    buildMap([
      "data",
      { dataset: "schools" },
      ["keep", { condition: "_n > 12" }],
    ]),
  );
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-mode-map").click();
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText(/Ran 2 commands in/);
  await expect(
    page.locator('.map-step[data-kind="keep"] .map-row-flow'),
  ).toHaveText(
    "468 rows in memory after this step (12 fewer than parent step)",
  );
});

test("Map evidence trail exposes sample changes and follows keyboard selection", async ({
  page,
}) => {
  await page.addInitScript(
    (saved) => {
      localStorage.setItem("stataverse:console:map:v1", JSON.stringify(saved));
    },
    buildMap([
      "data",
      { dataset: "schools" },
      [
        "keep",
        { condition: "_n > 12" },
        [
          "model",
          {
            command: "regress",
            outcome: "posttest",
            predictors: "treated pretest",
            options: "vce(cluster school)",
          },
        ],
      ],
    ]),
  );
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-mode-map").click();
  await expect(page.locator(".console-heading h1")).toHaveText("Map");
  const trail = page.locator("#map-evidence-trail");
  const steps = trail.locator(".map-trail-step");
  await expect(steps).toHaveCount(3);
  await expect(steps.nth(2)).toContainText("Not run");
  await steps.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(steps.nth(1)).toBeFocused();
  await expect(steps.nth(1)).toHaveAttribute("aria-current", "step");
  await expect(page.locator(".map-step").nth(1)).toHaveClass(/is-selected/);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText(/Ran 3 commands in/);
  await expect(steps.nth(1)).toContainText("468 rows in memory");
  await expect(steps.nth(2)).toContainText("468 / 468 fit rows");
  await expect(steps.nth(2)).toHaveAttribute(
    "title",
    /after step 2: completed, 468 of 468 distinct rows used at fit/,
  );
  await steps.nth(1).focus();
  await page.keyboard.press("End");
  await expect(steps.nth(2)).toBeFocused();
  await expect(page.locator("#map-inspector")).toContainText(
    "regress posttest treated pretest",
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});

test("map navigation keeps its view and exposes the selected step", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-mode-map").click();
  await expect(page.locator("#map-jump option")).toHaveCount(7);
  const overview = page.locator("#map-overview-board");
  await expect(overview.locator(".map-overview-node")).toHaveCount(7);
  await page.locator("#map-fit").click();
  const before = await page.locator("#map-zoom-level").textContent();
  const frameBefore = await page
    .locator("#map-overview-viewport")
    .evaluate((node) => parseFloat(node.style.width));
  await page.locator("#map-zoom-in").click();
  const after = await page.locator("#map-zoom-level").textContent();
  expect(after).not.toBe(before);
  await expect
    .poll(() =>
      page
        .locator("#map-overview-viewport")
        .evaluate((node) => parseFloat(node.style.width)),
    )
    .toBeLessThan(frameBefore);
  if (page.viewportSize().width < 500) {
    const leftBefore = await page
      .locator("#map-scroll")
      .evaluate((node) => node.scrollLeft);
    const box = await overview.boundingBox();
    await overview.click({ position: { x: box.width - 8, y: box.height / 2 } });
    await expect
      .poll(() =>
        page.locator("#map-scroll").evaluate((node) => node.scrollLeft),
      )
      .toBeGreaterThan(leftBefore);
  }
  const model = page.locator('.map-step[data-kind="model"]').first();
  const modelIndex = await model.evaluate((node) =>
    [...node.parentElement.children].indexOf(node),
  );
  const modelInOverview = overview
    .locator(".map-overview-node")
    .nth(modelIndex);
  await modelInOverview.focus();
  await page.keyboard.press("Enter");
  await expect(modelInOverview).toHaveAttribute("aria-current", "step");
  await expect(model).toHaveClass(/is-selected/);
  await page.locator("#map-jump").selectOption({ index: modelIndex });
  await expect(model).toHaveClass(/is-selected/);
  await expect(page.locator("#map-inspector")).toContainText(
    "regress posttest treated",
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const head = model.locator(".map-head");
  await head.scrollIntoViewIfNeeded();
  const box = await head.boundingBox();
  const originalX = await model.evaluate((node) => node.offsetLeft);
  await page.mouse.move(box.x + 12, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 38, box.y + 10, { steps: 3 });
  await page.mouse.up();
  const movedX = await model.evaluate((node) => node.offsetLeft);
  expect(movedX).toBeGreaterThan(originalX + 10);
  const savedView = await page.locator("#map-zoom-level").textContent();
  await page.reload();
  await expect(page.locator("#console-map")).toBeVisible();
  await expect(page.locator("#map-zoom-level")).toHaveText(savedView);
  await expect(page.locator(".map-step")).toHaveCount(7);
  await expect(
    page.locator('.map-step[data-kind="model"]').first(),
  ).toHaveJSProperty("offsetLeft", movedX);
});

test("phone Map opens result-specific details without losing the graph", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-mode-map").click();
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText(/Ran 7 commands in/);
  const model = page.locator('.map-step[data-kind="model"]').first();
  const inspect = model.locator(".map-inspect");
  const sheet = page.locator("#map-inspector");
  await inspect.click();
  const viewport = await page.locator("#map-scroll").evaluate((node) => ({
    left: node.scrollLeft,
    top: node.scrollTop,
  }));
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveJSProperty("open", true);
  await expect(sheet.locator(".map-fit-evidence")).toContainText(
    "480 of 480 source rows used at fit",
  );
  await expect(sheet.locator("#map-inspector-close")).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(inspect).toBeFocused();
  expect(
    await page.locator("#map-scroll").evaluate((node) => ({
      left: node.scrollLeft,
      top: node.scrollTop,
    })),
  ).toEqual(viewport);
  await inspect.click();
  await sheet.getByRole("button", { name: "Show in do-file" }).click();
  await expect(sheet).toBeHidden();
  await expect(
    page
      .locator(".mapcode-line.is-linked")
      .filter({ hasText: "regress posttest treated" })
      .first(),
  ).toBeFocused();
  await inspect.click();
  const before = await sheet.locator("h3").innerText();
  await sheet.locator(".map-inspector-relations button").first().click();
  await expect(sheet).toBeVisible();
  await expect(sheet.locator("h3")).not.toHaveText(before);
  await expect(sheet.locator("h3")).toBeFocused();
  await sheet.locator("#map-inspector-close").click();
  await expect(sheet).toBeHidden();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("editing an upstream map step retires downstream fit evidence", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-mode-map").click();
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText(/Ran 7 commands in/);
  const model = page.locator('.map-step[data-kind="model"]').first();
  await model.locator(".map-inspect").click();
  await expect(page.locator("#map-inspector .map-fit-evidence")).toBeVisible();
  if (
    await page
      .locator("#map-inspector")
      .evaluate((node) => node.matches(":modal"))
  )
    await page.locator("#map-inspector-close").click();
  const data = page.locator('.map-step[data-kind="data"]');
  await openCard(data);
  await data.locator('[data-field="dataset"]').selectOption("labor");
  await expect(model.locator(".map-estimate")).toHaveCount(0);
  await expect(model.locator(".map-row-flow")).toBeHidden();
  await expect(page.locator("#map-inspector .map-fit-evidence")).toHaveCount(0);
  await expect(page.locator('.map-step[data-state="done"]')).toHaveCount(0);
});

test("the fox gives a tip and can be hidden; datasets load from their cards", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  const fox = page.locator("#fox-seat .fox");
  await expect(fox).toBeVisible();
  await fox.click();
  await expect(page.locator("#fox-says")).not.toBeEmpty();
  await menu(page, "#console-fox");
  await expect(fox).toBeHidden();
  await expect(page.locator("#fox-says")).toBeEmpty();
  await page.reload();
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await expect(page.locator("#fox-seat .fox")).toBeHidden();
  await expect(page.locator("#console-fox")).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  await expect(page.locator("#console-datasets li")).toHaveCount(9);
  await drawer(page, "data");
  await page.getByRole("button", { name: "Load trade" }).click();
  await expect(page.locator("#console-memory")).toContainText(
    "240 observations, 9 variables",
  );
  await expect(page.locator("#console-output")).toContainText(
    "Exporting country",
  );
  // The example menu is grouped, and every example is offered.
  await expect(page.locator("#console-example optgroup")).toHaveCount(4);
  await expect(page.locator("#console-example option")).toHaveCount(20);
  await page.locator("#console-example").selectOption("gravity");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText(/Ran \d+ commands/);
  await expect(page.locator("#console-output")).toContainText(
    "Poisson regression",
  );
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("a project has several do-files, a menu of patterns, and downloads as a folder", async ({
  page,
}) => {
  await page.goto("/Console/");
  const status = page.locator("#console-status"),
    source = page.locator("#console-source");
  await expect(status).toHaveText("Ready.");
  await expect(page.locator(".console-tab")).toHaveText(["main.do"]);
  await expect(page.locator("#console-tab-delete")).toBeDisabled();

  // A second file, named, that the first one runs.
  await menu(page, "#console-tab-new");
  await menu(page);
  await page.locator("#console-tab-name").fill("clean data");
  await page.locator("#console-tab-name").press("Enter");
  await expect(page.locator(".console-tab")).toHaveText([
    "main.do",
    "clean_data.do",
  ]);
  await source.fill("generate lwage = ln(wage)\n");
  await page.locator(".console-tab", { hasText: "main.do" }).click();
  await source.fill(
    'quietly sysuse labor, clear\ndo "clean_data.do"\nsummarize lwage\n',
  );
  await page.locator("#console-run").click();
  await expect(status).toHaveText(/Ran \d+ commands/);
  await expect(page.locator("#console-output")).toContainText(
    ". generate lwage = ln(wage)",
  );
  await expect(page.locator("#console-memory")).toContainText("12 variables");

  // The Insert menu puts a pattern on its own line at the cursor.
  await source.press("ControlOrMeta+End");
  await menu(page);
  await page.locator("#console-insert").selectOption({
    label: "Average effects: margins, dydx(*)",
  });
  await expect(source).toHaveValue(/summarize lwage\nmargins, dydx\(\*\)\n$/);
  await expect(page.locator("#console-insert optgroup")).toHaveCount(6);

  // Both files are kept between visits.
  await page.reload();
  await expect(status).toHaveText("Ready.");
  await expect(page.locator(".console-tab")).toHaveText([
    "main.do",
    "clean_data.do",
  ]);

  // The project downloads as a zip: the do-files, the data and a note.
  const waiting = page.waitForEvent("download");
  await menu(page, "#console-download");
  const download = await waiting;
  expect(download.suggestedFilename()).toBe("analysis-project.zip");
  const bytes = await (await download.createReadStream()).toArray(),
    text = Buffer.concat(bytes).toString("latin1");
  for (const name of [
    "analysis-project/main.do",
    "analysis-project/clean_data.do",
    "analysis-project/data/labor.dta",
    "analysis-project/README.txt",
  ])
    expect(text).toContain(name);
  // On the student's computer the quiet load keeps its prefix and uses
  // the bundled dataset rather than this site's sysuse library.
  expect(text).toContain('quietly use "data/labor.dta", clear');
  const portableScript = strFromU8(
    unzipSync(Buffer.concat(bytes))["analysis-project/main.do"],
  );
  expect(portableScript).not.toContain("sysuse labor");

  await page.locator(".console-tab", { hasText: "clean_data.do" }).click();
  await menu(page, "#console-tab-delete");
  await expect(page.locator(".console-tab")).toHaveText(["main.do"]);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("a downloaded project reopens in a fresh browser and reruns with its CSV", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-file").setInputFiles({
    name: "panel.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("x,y\n1,3\n2,5\n3,7\n4,9\n"),
  });
  await expect(page.locator("#console-status")).toContainText(
    "Added panel.csv",
  );
  await page.locator("#console-file").setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Keep this unreferenced file.\n"),
  });
  await expect(page.locator("#console-status")).toContainText(
    "Added notes.txt",
  );
  await page.locator("#drawer-data > summary").click();
  const notesDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download notes.txt" }).click();
  const savedNotes = await notesDownload;
  expect(savedNotes.suggestedFilename()).toBe("notes.txt");
  expect(
    Buffer.concat(
      await (await savedNotes.createReadStream()).toArray(),
    ).toString(),
  ).toBe("Keep this unreferenced file.\n");
  await menu(page);
  await page.locator("#console-tab-name").fill("panel_analysis");
  await page.locator("#console-tab-name").press("Enter");
  await page
    .locator("#console-source")
    .fill(
      'import delimited using "panel.csv", clear asdouble\nregress y x\nestimates store line',
    );
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 3 commands");
  const pending = page.waitForEvent("download");
  await menu(page, "#console-download");
  const download = await pending;
  const archive = Buffer.concat(
    await (await download.createReadStream()).toArray(),
  );
  expect(
    strFromU8(unzipSync(archive)["analysis-project/session/results.log"]),
  ).toContain(". regress y x");
  expect(strFromU8(unzipSync(archive)["analysis-project/notes.txt"])).toBe(
    "Keep this unreferenced file.\n",
  );
  expect(
    unzipSync(archive)["analysis-project/session/replay.json"],
  ).toBeDefined();
  const savedAudit = JSON.parse(
    strFromU8(unzipSync(archive)["analysis-project/session/model-audit.json"]),
  );
  expect(savedAudit.audit.models[0].specification).toBe("regress y x");
  expect(savedAudit.audit.models[0].observations).toBe(4);
  expect(savedAudit.audit.models[0].termConstruction.terms).toEqual([
    { term: "x", construction: "the value of x", status: "estimated" },
    {
      term: "_cons",
      construction: "A constant equal to 1",
      status: "estimated",
    },
  ]);
  expect(
    savedAudit.audit.models[0].preparationTrail.commands.map(
      (entry) => entry.text,
    ),
  ).toEqual([
    'import delimited using "panel.csv", clear',
    'import delimited using "panel.csv", clear asdouble',
  ]);

  const context = await page.context().browser().newContext();
  try {
    const reopened = await context.newPage();
    await reopened.goto("/Console/");
    await expect(reopened.locator("#console-status")).toHaveText("Ready.");
    await reopened.locator("#console-source").fill("display 99");
    await reopened.locator("#console-file").setInputFiles({
      name: "prior.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Only in the previous session.\n"),
    });
    await expect(reopened.locator("#console-own")).toContainText("prior.txt");
    await expect(reopened.locator("#console-status")).toContainText(
      "prior.txt is in memory now",
    );
    const beforeOpenMemory = await reopened
      .locator("#console-memory")
      .innerText();
    await reopened.locator("#console-project-file").setInputFiles({
      name: "analysis-project.zip",
      mimeType: "application/zip",
      buffer: archive,
    });
    await expect(reopened.locator("#console-status")).toContainText(
      "Opened panel_analysis.do, entered_commands.do from a project made with Econometrics Kit",
    );
    const arrival = reopened.locator("#console-project-arrival");
    await expect(arrival).toContainText(
      "saved results as a read-only snapshot",
    );
    await expect(
      arrival.getByRole("button", { name: "Inspect data" }),
    ).toBeHidden();
    await expect(reopened.locator("#console-saved-model-audit")).toBeVisible();
    await reopened.locator("#console-saved-model-audit > summary").click();
    await expect(
      reopened.locator("#console-saved-model-audit-content"),
    ).toContainText("regress y x");
    await expect(reopened.locator("#console-saved-model-audit")).toContainText(
      "Opening the ZIP does not restore live estimates",
    );
    expect(await reopened.locator("#console-memory").innerText()).toBe(
      beforeOpenMemory,
    );
    const command = reopened.locator("#console-command");
    for (const text of ["clear", "set obs 2", "generate z = _n"]) {
      await command.fill(text);
      await command.press("Enter");
    }
    await expect(reopened.locator("#console-memory")).toContainText(
      "2 observations, 1 variable",
    );
    const beforeVerify = await reopened.locator("#console-memory").innerText();
    await arrival.getByRole("button", { name: "Verify clean rerun" }).click();
    await expect(reopened.locator("#console-status")).toContainText(
      /Clean rerun verified: \d+ saved runs/,
    );
    await expect(arrival).toBeHidden();
    expect(await reopened.locator("#console-memory").innerText()).toBe(
      beforeVerify,
    );
    await menu(reopened, "#console-discard-replay");
    await expect(reopened.locator("#console-verify-project")).toHaveText(
      "Verify clean rerun of opened project",
    );
    expect(await reopened.locator("#console-memory").innerText()).toBe(
      beforeVerify,
    );
    await menu(reopened, "#console-verify-project");
    await expect(reopened.locator("#console-status")).toContainText(
      "Clean rerun verified",
    );
    let dismissReturnFiles = false;
    reopened.on("dialog", (dialog) => {
      if (dismissReturnFiles && dialog.message().startsWith("Files changed"))
        dialog.dismiss();
      else dialog.accept();
    });
    await reopened.evaluate(() => {
      window.originalFilePut = IDBObjectStore.prototype.put;
      let writes = 0;
      IDBObjectStore.prototype.put = function (...args) {
        if (++writes === 2)
          throw new DOMException("Storage full", "QuotaExceededError");
        return window.originalFilePut.apply(this, args);
      };
    });
    await menu(reopened, "#console-verify-project");
    await expect(reopened.locator("#console-status")).toContainText(
      "could not save its files",
    );
    expect(await reopened.locator("#console-memory").innerText()).toBe(
      beforeVerify,
    );
    const failedVisit = await context.newPage();
    await failedVisit.goto("/Console/");
    await expect(failedVisit.locator("#console-own")).toContainText(
      "prior.txt",
    );
    await expect(failedVisit.locator("#console-own")).toContainText(
      "panel.csv",
    );
    await failedVisit.close();
    await reopened.evaluate(() => {
      IDBObjectStore.prototype.put = window.originalFilePut;
    });
    await menu(reopened, "#console-verify-project");
    await expect(reopened.locator("#console-status")).toContainText(
      "Using the verified project",
    );
    await expect(reopened.locator("#console-memory")).toContainText(
      "4 observations, 3 variables",
    );
    const adoptedVisit = await context.newPage();
    await adoptedVisit.goto("/Console/");
    await expect(adoptedVisit.locator("#console-own")).toContainText(
      "panel.csv",
    );
    await expect(adoptedVisit.locator("#console-own")).toContainText(
      "notes.txt",
    );
    await expect(adoptedVisit.locator("#console-own")).not.toContainText(
      "prior.txt",
    );
    await adoptedVisit.close();
    await command.fill("display _b[x]");
    await command.press("Enter");
    await expect(reopened.locator("#console-output")).toContainText("2");
    const secondDownload = reopened.waitForEvent("download");
    await menu(reopened, "#console-download");
    const secondArchive = Buffer.concat(
      await (await (await secondDownload).createReadStream()).toArray(),
    );
    const secondContext = await page.context().browser().newContext();
    try {
      const again = await secondContext.newPage();
      await again.goto("/Console/");
      await again.locator("#console-project-file").setInputFiles({
        name: "restored-project.zip",
        mimeType: "application/zip",
        buffer: secondArchive,
      });
      await expect(again.locator("#console-status")).toContainText("Opened");
      await menu(again, "#console-verify-project");
      await expect(again.locator("#console-status")).toContainText(
        "Clean rerun verified",
      );
    } finally {
      await secondContext.close();
    }
    await reopened.locator("#console-file").setInputFiles({
      name: "newer.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Only in the adopted session.\n"),
    });
    await expect(reopened.locator("#console-own")).toContainText("newer.txt");
    dismissReturnFiles = true;
    await menu(reopened, "#console-return-session");
    await expect(reopened.locator("#console-memory")).toContainText(
      "4 observations, 3 variables",
    );
    await expect(reopened.locator("#console-own")).toContainText("newer.txt");
    dismissReturnFiles = false;
    await reopened.evaluate(() => {
      window.originalFilePut = IDBObjectStore.prototype.put;
      let writes = 0;
      IDBObjectStore.prototype.put = function (...args) {
        if (++writes === 2)
          throw new DOMException("Storage full", "QuotaExceededError");
        return window.originalFilePut.apply(this, args);
      };
    });
    await menu(reopened, "#console-return-session");
    await expect(reopened.locator("#console-status")).toContainText(
      "could not save its files",
    );
    await expect(reopened.locator("#console-memory")).toContainText(
      "4 observations, 3 variables",
    );
    await reopened.evaluate(() => {
      IDBObjectStore.prototype.put = window.originalFilePut;
    });
    await menu(reopened, "#console-return-session");
    await expect(reopened.locator("#console-status")).toContainText(
      "previous in-memory session is back",
    );
    await expect(reopened.locator("#console-memory")).toContainText(
      "2 observations, 1 variable",
    );
    await expect(reopened.locator("#console-variable-table")).toContainText(
      "z",
    );
    const returnedVisit = await context.newPage();
    await returnedVisit.goto("/Console/");
    await expect(returnedVisit.locator("#console-own")).toContainText(
      "prior.txt",
    );
    await returnedVisit.close();
    await expect(reopened.locator(".console-tab")).toHaveText([
      "main.do",
      "panel_analysis.do",
      "entered_commands.do",
    ]);
    await reopened.locator(".console-tab", { hasText: "main.do" }).click();
    await expect(reopened.locator("#console-source")).toHaveValue("display 99");
    await reopened
      .locator(".console-tab", { hasText: "panel_analysis.do" })
      .click();
    await expect(reopened.locator("#console-source")).toHaveValue(
      /import delimited using "panel.csv", clear asdouble/,
    );
    await expect(reopened.locator("#console-own")).toContainText("panel.csv");
    await expect(reopened.locator("#console-own")).toContainText("notes.txt");
    await reopened.locator("#console-run").click();
    await expect(reopened.locator("#console-status")).toContainText(
      "Ran 3 commands",
    );
    await expect(reopened.locator("#console-output")).toContainText(
      ". regress y x",
    );
    const alteredEntries = unzipSync(archive);
    const alteredManifest = JSON.parse(
      strFromU8(alteredEntries["analysis-project/session/replay.json"]),
    );
    alteredManifest.expectedDataSha256 = "0".repeat(64);
    alteredEntries["analysis-project/session/replay.json"] = strToU8(
      JSON.stringify(alteredManifest),
    );
    await reopened.locator("#console-project-file").setInputFiles({
      name: "changed-project.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(
        zip(
          Object.entries(alteredEntries).map(([name, data]) => ({
            name,
            data,
          })),
        ),
      ),
    });
    await expect(reopened.locator("#console-status")).toContainText("Opened");
    const beforeMismatch = await reopened
      .locator("#console-memory")
      .innerText();
    await menu(reopened, "#console-verify-project");
    await expect(reopened.locator("#console-status")).toContainText(
      "The recreated data differ from the saved dataset",
    );
    expect(await reopened.locator("#console-memory").innerText()).toBe(
      beforeMismatch,
    );
    await expect(reopened.locator("#console-verify-project")).toHaveText(
      "Verify clean rerun of opened project",
    );
  } finally {
    await context.close();
  }
});

test("a project chosen during Console startup opens after the file shelf", async ({
  page,
}) => {
  let delayed = false;
  await page.route("**/assets/js/console-worker.js*", async (route) => {
    delayed = true;
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });
  await page.goto("/Console/");
  await page.locator("#console-project-file").setInputFiles({
    name: "early-project.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(
      projectZip([{ name: "main.do", text: "clear\nset obs 2" }], []),
    ),
  });
  await expect(page.locator("#console-status")).toContainText("Opened");
  await expect(page.locator("#console-source")).toHaveValue(/set obs 2/);
  expect(delayed).toBe(true);
});

test("entered commands survive project export and clear on reset", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  const command = page.locator("#console-command");
  await command.fill("display 6 * 7");
  await command.press("Enter");
  await expect(page.locator("#console-output")).toContainText("42");
  const pending = page.waitForEvent("download");
  await menu(page, "#console-download");
  const download = await pending;
  const archive = Buffer.concat(
    await (await download.createReadStream()).toArray(),
  );
  const entries = unzipSync(archive);
  expect(
    strFromU8(entries["analysis-project/session/entered-commands.do"]),
  ).toContain("display 6 * 7");
  const project = JSON.parse(
    strFromU8(entries["analysis-project/session/project.json"]),
  );
  expect(project.enteredCommands).toBe("display 6 * 7");

  const context = await page.context().browser().newContext();
  try {
    const reopened = await context.newPage();
    await reopened.goto("/Console/");
    await expect(reopened.locator("#console-status")).toHaveText("Ready.");
    await reopened.locator("#console-project-file").setInputFiles({
      name: "analysis-project.zip",
      mimeType: "application/zip",
      buffer: archive,
    });
    await expect(reopened.locator(".console-tab")).toHaveText([
      "main.do",
      "entered_commands.do",
    ]);
    await reopened
      .locator(".console-tab", { hasText: "entered_commands.do" })
      .click();
    await expect(reopened.locator("#console-source")).toHaveValue(
      /display 6 \* 7/,
    );
    await reopened.locator("#console-run").click();
    await expect(reopened.locator("#console-output")).toContainText("42");
    await menu(reopened, "#console-reset");
    await expect(reopened.locator("#console-status")).toContainText(
      "The session was cleared",
    );
    const afterReset = reopened.waitForEvent("download");
    await menu(reopened, "#console-download");
    const resetArchive = Buffer.concat(
      await (await (await afterReset).createReadStream()).toArray(),
    );
    expect(
      unzipSync(resetArchive)["analysis-project/session/entered-commands.do"],
    ).toBeUndefined();
  } finally {
    await context.close();
  }
});

test("the analysis trail keeps editor and command runs in order across reopen", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  const source = page.locator("#console-source");
  await source.fill("display 2");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 1 command");
  const command = page.locator("#console-command");
  await command.fill("display 3");
  await command.press("Enter");
  await expect(page.locator("#console-output")).toContainText(". display 3");
  await source.fill("summarize absent");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "return code 111",
  );
  await menu(page, "#console-view-trail");
  await expect(page.locator("#console-action-trail")).toBeVisible();
  await expect(page.locator("#console-action-trail-text")).toContainText(
    "return code 111",
  );

  const pending = page.waitForEvent("download");
  await menu(page, "#console-download");
  const archive = Buffer.concat(
    await (await (await pending).createReadStream()).toArray(),
  );
  const trail = JSON.parse(
    strFromU8(unzipSync(archive)["analysis-project/session/action-trail.json"]),
  );
  expect(trail.replayable).toBe(false);
  expect(
    trail.sessions[0].events
      .filter((event) => event.kind === "run")
      .map((event) => [event.source, event.outcome]),
  ).toEqual([
    ["display 2", "return code 0"],
    ["display 3", "return code 0"],
    ["summarize absent", "return code 111"],
  ]);
  expect(
    trail.sessions[0].events.some(
      (event) => event.kind === "script" && event.text === "display 2",
    ),
  ).toBe(true);

  const context = await page.context().browser().newContext();
  try {
    const reopened = await context.newPage();
    await reopened.goto("/Console/");
    await expect(reopened.locator("#console-status")).toHaveText("Ready.");
    await reopened.locator("#console-project-file").setInputFiles({
      name: "analysis-project.zip",
      mimeType: "application/zip",
      buffer: archive,
    });
    await expect(reopened.locator("#console-status")).toContainText(
      "The saved analysis trail is available below",
    );
    await reopened.locator("#console-action-trail > summary").click();
    await expect(reopened.locator("#console-action-trail-text")).toContainText(
      "summarize absent",
    );
    expect(
      (await new AxeBuilder({ page: reopened }).analyze()).violations,
    ).toEqual([]);
    const next = reopened.waitForEvent("download");
    await menu(reopened, "#console-download");
    const copy = Buffer.concat(
      await (await (await next).createReadStream()).toArray(),
    );
    const copied = JSON.parse(
      strFromU8(unzipSync(copy)["analysis-project/session/action-trail.json"]),
    );
    expect(copied.sessions[0]).toEqual(trail.sessions[0]);
  } finally {
    await context.close();
  }
});

test("a DTA file and an analysis script can be added, and a map started from the data", async ({
  page,
}) => {
  const fs = await import("node:fs");
  await page.goto("/Console/");
  const status = page.locator("#console-status");
  await expect(status).toHaveText("Ready.");
  await page.locator("#console-file").setInputFiles([
    {
      name: "survey.dta",
      mimeType: "application/octet-stream",
      buffer: fs.readFileSync("tests/fixtures/dta/fromstata118.dta"),
    },
    {
      name: "extra steps.do",
      mimeType: "text/plain",
      buffer: Buffer.from("describe\n"),
    },
  ]);
  await expect(status).toContainText("Added survey.dta: 3 rows, 7 variables.");
  await expect(status).toContainText("Opened extra_steps.do");
  await expect(page.locator("#console-output")).toContainText(
    '. use "survey.dta", clear',
  );
  await expect(page.locator("#console-output")).toContainText(
    "A double, with a long label",
  );
  await expect(page.locator("#console-memory")).toContainText(
    "3 observations, 7 variables",
  );
  // The untouched example is replaced by the imported script; it is not
  // kept as an empty second tab that looks like the student's work.
  await expect(page.locator(".console-tab")).toHaveText(["extra_steps.do"]);
  await expect(page.locator("#console-tabs-bar")).toBeHidden();

  // A file that is not data is refused with a reason.
  await page.locator("#console-file").setInputFiles({
    name: "book.rds",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("X\n"),
  });
  await expect(status).toContainText("book.rds is an R file");
  await page.locator("#console-file").setInputFiles({
    name: "broken.dta",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("not a dataset at all"),
  });
  await expect(status).toContainText("this is not a .dta file");
  await expect(page.locator("#console-own li")).toHaveCount(1);

  // A map can start from the file, and a download carries it.
  await drawer(page, "data");
  await page.getByRole("button", { name: "Start a map from it" }).click();
  await expect(page.locator(".map-step")).toHaveCount(1);
  await expect(page.locator(".map-code")).toHaveText('use "survey.dta", clear');
  await addAfter(page, "look");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText(/Ran 2 commands/);
  const waiting = page.waitForEvent("download");
  await menu(page, "#console-download");
  const bytes = await (await (await waiting).createReadStream()).toArray(),
    text = Buffer.concat(bytes).toString("latin1");
  expect(text).toContain("analysis-project/survey.dta");
  expect(text).toContain('use "survey.dta", clear');

  await page.locator("#console-mode-write").click();
  await page.getByRole("button", { name: "Remove survey.dta" }).click();
  await expect(page.locator("#console-own li")).toHaveCount(0);
  await expect(page.locator("#console-files")).not.toContainText("survey.dta");
});

test("the first screen is the editor, Run and Results; the rest is one step away", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  // Run is in view without scrolling, on a laptop and on a phone.
  await expect(page.locator("#console-run")).toBeInViewport();
  await expect(page.locator("#console-source")).toBeInViewport();
  if (page.viewportSize().width <= 600) {
    const source = await page.locator("#console-source").boundingBox();
    expect(source.y).toBeLessThan(650);
    expect(source.y + 3 * 20).toBeLessThan(page.viewportSize().height);
  }
  // Nothing below the work is open until it is asked for.
  for (const id of ["variables", "data", "commands", "about"])
    await expect(page.locator(`#drawer-${id}`)).not.toHaveAttribute("open");
  await expect(page.locator(".console-menu-panel")).toBeHidden();
  await expect(page.locator("#console-tabs-bar")).toBeHidden();
  await expect(page.locator("#console-run-selection")).toBeHidden();
  // The save-state disclosure is visible before editing, so the first screen
  // includes it alongside the controls and still keeps the copy concise.
  await expect(page.locator("#console-save-state")).toContainText(
    "Scripts are saved in this browser",
  );
  await expect(page.locator("#console-download-shortcut")).toBeInViewport();
  await expect(page.locator("#console-download-shortcut")).toBeEnabled();
  expect(
    (await page.locator("#console-download-shortcut").boundingBox()).height,
  ).toBeGreaterThanOrEqual(36);
  const words = await page.evaluate(() => {
    let count = 0;
    const walker = document.createTreeWalker(
      document.querySelector("main"),
      NodeFilter.SHOW_TEXT,
    );
    for (let node; (node = walker.nextNode());) {
      const parent = node.parentElement;
      if (
        parent.closest(
          "#console-source, #console-highlight, #console-gutter, option, .sr-only",
        ) ||
        !parent.checkVisibility() ||
        parent.getBoundingClientRect().top >= window.innerHeight ||
        parent.getBoundingClientRect().bottom <= 0
      )
        continue;
      count += (node.textContent.trim().match(/\S+/g) ?? []).length;
    }
    return count;
  });
  // The short Results guide and the three actionable session states remain
  // visible without opening a drawer or crowding Run off the first viewport.
  expect(words).toBeLessThan(115);
  expect(words).toBeGreaterThan(5);

  // The menu opens, offers its groups, and closes on Escape and after a choice.
  await page.locator("#console-more > summary").click();
  await expect(page.locator(".console-menu-panel")).toBeVisible();
  await expect(page.locator(".console-menu-group:visible h3")).toHaveText([
    "Do-file",
    "Project",
    "View",
  ]);
  await page.keyboard.press("Escape");
  await expect(page.locator(".console-menu-panel")).toBeHidden();
  await page.locator("#console-more > summary").click();
  await page.locator("#console-tab-new").click();
  await expect(page.locator(".console-menu-panel")).toBeHidden();
  // A second file brings the tabs.
  await expect(page.locator(".console-tab")).toHaveText(["main.do", "part.do"]);

  // Running opens the list of variables by itself, once.
  await page.locator(".console-tab", { hasText: "main.do" }).click();
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toHaveText(/Ran \d+ commands/);
  await expect(page.locator("#drawer-variables")).toHaveAttribute("open", "");
  await expect(page.locator("#console-memory")).toContainText(
    "24 observations",
  );

  // In the map the first step is in view, and the menu offers the map's tools.
  await page.locator("#console-mode-map").click();
  await expect(page.locator(".map-step").first()).toBeInViewport();
  await expect(page.locator("#console-run")).toHaveText("Run map");
  await page.locator("#console-more > summary").click();
  await expect(page.locator(".console-menu-group:visible h3")).toHaveText([
    "Map",
    "Project",
    "View",
  ]);
  // A collapsed card exposes inspection and step insertion.
  const card = page.locator(".map-step").nth(1);
  await page.keyboard.press("Escape");
  await expect(card.locator(".map-inspect")).toBeVisible();
  await expect(card.locator("button:visible, select:visible")).toHaveCount(2);
  await card.locator(".map-kind").click();
  await expect(card.locator(".map-run")).toBeVisible();
  // The data in memory downloads as a Stata dataset.
  const waiting = page.waitForEvent("download");
  await menu(page, "#console-download-data");
  expect((await waiting).suggestedFilename()).toBe("data.dta");
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("a line of the do-file and what it printed point at each other", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  const source = page.locator("#console-source"),
    lineOf = (pattern) =>
      source.evaluate(
        (node, text) =>
          node.value.split("\n").findIndex((line) => line.startsWith(text)) + 1,
        pattern,
      ),
    caretOn = (line) =>
      source.evaluate((node, to) => {
        let at = 0;
        for (let k = 1; k < to; k++) at = node.value.indexOf("\n", at) + 1;
        node.focus();
        node.setSelectionRange(at, at);
      }, line),
    ticks = () =>
      page
        .locator(".gutter-line[data-state]")
        .evaluateAll((nodes) => nodes.map((node) => Number(node.textContent)));
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 9");
  // Every line that ran is ticked in the gutter; comments and blanks are not.
  const regress = await lineOf("regress");
  expect(await ticks()).toHaveLength(9);
  expect(await ticks()).toContain(regress);
  // The caret on a line lights what that line printed.
  await caretOn(regress);
  const lit = page.locator(".console-record.is-linked");
  await expect(lit).toHaveCount(1);
  await expect(lit).toContainText(". regress score hours attendance");
  await expect(page.locator("#console-band")).toBeVisible();
  // Selecting a command in Results puts the caret on its line.
  await page
    .locator(".console-record.has-line .console-command", {
      hasText: "tabulate",
    })
    .click();
  await expect(source).toBeFocused();
  expect(
    await source.evaluate(
      (node) => node.value.slice(0, node.selectionStart).split("\n").length,
    ),
  ).toBe(await lineOf("tabulate"));
  // A line added above moves the ticks down with their lines.
  const before = await ticks();
  await source.evaluate((node) => node.setSelectionRange(0, 0));
  await page.keyboard.type("* a note\n");
  expect(await ticks()).toEqual(before.map((line) => line + 1));
  // Editing a line that ran removes its tick; the others stay.
  await caretOn((await lineOf("regress")) + 0);
  await page.keyboard.type(" ");
  expect(await ticks()).toHaveLength(8);
  // A run that stops marks the line that stopped it, and shows the error.
  await source.evaluate((node) => {
    node.setSelectionRange(node.value.length, node.value.length);
  });
  await page.keyboard.type("\nsummarize nosuchvar\ndisplay 1");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    "return code 111",
  );
  const stopped = page.locator('.gutter-line[data-state="error"]');
  await expect(stopped).toHaveCount(1);
  expect(Number(await stopped.textContent())).toBe(
    await lineOf("summarize nosuchvar"),
  );
  await expect(page.locator("#console-fault")).toBeVisible();
  await expect(page.locator(".console-error").last()).toBeInViewport();
  // Table rules are drawn, and are still text.
  await expect(page.locator(".console-rule").first()).toHaveText(/^-{4,}/);
  // Clearing the session clears the marks. The do-file changed the data,
  // so the page asks first, as Stata warns before changed data are lost.
  const asked = [];
  page.once("dialog", (dialog) => {
    asked.push(dialog.message());
    dialog.accept();
  });
  await menu(page, "#console-reset");
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain("changed since they were last saved");
  await expect(page.locator(".gutter-line[data-state]")).toHaveCount(0);
  await expect(page.locator("#console-fault")).toBeHidden();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("a map card and its results point at each other", async ({ page }) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-mode-map").click();
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran");
  const model = page.locator('.map-step[data-kind="model"]').first();
  await model.hover();
  await expect(page.locator(".console-record.is-linked").first()).toContainText(
    ". regress",
  );
  await expect(page.locator(".map-port")).not.toHaveCount(0);
  // Selecting a command in Results finds its card.
  await page
    .locator(".console-record[data-step] .console-command", {
      hasText: "estimates store",
    })
    .first()
    .click();
  await expect(page.locator(".map-step.is-linked")).toContainText(
    "estimates store",
  );
});

test("the monospace is served by the site and keeps columns aligned", async ({
  page,
}) => {
  const remote = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") remote.push(request.url());
  });
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText("Ran 9");
  const measured = await page.evaluate(async () => {
    await document.fonts.ready;
    const output = document.getElementById("console-output"),
      per = (text) => {
        const span = document.createElement("span");
        span.textContent = text;
        output.append(span);
        const width = span.getBoundingClientRect().width / text.length;
        span.remove();
        return width;
      };
    return {
      loaded: [...document.fonts].some(
        (face) =>
          face.family.includes("Econometrics Kit Mono") &&
          face.status === "loaded",
      ),
      widths: ["iiii", "MMMM", "----+----", ">= != -> <=", "0123"].map(per),
    };
  });
  expect(measured.loaded).toBe(true);
  // Every character is as wide as every other; no ligature joins two.
  for (const width of measured.widths)
    expect(Math.abs(width - measured.widths[0])).toBeLessThan(0.01);
  // One copy of the font is fetched, not two.
  expect(remote).toHaveLength(1);
  for (const url of remote)
    expect(new URL(url).origin).toBe(new URL(page.url()).origin);
});
