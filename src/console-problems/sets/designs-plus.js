// Console problems: more research designs. See ../schema.js for the shape of
// a problem and docs/curriculum-path.md (stage 5) for where the set sits.
// Every problem simulates its own data with a fixed seed, so each design can
// be judged against the effect that produced the data. The causal and panel
// sets work on the Console's datasets; these problems extend them with a
// known truth: weighting estimators under an unrecorded confounder, a
// regression discontinuity, difference-in-differences against a lagged
// outcome, an event study with a diverging trend, and fixed against random
// effects with a correlation set by the simulation.
export const DESIGNS_PLUS_PROBLEMS = [
  {
    id: "designs-weighting-training",
    set: "designs-plus",
    title: "A training course, three adjustment estimators and a confounder",
    level: "Advanced",
    minutes: 40,
    dataset: "labor",
    skills: [
      "selection on observables",
      "teffects ra, ipw and aipw",
      "propensity scores and overlap",
      "inverse-probability weights",
      "omitted confounders",
      "choosing a design",
    ],
    brief: [
      "An evening training course is open to any of 800 workers, and 136 enroll. You will estimate its effect on annual earnings, in thousands of dollars. The data are simulated, and the simulation sets the effect at exactly 4 for every worker, so each estimate can be held against the number that produced the data.",
      "Enrollment is not random: younger workers and workers with less schooling are more likely to sign up, and both earn less. So is a third trait, motivation, which raises earnings and enrollment alike. A real survey would not record motivation; the simulation does, as motiv, so that you can see at the end what leaving it out costs. Until part e, act as an analyst who has only age and education.",
      "The seed is fixed in the starter so that your draws equal the worked solution's; do not change it or the order of the generate lines. Run your do-file, then check each part.",
    ],
    starter: `* A training course and earnings: three ways to adjust for who enrolls
* Synthetic data. The seed is fixed so your draws match the worked solution.
clear
set seed 2
set obs 800
generate age = 20 + 40*runiform()
generate educ = round(rnormal(13, 2.5))
generate motiv = rnormal(0, 1)
generate byte train = runiform() < invlogit(3 - 0.06*age - 0.2*educ + 0.8*motiv)
generate earn = 5 + 0.5*age + 1.5*educ + 3*motiv + 4*train + rnormal(0, 5)

* Part a: the raw comparison
regress earn train
scalar naive = ____

* Part b: the propensity score and overlap
logit train age educ
predict ps, ____
summarize ps if train == 1
scalar wmax = ____
summarize ps if train == 0

* Part c: regression adjustment
teffects ra (earn age educ) (____)
scalar b_ra = _b[ATE:r1vs0.train]

* Part d: inverse-probability weighting and the doubly robust estimator
teffects ipw (earn) (train ____)
scalar b_ipw = _b[ATE:r1vs0.train]
teffects aipw (earn age educ) (____)
scalar b_aipw = _b[ATE:r1vs0.train]

* Part e: what the analyst could not see
teffects aipw (earn age educ ____) (train age educ ____)
scalar b_full = _b[ATE:r1vs0.train]
`,
    parts: [
      {
        id: "a",
        title: "The raw comparison",
        prompt:
          "Regress earn on train alone and store the coefficient on train in a scalar named naive. That coefficient is the difference in mean earnings between workers who took the course and workers who did not.",
        predict: {
          kind: "choice",
          prompt:
            "The true effect is 4, and trainees are younger and have less schooling than other workers, two traits that lower earnings. Before you run it, where will the raw difference in mean earnings fall?",
          answers: ["Well below 4", "Close to 4", "Well above 4"],
          correct: 0,
          reveal:
            "At 1.50, the raw gap falls well short of 4, because trainees would have earned less than other workers even without the course and the comparison charges their lower starting point to the course. Motivation pushes the other way, as you will see, but here the age and schooling gaps dominate.",
        },
        checks: [
          {
            id: "naive",
            label: "naive holds the raw difference in means",
            kind: "value",
            expr: "scalar(naive)",
            message:
              "After regress earn train, store scalar naive = _b[train]. The regression should have no other regressors.",
          },
          {
            id: "n",
            label: "The regression uses all 800 workers",
            kind: "value",
            expr: "e(N)",
            equals: 800,
            message:
              "The last regression should use every worker. Check that the data were generated with set obs 800 and nothing was dropped.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the raw difference in mean earnings, trainees minus everyone else, in thousands of dollars? Give two decimals.",
          expr: "scalar(naive)",
          decimals: 2,
          mistakes: [
            {
              expr: "_b[_cons]",
              message:
                "That is the constant, the mean earnings of workers who did not train. The difference is the coefficient on train.",
            },
            {
              expr: "_b[_cons] + _b[train]",
              message:
                "That is the mean earnings of trainees. The question asks for the difference between the two groups, which is the coefficient on train.",
            },
          ],
          feedback:
            "Trainees earn 1.50 thousand more on average, with a standard error of 0.87. Read as an effect, it says the course is worth less than half of what it is.",
        },
        hints: [
          "With one binary regressor, the slope is the difference in group means.",
          "After the regression, _b[train] holds the coefficient.",
          "regress earn train\nscalar naive = _b[train]",
        ],
        solution:
          "clear\nset seed 2\nset obs 800\ngenerate age = 20 + 40*runiform()\ngenerate educ = round(rnormal(13, 2.5))\ngenerate motiv = rnormal(0, 1)\ngenerate byte train = runiform() < invlogit(3 - 0.06*age - 0.2*educ + 0.8*motiv)\ngenerate earn = 5 + 0.5*age + 1.5*educ + 3*motiv + 4*train + rnormal(0, 5)\nregress earn train\nscalar naive = _b[train]",
        explanation:
          "The raw comparison mixes the course with everything else that differs between the groups. Trainees average 35.8 years of age against 41.0 and 12.2 years of schooling against 13.5. At the simulation's returns of 0.5 per year of age and 1.5 per year of schooling, those gaps alone lower trainees' earnings by about 4.7 thousand. They are also more motivated, which raises earnings by about 2.2 thousand. The raw gap is 4 minus 4.7 plus 2.2, about 1.5. Two biases of opposite sign happen to leave an estimate that is positive and plausible-looking, which is exactly why a plausible number is no evidence that the comparison is clean.",
      },
      {
        id: "b",
        title: "The propensity score and overlap",
        prompt:
          "Fit a logit of train on age and educ and save each worker's predicted probability of training as ps with predict, pr. Summarize ps among trainees and among the rest. Inverse-probability weighting gives each trainee a weight of 1/ps; store the largest of those weights, 1 divided by the smallest ps among trainees, in a scalar named wmax.",
        checks: [
          {
            id: "ps",
            label: "ps exists",
            kind: "variable",
            name: "ps",
            message:
              "After logit train age educ, create the score with predict ps, pr.",
          },
          {
            id: "low",
            label: "The number of workers with a score below 0.05 matches",
            kind: "count",
            if: "ps < 0.05",
            message:
              "ps should be the predicted probability from logit train age educ, with no other covariates. Use predict ps, pr.",
          },
          {
            id: "wmax",
            label: "wmax is the largest weight among trainees",
            kind: "value",
            expr: "scalar(wmax)",
            message:
              "Run summarize ps if train == 1 and then scalar wmax = 1/r(min). r(min) must come from the trainees' summary.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the largest inverse-probability weight among trainees? Give one decimal.",
          expr: "scalar(wmax)",
          decimals: 1,
          mistakes: [
            {
              value: 75.17,
              message:
                "That uses the smallest score in the whole sample, which belongs to a worker who did not train. A non-trainee's weight is 1/(1 - ps), not 1/ps. Take r(min) from summarize ps if train == 1.",
            },
          ],
          feedback:
            "The smallest score among trainees is 0.029, so that worker's weight is 35.0: one person stands for 35 workers in the estimate of what everyone would earn after training.",
        },
        hints: [
          "predict with the pr option after logit gives probabilities, not the linear index.",
          "summarize leaves the minimum in r(min); the weight is its reciprocal.",
          "logit train age educ\npredict ps, pr\nsummarize ps if train == 1\nscalar wmax = 1/r(min)\nsummarize ps if train == 0",
        ],
        solution:
          "logit train age educ\npredict ps, pr\nsummarize ps if train == 1\nscalar wmax = 1/r(min)\nsummarize ps if train == 0",
        explanation:
          "Overlap asks whether, for every combination of age and schooling, some workers train and some do not. Here the scores run from 0.029 to 0.575 among trainees and from 0.013 to 0.589 among the rest, so the two ranges coincide and no trainee lacks comparable non-trainees. Overlap holds, but it is thin at the bottom: 48 workers have scores below 0.05, and one of them trained. That trainee carries a weight of 35, which is why weighting estimators can be noisy even when overlap technically holds, and why analysts report the extreme weights or trim them. A score near 0 or 1 is a warning that the estimate leans on a handful of people, and a score of exactly 0 or 1 for some covariate values means the effect for those workers is not identified by any of the estimators that follow.",
      },
      {
        id: "c",
        title: "Regression adjustment",
        prompt:
          "Estimate the average treatment effect by regression adjustment: teffects ra with earnings modeled on age and educ, and train as the treatment. Store the ATE in b_ra.",
        checks: [
          {
            id: "sub",
            label: "The last estimator is regression adjustment",
            kind: "text",
            expr: "e(subcmd)",
            equals: "ra",
            message:
              "Use teffects ra (earn age educ) (train). The first parentheses hold the outcome model, the second the treatment.",
          },
          {
            id: "bra",
            label: "b_ra holds the regression-adjustment ATE",
            kind: "value",
            expr: "scalar(b_ra)",
            message:
              "Store scalar b_ra = _b[ATE:r1vs0.train] right after teffects ra, with age and educ in the outcome model.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Regression adjustment fits earnings on age and educ separately for trainees and non-trainees, predicts both potential outcomes for every worker and averages the difference. Besides the absence of unrecorded confounders, what must hold for it to be right that inverse-probability weighting does not need?",
          answers: [
            "The model for earnings must be correct in each group",
            "The logit for who trains must be correct",
            "The effect must be the same for every worker",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Regression adjustment never fits a model for who trains; teffects reports its treatment model as none. The logit is what weighting relies on.",
            "Regression adjustment allows the effect to vary with age and schooling, since it fits a separate equation for each group and averages the difference over everyone.",
          ],
          feedback:
            "RA leans on the outcome model and IPW on the treatment model. Both lean equally on selection on observables: given age and schooling, who trains must be unrelated to what they would earn.",
        },
        hints: [
          "teffects ra takes two parenthesized parts: (outcome covariates) (treatment).",
          "The ATE coefficient is named ATE:r1vs0.train.",
          "teffects ra (earn age educ) (train)\nscalar b_ra = _b[ATE:r1vs0.train]",
        ],
        solution:
          "teffects ra (earn age educ) (train)\nscalar b_ra = _b[ATE:r1vs0.train]",
        explanation:
          "Adjusting for age and schooling moves the estimate from 1.50 to 6.37, with a robust standard error of 0.63. The downward pull of the age and schooling gaps is gone. What remains is a comparison of trainees with non-trainees of the same age and schooling, and that comparison is still not clean: among workers of the same age and schooling, the ones who trained are more motivated. RA cannot see motivation, so it attributes the earnings that motivation produces to the course.",
      },
      {
        id: "d",
        title: "Weighting and the doubly robust estimator",
        prompt:
          "Estimate the same ATE by inverse-probability weighting, with train modeled on age and educ, and store it in b_ipw. Then use augmented IPW, with earnings on age and educ and train on age and educ, and store it in b_aipw.",
        predict: {
          kind: "choice",
          prompt:
            "Regression adjustment gave 6.37; IPW models who trains instead of earnings, and AIPW models both. Before you run them, where will they land?",
          answers: [
            "Back near the true 4, because they model who enrolls",
            "Within about one standard error of the RA estimate",
            "Below the raw difference of 1.50",
          ],
          correct: 1,
          reveal:
            "IPW gives 5.94 and AIPW 6.20, both within a standard error of 6.37. The three estimators use different models but the same covariates, so they share the same blind spot. Modeling enrollment cannot help when the variable that drives enrollment is not in the model.",
        },
        checks: [
          {
            id: "bipw",
            label: "b_ipw holds the weighting ATE",
            kind: "value",
            expr: "scalar(b_ipw)",
            message:
              "Use teffects ipw (earn) (train age educ) and store _b[ATE:r1vs0.train] in b_ipw. The outcome model for IPW is the outcome alone.",
          },
          {
            id: "baipw",
            label: "b_aipw holds the doubly robust ATE",
            kind: "value",
            expr: "scalar(b_aipw)",
            message:
              "Use teffects aipw (earn age educ) (train age educ) and store _b[ATE:r1vs0.train] in b_aipw.",
          },
          {
            id: "sub",
            label: "The last estimator is augmented IPW",
            kind: "text",
            expr: "e(subcmd)",
            equals: "aipw",
            message: "Run teffects aipw last in this part, after teffects ipw.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "All three adjusted estimates sit near 6, about two above the truth, and agree with one another. What is the most plausible reason?",
          answers: [
            "Motivation raises both enrollment and earnings and is in none of the models, so selection on observables fails for all three",
            "The logit for who trains is misspecified",
            "The linear model for earnings is misspecified",
            "800 workers are too few for the estimators to settle",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Regression adjustment uses no logit at all and gives the same answer, and AIPW is protected against a wrong logit when the earnings model is right. A bad logit cannot explain the agreement.",
            "IPW uses no earnings model and gives the same answer, and AIPW is protected against a wrong earnings model when the logit is right. Here both models match the simulation in the variables they include.",
            "The standard errors are about 0.7, and the estimates miss the truth by about 2.2, three standard errors, all in the same direction. That is bias, not noise.",
          ],
          feedback:
            "Doubly robust means robust to one of two model specifications, not to an omitted confounder. Agreement among RA, IPW and AIPW is evidence that the models fit; it says nothing about unconfoundedness.",
        },
        hints: [
          "For IPW the first parentheses hold only the outcome, and the second hold the treatment and its covariates.",
          "AIPW takes the RA outcome model and the IPW treatment model together.",
          "teffects ipw (earn) (train age educ)\nscalar b_ipw = _b[ATE:r1vs0.train]\nteffects aipw (earn age educ) (train age educ)\nscalar b_aipw = _b[ATE:r1vs0.train]",
        ],
        solution:
          "teffects ipw (earn) (train age educ)\nscalar b_ipw = _b[ATE:r1vs0.train]\nteffects aipw (earn age educ) (train age educ)\nscalar b_aipw = _b[ATE:r1vs0.train]",
        explanation:
          "IPW reweights each group to look like the whole sample in age and schooling: trainees by 1/ps and others by 1/(1 - ps). It needs the logit to be right. AIPW starts from the regression-adjustment predictions and corrects them with weighted residuals, so it is consistent if either the earnings model or the logit is right. Here both models are right in what they include, so the three agree: 6.37, 5.94 and 6.20, with IPW the noisiest (standard error 0.71) because of the large weights found in part b. They are all wrong by about the same amount, because all three assume that once age and schooling are held fixed, enrollment is as good as random.",
      },
      {
        id: "e",
        title: "What the analyst could not see",
        prompt:
          "Now use what only a simulation can give you. Re-estimate the AIPW model with motiv added to both the earnings model and the treatment model, and store the ATE in b_full.",
        predict: {
          kind: "choice",
          prompt:
            "Trainees are more motivated than non-trainees of the same age and schooling. Adding motiv to both models will move the AIPW estimate of 6.20 in which direction?",
          answers: ["Down, toward 4", "Up, further from 4", "Hardly at all"],
          correct: 0,
          reveal:
            "It falls to 4.02, a move of 2.19, and the true 4 now sits well inside the confidence interval. The size of that move is the bias that a confounder the data do not record produced in every adjusted estimate.",
        },
        checks: [
          {
            id: "bfull",
            label: "b_full holds the ATE with motivation in both models",
            kind: "value",
            expr: "scalar(b_full)",
            message:
              "Use teffects aipw (earn age educ motiv) (train age educ motiv) and store _b[ATE:r1vs0.train] in b_full.",
          },
          {
            id: "sub",
            label: "The last estimator is augmented IPW",
            kind: "text",
            expr: "e(subcmd)",
            equals: "aipw",
            message:
              "The last command in this part should be teffects aipw with motiv in both sets of parentheses.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Real data never record motivation, but suppose the course is oversubscribed and that one year its places were allocated by lottery among the workers who applied. Which design should the analyst use, and what does it rest on?",
          answers: [
            "Compare lottery winners with lottery losers among applicants; the lottery balances motivation and everything else on average, and the estimate applies to applicants",
            "Keep adding covariates to AIPW until the estimate stops changing; stability shows that no confounder is left",
            "Drop workers whose propensity score is below 0.1 or above 0.9 and re-estimate; trimming removes the bias",
            "Compare trainees' earnings with their own earnings the year before the course; each worker is their own control",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "An estimate can be perfectly stable across covariate sets that all omit the same confounder, as RA, IPW and AIPW were here. Stability is not evidence of unconfoundedness.",
            "Trimming improves overlap and reduces variance, but it does nothing about a confounder, because the trimmed sample still differs in motivation.",
            "A before-after comparison without a comparison group credits the course with every change in earnings over the year, including wage growth and the rise that comes with a year of age.",
          ],
          feedback:
            "Random assignment makes the unrecorded variables balanced by design rather than by assumption. Winners against losers estimates the effect of being offered a place; if some winners do not attend, using the lottery as an instrument for attendance estimates the effect for those who attend because they won.",
        },
        hints: [
          "motiv goes in both parentheses: the earnings model and the treatment model.",
          "The coefficient name is unchanged: _b[ATE:r1vs0.train].",
          "teffects aipw (earn age educ motiv) (train age educ motiv)\nscalar b_full = _b[ATE:r1vs0.train]",
        ],
        solution:
          "teffects aipw (earn age educ motiv) (train age educ motiv)\nscalar b_full = _b[ATE:r1vs0.train]",
        explanation:
          "With motivation in the models, AIPW gives 4.02 with a standard error of 0.58, and the truth is recovered. Nothing about the estimator changed; only the covariate set did. That is the whole content of selection on observables: the method is only as good as the claim that every variable affecting both enrollment and earnings is in the data. The licensed claim from parts c and d, with age and schooling only, is that trainees earn about 6 thousand more than comparable non-trainees of the same age and schooling. The claim that the course causes that gain needs an argument that nothing like motivation is missing, and a lottery, a deadline or an eligibility rule is usually a better source of that argument than another covariate.",
      },
    ],
    takeaway:
      "Regression adjustment, inverse-probability weighting and augmented IPW all estimate the effect under selection on observables and overlap; RA needs the earnings model right, IPW the enrollment model, AIPW either one. None corrects for a confounder the data do not record, and agreement among them says nothing about whether one is missing.",
  },
  {
    id: "designs-rd-scholarship",
    set: "designs-plus",
    title: "A scholarship cutoff: regression discontinuity as a regression",
    level: "Intermediate",
    minutes: 40,
    dataset: "study",
    skills: [
      "sharp regression discontinuity",
      "centering the running variable",
      "separate slopes on each side",
      "bandwidth choice",
      "placebo cutoffs",
      "lincom",
    ],
    brief: [
      "A university awards a scholarship to every applicant who scores 70 or more on its entrance exam, and to no one below. You have 1,000 applicants, their scores (40 to 100) and an index of their first-year grades in standard-deviation units. The data are simulated. The simulation sets the effect of the scholarship at 0.25 standard deviations for an applicant who scores exactly 70, rising by 0.005 for each point above, and it bends the relation between score and grades so that a straight line over the whole range fits badly.",
      "The comparison is between applicants just below and just above 70, who should be alike in everything except the award. You will write that comparison as a regression, see how much the answer depends on the window around the cutoff, run two checks on the design, and say what the estimate does not tell you about applicants far from 70.",
      "The seed is fixed in the starter so that your draws equal the worked solution's. Run your do-file, then check each part.",
    ],
    starter: `* A scholarship cutoff at 70: regression discontinuity as a regression
* Synthetic data. The seed is fixed so your draws match the worked solution.
clear
set seed 3
set obs 1000
generate score = 40 + 60*runiform()
generate grades = 0.02*(score - 70) + 0.00002*(score - 70)^3 ///
    + (score >= 70)*(0.25 + 0.005*(score - 70)) + rnormal(0, 0.35)

* Part a: center the score and write the model
generate xc = ____
generate byte award = ____
regress grades i.award##c.score
scalar b_raw = _b[1.award]
regress grades i.award##c.xc
scalar b_full = ____

* Part b: narrower windows around the cutoff
regress grades i.award##c.xc if abs(xc) <= ____
scalar b10 = _b[1.award]
scalar se10 = _se[1.award]
regress grades i.award##c.xc if abs(xc) <= ____
scalar b5 = _b[1.award]
scalar se5 = _se[1.award]

* Part c: two checks on the design
count if score >= 69 & score < 70
scalar n_below = r(N)
count if ____
scalar n_above = r(N)
generate xp = score - 60
generate byte fake = score >= 60
regress grades i.fake##c.xp if score < 70 & abs(xp) <= 10
scalar b_placebo = ____

* Part d: applicants far from the cutoff
regress grades i.award##c.xc
lincom 1.award + ____*1.award#c.xc
scalar far = r(estimate)
scalar true95 = ____
`,
    parts: [
      {
        id: "a",
        title: "Center the score and write the model",
        prompt:
          "Generate xc, the score minus 70, and award, 1 for scores of 70 or more. Fit the model with separate lines on each side twice: first with the raw score, storing the coefficient on 1.award in b_raw, then with the centered score, storing it in b_full. Leave the centered model as the last one.",
        predict: {
          kind: "choice",
          prompt:
            "Both regressions fit the same two lines, one below 70 and one above. Will the coefficient on 1.award be the same in the raw-score model and the centered model?",
          answers: [
            "Yes, the fitted lines are the same, so the coefficient is too",
            "No: with the raw score it is the gap between the two lines at a score of 0",
            "No: the two regressions use different samples",
          ],
          correct: 1,
          reveal:
            "The raw-score coefficient is -0.130 and the centered one -0.006, while the slopes and the fit are identical. A dummy's coefficient in a model with an interaction is the gap where the other variable is zero. With the raw score that is a score of 0, thirty points below anything observed; centering puts zero at the cutoff.",
        },
        checks: [
          {
            id: "xc",
            label: "xc is the score minus 70",
            kind: "count",
            if: "abs(xc - (score - 70)) < 1e-9",
            equals: 1000,
            message:
              "Generate xc = score - 70, so that xc is 0 at the cutoff, negative below it and positive above.",
          },
          {
            id: "award",
            label: "award marks scores of 70 or more",
            kind: "count",
            if: "award == (score >= 70)",
            equals: 1000,
            message:
              "Generate award = score >= 70. An applicant scoring exactly 70 receives the scholarship.",
          },
          {
            id: "raw",
            label: "b_raw is the award coefficient with the raw score",
            kind: "value",
            expr: "scalar(b_raw)",
            message:
              "Store scalar b_raw = _b[1.award] right after regress grades i.award##c.score.",
          },
          {
            id: "full",
            label: "b_full is the award coefficient with the centered score",
            kind: "value",
            expr: "scalar(b_full)",
            message:
              "After regress grades i.award##c.xc on the whole sample, store scalar b_full = _b[1.award].",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Write the centered model as grades = b0 + b1 award + b2 xc + b3 award×xc + e. Which reading of its coefficients is right?",
          answers: [
            "b1 is the jump in expected grades at a score of 70; b3 is how much steeper the line is above the cutoff than below",
            "b3 is the effect of the scholarship, since it is the interaction",
            "b0 + b1 is the effect of the scholarship",
            "b1 is the average effect of the scholarship on everyone who received it",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "b3 changes the slope, not the level. It says how the gap between the two lines grows with distance from the cutoff, which is where the next parts get into trouble.",
            "b0 + b1 is the expected grade of an award winner who scored exactly 70. The effect is the difference from b0, which is b1.",
            "b1 is the gap at xc = 0 only. Award winners scoring 90 are not compared with anyone, because no one scoring 90 went without the award.",
          ],
          feedback:
            "Because xc is zero at the cutoff, b0 is the expected grade just below 70 and b0 + b1 just above, so b1 is the discontinuity. Writing the design as this equation before reading output is what makes the coefficient interpretable.",
        },
        hints: [
          "award is a comparison, score >= 70, which Stata stores as 1 or 0.",
          "i.award##c.xc includes award, xc and their interaction, so each side of the cutoff gets its own intercept and slope.",
          "generate xc = score - 70\ngenerate byte award = score >= 70\nregress grades i.award##c.score\nscalar b_raw = _b[1.award]\nregress grades i.award##c.xc\nscalar b_full = _b[1.award]",
        ],
        solution:
          "clear\nset seed 3\nset obs 1000\ngenerate score = 40 + 60*runiform()\ngenerate grades = 0.02*(score - 70) + 0.00002*(score - 70)^3 ///\n    + (score >= 70)*(0.25 + 0.005*(score - 70)) + rnormal(0, 0.35)\ngenerate xc = score - 70\ngenerate byte award = score >= 70\nregress grades i.award##c.score\nscalar b_raw = _b[1.award]\nregress grades i.award##c.xc\nscalar b_full = _b[1.award]",
        explanation:
          "The two regressions are reparametrizations of one model: the slope below the cutoff (0.040) and the extra slope above it (0.0018) are the same in both, and so is the fit. Only the meaning of the award coefficient changes. Centering makes it the jump at 70, which is the quantity the design identifies. Over the whole range that jump is -0.006, close to zero, although the simulation put a jump of 0.25 there. Part b shows why.",
      },
      {
        id: "b",
        title: "Narrower windows around the cutoff",
        prompt:
          "Fit the same centered model using only applicants within 10 points of the cutoff, storing the award coefficient and its standard error in b10 and se10, and then within 5 points, storing them in b5 and se5.",
        predict: {
          kind: "choice",
          prompt:
            "Halving the window from 10 points to 5 keeps about half the applicants. What will happen to the standard error of the jump?",
          answers: [
            "It will grow, by roughly the square root of two",
            "It will shrink, because the applicants are more alike",
            "It will stay about the same, because the model is the same",
          ],
          correct: 0,
          reveal:
            "It grows from 0.077 to 0.105, a factor of 1.37, close to the square root of the ratio of sample sizes, 342 to 184. A narrower window buys less bias from the curve at the price of fewer applicants.",
        },
        checks: [
          {
            id: "b10",
            label: "b10 is the jump within 10 points",
            kind: "value",
            expr: "scalar(b10)",
            message:
              "Use if abs(xc) <= 10 with the centered model and store _b[1.award] in b10 and _se[1.award] in se10.",
          },
          {
            id: "se10",
            label: "se10 is its standard error",
            kind: "value",
            expr: "scalar(se10)",
            message:
              "Store scalar se10 = _se[1.award] right after the 10-point regression, before running the next one.",
          },
          {
            id: "b5",
            label: "b5 is the jump within 5 points",
            kind: "value",
            expr: "scalar(b5)",
            message:
              "Use if abs(xc) <= 5 and store _b[1.award] in b5 and _se[1.award] in se5.",
          },
          {
            id: "n5",
            label: "The last regression uses the 5-point window",
            kind: "value",
            expr: "e(N)",
            message:
              "The last model in this part should be the 5-point window, abs(xc) <= 5.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the estimated jump in grades at the cutoff using the 10-point window? Give two decimals.",
          expr: "scalar(b10)",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(b_full)",
              message:
                "That is the full-range estimate from part a. The question asks for the 10-point window.",
            },
            {
              expr: "scalar(b5)",
              message:
                "That is the 5-point window. The question asks for the 10-point window.",
            },
          ],
          feedback:
            "Within 10 points the jump is 0.24 standard deviations, with a standard error of 0.077, close to the 0.25 the simulation set.",
        },
        hints: [
          "abs(xc) <= 10 keeps scores from 60 to 80.",
          "Store each scalar immediately after its regression, before the next one replaces _b and _se.",
          "regress grades i.award##c.xc if abs(xc) <= 10\nscalar b10 = _b[1.award]\nscalar se10 = _se[1.award]\nregress grades i.award##c.xc if abs(xc) <= 5\nscalar b5 = _b[1.award]\nscalar se5 = _se[1.award]",
        ],
        solution:
          "regress grades i.award##c.xc if abs(xc) <= 10\nscalar b10 = _b[1.award]\nscalar se10 = _se[1.award]\nregress grades i.award##c.xc if abs(xc) <= 5\nscalar b5 = _b[1.award]\nscalar se5 = _se[1.award]",
        explanation:
          "Over the whole range, straight lines fit a curved relation, and each line misses the curve where it matters most, at its end next to the cutoff; here the two misses push in opposite directions and erase the jump. Within 10 points of 70 the curve is nearly straight, and the estimate is 0.24. Within 5 points it is 0.34 with a standard error of 0.105, consistent with 0.25 but noisier. That is the bandwidth trade-off in one table: a wide window lends precision and invites bias from functional form; a narrow one is closer to the ideal comparison and less precise. Published RD work chooses the window by a data-driven rule and shows that the estimate survives nearby choices. In a real application the curve is unknown, so the stability of the estimate across windows is the evidence.",
      },
      {
        id: "c",
        title: "Two checks on the design",
        prompt:
          "First, count applicants with scores in [69, 70) and in [70, 71) and store the counts in n_below and n_above. Then put a placebo cutoff at 60, where nothing happens: center the score at 60, mark scores of 60 or more as fake, and fit the RD model among applicants below 70 within 10 points of 60. Store the fake jump in b_placebo.",
        predict: {
          kind: "number",
          prompt:
            "Predict the estimated jump in grades at the placebo cutoff of 60, in standard deviations.",
          expr: "scalar(b_placebo)",
          decimals: 2,
          reveal:
            "The placebo jump is -0.03 with a standard error of 0.078, indistinguishable from zero, as it should be where no rule changes anything. A clear jump at a fake cutoff would mean the method finds discontinuities that are not there, and a real one would deserve the same doubt.",
        },
        checks: [
          {
            id: "below",
            label: "n_below counts scores in [69, 70)",
            kind: "value",
            expr: "scalar(n_below)",
            equals: 20,
            message:
              "Use count if score >= 69 & score < 70, then scalar n_below = r(N).",
          },
          {
            id: "above",
            label: "n_above counts scores in [70, 71)",
            kind: "value",
            expr: "scalar(n_above)",
            equals: 18,
            message:
              "Use count if score >= 70 & score < 71, then scalar n_above = r(N).",
          },
          {
            id: "placebo",
            label: "b_placebo is the jump at the fake cutoff",
            kind: "value",
            expr: "scalar(b_placebo)",
            message:
              "Regress grades on i.fake##c.xp among applicants with score < 70 and abs(xp) <= 10, then store _b[1.fake].",
          },
          {
            id: "n",
            label: "The placebo regression uses applicants from 50 to 70",
            kind: "value",
            expr: "e(N)",
            equals: 340,
            message:
              "Restrict the placebo model with if score < 70 & abs(xp) <= 10.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "A sharp RD rests on one assumption. Which is it, and what do these two checks say about it?",
          answers: [
            "That expected grades without the award change smoothly through 70; similar counts on each side and no jump at a fake cutoff are consistent with it, though neither can prove it at 70 itself",
            "That applicants above and below 70 are alike at every score; the checks prove it",
            "That the award was randomly assigned; the placebo test confirms the randomization",
            "That the effect is the same for every applicant; the placebo test shows it is",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Applicants at 50 and at 90 are not alike, and the design does not need them to be. It needs only that nothing but the award changes abruptly at 70.",
            "The award follows a fixed rule on the score, not a lottery. RD works as if assignment were random only in a narrow band around 70, and only if applicants cannot place themselves on one side.",
            "The placebo test says nothing about how the effect varies; the simulation makes it grow with the score. RD does not need a constant effect, but its estimate applies at the cutoff.",
          ],
          feedback:
            "Continuity fails if applicants can sort across 70, for example by retaking the exam until they pass, or if something else changes at 70. Bunching just above the cutoff would show sorting; here 20 and 18 applicants fall in the bins on either side, which shows none.",
        },
        hints: [
          "count leaves the number of rows in r(N).",
          "The placebo model has the same shape as the real one: i.fake##c.xp, with xp = score - 60.",
          "count if score >= 69 & score < 70\nscalar n_below = r(N)\ncount if score >= 70 & score < 71\nscalar n_above = r(N)\ngenerate xp = score - 60\ngenerate byte fake = score >= 60\nregress grades i.fake##c.xp if score < 70 & abs(xp) <= 10\nscalar b_placebo = _b[1.fake]",
        ],
        solution:
          "count if score >= 69 & score < 70\nscalar n_below = r(N)\ncount if score >= 70 & score < 71\nscalar n_above = r(N)\ngenerate xp = score - 60\ngenerate byte fake = score >= 60\nregress grades i.fake##c.xp if score < 70 & abs(xp) <= 10\nscalar b_placebo = _b[1.fake]",
        explanation:
          "The two checks address the two ways the design fails: sorting would show up as too many applicants just above 70 and too few just below; the counts of 20 and 18 show no such pattern, which a formal density test would make precise. A spurious discontinuity would show up as jumps where none belong; the fake cutoff at 60 gives -0.03. The placebo uses only applicants below 70 so that the real award cannot leak into it. Both results are consistent with continuity, and continuity at 70 itself remains an assumption, since no one at 70 is observed without the award.",
      },
      {
        id: "d",
        title: "Applicants far from the cutoff",
        prompt:
          "Refit the full-range centered model and use lincom to read the gap between the two fitted lines at a score of 95, which is 25 points above the cutoff. Store it in far. Then store in true95 the effect the simulation set for an applicant scoring 95: 0.25 + 0.005 × 25.",
        checks: [
          {
            id: "far",
            label: "far is the model's gap between the lines at 95",
            kind: "value",
            expr: "scalar(far)",
            message:
              "After regress grades i.award##c.xc on all applicants, run lincom 1.award + 25*1.award#c.xc and store r(estimate) in far.",
          },
          {
            id: "true",
            label: "true95 is the simulated effect at 95",
            kind: "value",
            expr: "scalar(true95)",
            equals: 0.375,
            message:
              "The simulation's effect is 0.25 + 0.005*(score - 70). At 95 that is 0.25 + 0.005*25.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The admissions office asks what the scholarship does for applicants who score around 95. Which answer does the evidence license?",
          answers: [
            "The design estimates the effect at 70, about 0.24 standard deviations; for applicants at 95 it says nothing without an assumption about grades they would have had without the award, which no data above 70 can check",
            "About 0.24, since the RD estimate is the average effect of the scholarship",
            "About 0.04, the gap between the full-range lines at 95",
            "Nothing at all, since the full-range jump was zero",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The RD estimate is the effect for applicants at the cutoff. Here the simulation makes the effect larger at higher scores, 0.375 at 95, so carrying 0.24 up the scale understates it.",
            "That number extends the below-70 line into a region where no applicant goes without the award. In this simulation it is far from the true 0.375, and nothing in the data would warn you.",
            "The full-range jump was an artifact of fitting straight lines to a curve. The 10-point estimate shows an effect at the cutoff; what is missing is evidence about other scores.",
          ],
          feedback:
            "RD identifies a local effect, and extending it requires a model of untreated grades above 70, where every applicant is treated, so the extension is an assumption, not an estimate.",
        },
        hints: [
          "The gap between the two lines at xc = 25 is b1 + 25 × b3.",
          "lincom leaves its estimate in r(estimate).",
          "regress grades i.award##c.xc\nlincom 1.award + 25*1.award#c.xc\nscalar far = r(estimate)\nscalar true95 = 0.25 + 0.005*25",
        ],
        solution:
          "regress grades i.award##c.xc\nlincom 1.award + 25*1.award#c.xc\nscalar far = r(estimate)\nscalar true95 = 0.25 + 0.005*25",
        explanation:
          "The full-range model says the two lines are 0.04 apart at 95; the simulation says the effect there is 0.375. The fitted line above 70 describes award winners well. The line below 70, pushed 25 points past the last applicant who went without the award, is a guess about a counterfactual no one observes. Only a simulation can show how wrong that guess is. With real data the error would be invisible, and the honest report is the local one: an effect of about a quarter of a standard deviation for applicants at the margin of the award, which is the group a small change in the cutoff would affect.",
      },
    ],
    takeaway:
      "A sharp RD, written with the running variable centered and a separate slope on each side, estimates the jump at the cutoff under continuity of untreated outcomes there; the estimate should be shown to survive narrower windows and a placebo cutoff. It licenses a claim about applicants at the margin, not about applicants far from it.",
  },
  {
    id: "designs-did-by-hand",
    set: "designs-plus",
    title:
      "Difference-in-differences by hand, and when a lagged outcome is right",
    level: "Intermediate",
    minutes: 40,
    dataset: "schools",
    skills: [
      "difference-in-differences",
      "naming interaction coefficients",
      "lincom",
      "regression to the mean",
      "lagged-outcome adjustment",
      "choosing a design",
    ],
    brief: [
      "A district of 160 schools ran a reading program in its weakest schools, chosen by long-run standing, between a 2019 test and a 2023 test. Scores rose district-wide by about 2 points over those years, and the simulation sets the program's effect at exactly 3 points. The data are simulated: quality is each school's permanent standing, score0 is its score without the program and score is what was observed.",
      "You will compute three comparisons from four means, recover all three from one regression, and then change the way schools were chosen to see when difference-in-differences fails and what to do instead. The last two parts use score0, which a simulation can show and real data never can.",
      "The seed is fixed in the starter so that your draws equal the worked solution's. Run your do-file, then check each part.",
    ],
    starter: `* A reading program in 160 schools: difference-in-differences by hand
* Synthetic data. The seed is fixed so your draws match the worked solution.
clear
set seed 4
set obs 160
generate school = _n
generate quality = rnormal(0, 5)
generate byte treat = quality < -2
expand 2
bysort school: generate byte post = _n - 1
generate score0 = 60 + quality + 2*post + rnormal(0, 3)
generate score = score0 + 3*treat*post

* Part a: four means and three comparisons
foreach t in 0 1 {
    foreach p in 0 1 {
        quietly summarize score if treat == \`t' & post == \`p'
        scalar m\`t'\`p' = r(mean)
    }
}
scalar cross = ____
scalar ba = ____
scalar did = ____

* Part b: the same comparisons from one regression
regress score i.treat##i.post, vce(cluster school)
lincom ____

* Part c: a program given to the schools with the lowest 2019 scores
bysort school (post): generate pre = score[1]
generate byte low = pre < 55
regress score0 i.low##i.post, vce(cluster school)
scalar did_low = ____

* Part d: adjusting for the 2019 score instead of differencing
xtset school post
generate dscore = D.score
regress dscore i.treat pre, vce(robust)
scalar b_lag = ____
`,
    parts: [
      {
        id: "a",
        title: "Four means and three comparisons",
        prompt:
          "The loop stores the mean score for each group and year in m00, m01, m10 and m11, with treat first and post second. From them compute cross, the 2023 gap between program schools and the rest; ba, the change in program schools from 2019 to 2023; and did, that change minus the change in the other schools.",
        predict: {
          kind: "choice",
          prompt:
            "The program raised scores by 3 points in the schools that received it, and those were the district's weakest schools. In 2023, after the program, how will program schools compare with the rest?",
          answers: [
            "Below the other schools",
            "About level with them",
            "Above them, by about 3 points",
          ],
          correct: 0,
          reveal:
            "Program schools still score 5.93 points below the others in 2023. They started 8.63 points behind, and a 3-point gain does not close that gap. A comparison after the fact would conclude the program hurt.",
        },
        checks: [
          {
            id: "cross",
            label: "cross is the 2023 gap",
            kind: "value",
            expr: "scalar(cross)",
            message:
              "cross is m11 - m01: program schools minus other schools, both in 2023.",
          },
          {
            id: "ba",
            label: "ba is the change in program schools",
            kind: "value",
            expr: "scalar(ba)",
            message:
              "ba is m11 - m10: program schools in 2023 minus the same schools in 2019.",
          },
          {
            id: "did",
            label: "did is the difference in differences",
            kind: "value",
            expr: "scalar(did)",
            message:
              "did is (m11 - m10) - (m01 - m00): the program schools' change minus the other schools' change.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Before you read the numbers, which of the three comparisons identifies the program's effect here, and on what assumption?",
          answers: [
            "did, if program schools' scores would have changed by as much as the others' without the program",
            "cross, if program and other schools would have scored the same in 2023 without the program",
            "ba, if program schools' scores would not have changed without the program",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The schools were chosen for being weak, so they would have scored lower in 2023 regardless. The 2023 gap mixes the program with that difference in levels.",
            "Because scores rose across the district, a before-after change in program schools credits the program with that common rise.",
          ],
          feedback:
            "Difference-in-differences lets the groups differ in level and removes a change common to both. It needs parallel trends: the same change without the program, which cannot be observed for program schools.",
        },
        hints: [
          "Each comparison is a difference of two of the four means; did is a difference of two differences.",
          "Treat comes first in the scalar names: m10 is program schools in 2019.",
          "scalar cross = m11 - m01\nscalar ba = m11 - m10\nscalar did = (m11 - m10) - (m01 - m00)",
        ],
        solution:
          "clear\nset seed 4\nset obs 160\ngenerate school = _n\ngenerate quality = rnormal(0, 5)\ngenerate byte treat = quality < -2\nexpand 2\nbysort school: generate byte post = _n - 1\ngenerate score0 = 60 + quality + 2*post + rnormal(0, 3)\ngenerate score = score0 + 3*treat*post\nforeach t in 0 1 {\n    foreach p in 0 1 {\n        quietly summarize score if treat == `t' & post == `p'\n        scalar m`t'`p' = r(mean)\n    }\n}\nscalar cross = m11 - m01\nscalar ba = m11 - m10\nscalar did = (m11 - m10) - (m01 - m00)",
        explanation:
          "The three numbers are -5.93, 4.65 and 2.70, against a true effect of 3. The 2023 gap is biased down by the 8.6-point head start of the other schools; the before-after change is biased up by the 1.95-point rise that happened everywhere. Difference-in-differences removes both: the first difference removes each group's level and the second removes the common change. Its estimate, 2.70, is within sampling error of 3.",
      },
      {
        id: "b",
        title: "The same comparisons from one regression",
        prompt:
          "Regress score on i.treat##i.post with standard errors clustered by school. Then use lincom to recover the 2023 gap, the 2023 difference between program and other schools, from the coefficients.",
        checks: [
          {
            id: "int",
            label: "The interaction equals did",
            kind: "value",
            expr: "_b[1.treat#1.post]",
            message:
              "Regress score on i.treat##i.post, which includes both main effects and their interaction.",
          },
          {
            id: "cluster",
            label: "Errors are clustered by school",
            kind: "text",
            expr: "e(clustvar)",
            equals: "school",
            message:
              "Add vce(cluster school): each school appears twice, and its two scores share its permanent quality.",
          },
          {
            id: "lincom",
            label: "The last lincom is the 2023 gap",
            kind: "value",
            expr: "r(estimate)",
            message:
              "The 2023 gap is the 2019 gap plus the interaction: lincom 1.treat + 1.treat#1.post.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "In score = b0 + b1 treat + b2 post + b3 treat×post + e, what is b1, the coefficient on 1.treat?",
          answers: [
            "The 2019 gap between program schools and the rest, which the design allows to be anything",
            "The effect of the program",
            "The program schools' change from 2019 to 2023",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The effect is b3, the interaction. b1 is measured in 2019, before the program, when post is 0.",
            "That change is b2 + b3: the common change plus the extra change in program schools.",
          ],
          feedback:
            "b0 is m00, b1 is m10 - m00, b2 is m01 - m00, and b3 is the difference in differences. The 2023 gap is b1 + b3 and the before-after change is b2 + b3, so the three comparisons of part a are three combinations of one set of coefficients.",
        },
        hints: [
          "i.treat##i.post gives coefficients named 1.treat, 1.post and 1.treat#1.post.",
          "In 2023 post is 1, so the program-school line is b0 + b1 + b2 + b3 and the other-school line is b0 + b2.",
          "regress score i.treat##i.post, vce(cluster school)\nlincom 1.treat + 1.treat#1.post",
        ],
        solution:
          "regress score i.treat##i.post, vce(cluster school)\nlincom 1.treat + 1.treat#1.post",
        explanation:
          "The interaction is 2.70, identical to the four-means calculation, because a model with two dummies and their interaction fits the four cell means exactly. Its clustered standard error is 0.68, so the 95 percent interval runs from about 1.3 to 4.1 and includes the true 3. The coefficient on 1.treat, -8.63, is the 2019 gap; it is large, and it is harmless to the design because it is differenced away. Writing the equation first and naming each coefficient is what turns the output into the three comparisons.",
      },
      {
        id: "c",
        title: "Chosen by last year's score",
        prompt:
          "Suppose the district had instead given the program to every school whose 2019 score was below 55, and suppose the program did nothing. Then the scores you would observe are score0. Build pre, each school's 2019 score, and low, 1 when pre is below 55; estimate the difference in differences for low schools with score0 as the outcome, clustered by school; store the interaction in did_low.",
        predict: {
          kind: "choice",
          prompt:
            "In this version the program has no effect at all. What will the difference-in-differences estimate for the low-scoring schools be?",
          answers: ["Clearly positive", "Close to zero", "Clearly negative"],
          correct: 0,
          reveal:
            "It is 3.06, with a standard error of 0.69: larger than the real program's estimate in part b, for a program that did nothing. Schools picked for a low 2019 score include many that simply had a bad year, and a bad year does not repeat.",
        },
        checks: [
          {
            id: "pre",
            label: "pre is each school's 2019 score",
            kind: "count",
            if: "low == 1",
            equals: 76,
            message:
              "Use bysort school (post): generate pre = score[1], so that both rows of a school carry its 2019 score, then low = pre < 55.",
          },
          {
            id: "did",
            label: "did_low is the interaction",
            kind: "value",
            expr: "scalar(did_low)",
            message:
              "Regress score0 on i.low##i.post with vce(cluster school) and store _b[1.low#1.post] in did_low.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Why does difference-in-differences find an effect that is not there?",
          answers: [
            "Selection used the 2019 score, which includes a temporary shock; schools with bad luck in 2019 recover by 2023, so low schools would have gained more than others without any program and parallel trends fails",
            "The low schools are weaker on average, and difference-in-differences cannot handle groups that differ in level",
            "Clustering by school is wrong when the program is assigned by score",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Level differences are what the design removes; in part b the program schools were 8.6 points behind and the estimate was fine. The problem is a difference in change.",
            "Clustering affects the standard error, not the estimate of 3.06, and the program is still constant within school.",
          ],
          feedback:
            "This is regression to the mean, sometimes called an Ashenfelter dip when people select into a program after a bad spell. A design that picks units on a noisy pre-period outcome builds a violation of parallel trends into the comparison.",
        },
        hints: [
          "bysort school (post) sorts each school's rows by year, so score[1] is its 2019 score.",
          "In 2019 score equals score0, so pre can come from either. The outcome for this scenario is score0.",
          "bysort school (post): generate pre = score[1]\ngenerate byte low = pre < 55\nregress score0 i.low##i.post, vce(cluster school)\nscalar did_low = _b[1.low#1.post]",
        ],
        solution:
          "bysort school (post): generate pre = score[1]\ngenerate byte low = pre < 55\nregress score0 i.low##i.post, vce(cluster school)\nscalar did_low = _b[1.low#1.post]",
        explanation:
          "Of the 38 schools that score below 55 in 2019, some are permanently weak and some are average schools that had a bad year. In 2023 the second kind drift back toward their usual level, so the low group's mean rises by more than the district's, by 3.06 points, with no program at all. Parallel trends is an assumption about what would have happened without the program, and here the rule that chose the schools guaranteed it would fail. In real data you would see the warning only with more pre-period years: a dip just before selection.",
      },
      {
        id: "d",
        title: "Adjusting for the 2019 score instead",
        prompt:
          "Now return to the real program, which was assigned on permanent quality, and try a common alternative to differencing: compare changes among schools with the same starting score. Declare the panel, build dscore as the change in score, and regress it on i.treat and pre with robust standard errors. Store the treat coefficient in b_lag.",
        predict: {
          kind: "choice",
          prompt:
            "The program's true effect is 3 and was assigned on permanent quality. Where will the estimate that controls for the 2019 score land?",
          answers: [
            "Close to 3, like difference-in-differences",
            "Well below 3",
            "Well above 3",
          ],
          correct: 1,
          reveal:
            "It is -1.49, far below 3. Among schools with the same 2019 score, the program schools are permanently weaker, so they must have had a good year in 2019 to score as well; they then fall back, and the adjustment charges that fall to the program.",
        },
        checks: [
          {
            id: "blag",
            label: "b_lag is the treat coefficient",
            kind: "value",
            expr: "scalar(b_lag)",
            message:
              "Regress dscore on i.treat and pre and store _b[1.treat] in b_lag. dscore = D.score after xtset school post.",
          },
          {
            id: "n",
            label: "The regression uses one row per school",
            kind: "value",
            expr: "e(N)",
            equals: 160,
            message:
              "dscore is missing in 2019, so the regression should use 160 schools. Build it with generate dscore = D.score after xtset school post.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Which rule fits the two ways the schools were chosen?",
          answers: [
            "If selection follows a permanent trait, difference to remove it and do not condition on the pre-period score; if selection follows the pre-period score itself, condition on that score, since differencing is then biased by the rebound",
            "Always condition on the pre-period score, since it holds more information than differencing",
            "Always difference, since fixed traits are the only threat",
            "Neither works unless the program is randomized",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Conditioning on the 2019 score gave -1.49 for a program worth 3. When selection is on a permanent trait, holding the noisy score fixed compares schools that had different luck.",
            "Differencing gave 3.06 for a program worth nothing when selection was on the 2019 score. Fixed traits are one threat; transitory shocks that drive selection are another.",
            "Each method is right under a stated assignment rule, and knowing the rule tells you which to trust. Randomization removes the need to know it.",
          ],
          feedback:
            "The two estimators fail in opposite directions under each other's assumption, which is why, when the assignment rule is unclear, analysts report both and treat them as rough bounds. The rule is the design: learn how units were chosen before choosing the comparison.",
        },
        hints: [
          "xtset school post lets D. take the change within a school; dscore is missing in 2019.",
          "The coefficient on 1.treat compares program and other schools with the same 2019 score.",
          "xtset school post\ngenerate dscore = D.score\nregress dscore i.treat pre, vce(robust)\nscalar b_lag = _b[1.treat]",
        ],
        solution:
          "xtset school post\ngenerate dscore = D.score\nregress dscore i.treat pre, vce(robust)\nscalar b_lag = _b[1.treat]",
        explanation:
          "Controlling for the 2019 score gives -1.49 with a standard error of 0.81, while differencing gave 2.70 for a true effect of 3. The coefficient on pre, -0.49, shows the rebound: schools that scored high in 2019 tend to fall back and schools that scored low tend to recover. Holding the 2019 score fixed matches each program school with stronger schools that had worse luck, and their recovery makes the program look harmful. In part c the roles reverse: selection on the 2019 score breaks differencing, and conditioning on that score is the right adjustment, although there it is imprecise, because every school below 55 is treated and the comparison leans on the straight-line fit across the threshold, as in a discontinuity design.",
      },
    ],
    takeaway:
      "Difference-in-differences is the regression with treat, post and their interaction; the interaction estimates the effect under parallel trends, and the other coefficients are the comparisons it improves on. Whether to difference or to condition on the pre-period outcome depends on how units were chosen, and choosing on a noisy pre-period outcome breaks parallel trends by construction.",
  },
  {
    id: "designs-event-study",
    set: "designs-plus",
    title: "An event study written by hand, and a pre-trend it exposes",
    level: "Advanced",
    minutes: 45,
    dataset: "firms",
    skills: [
      "event-time indicators",
      "two-way fixed effects",
      "leads and lags",
      "joint tests of pre-trends",
      "group-specific trends",
      "clustered standard errors",
    ],
    brief: [
      "Sixty regions are observed from 2012 to 2021, and thirty of them start a hiring subsidy in 2017. The outcome is jobs per 100 adults. The data are simulated: the subsidy adds 1.0 in its first year and 0.5 more each year after, reaching 3.0 in 2021. A second outcome, jobs_b, describes a different world in which the subsidy did nothing and the subsidy regions were already growing 0.4 a year faster than the rest.",
      "You will build the event-time indicators yourself, so that every coefficient has a name you chose, estimate the pooled difference-in-differences and the event study for both outcomes, and see what the years before 2017 reveal that one pooled number hides.",
      "The seed is fixed in the starter so that your draws equal the worked solution's. Run your do-file, then check each part.",
    ],
    starter: `* A hiring subsidy in 30 of 60 regions from 2017: an event study by hand
* Synthetic data. The seed is fixed so your draws match the worked solution.
clear
set seed 1
set obs 60
generate region = _n
generate a = rnormal(0, 2)
generate byte treat = region <= 30
expand 10
bysort region: generate year = 2011 + _n
generate y0 = 20 + a + 0.3*(year - 2012) + rnormal(0, 1)
generate effect = cond(year >= 2017, 1 + 0.5*(year - 2017), 0)
generate jobs = y0 + treat*effect
generate jobs_b = y0 + 0.4*treat*(year - 2016)
xtset region year

* Part a: event-time indicators, with 2016 as the reference year
generate byte post = year >= 2017
generate byte treat_post = treat*post
forvalues k = 2/5 {
    generate byte lead\`k' = ____
}
forvalues k = 0/4 {
    generate byte lag\`k' = ____
}

* Part b: the pooled difference in differences
xtreg jobs treat_post i.year, fe vce(cluster region)
scalar pooled = ____

* Part c: the event study
xtreg jobs lead5 lead4 lead3 lead2 lag0 lag1 lag2 lag3 lag4 i.year, ____
testparm ____

* Part d: the same two models for jobs_b
xtreg jobs_b treat_post i.year, fe vce(cluster region)
scalar pooled_b = _b[treat_post]
xtreg jobs_b ____ i.year, fe vce(cluster region)
testparm lead5 lead4 lead3 lead2

* Part e: a repair that assumes the trend would have continued
generate trend = treat*(year - 2016)
xtreg jobs_b ____ lag0 lag1 lag2 lag3 lag4 i.year, fe vce(cluster region)
`,
    parts: [
      {
        id: "a",
        title: "Event-time indicators",
        prompt:
          "For subsidy regions only, make one indicator per year away from 2017: lead2 to lead5 for 2015 back to 2012, and lag0 to lag4 for 2017 to 2021. Each is treat times a test of the year. Leave 2016, lead1, out: it is the reference year.",
        checks: [
          {
            id: "lead5",
            label: "lead5 marks subsidy regions in 2012",
            kind: "count",
            if: "lead5 == 1 & treat == 1 & year == 2012",
            equals: 30,
            message:
              "lead`k' should be treat*(year == 2017 - `k'), so lead5 is 1 for subsidy regions in 2012.",
          },
          {
            id: "lag4",
            label: "lag4 marks subsidy regions in 2021",
            kind: "count",
            if: "lag4 == 1",
            equals: 30,
            message:
              "lag`k' should be treat*(year == 2017 + `k'), so lag4 is 1 for subsidy regions in 2021 only.",
          },
          {
            id: "ref",
            label: "Only 2016 is left without an indicator",
            kind: "count",
            if: "treat == 1 & lead2 + lead3 + lead4 + lead5 + lag0 + lag1 + lag2 + lag3 + lag4 == 0",
            equals: 30,
            message:
              "Every subsidy-region year except 2016 should have exactly one indicator. Check the ranges: 2/5 for leads and 0/4 for lags.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Why must one pre-period year, here 2016, be left without an indicator?",
          answers: [
            "With region effects in the model, indicators for all ten subsidy-region years would be collinear with them; leaving 2016 out makes every coefficient a change relative to the year before the subsidy",
            "Because nothing happened in 2016",
            "To keep the model from having too many parameters for 600 observations",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Nothing happened in 2012 to 2015 either. The omission is a normalization, and any pre-period year would do; the year just before the start is the convention because it makes the coefficients easy to read.",
            "The model has fewer than 80 parameters for 600 rows. The issue is exact collinearity, not too many parameters.",
          ],
          feedback:
            "The ten indicators sum to treat, which the region effects already absorb. Dropping one turns each remaining coefficient into the gap between subsidy and other regions in that year, minus the same gap in 2016.",
        },
        hints: [
          "Inside the loop, `k' is the distance from 2017; a lead is k years before, a lag k years after.",
          "Multiply by treat so that the indicators are zero for regions without the subsidy.",
          "forvalues k = 2/5 {\n    generate byte lead`k' = treat*(year == 2017 - `k')\n}\nforvalues k = 0/4 {\n    generate byte lag`k' = treat*(year == 2017 + `k')\n}",
        ],
        solution:
          "clear\nset seed 1\nset obs 60\ngenerate region = _n\ngenerate a = rnormal(0, 2)\ngenerate byte treat = region <= 30\nexpand 10\nbysort region: generate year = 2011 + _n\ngenerate y0 = 20 + a + 0.3*(year - 2012) + rnormal(0, 1)\ngenerate effect = cond(year >= 2017, 1 + 0.5*(year - 2017), 0)\ngenerate jobs = y0 + treat*effect\ngenerate jobs_b = y0 + 0.4*treat*(year - 2016)\nxtset region year\ngenerate byte post = year >= 2017\ngenerate byte treat_post = treat*post\nforvalues k = 2/5 {\n    generate byte lead`k' = treat*(year == 2017 - `k')\n}\nforvalues k = 0/4 {\n    generate byte lag`k' = treat*(year == 2017 + `k')\n}",
        explanation:
          "Building the indicators by hand makes the model explicit: jobs = region effect + year effect + a coefficient for each subsidy-region year other than 2016 + error. The year effects carry what all regions share in each year, the region effects carry permanent differences, and each lead or lag coefficient is a difference in differences between that year and 2016. With a single adoption year, event time and calendar time coincide for subsidy regions, so lag2 is simply the subsidy regions in 2019.",
      },
      {
        id: "b",
        title: "The pooled difference in differences",
        prompt:
          "Fit two-way fixed effects with a single subsidy indicator: xtreg jobs treat_post i.year, fe, clustered by region. Store the coefficient on treat_post in pooled.",
        predict: {
          kind: "number",
          prompt:
            "The simulated effect is 1.0, 1.5, 2.0, 2.5 and 3.0 in 2017 to 2021, and zero before. Predict the single pooled coefficient.",
          expr: "scalar(pooled)",
          decimals: 1,
          reveal:
            "The pooled coefficient is 2.00, the average of the five yearly effects. With a balanced panel and one adoption date, the pooled estimate weights each post year equally, so a growing effect is reported as its midpoint; it would overstate the first year and understate the last.",
        },
        checks: [
          {
            id: "cmd",
            label: "The last model is xtreg",
            kind: "text",
            expr: "e(cmd)",
            equals: "xtreg",
            message:
              "Use xtreg jobs treat_post i.year, fe vce(cluster region) after xtset region year.",
          },
          {
            id: "pooled",
            label: "pooled holds the treat_post coefficient",
            kind: "value",
            expr: "scalar(pooled)",
            message:
              "Store scalar pooled = _b[treat_post] right after the regression, which needs region effects (fe) and year effects (i.year).",
          },
          {
            id: "cluster",
            label: "Errors are clustered by region",
            kind: "text",
            expr: "e(clustvar)",
            equals: "region",
            message:
              "Add vce(cluster region): a region's errors are correlated across its ten years.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the clustered standard error of the pooled estimate? Give three decimals.",
          expr: "_se[treat_post]",
          decimals: 3,
          mistakes: [
            {
              expr: "_b[treat_post]",
              message:
                "That is the coefficient. The standard error is the next column.",
            },
          ],
          feedback:
            "The standard error is 0.168 with 60 clusters, so the pooled effect is estimated precisely. Precision about the average says nothing about whether the average is the right summary, or whether parallel trends holds.",
        },
        hints: [
          "fe adds region effects; i.year adds year effects.",
          "The coefficient is named treat_post.",
          "xtreg jobs treat_post i.year, fe vce(cluster region)\nscalar pooled = _b[treat_post]",
        ],
        solution:
          "xtreg jobs treat_post i.year, fe vce(cluster region)\nscalar pooled = _b[treat_post]",
        explanation:
          "Two-way fixed effects with one adoption date and a balanced panel is the two-group, two-period comparison averaged over years: the mean gap after 2017 minus the mean gap before. Its 2.00 is the average of 1.0, 1.5, 2.0, 2.5 and 3.0. With staggered adoption the same regression would also compare late adopters with already-treated regions and could weight some effects negatively; here the single date keeps it clean.",
      },
      {
        id: "c",
        title: "The event study",
        prompt:
          "Replace treat_post with the four leads and five lags, keeping region and year effects and clustering by region. Then test the four leads jointly with testparm.",
        checks: [
          {
            id: "lag0",
            label: "The 2017 coefficient matches",
            kind: "value",
            expr: "_b[lag0]",
            message:
              "Include lead5 lead4 lead3 lead2 lag0 lag1 lag2 lag3 lag4 and i.year, with fe and vce(cluster region).",
          },
          {
            id: "lag4",
            label: "The 2021 coefficient matches",
            kind: "value",
            expr: "_b[lag4]",
            message:
              "lag4 should be in the model; check that its indicator marks subsidy regions in 2021.",
          },
          {
            id: "test",
            label: "The last test is the joint test of the four leads",
            kind: "value",
            expr: "r(p)",
            message:
              "Run testparm lead5 lead4 lead3 lead2 right after the event-study regression, and only the leads.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the p-value of the joint test that the four leads are zero? Give three decimals.",
          expr: "r(p)",
          decimals: 3,
          mistakes: [
            {
              value: 0,
              message:
                "That tests the lags as well, and they should be far from zero if the subsidy works. Test only lead5 to lead2.",
            },
          ],
          feedback:
            "The leads are jointly insignificant, p = 0.835, and individually between -0.05 and 0.26: subsidy and other regions moved together before 2017, as far as four years and 60 regions can tell.",
        },
        hints: [
          "Use the same xtreg as part b with the nine indicators in place of treat_post.",
          "testparm takes a list of variables.",
          "xtreg jobs lead5 lead4 lead3 lead2 lag0 lag1 lag2 lag3 lag4 i.year, fe vce(cluster region)\ntestparm lead5 lead4 lead3 lead2",
        ],
        solution:
          "xtreg jobs lead5 lead4 lead3 lead2 lag0 lag1 lag2 lag3 lag4 i.year, fe vce(cluster region)\ntestparm lead5 lead4 lead3 lead2",
        explanation:
          "The lags trace the effect the simulation built: 1.04, 1.55, 1.98, 2.70 and 3.17 against 1.0, 1.5, 2.0, 2.5 and 3.0. The leads sit near zero. Flat leads are what parallel trends predicts, so they support it, but they cannot prove it: trends could diverge after 2016 for reasons unrelated to the subsidy, and a joint test with four leads and 60 clusters has limited power against a gentle pre-trend. The event study also shows what the pooled 2.00 concealed, an effect that roughly triples over five years.",
      },
      {
        id: "d",
        title: "The same models when the subsidy did nothing",
        prompt:
          "Run the pooled model for jobs_b and store its coefficient in pooled_b, then the event study for jobs_b, and test its four leads jointly.",
        predict: {
          kind: "choice",
          prompt:
            "For jobs_b the subsidy has no effect at all, but subsidy regions were already growing 0.4 a year faster. What will the pooled difference in differences give?",
          answers: [
            "About zero, since the subsidy did nothing",
            "About 2.0, the same as for jobs",
            "Something negative",
          ],
          correct: 1,
          reveal:
            "It is 2.00, identical to jobs to every printed digit. The simulation arranged it: a trend gap of 0.4 a year raises the post-2017 mean gap relative to the pre-2017 mean gap by 0.4 times 5 years, exactly the average of the real effect. One pooled number cannot tell an effect from a trend.",
        },
        checks: [
          {
            id: "pooled",
            label: "pooled_b holds the pooled estimate for jobs_b",
            kind: "value",
            expr: "scalar(pooled_b)",
            message:
              "Store scalar pooled_b = _b[treat_post] after xtreg jobs_b treat_post i.year, fe vce(cluster region).",
          },
          {
            id: "lead5",
            label: "The 2012 coefficient for jobs_b matches",
            kind: "value",
            expr: "_b[lead5]",
            message:
              "The event study for jobs_b uses the same nine indicators, region and year effects, and clustering as part c.",
          },
          {
            id: "test",
            label: "The last test is the joint test of the four leads",
            kind: "value",
            expr: "r(p)",
            message:
              "Run testparm lead5 lead4 lead3 lead2 right after the jobs_b event study.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The jobs_b leads are -1.36, -1.25, -0.54 and -0.42 for 2012 to 2015, jointly significant. What do they say?",
          answers: [
            "Subsidy regions were gaining on the others before 2017, so parallel trends fails, and the positive lags mix that trend with whatever the subsidy did",
            "The subsidy hurt jobs before it started",
            "The pre-period is noisy, so the leads can be ignored as long as the lags are significant",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Negative leads mean subsidy regions were further behind in 2012 than in 2016 relative to the others. They were catching up before the subsidy existed.",
            "The leads rise steadily and are jointly significant at p = 0.012. A pattern this regular is a trend, and the lags continue the same line.",
          ],
          feedback:
            "The lags for jobs_b, 0.44 rising to 2.17, continue the straight line through the leads. An event study's value is that it shows the pre-period, where a violated assumption leaves a trace.",
        },
        hints: [
          "Copy the two regressions from parts b and c with jobs_b as the outcome.",
          "Run testparm after the event study, not after the pooled model.",
          "xtreg jobs_b treat_post i.year, fe vce(cluster region)\nscalar pooled_b = _b[treat_post]\nxtreg jobs_b lead5 lead4 lead3 lead2 lag0 lag1 lag2 lag3 lag4 i.year, fe vce(cluster region)\ntestparm lead5 lead4 lead3 lead2",
        ],
        solution:
          "xtreg jobs_b treat_post i.year, fe vce(cluster region)\nscalar pooled_b = _b[treat_post]\nxtreg jobs_b lead5 lead4 lead3 lead2 lag0 lag1 lag2 lag3 lag4 i.year, fe vce(cluster region)\ntestparm lead5 lead4 lead3 lead2",
        explanation:
          "The two worlds give the same pooled estimate and different event studies. For jobs the leads are flat and the lags rise from 1 to 3; for jobs_b the whole sequence of coefficients lies on one straight line through 2016, from -1.36 in 2012 to 2.17 in 2021, against a true trend of -1.6 to 2.0. A reader shown only the pooled 2.00 could not choose between a subsidy that works and one that does nothing. Plotting or testing the leads is the minimum a difference-in-differences claim owes its reader.",
      },
      {
        id: "e",
        title: "A repair, and what it assumes",
        prompt:
          "Allow subsidy regions their own linear trend, estimated from the years before 2017: generate trend as treat times (year - 2016) and fit jobs_b on trend and the five lags, with region and year effects, clustered by region. The leads are left out, so the pre-period identifies the trend.",
        checks: [
          {
            id: "trend",
            label: "The trend coefficient matches",
            kind: "value",
            expr: "_b[trend]",
            message:
              "Generate trend = treat*(year - 2016) and include it with lag0 to lag4 and i.year, without the leads.",
          },
          {
            id: "lag4",
            label: "The 2021 coefficient matches",
            kind: "value",
            expr: "_b[lag4]",
            message:
              "Keep all five lags in the model so that only 2012 to 2016 identify the trend.",
          },
          {
            id: "cluster",
            label: "Errors are clustered by region",
            kind: "text",
            expr: "e(clustvar)",
            equals: "region",
            message: "Add vce(cluster region) to the trend model.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The trend is estimated at 0.35 a year against a true 0.4, and the lags fall to between 0.10 and 0.40, none significant. A referee asks which estimate to report for jobs_b. Which answer is defensible?",
          answers: [
            "Report the event study with its leads, and the trend-adjusted lags as a check that holds only if the pre-2017 divergence would have continued in a straight line; better still, find comparison regions on the same pre-2017 path",
            "Report the trend-adjusted lags as the effect, since the trend has been controlled",
            "Report the pooled 2.00, since it is precise",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The adjustment extrapolates five pre-period years into five post-period years. If the divergence would have slowed or sped up, the lags absorb the difference, and nothing after 2016 can check it.",
            "The pooled estimate is precise and, for jobs_b, entirely produced by the trend. Precision does not repair a violated assumption.",
          ],
          feedback:
            "Group-specific trends trade parallel trends for parallel deviations from linear trends, another assumption. The lag standard errors grow, from about 0.35 in the event study to between 0.40 and 0.72, because the trend is an extra quantity estimated from five years.",
        },
        hints: [
          "trend is zero for regions without the subsidy and counts years from 2016 in subsidy regions.",
          "Include trend and lag0 to lag4 only; with the leads in as well, the trend would be collinear with them.",
          "generate trend = treat*(year - 2016)\nxtreg jobs_b trend lag0 lag1 lag2 lag3 lag4 i.year, fe vce(cluster region)",
        ],
        solution:
          "generate trend = treat*(year - 2016)\nxtreg jobs_b trend lag0 lag1 lag2 lag3 lag4 i.year, fe vce(cluster region)",
        explanation:
          "With the lags saturating 2017 to 2021, only 2012 to 2016 identify the trend, and the model projects it forward. Here the projection is right because the simulation made the divergence linear, so the lags drop to noise around zero. The same regression would remove part of a real effect that grows over time if the pre-period trend were mismeasured, and it cannot distinguish a trend that would have continued from one that would have stopped. What the evidence licenses for jobs_b is that the raw event study fails its pre-trend check and that, under linear extrapolation, there is no detectable effect.",
      },
    ],
    takeaway:
      "An event study is difference-in-differences with one coefficient per year relative to a reference year; its leads show whether the comparison held before the policy. A single pooled coefficient can be identical in a world with an effect and a world with only a diverging trend, and adjusting for a trend replaces one untestable assumption with another.",
  },
  {
    id: "designs-panel-fe-re-known",
    set: "designs-plus",
    title:
      "First differences, fixed and random effects with a correlation you set",
    level: "Advanced",
    minutes: 35,
    dataset: "firms",
    skills: [
      "first differences",
      "within estimator",
      "random effects",
      "Hausman test",
      "pooled OLS bias",
      "choosing a panel estimator",
    ],
    brief: [
      "The data follow 300 workers over two years, each with a permanent ability that raises productivity and some hours a month spent in training. The data are simulated, and training raises a productivity index by exactly 2 per hour. There are two versions of training hours: hours_a, assigned by a rota and unrelated to ability, and hours_c, chosen by the workers, with abler workers choosing more. out_a and out_c are the productivity that goes with each.",
      "The simulation sets how strongly hours_c depends on ability, through the coefficient 0.8 in its generate line. Because you know that correlation, you can check what fixed and random effects each assume, instead of inferring it from a test. You will also see that with two periods, first differences and fixed effects are the same estimator.",
      "The seed is fixed in the starter so that your draws equal the worked solution's. Run your do-file, then check each part.",
    ],
    starter: `* Training and productivity: first differences, fixed and random effects
* Synthetic data. The seed is fixed so your draws match the worked solution.
clear
set seed 5
set obs 300
generate worker = _n
generate ability = rnormal(0, 1)
expand 2
bysort worker: generate year = _n
generate hours_a = rnormal(0, 1)
generate hours_c = 0.8*ability + rnormal(0, 0.6)
generate out_a = 1 + 2*hours_a + 2*ability + rnormal(0, 1)
generate out_c = 1 + 2*hours_c + 2*ability + rnormal(0, 1)
xtset worker year

* Part a: the correlation you set, and pooled OLS
correlate hours_c ability
scalar r_c = r(rho)
regress out_c hours_c, vce(cluster worker)
scalar b_pool = ____

* Part b: first differences against fixed effects
generate dout = D.out_c
generate dhours = D.hours_c
regress dout dhours
scalar b_fd = _b[dhours]
scalar se_fd = _se[dhours]
xtreg out_c hours_c i.year, ____
scalar b_fe = _b[hours_c]
scalar se_fe = _se[hours_c]

* Part c: fixed against random effects when hours are unrelated to ability
xtreg out_a hours_a, fe
estimates store fe_a
scalar se_fe_a = _se[hours_a]
xtreg out_a hours_a, ____
estimates store re_a
scalar se_re_a = _se[hours_a]
hausman fe_a re_a

* Part d: fixed against random effects when abler workers train more
xtreg out_c hours_c, fe
estimates store fe_c
xtreg out_c hours_c, re
estimates store re_c
scalar b_re_c = ____
hausman fe_c re_c
`,
    parts: [
      {
        id: "a",
        title: "The correlation you set, and pooled OLS",
        prompt:
          "Store the correlation between hours_c and ability in r_c. Then regress out_c on hours_c, pooling both years and clustering by worker, and store the slope in b_pool.",
        predict: {
          kind: "choice",
          prompt:
            "The true effect of an hour of training is 2, and abler workers both train more and produce more. Where will the pooled slope fall?",
          answers: ["Well above 2", "Close to 2", "Well below 2"],
          correct: 0,
          reveal:
            "The pooled slope comes out at 3.67: with a correlation of 0.76 between chosen hours and ability, more than a third of it is ability, not training. This is omitted-variable bias with the omitted variable the panel is about to remove.",
        },
        checks: [
          {
            id: "rc",
            label: "r_c is the correlation of hours_c and ability",
            kind: "value",
            expr: "scalar(r_c)",
            message:
              "After correlate hours_c ability, store scalar r_c = r(rho).",
          },
          {
            id: "pool",
            label: "b_pool is the pooled slope",
            kind: "value",
            expr: "scalar(b_pool)",
            message:
              "Regress out_c on hours_c alone, with vce(cluster worker), and store _b[hours_c] in b_pool.",
          },
          {
            id: "cluster",
            label: "Errors are clustered by worker",
            kind: "text",
            expr: "e(clustvar)",
            equals: "worker",
            message:
              "Add vce(cluster worker): each worker appears twice, and both rows share the worker's ability.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the pooled OLS slope of out_c on hours_c? Give two decimals.",
          expr: "scalar(b_pool)",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(r_c)",
              message:
                "That is the correlation between hours and ability. The question asks for the regression slope.",
            },
          ],
          feedback:
            "The pooled slope is 3.67 against a true 2. Its clustered standard error, 0.089, is small: a precise estimate of the wrong quantity.",
        },
        hints: [
          "correlate stores the correlation in r(rho).",
          "Pooled OLS is plain regress on the stacked rows.",
          "correlate hours_c ability\nscalar r_c = r(rho)\nregress out_c hours_c, vce(cluster worker)\nscalar b_pool = _b[hours_c]",
        ],
        solution:
          "clear\nset seed 5\nset obs 300\ngenerate worker = _n\ngenerate ability = rnormal(0, 1)\nexpand 2\nbysort worker: generate year = _n\ngenerate hours_a = rnormal(0, 1)\ngenerate hours_c = 0.8*ability + rnormal(0, 0.6)\ngenerate out_a = 1 + 2*hours_a + 2*ability + rnormal(0, 1)\ngenerate out_c = 1 + 2*hours_c + 2*ability + rnormal(0, 1)\nxtset worker year\ncorrelate hours_c ability\nscalar r_c = r(rho)\nregress out_c hours_c, vce(cluster worker)\nscalar b_pool = _b[hours_c]",
        explanation:
          "In the population, the pooled slope is 2 plus 2 times the slope of ability on hours_c, which is 0.8 divided by the variance of hours_c, 0.8² + 0.6² = 1. So the slope converges to 2 + 1.6 = 3.6, and the sample gives 3.67. The bias is the omitted-variable formula with ability as the omitted variable, and it does not shrink with more workers. What a panel adds is the ability to compare each worker with the same worker in the other year.",
      },
      {
        id: "b",
        title: "First differences against fixed effects",
        prompt:
          "The starter builds the year-to-year changes and regresses one on the other, with a constant. Fit the within estimator with year effects, xtreg out_c hours_c i.year, fe, and store its slope and standard error in b_fe and se_fe.",
        predict: {
          kind: "choice",
          prompt:
            "With two years per worker, how will the first-difference regression with a constant compare with fixed effects with a year dummy?",
          answers: [
            "The same slope and the same standard error",
            "The same slope, but a different standard error",
            "Different slopes, both near 2",
          ],
          correct: 0,
          reveal:
            "Both give 2.028 with a standard error of 0.0882, identical to the last digit. With two periods, a worker's deviation from their own mean is plus or minus half their change, so the within regression is the differenced regression in disguise, and the degrees-of-freedom corrections line up.",
        },
        checks: [
          {
            id: "fd",
            label: "b_fd is the first-difference slope",
            kind: "value",
            expr: "scalar(b_fd)",
            message:
              "dout and dhours are D.out_c and D.hours_c after xtset worker year; regress dout dhours with its constant.",
          },
          {
            id: "fe",
            label: "b_fe is the within slope with year effects",
            kind: "value",
            expr: "scalar(b_fe)",
            message:
              "Use xtreg out_c hours_c i.year, fe and store _b[hours_c] in b_fe and _se[hours_c] in se_fe.",
          },
          {
            id: "same",
            label: "The two slopes are equal",
            kind: "value",
            expr: "scalar(b_fd) - scalar(b_fe)",
            equals: 0,
            message:
              "The difference between b_fd and b_fe should be zero. The FD regression needs its constant and the FE regression needs i.year.",
          },
          {
            id: "sefe",
            label: "se_fe is the within standard error",
            kind: "value",
            expr: "scalar(se_fe)",
            message:
              "Store scalar se_fe = _se[hours_c] right after the fixed-effects regression.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Why does the constant in the differenced regression correspond to the year dummy in the fixed-effects regression?",
          answers: [
            "Differencing turns a year-2 shift common to all workers into a constant in the change; leaving the constant out would force that shift to zero, as would leaving out i.year",
            "The constant absorbs the worker effects, which the year dummy also absorbs",
            "It does not; the two estimators agree by coincidence in this sample",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Differencing removes the worker effects entirely; nothing is left for the constant to absorb from them. The constant is the mean change common to everyone.",
            "The equality is algebraic and holds in every two-period panel. With three or more periods the two estimators differ, and the choice between them turns on the serial correlation of the errors.",
          ],
          feedback:
            "Both estimators remove the worker effect, first differences by subtracting last year and the within transformation by subtracting the worker's mean. With T = 2 these are the same up to a factor of one half, which cancels in the slope.",
        },
        hints: [
          "fe goes after the comma; i.year is a regressor.",
          "Store the scalars before running anything else.",
          "xtreg out_c hours_c i.year, fe\nscalar b_fe = _b[hours_c]\nscalar se_fe = _se[hours_c]",
        ],
        solution:
          "generate dout = D.out_c\ngenerate dhours = D.hours_c\nregress dout dhours\nscalar b_fd = _b[dhours]\nscalar se_fd = _se[dhours]\nxtreg out_c hours_c i.year, fe\nscalar b_fe = _b[hours_c]\nscalar se_fe = _se[hours_c]",
        explanation:
          "Both routes give 2.028, close to the true 2, because both compare each worker with the same worker in the other year and so remove ability, whatever its correlation with hours. The price is that only the change within each worker identifies the slope; all the variation between workers, which is where the bias lived, is discarded with it. With more than two periods the estimators part company, as the panel set shows on the firms data, and fixed effects is efficient when the errors are serially uncorrelated, first differences when they follow a random walk.",
      },
      {
        id: "c",
        title: "When hours are unrelated to ability",
        prompt:
          "For the rota version, fit fixed and random effects of out_a on hours_a, store each set of estimates and its standard error (se_fe_a and se_re_a), and run hausman fe_a re_a.",
        predict: {
          kind: "choice",
          prompt:
            "Hours on the rota are unrelated to ability. Which estimator will report the smaller standard error for hours_a?",
          answers: [
            "Random effects",
            "Fixed effects",
            "They will be identical",
          ],
          correct: 0,
          reveal:
            "Random effects reports 0.054 and fixed effects 0.057, with both slopes near 2.05. RE also uses part of the between-worker variation, which is valid when the worker effect is unrelated to hours, so it is more precise. The gain is small here because half of the variation in rota hours is within workers anyway.",
        },
        checks: [
          {
            id: "sefe",
            label: "se_fe_a is the fixed-effects standard error",
            kind: "value",
            expr: "scalar(se_fe_a)",
            message:
              "After xtreg out_a hours_a, fe, store scalar se_fe_a = _se[hours_a].",
          },
          {
            id: "sere",
            label: "se_re_a is the random-effects standard error",
            kind: "value",
            expr: "scalar(se_re_a)",
            message:
              "After xtreg out_a hours_a, re, store scalar se_re_a = _se[hours_a].",
          },
          {
            id: "p",
            label: "The last test is the Hausman comparison",
            kind: "value",
            expr: "r(p)",
            message:
              "Store the two models as fe_a and re_a and run hausman fe_a re_a, consistent estimator first.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the Hausman p-value for the rota version? Give three decimals.",
          expr: "r(p)",
          decimals: 3,
          feedback:
            "With a p-value of 0.806, the test correctly finds no systematic difference: the two estimates differ by 0.005, well within the precision of that difference.",
        },
        hints: [
          "The re option fits random effects; store it with estimates store re_a.",
          "hausman takes the consistent model first and the efficient one second.",
          "xtreg out_a hours_a, fe\nestimates store fe_a\nscalar se_fe_a = _se[hours_a]\nxtreg out_a hours_a, re\nestimates store re_a\nscalar se_re_a = _se[hours_a]\nhausman fe_a re_a",
        ],
        solution:
          "xtreg out_a hours_a, fe\nestimates store fe_a\nscalar se_fe_a = _se[hours_a]\nxtreg out_a hours_a, re\nestimates store re_a\nscalar se_re_a = _se[hours_a]\nhausman fe_a re_a",
        explanation:
          "When the worker effect is unrelated to the regressor, both estimators are consistent and random effects, a weighted average of the within and between comparisons, is the more efficient. The Hausman statistic measures whether the two differ by more than sampling error would allow; here they do not. A non-rejection is weak evidence on its own, since the test can lack power, but in this simulation you know the assumption holds.",
      },
      {
        id: "d",
        title: "When abler workers train more",
        prompt:
          "Repeat the comparison for chosen hours: fixed and random effects of out_c on hours_c, stored as fe_c and re_c, then hausman fe_c re_c. Store the random-effects slope in b_re_c.",
        predict: {
          kind: "choice",
          prompt:
            "Fixed effects gives about 2.03 and pooled OLS 3.67. Where will random effects land?",
          answers: [
            "Between them, pulled toward the pooled estimate",
            "Near 2, like fixed effects",
            "Above the pooled estimate",
          ],
          correct: 0,
          reveal:
            "Random effects gives 3.11 because it subtracts only a fraction of each worker's mean, theta = 0.46, so it keeps more than half of the between-worker comparison, and that comparison carries the ability bias.",
        },
        checks: [
          {
            id: "bre",
            label: "b_re_c is the random-effects slope",
            kind: "value",
            expr: "scalar(b_re_c)",
            message:
              "After xtreg out_c hours_c, re, store scalar b_re_c = _b[hours_c] before running hausman.",
          },
          {
            id: "chi2",
            label: "The last test is the Hausman comparison for hours_c",
            kind: "value",
            expr: "r(chi2)",
            message:
              "Run hausman fe_c re_c after storing the fixed-effects model as fe_c and the random-effects model as re_c, without i.year.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "A colleague says: 'The workers are a random sample, so random effects is appropriate.' Which reply is right?",
          answers: [
            "Random effects is not about how workers were sampled; it assumes the worker effect is uncorrelated with hours. Here the simulation set that correlation at about 0.76, RE is biased to 3.11, and fixed effects is the estimate to report",
            "Agreed, since the Hausman test cannot be trusted with only two periods",
            "Random effects is fine because its standard error is smaller",
            "Neither is usable; only pooled OLS with clustered errors handles a correlated worker effect",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The Hausman statistic here is 517, and you do not need it: you set the correlation. Two periods are enough for both estimators.",
            "A smaller standard error around a biased estimate makes the error more convincing, not smaller.",
            "Pooled OLS is the most biased of the three, 3.67. Clustering corrects its standard error, not its coefficient.",
          ],
          feedback:
            "Fixed against random effects is a statement about one correlation, between the unit effect and the regressors. When it is zero RE is consistent and more precise; when it is not, only the estimators that remove the unit effect are consistent.",
        },
        hints: [
          "Store the random-effects slope before hausman, which does not change _b but is the last command of the part.",
          "Use no year effects in either model, so the two compare the same coefficients.",
          "xtreg out_c hours_c, fe\nestimates store fe_c\nxtreg out_c hours_c, re\nestimates store re_c\nscalar b_re_c = _b[hours_c]\nhausman fe_c re_c",
        ],
        solution:
          "xtreg out_c hours_c, fe\nestimates store fe_c\nxtreg out_c hours_c, re\nestimates store re_c\nscalar b_re_c = _b[hours_c]\nhausman fe_c re_c",
        explanation:
          "The Hausman statistic is 517 with one degree of freedom, an overwhelming rejection, and for once the reason is known: the simulation made chosen hours depend on ability. Random effects treats ability as part of the error and assumes it is unrelated to hours, so it inherits much of the pooled bias. Fixed effects, at 2.03, makes no assumption about that correlation. The name is misleading: in both models the worker effect is a random draw; the difference is whether it may be correlated with the regressors. When it may, as with any choice workers make for themselves, fixed effects or first differences is the design.",
      },
    ],
    takeaway:
      "With two periods, first differences with a constant and fixed effects with a year dummy are the same estimator. Random effects adds the between-worker comparison and is consistent only if the unit effect is uncorrelated with the regressors; when it is, RE is more precise, and when it is not, RE lands between fixed effects and the biased pooled slope.",
  },
];
