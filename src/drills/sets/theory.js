// Theory by simulation. One item for now, so the set can be listed and tested;
// the full set of generators replaces it.
import { choiceFields, shuffleChoices } from "../generate.js";

export default {
  id: "theory",
  title: "Theory by simulation",
  stage: 7,
  level: "Advanced",
  summary:
    "Connect consistency, the central limit theorem, the delta method and the bootstrap to what repeated simulated samples show.",
  skills: ["consistency", "central limit theorem", "bootstrap"],
  items: [
    {
      id: "clt-shape",
      contrast: "clt",
      generate(rng) {
        const n = [50, 100, 200, 500][Math.floor(rng() * 4)];
        const options = [
          "Close to normal, centred on the population mean, with spread σ/√n",
          "Skewed to the right, like the incomes themselves",
          "Uniform, since every sample is equally likely",
        ];
        return {
          prompt: `Household incomes are strongly skewed to the right. You draw many independent samples of ${n} households and record each sample's mean.\n\nWhat does the distribution of those means look like?`,
          kind: "choice",
          ...choiceFields(
            shuffleChoices(options, 0, rng, {
              1: `Single incomes are skewed, but the mean of ${n} of them averages much of the skew away. The central limit theorem describes the means, not the data.`,
              2: "Equally likely samples do not give equally likely means: means near the population mean are far more common.",
            }),
            { correct: "Right: the central limit theorem at work." },
          ),
          explanation: `With finite variance, the mean of ${n} independent draws is approximately normal around the population mean, with standard deviation σ/√${n}. Strong skew slows the approach, which a simulation lets you see directly.`,
        };
      },
    },
  ],
};
