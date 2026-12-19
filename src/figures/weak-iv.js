// Weak instruments. A stub that honours the figure contract until the figure is
// built; it depends on nothing else so it can be replaced on its own.
const figure = {
  id: "weak-iv",
  title: "Weak instruments",
  stage: 5,
  summary:
    "Set the strength of the first stage and watch a Monte Carlo of two-stage least squares drift toward OLS and grow heavy tails.",
  stub: true,
  mount(root) {
    root.textContent = "";
    root.classList.add("figure-root");
    root.dataset.figure = "weak-iv";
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
