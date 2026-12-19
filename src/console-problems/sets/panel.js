// Console problems: panel data. See ../schema.js for the shape of a problem.
// Every problem uses the firms panel: 60 fictional firms followed from 2012
// to 2021, with a policy that switches on in 2016 or 2019 for two thirds of
// them and an unobserved firm quality that raises both employment and sales.
//
// The interpreter does not yet accept a time-series operator on the
// dependent variable inside regress (regress D.y D.x), so the problems that
// use first differences generate the differenced variables first.
export const PANEL_PROBLEMS = [
  {
    id: "panel-declare-describe",
    set: "panel",
    title: "A panel of sixty firms: structure before estimation",
    level: "Intermediate",
    minutes: 30,
    dataset: "firms",
    skills: [
      "xtset",
      "xtdescribe",
      "xtsum",
      "within and between variation",
      "time-invariant regressors",
    ],
    brief: [
      "A regional development agency has handed you a file of sixty firms observed every year from 2012 to 2021. The data are synthetic: the firms, the policy and the numbers are invented for practice. Before any model, you need to know how the file is organised, whether every firm appears in every year, and which of its variables vary within a firm over time. That last question decides what a fixed-effects model can and cannot estimate.",
      "Work in the editor, run your do-file, then check each part. Checks read your session, so run everything up to the part you are checking.",
    ],
    starter: `* A panel of sixty firms: structure before estimation
* Synthetic data: sixty fictional firms, 2012 to 2021.
sysuse firms, clear

* Part a: declare the panel
isid ____ ____
xtset ____ ____

* Part b: which firm-years could a log model of research spending use?
xtdescribe
generate usable = (rd > 0)
bysort firm: egen years_usable = total(____)
egen tag = tag(firm)
xtdescribe if usable == 1
count if tag & years_usable < 10

* Part c: where does the variation sit?
xtsum sales employees exporter policy

* Part d: which variables survive firm fixed effects?
generate lsales = ln(____)
generate lemp = ln(employees)
encode sector, generate(sec)
xtreg lsales lemp policy exporter sec i.year, ____

* Part e: how much of log sales varies between firms?
xtsum ____
`,
    parts: [
      {
        id: "a",
        title: "Declare the panel",
        prompt:
          "Load the firms data. Confirm that a firm and a year together identify each row, then tell Stata that firm is the panel variable and year the time variable. Read the header xtset prints.",
        checks: [
          {
            id: "panelvar",
            label: "The panel variable is firm",
            kind: "text",
            expr: "r(panelvar)",
            equals: "firm",
            message:
              "xtset should name firm as the panel variable. Write xtset firm year, with the unit first and the time variable second.",
          },
          {
            id: "timevar",
            label: "The time variable is year",
            kind: "text",
            expr: "r(timevar)",
            equals: "year",
            message:
              "xtset should name year as the time variable. The unit comes first in xtset, then the time variable.",
          },
          {
            id: "span",
            label: "The panel starts in 2012",
            kind: "value",
            expr: "r(tmin)",
            equals: 2012,
            message:
              "r(tmin) should be 2012, which xtset records once the panel is declared. Run xtset firm year before checking.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many years does the panel span, counting both the first and the last year?",
          expr: "r(tmax) - r(tmin) + 1",
          decimals: 0,
          mistakes: [
            {
              expr: "r(tmax) - r(tmin)",
              message:
                "That is the difference between the last and first year. Counting 2012 and 2021 themselves gives one more period than the difference.",
            },
          ],
          feedback:
            "Ten annual periods, 2012 through 2021. xtset also reports that the panel is strongly balanced and that a firm and year identify each observation, which isid confirms by failing silently when the pair is unique.",
        },
        hints: [
          "isid takes the variables that should identify a row, and prints nothing when they do. xtset takes the panel variable first, then the time variable.",
          "The unit is firm and the time is year.",
          "isid firm year, then xtset firm year.",
        ],
        solution: "sysuse firms, clear\nisid firm year\nxtset firm year",
        explanation:
          "xtset is a declaration, not an estimate. It lets L., D. and F. work within each firm, lets xtreg know the grouping, and records the panel and time variables in r(). isid is a cheap guard before it: if a firm appeared twice in a year, every later within-firm calculation would be wrong without any warning. Here the pair is unique and the panel runs from 2012 to 2021 with no gaps.",
      },
      {
        id: "b",
        title: "Is the panel balanced in practice?",
        prompt:
          "xtdescribe says the panel is balanced as it stands. Suppose your analysis needs research spending to be positive, because you plan to take its log. Flag the usable firm-years, count the usable years per firm, look at the pattern of usable years, and count how many firms would lose at least one year.",
        checks: [
          {
            id: "usable",
            label: "usable marks the rows with positive research spending",
            kind: "count",
            if: "usable == 0",
            message:
              "usable should equal 1 when rd > 0 and 0 otherwise. Create it with generate usable = (rd > 0).",
          },
          {
            id: "years",
            label: "years_usable counts usable years within each firm",
            kind: "count",
            if: "years_usable == 10",
            message:
              "years_usable should be the number of usable years in each firm. Use bysort firm: egen years_usable = total(usable).",
          },
          {
            id: "firms",
            label: "r(N) counts firms with fewer than ten usable years",
            kind: "value",
            expr: "r(N)",
            message:
              "The last count should be of firms, not firm-years: count if tag & years_usable < 10, where tag marks one row per firm.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many firms would lose at least one year if only rows with positive research spending were used?",
          expr: "r(N)",
          decimals: 0,
          mistakes: [
            {
              value: 64,
              message:
                "64 is the number of firm-years with zero research spending. The question asks for firms, and several firms have more than one such year.",
            },
          ],
          feedback:
            "Twenty-four firms would lose at least one year. The balanced panel becomes unbalanced the moment a model drops rows, which is the usual way a panel loses its balance in practice.",
        },
        hints: [
          "total() inside egen adds up a variable within the groups that bysort defines.",
          "egen tag = tag(firm) marks the first row of each firm, so counting rows with tag counts firms.",
          "bysort firm: egen years_usable = total(usable), then count if tag & years_usable < 10.",
        ],
        solution:
          "xtdescribe\ngenerate usable = (rd > 0)\nbysort firm: egen years_usable = total(usable)\negen tag = tag(firm)\nxtdescribe if usable == 1\ncount if tag & years_usable < 10",
        explanation:
          "The file is balanced, but a log of research spending is not defined at zero, so a model that needs it would drop 64 firm-years spread over 24 firms. xtdescribe on the usable rows shows the resulting patterns: most firms keep all ten years, and a minority have gaps. Fixed effects and differencing both cope with an unbalanced panel, but the pattern matters: gaps break first differences and lags at the gap, and rows that disappear for a reason related to the outcome would make the remaining panel selected.",
      },
      {
        id: "c",
        title: "Within and between variation",
        prompt:
          "Use xtsum on sales, employees, exporter and policy, in that order, so that policy is the last variable summarised. Compare each variable's overall, between and within standard deviations.",
        checks: [
          {
            id: "sd_w",
            label: "The within standard deviation is that of policy",
            kind: "value",
            expr: "r(sd_w)",
            message:
              "r(sd_w) should come from xtsum with policy listed last: xtsum sales employees exporter policy.",
          },
          {
            id: "sd_b",
            label: "The between standard deviation is that of policy",
            kind: "value",
            expr: "r(sd_b)",
            message:
              "r(sd_b) should come from xtsum with policy listed last, so that the last row summarised is policy.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the within standard deviation of policy? Give three decimals.",
          expr: "r(sd_w)",
          decimals: 3,
          mistakes: [
            {
              expr: "r(sd_b)",
              message:
                "That is the between standard deviation, the spread of firm averages. The within row is the one below overall and between in the output.",
            },
            {
              expr: "r(sd)",
              message:
                "That is the overall standard deviation across all 600 firm-years. The question asks for the within row.",
            },
          ],
          feedback:
            "Policy varies a good deal within firms because it switches on during the sample, so the within standard deviation, 0.388, exceeds the between standard deviation, 0.247. That within variation is what identifies its fixed-effects coefficient.",
        },
        hints: [
          "xtsum prints three rows for each variable: overall, between and within. The within row measures variation around each firm's own mean.",
          "xtsum accepts a list of variables. Put policy last so that r() describes it.",
          "xtsum sales employees exporter policy",
        ],
        solution: "xtsum sales employees exporter policy",
        explanation:
          "The between row measures how far firm averages are from the grand mean, the within row how far a firm's values are from its own average, with the grand mean added back so the two are comparable. Sales and employees vary mostly between firms: some firms are simply larger. Policy varies within firms because it turns on partway through, and the within row of exporter reads zero. A firm is an exporter in every year or in none, so exporter has no within variation at all. Whatever has no within variation cannot be estimated once a firm intercept is included, which is the subject of the next part.",
      },
      {
        id: "d",
        title: "What a fixed-effects model cannot estimate",
        prompt:
          "Create log sales and log employees, and a numeric code sec for the sector. Then fit a fixed-effects model of log sales on log employees, policy, exporter and sec, with year indicators. Read which coefficients Stata reports as omitted.",
        checks: [
          {
            id: "cmd",
            label: "The last model is a fixed-effects xtreg",
            kind: "text",
            expr: "e(model)",
            equals: "fe",
            message:
              "The last estimation should be xtreg with the fe option, which fits the within estimator.",
          },
          {
            id: "exporter",
            label: "exporter has no coefficient in the model",
            kind: "value",
            expr: "_b[exporter]",
            equals: 0,
            message:
              "exporter should be omitted, with a coefficient of zero. Fit the model with xtreg ..., fe: pooled OLS and random effects can estimate exporter, fixed effects cannot.",
          },
          {
            id: "policy",
            label: "The policy coefficient matches the specification",
            kind: "value",
            expr: "_b[policy]",
            message:
              "The policy coefficient differs from log sales on lemp, policy, exporter, sec and i.year with firm fixed effects. Check the outcome, the variable list and that i.year is included.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Why does Stata omit exporter and sec?",
          answers: [
            "Each is constant within a firm, so it is perfectly collinear with that firm's intercept",
            "They are categorical, and xtreg cannot use categorical variables",
            "There are too few observations per firm to estimate them",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The coding is not the problem: a factor-variable indicator that varied within firms would be estimated without difficulty. What matters is that these variables never change inside a firm.",
            "Each firm contributes ten rows and the model has 600 observations. The variables are dropped because of collinearity with the firm intercepts, not for lack of data.",
          ],
          feedback:
            "The within estimator removes each firm's mean from every variable. A variable that does not change within a firm becomes zero for every row of that firm, so nothing is left to estimate its coefficient.",
        },
        hints: [
          "xtreg takes the estimator as an option after the comma: fe, re, be or pa in full Stata.",
          "Log sales is ln(sales). The outcome comes first, then the regressors, with i.year for year indicators.",
          "generate lsales = ln(sales), then xtreg lsales lemp policy exporter sec i.year, fe.",
        ],
        solution:
          "generate lsales = ln(sales)\ngenerate lemp = ln(employees)\nencode sector, generate(sec)\nxtreg lsales lemp policy exporter sec i.year, fe",
        explanation:
          "The note that exporter and sec are omitted is not a nuisance to be fixed. It follows from what fixed effects do: they let every firm have its own level, so any difference in level that a time-invariant variable would explain is already absorbed. The policy and employment coefficients are estimated from changes within firms, and nothing is learned about the level difference between exporters and non-exporters. If that difference is the quantity of interest, the model has to give up the firm intercepts, or use a correlated random-effects specification, which the random-effects problem in this set takes up.",
      },
      {
        id: "e",
        title: "How much variation is between firms?",
        prompt:
          "Summarise log sales with xtsum. Using the overall and between standard deviations, work out the share of the overall variance that is between-firm variance.",
        checks: [
          {
            id: "sd_b",
            label: "The between standard deviation is that of lsales",
            kind: "value",
            expr: "r(sd_b)",
            message:
              "r(sd_b) should come from xtsum lsales. Make xtsum lsales the last xtsum you run.",
          },
          {
            id: "sd_w",
            label: "The within standard deviation is that of lsales",
            kind: "value",
            expr: "r(sd_w)",
            message:
              "r(sd_w) should come from xtsum lsales, run after the log has been created.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What fraction of the overall variance of log sales is between-firm variance, that is, the square of the between standard deviation over the square of the overall standard deviation? Give two decimals.",
          expr: "r(sd_b)^2 / r(sd)^2",
          decimals: 2,
          mistakes: [
            {
              expr: "r(sd_w)^2 / r(sd)^2",
              message:
                "That is the within share. The question asks for the share that sits between firms.",
            },
          ],
          feedback:
            "About 0.95 of the variance is between firms. Two caveats: the between and within shares do not sum exactly to one because xtsum divides by different counts, and the between variance includes sampling noise from averaging ten years.",
        },
        hints: [
          "xtsum leaves the overall standard deviation in r(sd) and the between one in r(sd_b).",
          "Square both standard deviations before dividing.",
          "xtsum lsales, then display r(sd_b)^2 / r(sd)^2.",
        ],
        solution: "xtsum lsales",
        explanation:
          "Almost all of the variation in log sales is permanent differences between firms. A pooled regression leans on those differences, which is why it can mistake a firm's size or quality for an effect of any regressor correlated with them. A fixed-effects regression discards the between variation and works with the within standard deviation of about 0.22. That is a sharp loss of information and the price of removing firm-specific levels. It also explains why fixed-effects standard errors can be much larger than pooled ones for slowly changing regressors.",
      },
    ],
    takeaway:
      "Declare the panel, check its balance for the sample a model will really use, and read the within row of xtsum before choosing an estimator: a variable with no within variation has no fixed-effects coefficient.",
  },

  {
    id: "panel-pooled-vs-fixed",
    set: "panel",
    title: "Pooled, within and absorbed: three routes to one slope",
    level: "Intermediate",
    minutes: 40,
    dataset: "firms",
    skills: [
      "regress",
      "xtreg, fe",
      "areg",
      "i.firm",
      "demeaning by hand",
      "clustered standard errors",
    ],
    brief: [
      "An analyst wants the elasticity of sales with respect to employment and the effect of a support policy on sales, using sixty fictional firms observed from 2012 to 2021. The data are synthetic. Firms differ in an unobserved quality that raises sales, and larger firms in this file tend to be higher-quality firms, so a comparison across firms mixes size with quality.",
      "You will fit the same model by pooled least squares and by three algebraically equivalent fixed-effects routes, reproduce the within estimator by hand, and see how far clustering matters for each. Run your do-file and check each part. Checks read your session, so run everything up to the part you are checking.",
    ],
    starter: `* Pooled, within and absorbed: three routes to one slope
* Synthetic data: sixty fictional firms, 2012 to 2021.
sysuse firms, clear
xtset firm year
generate lsales = ln(sales)
generate lemp = ln(employees)
generate t = year - 2012

* Part a: pooled OLS with standard errors clustered by firm
regress ____ lemp policy t, vce(cluster ____)

* Part b: the within estimator
xtreg lsales lemp policy t, ____

* Part c: three routes to the same slope
____
scalar b_xtreg = _b[policy]
____
scalar b_areg = _b[policy]
____
scalar b_dummies = _b[policy]

* Part d: the within estimator by hand
egen m_lsales = mean(lsales), by(firm)
egen m_lemp = mean(lemp), by(firm)
egen m_policy = mean(policy), by(firm)
egen m_t = mean(t), by(firm)
generate d_lsales = lsales - m_lsales
generate d_lemp = ____ - m_lemp
generate d_policy = policy - m_policy
generate d_t = t - m_t
regress d_lsales d_lemp d_policy d_t, ____

* Part e: does clustering matter, and for whom?
quietly regress lsales lemp policy t
scalar se_pooled = _se[lemp]
quietly regress lsales lemp policy t, vce(cluster firm)
scalar se_pooled_cl = _se[lemp]
quietly xtreg lsales lemp policy t, fe
scalar se_fe = _se[lemp]
xtreg lsales lemp policy t, fe vce(____ firm)
scalar se_fe_cl = _se[lemp]
`,
    parts: [
      {
        id: "a",
        title: "Pooled OLS",
        prompt:
          "Regress log sales on log employees, the policy indicator and a linear time trend t, treating all 600 firm-years as one sample. Cluster the standard errors by firm.",
        checks: [
          {
            id: "cmd",
            label: "The last model is a linear regression",
            kind: "text",
            expr: "e(cmd)",
            equals: "regress",
            message:
              "The most recent estimation command should be regress. Pooled OLS ignores the panel structure.",
          },
          {
            id: "clustvar",
            label: "Standard errors are clustered by firm",
            kind: "text",
            expr: "e(clustvar)",
            equals: "firm",
            message:
              "Add vce(cluster firm) after the comma so that the standard errors allow arbitrary correlation within a firm.",
          },
          {
            id: "lemp",
            label: "The employment coefficient matches the specification",
            kind: "value",
            expr: "_b[lemp]",
            message:
              "The lemp coefficient differs from log sales regressed on lemp, policy and t. Check the outcome, the variable list and that t is included.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the pooled coefficient on lemp? Give three decimals.",
          expr: "_b[lemp]",
          decimals: 3,
          mistakes: [
            {
              expr: "_b[policy]",
              message:
                "That is the policy coefficient. The question asks for the lemp row.",
            },
          ],
          feedback:
            "The pooled elasticity is about 1.318, above one. Keep it in mind: the fixed-effects estimate in part b will be substantially lower.",
        },
        hints: [
          "The outcome comes first in regress. The time trend t is already generated.",
          "Clustering is an option: vce(cluster firm).",
          "regress lsales lemp policy t, vce(cluster firm)",
        ],
        solution:
          "sysuse firms, clear\nxtset firm year\ngenerate lsales = ln(sales)\ngenerate lemp = ln(employees)\ngenerate t = year - 2012\nregress lsales lemp policy t, vce(cluster firm)",
        explanation:
          "Pooled OLS compares firms with each other as much as a firm with itself. The elasticity above one would suggest sales rise more than proportionally with employment, but that reading assumes firms of different sizes are otherwise alike. If higher-quality firms are also larger, the coefficient picks up quality as well as size. Clustering corrects the standard errors for correlation within firms, not that bias.",
      },
      {
        id: "b",
        title: "The within estimator",
        prompt:
          "Fit the same model with firm fixed effects using xtreg, fe. Compare the lemp coefficient with the pooled one and read the corr(u_i, Xb) line in the header.",
        checks: [
          {
            id: "cmd",
            label: "The last model is xtreg",
            kind: "text",
            expr: "e(cmd)",
            equals: "xtreg",
            message:
              "The last estimation command should be xtreg, which fits panel models after xtset.",
          },
          {
            id: "model",
            label: "It is the fixed-effects model",
            kind: "text",
            expr: "e(model)",
            equals: "fe",
            message:
              "Add the option fe after the comma. Without it, xtreg fits random effects.",
          },
          {
            id: "groups",
            label: "The model has 60 firm groups",
            kind: "value",
            expr: "e(N_g)",
            equals: 60,
            message:
              "e(N_g) should be 60, one group per firm. Check that xtset firm year was run and that the data are the firms panel.",
          },
          {
            id: "lemp",
            label: "The employment coefficient matches the specification",
            kind: "value",
            expr: "_b[lemp]",
            message:
              "The lemp coefficient differs from log sales on lemp, policy and t with firm fixed effects. Check the variable list.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is corr(u_i, Xb), the correlation between the firm effects and the fitted index of the regressors? Give two decimals.",
          expr: "e(corr)",
          decimals: 2,
          mistakes: [
            {
              expr: "e(rho)",
              message:
                "rho is the fraction of the variance that is due to the firm effects, not their correlation with the regressors. Read the corr(u_i, Xb) line above the table.",
            },
            {
              expr: "e(r2_w)",
              message:
                "That is the within R-squared. corr(u_i, Xb) is printed on the left of the header, below the R-squared lines.",
            },
          ],
          feedback:
            "The correlation is about 0.72: the firms with high intercepts are the ones with high values of the regressors, mainly employment. Random-effects estimation would assume this correlation is zero.",
        },
        predict: {
          kind: "choice",
          prompt:
            "Pooled OLS gave an employment elasticity of about 1.32, and higher-quality firms in this file are both larger and sell more. With firm fixed effects, will the lemp coefficient be lower, higher or about the same?",
          answers: ["Lower", "Higher", "About the same"],
          correct: 0,
          expr: "cond(_b[lemp] < 1.2, 0, cond(_b[lemp] > 1.44, 1, 2))",
          reveal:
            "Fixed effects compare each firm with itself, so a firm's lasting quality drops out. Pooled OLS let quality, which goes with both size and sales, load onto employment, and removing it brings the elasticity down to about 0.94. The direction follows the omitted-variable sign rule: quality raises sales and goes with more employment, so the pooled slope was too high.",
        },
        hints: [
          "xtreg needs an option that picks the estimator.",
          "The within estimator is the fe option.",
          "xtreg lsales lemp policy t, fe",
        ],
        solution: "xtreg lsales lemp policy t, fe",
        explanation:
          "The lemp coefficient falls from about 1.32 to about 0.94. Firm quality raises sales and is also associated with a larger workforce, so the pooled slope credits employment with part of what quality does. The within estimator removes each firm's average, so it asks how a firm's sales change when its own employment changes. The header's corr(u_i, Xb) of about 0.72 is the evidence: unobserved firm effects and regressors move together. In the simulation behind these data the true elasticity is 0.95, close to the within estimate. The policy coefficient moves less, because adoption was assigned by firm number, unrelated to quality.",
      },
      {
        id: "c",
        title: "Three routes to the same slope",
        prompt:
          "Fit the model three ways and store each policy coefficient in a scalar after the fit: xtreg with fe, areg with the firm absorbed, and regress with a dummy for every firm using i.firm. Compare the slopes, the degrees of freedom and the R-squared values.",
        checks: [
          {
            id: "xtreg",
            label: "The xtreg slope is stored",
            kind: "value",
            expr: "b_xtreg",
            message:
              "b_xtreg should hold _b[policy] from xtreg lsales lemp policy t, fe, taken straight after that command.",
          },
          {
            id: "areg",
            label: "The areg slope is stored",
            kind: "value",
            expr: "b_areg",
            message:
              "b_areg should hold _b[policy] from areg lsales lemp policy t, absorb(firm), taken straight after that command.",
          },
          {
            id: "dummies",
            label: "The dummy-variable slope is stored",
            kind: "value",
            expr: "b_dummies",
            message:
              "b_dummies should hold _b[policy] from regress lsales lemp policy t i.firm, taken straight after that command.",
          },
          {
            id: "r2",
            label: "The last model reports the R-squared with firm dummies",
            kind: "value",
            expr: "e(r2)",
            message:
              "e(r2) should come from the last model, regress with i.firm. Its R-squared counts the variation explained by the firm intercepts.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "xtreg reports a within R-squared of about 0.75, while areg and the i.firm regression report about 0.98 with identical slopes. What explains the gap?",
          answers: [
            "The two measure different things: the within R-squared is the share of within-firm variation explained, while the other counts variation explained by the 60 firm intercepts as well",
            "areg and i.firm fit a better model, so their slopes are more precise",
            "xtreg drops some firms, so its R-squared is computed on a smaller sample",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The slopes and standard errors are the same in all three routes, so the models are the same model. Only the R-squared that is reported differs.",
            "xtreg uses all 600 observations and 60 firms, as e(N) and e(N_g) show. The gap is in the definition of the R-squared, not the sample.",
          ],
          feedback:
            "The slopes are identical because all three routes solve the same least-squares problem. The 0.98 includes the variation across firms that the intercepts absorb, which is why it looks so large; the within R-squared of 0.75 is the fit to deviations from firm means.",
        },
        hints: [
          "Each route needs its own command followed by the scalar line that is already in the starter.",
          "areg takes absorb(varname) for the variable whose categories get their own intercepts. i.firm is the factor-variable form of a dummy for each firm.",
          "xtreg lsales lemp policy t, fe; areg lsales lemp policy t, absorb(firm); regress lsales lemp policy t i.firm",
        ],
        solution:
          "xtreg lsales lemp policy t, fe\nscalar b_xtreg = _b[policy]\nareg lsales lemp policy t, absorb(firm)\nscalar b_areg = _b[policy]\nregress lsales lemp policy t i.firm\nscalar b_dummies = _b[policy]",
        explanation:
          "The within estimator, the absorbed regression and the least-squares-dummy-variable regression are the same projection computed three ways, so the slopes and their standard errors agree to many digits. The degrees of freedom agree too: all three take off the 60 firm intercepts, which is why e(df_r) is 537 rather than 596. They differ in what they report around the coefficients. xtreg shows three R-squared values and the share of variance due to the firm effects, and areg and i.firm show the R-squared from a model whose intercepts have been estimated. The dummy regression prints sixty firm coefficients nobody wants to read, which is the practical reason to prefer xtreg or areg when the panel is large.",
      },
      {
        id: "d",
        title: "The within estimator by hand",
        prompt:
          "Reproduce the fixed-effects slopes by demeaning. Subtract each firm's mean from log sales, log employees, policy and the trend, then regress the deviations on each other without a constant. Compare the degrees of freedom and the standard errors with xtreg.",
        checks: [
          {
            id: "d_lsales",
            label: "d_lsales exists",
            kind: "variable",
            name: "d_lsales",
            message:
              "Create d_lsales as lsales minus its firm mean m_lsales, built with egen m_lsales = mean(lsales), by(firm).",
          },
          {
            id: "d_lemp",
            label: "d_lemp is employment less its firm mean",
            kind: "variable",
            name: "d_lemp",
            message:
              "Create d_lemp as lemp minus m_lemp. The starter leaves the first term blank.",
          },
          {
            id: "slope",
            label: "The slope on d_policy equals the within estimate",
            kind: "value",
            expr: "_b[d_policy]",
            message:
              "The slope on d_policy should equal xtreg's policy coefficient. Regress d_lsales on d_lemp, d_policy and d_t, with noconstant.",
          },
          {
            id: "df",
            label: "Residual degrees of freedom of the demeaned regression",
            kind: "value",
            expr: "e(df_r)",
            message:
              "e(df_r) should be 597: 600 observations less three slopes, since the demeaned regression has no constant. Include noconstant.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "The demeaned regression does not count the 60 firm means it estimated, so its standard errors are too small. By what factor should they be multiplied to match xtreg's? That is sqrt(df_r / (df_r - 60)), taking df_r from your output. Give three decimals.",
          expr: "sqrt(e(df_r) / (e(df_r) - 60))",
          decimals: 3,
          mistakes: [
            {
              expr: "e(df_r) / (e(df_r) - 60)",
              message:
                "That is the ratio of the variance estimates. Standard errors scale with its square root.",
            },
          ],
          feedback:
            "The correction is sqrt(597 / 537), about 1.054. The slopes already agree to the last digit and the standard errors agree once the degrees of freedom are corrected, which is what xtreg and areg do for you.",
        },
        hints: [
          "d_lemp should be lemp less its firm mean, m_lemp. The other deviations are already written.",
          "With every variable measured as a deviation from a firm mean, there is nothing left for a constant: add noconstant.",
          "regress d_lsales d_lemp d_policy d_t, noconstant",
        ],
        solution:
          "egen m_lsales = mean(lsales), by(firm)\negen m_lemp = mean(lemp), by(firm)\negen m_policy = mean(policy), by(firm)\negen m_t = mean(t), by(firm)\ngenerate d_lsales = lsales - m_lsales\ngenerate d_lemp = lemp - m_lemp\ngenerate d_policy = policy - m_policy\ngenerate d_t = t - m_t\nregress d_lsales d_lemp d_policy d_t, noconstant",
        explanation:
          "The Frisch-Waugh-Lovell theorem is doing the work: the coefficients from regressing deviations on deviations equal the coefficients on the same regressors when the firm dummies are in the model. The R-squared of the demeaned regression, 0.7545, is xtreg's within R-squared. What the hand calculation gets wrong is the standard error, because regress believes it has 597 residual degrees of freedom when sixty means have been estimated in the demeaning step. The correct count, 537, is what xtreg, areg and the dummy regression use.",
      },
      {
        id: "e",
        title: "Clustering by firm",
        prompt:
          "The starter stores the employment standard error from pooled OLS and fixed effects, conventional and clustered. Complete the last model, a fixed-effects regression with standard errors clustered by firm, and compare how much clustering changes each standard error.",
        checks: [
          {
            id: "clustvar",
            label: "Standard errors are clustered by firm",
            kind: "text",
            expr: "e(clustvar)",
            equals: "firm",
            message:
              "Complete the vce() option in the last xtreg with cluster firm so that e(clustvar) is firm.",
          },
          {
            id: "nclust",
            label: "The model has 60 clusters",
            kind: "value",
            expr: "e(N_clust)",
            equals: 60,
            message:
              "e(N_clust) should be 60. Cluster on firm, not on year or on an indicator.",
          },
          {
            id: "se_fe_cl",
            label: "The clustered fixed-effects standard error is stored",
            kind: "value",
            expr: "se_fe_cl",
            message:
              "se_fe_cl should hold _se[lemp] from xtreg lsales lemp policy t, fe vce(cluster firm).",
          },
          {
            id: "se_pooled_cl",
            label: "The clustered pooled standard error is stored",
            kind: "value",
            expr: "se_pooled_cl",
            message:
              "se_pooled_cl should hold _se[lemp] from the pooled regression with vce(cluster firm). Run the lines the starter gives, in order.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "In the pooled regression, by what factor does clustering by firm multiply the conventional standard error of lemp? Give two decimals.",
          expr: "se_pooled_cl / se_pooled",
          decimals: 2,
          mistakes: [
            {
              expr: "se_fe_cl / se_fe",
              message:
                "That is the same ratio for the fixed-effects model, which is close to one. The question asks about the pooled regression.",
            },
          ],
          feedback:
            "Clustering multiplies the pooled standard error by about 2.43 but changes the fixed-effects one by only a few percent, and it lowers it slightly. Pooled residuals contain the firm effect, which is the same in every year of a firm and makes them strongly correlated within the firm.",
        },
        hints: [
          "The last xtreg should be the fixed-effects model again, with the vce option naming the clustering variable.",
          "vce(cluster firm)",
          "xtreg lsales lemp policy t, fe vce(cluster firm)",
        ],
        solution:
          "quietly regress lsales lemp policy t\nscalar se_pooled = _se[lemp]\nquietly regress lsales lemp policy t, vce(cluster firm)\nscalar se_pooled_cl = _se[lemp]\nquietly xtreg lsales lemp policy t, fe\nscalar se_fe = _se[lemp]\nxtreg lsales lemp policy t, fe vce(cluster firm)\nscalar se_fe_cl = _se[lemp]",
        explanation:
          "In the pooled model the conventional standard error treats 600 rows as independent. They are not: the firm effect sits in the residual and repeats across a firm's ten years, so the conventional formula is far too optimistic and clustering corrects it substantially. Once the firm intercepts are in the model, what is left in the residual is almost independent over time in this simulation, so clustering matters little for the fixed-effects standard error. That is a property of these synthetic data, not a licence to skip clustering: with real panels, serial correlation in the remaining errors is common, and the clustered standard error is the safer default when the number of firms is large.",
      },
    ],
    takeaway:
      "Pooled, within, absorbed and dummy-variable estimates of a slope are the same or different for a reason you can name: the first mixes firms with themselves over time, and the other three are one computation reported three ways.",
  },

  {
    id: "panel-random-effects-hausman",
    set: "panel",
    title: "Random effects, the Hausman comparison and what a rejection means",
    level: "Advanced",
    minutes: 40,
    dataset: "firms",
    skills: [
      "xtreg, re",
      "estimates store",
      "hausman",
      "Mundlak test",
      "clustered standard errors",
      "time-invariant regressors",
    ],
    brief: [
      "A colleague prefers random effects because it estimates the effect of exporting, which fixed effects cannot, and because its standard errors are smaller. You have sixty fictional firms over ten years; the data are synthetic. Your task is to compare the two estimators, run the Hausman test, see which coefficient it objects to, and decide what the result does and does not license.",
      "Run your do-file and check each part. Checks read your session, so run everything up to the part you are checking.",
    ],
    starter: `* Random effects, the Hausman comparison and what a rejection means
* Synthetic data: sixty fictional firms, 2012 to 2021.
sysuse firms, clear
xtset firm year
generate lsales = ln(sales)
generate lemp = ln(employees)
generate t = year - 2012

* Part a: random effects
____ lsales lemp policy t, re
estimates store re

* Part b: fixed effects and the Hausman test
xtreg lsales lemp policy t, fe
estimates store fe
hausman ____ ____, sigmamore

* Part c: which coefficient moves?
estimates restore re
scalar b_lemp_re = _b[lemp]
scalar b_policy_re = _b[policy]
estimates restore fe
scalar b_lemp_fe = _b[lemp]
scalar b_policy_fe = ____

* Part d: a comparison that allows clustering
egen lemp_bar = mean(lemp), by(firm)
egen policy_bar = mean(policy), by(firm)
xtreg lsales lemp policy t lemp_bar policy_bar, re vce(cluster ____)
test ____ policy_bar

* Part e: estimating the exporter effect
xtreg lsales lemp policy t lemp_bar policy_bar ____, re vce(cluster firm)
`,
    parts: [
      {
        id: "a",
        title: "Random effects",
        prompt:
          "Fit the random-effects model of log sales on log employees, policy and a linear trend, and store the estimates as re. Read theta, which xtreg stores in e(theta).",
        checks: [
          {
            id: "cmd",
            label: "The last model is xtreg",
            kind: "text",
            expr: "e(cmd)",
            equals: "xtreg",
            message:
              "The last estimation command should be xtreg, which fits panel models after xtset.",
          },
          {
            id: "model",
            label: "It is the random-effects model",
            kind: "text",
            expr: "e(model)",
            equals: "re",
            message:
              "Add the option re after the comma to fit random effects by generalised least squares.",
          },
          {
            id: "lemp",
            label: "The employment coefficient matches the specification",
            kind: "value",
            expr: "_b[lemp]",
            message:
              "The lemp coefficient differs from the random-effects fit of lsales on lemp, policy and t. Check the variable list.",
          },
          {
            id: "theta",
            label: "theta matches the fitted model",
            kind: "value",
            expr: "e(theta)",
            message:
              "e(theta) is the quasi-demeaning weight of the fitted random-effects model. Fit xtreg ..., re on the same variables.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is theta, the share of each firm's mean subtracted from every variable before the generalised least squares regression? Give two decimals.",
          expr: "e(theta)",
          decimals: 2,
          mistakes: [
            {
              expr: "e(rho)",
              message:
                "rho is the fraction of the error variance due to the firm effect. theta is a function of it and of the number of years, stored separately.",
            },
          ],
          feedback:
            "Theta is about 0.82. Random effects subtracts 82 percent of each firm's mean, close to the full demeaning of fixed effects, which subtracts 100 percent. With ten years per firm and a large share of the error variance in the firm effect, the two estimators lean on much the same variation.",
        },
        hints: [
          "The estimator option for random effects is two letters.",
          "Name the stored estimates with estimates store re, which the starter does for you.",
          "xtreg lsales lemp policy t, re",
        ],
        solution:
          "sysuse firms, clear\nxtset firm year\ngenerate lsales = ln(sales)\ngenerate lemp = ln(employees)\ngenerate t = year - 2012\nxtreg lsales lemp policy t, re\nestimates store re",
        explanation:
          "Random effects treats each firm's effect as a random draw that is uncorrelated with the regressors, and uses both within and between variation. Its generalised least squares transformation subtracts theta times the firm mean from every variable, with theta = 1 - sqrt(sigma_e^2 / (sigma_e^2 + T sigma_u^2)). Fixed effects is the special case in which theta is one. As the share of error variance due to the firm effect and the number of years grow, theta approaches one. The cost of the extra efficiency is the assumption that corr(u_i, X) is zero, printed in the header as an assumption rather than a finding.",
      },
      {
        id: "b",
        title: "The Hausman test",
        prompt:
          "Fit the fixed-effects model, store it as fe, and run the Hausman test with the fixed-effects model first and random effects second, using the sigmamore option. Read the p-value.",
        checks: [
          {
            id: "chi2",
            label: "The Hausman chi-squared statistic matches",
            kind: "value",
            expr: "r(chi2)",
            message:
              "r(chi2) should come from hausman fe re, sigmamore. Put the consistent estimator, fe, first and the efficient one, re, second.",
          },
          {
            id: "p",
            label: "The Hausman p-value matches",
            kind: "value",
            expr: "r(p)",
            tol: 1e-6,
            message:
              "r(p) should come from hausman fe re, sigmamore, with both estimates stored under the names fe and re.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "What does the test conclude at the 5 percent level?",
          answers: [
            "It rejects: the fixed-effects and random-effects estimates differ by more than sampling error allows if corr(u_i, X) were zero",
            "It does not reject: the two sets of coefficients are close, so random effects is safe",
            "It rejects because the firm effects are jointly different from zero",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The p-value is about 0.0001, far below 0.05. The coefficients on employment differ by about 0.29, which is many standard errors of the difference.",
            "The Hausman test compares two sets of coefficients. The test that all firm effects are zero is the F test printed at the foot of the xtreg, fe output, which is a different hypothesis.",
          ],
          feedback:
            "The statistic is about 18.2 and the p-value about 0.0001, so the data reject the hypothesis that random effects and fixed effects estimate the same coefficients. Under the null both are consistent and random effects is efficient; under the alternative only fixed effects is consistent.",
        },
        hints: [
          "hausman takes two stored estimates: the one that is consistent under both hypotheses first, the efficient one second.",
          "The names you stored are fe and re.",
          "xtreg lsales lemp policy t, fe; estimates store fe; hausman fe re, sigmamore",
        ],
        solution:
          "xtreg lsales lemp policy t, fe\nestimates store fe\nhausman fe re, sigmamore",
        explanation:
          "The Hausman statistic asks whether the gap between the two coefficient vectors is larger than would arise if random effects were consistent. The sigmamore option uses the same estimate of the error variance in both variance matrices, which keeps the difference of the two matrices well behaved; the default can produce a negative or odd statistic in finite samples. This runtime reports the degrees of freedom as the rank of that difference and may print a note when it is less than the number of coefficients. The test has real limits. It needs random effects to be efficient under the null, so it cannot be used with clustered or robust standard errors, and it is an omnibus test that does not say which coefficient is responsible.",
      },
      {
        id: "c",
        title: "Which coefficient moves?",
        prompt:
          "Recover the lemp and policy coefficients from each stored model into scalars, as the starter lays out. Compare the two estimators coefficient by coefficient.",
        checks: [
          {
            id: "re_lemp",
            label: "The random-effects lemp coefficient is stored",
            kind: "value",
            expr: "b_lemp_re",
            message:
              "b_lemp_re should hold _b[lemp] from the random-effects model, after estimates restore re.",
          },
          {
            id: "fe_lemp",
            label: "The fixed-effects lemp coefficient is stored",
            kind: "value",
            expr: "b_lemp_fe",
            message:
              "b_lemp_fe should hold _b[lemp] from the fixed-effects model, after estimates restore fe.",
          },
          {
            id: "fe_policy",
            label: "The fixed-effects policy coefficient is stored",
            kind: "value",
            expr: "b_policy_fe",
            message:
              "Fill the blank with _b[policy], so that b_policy_fe holds the policy coefficient from the fixed-effects model.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By how much does the random-effects coefficient on lemp exceed the fixed-effects one? Give three decimals.",
          expr: "b_lemp_re - b_lemp_fe",
          decimals: 3,
          mistakes: [
            {
              expr: "b_policy_re - b_policy_fe",
              message:
                "That is the gap for policy, which is almost zero. The question asks about lemp.",
            },
          ],
          feedback:
            "The employment coefficients differ by about 0.294 while the policy coefficients differ by about 0.0002. The test's rejection comes from lemp, not from policy.",
        },
        hints: [
          "estimates restore makes a stored model the active one, so _b[] and _se[] refer to it.",
          "Each scalar line copies a coefficient out of the model that is active.",
          "estimates restore fe, then scalar b_policy_fe = _b[policy].",
        ],
        solution:
          "estimates restore re\nscalar b_lemp_re = _b[lemp]\nscalar b_policy_re = _b[policy]\nestimates restore fe\nscalar b_lemp_fe = _b[lemp]\nscalar b_policy_fe = _b[policy]",
        explanation:
          "A rejection of the whole vector is rarely informative about every element. Employment is the coefficient that moves: firms with high unobserved quality have high employment, and random effects partly credits that quality to employment, as the pooled regression did. Policy barely moves because adoption was assigned by firm number, unrelated to the firm effect, so random effects estimates it consistently even though the model as a whole fails the Hausman test. The test is a statement about the whole specification, and the coefficients you care about may still be fine.",
      },
      {
        id: "d",
        title: "A comparison that allows clustering",
        prompt:
          "Add each firm's mean of lemp and of policy to the random-effects model and cluster by firm. Test the two means jointly with test: this is the Mundlak version of the Hausman comparison, and it remains valid with clustered standard errors.",
        checks: [
          {
            id: "clustvar",
            label: "Standard errors are clustered by firm",
            kind: "text",
            expr: "e(clustvar)",
            equals: "firm",
            message:
              "Cluster on firm: vce(cluster firm) after the comma, so that e(clustvar) is firm.",
          },
          {
            id: "lemp",
            label: "The lemp coefficient matches the specification",
            kind: "value",
            expr: "_b[lemp]",
            message:
              "The lemp coefficient differs from the random-effects model with lemp_bar and policy_bar added. Check that both means are in the variable list.",
          },
          {
            id: "chi2",
            label: "The joint test of the two means matches",
            kind: "value",
            expr: "r(chi2)",
            message:
              "r(chi2) should come from test lemp_bar policy_bar, which tests that both firm means have zero coefficients.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the coefficient on lemp in this random-effects model with the firm means added? Give three decimals.",
          expr: "_b[lemp]",
          decimals: 3,
          mistakes: [
            {
              expr: "b_lemp_re",
              message:
                "That is the random-effects coefficient without the firm means. Adding lemp_bar changes it.",
            },
          ],
          feedback:
            "It is about 0.936, the fixed-effects estimate. Adding the firm means of the time-varying regressors makes random effects reproduce the within estimator for them.",
        },
        hints: [
          "The model is the random-effects one, with lemp_bar and policy_bar as extra regressors.",
          "Cluster on firm, then test the coefficients on the two means together.",
          "xtreg lsales lemp policy t lemp_bar policy_bar, re vce(cluster firm), then test lemp_bar policy_bar.",
        ],
        solution:
          "egen lemp_bar = mean(lemp), by(firm)\negen policy_bar = mean(policy), by(firm)\nxtreg lsales lemp policy t lemp_bar policy_bar, re vce(cluster firm)\ntest lemp_bar policy_bar",
        explanation:
          "In the Mundlak formulation the firm effect is allowed to depend on the firm means of the regressors. If those means have zero coefficients, the usual random-effects assumption holds. If they do not, the coefficient on the time-varying regressor equals the within estimate, which is why _b[lemp] reproduces the fixed-effects value here, and the means absorb the correlation between the effect and the regressors. The joint test rejects, with chi-squared of about 17.1 on two degrees of freedom, in agreement with the Hausman test. The advantage is practical: it works with cluster-robust standard errors, where hausman does not.",
      },
      {
        id: "e",
        title: "What the rejection does not mean",
        prompt:
          "Add exporter to the model with the two firm means and cluster by firm. Fixed effects cannot estimate it; this specification can. Then decide what the Hausman result does and does not tell you.",
        checks: [
          {
            id: "exporter",
            label: "The exporter coefficient is estimated",
            kind: "value",
            expr: "_b[exporter]",
            message:
              "exporter should have a coefficient: add it to the variable list of the random-effects model with the two firm means.",
          },
          {
            id: "clustvar",
            label: "Standard errors are clustered by firm",
            kind: "text",
            expr: "e(clustvar)",
            equals: "firm",
            message:
              "Keep vce(cluster firm) in the last model, so that e(clustvar) is firm.",
          },
          {
            id: "model",
            label: "The last model is random effects",
            kind: "text",
            expr: "e(model)",
            equals: "re",
            message:
              "The last model should be xtreg with the re option, which is the only one here that can estimate a time-invariant variable.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The Hausman test rejected. Which conclusion does that justify?",
          answers: [
            "Random effects is inconsistent for at least one coefficient; here the disagreement is concentrated in employment, and the policy estimates agree",
            "Every random-effects coefficient is biased and every fixed-effects coefficient is correct",
            "The firm effects are zero, so pooled OLS is preferable",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Fixed effects removes bias from firm-level confounding only. It does not remove bias from time-varying confounders, measurement error or simultaneity, and part c showed that the policy coefficients are nearly identical in the two models.",
            "The firm effects are large: sigma_u is about 0.3 and the F test of zero firm effects rejects decisively. A Hausman rejection is about correlation between the effects and the regressors, not about whether the effects exist.",
          ],
          feedback:
            "A rejection says random effects' assumption fails somewhere. It does not certify fixed effects as correct, and it does not mean every coefficient is wrong.",
        },
        hints: [
          "exporter does not change within a firm, so only a model without firm intercepts can estimate it.",
          "Add it to the variable list before the comma, keeping the two firm means and the clustering.",
          "xtreg lsales lemp policy t lemp_bar policy_bar exporter, re vce(cluster firm)",
        ],
        solution:
          "xtreg lsales lemp policy t lemp_bar policy_bar exporter, re vce(cluster firm)",
        explanation:
          "The correlated random-effects model keeps the within estimates for the time-varying regressors and recovers a coefficient on exporter, about 0.13 with a standard error of about 0.05. That coefficient is only as credible as the assumption that, once the firm means of employment and policy are controlled, nothing else about a firm's quality is related to exporting. In these data exporting was more likely for higher-quality firms, so that assumption is a real one. A Hausman rejection is therefore a reason to move away from plain random effects, not a certificate for fixed effects, and not a claim about every coefficient. State which coefficients you are relying on and why.",
      },
    ],
    takeaway:
      "A Hausman rejection says random effects' independence assumption fails for some coefficient. Find which one, use a comparison that allows clustering, and do not read the result as proof that fixed effects answers your question.",
  },

  {
    id: "panel-dynamics-differences",
    set: "panel",
    title: "Differences, lags and year effects in the firms panel",
    level: "Advanced",
    minutes: 45,
    dataset: "firms",
    skills: [
      "L. and D. operators",
      "first-difference regression",
      "xtreg, fe",
      "testparm",
      "lagged regressors",
      "lagged dependent variables",
    ],
    brief: [
      "The same sixty fictional firms, from 2012 to 2021, are now analysed in changes rather than in levels. The data are synthetic. You will build lagged and differenced variables with the time-series operators, estimate the policy effect by first differences and by the within estimator, ask whether year effects matter in each, and finally try a lagged regressor and a lagged dependent variable to see what each costs.",
      "This interpreter does not yet accept a time-series operator on the dependent variable inside regress, so the starter generates the differenced outcome first. Run your do-file and check each part. Checks read your session, so run everything up to the part you are checking.",
    ],
    starter: `* Differences, lags and year effects in the firms panel
* Synthetic data: sixty fictional firms, 2012 to 2021.
sysuse firms, clear
xtset firm year
generate lsales = ln(sales)
generate lemp = ln(employees)
generate t = year - 2012

* Part a: lag and difference operators
generate dls = ____.lsales
generate dlemp = D.lemp
generate dpol = D.policy
generate lag_ls = ____.lsales
count if missing(dls)

* Part b: first-difference regression
regress dls dlemp dpol, vce(cluster ____)
scalar b_fd = _b[dpol]
scalar se_fd = _se[dpol]

* Part c: the within estimator for the same specification
xtreg lsales lemp policy t, ____ vce(cluster firm)
scalar b_fe = _b[policy]
scalar se_fe = _se[policy]

* Part d: year effects in levels and in differences
quietly xtreg lsales lemp policy i.year, fe vce(cluster firm)
testparm i.year
scalar F_levels = r(F)
regress dls dlemp dpol i.year, vce(cluster firm)
testparm ____.year

* Part e: lagged regressors
xtreg lsales L.lemp policy t, fe vce(cluster firm)
scalar b_lagemp = _b[L.lemp]
xtreg lsales ____.lsales lemp policy t, fe vce(cluster firm)
`,
    parts: [
      {
        id: "a",
        title: "Lags and differences",
        prompt:
          "After xtset, build the first difference of log sales (dls) with the D. operator and the first lag of log sales (lag_ls) with L., alongside the differences of log employees and policy. Count the observations for which dls is missing.",
        checks: [
          {
            id: "dls",
            label: "dls is the first difference of log sales",
            kind: "value",
            expr: "dls[2]",
            message:
              "dls should be D.lsales: in the second row, firm 1's 2013 value, it is lsales for 2013 less lsales for 2012.",
          },
          {
            id: "lag",
            label: "lag_ls is the first lag of log sales",
            kind: "value",
            expr: "lag_ls[2]",
            message:
              "lag_ls should be L.lsales, so that in the second row it holds log sales from 2012, the previous year.",
          },
          {
            id: "missing",
            label: "r(N) counts the missing differences",
            kind: "value",
            expr: "r(N)",
            message:
              "End the part with count if missing(dls). r(N) should be the number of rows without a first difference.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many observations have no first difference of log sales?",
          expr: "r(N)",
          decimals: 0,
          mistakes: [
            {
              value: 1,
              message:
                "D. works within each firm, so every firm loses its own first year, not only the first row of the data.",
            },
          ],
          feedback:
            "Sixty, one for each firm: the 2012 observation has no predecessor. Of the 600 firm-years, 540 can enter a regression in first differences, and the same count applies to a lag.",
        },
        hints: [
          "After xtset, D.x is x minus its value one period earlier in the same firm, and L.x is that earlier value.",
          "The starter's blanks are the operator letters.",
          "generate dls = D.lsales, generate lag_ls = L.lsales, then count if missing(dls).",
        ],
        solution:
          "sysuse firms, clear\nxtset firm year\ngenerate lsales = ln(sales)\ngenerate lemp = ln(employees)\ngenerate t = year - 2012\ngenerate dls = D.lsales\ngenerate dlemp = D.lemp\ngenerate dpol = D.policy\ngenerate lag_ls = L.lsales\ncount if missing(dls)",
        explanation:
          "The operators respect the panel: the value that precedes a firm's first year is missing, never the last year of the previous firm. That is why xtset must come first. Each differencing or lagging step costs one period per firm; differencing twice, or using two lags, would cost two. In a long panel that is negligible. In a short one it removes a large share of the data and, for a lag, the whole first period's information about the outcome.",
      },
      {
        id: "b",
        title: "A first-difference regression",
        prompt:
          "Regress the differenced log sales on the differences of log employees and policy, clustering by firm, and store the policy coefficient and its standard error as b_fd and se_fd. The constant in this regression plays the role of the time trend in levels.",
        checks: [
          {
            id: "n",
            label: "The regression uses 540 observations",
            kind: "value",
            expr: "e(N)",
            equals: 540,
            message:
              "e(N) should be 540: the 60 rows without a first difference drop out. Use the differenced variables dls, dlemp and dpol.",
          },
          {
            id: "clustvar",
            label: "Standard errors are clustered by firm",
            kind: "text",
            expr: "e(clustvar)",
            equals: "firm",
            message:
              "Cluster on firm: vce(cluster firm). Differenced errors are correlated within a firm.",
          },
          {
            id: "b_fd",
            label: "b_fd holds the policy coefficient",
            kind: "value",
            expr: "b_fd",
            message:
              "b_fd should hold _b[dpol] from the first-difference regression, taken straight after it.",
          },
          {
            id: "se_fd",
            label: "se_fd holds its standard error",
            kind: "value",
            expr: "se_fd",
            message:
              "se_fd should hold _se[dpol] from the same regression, with standard errors clustered by firm.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many observations does the regression use?",
          expr: "e(N)",
          decimals: 0,
          mistakes: [
            {
              value: 600,
              message:
                "600 is the number of firm-years. A first-difference regression loses each firm's first year.",
            },
          ],
          feedback:
            "540 observations: 600 firm-years less the 60 first years that have no difference. The coefficient on dpol is about 0.120.",
        },
        hints: [
          "The differenced outcome is dls and the differenced regressors are dlemp and dpol.",
          "Clustering uses the firm identifier.",
          "regress dls dlemp dpol, vce(cluster firm)",
        ],
        solution:
          "regress dls dlemp dpol, vce(cluster firm)\nscalar b_fd = _b[dpol]\nscalar se_fd = _se[dpol]",
        explanation:
          "Differencing removes the firm effect exactly, without any estimation of intercepts: the effect appears in both years and cancels. What remains is how a firm's growth in sales relates to the growth in its employment and to the adoption of the policy. The constant, about 0.032, is the average annual growth in log sales when employment and policy do not change, which is the differenced counterpart of the time trend in levels. Clustering by firm matters because differencing makes the errors of adjacent years correlated.",
      },
      {
        id: "c",
        title: "First differences against the within estimator",
        prompt:
          "Fit the within estimator with the same variables, with a time trend and standard errors clustered by firm, and store its policy coefficient and standard error as b_fe and se_fe. Compare them with the first-difference results.",
        checks: [
          {
            id: "model",
            label: "The last model is the fixed-effects model",
            kind: "text",
            expr: "e(model)",
            equals: "fe",
            message:
              "The last estimation should be xtreg with fe. Fill the blank in the starter with the within-estimator option.",
          },
          {
            id: "b_fe",
            label: "b_fe holds the within estimate of policy",
            kind: "value",
            expr: "b_fe",
            message:
              "b_fe should hold _b[policy] from xtreg lsales lemp policy t, fe vce(cluster firm), taken straight after it.",
          },
          {
            id: "se_fe",
            label: "se_fe holds its clustered standard error",
            kind: "value",
            expr: "se_fe",
            message:
              "se_fe should hold _se[policy] from the same model, with vce(cluster firm).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many times larger is the first-difference standard error of the policy coefficient than the fixed-effects one? Give two decimals.",
          expr: "se_fd / se_fe",
          decimals: 2,
          mistakes: [
            {
              expr: "b_fd / b_fe",
              message:
                "That is the ratio of the coefficients, about 1.12. The question asks for the ratio of the standard errors.",
            },
          ],
          feedback:
            "The first-difference standard error is about 1.75 times the within one. Both are consistent when the regressors are strictly exogenous, but in these data the errors in levels are independent over time, which makes the within estimator the more efficient of the two.",
        },
        hints: [
          "The within estimator is an option of xtreg, placed before vce().",
          "The starter has a blank where the estimator option goes.",
          "xtreg lsales lemp policy t, fe vce(cluster firm)",
        ],
        solution:
          "xtreg lsales lemp policy t, fe vce(cluster firm)\nscalar b_fe = _b[policy]\nscalar se_fe = _se[policy]",
        explanation:
          "With two periods, first differences and fixed effects coincide. With ten they do not, and the two estimates of the policy effect, about 0.120 and 0.107, differ by less than their standard errors but not by nothing. Which is more precise depends on the errors in levels. If they are independent over time, as in this simulation, the differenced errors are negatively autocorrelated, with a first-order correlation near minus one half, and first differences throws away information: that is why its standard error is much larger. If instead the errors follow a random walk, the differenced errors are uncorrelated and first differences is efficient. A large gap between the two estimates, not a small one, is the signal that strict exogeneity may be failing, because the two estimators weight the data differently and respond differently to feedback from past shocks to future regressors.",
      },
      {
        id: "d",
        title: "Year effects in levels and in differences",
        prompt:
          "Test whether year effects matter in each specification. The starter tests i.year jointly in the levels model and stores that F as F_levels. Now regress the differenced outcome on the differenced regressors plus i.year, cluster by firm, and test the year indicators with testparm.",
        checks: [
          {
            id: "levels",
            label: "The test of year effects in levels is stored",
            kind: "value",
            expr: "F_levels",
            message:
              "F_levels should hold r(F) from testparm i.year after xtreg lsales lemp policy i.year, fe vce(cluster firm). Run the starter's lines in order.",
          },
          {
            id: "F",
            label: "The test of year effects in differences matches",
            kind: "value",
            expr: "r(F)",
            message:
              "r(F) should come from testparm i.year after regress dls dlemp dpol i.year, vce(cluster firm). Complete the blank with i.",
          },
          {
            id: "df",
            label: "The test has the right numerator degrees of freedom",
            kind: "value",
            expr: "r(df)",
            message:
              "r(df) should count the year indicators in the differenced regression, which has no 2012 observation. Use i.year in the regress command.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the F statistic from testparm i.year in the first-difference regression? Give two decimals.",
          expr: "r(F)",
          decimals: 2,
          mistakes: [
            {
              expr: "F_levels",
              message:
                "That is the F statistic for year effects in the levels model. The question asks about the regression in differences.",
            },
          ],
          feedback:
            "F is about 1.57 with a p-value near 0.15 on 8 and 59 degrees of freedom, against about 20.6 in levels. Year effects are jointly large in levels and not distinguishable from zero in differences.",
        },
        hints: [
          "testparm takes a factor-variable list. The year indicators in the differenced regression are the ones that remain after the first year is lost.",
          "testparm i.year, after the regress command with i.year in it.",
          "regress dls dlemp dpol i.year, vce(cluster firm), then testparm i.year.",
        ],
        solution:
          "quietly xtreg lsales lemp policy i.year, fe vce(cluster firm)\ntestparm i.year\nscalar F_levels = r(F)\nregress dls dlemp dpol i.year, vce(cluster firm)\ntestparm i.year",
        explanation:
          "In levels the year effects are strong because log sales rise steadily with the calendar: a common drift is a year effect. Differencing turns a steady drift into a constant, and the constant is already in the first-difference regression. The year indicators in differences therefore test only for departures from a steady drift, and there are few. The policy coefficient is stable across these specifications, 0.106 with year effects in levels and 0.120 in differences, which is reassuring. If the policy rolled out in two waves, 2016 and 2019, that rollout correlated with aggregate shocks, the year effects would matter in both, and a joint test would be the first thing to run.",
      },
      {
        id: "e",
        title: "Lagged regressors and a lagged outcome",
        prompt:
          "The starter fits the within model with last year's employment in place of this year's, and stores its coefficient as b_lagemp. Now fit the within model with the lagged log sales, L.lsales, as a regressor alongside lemp, policy and t, clustering by firm. Read the sample size and the coefficient on L.lsales.",
        checks: [
          {
            id: "n",
            label: "The model uses 540 observations",
            kind: "value",
            expr: "e(N)",
            equals: 540,
            message:
              "e(N) should be 540: each firm loses its first year because L.lsales is missing there.",
          },
          {
            id: "lag",
            label: "The coefficient on L.lsales matches the specification",
            kind: "value",
            expr: "_b[L.lsales]",
            message:
              "The L.lsales coefficient differs from xtreg lsales L.lsales lemp policy t, fe vce(cluster firm). Check the operator and the variable list.",
          },
          {
            id: "lagemp",
            label: "b_lagemp holds the lagged-employment coefficient",
            kind: "value",
            expr: "b_lagemp",
            message:
              "b_lagemp should hold _b[L.lemp] from xtreg lsales L.lemp policy t, fe vce(cluster firm). Run the starter's lines in order.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The coefficient on L.lsales is about -0.12, although sales in these data depend on current employment and firm quality and not on last year's sales. What explains a negative value?",
          answers: [
            "Including a lagged dependent variable with fixed effects makes the lag correlated with the demeaned error, which biases its coefficient downward in short panels",
            "Firms whose sales were high last year are mechanically forced to fall this year",
            "The policy variable absorbs the dynamics, which pushes the lag negative",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Nothing in the simulation pulls sales back toward a mean. The coefficient is negative because of how the within transformation interacts with the lag, not because of anything the firms do.",
            "Policy does not generate dynamics in these data, and the coefficient on policy moves by only about 0.01 when the lag is added. The explanation is in the estimator, not in the policy variable.",
          ],
          feedback:
            "This is the Nickell bias. After demeaning, last year's outcome is correlated with the demeaned current error, because the firm mean of the outcome contains that error. For a panel of this length with no true persistence, the bias is about minus one over T minus one, near -0.11.",
        },
        hints: [
          "L.lemp and L.lsales go in the variable list like any regressor: the operator works after xtset.",
          "The starter's blank is the operator letter.",
          "xtreg lsales L.lsales lemp policy t, fe vce(cluster firm)",
        ],
        solution:
          "xtreg lsales L.lemp policy t, fe vce(cluster firm)\nscalar b_lagemp = _b[L.lemp]\nxtreg lsales L.lsales lemp policy t, fe vce(cluster firm)",
        explanation:
          "A lagged regressor is harmless to the logic of fixed effects, though it costs the first year of each firm and answers a different question: last year's employment is associated with this year's sales through persistence in employment, so its coefficient, about 0.55, is not an elasticity of the same kind. A lagged dependent variable is different. In the within-transformed model the demeaned lag contains every error in the firm's history except the current one, and the demeaned current error contains each of those errors with weight one over T, so the two are negatively correlated by construction and the coefficient is biased downward, with a bias of the order of minus one over T minus one when the true persistence is small. Here the true coefficient is zero, and the estimate is -0.12. This is why dynamic panels with short T are estimated by instrumenting the lag, as in Arellano and Bond, and why a significant negative lag in a fixed-effects regression is a reason for caution rather than evidence of mean reversion.",
      },
    ],
    takeaway:
      "Every lag and difference costs a period per firm, first differences and fixed effects answer the same question with different efficiency, and a lagged outcome in a fixed-effects model carries a short-panel bias that has nothing to do with the firms.",
  },
];
