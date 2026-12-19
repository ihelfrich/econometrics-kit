// The unit of dependence. One item for now, so the set can be listed and tested;
// the full set of generators replaces it.
import { choiceFields, shuffleChoices } from "../generate.js";

export default {
  id: "inference-unit",
  title: "The unit of dependence",
  stage: 4,
  level: "Intermediate",
  summary:
    "Find the level at which errors are correlated or treatment was assigned, and choose robust, clustered or bootstrap standard errors to match.",
  skills: [
    "robust standard errors",
    "clustered standard errors",
    "unit of assignment",
  ],
  items: [
    {
      id: "cluster-level",
      contrast: "inference-unit",
      generate(rng) {
        const schools = 20 + 2 * Math.floor(rng() * 11);
        const options = [
          "Cluster by school",
          "Robust standard errors at the pupil level",
          "Conventional standard errors",
        ];
        return {
          prompt: `A programme was assigned to whole schools by lottery: ${schools / 2} of ${schools} schools got it. You regress pupils' test scores on the treatment indicator.\n\nWhich standard errors match the design?`,
          kind: "choice",
          ...choiceFields(
            shuffleChoices(options, 0, rng, {
              1: "Robust errors allow unequal variances but still treat pupils as independent. Pupils in one school share their treatment and their school, so their errors are correlated.",
              2: "Conventional errors assume independent pupils with equal variances. Assignment by school makes pupils within a school dependent.",
            }),
            { correct: "Right: cluster at the level of assignment." },
          ),
          explanation: `The lottery ran over ${schools} schools, so schools are the independent units. Clustering by school lets the errors be correlated within a school; with only ${schools} clusters, a small-sample correction or a wild bootstrap is a sensible check.`,
          tool: "standard errors clustered by school",
        };
      },
    },
  ],
};
