import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { replaceEditor } from "./editor-helpers.js";
import { readProjectZip } from "../../src/console-project.js";
import fs from "node:fs/promises";

test("Practice sends changed data and saved work to Console while remaining open", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/Learn/");
  await page.locator("#free-mode").click();
  await replaceEditor(page, "keep if hours >= 4");
  await page.locator("#run").click();
  await expect(page.locator("#dataset-count")).toContainText("18");
  await replaceEditor(page, "regress score hours attendance");
  const popup = page.waitForEvent("popup");
  await page.locator("#practice-console-open").click();
  const consolePage = await popup;
  consolePage.on("pageerror", (error) => errors.push(error.message));
  await expect(consolePage.locator("#console-project-arrival")).toBeVisible();
  await expect(consolePage.locator("#console-source")).toHaveValue(
    /current-data\.csv/,
  );
  await expect(consolePage.locator("#console-source")).not.toHaveValue(
    /regress score hours attendance/,
  );
  await consolePage.locator("#console-project-next").click();
  await expect(
    consolePage.locator("#console-data-overview-label"),
  ).toContainText("18 rows");
  await expect(page.locator("#dataset-count")).toContainText("18");
  await expect(page.locator("#command-editor")).toContainText(
    "regress score hours attendance",
  );
  await expect(page.locator("#practice-console-status")).toContainText(
    "Practice stays open",
  );
  for (const surface of [page, consolePage]) {
    expect(
      await surface.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(
      await surface.evaluate(() => document.documentElement.clientWidth),
    );
  }
  await page.locator("#export-open").click();
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#download-console-project").click();
  const downloaded = await downloadPromise;
  const project = readProjectZip(
    new Uint8Array(await fs.readFile(await downloaded.path())),
  );
  expect(project.files.map((file) => file.name)).toContain("current-data.csv");
  expect(project.scripts.map((script) => script.name)).toContain(
    "editor-draft.do",
  );
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(audit.violations.map((violation) => violation.id)).toEqual([]);
  expect(errors).toEqual([]);
});

test("imported Practice data and provenance travel in the Console ZIP", async ({
  page,
}) => {
  const source = "Worker ID,Score\n001,4\n002,NA\n003,8\n";
  await page.goto("/Learn/");
  await page.locator("#import-open").click();
  await page.locator("#csv-file").setInputFiles({
    name: "own-data.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(source),
  });
  await page.locator("#csv-missing").fill("NA");
  await page.locator("#csv-missing").press("Tab");
  await page.locator("#csv-confirm").click();
  await expect(page.locator("#dataset-origin")).toHaveText("Imported locally");
  const popup = page.waitForEvent("popup");
  await page.locator("#practice-console-open").click();
  const consolePage = await popup;
  await expect(consolePage.locator("#console-project-arrival")).toBeVisible();
  await consolePage.locator("#console-project-next").click();
  await expect(
    consolePage.locator("#console-data-overview-label"),
  ).toContainText("3 rows");
  await page.locator("#export-open").click();
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#download-console-project").click();
  const project = readProjectZip(
    new Uint8Array(await fs.readFile(await (await downloadPromise).path())),
  );
  const raw = project.files.find((file) => /-source\.txt$/.test(file.name));
  expect(raw).toBeDefined();
  expect(new TextDecoder().decode(raw.data)).toBe(source);
  expect(project.scripts[0].text).toContain("stringcols(1)");
  expect(project.scripts[0].text).toContain("numericcols(2)");
});
