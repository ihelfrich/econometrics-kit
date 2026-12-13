// Keep the current section visible in the narrow, horizontally scrollable header.
(() => {
  const nav = document.querySelector(".app-header nav");
  const more = nav ? document.createElement("button") : null;
  if (more) {
    more.type = "button";
    more.className = "app-nav-more";
    more.hidden = true;
    nav.after(more);
    more.addEventListener("click", () => {
      const atEnd = nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 2;
      nav.scrollBy({ left: atEnd ? -nav.clientWidth : nav.clientWidth });
    });
    nav.addEventListener("scroll", updateMore, { passive: true });
  }

  function updateMore() {
    if (!more) return;
    more.hidden =
      !window.matchMedia("(max-width: 720px)").matches ||
      nav.scrollWidth <= nav.clientWidth + 2;
    if (more.hidden) return;
    const atEnd = nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 2;
    more.textContent = atEnd ? "←" : "→";
    more.setAttribute(
      "aria-label",
      atEnd ? "Show earlier navigation links" : "Show more navigation links",
    );
  }
  function revealCurrentSection() {
    if (!window.matchMedia("(max-width: 720px)").matches) {
      updateMore();
      return;
    }
    const nav = document.querySelector(
      ".app-header nav, .site-header .nav-links",
    );
    const current = nav?.querySelector("[aria-current]");
    if (!current || nav.scrollWidth <= nav.clientWidth) {
      updateMore();
      return;
    }
    const navBox = nav.getBoundingClientRect();
    const currentBox = current.getBoundingClientRect();
    nav.scrollLeft +=
      currentBox.left - navBox.left - (nav.clientWidth - currentBox.width) / 2;
    updateMore();
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", revealCurrentSection, {
      once: true,
    });
  else revealCurrentSection();
  window.addEventListener("resize", revealCurrentSection);
})();
