// Reference categories. One item for now, so the set can be listed and tested;
// the full set of generators replaces it.
import { choiceFields, shuffleChoices } from "../generate.js";

export default {
  id: "reference-category",
  title: "Reference categories",
  stage: 3,
  level: "Introductory",
  summary:
    "Name the category every dummy coefficient is compared with before reading any of them.",
  skills: ["dummy variables", "base category", "factor variables"],
  items: [
    {
      id: "name-the-base",
      contrast: "reference-category",
      generate(rng) {
        const regions = ["North", "South", "East", "West"];
        const base = regions[Math.floor(rng() * regions.length)];
        const included = regions.filter((r) => r !== base);
        const options = [base, ...included];
        const feedback = Object.fromEntries(
          included.map((r, i) => [
            i + 1,
            `${r} has its own dummy in the model, so it cannot be the comparison group. The reference is the region left out.`,
          ]),
        );
        return {
          prompt: `A wage regression includes dummies for ${included.join(", ")} and a constant. Every worker lives in one of four regions: North, South, East or West.\n\nAgainst which region is each region coefficient measured?`,
          kind: "choice",
          ...choiceFields(shuffleChoices(options, 0, rng, feedback), {
            correct: `Right: ${base} is the omitted region.`,
          }),
          explanation: `With a constant in the model, one category must be left out. The constant belongs to ${base}, and each region coefficient is the difference from ${base}, holding the other variables fixed.`,
        };
      },
    },
  ],
};
