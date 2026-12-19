// Reading regression output. One item for now, so the set can be listed and tested;
// the full set of generators replaces it.
import { fakeRegressOutput } from "../generate.js";

export default {
  id: "read-output",
  title: "Reading regression output",
  stage: 2,
  level: "Introductory",
  summary:
    "Find the sample size, the outcome, the coefficient and its uncertainty in real regression output before interpreting anything.",
  skills: ["regress output", "sample size", "coefficients and standard errors"],
  items: [
    {
      id: "how-many",
      generate(rng) {
        const n = 120 + Math.floor(rng() * 900);
        const b = 0.5 + rng() * 2;
        const output = fakeRegressOutput({
          depvar: "score",
          coefficients: [
            { name: "hours", b, se: b / (2 + rng() * 6) },
            { name: "_cons", b: 50 + rng() * 10, se: 1 + rng() * 2 },
          ],
          n,
          r2: 0.1 + rng() * 0.4,
          rmse: 8 + rng() * 6,
        });
        return {
          prompt:
            "Here is regress output for exam scores on hours of study.\n\nHow many observations did the regression use?",
          display: { kind: "output", text: output.text },
          kind: "number",
          answer: n,
          decimals: 0,
          feedback: {
            correct: `Right: Number of obs is ${n}.`,
            mistakes: [
              {
                value: n - 2,
                message:
                  "That is the residual degrees of freedom, n minus the number of coefficients. The number of observations is printed on the right of the header.",
              },
            ],
            default: "Look for Number of obs at the top right of the output.",
          },
          explanation: `Number of obs, ${n}, is the count of rows with every variable in the model present. Reading it first tells you which sample every number below describes.`,
        };
      },
    },
  ],
};
