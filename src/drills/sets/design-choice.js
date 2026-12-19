// Which design fits the setting. One item for now, so the set can be listed and tested;
// the full set of generators replaces it.
import { choiceFields, shuffleChoices } from "../generate.js";

export default {
  id: "design-choice",
  title: "Which design fits the setting",
  stage: 5,
  level: "Intermediate",
  summary:
    "Match a setting to the research design whose assumption it can support: experiment, difference-in-differences, discontinuity or instrument.",
  skills: ["research design", "identifying assumption"],
  items: [
    {
      id: "cutoff-design",
      contrast: "design-choice",
      generate(rng) {
        const cutoff = 60 + 5 * Math.floor(rng() * 5);
        const options = [
          "Regression discontinuity at the cutoff",
          "Difference-in-differences",
          "A randomized experiment",
        ];
        return {
          prompt: `Pupils who score below ${cutoff} on a placement test are assigned to a summer programme; those at or above ${cutoff} are not. You have the test scores and later grades.\n\nWhich design fits?`,
          kind: "choice",
          ...choiceFields(
            shuffleChoices(options, 0, rng, {
              1: "Difference-in-differences needs a group observed before and after a change, with a comparison group. Here assignment is set by a score threshold at one moment.",
              2: "Nobody was assigned by lottery. Assignment followed a rule on the test score, which is what a discontinuity design uses.",
            }),
            {
              correct:
                "Right: a sharp rule on a score invites a discontinuity design.",
            },
          ),
          explanation: `Pupils just below and just above ${cutoff} should be alike apart from the programme, so the jump in later grades at the cutoff estimates its effect for pupils near ${cutoff}. The estimate says little about pupils far from the cutoff.`,
          tool: "regression discontinuity",
        };
      },
    },
  ],
};
