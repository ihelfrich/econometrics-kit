// Console problems: binary-count. See ../schema.js for the shape of a problem.
// Four investigations on binary outcomes and counts: a blood-pressure trial
// (linear probability, logit and probit), union membership (odds ratios and
// predicted probabilities), clinic visits (Poisson and negative binomial)
// and a gravity model of trade (log-linear OLS against Poisson).
export const BINARY_COUNT_PROBLEMS = [
  {
    id: "binary-who-improves",
    set: "binary-count",
    title: "Who improves on the drug? Three models for a binary outcome",
    level: "Intermediate",
    minutes: 40,
    dataset: "health",
    skills: [
      "linear probability model",
      "logit",
      "probit",
      "average marginal effects",
      "predicted probabilities",
    ],
    brief: [
      "A fictional trial gave a blood-pressure drug to about half of 360 patients in six clinics. A patient counts as improved if systolic pressure fell by 10 mmHg or more between entry and 12 weeks. About one patient in twenty left before the second reading, so the outcome is missing for some rows. The data are synthetic; nothing here says anything about a real drug.",
      "You will fit the same specification as a linear probability model, a logit and a probit, put the three on a common scale with average marginal effects, and then find out where the linear probability model breaks. Each part saves its results as named scalars, so a check still passes after later parts have run other models. Use factor-variable notation for the binary regressors (i.treated, i.female, i.smoker) so that margins reports a discrete change from 0 to 1.",
    ],
    starter: `* Who improves on the drug?
sysuse health, clear

* Part a: linear probability model with robust standard errors
____ improved i.treated age i.female i.smoker bp_before, ____
scalar b_lpm = ____
scalar se_lpm = ____
scalar n_lpm = ____

* Part b: the same specification as a logit and as a probit
____ improved i.treated age i.female i.smoker bp_before
scalar b_logit = ____
scalar ll_logit = e(ll)
____ improved i.treated age i.female i.smoker bp_before
scalar b_probit = ____
scalar ll_probit = e(ll)

* Part c: average marginal effect of treated after each model
logit improved i.treated age i.female i.smoker bp_before
margins, dydx(____)
scalar ame_logit = el(r(table), 1, colnumb(r(table), "____"))
probit improved i.treated age i.female i.smoker bp_before
margins, dydx(____)
scalar ame_probit = el(r(table), 1, colnumb(r(table), "____"))

* Part d: a stricter outcome, and fitted values outside [0, 1]
generate large = (bp_before - bp_after >= ____) if !missing(bp_after)
____ large i.treated age i.female i.smoker bp_before, vce(robust)
scalar b_lpm_large = _b[1.treated]
predict p_lpm, ____
count if p_lpm < 0 & ____
scalar n_below = r(N)
count if p_lpm > 1 & !missing(large)
scalar n_above = r(N)

* Part e: the logit for the same outcome
logit large i.treated age i.female i.smoker bp_before
predict p_logit, ____
count if (p_logit < 0 | p_logit > 1) & !missing(p_logit)
scalar n_logit_out = r(N)
margins, dydx(treated)
scalar ame_large = ____
`,
    parts: [
      {
        id: "a",
        title: "A linear probability model",
        prompt:
          "Regress improved on i.treated, age, i.female, i.smoker and bp_before by OLS with heteroskedasticity-robust standard errors. Save the coefficient on 1.treated as b_lpm, its standard error as se_lpm and the number of observations the model used as n_lpm.",
        checks: [
          {
            id: "b",
            label: "b_lpm is the OLS coefficient on 1.treated",
            kind: "value",
            expr: "b_lpm",
            tol: 1e-4,
            message:
              "b_lpm should be _b[1.treated] from regress improved i.treated age i.female i.smoker bp_before. Check the variable list and that the outcome comes first.",
          },
          {
            id: "se",
            label: "se_lpm is a robust standard error",
            kind: "value",
            expr: "se_lpm",
            tol: 1e-4,
            message:
              "se_lpm should be _se[1.treated] from a model fitted with vce(robust). The conventional OLS standard error differs from it.",
          },
          {
            id: "n",
            label: "n_lpm counts the rows the model used",
            kind: "value",
            expr: "n_lpm",
            message:
              "Save e(N) right after regress: scalar n_lpm = e(N). Do not count rows in memory.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many patients does the linear probability model use?",
          expr: "n_lpm",
          decimals: 0,
          mistakes: [
            {
              value: 360,
              message:
                "360 is the number of rows in memory. The outcome is missing for patients who left before the second reading, and regress drops them. Read the number of observations from the header of your output.",
            },
          ],
          feedback:
            "342 patients have a recorded outcome. Everything below uses the same 342, so the three models are compared on one sample.",
        },
        hints: [
          "regress takes the outcome first, then the regressors. Put the option vce(robust) after a comma.",
          "The coefficient on the treatment indicator is _b[1.treated]; its standard error is _se[1.treated]. Estimation commands leave the sample size in e(N).",
          "regress improved i.treated age i.female i.smoker bp_before, vce(robust)",
        ],
        solution: `sysuse health, clear
regress improved i.treated age i.female i.smoker bp_before, vce(robust)
scalar b_lpm = _b[1.treated]
scalar se_lpm = _se[1.treated]
scalar n_lpm = e(N)`,
        explanation:
          "In the linear probability model the coefficient on 1.treated is a difference in probabilities. Treated patients are about 39 percentage points more likely to have improved than untreated patients with the same age, sex, smoking status and entry pressure. The robust standard error is the right default here: the error of a binary outcome has variance p(1 - p), which cannot be constant when p varies with the regressors, so the model is heteroskedastic by construction. The 18 patients with no second reading drop out, which is why the model uses 342 rows. Whether that attrition is harmless depends on why they left; the data cannot say.",
      },
      {
        id: "b",
        title: "Logit and probit coefficients",
        prompt:
          "Fit the same specification as a logit and then as a probit. After each, save the coefficient on 1.treated (b_logit and b_probit) and the log likelihood (ll_logit and ll_probit).",
        checks: [
          {
            id: "logit",
            label: "b_logit is the logit coefficient on 1.treated",
            kind: "value",
            expr: "b_logit",
            tol: 1e-4,
            message:
              "b_logit should be _b[1.treated] saved straight after logit improved i.treated age i.female i.smoker bp_before.",
          },
          {
            id: "probit",
            label: "b_probit is the probit coefficient on 1.treated",
            kind: "value",
            expr: "b_probit",
            tol: 1e-4,
            message:
              "b_probit should be _b[1.treated] saved straight after probit with the same variable list. Save it before running anything else.",
          },
          {
            id: "ll",
            label: "Both log likelihoods are saved",
            kind: "value",
            expr: "ll_logit - ll_probit",
            tol: 1e-3,
            message:
              "ll_logit and ll_probit should be e(ll) from the logit and the probit. Their difference should match the reference run.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By what factor is the logit coefficient on 1.treated larger than the probit coefficient? Give two decimals.",
          expr: "b_logit / b_probit",
          decimals: 2,
          mistakes: [
            {
              expr: "b_probit / b_logit",
              message:
                "That is the ratio the wrong way round. Divide the logit coefficient by the probit coefficient.",
            },
          ],
          feedback:
            "The ratio is about 1.6. The logistic error distribution has standard deviation near 1.8 and the normal has 1, so logit coefficients run roughly 1.6 to 1.8 times probit coefficients when the two models fit alike.",
        },
        hints: [
          "logit and probit take the same arguments as regress: the outcome, then the regressors. Neither needs vce(robust) here.",
          "Save a coefficient right after the model that produced it, because the next estimation command replaces _b[].",
          "logit improved i.treated age i.female i.smoker bp_before, then scalar b_logit = _b[1.treated]; the same two lines with probit.",
        ],
        solution: `logit improved i.treated age i.female i.smoker bp_before
scalar b_logit = _b[1.treated]
scalar ll_logit = e(ll)
probit improved i.treated age i.female i.smoker bp_before
scalar b_probit = _b[1.treated]
scalar ll_probit = e(ll)`,
        explanation:
          "The logit coefficient (about 1.72) is a change in the log odds, and the probit coefficient (about 1.06) is a change in a standard-normal index. Neither is a change in probability, and neither is comparable with the linear probability coefficient of 0.39. The two nonlinear models have nearly the same log likelihood (about -203.3 and -203.2), so the data do not choose between them; the scale difference is a normalization of the error distribution, not a difference in what the models find.",
      },
      {
        id: "c",
        title: "Average marginal effects on a common scale",
        prompt:
          "Refit the logit, run margins, dydx(treated) and save the effect of 1.treated as ame_logit. Do the same for the probit (ame_probit). Read the effect from the matrix r(table) by the name of its column, so the code does not depend on column order.",
        checks: [
          {
            id: "logit",
            label: "ame_logit is the logit's average marginal effect",
            kind: "value",
            expr: "ame_logit",
            tol: 1e-4,
            message:
              "ame_logit should come from margins, dydx(treated) right after the logit, fitted with i.treated. Without the i. prefix margins differentiates instead of taking the 0-to-1 change.",
          },
          {
            id: "probit",
            label: "ame_probit is the probit's average marginal effect",
            kind: "value",
            expr: "ame_probit",
            tol: 1e-4,
            message:
              "ame_probit should come from margins, dydx(treated) right after the probit. Refit the probit first, since margins uses the last model.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the probit's average marginal effect of treatment? Give three decimals.",
          expr: "ame_probit",
          decimals: 3,
          mistakes: [
            {
              expr: "b_probit",
              message:
                "That is the probit index coefficient. The marginal effect is the average change in the probability of improving, which margins reports in the dy/dx column.",
            },
          ],
          feedback:
            "The probit effect is 0.393. The logit effect is 0.392 and the linear probability coefficient is 0.392. Three different models, one answer to within a percentage point.",
        },
        hints: [
          "margins, dydx(treated) averages over the sample the change in the predicted probability when treated moves from 0 to 1, for each patient's own covariates.",
          'r(table) has one column per effect. colnumb(r(table), "1.treated") finds the column of the treatment effect, and el(M, 1, j) reads row 1 (the estimate) of column j.',
          'margins, dydx(treated), then scalar ame_logit = el(r(table), 1, colnumb(r(table), "1.treated")). Repeat after probit.',
        ],
        solution: `logit improved i.treated age i.female i.smoker bp_before
margins, dydx(treated)
scalar ame_logit = el(r(table), 1, colnumb(r(table), "1.treated"))
probit improved i.treated age i.female i.smoker bp_before
margins, dydx(treated)
scalar ame_probit = el(r(table), 1, colnumb(r(table), "1.treated"))`,
        explanation:
          "An average marginal effect puts a nonlinear model back on the probability scale: it computes, for every patient, the probability of improving with treated set to 1 and to 0, holding that patient's other covariates, and averages the difference. Here the logit gives 0.392 and the probit 0.393, and the linear probability coefficient is 0.392. When fitted probabilities stay away from 0 and 1 (here they run from about 0.14 to 0.71 under the logit), the three models agree on the average effect and differ mainly in coefficient scale. The agreement says nothing about whether the effect is the same for every patient; it is an average.",
      },
      {
        id: "d",
        title: "Fitted values outside the unit interval",
        prompt:
          "The original outcome is common (42 percent improved) and the linear probability model keeps its fitted values inside [0, 1]. Make the outcome rarer. Generate large, equal to 1 when pressure fell by 20 mmHg or more and missing when bp_after is missing, and fit the linear probability model with robust standard errors. Save the treatment coefficient as b_lpm_large, predict the fitted values as p_lpm, and count the fitted values below 0 (n_below) and above 1 (n_above) among the patients the model used.",
        checks: [
          {
            id: "large",
            label: "large is defined and has the right count of ones",
            kind: "count",
            if: "large == 1",
            message:
              "large should be 1 when bp_before - bp_after >= 20 and missing when bp_after is missing. Write the missing-value condition with if !missing(bp_after), so patients who left are not coded as zero.",
          },
          {
            id: "fitted",
            label: "p_lpm holds fitted values from the linear model",
            kind: "variable",
            name: "p_lpm",
            message:
              "Create p_lpm with predict p_lpm, xb right after the regress command.",
          },
          {
            id: "below",
            label: "n_below counts negative fitted values in the sample",
            kind: "value",
            expr: "n_below",
            message:
              "n_below should count p_lpm < 0 among patients with a value of large. Restrict the count with e(sample) or !missing(large); otherwise rows outside the estimation sample are included.",
          },
          {
            id: "above",
            label: "n_above counts fitted values above 1",
            kind: "value",
            expr: "n_above",
            message:
              "n_above should be the count of p_lpm > 1 among patients with a value of large.",
          },
          {
            id: "coef",
            label: "b_lpm_large is the treatment coefficient",
            kind: "value",
            expr: "b_lpm_large",
            tol: 1e-4,
            message:
              "b_lpm_large should be _b[1.treated] from the linear model for large, fitted with vce(robust).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many of the 342 patients in the model have a negative fitted probability?",
          expr: "n_below",
          decimals: 0,
          mistakes: [
            {
              value: 45,
              message:
                "45 counts one more row than the model used. predict fills in a fitted value for every row with covariates, including patients with no second reading, one of whom has a negative value. Count within e(sample) or where large is not missing.",
            },
          ],
          feedback:
            "44 patients have fitted probabilities below zero, and none exceeds one. A probability cannot be negative, so for these patients the model's prediction is meaningless, even though it may be a good approximation to the average.",
        },
        hints: [
          "predict newvar, xb gives the linear prediction after regress. count if condition leaves the number of matching rows in r(N).",
          "predict also fills in rows that were not in the estimation sample. Add & !missing(large) or & e(sample) to the condition.",
          "generate large = (bp_before - bp_after >= 20) if !missing(bp_after); regress large i.treated age i.female i.smoker bp_before, vce(robust); predict p_lpm, xb; count if p_lpm < 0 & e(sample)",
        ],
        solution: `generate large = (bp_before - bp_after >= 20) if !missing(bp_after)
regress large i.treated age i.female i.smoker bp_before, vce(robust)
scalar b_lpm_large = _b[1.treated]
predict p_lpm, xb
count if p_lpm < 0 & e(sample)
scalar n_below = r(N)
count if p_lpm > 1 & !missing(large)
scalar n_above = r(N)`,
        explanation:
          "A linear model has no way to keep a prediction inside [0, 1], and the risk grows as the outcome becomes rare, because the fitted line then runs close to zero and the regressors, which include a continuous age and entry pressure, push some patients below it. For the 10 mmHg outcome the same regressors give fitted values between about 0.11 and 0.70, so nothing breaks. For the 20 mmHg outcome (11 percent of patients) 44 of 342 fitted values are negative. Count within the estimation sample: predict also computes values for the 18 patients with no second reading, and one of them has a negative value, which is why an unrestricted count gives 45.",
      },
      {
        id: "e",
        title: "What the logit does with the same outcome",
        prompt:
          "Fit a logit for large with the same regressors and predict the probabilities (p_logit, with the pr option). Count fitted values outside [0, 1] among rows that have one (n_logit_out), then run margins, dydx(treated) and save the treatment effect as ame_large. Compare it with b_lpm_large from part d.",
        checks: [
          {
            id: "pred",
            label: "p_logit holds predicted probabilities",
            kind: "variable",
            name: "p_logit",
            message:
              "Create p_logit with predict p_logit, pr right after the logit command.",
          },
          {
            id: "out",
            label: "No logit probability lies outside [0, 1]",
            kind: "value",
            expr: "n_logit_out",
            equals: 0,
            message:
              "n_logit_out should be the count of p_logit below 0 or above 1 among non-missing values. Check that p_logit comes from predict with the pr option, not xb.",
          },
          {
            id: "ame",
            label: "ame_large is the logit's average marginal effect",
            kind: "value",
            expr: "ame_large",
            tol: 1e-4,
            message:
              "ame_large should be the 1.treated effect from margins, dydx(treated) run straight after logit large i.treated age i.female i.smoker bp_before.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The linear model's treatment coefficient for large is 0.129 and the logit's average marginal effect is 0.126, yet the linear model gives 44 negative fitted probabilities. What follows?",
          answers: [
            "The average effect is reliable in both models, but the linear model's individual predicted probabilities are not",
            "The linear coefficient is biased and should be discarded",
            "The logit is wrong because its effect is smaller",
            "Negative fitted values show the outcome should not be modeled at all",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The two averages differ by 0.003, which is small next to their standard errors of about 0.03. Out-of-range fitted values spoil individual predictions, not necessarily the average difference.",
            "A gap of 0.003 is far inside sampling error, and the logit never leaves [0, 1], so there is no case for calling the smaller number wrong.",
            "The outcome is a legitimate binary variable. The negative values are a defect of the linear functional form, which the logit repairs.",
          ],
          feedback:
            "The two average effects agree, so for the question of how much treatment moves the probability on average the linear model is serviceable. For predicting a given patient's probability, or for a rare outcome where the average depends on the tails, use the logit or probit.",
        },
        hints: [
          "predict p_logit, pr gives predicted probabilities after logit; the default after logit is already pr, but say it.",
          "Count rows where p_logit < 0 | p_logit > 1, and exclude missing values, which Stata treats as larger than any number.",
          'margins, dydx(treated) then scalar ame_large = el(r(table), 1, colnumb(r(table), "1.treated"))',
        ],
        solution: `logit large i.treated age i.female i.smoker bp_before
predict p_logit, pr
count if (p_logit < 0 | p_logit > 1) & !missing(p_logit)
scalar n_logit_out = r(N)
margins, dydx(treated)
scalar ame_large = el(r(table), 1, colnumb(r(table), "1.treated"))`,
        explanation:
          "A logit probability is a logistic function of the index, so it lies strictly between 0 and 1 for every patient, and none is outside the interval. Its average marginal effect of treatment on large is 0.126, close to the linear coefficient of 0.129. The practical rule is a division of labor. When the target is an average effect and the outcome is not extreme, the linear probability model with robust standard errors is a defensible and transparent choice. When the target is a prediction for a particular patient, or the outcome is rare enough that the linear fit leaves the unit interval, use a model with a bounded link and report average marginal effects. A caution that applies to every model in this problem: treatment was randomized in this fictional trial, so no adjustment is needed for identification, and the regressors serve only to sharpen the estimates.",
      },
    ],
    takeaway:
      "Coefficients from the linear probability model, logit and probit live on three scales; average marginal effects put them back on one, and the linear model's trouble shows up in individual predictions, not in the average.",
  },
  {
    id: "binary-union-membership",
    set: "binary-count",
    title: "Union membership: odds ratios, effects and predicted probabilities",
    level: "Intermediate",
    minutes: 35,
    dataset: "labor",
    skills: [
      "logit",
      "odds ratios",
      "marginal effects",
      "margins, at()",
      "likelihood-ratio and Wald tests",
    ],
    brief: [
      "A fictional survey of 600 workers records whether each is in a union, along with schooling, experience, sex and region. A labor economist wants to describe how membership varies with schooling and experience, and whether region matters once those are accounted for. The data are synthetic and carry no information about any real labor market.",
      "The same logit gets read three ways in this problem: as log odds, as odds ratios and as probabilities. The skill being practiced is knowing which reading a claim needs. Results are saved as scalars so each check survives the models fitted after it. Region is stored as text; the starter encodes it so that i.reg works.",
    ],
    starter: `* Union membership
sysuse labor, clear
encode region, generate(reg)

* Part a: a logit for union membership
____ union education experience female i.reg
scalar b_educ = _b[____]
scalar b_exp = _b[____]
scalar ll_full = e(ll)

* Part b: odds ratios
logit, ____
scalar or_exp = exp(b_exp)
scalar or_educ = exp(____)
scalar or_exp10 = exp(____ * b_exp)

* Part c: average marginal effects
margins, dydx(experience education)
scalar ame_exp = el(r(table), 1, colnumb(r(table), "____"))
scalar ame_educ = el(r(table), 1, colnumb(r(table), "____"))

* Part d: predicted probabilities at representative values
margins, at(education=(12 16) experience=10 female=0)
scalar p_edu12 = el(r(table), 1, ____)
scalar p_edu16 = el(r(table), 1, ____)
scalar p_gap = ____

* Part e: do the region indicators matter?
estimates store full
test ____
scalar wald_chi2 = r(chi2)
____ union education experience female
estimates store small
lrtest full small
scalar lr_chi2 = r(chi2)
scalar lr_p = ____
`,
    parts: [
      {
        id: "a",
        title: "Fit the logit",
        prompt:
          "Fit a logit for union on education, experience, female and the region indicators i.reg. Save the coefficients on education and experience as b_educ and b_exp and the log likelihood as ll_full.",
        checks: [
          {
            id: "educ",
            label: "b_educ is the schooling coefficient",
            kind: "value",
            expr: "b_educ",
            tol: 1e-4,
            message:
              "b_educ should be _b[education] from logit union education experience female i.reg.",
          },
          {
            id: "exp",
            label: "b_exp is the experience coefficient",
            kind: "value",
            expr: "b_exp",
            tol: 1e-4,
            message:
              "b_exp should be _b[experience] from the same logit. Check that the model includes i.reg.",
          },
          {
            id: "ll",
            label: "ll_full is the full model's log likelihood",
            kind: "value",
            expr: "ll_full",
            tol: 1e-3,
            message:
              "ll_full should be e(ll) after the logit with education, experience, female and i.reg.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "What does the coefficient on experience (about 0.033) say?",
          answers: [
            "Each extra year of experience raises the log odds of membership by 0.033, other covariates held fixed",
            "Each extra year of experience raises the probability of membership by 3.3 percentage points",
            "Each extra year of experience raises the odds of membership by 33 percent",
            "Each extra year of experience raises the probability of membership by 3.3 percent",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "That reads a logit coefficient as a linear probability effect. The effect on the probability depends on where the worker sits on the logistic curve and is much smaller here; part c finds it.",
            "That moves the decimal point two places too far. A change of 0.033 in the log odds multiplies the odds by exp(0.033), about 1.034, a 3.4 percent rise in the odds.",
            "A percent change in the probability is another quantity again, and also not what the coefficient measures. The coefficient is a change in the log odds.",
          ],
          feedback:
            "A logit coefficient is a change in the log odds. The sign and significance carry over to the probability, but the size does not.",
        },
        hints: [
          "logit takes the outcome first. The region dummies come from factor-variable notation, i.reg, because reg is the encoded numeric version of region.",
          "Coefficients are stored under the variable's name: _b[education] and _b[experience]. e(ll) is the log likelihood.",
          "logit union education experience female i.reg",
        ],
        solution: `sysuse labor, clear
encode region, generate(reg)
logit union education experience female i.reg
scalar b_educ = _b[education]
scalar b_exp = _b[experience]
scalar ll_full = e(ll)`,
        explanation:
          "In these data union membership falls with years of schooling (coefficient about -0.127) and rises with experience (about 0.033); female and the region indicators are small relative to their standard errors. The log likelihood is the number the likelihood-ratio test in part e will use. Nothing here is a statement about a real labor market: the file is generated, and the interest lies in how the coefficients are read.",
      },
      {
        id: "b",
        title: "Odds ratios",
        prompt:
          "Show the odds ratios (logit with the or option, or logistic). Save the odds ratio for one more year of experience (or_exp), the odds ratio for one more year of schooling (or_educ) and the odds ratio for ten more years of experience (or_exp10).",
        checks: [
          {
            id: "exp",
            label: "or_exp is exp of the experience coefficient",
            kind: "value",
            expr: "or_exp",
            tol: 1e-4,
            message:
              "or_exp should be exp(_b[experience]), which is the odds ratio the or option prints for experience.",
          },
          {
            id: "educ",
            label: "or_educ is exp of the schooling coefficient",
            kind: "value",
            expr: "or_educ",
            tol: 1e-4,
            message:
              "or_educ should be exp of the education coefficient, a number below 1 because the coefficient is negative.",
          },
          {
            id: "ten",
            label: "or_exp10 compounds ten years",
            kind: "value",
            expr: "or_exp10",
            tol: 1e-4,
            message:
              "Ten years multiply the odds by exp(10 * b), not by 10 * exp(b). Use exp(10 * b_exp).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By what factor do the odds of membership change for ten more years of experience? Give two decimals.",
          expr: "or_exp10",
          decimals: 2,
          mistakes: [
            {
              expr: "10 * or_exp",
              message:
                "Odds ratios compound multiplicatively, so ten years is the one-year odds ratio raised to the tenth power, exp(10 * b), not ten times it.",
            },
            {
              expr: "or_exp",
              message:
                "That is the odds ratio for a single year. The question asks about ten years, so exponentiate ten times the coefficient.",
            },
          ],
          feedback:
            "Ten more years of experience multiply the odds by about 1.39, a 39 percent rise in the odds, which is not a 39 percent rise in the probability.",
        },
        hints: [
          "The or option, or the logistic command, reports exp(b). In a do-file, exp(_b[experience]) gives the same number.",
          "Effects on the log odds add, so ten years add ten times the coefficient to the log odds before you exponentiate.",
          "logit, or; scalar or_exp = exp(b_exp); scalar or_exp10 = exp(10 * b_exp)",
        ],
        solution: `logit, or
scalar or_exp = exp(b_exp)
scalar or_educ = exp(b_educ)
scalar or_exp10 = exp(10 * b_exp)`,
        explanation:
          "An odds ratio of 1.034 for experience means that one more year multiplies the odds of membership by 1.034, and 0.88 for schooling means each year of schooling multiplies the odds by 0.88. Both are constants of the model: they do not depend on who the worker is. That is the strength of the odds-ratio reading and also its trap. An odds ratio of 1.034 is not a 3.4 percent rise in the probability, and the same odds ratio implies a larger change in probability for a worker whose baseline probability is near one half than for one near zero or one.",
      },
      {
        id: "c",
        title: "Marginal effects on the probability",
        prompt:
          "Compute average marginal effects with margins, dydx(experience education) and save the effect of experience as ame_exp and the effect of schooling as ame_educ. Both are changes in the probability of membership per additional year.",
        checks: [
          {
            id: "exp",
            label: "ame_exp is experience's average marginal effect",
            kind: "value",
            expr: "ame_exp",
            tol: 1e-4,
            message:
              'ame_exp should be the dy/dx for experience from margins, dydx(experience education) after the full logit. Find its column by name with colnumb(r(table), "experience"); the columns follow the model\'s variable order, not the order you typed in dydx().',
          },
          {
            id: "educ",
            label: "ame_educ is schooling's average marginal effect",
            kind: "value",
            expr: "ame_educ",
            tol: 1e-4,
            message:
              'ame_educ should be the dy/dx for education. Find its column by name with colnumb(r(table), "education").',
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the average marginal effect of one more year of experience on the probability of membership? Give four decimals.",
          expr: "ame_exp",
          decimals: 4,
          mistakes: [
            {
              expr: "or_exp - 1",
              message:
                "That is the proportional change in the odds, 0.034, not the change in the probability. The average marginal effect is smaller because the probability is well below one half for most workers.",
            },
            {
              expr: "b_exp",
              message:
                "That is the change in the log odds. The marginal effect on the probability multiplies it by the density of the logistic curve at each worker's index, p(1 - p), and averages.",
            },
          ],
          feedback:
            "One more year of experience raises the probability of membership by about 0.007, that is 0.7 percentage points, on average over these workers.",
        },
        hints: [
          "margins, dydx(varlist) averages each variable's effect on Pr(union) over the sample. r(table) has one column per variable, in the order of the model rather than the order of your dydx() list.",
          'Row 1 of r(table) holds the estimates. colnumb(r(table), "experience") returns the column of a variable by its name.',
          'margins, dydx(experience education); scalar ame_exp = el(r(table), 1, colnumb(r(table), "experience")); and the same with "education"',
        ],
        solution: `margins, dydx(experience education)
scalar ame_exp = el(r(table), 1, colnumb(r(table), "experience"))
scalar ame_educ = el(r(table), 1, colnumb(r(table), "education"))`,
        explanation:
          "For a logit the effect of a continuous regressor on the probability is b * p(1 - p) for each worker, and margins averages that over the sample. With roughly a third of workers in unions, p(1 - p) averages about 0.22, which shrinks 0.033 to 0.007. The odds ratio and the marginal effect answer different questions: the odds ratio is constant across workers and is what you quote when comparing models or reading a coefficient; the marginal effect varies across workers and is what you quote when the audience asks how many more percentage points. Report the one the claim needs.",
      },
      {
        id: "d",
        title: "Predicted probabilities at chosen values",
        prompt:
          "Predict the probability of membership for a male worker (female = 0) with ten years of experience at 12 and at 16 years of schooling, with margins and at(). Region is left at its sample mix. Save the two probabilities as p_edu12 and p_edu16 and their difference, p_edu16 - p_edu12, as p_gap.",
        checks: [
          {
            id: "p12",
            label: "p_edu12 is the prediction at 12 years of schooling",
            kind: "value",
            expr: "p_edu12",
            tol: 1e-4,
            message:
              "p_edu12 should be the first margin from margins, at(education=(12 16) experience=10 female=0), read as el(r(table), 1, 1).",
          },
          {
            id: "p16",
            label: "p_edu16 is the prediction at 16 years of schooling",
            kind: "value",
            expr: "p_edu16",
            tol: 1e-4,
            message:
              "p_edu16 should be the second margin, el(r(table), 1, 2). Check that all of education, experience and female appear in at().",
          },
          {
            id: "gap",
            label: "p_gap is the difference",
            kind: "value",
            expr: "p_gap",
            tol: 1e-4,
            message: "p_gap should be p_edu16 - p_edu12.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By how much does the predicted probability change between 12 and 16 years of schooling for this worker? Give three decimals (a negative number is a fall).",
          expr: "p_gap",
          decimals: 3,
          mistakes: [
            {
              expr: "4 * ame_educ",
              message:
                "Four times the average marginal effect extrapolates a straight line. The effect of schooling depends on where the worker sits on the logistic curve, so the change at these particular values differs from four times the average effect.",
            },
          ],
          feedback:
            "At these values the probability falls from about 0.32 to 0.22, a drop of about 0.10. The nonlinear model makes the answer depend on the values chosen, which is why a prediction needs stated covariate values.",
        },
        hints: [
          "at(education=(12 16) experience=10 female=0) asks margins for one prediction at each listed value of education, with the other covariates fixed as stated and the rest averaged.",
          "r(table) has one column per at() value. Read the estimates from row 1.",
          "margins, at(education=(12 16) experience=10 female=0); scalar p_edu12 = el(r(table), 1, 1); scalar p_edu16 = el(r(table), 1, 2); scalar p_gap = p_edu16 - p_edu12",
        ],
        solution: `margins, at(education=(12 16) experience=10 female=0)
scalar p_edu12 = el(r(table), 1, 1)
scalar p_edu16 = el(r(table), 1, 2)
scalar p_gap = p_edu16 - p_edu12`,
        explanation:
          "A predicted probability needs a person to be predicted for. These two margins describe the same worker at two schooling levels, with region averaged over its sample shares. The change of about -0.10 for four years is a little smaller in size than four times the average marginal effect (about -0.11). The logistic curve is flatter at the probabilities this worker has (0.22 to 0.32) than at the sample's average of about 0.36, so the average effect overstates the change here. Predictions at chosen values are the honest way to show nonlinearity to a reader; the average marginal effect hides it.",
      },
      {
        id: "e",
        title: "A joint test: do the regions matter?",
        prompt:
          "Test whether the three region indicators (2.reg, 3.reg and 4.reg) are jointly zero in two ways. First, store the full model, run a Wald test with test, and save the chi-squared statistic as wald_chi2. Second, fit the model without i.reg, store it as small, and run lrtest full small. Save the likelihood-ratio statistic as lr_chi2 and its p-value as lr_p.",
        checks: [
          {
            id: "wald",
            label: "wald_chi2 is the Wald statistic for the region indicators",
            kind: "value",
            expr: "wald_chi2",
            tol: 1e-4,
            message:
              "wald_chi2 should be r(chi2) right after test 2.reg 3.reg 4.reg on the full logit. Run it before fitting the smaller model.",
          },
          {
            id: "lr",
            label: "lr_chi2 is the likelihood-ratio statistic",
            kind: "value",
            expr: "lr_chi2",
            tol: 1e-3,
            message:
              "lr_chi2 should be r(chi2) after lrtest full small, where full is the logit with i.reg stored by estimates store and small is the one without.",
          },
          {
            id: "p",
            label: "lr_p is the likelihood-ratio p-value",
            kind: "value",
            expr: "lr_p",
            tol: 1e-4,
            message:
              "lr_p should be r(p) from lrtest. Save it before running another command that sets r().",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the p-value of the likelihood-ratio test? Give three decimals.",
          expr: "lr_p",
          decimals: 3,
          mistakes: [
            {
              expr: "lr_chi2",
              message:
                "That is the test statistic, about 3.8. The p-value is the probability of a chi-squared draw with three degrees of freedom exceeding it.",
            },
          ],
          feedback:
            "The p-value is about 0.28, so these data do not reject the hypothesis that the three region indicators are jointly zero. The Wald test (0.278) says the same.",
        },
        hints: [
          "test accepts a list of coefficients and reports a joint Wald test. lrtest compares a stored model with a stored model nested within it.",
          "Store the full model before fitting the smaller one: estimates store full, then logit without i.reg, then estimates store small.",
          "estimates store full; test 2.reg 3.reg 4.reg; scalar wald_chi2 = r(chi2); logit union education experience female; estimates store small; lrtest full small",
        ],
        solution: `logit union education experience female i.reg
estimates store full
test 2.reg 3.reg 4.reg
scalar wald_chi2 = r(chi2)
logit union education experience female
estimates store small
lrtest full small
scalar lr_chi2 = r(chi2)
scalar lr_p = r(p)`,
        explanation:
          "The likelihood-ratio statistic is twice the difference in log likelihoods, 2 * (-375.68 - (-377.60)) = 3.84 on three degrees of freedom, and the Wald statistic of 3.86 tests the same restriction from the full model's coefficients and variance. They agree here, as they do whenever the sample is large and the restriction is mild. Neither rejects. Individually, none of the region coefficients is significant, so the joint test adds the point that no combination of them is either; the two tests answer a joint question that a list of single-coefficient z statistics cannot. Failing to reject is weak evidence of no regional difference with 600 workers; it is not proof of one.",
      },
    ],
    takeaway:
      "A logit coefficient is a log odds; exponentiate it for an odds ratio, and use margins for changes in probability, which depend on who is being predicted.",
  },
  {
    id: "count-clinic-visits",
    set: "binary-count",
    title: "Counting visits: Poisson, overdispersion and expected counts",
    level: "Advanced",
    minutes: 40,
    dataset: "health",
    skills: [
      "Poisson regression",
      "incidence-rate ratios",
      "overdispersion",
      "negative binomial",
      "margins for counts",
    ],
    brief: [
      "In the same fictional trial, each of the 360 patients has a count of clinic visits over the following year. The question is whether treatment changes how often patients return, after allowing for age and smoking. The data are synthetic; the counts are a statistical exercise and say nothing about any real clinic.",
      "A count outcome invites a Poisson model, whose strength is that its mean specification stays consistent even when its variance assumption fails. You will check that variance assumption, see what it does to standard errors, move to a negative binomial, and put the results on the scale of expected visits. Results are saved as scalars. Use factor-variable notation (i.treated, i.smoker).",
    ],
    starter: `* Counting clinic visits
sysuse health, clear

* Part a: is the variance of visits close to its mean?
summarize visits, ____
scalar v_mean = r(mean)
scalar v_var = r(____)
scalar disp_ratio = ____

* Part b: Poisson with robust standard errors and rate ratios
____ visits i.treated age i.smoker, vce(robust)
scalar irr_treat = exp(_b[____])
scalar irr_smoker = exp(_b[____])
scalar se_robust = _se[1.treated]

* Part c: overdispersion, conventional against robust, and negative binomial
poisson visits i.treated age i.smoker
scalar se_conv = ____
scalar se_ratio = se_robust / se_conv
____ visits i.treated age i.smoker
scalar alpha_nb = e(____)
scalar lr_alpha = e(chi2_c)

* Part d: expected visits by treatment
poisson visits i.treated age i.smoker, vce(robust)
margins ____.treated
scalar mu_untreated = el(r(table), 1, 1)
scalar mu_treated = el(r(table), 1, ____)
margins, dydx(treated)
scalar ame_visits = el(r(table), 1, colnumb(r(table), "____"))

* Part e: Poisson and negative binomial side by side
poisson visits i.treated age i.smoker
estat ic
scalar aic_pois = el(r(S), 1, ____)
nbreg visits i.treated age i.smoker
estat ic
scalar aic_nb = el(r(S), 1, 5)
scalar irr_nb = exp(_b[____])
`,
    parts: [
      {
        id: "a",
        title: "Mean and variance of the counts",
        prompt:
          "Summarize visits with the detail option, which also leaves the variance in r(Var). Save the mean as v_mean, the variance as v_var and the ratio of variance to mean as disp_ratio.",
        checks: [
          {
            id: "mean",
            label: "v_mean is the mean of visits",
            kind: "value",
            expr: "v_mean",
            tol: 1e-6,
            message:
              "v_mean should be r(mean) right after summarize visits. If another command ran in between, summarize again first.",
          },
          {
            id: "var",
            label: "v_var is the variance of visits",
            kind: "value",
            expr: "v_var",
            tol: 1e-6,
            message:
              "v_var should be r(Var), which summarize leaves only with the detail option, and is a variance rather than a standard deviation.",
          },
          {
            id: "ratio",
            label: "disp_ratio is variance over mean",
            kind: "value",
            expr: "disp_ratio",
            tol: 1e-6,
            message:
              "disp_ratio should be v_var / v_mean, the variance divided by the mean.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the ratio of the variance of visits to its mean? Give two decimals.",
          expr: "disp_ratio",
          decimals: 2,
          mistakes: [
            {
              expr: "v_var - v_mean",
              message:
                "That is the difference between variance and mean. A Poisson variable has a ratio of one, so divide the variance by the mean.",
            },
          ],
          feedback:
            "The variance is about 1.7 times the mean. A Poisson variable has variance equal to its mean, so this is a first sign of more spread than Poisson allows, although the regressors explain part of the spread.",
        },
        hints: [
          "summarize varname, detail stores the variance in r(Var) as well as the mean in r(mean).",
          "Read the numbers off r() immediately, because the next command that sets r() replaces them.",
          "summarize visits, detail; scalar v_mean = r(mean); scalar v_var = r(Var); scalar disp_ratio = v_var / v_mean",
        ],
        solution: `sysuse health, clear
summarize visits, detail
scalar v_mean = r(mean)
scalar v_var = r(Var)
scalar disp_ratio = v_var / v_mean`,
        explanation:
          "For a Poisson variable the mean and variance are equal, so the ratio of variance to mean is a crude check on the assumption. A ratio near 1.7 is informative but not decisive. The marginal distribution of visits mixes patients with different expected counts, and that heterogeneity inflates the variance even when each patient's own count is Poisson. The comparison that matters is the one conditional on the regressors, which parts c and e take up.",
      },
      {
        id: "b",
        title: "Poisson with robust standard errors and rate ratios",
        prompt:
          "Regress visits on i.treated, age and i.smoker with poisson and robust standard errors, showing incidence-rate ratios with the irr option. Save the rate ratio for 1.treated as irr_treat, the rate ratio for 1.smoker as irr_smoker, both computed as exp of the coefficient, and the robust standard error of the 1.treated coefficient as se_robust.",
        checks: [
          {
            id: "treat",
            label: "irr_treat is the treatment rate ratio",
            kind: "value",
            expr: "irr_treat",
            tol: 1e-4,
            message:
              "irr_treat should be exp(_b[1.treated]) from the Poisson model. Use poisson visits i.treated age i.smoker, vce(robust).",
          },
          {
            id: "smoker",
            label: "irr_smoker is the smoker rate ratio",
            kind: "value",
            expr: "irr_smoker",
            tol: 1e-4,
            message: "irr_smoker should be exp(_b[1.smoker]).",
          },
          {
            id: "se",
            label: "se_robust is the robust standard error of 1.treated",
            kind: "value",
            expr: "se_robust",
            tol: 1e-4,
            message:
              "se_robust should be _se[1.treated] from the model fitted with vce(robust). The conventional Poisson standard error is smaller.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By what percent do expected visits change for treated patients, other things equal? Give one decimal; a fall is a negative number.",
          expr: "100 * (irr_treat - 1)",
          decimals: 1,
          mistakes: [
            {
              expr: "irr_treat",
              message:
                "That is the rate ratio. The percentage change is 100 * (ratio - 1), which is negative when the ratio is below one.",
            },
            {
              expr: "100 * irr_treat",
              message:
                "That is the treated rate as a percentage of the untreated rate. The change subtracts 100: 100 * (ratio - 1).",
            },
          ],
          feedback:
            "Expected visits are about 28 percent lower for treated patients, holding age and smoking fixed. Smokers' expected visits are about 50 percent higher.",
        },
        hints: [
          "A Poisson coefficient is a change in the log expected count. Its exponential is the factor by which the expected count is multiplied.",
          "A factor of 0.72 is a 28 percent fall: percent change = 100 * (factor - 1).",
          "poisson visits i.treated age i.smoker, vce(robust) irr; then scalar irr_treat = exp(_b[1.treated]) and the same for 1.smoker",
        ],
        solution: `poisson visits i.treated age i.smoker, vce(robust) irr
scalar irr_treat = exp(_b[1.treated])
scalar irr_smoker = exp(_b[1.smoker])
scalar se_robust = _se[1.treated]`,
        explanation:
          "The rate ratio of about 0.72 says that treated patients have 72 percent of the expected visits of otherwise similar untreated patients, a fall of about 28 percent. It is a statement about expected counts, and it is the same proportional change for every patient, whatever their baseline. The robust option does not change the point estimate or the rate ratio, only the standard error, and with it the inference. A Poisson regression with robust standard errors is consistent for the conditional mean if that mean is correctly specified, whatever the true distribution of the counts, which is why it is the default choice for counts.",
      },
      {
        id: "c",
        title: "Overdispersion: standard errors and the negative binomial",
        prompt:
          "Refit the Poisson with conventional standard errors and save the 1.treated standard error as se_conv, and the ratio of the robust to the conventional standard error as se_ratio. Then fit a negative binomial with nbreg and save its dispersion parameter as alpha_nb and the likelihood-ratio statistic for alpha = 0 as lr_alpha (stored in e(chi2_c)).",
        checks: [
          {
            id: "conv",
            label: "se_conv is the conventional standard error",
            kind: "value",
            expr: "se_conv",
            tol: 1e-4,
            message:
              "se_conv should be _se[1.treated] from poisson visits i.treated age i.smoker with no vce() option.",
          },
          {
            id: "ratio",
            label: "se_ratio compares robust with conventional",
            kind: "value",
            expr: "se_ratio",
            tol: 1e-4,
            message:
              "se_ratio should be se_robust / se_conv, using the robust standard error saved in part b.",
          },
          {
            id: "alpha",
            label: "alpha_nb is the negative binomial dispersion",
            kind: "value",
            expr: "alpha_nb",
            tol: 1e-4,
            message:
              "alpha_nb should be e(alpha) right after nbreg visits i.treated age i.smoker.",
          },
          {
            id: "lr",
            label: "lr_alpha is the test of alpha = 0",
            kind: "value",
            expr: "lr_alpha",
            tol: 1e-3,
            message:
              "lr_alpha should be e(chi2_c), the likelihood-ratio statistic nbreg reports under the table for the test of alpha = 0.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "A negative binomial (NB2) model has variance mu + alpha * mu^2. Using the fitted alpha, what is the variance of the count for a patient whose expected number of visits is 2? Give two decimals.",
          expr: "2 + alpha_nb * 2^2",
          decimals: 2,
          mistakes: [
            {
              expr: "2 + alpha_nb * 2",
              message:
                "In this model the dispersion term multiplies the square of the mean, mu^2, not the mean itself. For a mean of 2 that term is alpha times 4.",
            },
          ],
          feedback:
            "The variance is about 3.05 for a mean of 2: 52 percent above the Poisson value. The excess grows with the square of the mean, so patients with high expected counts are the ones for whom the Poisson variance is most wrong.",
        },
        hints: [
          "After nbreg, e(alpha) holds the dispersion parameter and e(chi2_c) the likelihood-ratio statistic for alpha = 0.",
          "The robust standard error is larger than the conventional one when the Poisson variance assumption understates the spread.",
          "poisson visits i.treated age i.smoker; scalar se_conv = _se[1.treated]; nbreg visits i.treated age i.smoker; scalar alpha_nb = e(alpha)",
        ],
        solution: `poisson visits i.treated age i.smoker
scalar se_conv = _se[1.treated]
scalar se_ratio = se_robust / se_conv
nbreg visits i.treated age i.smoker
scalar alpha_nb = e(alpha)
scalar lr_alpha = e(chi2_c)`,
        explanation:
          "Three pieces of evidence point the same way. The robust standard error for treatment is about 22 percent larger than the conventional one, so inference that trusts the Poisson variance is too optimistic. The negative binomial estimates alpha at about 0.26, and the likelihood-ratio test of alpha = 0 (a statistic near 39) rejects the Poisson restriction decisively. The test's null sits on the boundary of the parameter space, which is why Stata reports a chibar2 statistic with a halved p-value. The Pearson goodness-of-fit statistic after poisson (estat gof) says the same. Overdispersion does not make the Poisson coefficients inconsistent; it makes its standard errors wrong.",
      },
      {
        id: "d",
        title: "Expected visits by treatment",
        prompt:
          "Refit the Poisson with robust standard errors. Use margins i.treated to get the average expected number of visits if every patient were untreated (mu_untreated) and if every patient were treated (mu_treated). Then use margins, dydx(treated) to get the average change in expected visits and save it as ame_visits.",
        checks: [
          {
            id: "untreated",
            label: "mu_untreated is the average prediction at treated = 0",
            kind: "value",
            expr: "mu_untreated",
            tol: 1e-4,
            message:
              "mu_untreated should be the first margin from margins i.treated after the Poisson model, el(r(table), 1, 1).",
          },
          {
            id: "treated",
            label: "mu_treated is the average prediction at treated = 1",
            kind: "value",
            expr: "mu_treated",
            tol: 1e-4,
            message:
              "mu_treated should be the second margin, el(r(table), 1, 2). Refit the Poisson first, since margins uses the last model.",
          },
          {
            id: "ame",
            label: "ame_visits is the average change in expected visits",
            kind: "value",
            expr: "ame_visits",
            tol: 1e-4,
            message:
              "ame_visits should be the 1.treated effect from margins, dydx(treated), read by column name as in the earlier problem.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "On average, how many fewer visits a year does treatment produce, per patient? Give two decimals (a fall is negative).",
          expr: "ame_visits",
          decimals: 2,
          mistakes: [
            {
              expr: "irr_treat - 1",
              message:
                "That is the proportional change, about -0.28, which is a share of the baseline count. The effect in visits multiplies it by the average baseline count.",
            },
          ],
          feedback:
            "Treatment lowers the expected count by about 0.68 visits a year per patient, from about 2.42 if untreated to 1.74 if treated.",
        },
        hints: [
          "margins i.treated predicts the expected count with every patient set to each level of treated in turn and averages over the sample. Its r(table) has one column per level.",
          'For dydx(treated), read the 1.treated column by name with colnumb(r(table), "1.treated").',
          "poisson visits i.treated age i.smoker, vce(robust); margins i.treated; scalar mu_untreated = el(r(table), 1, 1); scalar mu_treated = el(r(table), 1, 2)",
        ],
        solution: `poisson visits i.treated age i.smoker, vce(robust)
margins i.treated
scalar mu_untreated = el(r(table), 1, 1)
scalar mu_treated = el(r(table), 1, 2)
margins, dydx(treated)
scalar ame_visits = el(r(table), 1, colnumb(r(table), "1.treated"))`,
        explanation:
          "The rate ratio is a proportional effect; the margins put it in visits. With a ratio of 0.72 and an average untreated count of 2.42, the average effect is 2.42 * (0.72 - 1), about -0.68 visits, and in a Poisson model this holds exactly because the treatment shifts every patient's expected count by the same factor. The proportional effect is the same for every patient, but the absolute effect is larger for patients who would otherwise visit often, a reason to report both. These expected counts are averages over the whole sample's covariates, a counterfactual world in which everyone is treated against one in which no one is.",
      },
      {
        id: "e",
        title: "Which model, and does it change the answer?",
        prompt:
          "Compare the two count models on fit and on the treatment effect. Fit the conventional Poisson and the negative binomial and, after each, run estat ic and save the AIC (the fifth entry of r(S)) as aic_pois and aic_nb. Save the negative binomial's rate ratio for 1.treated as irr_nb.",
        checks: [
          {
            id: "pois",
            label: "aic_pois is the Poisson AIC",
            kind: "value",
            expr: "aic_pois",
            tol: 1e-3,
            message:
              "aic_pois should be el(r(S), 1, 5) right after estat ic following the conventional Poisson model.",
          },
          {
            id: "nb",
            label: "aic_nb is the negative binomial AIC",
            kind: "value",
            expr: "aic_nb",
            tol: 1e-3,
            message:
              "aic_nb should be el(r(S), 1, 5) right after estat ic following nbreg. Run estat ic after each fit, before the next model replaces it.",
          },
          {
            id: "irr",
            label: "irr_nb is the negative binomial rate ratio",
            kind: "value",
            expr: "irr_nb",
            tol: 1e-4,
            message:
              "irr_nb should be exp(_b[1.treated]) after nbreg, with the model fitted last.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The negative binomial's AIC is about 37 lower than the Poisson's, and its treatment rate ratio is 0.71 against the Poisson's 0.72. What do you conclude?",
          answers: [
            "The negative binomial fits the distribution of counts much better, yet the treatment effect on expected visits is nearly unchanged",
            "The Poisson rate ratio is biased and should be replaced by the negative binomial's",
            "Treatment is more effective than the Poisson model says",
            "Because the AIC differs so much, the two rate ratios cannot be compared",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The Poisson mean specification is consistent when its conditional mean is right, even with overdispersion. The two rate ratios differ by 0.01, which is nothing next to a standard error of about 0.07.",
            "A change from 0.72 to 0.71 sits well inside sampling error. The estimates do not support a stronger effect.",
            "Both models parameterize the same conditional mean, exp(xb), so their rate ratios are comparable. The AIC compares fit of the full distribution, not the meaning of the coefficients.",
          ],
          feedback:
            "The two models agree on the mean and disagree on the distribution. Choose by what the analysis needs: Poisson with robust standard errors for an effect on the expected count, and a negative binomial when the probabilities of particular counts or prediction intervals matter.",
        },
        hints: [
          "estat ic leaves a matrix r(S) with columns N, ll0, ll, df, AIC, BIC. The AIC is column 5. Lower is better.",
          "Run estat ic straight after each model and save the AIC before fitting the next.",
          "poisson visits i.treated age i.smoker; estat ic; scalar aic_pois = el(r(S), 1, 5); nbreg visits i.treated age i.smoker; estat ic; scalar aic_nb = el(r(S), 1, 5); scalar irr_nb = exp(_b[1.treated])",
        ],
        solution: `poisson visits i.treated age i.smoker
estat ic
scalar aic_pois = el(r(S), 1, 5)
nbreg visits i.treated age i.smoker
estat ic
scalar aic_nb = el(r(S), 1, 5)
scalar irr_nb = exp(_b[1.treated])`,
        explanation:
          "The AIC difference of about 37 is large evidence that the negative binomial describes the spread of counts better, consistent with the likelihood-ratio test of alpha = 0 in part c. The treatment rate ratios are 0.72 and 0.71. This is the usual pattern: when the mean is well specified, the correction for overdispersion moves standard errors and the distribution, not the coefficients. The robust Poisson standard error (0.065 on the rate ratio scale) and the negative binomial's (0.066) are also close. Neither model addresses whether the visits depend on unobserved clinic differences; this problem ignores the six clinics, and a clustered standard error by clinic would be the next step, with the caution that six clusters are few.",
      },
    ],
    takeaway:
      "A Poisson model with robust standard errors gives a consistent effect on the expected count even when the counts are overdispersed; the negative binomial improves the fit of the distribution without much changing that effect.",
  },
  {
    id: "count-gravity-trade",
    set: "binary-count",
    title: "A gravity model of trade: logs against Poisson",
    level: "Advanced",
    minutes: 45,
    dataset: "trade",
    skills: [
      "log-linear OLS",
      "zeros and sample selection",
      "Poisson pseudo-maximum likelihood",
      "percentage effects",
      "clustered standard errors",
    ],
    brief: [
      "A fictional dataset has bilateral exports for 240 ordered pairs among 16 invented countries, with each country's GDP, the distance between them, indicators for a shared border and a shared language, and an indicator for a trade agreement. The task is the one trade economists face: estimate how distance and a trade agreement shape trade. The data are synthetic. The dataset's notes say it was built with a distance elasticity of minus one and an agreement effect of about 49 percent; use that only to check your reading, never as a finding about real trade.",
      "Gravity models are usually estimated in logs by OLS, which discards every pair that trades nothing and which can be biased when the error variance depends on the regressors. Poisson pseudo-maximum likelihood estimates the same multiplicative model in levels and keeps the zeros. You will fit both and compare what each says about distance and the trade agreement. Results are saved as scalars.",
    ],
    starter: `* A gravity model of trade
sysuse trade, clear

* Part a: zeros and logs
count if ____
scalar n_zero = r(N)
generate ln_trade = ____(trade)
generate ln_gdp_o = ln(gdp_o)
generate ln_gdp_d = ln(gdp_d)
generate ln_dist = ln(distance)

* Part b: log-linear OLS
____ ln_trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta, vce(robust)
scalar n_ols = e(N)
scalar n_dropped = _N - n_ols
scalar el_ols = _b[____]
scalar b_fta_ols = _b[fta]

* Part c: Poisson pseudo-maximum likelihood in levels
____ trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta, vce(robust)
scalar n_ppml = e(N)
scalar el_ppml = _b[ln_dist]
scalar b_fta_ppml = _b[fta]
scalar se_fta_ppml = _se[fta]
poisson trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta ____, vce(robust)
scalar el_ppml_pos = _b[ln_dist]

* Part d: the agreement effect as a percentage change
scalar pct_ols = exp(____) - 1
scalar pct_ppml = exp(____) - 1
display "log-linear: " 100 * pct_ols
display "Poisson:    " 100 * pct_ppml

* Part e: standard errors clustered by exporter
encode exporter, generate(exp_id)
poisson trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta, vce(____ exp_id)
scalar se_fta_cluster = _se[fta]
`,
    parts: [
      {
        id: "a",
        title: "Zeros and the log of trade",
        prompt:
          "Count the pairs that trade nothing (trade equal to 0) and save the count as n_zero. Then generate ln_trade as the natural log of trade, and ln_gdp_o, ln_gdp_d and ln_dist as the logs of gdp_o, gdp_d and distance. Do not add a constant to trade before taking the log.",
        checks: [
          {
            id: "zero",
            label: "n_zero counts the zero flows",
            kind: "value",
            expr: "n_zero",
            message: "n_zero should be r(N) right after count if trade == 0.",
          },
          {
            id: "lntrade",
            label: "ln_trade is missing exactly where trade is zero",
            kind: "count",
            if: "missing(ln_trade)",
            message:
              "ln_trade = ln(trade) is missing where trade is 0, because the log of zero is undefined. Do not use ln(trade + 1), which changes the model.",
          },
          {
            id: "lngdp",
            label: "The logged regressors exist",
            kind: "variable",
            name: "ln_gdp_d",
            message:
              "Create ln_gdp_o, ln_gdp_d and ln_dist with generate and ln().",
          },
          {
            id: "lndist",
            label: "ln_dist exists",
            kind: "variable",
            name: "ln_dist",
            message: "Create ln_dist as ln(distance).",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many of the 240 pairs have zero exports?",
          expr: "n_zero",
          decimals: 0,
          mistakes: [
            {
              value: 227,
              message:
                "227 is the number of pairs with positive exports, the ones that keep a log. The question asks about the zeros, 240 minus that.",
            },
          ],
          feedback:
            "13 pairs trade nothing, 5.4 percent of the sample. Each will have a missing ln_trade, and a regression on ln_trade will not see it.",
        },
        hints: [
          "count if trade == 0 leaves the number of matching rows in r(N).",
          "ln() of zero is missing in Stata, not an error, so generate runs without complaint and the zero rows silently drop out of later regressions.",
          "count if trade == 0; scalar n_zero = r(N); generate ln_trade = ln(trade); and the same pattern for the other three logs",
        ],
        solution: `sysuse trade, clear
count if trade == 0
scalar n_zero = r(N)
generate ln_trade = ln(trade)
generate ln_gdp_o = ln(gdp_o)
generate ln_gdp_d = ln(gdp_d)
generate ln_dist = ln(distance)`,
        explanation:
          "Stata makes the log of zero missing, so generate raises no warning, and every command that follows quietly drops those 13 rows. That silence is the hazard: a researcher who never counts the zeros never learns that the log-linear model describes only the pairs that trade. In real trade data zeros are common, and they are rarely random: small, distant, poor pairs are the ones that do not trade. Adding a constant before taking the log (ln(trade + 1)) keeps the rows but changes the model and its elasticities, in a way that depends on the units of trade.",
      },
      {
        id: "b",
        title: "Log-linear OLS and the pairs it drops",
        prompt:
          "Regress ln_trade on ln_gdp_o, ln_gdp_d, ln_dist, contig, comlang and fta with robust standard errors. Save the number of observations as n_ols, the number of pairs dropped as n_dropped (rows in memory minus n_ols), the distance elasticity as el_ols and the coefficient on fta as b_fta_ols.",
        checks: [
          {
            id: "n",
            label: "n_ols and n_dropped match the log-linear sample",
            kind: "value",
            expr: "n_ols",
            message:
              "n_ols should be e(N) after regress ln_trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta. If it is 240, the zero flows were kept by mistake.",
          },
          {
            id: "dropped",
            label: "n_dropped is the number of lost pairs",
            kind: "value",
            expr: "n_dropped",
            message: "n_dropped should be _N - n_ols.",
          },
          {
            id: "el",
            label: "el_ols is the distance elasticity",
            kind: "value",
            expr: "el_ols",
            tol: 1e-4,
            message:
              "el_ols should be _b[ln_dist] from the log-linear regression. Both sides in logs make it an elasticity.",
          },
          {
            id: "fta",
            label: "b_fta_ols is the agreement coefficient",
            kind: "value",
            expr: "b_fta_ols",
            tol: 1e-4,
            message: "b_fta_ols should be _b[fta] from the same regression.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The log-linear model uses 227 of the 240 pairs. Which pairs are lost, and why does it matter?",
          answers: [
            "The 13 pairs with zero exports. Dropping them conditions on the outcome, so the estimates describe pairs that trade",
            "13 pairs with missing GDP. Dropping them has no consequence for the estimates",
            "The 13 closest pairs, which fall below a distance cutoff. Dropping them changes the distance range",
            "13 pairs chosen at random by regress to keep the model identified",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "No variable except ln_trade has missing values; GDP and distance are complete for every pair. The loss comes entirely from taking the log of zero.",
            "Distance has no cutoff in the model. Pairs are dropped only because ln_trade is missing, and that happens where trade is zero.",
            "regress never drops rows at random. It drops rows with a missing value in a variable of the model, and only ln_trade has any.",
          ],
          feedback:
            "The zero-trade pairs are gone, and with them any information on what keeps pairs from trading at all. Whether that biases the estimates depends on how the zeros arise; part c shows how much it changes anything here.",
        },
        hints: [
          "regress drops any row with a missing value in the outcome or any regressor. Here only ln_trade has missing values.",
          "_N is the number of rows in memory; e(N) is the number the model used.",
          "regress ln_trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta, vce(robust); scalar n_ols = e(N); scalar n_dropped = _N - n_ols; scalar el_ols = _b[ln_dist]; scalar b_fta_ols = _b[fta]",
        ],
        solution: `regress ln_trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta, vce(robust)
scalar n_ols = e(N)
scalar n_dropped = _N - n_ols
scalar el_ols = _b[ln_dist]
scalar b_fta_ols = _b[fta]`,
        explanation:
          "The log-linear gravity regression uses 227 pairs, drops 13, and puts the distance elasticity at about -1.00 (robust standard error 0.09). With both sides in logs, a coefficient is an elasticity: a one percent rise in distance goes with a one percent fall in expected trade. The estimate of the agreement coefficient is 0.65. The dataset's notes put the design elasticity at minus one, and this estimate lands on it. One draw from one simulated dataset proves nothing about an estimator, though; the next parts show what a different estimator does to the same data.",
      },
      {
        id: "c",
        title: "Poisson pseudo-maximum likelihood",
        prompt:
          "Estimate the same specification with poisson on the level of trade, with robust standard errors and the log regressors ln_gdp_o, ln_gdp_d and ln_dist, so that the model is exp(xb) and the coefficients are still elasticities. Save n_ppml (the observations used), el_ppml (the distance elasticity), b_fta_ppml and se_fta_ppml (the agreement coefficient and its standard error). Then repeat the model on pairs with positive trade only (if trade > 0) and save the distance elasticity as el_ppml_pos.",
        checks: [
          {
            id: "n",
            label: "The Poisson model keeps all 240 pairs",
            kind: "value",
            expr: "n_ppml",
            equals: 240,
            message:
              "n_ppml should be 240: poisson accepts a zero outcome. If it is smaller, an if condition or a logged outcome removed rows.",
          },
          {
            id: "el",
            label: "el_ppml is the Poisson distance elasticity",
            kind: "value",
            expr: "el_ppml",
            tol: 1e-4,
            message:
              "el_ppml should be _b[ln_dist] from poisson trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta, vce(robust). The outcome is trade, not ln_trade.",
          },
          {
            id: "fta",
            label: "The agreement coefficient and its standard error",
            kind: "value",
            expr: "b_fta_ppml + se_fta_ppml",
            tol: 1e-4,
            message:
              "b_fta_ppml should be _b[fta] and se_fta_ppml should be _se[fta] from the robust Poisson model, saved before fitting the positives-only model.",
          },
          {
            id: "pos",
            label: "el_ppml_pos is the elasticity on positive pairs only",
            kind: "value",
            expr: "el_ppml_pos",
            tol: 1e-4,
            message:
              "el_ppml_pos should be _b[ln_dist] from the same Poisson model run with the condition if trade > 0.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What distance elasticity does Poisson pseudo-maximum likelihood give? Give three decimals.",
          expr: "el_ppml",
          decimals: 3,
          mistakes: [
            {
              expr: "el_ols",
              message:
                "That is the log-linear OLS elasticity from part b. The question asks for the Poisson estimate, from the model with trade, not ln_trade, as the outcome.",
            },
          ],
          feedback:
            "The Poisson elasticity is -1.277, against -1.001 from log-linear OLS and -1.231 from Poisson on positive pairs only.",
        },
        hints: [
          "poisson accepts any non-negative outcome, including zeros. It does not need integers for the pseudo-maximum likelihood argument, although these values are whole numbers.",
          "The regressors stay in logs, so the model is E[trade] = exp(b0 + b1 ln_gdp_o + ... ) and each coefficient on a logged variable is an elasticity.",
          "poisson trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta, vce(robust); then the same command with if trade > 0",
        ],
        solution: `poisson trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta, vce(robust)
scalar n_ppml = e(N)
scalar el_ppml = _b[ln_dist]
scalar b_fta_ppml = _b[fta]
scalar se_fta_ppml = _se[fta]
poisson trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta if trade > 0, vce(robust)
scalar el_ppml_pos = _b[ln_dist]`,
        explanation:
          "The Poisson estimator is consistent for the parameters of a multiplicative conditional mean whatever the distribution of the outcome, and it does not take logs of the outcome, so it uses all 240 pairs. Its distance elasticity, -1.28, is larger in magnitude than the log-linear -1.00, with a robust standard error near 0.20 against 0.09. The positives-only run gives -1.23, so most of the gap does not come from the 13 zeros. In this file the zeros come from a coin flip unrelated to the regressors, so dropping them costs precision rather than creating bias; the difference lies mainly in how the two estimators weight pairs. The log-linear regression weights every pair equally in logs; Poisson weights in levels, which gives the large flows more influence. Poisson is the safer default when the variance of the error depends on the regressors, a point made by Santos Silva and Tenreyro (2006), and noisier when that is not the case. Nothing in one dataset decides between the estimators, and both distance elasticities are within sampling error of the design value of minus one.",
      },
      {
        id: "d",
        title: "The agreement effect as a percentage change",
        prompt:
          "Convert each agreement coefficient to a percentage change in expected trade, which for a binary regressor is exp(b) - 1. Save the log-linear version as pct_ols and the Poisson version as pct_ppml (both as proportions, not multiplied by 100), and display each as a percent.",
        checks: [
          {
            id: "ols",
            label: "pct_ols is exp(b) - 1 for the log-linear model",
            kind: "value",
            expr: "pct_ols",
            tol: 1e-4,
            message:
              "pct_ols should be exp(b_fta_ols) - 1. The coefficient is a change in logs, so exponentiate it before subtracting 1.",
          },
          {
            id: "ppml",
            label: "pct_ppml is exp(b) - 1 for the Poisson model",
            kind: "value",
            expr: "pct_ppml",
            tol: 1e-4,
            message:
              "pct_ppml should be exp(b_fta_ppml) - 1, using the agreement coefficient from the Poisson model of part c.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By what percent does the Poisson model say a trade agreement raises expected trade? Give a whole number.",
          expr: "100 * pct_ppml",
          decimals: 0,
          mistakes: [
            {
              expr: "100 * b_fta_ppml",
              message:
                "Multiplying the coefficient by 100 approximates the percent change only when it is small. At a coefficient near 1.1 the approximation is far off, so use 100 * (exp(b) - 1).",
            },
            {
              expr: "100 * pct_ols",
              message:
                "That is the percent change from the log-linear model. The question asks for the Poisson model's, using its own agreement coefficient.",
            },
          ],
          feedback:
            "The Poisson model implies an agreement raises expected trade by about 197 percent, and the log-linear model about 92 percent.",
        },
        hints: [
          "In a model where the outcome enters as exp(xb), switching a binary regressor from 0 to 1 multiplies the expected outcome by exp(b).",
          "A multiplier of 1.92 is a 92 percent rise: percent change = 100 * (exp(b) - 1). The shortcut 100 * b works only for small b.",
          "scalar pct_ols = exp(b_fta_ols) - 1; scalar pct_ppml = exp(b_fta_ppml) - 1; display 100 * pct_ppml",
        ],
        solution: `scalar pct_ols = exp(b_fta_ols) - 1
scalar pct_ppml = exp(b_fta_ppml) - 1
display "log-linear: " 100 * pct_ols
display "Poisson:    " 100 * pct_ppml`,
        explanation:
          "The two estimators give agreement effects of 92 percent (log-linear) and 197 percent (Poisson). The exponential matters: with coefficients of 0.65 and 1.09, 100 * b would report 65 and 109 percent. The dataset's notes say the design effect is about 49 percent, and both estimates exceed it. The Poisson interval, which runs from about 100 percent to 340 percent, does not contain 49. The gap is a useful warning rather than a verdict: the 240 rows are pairs among 16 countries, each country appears in 30 of them, and the agreement indicator is determined by country-level group membership, so the rows carry much less independent information than 240 observations would. Part e allows for that in the standard error. The log-linear exp(b) - 1 is a change in the geometric mean of trade; it equals the change in expected trade only when the error's variance does not depend on the regressors.",
      },
      {
        id: "e",
        title: "Standard errors clustered by exporter",
        prompt:
          "Pairs that share an exporter are not independent draws. Encode exporter as a numeric variable exp_id, refit the Poisson model with standard errors clustered on exp_id, and save the standard error of fta as se_fta_cluster. Check how many clusters there are.",
        checks: [
          {
            id: "id",
            label: "exp_id identifies the exporters",
            kind: "variable",
            name: "exp_id",
            message:
              "Create exp_id with encode exporter, generate(exp_id). vce(cluster) needs a variable, and a string will not work as a cluster identifier here.",
          },
          {
            id: "clusters",
            label: "The last model has 16 clusters",
            kind: "value",
            expr: "e(N_clust)",
            equals: 16,
            message:
              "e(N_clust) should be 16, one cluster per exporting country. Use vce(cluster exp_id) in the Poisson model, and leave it as the last model fitted.",
          },
          {
            id: "se",
            label: "se_fta_cluster is the clustered standard error",
            kind: "value",
            expr: "se_fta_cluster",
            tol: 1e-4,
            message:
              "se_fta_cluster should be _se[fta] from poisson trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta, vce(cluster exp_id).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the clustered standard error of the agreement coefficient in the Poisson model? Give three decimals.",
          expr: "se_fta_cluster",
          decimals: 3,
          mistakes: [
            {
              expr: "se_fta_ppml",
              message:
                "That is the heteroskedasticity-robust standard error from part c, which treats the 240 pairs as independent. The clustered one allows correlation within an exporter.",
            },
          ],
          feedback:
            "The clustered standard error is about 0.220, against 0.201 robust. Allowing for exporter-level correlation widens the interval modestly.",
        },
        hints: [
          "encode turns the text variable into a numeric one with value labels: encode exporter, generate(exp_id).",
          "vce(cluster exp_id) replaces vce(robust); the table's header reports how many clusters were used.",
          "encode exporter, generate(exp_id); poisson trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta, vce(cluster exp_id); scalar se_fta_cluster = _se[fta]",
        ],
        solution: `encode exporter, generate(exp_id)
poisson trade ln_gdp_o ln_gdp_d ln_dist contig comlang fta, vce(cluster exp_id)
scalar se_fta_cluster = _se[fta]`,
        explanation:
          "Clustering on exporter raises the standard error of the agreement coefficient from 0.201 to 0.220, a change of about 10 percent, and the coefficient itself is unchanged. With 16 clusters the cluster-robust estimator is itself approximate and tends to be too small, so even this standard error is probably optimistic. Dyadic data also have dependence through the importer, which clustering on one country does not capture; two-way and dyadic-robust corrections exist but this problem does not use them. Report the clustered estimate, say how many clusters stand behind it, and treat the 240 pairs as far fewer effective observations.",
      },
    ],
    takeaway:
      "In a gravity model the log-linear regression silently drops the zero flows and can mislead when errors are heteroskedastic; Poisson pseudo-maximum likelihood keeps every pair, and coefficients on binary regressors become percentage effects only through exp(b) - 1.",
  },
];
