export async function clickHeaderAction(page, selector) {
  const original = page.locator(selector);
  if (await original.isVisible()) {
    await original.click();
    return;
  }
  await page.locator(".app-nav-menu > summary").click();
  await page.locator(".app-nav-menu .app-nav-extra").click();
}
