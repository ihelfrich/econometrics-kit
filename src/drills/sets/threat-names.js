// Endogeneity, multicollinearity or reverse causality. One item for now, so the set can be listed and tested;
// the full set of generators replaces it.
import { choiceFields, shuffleChoices } from "../generate.js";

export default {
  id: "threat-names",
  title: "Endogeneity, multicollinearity or reverse causality",
  stage: 4,
  level: "Intermediate",
  summary:
    "Name the threat a setting describes, and say what it does and does not do to an estimate.",
  skills: ["endogeneity", "multicollinearity", "reverse causality"],
  items: [
    {
      id: "name-the-threat",
      contrast: "threat-names",
      generate(rng) {
        const cases = [
          {
            text: "Cities with more crime hire more police, and police may also reduce crime. A regression of crime on police officers per head finds a positive slope.",
            answer: 0,
            why: "Crime drives police hiring as well as police affecting crime, so the slope mixes the two directions.",
          },
          {
            text: "A wage regression includes both age and years of work experience. In this sample the two move almost one for one, and both coefficients have very large standard errors.",
            answer: 1,
            why: "Two regressors that move together leave little separate variation, which inflates their standard errors. It does not bias the estimates.",
          },
        ];
        const pick = cases[Math.floor(rng() * cases.length)];
        const options = [
          "Reverse causality",
          "Multicollinearity",
          "Measurement error in the outcome",
        ];
        const feedback =
          pick.answer === 0
            ? {
                1: "Multicollinearity is about regressors moving together. Here the trouble is that the outcome also drives the regressor.",
                2: "Noise in the outcome adds to the standard errors but does not reverse the direction of influence. The setting describes crime causing policing.",
              }
            : {
                0: "Nothing here runs from wages back to age or experience. The symptom is two regressors carrying almost the same information.",
                2: "The outcome's measurement is not at issue. The large standard errors come from age and experience moving together.",
              };
        return {
          prompt: `${pick.text}\n\nWhich problem does this describe?`,
          kind: "choice",
          ...choiceFields(shuffleChoices(options, pick.answer, rng, feedback), {
            correct: `Right: ${options[pick.answer].toLowerCase()}.`,
          }),
          explanation: pick.why,
        };
      },
    },
  ],
};
