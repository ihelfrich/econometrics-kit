// Give phone readers a direct route to every Kit section. The source links
// remain in place for desktop navigation and as a fallback without scripts.
(() => {
  const source = document.querySelector(
    ".app-header > nav, .site-header .nav-links",
  );
  if (!source) return;

  const menu = document.createElement("details");
  menu.className = "app-nav-menu";

  const summary = document.createElement("summary");
  const current = document.createElement("span");
  current.className = "app-nav-current";
  current.textContent =
    source.querySelector("[aria-current]")?.textContent.trim() || "Explore";
  summary.setAttribute(
    "aria-label",
    `${current.textContent}: choose a Kit section`,
  );
  const action = document.createElement("span");
  action.className = "app-nav-action";
  const chevron = document.createElement("span");
  chevron.className = "app-nav-chevron";
  chevron.setAttribute("aria-hidden", "true");
  chevron.textContent = "▾";
  action.append(chevron);
  summary.append(current, action);

  const links = document.createElement("div");
  links.className = "app-nav-menu-links";
  links.setAttribute(
    "role",
    source.closest(".site-header") ? "group" : "navigation",
  );
  links.setAttribute(
    "aria-label",
    source.closest(".site-header") ? "Kit sections" : "Main navigation",
  );
  for (const link of source.querySelectorAll("a[href]")) {
    const copy = link.cloneNode(true);
    copy.removeAttribute("id");
    links.append(copy);
  }
  if (
    ![...links.querySelectorAll("a")].some(
      (link) => link.textContent.trim() === "Search",
    )
  ) {
    const search = document.createElement("a");
    search.href = new URL("../../Search/", document.currentScript.src).href;
    search.textContent = "Search";
    links.append(search);
  }
  const header = source.closest(".app-header");
  const headerAction = header?.querySelector(
    ":scope > .quiet-button, :scope > .header-start",
  );
  if (headerAction) {
    const copy = headerAction.cloneNode(true);
    copy.removeAttribute("id");
    copy.classList.add("app-nav-extra");
    if (copy.tagName === "BUTTON") {
      const syncButton = () => {
        copy.disabled = headerAction.disabled;
        copy.textContent = headerAction.textContent;
        if (headerAction.hasAttribute("aria-label")) {
          copy.setAttribute("aria-label", headerAction.getAttribute("aria-label"));
        } else {
          copy.removeAttribute("aria-label");
        }
      };
      syncButton();
      new MutationObserver(syncButton).observe(headerAction, {
        attributes: true,
        childList: true,
        characterData: true,
        subtree: true,
      });
      copy.addEventListener("click", () => {
        headerAction.click();
      });
    }
    links.append(copy);
  }
  menu.append(summary, links);
  source.after(menu);

  menu.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !menu.open) return;
    event.preventDefault();
    menu.open = false;
    summary.focus();
  });
  document.addEventListener("pointerdown", (event) => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  window
    .matchMedia("(min-width: 721px)")
    .addEventListener("change", (event) => {
      if (event.matches) menu.open = false;
    });
})();
