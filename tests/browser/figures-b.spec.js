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
