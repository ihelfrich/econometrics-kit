// The sign of an omitted-variable bias. A stub that honours the figure contract until the figure is
// built; it depends on nothing else so it can be replaced on its own.
const figure = {
  id: "ovb-sliders",
  title: "The sign of an omitted-variable bias",
  stage: 4,
  summary:
    "Set a confounder's effect and its correlation with x, predict the sign of the bias in the short regression, then see it.",
  stub: true,
  mount(root) {
    root.textContent = "";
    root.classList.add("figure-root");
    root.dataset.figure = "ovb-sliders";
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
