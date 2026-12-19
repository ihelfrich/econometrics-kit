// Console problems: regression and inference. See ../schema.js for the shape
// of a problem. Every problem uses the fictional labor survey, whose
// construction is described in src/console-datasets.js.
export const REGRESSION_PROBLEMS = [
  {
    id: "wage-equation-experience",
    set: "regression",
    title: "A wage equation with a quadratic in experience",
    level: "Intermediate",
    minutes: 35,
    dataset: "labor",
    skills: [
      "log-level coefficients",
      "factor-variable quadratics",
      "nlcom",
      "lincom",
      "r(table)",
      "e(sample)",
    ],
    brief: [
      "A labor economist has a simulated survey of 600 fictional workers and wants a descriptive wage equation: how log hourly wages vary with schooling, experience, sex and union membership. Experience is expected to raise wages quickly at first and more slowly later, so the equation needs a quadratic. Fourteen workers did not report a wage, so the estimation sample is smaller than the file.",
      "The data are synthetic, and the questions concern what the estimates mean, not what they say about any real labor market. Run your do-file in the editor, then check each part. Use robust standard errors throughout.",
    ],
    starter: `* A wage equation for 600 fictional workers
sysuse labor, clear

* Part a: log wage on schooling, experience, sex and union membership
gen lwage = ____(wage)
regress lwage education experience female union, vce(____)

* Part b: let the return to experience change with experience
regress lwage education c.experience##c.____ female union, vce(robust)

* Part c: the experience at which the profile peaks
nlcom -_b[____]/(2*_b[c.experience#c.experience])

* Part d: keep the estimate and its interval, then count workers past the peak
matrix T = r(table)
scalar tp = T[1, 1]
scalar tp_lo = T[____, 1]
scalar tp_hi = T[____, 1]
count if experience > tp & ____

* Part e: the marginal return to the 20th year of experience
lincom experience + 2*20*____
`,
    parts: [
      {
        id: "a",
        title: "Log wage and a percentage reading",
        prompt:
          "Generate lwage as the natural log of the wage and regress it on education, experience, female and union with robust standard errors. Read the education coefficient as a percentage change in the wage.",
        checks: [
          {
            id: "lwage",
            label: "lwage exists",
            kind: "variable",
            name: "lwage",
            message:
              "Create the outcome with gen lwage = ln(wage). Stata's natural log is ln(), and log() means the same.",
          },
          {
            id: "depvar",
            label: "The outcome is lwage",
            kind: "text",
            expr: "e(depvar)",
            equals: "lwage",
            message:
              "The dependent variable should be lwage, not wage. Put lwage first in the regress command.",
          },
          {
            id: "robust",
            label: "Standard errors are robust",
            kind: "text",
            expr: "e(vcetype)",
            equals: "Robust",
            message:
              "Add vce(robust) after the comma so that the standard errors do not assume a constant error variance.",
          },
          {
            id: "schooling",
            label: "The education coefficient matches the specification",
            kind: "value",
            expr: "_b[education]",
            message:
              "The education coefficient differs from lwage regressed on education, experience, female and union. Check the variable list.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "Use 100 times the coefficient as the approximate percentage change in the wage for one more year of schooling. What is it, to one decimal?",
          expr: "100*_b[education]",
          decimals: 1,
          mistakes: [
            {
              expr: "100*(exp(_b[education])-1)",
              message:
                "That is the exact percentage change implied by the coefficient, 100*(exp(b)-1). It is the better number when a coefficient is this large, but the question asks for the approximation 100*b.",
            },
            {
              expr: "_b[education]",
              message:
                "That is the coefficient itself, which is a change in log points. Multiply by 100 to read it as a percentage.",
            },
          ],
          feedback:
            "About 10.8 percent for each additional year, holding experience, sex and union membership fixed. The exact change is 100*(exp(b)-1), about 11.4 percent, and the gap between the two grows with the size of the coefficient.",
        },
        predict: {
          kind: "number",
          prompt:
            "Before you run the model, guess: by about what percent is the hourly wage higher for each extra year of schooling, holding experience, sex and union membership fixed?",
          expr: "100*_b[education]",
          decimals: 1,
          unit: "%",
          reveal:
            "Here a year of schooling goes with a wage about a tenth higher. Because the outcome is ln(wage), 100 times the coefficient is approximately a percent change in the wage, whatever the wage level; the same regression on the wage in dollars would report dollars per hour, a number tied to the wage scale. The approximation drifts as coefficients grow, and the exact change is 100 × (exp(b) − 1).",
        },
        hints: [
          "The outcome goes first: regress lwage, then the four predictors. Robust standard errors are an option after a comma.",
          "gen lwage = ln(wage), then regress lwage education experience female union, vce(robust).",
          "A coefficient of 0.1 in a log-level regression is 10 log points. The percentage approximation multiplies it by 100.",
        ],
        solution:
          "sysuse labor, clear\ngen lwage = ln(wage)\nregress lwage education experience female union, vce(robust)",
        explanation:
          "A log wage turns a constant percentage difference into a constant additive one, which is why the schooling coefficient reads as a percentage. The reading is exact for small changes in log points only: a coefficient of 0.108 means a log-wage difference of 0.108 per year, which is an exp(0.108)-1 change in the wage itself. Fourteen workers have no wage, so lwage is missing for them and the regression reports 586 observations, not 600. Nothing here says that schooling causes wages to rise: the coefficient compares workers who differ in schooling and are alike in the other listed variables.",
      },
      {
        id: "b",
        title: "A quadratic in experience",
        prompt:
          "Refit the model with experience entering as a quadratic, using factor-variable notation so that Stata knows the two terms belong together. Keep robust standard errors.",
        checks: [
          {
            id: "quad",
            label: "The squared experience coefficient is estimated",
            kind: "value",
            expr: "_b[c.experience#c.experience]",
            message:
              "The model needs c.experience##c.experience, which enters experience and its square. Writing c.experience alone adds only the linear term.",
          },
          {
            id: "n",
            label: "The model used the 586 workers with a wage",
            kind: "value",
            expr: "e(N)",
            message:
              "The sample should be every worker with a wage. Do not drop rows or replace missing wages before fitting.",
          },
          {
            id: "r2",
            label: "R-squared matches the specification",
            kind: "value",
            expr: "e(r2)",
            message:
              "R-squared differs from lwage on education, the experience quadratic, female and union. Check that all of them are in the model.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The model now has a coefficient of about 0.033 on experience and about -0.0007 on its square. What does the 0.033 measure?",
          answers: [
            "The slope of log wage in experience at zero years of experience",
            "The average return to a year of experience across the sample",
            "The return to experience for a worker with average experience",
            "The return to experience holding experience squared fixed",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "With a quadratic the slope changes along the profile, so no single coefficient is the average. The average slope is b1 + 2*b2*(mean experience).",
            "The slope at the mean is b1 + 2*b2*(mean experience), which uses both coefficients. The linear coefficient alone is the slope where experience equals zero.",
            "Experience squared cannot be held fixed while experience changes. That is why factor-variable notation, which links the two terms, is the safer way to write it.",
          ],
          feedback:
            "The derivative of b1*x + b2*x^2 is b1 + 2*b2*x, which equals b1 at x = 0. The linear coefficient is a slope at one point, not a summary of the profile.",
        },
        hints: [
          "c.experience##c.experience interacts a continuous variable with itself, which produces the square.",
          "regress lwage education c.experience##c.experience female union, vce(robust)",
        ],
        solution:
          "regress lwage education c.experience##c.experience female union, vce(robust)",
        explanation:
          "Writing the square with factor-variable notation lets later commands recognize that experience and its square move together. Margins and lincom then differentiate correctly, and a hand-built exp2 variable would require every later formula to be written out. The two coefficients are hard to read one at a time, since neither alone is a return to experience. The profile is a function, and the next parts evaluate it.",
      },
      {
        id: "c",
        title: "The turning point with nlcom",
        prompt:
          "Wages in a concave profile peak where the slope is zero, at experience = -b1/(2*b2). Estimate that value and its standard error with nlcom.",
        checks: [
          {
            id: "estimate",
            label: "nlcom estimated the turning point",
            kind: "value",
            expr: "r(table)[1, 1]",
            message:
              "r(table)[1,1] should hold -b1/(2*b2). Pass nlcom the expression -_b[experience]/(2*_b[c.experience#c.experience]), including the 2.",
          },
          {
            id: "se",
            label: "The delta-method standard error is stored",
            kind: "value",
            expr: "r(table)[2, 1]",
            message:
              "The standard error should come from nlcom, which applies the delta method to the whole ratio. Check that the model behind it uses vce(robust).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "At how many years of experience does the estimated log-wage profile peak? Give one decimal.",
          expr: "r(table)[1, 1]",
          decimals: 1,
          mistakes: [
            {
              expr: "-_b[experience]/_b[c.experience#c.experience]",
              message:
                "That omits the 2. The slope is b1 + 2*b2*x, so it is zero at x = -b1/(2*b2), half of -b1/b2.",
            },
          ],
          feedback:
            "The profile peaks at about 25 years. The standard error is about 2.1 years, which nlcom obtains from the delta method: the ratio is nonlinear in the coefficients, so its variance is not a simple combination of theirs.",
        },
        hints: [
          "Set the derivative b1 + 2*b2*x equal to zero and solve for x.",
          "nlcom takes an expression in the coefficients: nlcom -_b[experience]/(2*_b[c.experience#c.experience]).",
        ],
        solution: "nlcom -_b[experience]/(2*_b[c.experience#c.experience])",
        explanation:
          "A ratio of two estimated coefficients has no exact finite-sample distribution, and its standard error depends on both coefficients' variances and their covariance. nlcom linearizes the ratio around the estimates and uses the model's variance matrix, here the robust one. The point estimate does not depend on the variance option, but the standard error does.",
      },
      {
        id: "d",
        title: "An interval and the workers beyond the peak",
        prompt:
          "Store the turning point, its lower and upper 95 percent limits from nlcom's r(table) as scalars tp, tp_lo and tp_hi, then count the workers in the estimation sample whose experience is above tp. Restrict the count with e(sample).",
        checks: [
          {
            id: "tp",
            label: "Scalar tp holds the turning point",
            kind: "value",
            expr: "tp",
            message:
              "Store the first entry of r(table) in scalar tp. Copy r(table) into a matrix first, because later commands replace r().",
          },
          {
            id: "lo",
            label: "Scalar tp_lo holds the lower limit",
            kind: "value",
            expr: "tp_lo",
            message:
              "The rows of r(table) are b, se, t, pvalue, ll, ul, df, crit and eform. The lower limit is row 5.",
          },
          {
            id: "hi",
            label: "Scalar tp_hi holds the upper limit",
            kind: "value",
            expr: "tp_hi",
            message: "The upper limit is row 6 of r(table), in column 1.",
          },
          {
            id: "count",
            label: "r(N) counts workers past the peak in the estimation sample",
            kind: "value",
            expr: "r(N)",
            message:
              "Run count if experience > tp & e(sample). Without e(sample) the count includes workers who were not in the regression.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many workers in the estimation sample have more years of experience than the estimated turning point?",
          expr: "r(N)",
          decimals: 0,
          mistakes: [
            {
              value: 152,
              message:
                "152 counts all 600 workers. Three of them are among the 14 without a wage, so they were not in the regression. Add & e(sample) to the condition.",
            },
          ],
          feedback:
            "149 of the 586 workers have experience above 25 years. The estimated profile is decreasing for them, which is the part of the curve that rests on the quadratic form as much as on the data.",
        },
        hints: [
          "After nlcom, r(table) holds a 9-row matrix with one column. matrix T = r(table) keeps a copy.",
          "scalar tp_lo = T[5, 1] and scalar tp_hi = T[6, 1].",
          "count if experience > tp & e(sample)",
        ],
        solution:
          "matrix T = r(table)\nscalar tp = T[1, 1]\nscalar tp_lo = T[5, 1]\nscalar tp_hi = T[6, 1]\ncount if experience > tp & e(sample)",
        explanation:
          "The interval runs from about 20.9 to 29.1 years, so the data place the peak within a range of roughly eight years and the point estimate should not be read as exact. Roughly a quarter of the sample lies beyond it. e(sample) marks the rows the last estimation used. The last estimation here is the regression, since nlcom does not replace it, so the count refers to the same workers whose wages shaped the curve.",
      },
      {
        id: "e",
        title: "The return to experience at 20 years",
        prompt:
          "The slope of the profile at x years is b1 + 2*b2*x. Estimate it at 20 years of experience with lincom, writing the squared term as c.experience#c.experience.",
        checks: [
          {
            id: "estimate",
            label: "lincom estimated the slope at 20 years",
            kind: "value",
            expr: "r(estimate)",
            message:
              "The combination is experience + 40*c.experience#c.experience, that is b1 + 2*20*b2. Check the multiplier on the squared term.",
          },
          {
            id: "se",
            label: "The standard error is the model's own",
            kind: "value",
            expr: "r(se)",
            message:
              "lincom takes its variance from the last model. Refit with vce(robust) if the standard error differs.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "In percent per year, what is the estimated marginal return to experience for a worker with 20 years? Multiply r(estimate) by 100 and give two decimals.",
          expr: "100*r(estimate)",
          decimals: 2,
          mistakes: [
            {
              expr: "100*_b[experience]",
              message:
                "That is the slope at zero years, the linear coefficient alone. At 20 years the squared term pulls it down, by 2*b2*20.",
            },
          ],
          feedback:
            "About 0.66 percent per additional year, with a 95 percent interval from 0.34 to 0.99. The same profile gives about 3.3 percent at the start of a career and 2.6 percent at five years, so the return declines steadily and reaches zero near 25 years.",
        },
        hints: [
          "The derivative at x = 20 is b1 + 40*b2.",
          "lincom experience + 40*c.experience#c.experience, or experience + 2*20*c.experience#c.experience.",
        ],
        solution: "lincom experience + 2*20*c.experience#c.experience",
        explanation:
          "A linear combination of coefficients has an exact standard error from the model's variance matrix, with no linearisation needed. That is why lincom, unlike nlcom, gives a t statistic with the model's residual degrees of freedom. The positive estimate at 20 years agrees with a turning point near 25. The return is positive and distinguishable from zero at 20 years, though small, and the same function reaches zero at the peak.",
      },
    ],
    takeaway:
      "A quadratic's coefficients are not returns. Evaluate the derivative where you care about it, with lincom when the target is linear in the coefficients and nlcom when it is not, and report the interval, not only the point.",
  },
  {
    id: "wage-gaps-interactions",
    set: "regression",
    title: "Wage gaps, regions and an interaction",
    level: "Intermediate",
    minutes: 35,
    dataset: "labor",
    skills: [
      "factor variables",
      "interactions",
      "lincom",
      "testparm",
      "margins",
      "reading coefficients",
    ],
    brief: [
      "A staff analyst wants to describe wage differences in a simulated survey of 600 fictional workers: by region, by sex, by union membership, and by sex and union membership together. The region variable holds text, so it must be encoded before Stata can treat it as a set of categories.",
      "Most of the work in this problem is reading: which coefficient answers which question. Run your do-file, then check each part. The data are synthetic, so the estimates describe the simulated survey and nothing about real workers.",
    ],
    starter: `* Wage gaps in a fictional labor survey
sysuse labor, clear
gen lwage = ln(wage)
encode region, gen(reg)

* Part a: region dummies and a female-by-union interaction
regress lwage education experience i.____ i.female##i.____, vce(robust)

* Part b: the female wage gap among union members
lincom 1.female + ____

* Part c: are the region differences jointly zero?
testparm ____

* Part d: predicted log wages in the four sex-by-union cells
margins ____#union

* Part e: does the return to schooling differ by sex?
regress lwage c.education##i.female experience union, vce(robust)
margins, dydx(____) at(female=(0 1))
`,
    parts: [
      {
        id: "a",
        title: "Region dummies and an interaction",
        prompt:
          "Regress lwage on education, experience, region (as factor dummies of the encoded variable reg) and the full interaction of female and union, using i.female##i.union. Use robust standard errors.",
        checks: [
          {
            id: "n",
            label: "The model used the 586 workers with a wage",
            kind: "value",
            expr: "e(N)",
            message:
              "The sample should be every worker with a wage. Do not drop rows before fitting.",
          },
          {
            id: "robust",
            label: "Standard errors are robust",
            kind: "text",
            expr: "e(vcetype)",
            equals: "Robust",
            message: "Add vce(robust) after the comma.",
          },
          {
            id: "gap",
            label: "The female coefficient matches the specification",
            kind: "value",
            expr: "_b[1.female]",
            message:
              "The female coefficient differs from the model with i.female##i.union. Write both variables with the i. prefix so that Stata builds the interaction.",
          },
          {
            id: "interaction",
            label: "The interaction coefficient is estimated",
            kind: "value",
            expr: "_b[1.female#1.union]",
            message:
              "The interaction term 1.female#1.union is missing. Use i.female##i.union, which includes both main effects and the interaction.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Holding education, experience and region fixed, which coefficient is the wage gap between women and men who are not union members?",
          answers: [
            "1.female",
            "1.female#1.union",
            "1.union",
            "1.female plus 1.female#1.union",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The interaction is the difference between two gaps: how much larger or smaller the female gap is among union members than among non-members. It is not a gap by itself.",
            "That is the union premium for men, the comparison of union and non-union men.",
            "That sum is the gap among union members, where both the female main effect and the interaction apply. Non-members have union = 0, so the interaction drops out.",
          ],
          feedback:
            "When union equals zero, every term containing union is zero, so the female coefficient is the whole gap for non-members. The interaction adds to it only for union members.",
        },
        hints: [
          "reg is the encoded region variable. i.reg turns it into dummies with the first category as the base.",
          "i.female##i.union includes female, union and their product.",
          "regress lwage education experience i.reg i.female##i.union, vce(robust)",
        ],
        solution:
          "sysuse labor, clear\ngen lwage = ln(wage)\nencode region, gen(reg)\nregress lwage education experience i.reg i.female##i.union, vce(robust)",
        explanation:
          "The ## operator is shorthand for both main effects and the interaction, so the female coefficient is a gap at union = 0 and the union coefficient is a premium at female = 0. Every coefficient involved in an interaction is conditional on the other variable being zero, which is why the model cannot be read one row at a time. The reference region is East, the first value in alphabetical order, because encode numbers text values alphabetically.",
      },
      {
        id: "b",
        title: "A gap that depends on union status",
        prompt:
          "Use lincom to estimate the female wage gap among union members, which adds the female main effect to the interaction coefficient.",
        checks: [
          {
            id: "estimate",
            label: "lincom estimated the gap among union members",
            kind: "value",
            expr: "r(estimate)",
            message:
              "The gap among union members is 1.female + 1.female#1.union. Check that both terms are in the lincom expression.",
          },
          {
            id: "se",
            label: "The standard error accounts for both coefficients",
            kind: "value",
            expr: "r(se)",
            message:
              "The standard error should come from lincom, not from adding the two coefficients' standard errors. Use lincom 1.female + 1.female#1.union.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the estimated female wage gap, in log points, among union members? Give three decimals.",
          expr: "r(estimate)",
          decimals: 3,
          mistakes: [
            {
              expr: "_b[1.female]",
              message:
                "That is the gap among workers who are not in a union. The question asks about union members, so the interaction coefficient must be added.",
            },
            {
              expr: "_b[1.female#1.union]",
              message:
                "That is the difference between the union and non-union gaps, not the union gap itself. Add the female main effect.",
            },
          ],
          feedback:
            "About -0.139 log points among union members, against -0.082 among non-members. The sum has its own standard error, 0.044, which uses the covariance of the two coefficients.",
        },
        hints: [
          "For union members, union equals 1, so both female terms apply.",
          "lincom 1.female + 1.female#1.union",
        ],
        solution: "lincom 1.female + 1.female#1.union",
        explanation:
          "The interaction coefficient is estimated imprecisely: its robust standard error is nearly as large as the estimate itself, so the data cannot say with confidence that the union gap differs from the non-union gap. The gap among union members is estimated more precisely than the interaction alone, and lincom is the correct tool: it combines the coefficients and their covariance. Adding the two printed standard errors would be wrong.",
      },
      {
        id: "c",
        title: "A joint test of the region dummies",
        prompt:
          "Individual region dummies are tests against East, the base. Test whether all three region coefficients are jointly zero, using testparm on the factor variable.",
        checks: [
          {
            id: "f",
            label: "r(F) is the joint F statistic",
            kind: "value",
            expr: "r(F)",
            message:
              "Run testparm i.reg right after the regression. It tests the three region dummies together and leaves the F statistic in r(F).",
          },
          {
            id: "df",
            label: "The test has three restrictions",
            kind: "value",
            expr: "r(df)",
            message:
              "r(df) should be 3, one for each non-base region. Check that i.reg, not reg, is in the testparm call.",
          },
          {
            id: "p",
            label: "r(p) is the joint p-value",
            kind: "value",
            expr: "r(p)",
            message:
              "The p-value should come from the same testparm call. Run it with the robust model from part a active.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the p-value of the joint test that all region differences are zero? Give three decimals.",
          expr: "r(p)",
          decimals: 3,
          mistakes: [
            {
              expr: "r(F)",
              message:
                "That is the F statistic. The question asks for the p-value that goes with it, labelled Prob > F.",
            },
          ],
          feedback:
            "About 0.006, so the joint test rejects at conventional levels. Only the North dummy is individually significant at 5 percent, and the joint test asks a different question: whether any of the three differs from zero at all.",
        },
        hints: [
          "testparm accepts a factor variable and tests all its dummies together.",
          "testparm i.reg",
        ],
        solution: "testparm i.reg",
        explanation:
          "The F statistic has three numerator degrees of freedom, one per region dummy, and the residual degrees of freedom of the model. A joint test does not depend on which region is the base: choosing South instead of East changes the individual coefficients and leaves the test unchanged. Individual t tests answer 'is this region different from East', which mixes the question with the choice of base.",
      },
      {
        id: "d",
        title: "Predictive margins by sex and union",
        prompt:
          "Use margins to compute the average predicted log wage in each of the four female-by-union cells, setting every other variable at its values in the sample.",
        checks: [
          {
            id: "cmd",
            label: "The regression is still the active estimate",
            kind: "text",
            expr: "e(cmd)",
            equals: "regress",
            message:
              "Run margins without the post option so that the regression stays active. Leaving it in place lets you run further margins afterwards.",
          },
          {
            id: "men",
            label: "The cell for men outside unions is in r(table)",
            kind: "value",
            expr: "r(table)[1, 1]",
            message:
              "r(table) should hold the four predictive margins from margins female#union, in the order 0 0, 0 1, 1 0 and 1 1.",
          },
          {
            id: "women",
            label: "The cell for women in unions is in r(table)",
            kind: "value",
            expr: "r(table)[1, 4]",
            message:
              "The fourth margin is female = 1 and union = 1. Check that margins female#union uses both factor variables.",
          },
          {
            id: "se",
            label: "The standard error of the first cell is stored",
            kind: "value",
            expr: "r(table)[2, 1]",
            message:
              "The standard errors come from margins' delta method and use the robust variance matrix from part a.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the average predicted log wage for women who are union members? Give three decimals.",
          expr: "r(table)[1, 4]",
          decimals: 3,
          mistakes: [
            {
              expr: "r(table)[1, 2]",
              message:
                "That is the cell for men in unions. The columns run 0 0, 0 1, 1 0, 1 1 in the order female, union, so women in unions come last.",
            },
            {
              expr: "r(table)[1, 3]",
              message:
                "That is the cell for women who are not in unions. Women in unions have female = 1 and union = 1, the last column.",
            },
          ],
          feedback:
            "About 2.888 log points, about 0.139 below union men (3.027), which is the female gap among union members from part b. The four margins hold education, experience and region at their sample values, so differences between cells are the model's adjusted gaps.",
        },
        hints: [
          "margins reports one prediction per combination of the factors you name. female#union names both.",
          "The output labels each cell with the values of female and union, in that order.",
          "margins female#union",
        ],
        solution: "margins female#union",
        explanation:
          "A predictive margin is the average of the model's predictions after setting the listed factors to each combination while leaving every other variable as it is. Differences between margins reproduce the results of part b: the last cell minus the second is the female gap among union members, and the third minus the first is the gap among non-members. Margins are in log points here because the outcome is lwage, so levels of wages need a further transformation, and the average of exp(prediction) is not exp of the average prediction.",
      },
      {
        id: "e",
        title: "Does schooling pay differently by sex?",
        prompt:
          "Refit the model with the interaction c.education##i.female, keeping experience and union as additive controls. Then use margins with dydx(education) to compute the slope of log wage in education for each sex.",
        checks: [
          {
            id: "interaction",
            label: "The education-by-female interaction is estimated",
            kind: "value",
            expr: "_b[1.female#c.education]",
            message:
              "Use c.education##i.female so that Stata treats education as continuous and female as a factor, and builds the product.",
          },
          {
            id: "slope-men",
            label: "The schooling slope for men is in r(table)",
            kind: "value",
            expr: "r(table)[1, 1]",
            message:
              "The first column of r(table) should hold the slope of lwage in education for female = 0, from margins, dydx(education) at(female=(0 1)).",
          },
          {
            id: "slope-women",
            label: "The schooling slope for women is in r(table)",
            kind: "value",
            expr: "r(table)[1, 2]",
            message:
              "The second column should hold the slope for female = 1. Pass both values to at(female=(0 1)).",
          },
          {
            id: "se",
            label: "The slope for women has its standard error",
            kind: "value",
            expr: "r(table)[2, 2]",
            message:
              "The standard error should come from a model with vce(robust).",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The interaction coefficient on education and female is about -0.001, with a robust standard error near 0.013. Which conclusion do the estimates support?",
          answers: [
            "The schooling slopes for women and men are almost the same in the sample, and the data cannot rule out modest differences in either direction",
            "Women get no return to schooling, because the interaction is not significant",
            "Men get a higher return than women, because the interaction is negative",
            "Education does not affect wages for either sex",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The interaction is the difference in slopes, not the women's slope. The women's slope is the education coefficient plus the interaction, about 0.107 here, with a small standard error.",
            "The sign is negative but tiny relative to its standard error. A difference of this size says nothing about which sex gains more.",
            "The model has a precise positive education slope for each sex. A test of the interaction is a test of whether the slopes differ, not whether they are zero.",
          ],
          feedback:
            "The two slopes are about 0.108 and 0.107 per year. An interval for their difference runs roughly from -0.027 to 0.024, so an economically meaningful difference in either direction is not excluded by this sample.",
        },
        hints: [
          "Mark education as continuous with c. and female as a factor with i., then join them with ##.",
          "margins, dydx(education) at(female=(0 1)) reports one slope per value of female.",
          "regress lwage c.education##i.female experience union, vce(robust)",
        ],
        solution:
          "regress lwage c.education##i.female experience union, vce(robust)\nmargins, dydx(education) at(female=(0 1))",
        explanation:
          "In this model the education coefficient is the slope for men, and the slope for women is that coefficient plus the interaction. Margins computes both with their standard errors, so the reader does not need to add coefficients by hand. These data were simulated with the same schooling return for both sexes, so an interaction near zero is what an honest analysis should find. In real data an insignificant interaction would still leave the difference imprecisely estimated, and the interval for it is the right summary.",
      },
    ],
    takeaway:
      "In a model with interactions, each coefficient answers a question at the base of the other variables. Name the question first, then combine coefficients with lincom or let margins do it, and test groups of dummies jointly with testparm.",
  },
  {
    id: "omitted-variable-identity",
    set: "regression",
    title: "Omitted-variable bias, checked to the last digit",
    level: "Advanced",
    minutes: 40,
    dataset: "labor",
    skills: [
      "short and long regressions",
      "auxiliary regressions",
      "e(sample)",
      "scalars",
      "the omitted-variable identity",
    ],
    brief: [
      "An analyst fits a log-wage equation on schooling and experience for 600 fictional workers and then wonders what leaving out union membership did to the slopes. The omitted-variable formula says that the short-regression slope on an included variable equals its long-regression slope plus the omitted variable's long-regression coefficient times the slope from regressing the omitted variable on the included ones. The identity is algebraic: it holds exactly in any sample, not just in expectation.",
      "You will build both regressions, the auxiliary regression and the identity, and compare them to the last digit. One step has a trap in the choice of sample. The data are synthetic: union membership here is not randomly assigned, and the estimates describe the simulated survey only.",
    ],
    starter: `* Omitted-variable bias in a wage equation, checked by hand
sysuse labor, clear
gen lwage = ln(wage)

* Part a: the short regression, without union membership
regress lwage education ____
scalar b_short = _b[education]
scalar e_short = _b[____]

* Part b: the long regression, with union membership
regress lwage education experience ____
scalar b_long = _b[education]
scalar e_long = _b[experience]
scalar c_long = _b[union]

* Part c: the auxiliary regression of the omitted variable on the included ones
regress union education experience if ____
scalar a_educ = _b[education]
scalar a_exp = _b[experience]

* Part d: rebuild each short slope from the long regression and the auxiliary one
scalar b_check = b_long + ____ * a_educ
scalar e_check = e_long + c_long * ____

* Part e: the same arithmetic when the auxiliary regression uses all workers
regress union education experience
scalar b_bad = ____ + c_long * _b[education]
scalar gap_full = b_bad - b_short
`,
    parts: [
      {
        id: "a",
        title: "The short regression",
        prompt:
          "Regress lwage on education and experience, without union. Save the education slope as b_short and the experience slope as e_short.",
        checks: [
          {
            id: "n",
            label: "The regression used 586 workers",
            kind: "value",
            expr: "e(N)",
            message:
              "The short regression should be lwage on education and experience, fitted to every worker with a wage.",
          },
          {
            id: "b",
            label: "Scalar b_short holds the education slope",
            kind: "value",
            expr: "b_short",
            message:
              "Save the education coefficient right after the short regression: scalar b_short = _b[education].",
          },
          {
            id: "e",
            label: "Scalar e_short holds the experience slope",
            kind: "value",
            expr: "e_short",
            message:
              "Save the experience coefficient with scalar e_short = _b[experience], straight after the short regression.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The file has 600 workers, but the regression reports a smaller number of observations. Why?",
          answers: [
            "Fourteen workers have no wage, so lwage is missing for them and regress leaves them out",
            "regress drops workers with the highest experience",
            "regress drops workers whose education is below the median",
            "regress always drops about 2 percent of the sample",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "regress does not trim on values of the predictors. It leaves out rows where the outcome or any predictor is missing.",
            "regress keeps workers at every level of education. The only rows it drops are those with a missing value among the variables used.",
            "There is no automatic dropping. The count reflects missing values in the variables named.",
          ],
          feedback:
            "A regression uses only rows in which the outcome and every predictor are present. The 14 workers without a wage have no lwage, which matters later: the sample used for the long regression is 586 rows, and the identity needs the same rows throughout.",
        },
        hints: [
          "The predictors are education and experience. Union is not in the short regression.",
          "regress lwage education experience, then scalar b_short = _b[education] and scalar e_short = _b[experience].",
        ],
        solution:
          "sysuse labor, clear\ngen lwage = ln(wage)\nregress lwage education experience\nscalar b_short = _b[education]\nscalar e_short = _b[experience]",
        explanation:
          "Saving a coefficient in a scalar freezes its value: later regressions replace e() and _b[], and the identity compares coefficients from different models. Scalars hold full double precision, so the final comparison can be exact rather than a matter of rounded printed digits. The short slope on education is about 0.101 and on experience about 0.0128.",
      },
      {
        id: "b",
        title: "The long regression",
        prompt:
          "Add union to the regression. Save the education and experience slopes as b_long and e_long and the union coefficient as c_long.",
        checks: [
          {
            id: "n",
            label: "The long regression used 586 workers",
            kind: "value",
            expr: "e(N)",
            message:
              "The long regression should be lwage on education, experience and union, on the 586 workers with a wage.",
          },
          {
            id: "b",
            label: "Scalar b_long holds the education slope",
            kind: "value",
            expr: "b_long",
            message:
              "Save scalar b_long = _b[education] straight after the long regression.",
          },
          {
            id: "e",
            label: "Scalar e_long holds the experience slope",
            kind: "value",
            expr: "e_long",
            message:
              "Save scalar e_long = _b[experience] straight after the long regression.",
          },
          {
            id: "c",
            label: "Scalar c_long holds the union coefficient",
            kind: "value",
            expr: "c_long",
            message:
              "Save scalar c_long = _b[union] straight after the long regression.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By how many percentage points per year of schooling does the short regression understate the long regression's education slope? Compute 100*(b_long - b_short) and give two decimals.",
          expr: "100*(b_long - b_short)",
          decimals: 2,
          mistakes: [
            {
              expr: "100*(b_short - b_long)",
              message:
                "The sign is reversed. The question asks how much the short slope understates the long slope, which is long minus short and is positive here.",
            },
          ],
          feedback:
            "The short slope is about 0.53 percentage points per year lower than the long slope. Union membership raises wages and is slightly less common among workers with more schooling, so omitting it pulls the education slope down.",
        },
        predict: {
          kind: "choice",
          prompt:
            "Union members earn more, and in these data they have slightly less schooling on average. When union enters the regression, what will happen to the education slope?",
          answers: ["It will rise", "It will fall", "It will stay the same"],
          correct: 0,
          expr: "cond(b_long > b_short, 0, cond(b_long < b_short, 1, 2))",
          reveal:
            "Leaving out a variable that raises wages and is negatively related to schooling pulls the schooling slope down, so putting it back raises the slope. The sign of the bias is the omitted variable's effect times its relation to the included one: positive times negative, so negative. The prompt handed you both signs; in practice you argue them from what you know of the setting, before you have the long regression.",
        },
        hints: [
          "Add union to the predictors of the regress command.",
          "regress lwage education experience union, then save b_long, e_long and c_long.",
        ],
        solution:
          "regress lwage education experience union\nscalar b_long = _b[education]\nscalar e_long = _b[experience]\nscalar c_long = _b[union]",
        explanation:
          "Adding union moves the two slopes in opposite directions: the education slope rises and the experience slope falls. The identity predicts the signs. For education, the union coefficient is positive and the auxiliary slope will be negative, so the short slope is the smaller one. For experience, union is positively related to experience, so omitting it inflates the short slope. Both movements follow from signs, before any arithmetic.",
      },
      {
        id: "c",
        title: "The auxiliary regression",
        prompt:
          "Regress the omitted variable, union, on education and experience, using only the rows the long regression used (if e(sample)). Save the slopes as a_educ and a_exp.",
        checks: [
          {
            id: "n",
            label: "The auxiliary regression used the same 586 rows",
            kind: "value",
            expr: "e(N)",
            message:
              "The auxiliary regression must use the long regression's sample. Add if e(sample) right after the variable list, before any options.",
          },
          {
            id: "a",
            label: "Scalar a_educ holds the education slope",
            kind: "value",
            expr: "a_educ",
            message:
              "Save scalar a_educ = _b[education] from the auxiliary regression of union on education and experience.",
          },
          {
            id: "x",
            label: "Scalar a_exp holds the experience slope",
            kind: "value",
            expr: "a_exp",
            message:
              "Save scalar a_exp = _b[experience] from the same regression.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the slope of union membership on education in the auxiliary regression? Give four decimals.",
          expr: "a_educ",
          decimals: 4,
          mistakes: [
            {
              value: -0.0283,
              message:
                "That slope comes from fitting the auxiliary regression to all 600 workers. The identity needs the 586 workers of the long regression, so restrict the regression with if e(sample).",
            },
            {
              expr: "c_long",
              message:
                "That is the union coefficient in the long wage regression, not the slope of union on education. The auxiliary regression has union as its outcome.",
            },
          ],
          feedback:
            "A slope of about -0.032: among these workers, each extra year of schooling goes with about 3 percentage points lower union membership. It is a linear-probability slope, so read it as a difference in proportions.",
        },
        hints: [
          "The auxiliary regression has union on the left and the included variables, education and experience, on the right.",
          "e(sample) is 1 for the rows the last regression used. The last regression is the long one, so write the condition after the variable list.",
          "regress union education experience if e(sample)",
        ],
        solution:
          "regress union education experience if e(sample)\nscalar a_educ = _b[education]\nscalar a_exp = _b[experience]",
        explanation:
          "The identity is a property of least squares on one fixed set of rows. Without the e(sample) restriction the auxiliary regression would use 600 workers, including 14 whose wage is missing, and the result would be a slightly different slope that does not belong in the formula. The if e(sample) condition refers to the last estimation, which here is the long regression, so the order of the commands matters.",
      },
      {
        id: "d",
        title: "Rebuild the short slopes",
        prompt:
          "Compute b_check as the long education slope plus c_long times the auxiliary education slope, and e_check likewise for experience. If the identity holds, each should equal its short-regression slope.",
        checks: [
          {
            id: "b",
            label: "b_check is the rebuilt education slope",
            kind: "value",
            expr: "b_check",
            message:
              "b_check = b_long + c_long*a_educ. The omitted variable's coefficient from the long regression multiplies the auxiliary slope.",
          },
          {
            id: "e",
            label: "e_check is the rebuilt experience slope",
            kind: "value",
            expr: "e_check",
            message:
              "e_check = e_long + c_long*a_exp, with the auxiliary slope on experience.",
          },
          {
            id: "same-b",
            label: "b_check equals b_short to nine decimals",
            kind: "value",
            expr: "abs(b_check - b_short) < 1e-9",
            equals: 1,
            message:
              "b_check should equal b_short up to floating-point error. Check that every scalar comes from regressions on the same 586 workers.",
          },
          {
            id: "same-e",
            label: "e_check equals e_short to nine decimals",
            kind: "value",
            expr: "abs(e_check - e_short) < 1e-9",
            equals: 1,
            message:
              "e_check should equal e_short up to floating-point error. Check the auxiliary slope on experience.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By how many percentage points per year of experience does omitting union inflate the experience slope? Compute 100*(e_short - e_long) and give three decimals.",
          expr: "100*(e_short - e_long)",
          decimals: 3,
          mistakes: [
            {
              expr: "100*a_exp",
              message:
                "That is the auxiliary slope: the change in union membership per year of experience, in percentage points of membership. The bias is that slope times the union coefficient from the long wage regression.",
            },
          ],
          feedback:
            "About 0.129 percentage points per year. It equals 100 times c_long*a_exp: the union premium (about 0.164 log points) times the 0.0079 rise in union membership per year of experience.",
        },
        hints: [
          "The bias in an included slope is the omitted variable's coefficient times the auxiliary slope for that same included variable.",
          "scalar b_check = b_long + c_long*a_educ",
          "scalar e_check = e_long + c_long*a_exp",
        ],
        solution:
          "scalar b_check = b_long + c_long*a_educ\nscalar e_check = e_long + c_long*a_exp",
        explanation:
          "Both rebuilt slopes match the short regression to machine precision, not approximately: this is algebra, not an estimate. The identity decomposes the difference between the two regressions into a coefficient (how much union matters for wages, holding the others fixed) and a slope (how union relates to the included variable). With an unobserved omitted variable such as ability, neither factor can be computed, and the formula supplies only the sign argument. This is why the survey's schooling slope, which leaves out ability, deserves more caution than the union-membership comparison, which can be verified.",
      },
      {
        id: "e",
        title: "When the samples differ",
        prompt:
          "Repeat the auxiliary regression without the e(sample) restriction, so that it uses all 600 workers. Rebuild the education slope as b_bad using its slope, and save the discrepancy from b_short as gap_full.",
        checks: [
          {
            id: "n",
            label: "The auxiliary regression used all 600 workers",
            kind: "value",
            expr: "e(N)",
            equals: 600,
            message:
              "Run regress union education experience with no if condition so that it uses the 600 workers in the file.",
          },
          {
            id: "bad",
            label: "Scalar b_bad is the rebuilt education slope",
            kind: "value",
            expr: "b_bad",
            message:
              "b_bad = b_long + c_long*_b[education], taking _b[education] from the new auxiliary regression.",
          },
          {
            id: "gap",
            label: "Scalar gap_full is b_bad minus b_short",
            kind: "value",
            expr: "gap_full",
            message:
              "gap_full = b_bad - b_short, which measures how far the identity fails.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Why does the rebuilt slope no longer equal b_short?",
          answers: [
            "The identity is exact only when every regression uses the same rows, and the auxiliary regression now uses 14 extra workers",
            "Stata rounds the union coefficient when storing it",
            "The identity holds only in large samples, and 586 is too small",
            "Union is a binary variable, and the identity requires a continuous variable",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Scalars hold full precision and the previous part matched to machine precision, so rounding is not the cause.",
            "The identity is an algebraic fact about least squares and holds in every sample size. The previous part matched exactly in the same 586 rows.",
            "A binary variable works: its regression is a linear probability model, which is exactly what part c fitted. The identity does not depend on the variable's type.",
          ],
          feedback:
            "The discrepancy is small, roughly 0.0007 log points, but it is not zero. A small discrepancy is easy to mistake for rounding, so when a check that should be exact is almost exact, compare the samples before anything else.",
        },
        hints: [
          "Run the auxiliary regression with no if condition. Check the number of observations in the header.",
          "The bad rebuild is b_long + c_long*_b[education], where _b[education] comes from the 600-worker regression.",
          "regress union education experience\nscalar b_bad = b_long + c_long*_b[education]\nscalar gap_full = b_bad - b_short",
        ],
        solution:
          "regress union education experience\nscalar b_bad = b_long + c_long*_b[education]\nscalar gap_full = b_bad - b_short",
        explanation:
          "The 14 workers without a wage are in the auxiliary regression but not in either wage regression, so the auxiliary slope describes a different set of workers. The identity connects three regressions that must share one set of rows. In applied work a missing value in the outcome silently changes the sample of every later command that does not restrict itself, so e(sample) is the habit that protects a decomposition like this one.",
      },
    ],
    takeaway:
      "The omitted-variable formula is exact on a common sample: short slope = long slope + omitted coefficient times auxiliary slope. Check it numerically whenever you can, and restrict every regression in the decomposition to the same rows.",
  },
  {
    id: "standard-errors-and-restrictions",
    set: "regression",
    title: "Standard errors, restrictions and joint tests",
    level: "Advanced",
    minutes: 45,
    dataset: "labor",
    skills: [
      "vce(robust)",
      "vce(cluster)",
      "estat hettest",
      "test",
      "lincom",
      "testparm",
    ],
    brief: [
      "A wage regression on 600 fictional workers gives coefficients that every choice of standard errors leaves unchanged, but the standard errors, the test statistics and the confidence intervals all depend on the choice. This problem fits one model three ways, tests restrictions on its coefficients, and asks which numbers move and which do not.",
      "The survey was not sampled by region and its variables are simulated, so there is no sampling reason to cluster by region. You will see what happens anyway, because clustering by a variable with few categories is a common mistake. Run your do-file, then check each part.",
    ],
    starter: `* Standard errors and hypothesis tests in a wage regression
sysuse labor, clear
gen lwage = ln(wage)
gen exp2 = experience^2/100

* Part a: conventional standard errors and a test for heteroskedasticity
regress lwage education experience exp2 female union
scalar se_ols = ____
estat ____

* Part b: robust standard errors
regress lwage education experience exp2 female union, vce(____)

* Part c: cluster by region
regress lwage education experience exp2 female union, vce(cluster ____)

* Part d: back to robust; test that female and union offset each other
regress lwage education experience exp2 female union, vce(robust)
test female = -____
scalar F_eq = r(F)
lincom female + ____

* Part e: do female and union matter jointly?
testparm ____ ____
`,
    parts: [
      {
        id: "a",
        title: "Conventional standard errors and a diagnostic",
        prompt:
          "Fit the model with default standard errors. Save the education standard error as a scalar called se_ols, then run the Breusch-Pagan test with estat hettest.",
        checks: [
          {
            id: "vce",
            label: "The last model uses conventional standard errors",
            kind: "text",
            expr: "e(vce)",
            equals: "ols",
            message:
              "Fit the model with no vce option for part a. The default is e(vce) = ols.",
          },
          {
            id: "se",
            label: "Scalar se_ols holds the education standard error",
            kind: "value",
            expr: "se_ols",
            message:
              "Save the standard error right after the regression: scalar se_ols = _se[education].",
          },
          {
            id: "p",
            label: "r(p) is the Breusch-Pagan p-value",
            kind: "value",
            expr: "r(p)",
            message:
              "Run estat hettest after the conventional regression. It must follow a fit without vce(robust), which hettest does not accept.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the p-value of the Breusch-Pagan test for constant error variance? Give three decimals.",
          expr: "r(p)",
          decimals: 3,
          mistakes: [
            {
              expr: "r(chi2)",
              message:
                "That is the chi-squared statistic, 0.027. The question asks for Prob > chi2.",
            },
          ],
          feedback:
            "About 0.869: the test does not reject constant variance against variance that moves linearly with the fitted values. That is weaker evidence than it sounds, as the next part shows.",
        },
        hints: [
          "estat hettest is a postestimation command: it uses the model fitted just before it.",
          "scalar se_ols = _se[education], then estat hettest.",
        ],
        solution:
          "sysuse labor, clear\ngen lwage = ln(wage)\ngen exp2 = experience^2/100\nregress lwage education experience exp2 female union\nscalar se_ols = _se[education]\nestat hettest",
        explanation:
          "The Breusch-Pagan statistic regresses squared residuals on the fitted values, so it is sensitive to one pattern of heteroskedasticity, variance changing linearly with the fit. A non-rejection says that pattern is absent at this sample size, not that errors are homoskedastic. The test is also unavailable after vce(robust), because the robust fit does not assume the null, which is why part a stores the standard error and runs the test before moving on.",
      },
      {
        id: "b",
        title: "Robust standard errors",
        prompt:
          "Refit with heteroskedasticity-robust standard errors. Compare the education standard error with the conventional one saved as se_ols.",
        checks: [
          {
            id: "vce",
            label: "Standard errors are robust",
            kind: "text",
            expr: "e(vcetype)",
            equals: "Robust",
            message: "Add vce(robust) after the comma.",
          },
          {
            id: "se",
            label: "The education standard error is the robust one",
            kind: "value",
            expr: "_se[education]",
            message:
              "The standard error differs from the robust one. Check that the variable list and vce(robust) match the model in part a.",
          },
          {
            id: "b",
            label: "The coefficient is unchanged",
            kind: "value",
            expr: "_b[education]",
            message:
              "The coefficient should be the same as in part a. If it moved, the variable list changed.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the robust standard error of the education coefficient divided by the conventional one (se_ols)? Give three decimals.",
          expr: "_se[education]/se_ols",
          decimals: 3,
          mistakes: [
            {
              expr: "se_ols/_se[education]",
              message:
                "That ratio is upside down. Put the robust standard error, _se[education], in the numerator.",
            },
          ],
          feedback:
            "A ratio just below one: the robust standard error is slightly smaller than the conventional one. Robust standard errors are not conservative by construction. They estimate the sampling variance without a restriction on how the error variance behaves, and that can move them either way.",
        },
        predict: {
          kind: "choice",
          prompt:
            "Before you refit with vce(robust): compared with the conventional standard error of education you saved as se_ols, will the robust one be larger, smaller or exactly the same?",
          answers: ["Larger", "Smaller", "Exactly the same"],
          correct: 1,
          expr: "cond(_se[education] > se_ols, 0, cond(_se[education] < se_ols, 1, 2))",
          reveal:
            "It is tempting to think of robust standard errors as a conservative add-on that always widens the interval. They are a different estimate of the same sampling variance, one that does not assume a constant error variance, and they can land on either side of the conventional one. Here the robust error is slightly smaller. What they buy is validity when the variance is not constant, not a wider interval.",
        },
        hints: [
          "vce(robust) changes how the standard errors are computed, not the coefficients.",
          "regress lwage education experience exp2 female union, vce(robust)",
        ],
        solution:
          "regress lwage education experience exp2 female union, vce(robust)",
        explanation:
          "The two sets of coefficients are identical because both fits solve the same least-squares problem; only the variance estimator differs. In this simulated survey the difference is small, and the Breusch-Pagan test found nothing, so a reader might ask why report robust errors. The reason is that they are valid whether or not the error variance is constant, while conventional errors are valid only if it is. With 586 observations the robust estimator costs little, and the test's silence does not license the stronger assumption.",
      },
      {
        id: "c",
        title: "Clustering on four regions",
        prompt:
          "Fit the model with standard errors clustered by region. The region variable is text, which vce(cluster) accepts. Read how many clusters Stata reports and the degrees of freedom it uses.",
        checks: [
          {
            id: "clustvar",
            label: "Errors are clustered on region",
            kind: "text",
            expr: "e(clustvar)",
            equals: "region",
            message:
              "Use vce(cluster region) so that e(clustvar) records the clustering variable.",
          },
          {
            id: "g",
            label: "There are four clusters",
            kind: "value",
            expr: "e(N_clust)",
            message:
              "e(N_clust) should be the number of regions, four. Cluster on region, not on an identifier that varies by worker.",
          },
          {
            id: "df",
            label: "The residual degrees of freedom are the clusters minus one",
            kind: "value",
            expr: "e(df_r)",
            message:
              "With clustering, Stata uses the number of clusters minus one for t tests. Check the vce(cluster region) option.",
          },
          {
            id: "se",
            label: "The education standard error is the clustered one",
            kind: "value",
            expr: "_se[education]",
            message:
              "The education standard error differs from the clustered one. The coefficient should be unchanged from part a.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The clustered standard errors are mostly smaller than the robust ones. Which statement is right?",
          answers: [
            "They should not be trusted: with four clusters the cluster-robust variance estimator has no useful large-sample justification, and Stata's three degrees of freedom show it",
            "They are more reliable than robust ones because they allow errors to be correlated within regions",
            "They are smaller, so the model is better specified",
            "They are valid because the regression has 586 observations",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Clustering allows within-cluster correlation, but its theory holds as the number of clusters grows. The number of observations does not help when there are only four groups.",
            "Standard errors do not measure model fit. A smaller standard error says only that the estimator reports less sampling variation, here from an estimator that is poorly behaved at four clusters.",
            "Large-sample theory for cluster-robust errors is in the number of clusters, not the number of observations. Four clusters leave three degrees of freedom.",
          ],
          feedback:
            "The estimator averages over clusters, so four clusters give four terms. Stata uses t with three degrees of freedom, which is the program's warning that inference is unreliable. A common rule of thumb asks for dozens of clusters, and with very few the wild cluster bootstrap is the usual remedy.",
        },
        hints: [
          "vce(cluster varname) takes the name of the grouping variable.",
          "regress lwage education experience exp2 female union, vce(cluster region)",
          "Look at the line under the header that says how many clusters Stata used.",
        ],
        solution:
          "regress lwage education experience exp2 female union, vce(cluster region)",
        explanation:
          "Clustering is justified by the sampling or assignment design: draws that are correlated within groups and independent across them. Nothing in this survey makes regions the units of independence. Even where it would be justified, the asymptotics run through the number of clusters, so a handful of clusters cannot support the approximation. The header shows F with 2 and 3 degrees of freedom, which cannot be computed here because the number of clusters limits the rank of the variance matrix. The point estimates are the same as before, as always.",
      },
      {
        id: "d",
        title: "A linear restriction and a linear combination",
        prompt:
          "Go back to robust standard errors. Test whether the female and union coefficients sum to zero with test female = -union, and save the F statistic as scalar F_eq. Then use lincom for the same combination, female + union.",
        checks: [
          {
            id: "vce",
            label: "The model uses robust standard errors",
            kind: "text",
            expr: "e(vcetype)",
            equals: "Robust",
            message:
              "Refit with vce(robust) before testing. The previous model was clustered, and a restriction tested there would use that variance matrix.",
          },
          {
            id: "f",
            label: "Scalar F_eq holds the restriction's F statistic",
            kind: "value",
            expr: "F_eq",
            message:
              "Run test female = -union (or test female + union = 0) and save r(F) in scalar F_eq straight after.",
          },
          {
            id: "estimate",
            label: "lincom estimated female + union",
            kind: "value",
            expr: "r(estimate)",
            message:
              "Run lincom female + union last, so that r(estimate) holds the sum of the two coefficients.",
          },
          {
            id: "se",
            label: "lincom's standard error is stored",
            kind: "value",
            expr: "r(se)",
            message:
              "The standard error should come from lincom, which uses the robust variance matrix and the covariance of the two coefficients.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "Square lincom's t statistic, r(t). What do you get, to three decimals?",
          expr: "r(t)^2",
          decimals: 3,
          mistakes: [
            {
              expr: "r(t)",
              message:
                "That is the t statistic. The question asks for its square, which should match the F statistic from test.",
            },
          ],
          feedback:
            "About 1.779, the same as F_eq. A single linear restriction has one degree of freedom in the numerator, and an F statistic with one numerator degree of freedom is the square of the corresponding t statistic.",
        },
        hints: [
          "test accepts equations in the coefficients. test female = -union is the same as female + union = 0.",
          "scalar F_eq = r(F) must follow test directly, since lincom will replace r().",
          "regress lwage education experience exp2 female union, vce(robust)\ntest female = -union\nscalar F_eq = r(F)\nlincom female + union",
        ],
        solution:
          "regress lwage education experience exp2 female union, vce(robust)\ntest female = -union\nscalar F_eq = r(F)\nlincom female + union",
        explanation:
          "The restriction is that being female and being in a union offset each other, so a union woman is expected to earn what a non-union man earns once the other variables are held fixed. test and lincom use the same variance matrix and give the same answer in different forms: the test reports whether the combination is zero, while lincom reports its size and interval. The estimated sum is about 0.054 log points, standard error 0.041, so the offset hypothesis is not rejected at conventional levels, which is not the same as saying it is true. Because lincom reports a magnitude and an interval, it is the better summary for a reader.",
      },
      {
        id: "e",
        title: "A joint test of two variables",
        prompt:
          "Test that the female and union coefficients are both zero with testparm. Compare the F statistic with what the two separate t tests would suggest.",
        checks: [
          {
            id: "f",
            label: "r(F) is the joint F statistic",
            kind: "value",
            expr: "r(F)",
            message:
              "Run testparm female union with the robust model active. The joint F statistic goes into r(F).",
          },
          {
            id: "df",
            label: "The test has two restrictions",
            kind: "value",
            expr: "r(df)",
            message:
              "r(df) should be 2, one restriction per coefficient. Name both variables in testparm.",
          },
          {
            id: "dfr",
            label: "The denominator degrees of freedom are 580",
            kind: "value",
            expr: "r(df_r)",
            message:
              "The denominator degrees of freedom should be 580, from the robust model with 586 observations and six coefficients. A clustered fit would give 3.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the F statistic for the joint test that the female and union coefficients are both zero? Give two decimals.",
          expr: "r(F)",
          decimals: 2,
          mistakes: [
            {
              expr: "((_b[female]/_se[female])^2+(_b[union]/_se[union])^2)/2",
              message:
                "That averages the two squared t statistics. It is close to the joint F statistic only if the two estimators are uncorrelated, and the joint test uses their covariance.",
            },
          ],
          feedback:
            "About 25.74 on 2 and 580 degrees of freedom. The two variables are both individually significant, so the joint rejection is expected. In general the joint test can reject when neither coefficient is individually significant, for instance when they are highly correlated.",
        },
        hints: [
          "testparm takes a list of variable names and tests that their coefficients are all zero.",
          "testparm female union",
        ],
        solution: "testparm female union",
        explanation:
          "The joint F statistic uses the full covariance of the two estimates, not just their separate variances. Averaging the two squared t statistics gives about 25.2, close here because the sampling errors are almost uncorrelated. The separate t tests and the joint test coincide only in that special case, and the joint F is the right statistic for a hypothesis about both coefficients at once. Notice that the denominator has 580 degrees of freedom: after the clustered fit of part c it would have been 3, which is one more reason to keep the robust model for hypotheses.",
      },
    ],
    takeaway:
      "Standard errors change inference and leave coefficients alone. Choose the variance estimator for a reason the design supports, test restrictions with the model's own variance matrix, and use lincom when the reader needs a size as well as a verdict.",
  },
];
