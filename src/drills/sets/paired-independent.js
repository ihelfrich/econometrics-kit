// Paired or independent. One item for now, so the set can be listed and tested;
// the full set of generators replaces it.
import { choiceFields, shuffleChoices } from "../generate.js";

export default {
  id: "paired-independent",
  title: "Paired or independent",
  stage: 1,
  level: "Introductory",
  summary:
    "Decide whether two sets of numbers come from the same units or from different ones, and what that does to the test and its degrees of freedom.",
  skills: ["paired t test", "two-sample t test", "degrees of freedom"],
  items: [
    {
      id: "which-test",
      contrast: "paired-independent",
      generate(rng) {
        const paired = rng() < 0.5;
        const n = 20 + Math.floor(rng() * 21);
        const prompt = paired
          ? `The same ${n} clinics recorded their average wait in March and again in June, after a new booking system. You want to know whether waits changed.`
          : `${n} clinics adopted a new booking system and ${n} others did not. You compare their average waits in June.`;
        const options = [
          `A paired t test on the ${n} differences, with ${n - 1} degrees of freedom`,
          "A two-sample t test comparing two independent groups",
        ];
        const feedback = paired
          ? {
              1: "Both columns come from the same clinics, so the two measurements are linked. Treating them as independent groups ignores that each clinic is its own comparison.",
            }
          : {
              0: "There is nothing to pair: each clinic appears once, in one group or the other. Differences can only be taken within a unit measured twice.",
            };
        return {
          prompt: `${prompt}\n\nWhich test fits?`,
          kind: "choice",
          ...choiceFields(
            shuffleChoices(options, paired ? 0 : 1, rng, feedback),
            {
              correct: paired
                ? "Right: one difference per clinic."
                : "Right: two separate groups of clinics.",
            },
          ),
          explanation: paired
            ? `Each clinic is measured twice, so the analysis works with the ${n} within-clinic differences, which removes what is constant about each clinic. With ${n} differences there are ${n - 1} degrees of freedom.`
            : "Each clinic is measured once, so the comparison is between two independent groups, and the test pools or compares the two groups' variances.",
          tool: paired ? "a paired t test" : "a two-sample t test",
        };
      },
    },
  ],
};
