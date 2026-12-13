// Keep the current section visible in the narrow, horizontally scrollable header.
(() => {
  const nav = document.querySelector(".app-header nav");
  const earlier = nav ? document.createElement("button") : null;
  const more = nav ? document.createElement("button") : null;
  if (earlier && more) {
    earlier.type = "button";
    earlier.className = "app-nav-earlier";
    earlier.textContent = "←";
    earlier.setAttribute("aria-label", "Show earlier navigation links");
    earlier.hidden = true;
    more.type = "button";
    more.className = "app-nav-more";
    more.textContent = "→";
    more.setAttribute("aria-label", "Show later navigation links");
    more.hidden = true;
    nav.before(earlier);
    nav.after(more);
    earlier.addEventListener("click", () =>
      nav.scrollBy({ left: -nav.clientWidth }),
    );
    more.addEventListener("click", () =>
      nav.scrollBy({ left: nav.clientWidth }),
    );
    nav.addEventListener("scroll", updateControls, { passive: true });
  }

  function updateControls() {
    if (!earlier || !more) return;
    const hidden =
      !window.matchMedia("(max-width: 720px)").matches ||
      nav.scrollWidth <= nav.clientWidth + 2;
    earlier.hidden = hidden;
    more.hidden = hidden;
    if (hidden) return;
    earlier.disabled = nav.scrollLeft <= 2;
    more.disabled = nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 2;
  }
  function revealCurrentSection() {
    if (!window.matchMedia("(max-width: 720px)").matches) {
      updateControls();
      return;
    }
    const nav = document.querySelector(
      ".app-header nav, .site-header .nav-links",
    );
    const current = nav?.querySelector("[aria-current]");
    if (!current || nav.scrollWidth <= nav.clientWidth) {
      updateControls();
      return;
    }
    const navBox = nav.getBoundingClientRect();
    const currentBox = current.getBoundingClientRect();
    nav.scrollLeft +=
      currentBox.left - navBox.left - (nav.clientWidth - currentBox.width) / 2;
    updateControls();
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", revealCurrentSection, {
      once: true,
    });
  else revealCurrentSection();
  window.addEventListener("resize", revealCurrentSection);
})();
