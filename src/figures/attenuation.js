// Measurement error and attenuation. A stub that honours the figure contract until the figure is
// built; it depends on nothing else so it can be replaced on its own.
const figure = {
  id: "attenuation",
  title: "Measurement error and attenuation",
  stage: 4,
  summary:
    "Add noise to a measured regressor and watch the estimated slope shrink toward zero by the reliability ratio.",
  stub: true,
  mount(root) {
    root.textContent = "";
    root.classList.add("figure-root");
    root.dataset.figure = "attenuation";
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
