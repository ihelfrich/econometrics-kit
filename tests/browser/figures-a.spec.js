import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const noOverflow = async (page) =>
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBe(0);

const watchErrors = (page) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};

test("the coverage figure asks first, then shows coverage failing with the wrong unit", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto("/Learn/Figures/?figure=ci-coverage");
  const conv = page.locator('.figure-readouts [data-bind="conv"]');
  const clus = page.locator('.figure-readouts [data-bind="clus"]');
  await expect(conv).toHaveText("95.4% (± 0.5)");
  await expect(page.locator(".figure-controls")).toHaveAttribute("inert", "");
  await expect(page.locator(".figure-plot polyline")).toHaveCount(101);
  const form = page.locator(".figure-predict");
  await form.getByLabel("About 75 percent.").check();
  await form.getByRole("button", { name: "Commit my prediction" }).click();
  const result = form.locator(".figure-predict-result");
  await expect(result).toContainText(
    "You predicted about 75 percent; the figure shows 73.0 percent of conventional intervals covering the truth, down from 95.4 percent with independent pupils",
    { timeout: 15000 },
  );
  await expect(result).toContainText("Your prediction holds.");
  await expect(conv).toHaveText("73.0% (± 1.0)");
  await expect(clus).toHaveText("94.8% (± 0.5)");
  await expect(page.locator(".figure-controls")).not.toHaveAttribute(
    "inert",
    "",
  );
  await expect(page.getByLabel("Pupils share a school shock")).toBeChecked();
  await expect(page.getByLabel("Intraclass correlation ρ")).toBeEnabled();

  // Same studies, cluster-robust widths.
  await page.getByLabel("Cluster-robust").check();
  await expect(page.locator(".figure-caption")).toContainText(
    "cluster-robust 95 percent interval",
  );
  await expect(page.locator(".figure-verdict")).toContainText(
    "94.8 percent of 2,000 cluster-robust intervals",
  );

  // Few schools, by keyboard.
  const schools = page.getByLabel("Schools G");
  await schools.focus();
  await schools.press("Home");
  await expect(page.locator(".figure-progress")).toContainText(
    "2,000 studies run",
    { timeout: 15000 },
  );
  await expect(page.locator(".figure-verdict")).toContainText(
    "92.7 percent of 2,000 cluster-robust intervals",
  );
  await expect(page.locator('.figure-readouts [data-bind="eff"]')).toHaveText(
    "41 of 120",
  );
  await page.locator(".figure-computes summary").click();
  await expect(page.locator(".figure-computes-body")).toContainText(
    "Cluster-robust standard error (CR1)",
  );
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
});
