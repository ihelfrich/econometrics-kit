// Holding constant, in three panels. A stub that honours the figure contract until the figure is
// built; it depends on nothing else so it can be replaced on its own.
const figure = {
  id: "fwl-panels",
  title: "Holding constant, in three panels",
  stage: 2,
  summary:
    "Three linked panels show that a multiple-regression slope is the slope of one residual on another.",
  stub: true,
  mount(root) {
    root.textContent = "";
    root.classList.add("figure-root");
    root.dataset.figure = "fwl-panels";
    const box = document.createElement("div");
    box.className = "figure-stub";
    const heading = document.createElement("h2");
    heading.className = "figure-title";
    heading.textContent = figure.title;
    const summary = document.createElement("p");
    summary.textContent = figure.summary;
    const note = document.createElement("p");
    note.className = "figure-stub-note";
    note.textContent =
      "This figure is being built. The rest of its stage is ready to use.";
    box.append(heading, summary, note);
    root.append(box);
    return {
      destroy() {
        root.textContent = "";
      },
    };
  },
};
export default figure;
