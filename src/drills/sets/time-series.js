// Time, trends and forecasts. One item for now, so the set can be listed and tested;
// the full set of generators replaces it.
import { choiceFields, shuffleChoices } from "../generate.js";

export default {
  id: "time-series",
  title: "Time, trends and forecasts",
  stage: 6,
  level: "Intermediate",
  summary:
    "Recognise spurious regressions between trending series, and test forecasts on later periods rather than on rows chosen at random.",
  skills: ["spurious regression", "stationarity", "chronological split"],
  items: [
    {
      id: "holdout",
      contrast: "forecast-split",
      generate(rng) {
        const years = 20 + Math.floor(rng() * 21);
        const options = [
          `Fit on the first ${years - 4} years and test on the last 4`,
          "Hold out a random 20 percent of the quarters",
          "Fit and test on all the quarters",
        ];
        return {
          prompt: `You have ${years} years of quarterly sales and want to know how well a model forecasts next year.\n\nHow should you hold out data to test it?`,
          kind: "choice",
          ...choiceFields(
            shuffleChoices(options, 0, rng, {
              1: "A random holdout lets the model learn from quarters that come after the ones it is tested on. A forecast never has that information.",
              2: "Testing on the data used to fit the model rewards fitting noise. A forecast has to be judged on periods the model has not seen.",
            }),
            { correct: "Right: test on later periods." },
          ),
          explanation:
            "A forecast uses the past to predict the future, so its test should do the same: fit on earlier periods and score on later ones. Random splits leak future information into the fit.",
        };
      },
    },
  ],
};
