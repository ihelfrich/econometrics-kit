import { test, expect } from "@playwright/test";

test("a failed replace leaves the visible Console dataset unchanged", async ({
  page,
}) => {
  await page.goto("/Console/");
  await expect(page.locator("#console-status")).toHaveText("Ready.");
  const editor = page.locator("#console-source");
  await editor.fill(
    'clear\nset obs 3\ngenerate str20 pattern=cond(_n==1,"a",cond(_n==2,"a++","a"))\ngenerate byte x=0\nreplace x=regexm("a",pattern)\nlist x, noobs clean',
  );
  await page.locator("#console-run").click();
  await expect(page.locator("#console-output")).toContainText(
    "possessive quantifier",
  );
  // The script stops at the error; the next command is issued interactively.
  const line = page.locator("#console-command");
  await line.fill("list x, noobs clean");
  await line.press("Enter");
  await expect(
    page.locator("#console-output .console-record").last(),
  ).toContainText(/0\s+0\s+0/);
});
