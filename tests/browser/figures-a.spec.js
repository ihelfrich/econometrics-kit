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

test("the t figure reveals the quadrupled n, then scrubs by keyboard and pointer", async ({
  page,
  isMobile,
}) => {
  const errors = watchErrors(page);
  await page.goto("/Learn/Figures/?figure=scrub-t");
  const verdict = page.locator(".figure-verdict");
  await expect(verdict).toContainText(
    "The 95 percent interval, [−1.33, 9.33], includes zero",
  );
  await expect(verdict).toContainText("p-value is 0.130");
  await expect(page.locator(".figure-worked")).toHaveAttribute("inert", "");
  const form = page.locator(".figure-predict");
  await form.getByLabel("It becomes about half as wide.").check();
  await form.getByRole("button", { name: "Commit my prediction" }).click();
  const result = form.locator(".figure-predict-result");
  await expect(result).toContainText(
    "the interval narrowing from [−1.33, 9.33] to [1.50, 6.50], 0.47 times as wide",
  );
  await expect(result).toContainText("from 2.131 to 1.998");
  await expect(result).toContainText("Your prediction holds.");
  const n = page.getByRole("slider", { name: "Sample size n" });
  await expect(n).toHaveAttribute("aria-valuenow", "64");
  await expect(page.locator('.figure-readouts [data-bind="sd"]')).toHaveText(
    "10.0",
  );
  await expect(page.locator('.figure-readouts [data-bind="se"]')).toHaveText(
    "1.25",
  );
  await expect(verdict).toContainText("excludes zero");

  // Keyboard: the mean change down by ten steps, the level to its top.
  const estimate = page.getByRole("slider", { name: "Mean change, in hours" });
  await estimate.focus();
  await estimate.press("Shift+ArrowDown");
  await expect(estimate).toHaveText("3.0");
  const level = page.getByRole("slider", {
    name: "Confidence level, in percent",
  });
  await level.focus();
  await level.press("End");
  await expect(level).toHaveText("99.5");
  await expect(verdict).toContainText("The 99.5 percent interval");
  await expect(page.locator(".figure-caption")).toContainText(
    "hold 0.5 percent between them",
  );

  // Pointer: drag n to the left.
  if (!isMobile) {
    const box = await n.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 120, box.y + box.height / 2, {
      steps: 6,
    });
    await page.mouse.up();
    expect(Number(await n.getAttribute("aria-valuenow"))).toBeLessThan(64);
  }
  await page
    .getByRole("button", { name: "Back to the opening numbers" })
    .click();
  await expect(verdict).toContainText("[−1.33, 9.33]");
  await expect(n).toHaveAttribute("aria-valuenow", "16");
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("the FWL panels open after the prediction and keep the two slopes equal", async ({
  page,
  isMobile,
}) => {
  const errors = watchErrors(page);
  await page.goto("/Learn/Figures/?figure=fwl-panels");
  const multiple = page.locator('.figure-readouts [data-bind="multiple"]');
  const fwl = page.locator('.figure-readouts [data-bind="fwl"]');
  await expect(page.locator('.figure-readouts [data-bind="raw"]')).toHaveText(
    "1.805166",
  );
  await expect(multiple).toHaveText("after the prediction");
  const form = page.locator(".figure-predict");
  await form.getByLabel("Flatter.").check();
  await form.getByRole("button", { name: "Commit my prediction" }).click();
  const result = form.locator(".figure-predict-result");
  await expect(result).toContainText(
    "You predicted flatter; the figure shows the slope flattening from 1.81 to 1.11",
  );
  await expect(result).toContainText("Your prediction holds.");
  await expect(multiple).toHaveText("1.111748");
  await expect(fwl).toHaveText("1.111748");

  // The equality survives any setting.
  const rho = page.getByLabel("Correlation of x and z, ρ");
  await rho.focus();
  await rho.press("End");
  await expect(page.locator(".figure-slider-value").first()).toHaveText("0.90");
  expect(await multiple.textContent()).toBe(await fwl.textContent());
  expect(await multiple.textContent()).not.toBe("1.111748");
  const gamma = page.getByLabel("Effect of z on y, γ");
  await gamma.focus();
  await gamma.press("Home");
  expect(await multiple.textContent()).toBe(await fwl.textContent());

  // Follow an observation by slider, then by clicking a point.
  const follow = page.getByLabel("Follow observation");
  await follow.focus();
  await follow.press("ArrowRight");
  await expect(page.locator(".figure-caption")).toContainText(
    "observation 2 in every panel",
  );
  if (!isMobile) {
    const bottom = page.locator(".figure-plot").nth(2);
    const target = bottom.locator(".plot-data circle").nth(10);
    const cx = await target.getAttribute("cx");
    await target.click({ force: true });
    await expect(bottom.locator(".plot-overlay circle")).toHaveAttribute(
      "cx",
      cx,
    );
  }
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("the OVB figure predicts the sign, checks γ·δ to the last digit and shows two worlds", async ({
  page,
  isMobile,
}) => {
  const errors = watchErrors(page);
  await page.goto("/Learn/Figures/?figure=ovb-sliders");
  const read = (key) => page.locator(`.figure-readouts [data-bind="${key}"]`);
  await expect(read("short")).toHaveText("1.70");
  await expect(read("product")).toHaveText("0.820305");
  await expect(read("difference")).toHaveText("0.820305");
  const form = page.locator(".figure-predict");
  await form.getByLabel("Below 1.").check();
  await form.getByRole("button", { name: "Commit my prediction" }).click();
  const result = form.locator(".figure-predict-result");
  await expect(result).toContainText(
    "You predicted below 1; the figure shows the short slope falling to −0.30",
  );
  await expect(result).toContainText("Your prediction holds.");
  await expect(read("bias")).toHaveText("2.00 × −0.50 = −1.00");

  // World B leaves the same records.
  await page.getByLabel("World B: x does nothing").check();
  await expect(read("beta")).toHaveText("0");
  await expect(read("short")).toHaveText("−0.30");
  expect(await read("product").textContent()).toBe(
    await read("difference").textContent(),
  );
  await expect(page.getByLabel("Effect of z on y, γ")).toBeDisabled();
  await page.getByLabel("World A: x raises y by 1").check();
  await expect(read("beta")).toHaveText("1");

  // Keyboard: γ to zero, then world B, where z′ is x rescaled.
  const gamma = page.getByLabel("Effect of z on y, γ");
  await gamma.focus();
  for (let i = 0; i < 20; i++) await gamma.press("ArrowLeft");
  await expect(page.locator(".figure-slider-value").first()).toHaveText("0.0");
  await expect(page.locator(".figure-verdict")).toContainText(
    "has no effect on y",
  );
  await page.getByLabel("World B: x does nothing").check();
  await expect(read("long")).toHaveText("undefined");
  await expect(page.locator(".figure-verdict")).toContainText(
    "world B's z′ is x itself",
  );
  await page.getByLabel("World A: x raises y by 1").check();

  // Pointer: drag the dot in the sign chart into the lower-right quadrant.
  if (!isMobile) {
    const chart = page.locator(".figure-controls .figure-plot");
    const dot = chart.locator(".ovb-marker circle").first();
    const box = await dot.boundingBox();
    const area = await chart.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      area.x + area.width * 0.8,
      area.y + area.height * 0.7,
      {
        steps: 6,
      },
    );
    await page.mouse.up();
    await expect(page.locator(".figure-verdict")).toContainText("lowers y");
    await expect(page.locator(".figure-verdict")).toContainText(
      "rises as x rises",
    );
  }
  expect(await read("product").textContent()).toBe(
    await read("difference").textContent(),
  );
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("with reduced motion the coverage run and the OVB move finish at once", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/Learn/Figures/?figure=ci-coverage");
  await page.locator(".figure-predict").getByLabel("About half.").check();
  await page.getByRole("button", { name: "Commit my prediction" }).click();
  await expect(page.locator(".figure-predict-result")).toContainText(
    "73.0 percent of conventional intervals",
  );
  await expect(page.locator(".figure-predict-result")).toContainText(
    "The figure disagrees",
  );
  await expect(page.locator(".figure-progress")).not.toHaveAttribute(
    "aria-busy",
    "true",
  );
  await page.goto("/Learn/Figures/?figure=ovb-sliders");
  await page.locator(".figure-predict").getByLabel("Above 1.").check();
  await page.getByRole("button", { name: "Commit my prediction" }).click();
  await expect(page.locator(".figure-predict-result")).toContainText(
    "falling to −0.30",
  );
  await expect(page.getByLabel("Slope of z on x, δ")).toHaveValue("-0.5");
  expect(errors).toEqual([]);
});
