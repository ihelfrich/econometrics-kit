// The sign of omitted-variable bias. One item for now, so the set can be listed and tested;
// the full set of generators replaces it.
import { choiceFields, shuffleChoices } from "../generate.js";

export default {
  id: "ovb-sign",
  title: "The sign of omitted-variable bias",
  stage: 4,
  level: "Intermediate",
  summary:
    "Predict which way leaving out a variable moves a slope, from the sign of its effect and of its relation to the included regressor.",
  skills: ["omitted-variable bias", "direction of bias"],
  items: [
    {
      id: "bias-direction",
      contrast: "ovb-sign",
      generate(rng) {
        const effect = rng() < 0.5 ? 1 : -1;
        const relation = rng() < 0.5 ? 1 : -1;
        const up = effect * relation > 0;
        const options = ["Upward: too large", "Downward: too small", "No bias"];
        const words = (sign, pos, neg) => (sign > 0 ? pos : neg);
        return {
          prompt: `A regression of earnings on schooling leaves out ability. Suppose ability ${words(effect, "raises", "lowers")} earnings, holding schooling fixed, and people with more ability get ${words(relation, "more", "less")} schooling.\n\nWhich way is the schooling coefficient biased?`,
          kind: "choice",
          ...choiceFields(
            shuffleChoices(options, up ? 0 : 1, rng, {
              [up ? 1 : 0]:
                "The bias is the omitted variable's effect times its slope on the included regressor. Multiply the two signs.",
              2: "Ability affects earnings and is related to schooling, so leaving it out does bias the slope. Bias vanishes only if one of the two links is zero.",
            }),
            {
              correct: `Right: the two signs multiply to ${up ? "a positive" : "a negative"} bias.`,
            },
          ),
          explanation: `The short-regression slope equals the long one plus (ability's effect on earnings) × (the slope of ability on schooling). Here that is ${words(effect, "positive", "negative")} × ${words(relation, "positive", "negative")}, so the bias is ${up ? "upward" : "downward"}.`,
        };
      },
    },
  ],
};
