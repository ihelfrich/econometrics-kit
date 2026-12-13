// Keep the current section visible in the narrow, horizontally scrollable header.
(() => {
  function revealCurrentSection() {
    if (!window.matchMedia("(max-width: 720px)").matches) return;
    const nav = document.querySelector(
      ".app-header nav, .site-header .nav-links",
    );
    const current = nav?.querySelector("[aria-current]");
    if (!current || nav.scrollWidth <= nav.clientWidth) return;
    const navBox = nav.getBoundingClientRect();
    const currentBox = current.getBoundingClientRect();
    nav.scrollLeft +=
      currentBox.left - navBox.left - (nav.clientWidth - currentBox.width) / 2;
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", revealCurrentSection, {
      once: true,
    });
  else revealCurrentSection();
  window.addEventListener("resize", revealCurrentSection);
})();
