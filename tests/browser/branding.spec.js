import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const wordmarkRoutes = [
  "/",
  "/Learn/",
  "/Console/",
  "/Labs/",
  "/Labs/IV/",
  "/Labs/Inference/",
  "/Labs/Data/",
  "/Labs/Regression/",
  "/Labs/Project/",
  "/MethodLab/",
  "/ScriptLibrary/builder.html",
  "/CodeLibrary/",
];

test("the Econometrics Kit mark and accessible wordmark are consistent across the main tools", async ({
  page,
}) => {
  for (const route of wordmarkRoutes) {
    await page.goto(route);
    const wordmark = page.locator(".wordmark");
    await expect(wordmark, route).toHaveAccessibleName("Econometrics Kit");
    const mark = wordmark.locator("img.brand-symbol");
    await expect(mark, route).toBeVisible();
    expect(
      await mark.evaluate((image) => image.complete && image.naturalWidth > 0),
      route,
    ).toBe(true);
  }
});

test("the legacy content-library navigation carries the new name and mark", async ({
  page,
}) => {
  await page.goto("/Workspace/");
  const brand = page.locator(".brand");
  await expect(brand).toHaveText("Econometrics Kit");
  expect(
    await brand.evaluate(
      (element) => getComputedStyle(element, "::before").backgroundImage,
    ),
  ).toContain("econometrics-kit-mark.svg");
});

test("the reference shelf reaches the other resources without scripting", async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL: test.info().project.use.baseURL,
  });
  const page = await context.newPage();
  await page.goto("/ScriptLibrary/");
  const shelf = page.getByRole("navigation", { name: "Browse reference" });
  await expect(shelf.getByRole("link")).toHaveText([
    "Scripts",
    "Concepts",
    "Sourced data",
    "Reading room",
    "Search all",
    "All resources",
  ]);
  await shelf.getByRole("link", { name: "Concepts" }).click();
  await expect(page).toHaveURL(/\/Glossary\/$/);
  await context.close();
});

test("phone navigation opens every section directly and keeps the current route clear", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [route, current] of [
    ["/", "Explore"],
    ["/Console/", "Console"],
    ["/Labs/", "Analysis labs"],
    ["/Labs/Project/", "Analysis labs"],
    ["/ScriptLibrary/", "Reference"],
  ]) {
    await page.goto(route);
    await expect(
      page.locator(".app-header > nav, .site-header .nav-links"),
    ).toBeHidden();
    const menu = page.locator(".app-nav-menu");
    const summary = menu.locator("summary");
    await expect(summary, route).toBeVisible();
    await expect(summary, route).toContainText(current);
    await summary.press("Enter");
    await expect(menu, route).toHaveAttribute("open", "");
    await expect(menu.locator(".app-nav-menu-links a")).toHaveCount(
      route === "/" ? 12 : route === "/Console/" ? 8 : 7,
    );
    if (route === "/")
      await expect(menu.locator("[aria-current]")).toHaveCount(0);
    else
      await expect(menu.locator("[aria-current]"), route).toHaveText(current);
    await expect(menu.getByRole("link", { name: "Saved work" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Search" })).toBeVisible();
    if (await page.locator(".app-header").count()) {
      const brand = await page.locator(".wordmark").boundingBox();
      const chooser = await summary.boundingBox();
      expect(brand.x + brand.width, route).toBeLessThan(chooser.x);
      expect(
        (await page.locator(".app-header").boundingBox()).height,
      ).toBeLessThan(70);
    }
    if (route === "/ScriptLibrary/")
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await summary.press("Escape");
    await expect(menu).not.toHaveAttribute("open", "");
    await expect(summary).toBeFocused();
  }
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/Console/");
  await expect(page.locator(".wordmark")).toHaveAccessibleName(
    "Econometrics Kit",
  );
  const menu = page.locator(".app-nav-menu");
  await menu.locator("summary").click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await menu.getByRole("link", { name: "Saved work" }).click();
  await page.waitForURL("**/Workspace/");
  await page.locator(".app-nav-menu summary").click();
  await page.getByRole("link", { name: "Search", exact: true }).click();
  await page.waitForURL("**/Search/");
  await page.setViewportSize({ width: 1100, height: 844 });
  await expect(page.locator(".app-nav-menu")).toBeHidden();
  await expect(page.locator(".site-header .nav-links")).toBeVisible();
  await page.goto("/Console/");
  await expect(page.locator(".app-nav-menu")).toBeHidden();
  await expect(
    page.locator('.app-header > nav[aria-label="Main navigation"]'),
  ).toBeVisible();
});

test("phone section chooser keeps page actions reachable and restores help focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/Console/");
  await page.locator(".app-nav-menu summary").click();
  await expect(
    page.locator(".app-nav-menu").getByRole("link", { name: /More examples/ }),
  ).toBeVisible();
  await page.goto("/Learn/");
  await page.locator(".app-nav-menu summary").click();
  const help = page.locator(".app-nav-menu button.app-nav-extra");
  await help.click();
  await expect(page.locator("#help-dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(help).toBeFocused();
});

test("the main tools and reference share a palette and a usable Console route on phones", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const routes = [
    "/",
    "/Learn/",
    "/Labs/",
    "/Console/",
    "/ScriptLibrary/",
    "/Workspace/",
    "/Glossary/",
    "/Search/",
    "/ZeroToHero/",
    "/Topics/",
    "/Readings/",
    "/RealData/",
    "/Business/",
  ];
  const colors = [];
  for (const route of routes) {
    await page.goto(route);
    const menu = page.locator(".app-nav-menu");
    const consoleLink = menu.locator("a", { hasText: /^Console$/ });
    await expect(consoleLink, route).toHaveAttribute("href", /Console\/|\.\//);
    const summary = menu.locator("summary");
    await expect(summary, route).toBeVisible();
    expect((await summary.boundingBox()).height, route).toBeGreaterThanOrEqual(
      44,
    );
    const current = menu.locator("[aria-current]");
    if (await current.count())
      await expect(summary, route).toContainText(await current.innerText());
    if (await page.locator(".site-header").count()) {
      await expect(page.locator(".site-header .nav-links a")).toHaveText([
        "Practice",
        "Console",
        "Script builder",
        "Analysis labs",
        "Reference",
        "Saved work",
      ]);
    }
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
      route,
    ).toBe(0);
    colors.push(
      await page.evaluate(() => ({
        paper: getComputedStyle(document.body).backgroundColor,
        ink: getComputedStyle(document.body).color,
        muted: getComputedStyle(document.body)
          .getPropertyValue("--muted")
          .trim(),
        header: getComputedStyle(
          document.querySelector(".app-header, .site-header"),
        ).backgroundColor,
      })),
    );
  }
  for (const color of colors) expect(color).toEqual(colors[0]);
  expect(colors[0]).toMatchObject({
    paper: "rgb(226, 230, 230)",
    ink: "rgb(25, 35, 40)",
    muted: "#445258",
    header: "rgb(25, 35, 40)",
  });
  for (const route of ["/Labs/", "/MethodLab/", "/CodeLibrary/"]) {
    await page.goto(route);
    const menu = page.locator(".app-nav-menu");
    await expect(menu.locator("summary"), route).toBeVisible();
    const active = menu.locator("[aria-current]");
    await expect(active, route).toHaveCount(1);
    await expect(menu.locator("summary"), route).toContainText(
      await active.innerText(),
    );
  }
  await page.goto("/Workspace/");
  const savedWork = page.locator('.app-nav-menu [aria-current="page"]');
  await expect(savedWork).toHaveText("Saved work");
  await expect(page.locator(".app-nav-menu summary")).toContainText(
    "Saved work",
  );
  const backup = await page.locator(".workspace-backup").boundingBox();
  const profile = await page.locator(".workspace-profile").boundingBox();
  expect(backup.y).toBeLessThan(profile.y);

  await page.setViewportSize({ width: 360, height: 780 });
  for (const route of ["/", "/Console/"]) {
    await page.goto(route);
    const header = await page.locator(".app-header").boundingBox();
    expect(header.height, route).toBeLessThan(132);
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
      route,
    ).toBe(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });

  for (const route of ["/", "/ScriptLibrary/"]) {
    await page.goto(route);
    await page.locator(".app-nav-menu summary").click();
    await page
      .locator(".app-nav-menu")
      .getByRole("link", { name: "Console" })
      .click();
    await expect(page).toHaveURL(/\/Console\/$/);
    await expect(page.locator(".app-nav-menu summary")).toContainText(
      "Console",
    );
  }
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
});

test("Foundations entry leads from a question to a working Console", async ({
  page,
}) => {
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/ZeroToHero/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Ask a question.Follow the evidence.",
    );
    await expect(
      page.getByRole("link", { name: "Open the Console" }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("navigation", { name: "Choose a practice route" })
        .getByRole("link"),
    ).toHaveCount(3);
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
      `Foundations at ${width}px`,
    ).toBe(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ZeroToHero/");
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  await page.getByRole("link", { name: "Open the Console" }).click();
  await expect(page).toHaveURL(/\/Console\/$/);
  await page.locator("#console-run").click();
  await expect(page.locator("#console-status")).toContainText(
    /Ran \d+ commands?/,
  );
  await expect(page.locator("#console-output")).toContainText(
    "regress score hours attendance",
  );
});

test("the high-contrast visual system keeps representative workflows accessible", async ({
  page,
}) => {
  for (const route of ["/", "/Learn/", "/Console/", "/Labs/", "/Workspace/"]) {
    await page.goto(route);
    if (route === "/Console/")
      await expect(page.locator("#console-status")).toHaveText("Ready.");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      results.violations.map((violation) => ({
        route,
        id: violation.id,
        targets: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  }
});
