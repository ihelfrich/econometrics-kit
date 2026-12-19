// Console problems: reading what a model says (stage 3 of the Path, see
// docs/curriculum-path.md). Each problem fits ordinary models on a Console
// dataset and spends its effort on the units and the comparison behind each
// number: percent against percentage points, the base of a set of dummies,
// logs on either side, slopes and gaps in an interaction, and the scales of
// a logit. Every problem asks for at least one prediction before a run.
export const INTERPRETATION_PROBLEMS = [
  {
    id: "interp-percent-points",
    set: "interpretation",
    title: "Percent or percentage points?",
    level: "Introductory",
    minutes: 30,
    dataset: "labor",
    skills: [
      "linear probability model",
      "percentage points",
      "percent change",
      "margins, at()",
      "rescaling an outcome",
    ],
    brief: [
      "Both outcomes in this problem are shares, and a change in a share can be written in two units that readers confuse. Union membership is coded 0 or 1, so its mean is the share of workers in a union, and a regression coefficient on it is a change in that share. Attendance in the schools file is recorded as the percent of classes a pupil attended. A change in a share can be reported two ways: as the difference between two shares, in percentage points, or as that difference divided by a starting share, in percent. The two numbers usually differ by a factor of two or more, and a reader cannot tell which one you meant unless you write the unit.",
      "You will fit a linear probability model of union membership in the fictional labor survey and state its schooling gradient in both units, then do the same for attendance in the fictional schools file, where the outcome is a percent from the start. Both files are synthetic. Each part saves its numbers as scalars, so a part still checks after a later part has loaded other data or fitted another model.",
    ],
    starter: `* Percent or percentage points?
sysuse labor, clear

* Part a: a linear probability model of union membership
regress ____ education experience female, vce(robust)
scalar b_educ = _b[____]

* Part b: predicted membership at 12 and 16 years of schooling
margins, at(education=(____))
scalar p12 = el(r(table), 1, 1)
scalar p16 = el(r(table), 1, 2)
scalar change_pp = ____

* Part c: the same change relative to the rate at 12 years
scalar change_pct = ____

* Part d: attendance, recorded in percent, in the schools file
sysuse schools, clear
regress ____ ses pretest i.treated, vce(robust)
scalar b_ses = _b[ses]
summarize attend
scalar attend_mean = ____

* Part e: the same model with attendance as a fraction
gen attend_sh = ____
regress attend_sh ses pretest i.treated, vce(robust)
scalar b_ses_sh = _b[ses]
scalar t_ses_sh = ____
`,
    parts: [
      {
        id: "a",
        title: "A linear probability model",
        prompt:
          "Regress union on education, experience and female with robust standard errors, and save the education coefficient as b_educ. Union is 0 or 1, so this is a linear probability model: its fitted values are predicted probabilities of membership.",
        checks: [
          {
            id: "b_educ",
            label: "b_educ is the schooling coefficient on union membership",
            kind: "value",
            expr: "b_educ",
            message:
              "b_educ should be _b[education] from regress union education experience female, vce(robust). Check that union is the outcome, listed first.",
          },
          {
            id: "n",
            label: "The model uses all 600 workers",
            kind: "value",
            expr: "e(N)",
            message:
              "Union membership is recorded for every worker, so the model should use 600 observations. Do not restrict the sample.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The coefficient on education is about −0.029. Which sentence reads it correctly?",
          answers: [
            "Among workers with the same experience and sex, each extra year of schooling goes with a probability of union membership about 2.9 percentage points lower.",
            "Among workers with the same experience and sex, each extra year of schooling goes with a probability of union membership about 2.9 percent lower.",
            "Among workers with the same experience and sex, each extra year of schooling goes with a probability of union membership about 0.029 percentage points lower.",
            "Each extra year of schooling makes a worker 2.9 percentage points less likely to join a union.",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Percent would be relative to some starting rate, and the coefficient is not relative to anything. It is a difference in the probability itself: 0.029 of a probability is 2.9 percentage points. Relative to a membership rate near 0.36, that is about 8 percent.",
            "The outcome is 0 or 1, so the coefficient is in units of probability, a fraction between 0 and 1. A change of 0.029 in a fraction is 2.9 percentage points; multiply by 100.",
            "The units are right, but the verb is not. The survey compares workers who differ in schooling; it does not change anyone's schooling and watch what they do. Write 'goes with', not 'makes'.",
          ],
          feedback:
            "The coefficient is −0.0285 in units of probability, which is 2.85 percentage points per year of schooling, comparing workers with the same experience and sex.",
        },
        hints: [
          "The outcome goes first after regress. Robust standard errors are an option after a comma.",
          "regress union education experience female, vce(robust), then scalar b_educ = _b[education].",
        ],
        solution: `sysuse labor, clear
regress union education experience female, vce(robust)
scalar b_educ = _b[education]`,
        explanation:
          "A regression on a 0/1 outcome estimates how the probability of a 1 changes with each regressor, so the coefficient is a difference in probability, a fraction. Multiplying by 100 writes it in percentage points: −0.0285 becomes 2.85 points lower per year of schooling. Robust standard errors are the natural choice here, because the variance of a 0/1 outcome, p(1 − p), changes with p and so with the regressors. The model uses all 600 workers, since union membership has no missing values.",
      },
      {
        id: "b",
        title: "Two predicted rates and their difference",
        prompt:
          "Use margins to predict membership with education set to 12 and to 16 years, everyone else's covariates as observed. Save the two predictions as p12 and p16, and their difference times 100 as change_pp.",
        checks: [
          {
            id: "p12",
            label: "p12 is the predicted membership rate at 12 years",
            kind: "value",
            expr: "p12",
            message:
              "p12 should be the first column of r(table) after margins, at(education=(12 16)), run straight after the linear probability model.",
          },
          {
            id: "p16",
            label: "p16 is the predicted membership rate at 16 years",
            kind: "value",
            expr: "p16",
            message:
              "p16 should be the second column of r(table) after margins, at(education=(12 16)). Check the order of the two values inside at().",
          },
          {
            id: "pp",
            label: "change_pp is the difference in percentage points",
            kind: "value",
            expr: "change_pp",
            message:
              "change_pp should be 100*(p16 - p12): the later rate minus the earlier one, times 100 to turn a difference in probability into percentage points.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "Before you compute them: the drop in membership from 12 to 16 years can be written in percentage points or as a percent of the rate at 12 years. Which will be larger in magnitude?",
          answers: [
            "The drop in percentage points",
            "The drop in percent of the 12-year rate",
            "They will be equal",
          ],
          correct: 1,
          reveal:
            "The percent drop divides the percentage-point drop by the starting rate, here about 0.39. Dividing by a number below one makes the result larger, so about −11 points becomes about −30 percent. The two agree only when the starting rate is 100 percent, which a membership rate never is.",
        },
        question: {
          kind: "choice",
          prompt:
            "A union newsletter writes: 'Workers with 16 years of schooling are 11 percent less likely to be members than workers with 12.' Which correction is right?",
          answers: [
            "Change 'percent' to 'percentage points': the predicted rate falls from about 39 to about 27 percent, a drop of about 11 points, which is about 30 percent of the starting rate.",
            "The sentence is right as written: 0.386 − 0.272 is 0.11, which is 11 percent.",
            "Change 'percent' to 'percentage points' and 11 to 30.",
            "Change 11 to 0.11, since margins reports probabilities.",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "0.11 is a difference between two probabilities, so it is 11 percentage points. Eleven percent would mean the rate fell by 11 percent of its starting value, from 38.6 to about 34.4, which is not what the model says.",
            "Thirty is the percent change, relative to the 12-year rate. In percentage points the drop is about 11. Each number needs its own unit.",
            "A difference of 0.11 in a probability is the same thing as 11 percentage points. The fix is the unit, not the scale.",
          ],
          feedback:
            "Predicted membership falls from 0.386 to 0.272, a drop of 11.4 percentage points. As a share of the 12-year rate that is about 30 percent. Both statements are true; only the newsletter's mix of the first number with the second unit is false.",
        },
        hints: [
          "margins, at(education=(12 16)) gives two predicted probabilities, one per value, in the columns of r(table).",
          "el(r(table), 1, 1) is the first prediction and el(r(table), 1, 2) the second. change_pp = 100*(p16 - p12).",
        ],
        solution: `margins, at(education=(12 16))
scalar p12 = el(r(table), 1, 1)
scalar p16 = el(r(table), 1, 2)
scalar change_pp = 100*(p16 - p12)`,
        explanation:
          "margins sets education to 12 for every worker, averages the predicted probabilities, and repeats at 16. In a linear model the difference is exactly four times the coefficient, −0.114, so margins adds no information here beyond putting the two rates side by side. Those two rates are what a reader needs: a fall from 38.6 to 27.2 percent is 11.4 percentage points, and the same fall is about 30 percent of where it started.",
      },
      {
        id: "c",
        title: "The same change in percent",
        prompt:
          "Compute the change from 12 to 16 years as a percent of the 12-year rate and save it as change_pct.",
        checks: [
          {
            id: "pct",
            label: "change_pct is the change relative to the 12-year rate",
            kind: "value",
            expr: "change_pct",
            message:
              "change_pct should be 100*(p16 - p12)/p12: the difference divided by the starting rate at 12 years, times 100.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By what percent is predicted membership at 16 years lower than at 12, relative to the 12-year rate? Give one decimal, negative for a drop.",
          expr: "change_pct",
          decimals: 1,
          mistakes: [
            {
              expr: "change_pp",
              message:
                "That is the change in percentage points, the difference between the two rates. A percent change divides that difference by the starting rate.",
            },
            {
              expr: "(p16 - p12)/p12",
              message:
                "That is the relative change as a fraction. Multiply by 100 to write it in percent.",
            },
            {
              expr: "100*(p16 - p12)/p16",
              message:
                "That divides by the rate at 16 years. A change from 12 to 16 is measured relative to where it starts, the rate at 12.",
            },
          ],
          feedback:
            "About −29.5 percent: membership at 16 years is a little under three-quarters of the rate at 12. Report it beside the −11.4 points, each with its unit.",
        },
        hints: [
          "A percent change is the change divided by the starting value, times 100.",
          "scalar change_pct = 100*(p16 - p12)/p12",
        ],
        solution: "scalar change_pct = 100*(p16 - p12)/p12",
        explanation:
          "The relative change depends on the base: the same 11.4-point drop is 29.5 percent of the 12-year rate but 41.9 percent of the 16-year rate. A percent change needs a stated starting point, and a percentage-point change does not, which is one reason economists usually report the latter for probabilities and shares.",
      },
      {
        id: "d",
        title: "An outcome already in percent",
        prompt:
          "Load the schools file and regress attend (classes attended, in percent) on ses, pretest and i.treated with robust standard errors. Save the ses coefficient as b_ses and the mean of attend as attend_mean.",
        checks: [
          {
            id: "b_ses",
            label: "b_ses is the background-index coefficient on attendance",
            kind: "value",
            expr: "b_ses",
            message:
              "b_ses should be _b[ses] from regress attend ses pretest i.treated, vce(robust) on the schools file.",
          },
          {
            id: "mean",
            label: "attend_mean is the mean attendance",
            kind: "value",
            expr: "attend_mean",
            message:
              "attend_mean should be r(mean) straight after summarize attend.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "The family-background index has a standard deviation close to 1. By how much is attendance higher per unit of the index, holding pre-test and the program fixed? Answer in percentage points, to two decimals.",
          expr: "b_ses",
          decimals: 2,
          mistakes: [
            {
              expr: "100*b_ses",
              message:
                "Attendance is already recorded in percent, so its coefficient is already in percentage points. Multiplying by 100 again counts the unit twice.",
            },
            {
              expr: "100*b_ses/attend_mean",
              message:
                "That is the change as a percent of mean attendance, a relative change. The question asks for percentage points, the coefficient itself.",
            },
            {
              expr: "b_ses/100",
              message:
                "That treats the coefficient as if attendance were a fraction. It is recorded from 0 to 100, so the coefficient is in percentage points as it stands.",
            },
          ],
          feedback:
            "About 2.88 percentage points per unit of the index. Against mean attendance of 87.7 percent that is a relative difference of about 3.3 percent, a different and much less useful number.",
        },
        hints: [
          "sysuse schools, clear replaces the labor data. The outcome is attend.",
          "regress attend ses pretest i.treated, vce(robust); scalar b_ses = _b[ses]; summarize attend; scalar attend_mean = r(mean).",
        ],
        solution: `sysuse schools, clear
regress attend ses pretest i.treated, vce(robust)
scalar b_ses = _b[ses]
summarize attend
scalar attend_mean = r(mean)`,
        explanation:
          "When the outcome is stored in percent, a coefficient is a difference in percent, which is a percentage-point change: here 2.88 points per unit of the background index. The trap runs the other way from part a, where the outcome was a fraction and the coefficient needed multiplying by 100. Checking the outcome's range with summarize, 70 to 100 here, tells you which case you are in.",
      },
      {
        id: "e",
        title: "Rescaling the outcome",
        prompt:
          "Create attend_sh as attendance divided by 100, refit the same model with it as the outcome, and save the ses coefficient as b_ses_sh and its t statistic, _b[ses]/_se[ses], as t_ses_sh.",
        checks: [
          {
            id: "sh",
            label: "attend_sh is attendance as a fraction",
            kind: "count",
            if: "abs(attend_sh - attend/100) < 1e-9",
            message:
              "attend_sh should equal attend/100 in every row: gen attend_sh = attend/100.",
          },
          {
            id: "b_ses_sh",
            label: "b_ses_sh is the ses coefficient on the fraction",
            kind: "value",
            expr: "b_ses_sh",
            message:
              "b_ses_sh should be _b[ses] from regress attend_sh ses pretest i.treated, vce(robust).",
          },
          {
            id: "t",
            label: "t_ses_sh is the t statistic on ses",
            kind: "value",
            expr: "t_ses_sh",
            message:
              "t_ses_sh should be _b[ses]/_se[ses] from the model for attend_sh, saved before any other model is fitted.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "Before you refit with attendance as a fraction from 0 to 1, what will happen to the ses coefficient and its t statistic?",
          answers: [
            "The coefficient becomes 100 times smaller; the t statistic is unchanged",
            "Both stay the same",
            "Both become 100 times smaller",
            "The coefficient becomes 100 times larger; the t statistic is unchanged",
          ],
          correct: 0,
          reveal:
            "Dividing the outcome by 100 divides every coefficient and every standard error by 100, so each t statistic, p-value and R-squared is untouched: 2.88 becomes 0.0288, and t stays near 9.8. Rescaling changes the units a number is written in, never the evidence behind it. That is why the unit has to travel with the number.",
        },
        question: {
          kind: "choice",
          prompt:
            "The refitted coefficient on ses is about 0.029. Which sentence reads it correctly?",
          answers: [
            "A one-unit higher background index goes with attendance about 2.9 percentage points higher.",
            "A one-unit higher background index goes with attendance about 0.029 percentage points higher.",
            "A one-unit higher background index goes with attendance about 2.9 percent higher.",
            "A one-unit higher background index goes with attendance about 0.029 percent higher.",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The outcome is now a fraction, so 0.029 is a change of 0.029 in a fraction, which is 2.9 percentage points. It is the same estimate as in part d.",
            "Percent would be relative to some level of attendance. 2.9 points on a mean of about 88 percent is about 3.3 percent, a different statement.",
            "0.029 is a difference in a fraction. Written in percent of classes attended it is 2.9 points, not 0.029.",
          ],
          feedback:
            "The same estimate as part d in different clothes: 0.0288 of a fraction is 2.88 percentage points.",
        },
        hints: [
          "gen attend_sh = attend/100, then the same regress command with attend_sh first.",
          "After the regression, scalar b_ses_sh = _b[ses] and scalar t_ses_sh = _b[ses]/_se[ses].",
        ],
        solution: `gen attend_sh = attend/100
regress attend_sh ses pretest i.treated, vce(robust)
scalar b_ses_sh = _b[ses]
scalar t_ses_sh = _b[ses]/_se[ses]`,
        explanation:
          "A share can be stored as a fraction or as a percent, and the coefficient follows the storage: 0.0288 here, 2.88 in part d. Nothing about the evidence changed, as the identical t statistic shows. The reading that survives both is '2.9 percentage points per unit of the index', which is why the unit, not the digits, carries the meaning.",
      },
    ],
    takeaway:
      "A coefficient on a 0/1 or percent outcome is a change in a share: write it in percentage points, and if a relative change is wanted, divide by a stated starting rate and call it percent. These fictional data license the description that workers with more schooling are less often union members, by about 11 points between 12 and 16 years; they do not license a claim that more schooling moves anyone out of a union.",
  },
  {
    id: "interp-reference-category",
    set: "interpretation",
    title: "Which region is the base?",
    level: "Introductory",
    minutes: 30,
    dataset: "labor",
    skills: [
      "encode",
      "factor variables",
      "reference category",
      "ib#. base levels",
      "testparm",
    ],
    brief: [
      "Region in the fictional labor survey is stored as text: East, North, South and West. Before a regression can use it, encode turns it into numbered categories, and i.reg then enters a dummy for every region but one. The region left out is the base, and every region coefficient is a comparison with it. A coefficient on North is never the effect of the North; it is how North differs from whichever region was set aside.",
      "You will fit the same log-wage equation twice with different bases, see which numbers move and which do not, and then find out why a single dummy's p-value answers a narrower question than it seems to. Name the base before you read any coefficient. The data are synthetic and say nothing about real regions.",
    ],
    starter: `* Which region is the base?
sysuse labor, clear
gen lwage = ln(wage)

* Part a: encode the text variable and look at its codes
encode ____, generate(reg)
label list reg

* Part b: region dummies with the default base
regress lwage education experience female i.reg, vce(robust)
scalar north_vs_base = _b[____.reg]
predict yhat_default, xb

* Part c: the same model with South as the base
regress lwage education experience female ib____.reg, vce(robust)
scalar north_vs_south = _b[2.reg]
scalar west_vs_south = _b[4.reg]
predict yhat_south, xb
gen fit_gap = abs(yhat_default - yhat_south)
summarize fit_gap
scalar max_fit_gap = ____

* Part d: one test of region as a whole, under each base
testparm i.reg
scalar F_south = r(F)
quietly regress lwage education experience female i.reg, vce(robust)
testparm ____
scalar F_default = r(F)
`,
    parts: [
      {
        id: "a",
        title: "From text to categories",
        prompt:
          "Encode region into a numeric variable reg and list its value labels. encode numbers the categories in alphabetical order of their text.",
        checks: [
          {
            id: "reg",
            label: "reg exists",
            kind: "variable",
            name: "reg",
            message:
              "Create reg with encode region, generate(reg). A string variable cannot enter a regression with i. directly.",
          },
          {
            id: "codes",
            label: "East is coded 1 and South 3",
            kind: "count",
            if: '(reg == 1 & region == "East") | (reg == 3 & region == "South")',
            message:
              "reg should follow encode's alphabetical coding: East 1, North 2, South 3, West 4. Encode region itself rather than defining your own labels.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "With i.reg in a regression that has a constant, Stata leaves one region out as the base. Which one?",
          answers: [
            "East",
            "North",
            "South",
            "West",
            "None: every region gets its own dummy",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "North is code 2. By default i. makes the lowest code the base, and label list shows that East is 1.",
            "South is code 3. It becomes the base only if you ask for it with ib3.reg, which is what part c does.",
            "West is the highest code. ib(last).reg would make it the base, but the default is the lowest code.",
            "With a constant in the model, four region dummies would add up to the constant's column of ones, and least squares could not separate them. One region has to be left out.",
          ],
          feedback:
            "The base is East, code 1, so every region coefficient in the default model is a comparison with the East.",
        },
        hints: [
          "encode takes the string variable and a generate() option naming the new numeric variable.",
          "encode region, generate(reg), then label list reg to see which number goes with which region.",
        ],
        solution: `sysuse labor, clear
gen lwage = ln(wage)
encode region, generate(reg)
label list reg`,
        explanation:
          "encode stores each region as a number and keeps the text as a value label, numbering in alphabetical order: East 1, North 2, South 3, West 4. Factor-variable notation then treats reg as categories, not as a count from 1 to 4, and by default leaves out the lowest code. Knowing which code is lowest is the first fact a reader of the output needs.",
      },
      {
        id: "b",
        title: "Coefficients against the East",
        prompt:
          "Regress lwage on education, experience, female and i.reg with robust standard errors. Save the North coefficient as north_vs_base and the fitted values as yhat_default.",
        checks: [
          {
            id: "north",
            label: "north_vs_base is the North coefficient with East as base",
            kind: "value",
            expr: "north_vs_base",
            message:
              "north_vs_base should be _b[2.reg] from the model with i.reg. North is code 2.",
          },
          {
            id: "yhat",
            label: "yhat_default holds the fitted values",
            kind: "variable",
            name: "yhat_default",
            message:
              "Create yhat_default with predict yhat_default, xb straight after the regression.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The coefficient on North is about 0.078. Which sentence reads it correctly?",
          answers: [
            "Workers in the North earn about 8 percent more than workers in the East with the same schooling, experience and sex.",
            "Workers in the North earn about 8 percent more than the average worker in the survey.",
            "Workers in the North earn about 8 percent more than workers in the other three regions.",
            "Living in the North raises a worker's wage by about 8 percent.",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The comparison is with the base region, not with the average. Against the average worker the North difference would be a different number.",
            "Each region coefficient compares one region with the base alone. The South and the West have their own coefficients, also against the East.",
            "The survey compares workers who live in different regions; it does not move anyone. Workers in the North may differ in ways the model does not hold fixed.",
          ],
          feedback:
            "North against East, holding schooling, experience and sex fixed: 0.078 log points, about 8 percent. The base is part of the sentence.",
        },
        hints: [
          "The default i.reg uses East as the base. North is code 2, so its coefficient is _b[2.reg].",
          "regress lwage education experience female i.reg, vce(robust); scalar north_vs_base = _b[2.reg]; predict yhat_default, xb",
        ],
        solution: `regress lwage education experience female i.reg, vce(robust)
scalar north_vs_base = _b[2.reg]
predict yhat_default, xb`,
        explanation:
          "The output lists North, South and West and leaves out the East, the base. The North coefficient of 0.078 says that northern workers' log wages sit 0.078 above eastern workers' with the same schooling, experience and sex, about 8 percent. Its p-value, 0.058, answers one question only: whether North differs from East. The constant is the predicted log wage for an eastern man with zero schooling and experience, which no one in the survey is.",
      },
      {
        id: "c",
        title: "The same model with South as the base",
        prompt:
          "Refit with ib3.reg so that South is the base. Save the North and West coefficients as north_vs_south and west_vs_south and the fitted values as yhat_south. Then save the largest absolute difference between the two sets of fitted values as max_fit_gap.",
        checks: [
          {
            id: "north_s",
            label: "north_vs_south is North against South",
            kind: "value",
            expr: "north_vs_south",
            message:
              "north_vs_south should be _b[2.reg] from the model with ib3.reg, which makes South (code 3) the base.",
          },
          {
            id: "west_s",
            label: "west_vs_south is West against South",
            kind: "value",
            expr: "west_vs_south",
            message:
              "west_vs_south should be _b[4.reg] from the model with ib3.reg.",
          },
          {
            id: "gap",
            label: "The two models' fitted values agree",
            kind: "value",
            expr: "max_fit_gap",
            equals: 0,
            tol: 1e-8,
            message:
              "max_fit_gap should be r(max) after summarize fit_gap, where fit_gap = abs(yhat_default - yhat_south). If it is not zero, the two models differ in more than their base.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "Before you refit: when the base moves from East to South, what happens to the coefficients on education and female, and to each worker's fitted log wage?",
          answers: [
            "All of them stay exactly the same",
            "The coefficients stay the same, but the fitted values change",
            "The coefficients change, but the fitted values stay the same",
            "Everything changes",
          ],
          correct: 0,
          reveal:
            "Changing the base relabels the same four regional levels: the region coefficients and the constant are rewritten as comparisons with the South, and nothing else moves. The education and female coefficients are identical to every digit, and the largest gap between the two sets of fitted values is zero. A choice that changes no prediction cannot change what the model says about the data, only how the output words it.",
        },
        question: {
          kind: "number",
          prompt:
            "By how many log points do northern wages exceed western wages, holding schooling, experience and sex fixed? Give three decimals.",
          expr: "north_vs_south - west_vs_south",
          decimals: 3,
          mistakes: [
            {
              expr: "north_vs_south",
              message:
                "That is North against South, the base of this model. North against West is the difference between the North and West coefficients, since both are measured from the same base.",
            },
            {
              expr: "west_vs_south",
              message:
                "That is West against South. Subtract it from the North coefficient to compare North with West.",
            },
            {
              expr: "north_vs_base",
              message:
                "That is North against East, from part b. Neither model has West as its base, so the North–West gap is a difference of two coefficients.",
            },
            {
              expr: "west_vs_south - north_vs_south",
              message:
                "That is West minus North. The question asks how far North exceeds West, so the sign should be positive.",
            },
          ],
          feedback:
            "0.123 − 0.073 = 0.050 log points. The East-based model gives the same: 0.078 − 0.028. Any comparison between two regions comes out the same whatever the base.",
        },
        hints: [
          "ib3.reg sets code 3, South, as the base. The commands after it are the same as in part b, with new names.",
          "After summarize fit_gap, the largest value is r(max).",
          "The North–West gap is the North coefficient minus the West coefficient, both measured against the same base.",
        ],
        solution: `regress lwage education experience female ib3.reg, vce(robust)
scalar north_vs_south = _b[2.reg]
scalar west_vs_south = _b[4.reg]
predict yhat_south, xb
gen fit_gap = abs(yhat_default - yhat_south)
summarize fit_gap
scalar max_fit_gap = r(max)`,
        explanation:
          "Under the South base the region rows read East 0.045, North 0.123 and West 0.073, and the constant falls by 0.045, the East–South difference. Each row is still a difference of two regional levels, and the four levels themselves are the same in both models, which is why every fitted value agrees. North's coefficient rose from 0.078 to 0.123 because South sits below East, not because anything about the North changed.",
      },
      {
        id: "d",
        title: "Does region matter at all?",
        prompt:
          "Test that all three region coefficients are zero with testparm, first under the South base (save r(F) as F_south), then after refitting with the default base (save it as F_default).",
        checks: [
          {
            id: "f_south",
            label: "F_south is the joint test under the South base",
            kind: "value",
            expr: "F_south",
            message:
              "F_south should be r(F) from testparm i.reg run straight after the model with ib3.reg.",
          },
          {
            id: "f_default",
            label: "F_default is the joint test under the East base",
            kind: "value",
            expr: "F_default",
            message:
              "F_default should be r(F) from testparm i.reg after refitting with i.reg. Refit before testing, since testparm tests the last model.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "Under the South base, North is far from zero (p = 0.001); under the East base it was not (p = 0.058). Will the joint F test of all three region dummies differ between the two bases?",
          answers: [
            "No, it will be exactly the same",
            "Yes, it will be larger under the South base",
            "Yes, it will be smaller under the South base",
          ],
          correct: 0,
          reveal:
            "Both tests say 'all four regions have the same level once schooling, experience and sex are held fixed', which is one hypothesis however the dummies are labeled. The F statistic is 3.76 (p = 0.011) under either base. Only the pairwise comparisons, each of which names a base, move.",
        },
        question: {
          kind: "choice",
          prompt:
            "A colleague reads the North row of the East-based model (p = 0.058) and writes that region does not matter for wages once schooling, experience and sex are held fixed. What is the right response?",
          answers: [
            "That row compares the North with the East only. Whether region matters is a joint question, answered by testparm: F = 3.76, p = 0.011, the same under any base.",
            "Switch the base to South, where the North row has p = 0.001, and report that region matters.",
            "The colleague is right, since 0.058 is above 0.05.",
            "Drop the region dummies, since none of them is significant at 5 percent in the default model.",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "That would choose the base for its p-value. The North–South comparison is legitimate if it is the question you set out to ask, but picking whichever base gives a small p-value is a specification search, and it still does not answer whether region matters as a whole.",
            "The North row tests North against East and nothing else. The other two comparisons with the East, and the three among North, South and West, are not in that row.",
            "Individual rows against one base can all be insignificant while the regions differ jointly. The joint test rejects at the 5 percent level here.",
          ],
          feedback:
            "A dummy's t test is a comparison with the base. A question about the whole categorical variable needs a joint test, and its answer does not depend on the base.",
        },
        hints: [
          "testparm i.reg tests all the region dummies in the last model together; its F statistic is in r(F).",
          "After the South-based model: testparm i.reg, scalar F_south = r(F). Then quietly regress with i.reg, testparm i.reg again, scalar F_default = r(F).",
        ],
        solution: `testparm i.reg
scalar F_south = r(F)
quietly regress lwage education experience female i.reg, vce(robust)
testparm i.reg
scalar F_default = r(F)`,
        explanation:
          "testparm i.reg tests the three dummies in whichever model is in memory: 1.reg, 2.reg and 4.reg under the South base, 2.reg, 3.reg and 4.reg under the East base. Both sets say that the four regional levels are equal, so the statistic is identical, 3.76 on 3 and 579 degrees of freedom. A reader who wants to know whether region matters should look here; a reader who wants a particular comparison should name its two regions and use lincom or the matching base.",
      },
    ],
    takeaway:
      "A dummy coefficient is a comparison with the base, so name the base before reading it; changing the base rewrites the region coefficients, their p-values and the constant, and leaves the fitted values, the other slopes and the joint test untouched. These fictional data license the statement that log wages differ across the four regions once schooling, experience and sex are held fixed (F = 3.76, p = 0.011); they do not license reading any one region's p-value as a test of whether region matters.",
  },
  {
    id: "interp-logs-three-ways",
    set: "interpretation",
    title: "Logs on the left, on the right, or both",
    level: "Intermediate",
    minutes: 35,
    dataset: "labor",
    skills: [
      "log-level",
      "level-log",
      "log-log elasticity",
      "exact percent change",
      "sample accounting",
    ],
    brief: [
      "Taking a log changes what a coefficient counts, and it does so differently on each side of the equation. With the log wage as the outcome and schooling in years, a coefficient is a proportional change in the wage per year. With the wage in dollars and the log of schooling as the regressor, it is a dollar change per proportional change in schooling. With logs on both sides, it is an elasticity, a percent change per percent change. Each form turns into a sentence by different arithmetic, and none of the three log coefficients is a number of dollars per year.",
      "You will fit all three forms on the fictional labor survey (600 synthetic workers, 586 of whom report a wage) and read each in its own units, then set the log-level result beside a plain dollar regression. Use robust standard errors throughout. Each part saves its numbers as scalars, so it still checks after later models run.",
    ],
    starter: `* Logs on the left, on the right, or both
sysuse labor, clear
gen lwage = ln(wage)
gen leduc = ln(education)

* Part a: log-level
regress lwage education experience female, vce(robust)
scalar b_educ = _b[education]
scalar b_female = _b[female]
scalar exact_educ = 100*(exp(b_educ) - 1)
scalar exact_female = ____

* Part b: level-log
count if experience == 0
scalar n_zero_exp = r(N)
regress ____ leduc experience female, vce(robust)
scalar b_leduc_level = _b[leduc]
scalar n_levellog = e(N)

* Part c: log-log
regress lwage ____ experience female, vce(robust)
scalar elas = _b[leduc]
scalar exact_10pct = ____

* Part d: the schooling gradient in dollars
regress wage education experience female, vce(robust)
scalar b_educ_dollars = _b[education]
summarize ____ if e(sample)
scalar wage_mean = r(mean)
scalar implied_dollars = ____
`,
    parts: [
      {
        id: "a",
        title: "Log-level: a proportional difference",
        prompt:
          "Regress lwage on education, experience and female. Save the schooling and female coefficients, and turn each into an exact percent change with 100*(exp(b) - 1), saved as exact_educ and exact_female.",
        checks: [
          {
            id: "b_female",
            label: "b_female is the female coefficient on log wage",
            kind: "value",
            expr: "b_female",
            message:
              "b_female should be _b[female] from regress lwage education experience female, vce(robust).",
          },
          {
            id: "exact_female",
            label: "exact_female is the exact percent gap",
            kind: "value",
            expr: "exact_female",
            message:
              "exact_female should be 100*(exp(b_female) - 1), the same formula as exact_educ applied to the female coefficient.",
          },
          {
            id: "exact_educ",
            label: "exact_educ is the exact percent per year of schooling",
            kind: "value",
            expr: "exact_educ",
            message:
              "exact_educ should be 100*(exp(b_educ) - 1), with b_educ the schooling coefficient from the log-wage model.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "The female coefficient is about −0.105, so the approximation 100·b says women earn about 10.5 percent less. Before you compute the exact gap, 100·(exp(b) − 1): will it be larger or smaller in magnitude than 10.5 percent?",
          answers: ["Larger", "Smaller", "The same to one decimal"],
          correct: 1,
          reveal:
            "exp(b) − 1 is never below b, so a negative coefficient gives an exact percent smaller in magnitude, −9.96 here, and a positive one gives a larger exact percent: schooling's 0.102 becomes 10.8. The approximation 100·b is the change in log points, and the gap between the two grows roughly with b squared over two.",
        },
        question: {
          kind: "number",
          prompt:
            "What is the exact percent difference in the hourly wage between women and men with the same schooling and experience? Give one decimal.",
          expr: "exact_female",
          decimals: 1,
          mistakes: [
            {
              expr: "100*b_female",
              message:
                "That is the log-point approximation, 100·b. Female is a dummy, so the change it describes is a jump from 0 to 1, not a small step; the exact percent is 100·(exp(b) − 1).",
            },
            {
              expr: "b_female",
              message:
                "That reads the coefficient as dollars, as if women earned about 10 cents an hour less. The outcome is the log of the wage, so the coefficient is a proportional difference; convert it with 100·(exp(b) − 1).",
            },
            {
              expr: "100*(exp(-b_female) - 1)",
              message:
                "That is the gap the other way round, men's wages relative to women's. The question compares women with men.",
            },
          ],
          feedback:
            "About −10.0 percent: women's predicted wages are exp(−0.105) = 0.90 times men's with the same schooling and experience. The approximation, −10.5, is half a point off, a gap that grows quickly for larger coefficients.",
        },
        hints: [
          "The outcome is lwage. exact_educ is already written; exact_female uses the same formula with b_female.",
          "scalar exact_female = 100*(exp(b_female) - 1)",
        ],
        solution: `sysuse labor, clear
gen lwage = ln(wage)
gen leduc = ln(education)
regress lwage education experience female, vce(robust)
scalar b_educ = _b[education]
scalar b_female = _b[female]
scalar exact_educ = 100*(exp(b_educ) - 1)
scalar exact_female = 100*(exp(b_female) - 1)`,
        explanation:
          "In a log-level model a coefficient b means that the wage is multiplied by exp(b) when the regressor rises by one: 1.108 per year of schooling, 0.900 for women against men. Written in percent, those are 10.8 and −10.0. The approximation 100·b reads them as 10.2 and −10.5, close enough for schooling and noticeably off for a dummy. Fourteen workers have no wage, so these models use 586 rows.",
      },
      {
        id: "b",
        title: "Level-log: dollars per percent",
        prompt:
          "Count the workers with zero experience and save the count as n_zero_exp. Then regress the wage in dollars on leduc (the log of schooling), experience and female, and save the leduc coefficient and the number of observations.",
        checks: [
          {
            id: "zero",
            label: "n_zero_exp counts workers with no experience",
            kind: "value",
            expr: "n_zero_exp",
            message:
              "n_zero_exp should be r(N) after count if experience == 0.",
          },
          {
            id: "b",
            label: "b_leduc_level is the coefficient on the log of schooling",
            kind: "value",
            expr: "b_leduc_level",
            message:
              "b_leduc_level should be _b[leduc] from regress wage leduc experience female, vce(robust). The outcome is the wage in dollars, not its log.",
          },
          {
            id: "n",
            label: "n_levellog is the model's sample size",
            kind: "value",
            expr: "n_levellog",
            message:
              "n_levellog should be e(N) from the level-log model, the 586 workers with a wage.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "From the level-log model, how many dollars an hour higher is the predicted wage for 1 percent more schooling, holding experience and sex fixed? Give two decimals.",
          expr: "b_leduc_level/100",
          decimals: 2,
          mistakes: [
            {
              expr: "b_leduc_level",
              message:
                "That is the coefficient, the dollar change per unit of ln(education). A one-unit rise in a log is a 172 percent rise in schooling. For 1 percent, divide by 100.",
            },
            {
              expr: "b_leduc_level/10",
              message:
                "That is the change for about 10 percent more schooling. For 1 percent, divide the coefficient by 100.",
            },
          ],
          feedback:
            "About $0.24 an hour per percent of schooling. The exact figure for 1 percent, b·ln(1.01), rounds to the same 0.24; for a 10 percent rise, about 1.3 more years at 13, the exact figure is b·ln(1.1), about $2.30, a little below the approximate $2.41.",
        },
        hints: [
          "count if experience == 0 leaves its answer in r(N). The outcome of the level-log model is wage, not lwage.",
          "regress wage leduc experience female, vce(robust); scalar b_leduc_level = _b[leduc]; scalar n_levellog = e(N)",
        ],
        solution: `count if experience == 0
scalar n_zero_exp = r(N)
regress wage leduc experience female, vce(robust)
scalar b_leduc_level = _b[leduc]
scalar n_levellog = e(N)`,
        explanation:
          "With a logged regressor and a level outcome, the coefficient is dollars per unit of ln(education), so dollars per 1 percent is b/100: $0.24 here. Schooling runs from 8 to 19 years, so its log exists for everyone. Experience would not work the same way: 23 workers have none, ln(0) is missing, and a level-log model in experience would silently drop them. That is a change in who is being described, not only in functional form, and the sample size is where it shows.",
      },
      {
        id: "c",
        title: "Log-log: an elasticity",
        prompt:
          "Regress lwage on leduc, experience and female. Save the leduc coefficient as elas and the exact percent change in the wage for 10 percent more schooling, 100*(1.1^elas - 1), as exact_10pct.",
        checks: [
          {
            id: "elas",
            label: "elas is the log-log coefficient",
            kind: "value",
            expr: "elas",
            message:
              "elas should be _b[leduc] from regress lwage leduc experience female, vce(robust). Both the outcome and the schooling regressor are in logs.",
          },
          {
            id: "exact",
            label:
              "exact_10pct is the exact change for 10 percent more schooling",
            kind: "value",
            expr: "exact_10pct",
            message:
              "exact_10pct should be 100*(1.1^elas - 1): schooling multiplied by 1.1 multiplies the wage by 1.1^elas.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By what percent is the predicted wage higher for 10 percent more schooling, holding experience and sex fixed? Give the exact figure to one decimal.",
          expr: "exact_10pct",
          decimals: 1,
          mistakes: [
            {
              expr: "10*elas",
              message:
                "That is the approximation, 10 times the elasticity. The exact change multiplies the wage by 1.1^b, which gives 100·(1.1^b − 1) percent.",
            },
            {
              expr: "elas",
              message:
                "That is the elasticity: the percent change in the wage for a 1 percent change in schooling. The question asks about 10 percent.",
            },
            {
              expr: "100*elas",
              message:
                "An elasticity is already percent per percent. Multiplying by 100 reads it as if it were a log-level coefficient.",
            },
          ],
          feedback:
            "The exact change is about 13.0 percent. The elasticity, 1.28, says a 1 percent difference in schooling goes with about a 1.28 percent difference in the wage; over 10 percent the exact figure is 13.0 against the approximate 12.8.",
        },
        hints: [
          "Both sides are logged: lwage on leduc.",
          "regress lwage leduc experience female, vce(robust); scalar elas = _b[leduc]; scalar exact_10pct = 100*(1.1^elas - 1)",
        ],
        solution: `regress lwage leduc experience female, vce(robust)
scalar elas = _b[leduc]
scalar exact_10pct = 100*(1.1^elas - 1)`,
        explanation:
          "In a log-log model the coefficient is an elasticity, 1.28 here: the ratio of two percent changes, so it has no units at all. It does not say how many dollars a year of school goes with, and it implies that a year is worth more at low schooling, where it is a larger percent of what a worker has. Whether that shape fits better than log-level is a question for the data, not for the reading.",
      },
      {
        id: "d",
        title: "The same gradient in dollars",
        prompt:
          "Fit the wage in dollars on education, experience and female and save the schooling coefficient as b_educ_dollars. Then save the mean wage in that model's sample as wage_mean, and the log-level model's proportional slope applied to it, b_educ*wage_mean, as implied_dollars.",
        checks: [
          {
            id: "b",
            label: "b_educ_dollars is the level-level schooling coefficient",
            kind: "value",
            expr: "b_educ_dollars",
            message:
              "b_educ_dollars should be _b[education] from regress wage education experience female, vce(robust).",
          },
          {
            id: "mean",
            label: "wage_mean is the mean wage in the estimation sample",
            kind: "value",
            expr: "wage_mean",
            message:
              "wage_mean should be r(mean) after summarize wage if e(sample), run straight after the dollar regression.",
          },
          {
            id: "implied",
            label: "implied_dollars is the log model's slope at the mean wage",
            kind: "value",
            expr: "implied_dollars",
            message:
              "implied_dollars should be b_educ*wage_mean, the log-level coefficient from part a times the mean wage.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "Before you fit it: the log-level schooling coefficient was about 0.10. What will the schooling coefficient be when the outcome is the wage in dollars?",
          answers: [
            "About 0.10, the same as before",
            "About 2 dollars an hour",
            "About 10 dollars an hour",
          ],
          correct: 1,
          reveal:
            "The coefficient is in the outcome's units, now dollars an hour per year: 1.95. The log model's 10 percent of a mean wage near $19 is about $1.94, so the two models agree at the middle of the distribution. Reading the log coefficient as 10 cents a year would have missed by a factor of twenty.",
        },
        question: {
          kind: "choice",
          prompt: "Which statement about the two models is right?",
          answers: [
            "Both say a year of schooling goes with about $1.95 an hour at the average wage. The log model also says the dollar gain is larger for higher earners, while the level model gives every worker the same $1.95.",
            "The log model says a year of schooling is worth $0.10 an hour, so the level model's estimate is about twenty times larger.",
            "The two models disagree, since 10.8 is not 1.95.",
            "The level model is right because its coefficient is in dollars; a log model cannot be read in dollars.",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "0.10 is a proportional change, about 10 percent of the wage, not a number of dollars. Ten percent of $19 is about $1.94.",
            "10.8 is a percent and 1.95 is dollars. Put them in the same unit, by multiplying the proportion by a wage, before comparing.",
            "A log model can be read in dollars at any chosen wage, by multiplying its proportional change by that wage. Which form fits better is a separate question.",
          ],
          feedback:
            "The two forms agree near the mean and differ in shape: proportional gains mean bigger dollar gains for workers who already earn more.",
        },
        hints: [
          "The outcome is wage. After the regression, summarize wage if e(sample) restricts the mean to the rows the model used.",
          "scalar wage_mean = r(mean), then scalar implied_dollars = b_educ*wage_mean, using b_educ from part a.",
        ],
        solution: `regress wage education experience female, vce(robust)
scalar b_educ_dollars = _b[education]
summarize wage if e(sample)
scalar wage_mean = r(mean)
scalar implied_dollars = b_educ*wage_mean`,
        explanation:
          "The level model's schooling coefficient, $1.95 an hour per year, is the only one in this problem measured in dollars per year. The log model's proportional slope, 0.102, implies $1.94 at the mean wage of $18.95, which is why the two agree there. They differ away from the mean: the log model gives a worker earning $40 about twice the dollar gain of one earning $20. Restricting the mean to e(sample) keeps the comparison on the same 586 workers.",
      },
    ],
    takeaway:
      "Read a coefficient in the units of its outcome and regressor: log-level as a proportional change (exactly 100·(exp(b) − 1) percent), level-log as dollars per proportional change (b/100 per percent), log-log as percent per percent. These fits license descriptions of how wages vary with schooling among the fictional workers; they do not license reading a log-outcome coefficient in dollars, or any of them as the return a person would get from more school.",
  },
  {
    id: "interp-interaction-slopes",
    set: "interpretation",
    title: "Two slopes, one gap: reading an interaction",
    level: "Intermediate",
    minutes: 40,
    dataset: "labor",
    skills: [
      "c.##i. interactions",
      "group slopes with lincom",
      "main effects under interaction",
      "centering",
      "intercepts outside the data",
    ],
    brief: [
      "When schooling and sex enter a wage equation separately, the model assumes that a year of schooling is worth the same to women and men, so that the wage gap between them is the same at every level of schooling. An interaction drops that assumption. The price is that the coefficients stop meaning what they meant: the one labeled 1.female is no longer the gap but the gap at one particular level of schooling, which may be a level nobody in the data has.",
      "You will fit the hourly wage in dollars on schooling and sex with and without the interaction, recover each group's slope, find where the main effect is measured, and move that point by centering. The survey is synthetic: 600 fictional workers, 586 with a wage, schooling between 8 and 19 years. Use robust standard errors throughout.",
    ],
    starter: `* Two slopes, one gap
sysuse labor, clear

* Part a: one slope for everyone
regress wage education i.female, vce(robust)
scalar gap_additive = _b[____]

* Part b: let the slope differ by sex
regress wage c.education##i.____, vce(robust)
scalar slope_men = _b[education]
lincom education + ____
scalar slope_women = r(estimate)
scalar gap_at_zero = _b[1.female]
scalar cons_inter = _b[_cons]

* Part c: where is the main effect measured?
summarize education
scalar ed_min = r(min)
scalar ed_max = r(max)
quietly regress wage c.education##i.female, vce(robust)
lincom 1.female + ____*1.female#c.education
scalar gap_at_12 = r(estimate)

* Part d: center schooling at 12 years
gen educ12 = education - ____
regress wage c.educ12##i.female, vce(robust)
scalar gap_centered = _b[1.female]
scalar cons_centered = _b[_cons]

* Part e: the men's line at 0, 8 and 19 years of schooling
margins, at(educ12=(____) female=0)
scalar w0 = el(r(table), 1, 1)
scalar w8 = el(r(table), 1, 2)
scalar w19 = el(r(table), 1, 3)
`,
    parts: [
      {
        id: "a",
        title: "One slope for everyone",
        prompt:
          "Regress wage on education and i.female with robust standard errors and save the female coefficient as gap_additive.",
        checks: [
          {
            id: "gap",
            label:
              "gap_additive is the female coefficient without an interaction",
            kind: "value",
            expr: "gap_additive",
            message:
              "gap_additive should be _b[1.female] from regress wage education i.female, vce(robust). The outcome is the wage in dollars.",
          },
          {
            id: "n",
            label: "The model used the 586 workers with a wage",
            kind: "value",
            expr: "e(N)",
            message:
              "The sample should be every worker with a wage, 586 of them. Do not drop or fill in rows.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The model reports a single female coefficient of −2.46. What does fitting it this way assume?",
          answers: [
            "That the wage gap between women and men is the same, $2.46 an hour, at every level of schooling, because both groups share one schooling slope.",
            "Nothing: −2.46 is the average gap whatever the slopes are.",
            "That women and men have the same average schooling.",
            "That schooling causes the gap.",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "With one shared slope the two lines are parallel by construction, so the model cannot report anything but a constant gap. If the slopes differ, −2.46 is a compromise between gaps at different schooling levels, not something the model checked.",
            "Regression compares women and men with the same schooling; it does not need their average schooling to be equal. The assumption is about the slopes.",
            "The model is a description. The assumption that matters here is the shared slope, and the next part relaxes it.",
          ],
          feedback:
            "One slope for both groups means parallel lines, and parallel lines have the same vertical gap everywhere.",
        },
        hints: [
          "i.female enters a dummy whose coefficient is _b[1.female].",
          "regress wage education i.female, vce(robust), then scalar gap_additive = _b[1.female].",
        ],
        solution: `sysuse labor, clear
regress wage education i.female, vce(robust)
scalar gap_additive = _b[1.female]`,
        explanation:
          "The additive model draws two parallel lines, one for women and one for men, $2.46 apart, each rising about $1.92 an hour per year of schooling. The gap is a single number because the model allows only one. Whether that is a fair summary depends on whether the slopes really are close, which the interaction model lets the data say.",
      },
      {
        id: "b",
        title: "A slope for each group",
        prompt:
          "Fit wage on c.education##i.female. Save the men's slope as slope_men, the women's slope (from lincom) as slope_women, the coefficient on 1.female as gap_at_zero and the constant as cons_inter.",
        checks: [
          {
            id: "men",
            label: "slope_men is the schooling slope for men",
            kind: "value",
            expr: "slope_men",
            message:
              "slope_men should be _b[education] from regress wage c.education##i.female, vce(robust). Men are the base group, so their slope is the education coefficient alone.",
          },
          {
            id: "women",
            label: "slope_women is the schooling slope for women",
            kind: "value",
            expr: "slope_women",
            message:
              "slope_women should be r(estimate) from lincom education + 1.female#c.education: the men's slope plus the difference in slopes.",
          },
          {
            id: "gap0",
            label: "gap_at_zero is the 1.female coefficient",
            kind: "value",
            expr: "gap_at_zero",
            message:
              "gap_at_zero should be _b[1.female] from the interaction model. lincom leaves e() alone, so it can be saved after lincom.",
          },
          {
            id: "cons",
            label: "cons_inter is the interaction model's constant",
            kind: "value",
            expr: "cons_inter",
            message:
              "cons_inter should be _b[_cons] from regress wage c.education##i.female, vce(robust).",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "Before you add the interaction c.education#i.female: what will happen to the coefficient on 1.female?",
          answers: [
            "It will stay close to −2.46, since the women and men in the data have not changed",
            "It can move a long way, even change sign, because it will measure the gap at zero years of schooling",
            "It will turn into the difference in slopes",
          ],
          correct: 1,
          reveal:
            "It moves from −2.46 to +0.29, with a standard error of 3.6. Nothing about the workers changed; the coefficient now answers a different question, the gap where both lines reach education = 0, eight years below the least-schooled worker. The difference in slopes has its own coefficient, on 1.female#c.education.",
        },
        question: {
          kind: "number",
          prompt:
            "How many dollars an hour does a year of schooling go with for women, according to the interaction model? Give two decimals.",
          expr: "slope_women",
          decimals: 2,
          mistakes: [
            {
              expr: "_b[1.female#c.education]",
              message:
                "That is the interaction coefficient, the difference between the women's and men's slopes. The women's slope is the men's slope plus that difference.",
            },
            {
              expr: "slope_men",
              message:
                "That is the men's slope. Men are the base group, so the education coefficient alone belongs to them.",
            },
            {
              expr: "gap_at_zero",
              message:
                "That is the gap between women and men at zero schooling, not a slope.",
            },
          ],
          feedback:
            "About $1.81 an hour per year for women, against $2.02 for men. The difference, −0.21, is the interaction coefficient, and its standard error, 0.29, is larger than it is.",
        },
        hints: [
          "c.education##i.female enters education, the female dummy and their product. Men are female = 0, the base.",
          "The women's slope is education + 1.female#c.education; lincom estimates that sum with its standard error.",
          "lincom education + 1.female#c.education, then scalar slope_women = r(estimate).",
        ],
        solution: `regress wage c.education##i.female, vce(robust)
scalar slope_men = _b[education]
lincom education + 1.female#c.education
scalar slope_women = r(estimate)
scalar gap_at_zero = _b[1.female]
scalar cons_inter = _b[_cons]`,
        explanation:
          "With the interaction the model is two separate lines: for men, −6.40 + 2.02·education; for women, (−6.40 + 0.29) + (2.02 − 0.21)·education. Each group's slope is a sum of coefficients, and lincom gives the women's slope a standard error of its own. The interaction coefficient is the difference in slopes, and here the data cannot tell it from zero (p = 0.47).",
      },
      {
        id: "c",
        title: "Where the main effect is measured",
        prompt:
          "Save the smallest and largest schooling in the data as ed_min and ed_max. Then, with the interaction model in memory, use lincom to estimate the gap between women and men at 12 years of schooling, and save it as gap_at_12.",
        checks: [
          {
            id: "min",
            label: "ed_min is the least schooling in the data",
            kind: "value",
            expr: "ed_min",
            message: "ed_min should be r(min) after summarize education.",
          },
          {
            id: "max",
            label: "ed_max is the most schooling in the data",
            kind: "value",
            expr: "ed_max",
            message: "ed_max should be r(max) after summarize education.",
          },
          {
            id: "gap12",
            label: "gap_at_12 is the gap at 12 years of schooling",
            kind: "value",
            expr: "gap_at_12",
            message:
              "gap_at_12 should be r(estimate) from lincom 1.female + 12*1.female#c.education, with the interaction model in memory.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "What does the coefficient of 0.29 on 1.female measure in the interaction model?",
          answers: [
            "The predicted wage difference between women and men with zero years of schooling, a point eight years below anyone in the data.",
            "The average wage gap between women and men.",
            "The wage gap at the average level of schooling.",
            "Evidence that there is no wage gap, since its p-value is 0.94.",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The average gap is closer to the additive model's −2.46. With an interaction, the female coefficient is the gap where the other variable in the interaction is zero.",
            "That would be true only if schooling were centered at its mean. Here it is measured from zero years, so the coefficient is the gap at zero.",
            "The test on that row asks whether the gap is zero at zero years of schooling, where no one is. At 12 years the gap is −2.22 with a t statistic near −3.9.",
          ],
          feedback:
            "The gap at zero schooling: an extrapolation of both lines to a point no worker occupies. The gap at 12 years, −$2.22, is a statement about people in the data.",
        },
        hints: [
          "summarize education leaves r(min) and r(max). The summarize does not disturb e(), but refitting quietly keeps the model in memory explicit.",
          "The gap at schooling s is 1.female + s*1.female#c.education.",
          "lincom 1.female + 12*1.female#c.education, then scalar gap_at_12 = r(estimate).",
        ],
        solution: `summarize education
scalar ed_min = r(min)
scalar ed_max = r(max)
quietly regress wage c.education##i.female, vce(robust)
lincom 1.female + 12*1.female#c.education
scalar gap_at_12 = r(estimate)`,
        explanation:
          "In the interaction model the gap is a line of its own: 0.29 − 0.21·education. The female coefficient is that line at education = 0, and schooling in the data runs from 8 to 19, so the coefficient describes no one. At 12 years the gap is −$2.22 with a standard error of 0.57; at zero it is +0.29 with a standard error of 3.6, six times larger, because a prediction far from the data rests on the slopes alone.",
      },
      {
        id: "d",
        title: "Centering at 12 years",
        prompt:
          "Create educ12 as schooling minus 12 and refit the interaction with c.educ12##i.female. Save the 1.female coefficient as gap_centered and the constant as cons_centered.",
        checks: [
          {
            id: "educ12",
            label: "educ12 is schooling minus 12",
            kind: "count",
            if: "educ12 == education - 12",
            message:
              "educ12 should equal education - 12 in every row: gen educ12 = education - 12.",
          },
          {
            id: "gap",
            label: "gap_centered is the gap at 12 years",
            kind: "value",
            expr: "gap_centered",
            message:
              "gap_centered should be _b[1.female] from regress wage c.educ12##i.female, vce(robust).",
          },
          {
            id: "cons",
            label: "cons_centered is the centered model's constant",
            kind: "value",
            expr: "cons_centered",
            message:
              "cons_centered should be _b[_cons] from the centered interaction model.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "You will subtract 12 from schooling and refit. Which coefficients will change?",
          answers: [
            "All four",
            "Only the 1.female coefficient and the constant; the slope and the interaction stay the same",
            "Only the constant",
            "None; centering is cosmetic",
          ],
          correct: 1,
          reveal:
            "Shifting schooling by 12 moves the point where the lines are read, from 0 years to 12. The constant and the gap at that point change; a slope is a change per year and does not care where zero is. The fitted values, R-squared and residuals are identical, so centering changes which question the coefficients answer, not what the model says.",
        },
        question: {
          kind: "number",
          prompt:
            "Read the gap between women and men with 12 years of schooling straight from the centered model's output. Give two decimals.",
          expr: "gap_centered",
          decimals: 2,
          mistakes: [
            {
              expr: "gap_at_zero",
              message:
                "That is the female coefficient from the uncentered model, the gap at zero schooling. In the centered model the female coefficient is the gap at 12 years.",
            },
            {
              expr: "_b[1.female#c.educ12]",
              message:
                "That is the interaction coefficient, the difference in slopes, which centering leaves unchanged.",
            },
            {
              expr: "gap_additive",
              message:
                "That is the gap from the additive model in part a, which assumes the same gap at every level of schooling.",
            },
          ],
          feedback:
            "−$2.22, the same number lincom gave in part c, now as an ordinary coefficient with a standard error of 0.57.",
        },
        hints: [
          "gen educ12 = education - 12, then use educ12 in place of education in the interaction.",
          "regress wage c.educ12##i.female, vce(robust); scalar gap_centered = _b[1.female]; scalar cons_centered = _b[_cons]",
        ],
        solution: `gen educ12 = education - 12
regress wage c.educ12##i.female, vce(robust)
scalar gap_centered = _b[1.female]
scalar cons_centered = _b[_cons]`,
        explanation:
          "Centering picks the point at which the main effects are read. At 12 years, a level many workers have, the female coefficient is −2.22 and the constant, $17.88, is the predicted wage of a man with a high-school education. The slope, 2.02, and the interaction, −0.21, are unchanged. The mean, 13.1 years, would do as well; what matters is choosing a point inside the data and saying which.",
      },
      {
        id: "e",
        title: "The intercept and the useful range",
        prompt:
          "With the centered model in memory, use margins to predict the wage of a man at 0, 8 and 19 years of schooling (educ12 values of −12, −4 and 7). Save the three as w0, w8 and w19.",
        checks: [
          {
            id: "w0",
            label: "w0 is the men's line at zero schooling",
            kind: "value",
            expr: "w0",
            message:
              "w0 should be the first column of r(table) after margins, at(educ12=(-12 -4 7) female=0).",
          },
          {
            id: "w8",
            label: "w8 is the men's line at 8 years",
            kind: "value",
            expr: "w8",
            message:
              "w8 should be the second column of r(table). Eight years of schooling is educ12 = -4.",
          },
          {
            id: "w19",
            label: "w19 is the men's line at 19 years",
            kind: "value",
            expr: "w19",
            message:
              "w19 should be the third column of r(table). Nineteen years of schooling is educ12 = 7.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The uncentered model's constant, −6.40, reappears as w0. Which reading of it is right?",
          answers: [
            "It is where the men's line meets zero schooling, eight years below the least-schooled worker. It pins the line in place and describes nobody; the line is worth reading between 8 and 19 years, where it runs from about $9.78 to $32.04.",
            "A man with no schooling would earn −$6.40 an hour, which shows the model is wrong.",
            "Men earn $6.40 an hour less than women on average.",
            "The lowest wage in the data is −$6.40.",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "No one in the data has fewer than 8 years of schooling, so the model makes no claim about zero. A straight line can fit well between 8 and 19 years and still pass below zero far outside that range.",
            "The constant is the men's predicted wage at zero schooling, not a difference between groups. The gap between groups is the female coefficient, read at a stated level of schooling.",
            "The lowest wage in the data is $4.81. The constant is a point on a fitted line, not an observation.",
          ],
          feedback:
            "A negative wage at zero schooling is an extrapolation, and its standard error, 2.5 against 0.9 at 8 years, says so. Report the line where the data are.",
        },
        hints: [
          "In the centered model, schooling s corresponds to educ12 = s − 12.",
          "margins, at(educ12=(-12 -4 7) female=0), then w0, w8 and w19 are el(r(table), 1, 1), el(r(table), 1, 2) and el(r(table), 1, 3).",
        ],
        solution: `margins, at(educ12=(-12 -4 7) female=0)
scalar w0 = el(r(table), 1, 1)
scalar w8 = el(r(table), 1, 2)
scalar w19 = el(r(table), 1, 3)`,
        explanation:
          "The men's line runs from $9.78 at 8 years to $32.04 at 19, inside the data. Carried on to zero years it reaches −$6.40, which is the uncentered constant: a number the line needs to be written down, not a prediction about anyone. Its standard error, 2.47, is nearly three times the one at 8 years, the data's own warning that the line is being read where there are no observations.",
      },
    ],
    takeaway:
      "With an interaction, each group's slope is a sum of coefficients and a main effect is the gap where the other variable is zero, so choose that point by centering before reading it. Among these fictional workers the gap at 12 years is about −$2.22 an hour and the two schooling slopes (2.02 and 1.81 dollars a year) cannot be told apart (p = 0.47); the data license nothing about wages at zero schooling, which no one in them has.",
  },
  {
    id: "interp-logit-odds-probabilities",
    set: "interpretation",
    title: "Odds, probabilities and where a marginal effect is measured",
    level: "Advanced",
    minutes: 40,
    dataset: "schools",
    skills: [
      "logit",
      "odds ratios",
      "odds to probability",
      "average marginal effects",
      "margins, dydx() at()",
    ],
    brief: [
      "The fictional schools file records test scores before and after a tutoring program for 480 pupils in 24 schools. Call a post-test score of 60 or more a pass; about a third of pupils pass. A logit of passing on the pre-test score and the program reports its coefficients in log odds, which almost no reader can use directly. The same fit can be stated as odds ratios, as predicted probabilities or as marginal effects on the probability, and each answers a different question.",
      "Between these scales lies one well-worn slip, multiplying a probability by an odds ratio, and one fact the linear probability model hides: on the probability scale, the effect of a regressor depends on where it is evaluated, because the slope of the logistic curve is b·p·(1 − p). You will meet both. The data are synthetic. The program was assigned to whole schools, so standard errors that treat pupils as independent are too small; this problem reads point estimates and leaves inference to the research-design problems.",
    ],
    starter: `* Odds, probabilities and marginal effects
sysuse schools, clear

* Part a: a logit for passing
gen pass = posttest >= ____
logit pass pretest i.treated
scalar b_pre = _b[pretest]
scalar b_tr = _b[____]

* Part b: odds ratios, and a probability for a treated pupil
logit, or
scalar or_tr = exp(b_tr)
margins, at(treated=0 pretest=60)
scalar p0 = el(r(table), 1, 1)
scalar odds0 = p0/(1 - p0)
scalar p1_hand = ____
margins, at(treated=1 pretest=60)
scalar p1_margins = el(r(table), 1, 1)

* Part c: the average marginal effect and two conditional ones
margins, dydx(pretest)
scalar ame_pre = el(r(table), 1, 1)
margins, dydx(pretest) at(pretest=(40 58) treated=____)
scalar me40 = el(r(table), 1, 1)
scalar me58 = el(r(table), 1, 2)

* Part d: why they differ
margins, at(pretest=(40 58) treated=0)
scalar p40 = el(r(table), 1, 1)
scalar p58 = el(r(table), 1, 2)
scalar me58_hand = ____
`,
    parts: [
      {
        id: "a",
        title: "A logit for passing",
        prompt:
          "Create pass, equal to 1 when posttest is 60 or more, and fit a logit of pass on pretest and i.treated. Save the two coefficients as b_pre and b_tr.",
        checks: [
          {
            id: "pass",
            label: "pass marks post-test scores of 60 or more",
            kind: "count",
            if: "pass == 1",
            message:
              "pass should be 1 when posttest >= 60 and 0 otherwise: gen pass = posttest >= 60. Check the threshold and that it includes 60.",
          },
          {
            id: "b_pre",
            label: "b_pre is the logit coefficient on pretest",
            kind: "value",
            expr: "b_pre",
            tol: 1e-5,
            message:
              "b_pre should be _b[pretest] from logit pass pretest i.treated.",
          },
          {
            id: "b_tr",
            label: "b_tr is the logit coefficient on the program",
            kind: "value",
            expr: "b_tr",
            tol: 1e-5,
            message:
              "b_tr should be _b[1.treated] from logit pass pretest i.treated. With i.treated, the coefficient is named 1.treated.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The coefficient on 1.treated is about 0.41. Which reading is right?",
          answers: [
            "Among pupils with the same pre-test score, the program goes with log odds of passing 0.41 higher, which is odds about 1.5 times as large.",
            "The program raises the probability of passing by 0.41.",
            "The program raises the probability of passing by 41 percent.",
            "The program raises the odds of passing by 0.41.",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "A logit coefficient is a change in log odds. How much the probability moves depends on where a pupil starts; part b works it out at one pre-test score.",
            "That reads the log odds as a percent change in probability. Neither the scale nor the base is right: the probability change depends on the starting probability.",
            "0.41 is added to the log odds, so the odds are multiplied by exp(0.41) = 1.50, which is 50 percent higher odds. Odds are not raised by 0.41.",
          ],
          feedback:
            "Log odds up by 0.41, odds multiplied by exp(0.41) = 1.50. Neither statement is about the probability yet.",
        },
        hints: [
          "A comparison like posttest >= 60 is 1 when true and 0 when false, so gen can build the indicator in one line.",
          "gen pass = posttest >= 60, then logit pass pretest i.treated, scalar b_pre = _b[pretest], scalar b_tr = _b[1.treated].",
        ],
        solution: `sysuse schools, clear
gen pass = posttest >= 60
logit pass pretest i.treated
scalar b_pre = _b[pretest]
scalar b_tr = _b[1.treated]`,
        explanation:
          "The indicator marks 163 of the 480 pupils as passing. The logit models the log odds of passing as a straight line in the regressors: −10.71 + 0.185·pretest + 0.408·treated. Each coefficient is a change in log odds, so 0.185 per pre-test point and 0.408 for the program. On that scale the effects are constant; on the probability scale, which is what most questions are about, they are not.",
      },
      {
        id: "b",
        title: "From an odds ratio to a probability",
        prompt:
          "Replay the logit as odds ratios and save the program's odds ratio as or_tr. Use margins to get the predicted probability of passing for an untreated pupil with a pre-test of 60 (p0). Compute by hand the probability for a treated pupil with the same pre-test (p1_hand): convert p0 to odds, multiply by the odds ratio, convert back. Then confirm it with margins (p1_margins).",
        checks: [
          {
            id: "or",
            label: "or_tr is the program's odds ratio",
            kind: "value",
            expr: "or_tr",
            tol: 1e-5,
            message: "or_tr should be exp(b_tr), the odds ratio for 1.treated.",
          },
          {
            id: "p0",
            label: "p0 is the untreated probability at pre-test 60",
            kind: "value",
            expr: "p0",
            tol: 1e-5,
            message:
              "p0 should be el(r(table), 1, 1) after margins, at(treated=0 pretest=60), run with the logit in memory.",
          },
          {
            id: "p1",
            label: "p1_hand is the treated probability, computed by hand",
            kind: "value",
            expr: "p1_hand",
            tol: 1e-5,
            message:
              "p1_hand should be odds0*or_tr/(1 + odds0*or_tr): the untreated odds times the odds ratio, turned back into a probability with odds/(1 + odds).",
          },
          {
            id: "agree",
            label: "The hand calculation matches margins",
            kind: "value",
            expr: "abs(p1_hand - p1_margins)",
            equals: 0,
            tol: 1e-6,
            message:
              "p1_margins should be el(r(table), 1, 1) after margins, at(treated=1 pretest=60), and it should equal p1_hand. If they differ, check the odds-to-probability step.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "An untreated pupil with a pre-test of 60 passes with probability about 0.595, and the program's odds ratio is about 1.50. Before you compute it: is a treated pupil's probability equal to 0.595 × 1.50 = 0.895, less than that, or more?",
          answers: [
            "Equal: an odds ratio multiplies the probability",
            "Less than 0.895",
            "More than 0.895",
          ],
          correct: 1,
          reveal:
            "An odds ratio multiplies the odds, p/(1 − p), not the probability. The odds 0.595/0.405 = 1.47 become 2.21, which is a probability of 2.21/3.21 = 0.689, well short of 0.895. At a pre-test of 70, where the untreated probability is 0.90, the same slip would give 1.36, a probability above one, which is how the mistake usually gives itself away.",
        },
        question: {
          kind: "number",
          prompt:
            "What is the predicted probability of passing for a treated pupil with a pre-test of 60? Give three decimals.",
          expr: "p1_hand",
          decimals: 3,
          mistakes: [
            {
              expr: "p0*or_tr",
              message:
                "That multiplies a probability by an odds ratio. The odds ratio multiplies the odds, p/(1 − p); convert p0 to odds, multiply, then convert back with odds/(1 + odds).",
            },
            {
              expr: "odds0*or_tr",
              message:
                "Those are the treated pupil's odds, not the probability. Convert back with odds/(1 + odds).",
            },
            {
              expr: "p0",
              message:
                "That is the untreated pupil's probability. Apply the program's odds ratio to its odds.",
            },
          ],
          feedback:
            "0.689: the program moves this pupil's chance of passing from 0.595 to 0.689, about 9 percentage points, at these odds.",
        },
        hints: [
          "logit, or replays the last logit with odds ratios. The odds of a probability p are p/(1 − p), and a probability from odds o is o/(1 + o).",
          "odds0 is already in the starter. The treated odds are odds0*or_tr.",
          "scalar p1_hand = odds0*or_tr/(1 + odds0*or_tr)",
        ],
        solution: `logit, or
scalar or_tr = exp(b_tr)
margins, at(treated=0 pretest=60)
scalar p0 = el(r(table), 1, 1)
scalar odds0 = p0/(1 - p0)
scalar p1_hand = odds0*or_tr/(1 + odds0*or_tr)
margins, at(treated=1 pretest=60)
scalar p1_margins = el(r(table), 1, 1)`,
        explanation:
          "The odds ratio, 1.50, is the same for every pupil, which is what makes it a convenient summary. What it does to the probability is not: at a pre-test of 60 the program moves the probability from 0.595 to 0.689, about 9 points, while at 40, where passing is rare, it moves it by less than 2 points. The constant in the odds-ratio table, 0.0000223, is the odds of passing for an untreated pupil with a pre-test of zero, another number from outside the data.",
      },
      {
        id: "c",
        title: "Average and conditional marginal effects",
        prompt:
          "Estimate the average marginal effect of pretest on the probability of passing (ame_pre). Then estimate the marginal effect of pretest for an untreated pupil at pre-test scores of 40 and 58 (me40 and me58).",
        checks: [
          {
            id: "ame",
            label: "ame_pre is the average marginal effect of pretest",
            kind: "value",
            expr: "ame_pre",
            tol: 1e-6,
            message:
              "ame_pre should be el(r(table), 1, 1) after margins, dydx(pretest), with the logit in memory and no at() option.",
          },
          {
            id: "me40",
            label: "me40 is the effect at a pre-test of 40, untreated",
            kind: "value",
            expr: "me40",
            tol: 1e-6,
            message:
              "me40 should be the first column of r(table) after margins, dydx(pretest) at(pretest=(40 58) treated=0).",
          },
          {
            id: "me58",
            label: "me58 is the effect at a pre-test of 58, untreated",
            kind: "value",
            expr: "me58",
            tol: 1e-6,
            message:
              "me58 should be the second column of r(table) after margins, dydx(pretest) at(pretest=(40 58) treated=0).",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "Before you run margins: order the three effects of one more pre-test point on the probability of passing, from largest to smallest.",
          answers: [
            "At 58, then the average, then at 40",
            "At 40, then the average, then at 58",
            "The average, then at 58, then at 40",
            "All three are equal, since the logit coefficient is the same everywhere",
          ],
          correct: 0,
          reveal:
            "The effect on the probability is b·p·(1 − p), largest where p is near one half. An untreated pupil at 58 passes with probability about 0.50, so the effect there, 0.046, is close to its ceiling of b/4. At 40, p is about 0.035 and the effect is 0.006. The average, 0.026, mixes pupils from both ends of the curve.",
        },
        question: {
          kind: "choice",
          prompt:
            "The district asks how much one more pre-test point changes the chance of passing for an untreated pupil near the pass line, with a pre-test of about 58. Which number answers it, and why?",
          answers: [
            "me58, about 0.046: a marginal effect evaluated at the pupil the question is about.",
            "ame_pre, about 0.026: the average marginal effect summarizes the whole sample.",
            "b_pre, about 0.185: the coefficient is the effect of pretest.",
            "The odds ratio, about 1.20: each point raises the chance of passing by 20 percent.",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The average is the right answer to a question about the whole sample. This question names a pupil near the pass line, where the effect is almost twice the average.",
            "0.185 is a change in log odds per point. On the probability scale it has to be multiplied by p(1 − p), which is at most one quarter.",
            "The odds ratio multiplies the odds by 1.20 per point. It is not a change in the probability, and a 20 percent rise in odds is not a 20 percent rise in the chance of passing.",
          ],
          feedback:
            "A question about a particular kind of pupil needs the effect evaluated there. The average marginal effect answers a different, equally legitimate question about the sample as a whole.",
        },
        hints: [
          "margins, dydx(pretest) averages the derivative over all 480 pupils as they are.",
          "Add at(pretest=(40 58) treated=0) to evaluate it at two pre-test scores for an untreated pupil; the two effects are the two columns of r(table).",
        ],
        solution: `margins, dydx(pretest)
scalar ame_pre = el(r(table), 1, 1)
margins, dydx(pretest) at(pretest=(40 58) treated=0)
scalar me40 = el(r(table), 1, 1)
scalar me58 = el(r(table), 1, 2)`,
        explanation:
          "A linear probability model would report one slope for pretest, but the logit reports a curve, and its slope on the probability scale is 0.006 per point at 40, 0.046 at 58 and 0.026 on average over the sample. None of them is wrong; they answer different questions, and a report has to say which pupil or which population a marginal effect is for. Holding treated at 0 fixes the pupil completely, which part d uses.",
      },
      {
        id: "d",
        title: "Why the effects differ",
        prompt:
          "Predict the probability of passing for an untreated pupil at pre-test scores of 40 and 58 (p40 and p58). Then reproduce the marginal effect at 58 by hand as b_pre*p58*(1 - p58) and save it as me58_hand.",
        checks: [
          {
            id: "p40",
            label: "p40 is the untreated probability at 40",
            kind: "value",
            expr: "p40",
            tol: 1e-6,
            message:
              "p40 should be the first column of r(table) after margins, at(pretest=(40 58) treated=0).",
          },
          {
            id: "p58",
            label: "p58 is the untreated probability at 58",
            kind: "value",
            expr: "p58",
            tol: 1e-6,
            message:
              "p58 should be the second column of r(table) after margins, at(pretest=(40 58) treated=0).",
          },
          {
            id: "hand",
            label: "me58_hand reproduces the marginal effect at 58",
            kind: "value",
            expr: "abs(me58_hand - me58)",
            equals: 0,
            tol: 1e-6,
            message:
              "me58_hand should be b_pre*p58*(1 - p58), the slope of the logistic curve at p58. It should equal me58 from part c.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many times larger is the marginal effect of pretest at 58 than at 40, for an untreated pupil? Give one decimal.",
          expr: "me58/me40",
          decimals: 1,
          mistakes: [
            {
              value: 1,
              message:
                "That would be true in a linear probability model, where the slope is the same everywhere. In a logit the slope on the probability scale is b·p·(1 − p), which changes with p.",
            },
            {
              expr: "p58/p40",
              message:
                "That is the ratio of the two probabilities. The marginal effects are in the ratio of p(1 − p), not of p, because the effect also shrinks as p approaches one.",
            },
          ],
          feedback:
            "About 7.4 times: p(1 − p) is 0.250 at 58 and 0.034 at 40. The logit coefficient is the same at both scores; the curve's slope is not.",
        },
        hints: [
          "margins, at(pretest=(40 58) treated=0) without dydx() gives the two predicted probabilities.",
          "scalar me58_hand = b_pre*p58*(1 - p58). The ratio of effects is me58/me40.",
        ],
        solution: `margins, at(pretest=(40 58) treated=0)
scalar p40 = el(r(table), 1, 1)
scalar p58 = el(r(table), 1, 2)
scalar me58_hand = b_pre*p58*(1 - p58)`,
        explanation:
          "The derivative of the logistic probability with respect to a regressor is b·p·(1 − p), and the hand calculation reproduces margins to every digit. p(1 − p) peaks at one quarter when p is one half, so no pre-test point can move the probability by more than b/4 = 0.046, and the effect fades toward both tails. This is why a logit marginal effect needs a stated evaluation point, and why an average marginal effect depends on where the sample's pupils sit on the curve.",
      },
    ],
    takeaway:
      "A logit coefficient is a change in log odds and its exponential is a ratio of odds; neither is a change in probability, and multiplying a probability by an odds ratio is wrong. The change in probability is b·p·(1 − p), at most b/4, so report it at stated values or averaged over a stated sample, and say which. These synthetic data license a description of how passing varies with the pre-test score; they do not license an inference about the program from standard errors that ignore assignment by school.",
  },
];
