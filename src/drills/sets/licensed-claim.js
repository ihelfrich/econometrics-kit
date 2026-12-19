// What the evidence licenses. One item for now, so the set can be listed and tested;
// the full set of generators replaces it.
import { choiceFields, shuffleChoices } from "../generate.js";

export default {
  id: "licensed-claim",
  title: "What the evidence licenses",
  stage: 0,
  level: "Introductory",
  summary:
    "Say which claim a piece of evidence supports: a description, a prediction or the effect of an intervention.",
  skills: ["description", "prediction", "causal claims"],
  items: [
    {
      id: "association-or-effect",
      contrast: "licensed-claim",
      generate(rng) {
        const gap = 4 + Math.floor(rng() * 8);
        const options = [
          `Members score ${gap} points higher on average in this survey`,
          `Joining the club raises a student's score by ${gap} points`,
          "Club membership has no effect on scores",
        ];
        return {
          prompt: `A survey of students finds that members of a chess club score ${gap} points higher on a maths test than non-members. Students chose for themselves whether to join.\n\nWhich claim does the survey license?`,
          kind: "choice",
          ...choiceFields(
            shuffleChoices(options, 0, rng, {
              1: "Students chose to join, so members may differ from non-members in ways that also raise scores. The survey shows a difference, not what joining would do.",
              2: "The survey cannot rule out an effect either. It shows a difference whose cause it cannot separate.",
            }),
            { correct: "Right: a description of the difference." },
          ),
          explanation:
            "Self-selection means members and non-members differ in more than membership. The difference is a fact about this survey; turning it into the effect of joining needs a design that separates membership from what led students to join.",
        };
      },
    },
  ],
};
