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

test("the Path lists eight stages, routes learners and shows progress from this browser", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/Learn/Path/");
  await expect(page.locator("h1")).toHaveText("The Path");
  await expect(
    page.locator('nav[aria-label="Main navigation"] a').first(),
  ).toHaveText("Path");
  await expect(
    page.locator('nav[aria-label="Main navigation"] a', { hasText: "Path" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".path-stage")).toHaveCount(8);
  await expect(page.locator("#stage-3 h2")).toHaveText(
    "Specification and interpretation",
  );
  // Headings carry the stage's title alone, with no stage label.
  for (const heading of await page.locator(".path-stage h2").allTextContents())
    expect(heading).not.toMatch(/stage/i);

  // Where to start: three learners, three stages.
  const routes = page.locator(".path-start-card a");
  await expect(routes).toHaveCount(3);
  expect(await routes.evaluateAll((links) => links.map((a) => a.hash))).toEqual(
    ["#stage-0", "#stage-2", "#stage-4"],
  );

  // Each stage lists a figure, a drill set and a problem set, and keeps its
  // contract collapsed until asked.
  for (let id = 0; id < 8; id++) {
    const stage = page.locator(`#stage-${id}`);
    await expect(stage.locator('li[data-kind="figure"]').first()).toBeVisible();
    await expect(
      stage.locator('li[data-kind="drill-set"]').first(),
    ).toBeVisible();
    await expect(
      stage.locator('li[data-kind="problem-set"]').first(),
    ).toBeVisible();
    await expect(stage.locator(".path-contract dl")).toBeHidden();
  }
  const contract = page.locator("#stage-1 .path-contract");
  await contract.locator("summary").click();
  await expect(contract.locator("dt")).toHaveCount(7);
  await expect(contract).toContainText("The claim the evidence licenses");
  await expect(
    page.locator('#stage-2 li[data-kind="figure"] a').first(),
  ).toHaveAttribute("href", "../../Learn/Figures/?figure=leverage-drag");

  // Progress: one starter problem complete and some drills answered.
  await expect(page.locator('[data-progress="0"]')).toContainText(
    "0 of 10 Console problems complete",
  );
  await page.evaluate(() => {
    localStorage.setItem(
      "ek-problems-v1",
      JSON.stringify({
        "study-first-model": {
          started: true,
          parts: {
            a: { checked: true, answered: true },
            b: { checked: true, answered: true },
            c: { checked: true, answered: true },
          },
        },
      }),
    );
    localStorage.setItem(
      "ek-drills-v1",
      JSON.stringify({
        sets: { "licensed-claim": { attempts: 6, correct: 4, streak: 2 } },
      }),
    );
  });
  await page.reload();
  await expect(page.locator('[data-progress="0"]')).toHaveText(
    "1 of 10 Console problems complete; 6 drill items answered, 4 correct.",
  );
  await expect(
    page.locator('.path-overview [data-stage="0"] .path-overview-progress'),
  ).toHaveText("1 of 10 problems");
  // Malformed drill storage is ignored rather than breaking the page.
  await page.evaluate(() => localStorage.setItem("ek-drills-v1", "{oops"));
  await page.reload();
  await expect(page.locator('[data-progress="0"]')).toContainText(
    "no drills answered yet",
  );
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("the figure gallery lists figures by stage and opens one", async ({
  page,
}) => {
  await page.goto("/Learn/Figures/");
  await expect(page.locator(".figure-card")).toHaveCount(10);
  await expect(page.locator('.figure-card[data-ready="true"]')).toHaveCount(10);
  await expect(
    page.locator('.figure-card[data-figure="weak-iv"]'),
  ).not.toContainText("Being built");
  await expect(page.locator("#figures-stage-1")).toHaveText(
    "Variation and uncertainty",
  );
  await expect(page.locator("#figures-stage-1")).toContainText(
    "Variation and uncertainty",
  );
  await page.locator('.figure-card[data-figure="weak-iv"] a').click();
  await expect(page).toHaveURL(/\?figure=weak-iv$/);
  await expect(page.locator("#figures-title")).toHaveText("Weak instruments");
  await expect(page.locator(".kit-figure")).toBeVisible();
  await page.goto("/Learn/Figures/?figure=nothing-here");
  await expect(page.locator("#figures-intro")).toContainText(
    "There is no figure called",
  );
  await expect(page.locator(".figure-card")).toHaveCount(10);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("the leverage figure asks first, then moves points by keyboard and pointer", async ({
  page,
  isMobile,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/Learn/Figures/?figure=leverage-drag");
  const slope = page.locator('.figure-readouts [data-bind="slope"]');
  await expect(slope).toHaveText("0.50");
  await expect(page.locator('.figure-readouts [data-bind="h"]')).toHaveText(
    "0.42",
  );
  await expect(page.locator('.figure-readouts [data-bind="cook"]')).toHaveText(
    "1.53",
  );
  await expect(
    page.locator('.figure-readouts [data-bind="without"]'),
  ).toHaveText("0.63");
  // The drawing waits for a prediction.
  await expect(page.locator(".figure-drawing")).toHaveAttribute("inert", "");
  const form = page.locator(".figure-predict");
  await form.getByRole("button", { name: "Commit my prediction" }).click();
  await expect(form.locator(".figure-predict-result")).toContainText(
    "Choose one answer first",
  );
  await form.getByLabel("More than the middle point.").check();
  await form.getByRole("button", { name: "Commit my prediction" }).click();
  const result = form.locator(".figure-predict-result");
  await expect(result).toContainText(
    "You predicted more than the middle point; the figure shows the slope rising by 0.22, from 0.50 to 0.73",
  );
  await expect(result).toContainText("by less than 0.01");
  await expect(result).toContainText("Your prediction holds.");
  await expect(slope).toHaveText("0.73");
  await expect(page.locator(".figure-drawing")).not.toHaveAttribute(
    "inert",
    "",
  );

  // Keyboard: the first point, up by 3 with Shift.
  const first = page.getByRole("button", { name: /^Point 1 of 20/ });
  await first.focus();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  for (let i = 0; i < 3; i++) await first.press("Shift+ArrowUp");
  await expect(first).toHaveAttribute("aria-label", /x 0\.7, y 4\.9/);
  await expect(slope).not.toHaveText("0.73");
  const afterKeys = await slope.textContent();
  await expect(page.locator(".figure-verdict")).toContainText("Point 1");
  await first.press("Home");
  await expect(first).toHaveAttribute("aria-label", /x 0\.7, y 1\.9/);
  await expect(slope).toHaveText("0.73");
  expect(afterKeys).not.toBe("0.73");

  // Pointer: drag the rightmost point back down.
  if (!isMobile) {
    const far = page.getByRole("button", { name: /^Point 20 of 20/ });
    const box = await far.locator(".drag-point-dot").boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + 120, { steps: 6 });
    await page.mouse.up();
    await expect(far).toHaveAttribute("aria-pressed", "true");
    expect(Number((await slope.textContent()).replace("−", "-"))).toBeLessThan(
      0.6,
    );
  }

  await page.getByRole("button", { name: "Put every point back" }).click();
  await expect(slope).toHaveText("0.50");
  await page.getByRole("button", { name: "Draw again" }).click();
  await expect(page.locator(".figure-draw-status")).toContainText(
    "new scatter 1",
  );
  await expect(
    page.getByRole("button", { name: "The seeded draw" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "The seeded draw" }).click();
  await expect(slope).toHaveText("0.50");
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("the sampling figure reveals the prediction against its own run, then lets n move", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/Learn/Figures/?figure=sampling-se");
  const spread = page.locator('.figure-readouts [data-bind="spread"]');
  await expect(spread).toHaveText("2.71 hours");
  await expect(page.locator('.figure-readouts [data-bind="sigma"]')).toHaveText(
    "13.24 hours",
  );
  await expect(page.locator(".figure-controls")).toHaveAttribute("inert", "");
  const form = page.locator(".figure-predict");
  await form.getByLabel("It shrinks to a quarter.").check();
  await form.getByRole("button", { name: "Commit my prediction" }).click();
  const result = form.locator(".figure-predict-result");
  await expect(result).toContainText(
    "You predicted it shrinks to a quarter; the figure shows the spread falling from 2.71 to 1.27 hours, about half what it was",
    { timeout: 15000 },
  );
  await expect(result).toContainText("The figure disagrees");
  await expect(spread).toHaveText("1.27 hours");
  await expect(page.locator(".figure-controls")).not.toHaveAttribute(
    "inert",
    "",
  );
  const slider = page.getByLabel("Sample size n");
  await slider.focus();
  await slider.press("End");
  await expect(page.locator(".figure-slider-value")).toHaveText("400");
  await expect(page.locator(".figure-progress")).toContainText(
    "1,000 samples of 400 drawn",
    { timeout: 15000 },
  );
  await expect(page.locator(".figure-verdict")).toContainText("n = 400");
  await page.locator(".figure-computes summary").click();
  await expect(page.locator(".figure-computes-body")).toContainText(
    "Standard error of the mean",
  );
  await noOverflow(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
});
