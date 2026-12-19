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

const readout = (page, key) =>
  page.locator(`.figure-readouts [data-bind="${key}"]:visible`);

test("the attenuation figure asks for a slope, then flips the sign and moves the noise to y", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/Learn/Figures/?figure=attenuation");
  const slope = readout(page, "slope");
  await expect(slope).toHaveText("2.00");
  await expect(readout(page, "lambda")).toHaveText("1.00");
  await expect(page.locator(".figure-controls")).toHaveAttribute("inert", "");
  const form = page.locator(".figure-predict");
  await form.getByLabel("Predicted slope").fill("1");
  await form.getByRole("button", { name: "Commit my prediction" }).click();
  const result = form.locator(".figure-predict-result");
  await expect(result).toContainText(
    "You predicted 1.00; the figure shows a fitted slope of 0.99: with λ = 0.50",
  );
  await expect(result).toContainText("Your prediction holds.");
  await expect(slope).toHaveText("0.99");
  await expect(page.locator(".figure-slider-value")).toHaveText("1.00");

  const negative = page.getByRole("button", {
    name: "Make the true slope negative",
  });
  await negative.click();
  await expect(negative).toHaveAttribute("aria-pressed", "true");
  await expect(slope).toHaveText("−0.99");
  await expect(page.locator(".figure-verdict")).toContainText(
    "the bias is toward zero, not downward",
  );
  await negative.click();
  await page.getByRole("button", { name: "Noise in y" }).click();
  await expect(slope).toHaveText("1.98");
  await expect(readout(page, "resid")).toHaveText("1.38");
  await page.getByRole("button", { name: "Noise in x" }).click();

  // Keyboard: the slider to its end.
  const slider = page.getByLabel("Noise variance");
  await slider.focus();
  await slider.press("End");
  await expect(page.locator(".figure-slider-value")).toHaveText("3.00");
  await expect(readout(page, "lambda")).toHaveText("0.25");
  await page.locator(".figure-computes summary").click();
  await expect(page.locator(".figure-computes-body")).toContainText("λβ");
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("the logit figure asks where the effect peaks, then moves the marker by keys and pointer", async ({
  page,
  isMobile,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/Learn/Figures/?figure=logit-curve");
  await expect(readout(page, "p")).toHaveText("0.14");
  await expect(readout(page, "me")).toHaveText("0.073");
  await expect(readout(page, "ame")).toHaveText("0.110");
  await expect(readout(page, "mem")).toHaveText("0.132");
  await expect(readout(page, "pStep")).toHaveText("0.14 → 0.23");
  await expect(readout(page, "slip")).toHaveText("0.26");
  await expect(page.locator(".figure-drawing")).toHaveAttribute("inert", "");
  const form = page.locator(".figure-predict");
  await form.getByLabel("Where the probability is one half.").check();
  await form.getByRole("button", { name: "Commit my prediction" }).click();
  const result = form.locator(".figure-predict-result");
  await expect(result).toContainText(
    "the figure shows the marginal effect peaking at 0.150 = 0.6/4 where the probability is 0.50",
  );
  await expect(result).toContainText("Your prediction holds.");
  const marker = page.getByRole("slider", {
    name: "Hours of study at the marker",
  });
  await expect(marker).toHaveAttribute("aria-valuenow", "5.0");
  await expect(readout(page, "me")).toHaveText("0.150");

  // Keyboard: one hour to the right, where the slip leaves the scale.
  await marker.focus();
  await marker.press("Shift+ArrowRight");
  await expect(marker).toHaveAttribute("aria-valuenow", "6.0");
  await expect(readout(page, "slip")).toHaveText("1.18, not a probability");
  await marker.press("ArrowLeft");
  await expect(marker).toHaveAttribute("aria-valuenow", "5.9");
  await marker.press("Home");
  await expect(readout(page, "x")).toHaveText("0.0");

  // The odds-ratio step can be scrubbed with the keys.
  const scrub = page.getByRole("slider", {
    name: "Hours added in the odds-ratio panel",
  });
  await scrub.focus();
  await scrub.press("ArrowRight");
  await expect(scrub).toHaveText("1.5");

  await page
    .getByRole("button", { name: "Move the marker to the mean of x" })
    .click();
  await expect(marker).toHaveAttribute("aria-valuenow", "3.8");

  if (!isMobile) {
    const dot = marker.locator(".drag-point-dot");
    const box = await dot.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 120, box.y, { steps: 6 });
    await page.mouse.up();
    const now = Number(await marker.getAttribute("aria-valuenow"));
    expect(now).toBeGreaterThan(5);
    await expect(page.locator(".figure-verdict")).toContainText(
      `At ${now.toFixed(1)} hours`,
    );
  }
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("the DiD and discontinuity pictures each ask first, then respond to their controls", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/Learn/Figures/?figure=did-rd-pictures");
  const didView = page.getByRole("button", {
    name: "Difference-in-differences",
  });
  const rdView = page.getByRole("button", { name: "Regression discontinuity" });
  await expect(didView).toHaveAttribute("aria-pressed", "true");
  await expect(readout(page, "a")).toHaveText("10.03");
  await expect(readout(page, "b")).toHaveText("1.94");
  await expect(readout(page, "c")).toHaveText("0.97");
  const d = readout(page, "d");
  await expect(d).toHaveText("1.99");
  let form = page.locator(".figure-predict:visible");
  await form.getByLabel("It rises by about 1.").check();
  await form.getByRole("button", { name: "Commit my prediction" }).click();
  await expect(form.locator(".figure-predict-result")).toContainText(
    "the figure shows d rising from 1.99 to 2.99",
  );
  await expect(d).toHaveText("2.99");
  await expect(page.locator(".figure-verdict:visible")).toContainText(
    "counts that as effect",
  );
  // Switching the d term off puts the treated group on the dashed line.
  const dTerm = page.getByRole("button", { name: /^Term d·treat×post/ });
  await dTerm.click();
  await expect(dTerm).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".figure-verdict:visible")).toContainText(
    "With d switched off",
  );
  await dTerm.press("Enter");
  await expect(dTerm).toHaveAttribute("aria-pressed", "true");
  const delta = page.getByLabel("Extra trend δ");
  await delta.focus();
  await delta.press("Home");
  await expect(d).toHaveText("0.49");

  await rdView.click();
  await expect(rdView).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Extra trend δ")).toBeHidden();
  const jump = readout(page, "jump");
  await expect(jump).toHaveText("0.96");
  form = page.locator(".figure-predict:visible");
  await form.getByLabel("It moves toward the true jump of 1.").check();
  await form.getByRole("button", { name: "Commit my prediction" }).click();
  await expect(form.locator(".figure-predict-result")).toContainText(
    "the jump moving from 0.19 with bandwidth 1 to 1.11 with bandwidth 0.25",
  );
  await expect(jump).toHaveText("1.11");
  await expect(
    page.getByRole("button", { name: "Make the truth curved" }),
  ).toHaveAttribute("aria-pressed", "true");
  const bandwidth = page.getByLabel("Bandwidth h");
  await bandwidth.focus();
  await bandwidth.press("End");
  await expect(jump).toHaveText("0.19");
  await expect(page.locator(".figure-verdict:visible")).toContainText(
    "the jump is biased",
  );
  await didView.click();
  await expect(d).toHaveText("0.49");
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("the weak-instrument figure runs its Monte Carlo after a prediction and on every slider", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/Learn/Figures/?figure=weak-iv");
  await expect(readout(page, "tslsMedian")).toHaveText("1.00");
  await expect(readout(page, "olsMedian")).toHaveText("1.40");
  await expect(readout(page, "medianF")).toHaveText("49.9");
  await expect(readout(page, "weakShare")).toHaveText("0%");
  await expect(page.locator(".figure-controls")).toHaveAttribute("inert", "");
  const form = page.locator(".figure-predict");
  await form.getByLabel("Near the median OLS estimate.").check();
  await form.getByRole("button", { name: "Commit my prediction" }).click();
  const result = form.locator(".figure-predict-result");
  await expect(result).toContainText(
    "the figure shows the 2SLS median at 1.48, beside the OLS median at 1.50",
    { timeout: 15000 },
  );
  await expect(result).toContainText("Your prediction holds.");
  await expect(readout(page, "farShare")).toHaveText("48%");
  await expect(page.locator(".figure-verdict")).toContainText(
    "2SLS has drifted almost all the way to OLS",
  );

  // Keyboard: a larger sample, then a strong first stage again.
  const n = page.getByLabel("Sample size n");
  await n.focus();
  await n.press("End");
  await expect(page.locator(".figure-progress")).toContainText(
    "1,000 samples of 1000 drawn",
    { timeout: 15000 },
  );
  const pi = page.getByLabel("First-stage strength π");
  await pi.focus();
  await pi.press("End");
  await expect(page.locator(".figure-verdict")).toContainText(
    "the first stage is strong",
    { timeout: 15000 },
  );
  await expect(readout(page, "weakShare")).toHaveText("0%");
  await page.getByRole("button", { name: "Draw again" }).click();
  await expect(page.locator(".figure-draw-status")).toContainText("new run 1");
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
});
