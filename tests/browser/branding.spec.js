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

test("phone navigation shows both directions and keeps the current route visible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["/Console/", "/Labs/", "/Labs/Project/"]) {
    await page.goto(route);
    const nav = page.getByRole("navigation", { name: "Main navigation" });
    const earlier = page.getByRole("button", {
      name: "Show earlier navigation links",
    });
    const more = page.getByRole("button", {
      name: "Show later navigation links",
    });
    await expect(earlier, route).toBeVisible();
    await expect(more, route).toBeVisible();
    const navBox = await nav.boundingBox();
    const earlierBox = await earlier.boundingBox();
    const buttonBox = await more.boundingBox();
    expect(earlierBox.x + earlierBox.width, route).toBeLessThanOrEqual(
      navBox.x,
    );
    expect(navBox.x + navBox.width, route).toBeLessThanOrEqual(buttonBox.x);
    expect(earlierBox.height, route).toBe(44);
    expect(buttonBox.height, route).toBe(44);
    expect(
      Math.abs(earlierBox.y + 22 - navBox.y - navBox.height / 2),
      route,
    ).toBeLessThanOrEqual(2);
    const active = nav.locator("[aria-current]");
    const activeBox = await active.boundingBox();
    expect(activeBox.x, route).toBeGreaterThanOrEqual(navBox.x);
    expect(activeBox.x + activeBox.width, route).toBeLessThanOrEqual(
      navBox.x + navBox.width,
    );
    if (route === "/Console/") await expect(earlier).toBeDisabled();
    else await expect(earlier).toBeEnabled();
    const before = await nav.evaluate((element) => element.scrollLeft);
    await more.click();
    await expect
      .poll(() => nav.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(before);
    await expect(earlier).toBeEnabled();
    await expect(more).toBeDisabled();
    await expect(
      nav.getByRole("link", { name: "Saved work" }),
    ).toBeInViewport();
    await earlier.focus();
    await page.keyboard.press("Enter");
    await expect
      .poll(() => nav.evaluate((element) => element.scrollLeft))
      .toBeLessThan(before + navBox.width);
  }
  await page.setViewportSize({ width: 1100, height: 844 });
  await expect(page.locator(".app-nav-earlier")).toBeHidden();
  await expect(page.locator(".app-nav-more")).toBeHidden();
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
    const nav = page.getByRole("navigation", { name: "Main navigation" });
    const consoleLink = nav.getByRole("link", { name: "Console" });
    await expect(consoleLink, route).toHaveAttribute("href", /Console\/|\.\//);
    const list = page.locator(".app-header nav, .site-header .nav-links");
    const frame = await list.boundingBox();
    const current = list.locator("[aria-current]");
    const visibleLink = await (
      (await current.count()) ? current.first() : list.locator("a").first()
    ).boundingBox();
    expect(visibleLink.x, route).toBeGreaterThanOrEqual(frame.x - 1);
    expect(visibleLink.x + visibleLink.width, route).toBeLessThanOrEqual(
      frame.x + frame.width + 1,
    );
    expect(frame.height, route).toBeLessThanOrEqual(46);
    if (await page.locator(".site-header").count()) {
      await expect(list.locator("a")).toHaveText([
        "Practice",
        "Console",
        "Script builder",
        "Analysis labs",
        "Reference",
        "Saved work",
      ]);
      await expect(page.locator(".site-header .app-nav-earlier")).toBeVisible();
      await expect(page.locator(".site-header .app-nav-more")).toBeVisible();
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
    paper: "rgb(232, 233, 230)",
    ink: "rgb(23, 25, 27)",
    muted: "#474d51",
    header: "rgb(23, 25, 27)",
  });
  for (const route of ["/Labs/", "/MethodLab/", "/CodeLibrary/"]) {
    await page.goto(route);
    const nav = page.locator(".app-header nav");
    const active = nav.locator("[aria-current]");
    await expect(active).toBeVisible();
    const frame = await nav.boundingBox();
    const link = await active.boundingBox();
    expect(link.x, route).toBeGreaterThanOrEqual(frame.x);
    expect(link.x + link.width, route).toBeLessThanOrEqual(
      frame.x + frame.width,
    );
  }
  await page.goto("/Workspace/");
  const savedWork = page.locator('.nav-links a[aria-current="page"]');
  await expect(savedWork).toHaveText("Saved work");
  const savedNav = await page.locator(".nav-links").boundingBox();
  const savedLink = await savedWork.boundingBox();
  expect(savedLink.x).toBeGreaterThanOrEqual(savedNav.x);
  expect(savedLink.x + savedLink.width).toBeLessThanOrEqual(
    savedNav.x + savedNav.width + 1,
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
    await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Console" })
      .click();
    await expect(page).toHaveURL(/\/Console\/$/);
    await expect(
      page.locator('.app-header nav a[aria-current="page"]'),
    ).toHaveText("Console");
  }
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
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
