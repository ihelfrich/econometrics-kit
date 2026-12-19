// Logs and levels. One item for now, so the set can be listed and tested;
// the full set of generators replaces it.
import { choiceFields, shuffleChoices } from "../generate.js";

export default {
  id: "logs-levels",
  title: "Logs and levels",
  stage: 3,
  level: "Intermediate",
  summary:
    "Read a coefficient when the outcome, the regressor or both are in logs, and keep percent apart from percentage points.",
  skills: [
    "log-level",
    "level-log",
    "log-log",
    "percent and percentage points",
  ],
  items: [
    {
      id: "log-level-reading",
      contrast: "log-level",
      generate(rng) {
        const b = [0.02, 0.03, 0.04, 0.05, 0.06][Math.floor(rng() * 5)];
        const options = [
          `About ${Math.round(b * 100)} percent higher wages per year of schooling`,
          `About ${b} dollars more per hour per year of schooling`,
          `About ${Math.round(b * 100)} percentage points higher wages per year of schooling`,
        ];
        return {
          prompt: `A regression of ln(hourly wage) on years of schooling gives a schooling coefficient of ${b}.\n\nWhat does the coefficient say?`,
          kind: "choice",
          ...choiceFields(
            shuffleChoices(options, 0, rng, {
              1: "The outcome is the log of the wage, so the coefficient is a change in log points, not in dollars.",
              2: "Percentage points measure changes in a rate or share. A wage is not a rate; a change in its log is a percent change.",
            }),
            {
              correct:
                "Right: in a log-level model, 100 times the coefficient is roughly a percent change.",
            },
          ),
          explanation: `With the outcome in logs, a coefficient of ${b} is a change of ${b} in ln(wage), roughly ${Math.round(b * 100)} percent. The exact change is 100 × (exp(${b}) − 1), which is close for coefficients this small.`,
        };
      },
    },
  ],
};
