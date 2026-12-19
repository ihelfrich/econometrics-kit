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
