// Where the intercept means something. One item for now, so the set can be listed and tested;
// the full set of generators replaces it.
import { choiceFields, shuffleChoices } from "../generate.js";

export default {
  id: "intercept-range",
  title: "Where the intercept means something",
  stage: 2,
  level: "Introductory",
  summary:
    "Ask whether zero lies inside the data before reading an intercept, and name the range over which a fitted line is useful.",
  skills: ["intercept", "extrapolation", "range of the data"],
  items: [
    {
      id: "intercept-outside",
      contrast: "intercept-range",
      generate(rng) {
        const low = 800 + 100 * Math.floor(rng() * 5);
        const high = low + 1800 + 100 * Math.floor(rng() * 10);
        const intercept = -(20 + Math.floor(rng() * 60));
        const options = [
          `Nothing useful: no house in the data is near 0 square feet, so the intercept is an extrapolation`,
          `A house with no floor space sells for ${intercept} thousand dollars`,
          `The model is wrong, because prices cannot be negative`,
        ];
        return {
          prompt: `A regression of house price (in thousands of dollars) on floor space (in square feet) uses houses from ${low} to ${high} square feet. The intercept is ${intercept}.\n\nWhat does the intercept tell you about houses?`,
          kind: "choice",
          ...choiceFields(
            shuffleChoices(options, 0, rng, {
              1: "That reads the intercept literally at 0 square feet, far outside the houses the line was fitted to.",
              2: "A negative intercept does not make the line wrong where there are data. It only says the straight line, extended far below the smallest house, would cross zero.",
            }),
            { correct: "Right: the intercept sits outside the data." },
          ),
          explanation: `The intercept is the fitted price at 0 square feet, which no house in the sample comes close to. The line is useful between about ${low} and ${high} square feet; there, the slope and the fitted values describe the data, and the intercept only places the line.`,
        };
      },
    },
  ],
};
