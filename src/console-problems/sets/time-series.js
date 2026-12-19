// Console problems: time-series. See ../schema.js for the shape of a problem.
// Every series here is invented (the macro file is simulated), so nothing in
// these problems describes a real economy.
export const TIME_SERIES_PROBLEMS = [
  {
    id: "ts-declare-time-lags",
    set: "time-series",
    title: "Declaring time and building lags",
    level: "Introductory",
    minutes: 25,
    dataset: "macro",
    skills: [
      "format %tq",
      "tsset",
      "L. F. D. S4. operators",
      "observations lost",
      "gaps",
    ],
    brief: [
      "The macro file holds 120 quarters of an invented economy: growth, inflation, unemployment and a policy rate. Its date variable is a plain integer that counts quarters from a fixed origin, and nothing in the file says so until you tell Stata. Every later step in a time-series analysis rests on this one, and a mistake here is silent: a lag built on the wrong ordering produces a number, not an error.",
      "You will declare the time variable, build lags, a lead and differences with the time-series operators, count what each one costs in observations, and then see what happens to a lag when a quarter is missing. The series are invented, so nothing you find describes a real economy. Work in the editor, run your do-file, then check each part; checks read your session, so run everything up to the part you are checking.",
    ],
    starter: `* Declaring time and building lags
sysuse macro, clear

* Part a: give date a quarterly format and declare it as the time variable
____

* Part b: a lag, a second lag, a lead and a difference of growth
____

* Part c: the change from the same quarter a year earlier
____

* Part d: a regression on four lags, and the observations it uses
____

* Part e: a missing quarter, and two ways to build a lag
____
`,
    parts: [
      {
        id: "a",
        title: "Declare the time variable",
        prompt:
          "Give date the quarterly display format %tq and declare it as the time variable with tsset. Read the line tsset prints: the first and last quarter and the Delta.",
        checks: [
          {
            id: "format",
            label: "date is displayed as a quarter",
            kind: "text",
            expr: ": format date",
            equals: "%tq",
            message:
              "date still has its default display format. Give it the quarterly format with format date %tq.",
          },
          {
            id: "timevar",
            label: "date is the declared time variable",
            kind: "text",
            expr: "r(timevar)",
            equals: "date",
            message:
              "r(timevar) is not date, so the data have not been declared. Run tsset date.",
          },
          {
            id: "unit",
            label: "The time unit is quarterly",
            kind: "text",
            expr: "r(unit)",
            equals: "quarterly",
            message:
              "tsset ran before date had a quarterly format, so the step is a generic unit. Apply format date %tq and run tsset date again.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The file also holds year and quarter. Why would tsset year fail on this file?",
          answers: [
            "Four rows share each year, so year does not identify a single period",
            "tsset accepts only variables that carry a date format",
            "year is stored as text",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "tsset accepts any integer time variable, formatted or not. The trouble with year is something else: look at how many rows share one value.",
            "year is numeric in this file. The trouble is that each year value appears in four rows, one per quarter.",
          ],
          feedback:
            "A time variable has to identify one row per period. year repeats four times, so Stata reports repeated time values and refuses. date takes a different value every quarter.",
        },
        hints: [
          "date holds whole numbers of quarters counted from 1960q1, so 140 is 1995q1. Stata needs a %tq display format to read it that way.",
          "Format first, then declare: the unit tsset reports depends on the format it finds.",
          "format date %tq, then tsset date.",
        ],
        solution: "sysuse macro, clear\nformat date %tq\ntsset date",
        explanation:
          "Once date is formatted, tsset reports 1995q1 to 2024q4 with a Delta of one quarter and leaves the first and last values, the unit and the step in r(). Without the format, tsset still runs on the integers 140 to 259, but it calls the step one unit and prints the dates as numbers. Lags would work either way; the format is what lets you read the output as quarters.",
      },
      {
        id: "b",
        title: "Lags, a lead and a difference",
        prompt:
          "From growth, create g_l1 (growth one quarter earlier), g_l2 (two quarters earlier), g_f1 (growth one quarter ahead) and g_d1 (the change from the previous quarter), using the time-series operators. Then count how many values of g_l2 are missing.",
        checks: [
          {
            id: "l1",
            label: "g_l1 is the one-quarter lag",
            kind: "value",
            expr: "g_l1[10]",
            message:
              "g_l1 should hold growth from the previous quarter. Use generate g_l1 = L.growth.",
          },
          {
            id: "l2",
            label: "g_l2 is the two-quarter lag",
            kind: "value",
            expr: "g_l2[10]",
            message:
              "g_l2 should hold growth from two quarters earlier. Use L2.growth, with the 2 after the L.",
          },
          {
            id: "f1",
            label: "g_f1 is the one-quarter lead",
            kind: "value",
            expr: "g_f1[10]",
            message:
              "g_f1 should hold next quarter's growth. The lead operator is F.growth.",
          },
          {
            id: "d1",
            label: "g_d1 is the first difference",
            kind: "value",
            expr: "g_d1[10]",
            message:
              "g_d1 should be growth minus last quarter's growth. Use D.growth.",
          },
          {
            id: "missing",
            label: "r(N) counts the missing values of g_l2",
            kind: "value",
            expr: "r(N)",
            message:
              "Count the rows where g_l2 is missing with count if missing(g_l2); count leaves its result in r(N).",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many values of g_l2 are missing?",
          expr: "r(N)",
          decimals: 0,
          mistakes: [
            {
              value: 1,
              message:
                "One missing value is what a one-quarter lag loses. A two-quarter lag has no value for the first two quarters.",
            },
          ],
          feedback:
            "A lag of k quarters has no value for the first k quarters, because the data begin there. g_f1 loses the last quarter in the same way, and g_d1 loses the first.",
        },
        hints: [
          "Each operator is written in front of the variable with a dot: L.growth is the lag, L2.growth the second lag.",
          "generate g_l1 = L.growth, and likewise L2., F. and D. for the others.",
          "count if missing(g_l2) puts the count in r(N).",
        ],
        solution:
          "generate g_l1 = L.growth\ngenerate g_l2 = L2.growth\ngenerate g_f1 = F.growth\ngenerate g_d1 = D.growth\ncount if missing(g_l2)",
        explanation:
          "L.growth is growth one quarter earlier, L2.growth two quarters earlier, F.growth one quarter ahead, and D.growth is growth minus L.growth. The operators shift by date, not by row position, which is why they need tsset. A lag of k loses the first k quarters; a lead loses the last; a first difference loses the first. Here g_l2 has 2 missing values, g_l1 and g_d1 have 1 each, and g_f1 is missing in 2024q4.",
      },
      {
        id: "c",
        title: "The change from a year earlier",
        prompt:
          "Create g_s4 as the change in growth from the same quarter a year earlier, using the S4. operator. Then summarize g_d1 and g_s4 together, listing g_s4 last, and compare how many observations each has and how large their standard deviations are.",
        checks: [
          {
            id: "s4",
            label: "g_s4 is the four-quarter difference",
            kind: "value",
            expr: "g_s4[10]",
            message:
              "g_s4 should be growth minus growth four quarters earlier. The operator is S4.growth.",
          },
          {
            id: "n",
            label: "The last summary was of g_s4",
            kind: "value",
            expr: "r(N)",
            message:
              "r(N) should come from summarize g_d1 g_s4, which leaves the last variable's results in r(). List g_s4 last.",
          },
          {
            id: "sd",
            label: "r(sd) holds the standard deviation of g_s4",
            kind: "value",
            expr: "r(sd)",
            message:
              "r(sd) should be the standard deviation of g_s4. Summarize both variables in one command with g_s4 last.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is the standard deviation of g_s4? Give two decimals.",
          expr: "r(sd)",
          decimals: 2,
          mistakes: [
            {
              value: 1.19,
              message:
                "1.19 is the standard deviation of g_d1, the quarterly change in the row above. The question is about g_s4.",
            },
          ],
          feedback:
            "The four-quarter change has a larger standard deviation than the quarterly change, and 116 observations to the quarterly change's 119.",
        },
        hints: [
          "S4.growth is growth minus growth four quarters earlier. It is a difference over four quarters, not four differences.",
          "generate g_s4 = S4.growth, then summarize g_d1 g_s4.",
        ],
        solution: "generate g_s4 = S4.growth\nsummarize g_d1 g_s4",
        explanation:
          "S4.growth is growth minus growth four quarters earlier, so it loses four observations and leaves 116, against 119 for the quarterly difference. It equals the sum of four consecutive quarterly changes. Its standard deviation, about 1.64, exceeds that of the quarterly change, about 1.19, but it is far below 2.37, which four unrelated quarterly changes would give. In these invented data the quarterly changes are therefore strongly related to one another: when growth moves up, it tends to come back, as a series that does not wander away from its mean must.",
      },
      {
        id: "d",
        title: "Four lags in a regression",
        prompt:
          "Regress growth on its own first four lags using the L(1/4). shorthand, without creating new variables. Then test that the coefficients on the second, third and fourth lags are jointly zero. Note how many observations the regression uses.",
        checks: [
          {
            id: "n",
            label: "The regression used its four-lag sample",
            kind: "value",
            expr: "e(N)",
            message:
              "e(N) should be the sample of regress growth L(1/4).growth. A regression on four lags starts four quarters into the data; check that the lag list is L(1/4).growth.",
          },
          {
            id: "k",
            label: "The model has four lag terms",
            kind: "value",
            expr: "e(df_m)",
            message:
              "The model should have four regressors, the first four lags of growth. Write the regressor as L(1/4).growth.",
          },
          {
            id: "test",
            label: "The joint test of lags 2 to 4 was run",
            kind: "value",
            expr: "r(p)",
            message:
              "r(p) should come from test L2.growth L3.growth L4.growth, run after the regression.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many of the 120 quarters does this regression lose to its lags?",
          expr: "_N - e(N)",
          decimals: 0,
          mistakes: [
            {
              value: 1,
              message:
                "One quarter is what a single lag loses. With lags up to four, the first four quarters have no complete set of lags.",
            },
          ],
          feedback:
            "The longest lag sets the loss: with L4 as the oldest regressor the first four quarters drop out and 116 remain.",
        },
        hints: [
          "L(1/4).growth stands for L.growth L2.growth L3.growth L4.growth.",
          "After regress, test takes the coefficients by name: test L2.growth L3.growth L4.growth.",
        ],
        solution:
          "regress growth L(1/4).growth\ntest L2.growth L3.growth L4.growth",
        explanation:
          "The regression uses 116 quarters: the first four lack a complete set of lags. The joint test of the second to fourth lags asks whether anything beyond last quarter's growth helps; its p-value is about 0.92, so in this sample it does not. Adding lags always costs observations, and a model compared across different numbers of lags is compared on different samples unless the sample is held fixed, which is why lag-selection commands such as varsoc fix a common sample.",
      },
      {
        id: "e",
        title: "A missing quarter",
        prompt:
          "Suppose 2010q2 is missing from the file. Drop that row (year is 2010 and quarter is 2) and declare time again with tsset date, and note what tsset says. Then build g_bad as growth[_n-1], which takes the previous row, and g_good as L.growth, which takes the previous quarter. Finish by regressing growth on L.growth.",
        checks: [
          {
            id: "rows",
            label: "One row was dropped",
            kind: "observations",
            message:
              "Memory should hold 119 rows. Drop only 2010q2: drop if year == 2010 & quarter == 2.",
          },
          {
            id: "differ",
            label: "The two lags disagree on the right number of rows",
            kind: "count",
            if: "g_bad != g_good",
            message:
              "Create g_bad = growth[_n-1] and g_good = L.growth after dropping the row; they should differ in exactly the row that follows the gap.",
          },
          {
            id: "n",
            label: "The regression used the right sample",
            kind: "value",
            expr: "e(N)",
            message:
              "e(N) should come from regress growth L.growth run on the data with the gap, using the operator L.growth rather than g_bad.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many observations does regress growth L.growth use now?",
          expr: "e(N)",
          decimals: 0,
          mistakes: [
            {
              value: 118,
              message:
                "118 allows for the first quarter's missing lag but not for the quarter after the gap. 2010q3 has no 2010q2 to look back to, so its lag is missing as well.",
            },
            {
              value: 119,
              message:
                "119 is the number of rows in memory. The first quarter has no lag, and so does the quarter after the gap.",
            },
          ],
          feedback:
            "Two lags are missing: the first quarter, which has no past, and 2010q3, whose previous quarter is not in the data. L.growth leaves a missing value where the calendar has a hole instead of reaching back to the wrong row.",
        },
        hints: [
          "growth[_n-1] means the value in the previous row, whatever date that row has.",
          "After the drop, run tsset date again. It will say the sample has a gap.",
          "drop if year == 2010 & quarter == 2, then tsset date, generate g_bad = growth[_n-1], generate g_good = L.growth.",
        ],
        solution:
          "drop if year == 2010 & quarter == 2\ntsset date\ngenerate g_bad = growth[_n-1]\ngenerate g_good = L.growth\nregress growth L.growth",
        explanation:
          "After the drop, tsset reports 1995q1 to 2024q4 but with a gap and leaves a gap count in r(gaps). Row position and calendar no longer agree. growth[_n-1] takes the previous row, so for 2010q3 it quietly returns 2010q1's growth, labelled as the previous quarter's. L.growth looks up the previous quarter by date, finds none, and leaves a missing value. The two variables differ in that one row, and the regression drops it: 117 observations, from 119 rows less the first quarter and the quarter after the gap. One bad row is small here, but the same error repeated through a long file with many gaps is invisible in the output.",
      },
    ],
    takeaway:
      "Declare time first and build lags with L., D. and S4. rather than row positions: the operators follow the calendar, so they leave a missing value at a gap, and every lag costs observations you should count.",
  },

  {
    id: "ts-persistence-ar",
    set: "time-series",
    title: "How long does growth remember?",
    level: "Intermediate",
    minutes: 35,
    dataset: "macro",
    skills: [
      "corrgram",
      "AR(1) by regress",
      "AR(1) by arima",
      "implied mean",
      "varsoc",
      "residual autocorrelation",
    ],
    brief: [
      "In the invented macro file, growth looks as though this quarter carries something over from the last. This problem measures that memory with autocorrelations, estimates it as a first-order autoregression by least squares and by maximum likelihood, decides how many lags the series needs, and then checks whether the fitted model has left any structure behind.",
      "The data are simulated, so a result describes these 120 quarters and nothing outside them. The starter declares time for you. Work in the editor, run your do-file, then check each part; checks read your session, so run everything up to the part you are checking.",
    ],
    starter: `* How long does growth remember?
sysuse macro, clear
format date %tq
tsset date

* Part a: autocorrelations of growth
____

* Part b: AR(1) by least squares, and the mean it implies
____

* Part c: the same AR(1) by maximum likelihood
____

* Part d: how many lags does growth need?
____

* Part e: do the AR(1) residuals still show autocorrelation?
____
`,
    parts: [
      {
        id: "a",
        title: "Read the autocorrelations",
        prompt:
          "Use corrgram to print the autocorrelations (AC) and partial autocorrelations (PAC) of growth up to eight lags. Read both columns for the first few lags.",
        checks: [
          {
            id: "lags",
            label: "Eight lags were computed",
            kind: "value",
            expr: "r(lags)",
            equals: 8,
            message:
              "r(lags) should be 8. Ask for eight lags with the lags(8) option.",
          },
          {
            id: "ac1",
            label: "The first autocorrelation is of growth",
            kind: "value",
            expr: "r(ac1)",
            message:
              "r(ac1) differs from the first autocorrelation of growth. Run corrgram growth, lags(8) after tsset date.",
          },
          {
            id: "pac2",
            label: "The second partial autocorrelation is of growth",
            kind: "value",
            expr: "r(pac2)",
            message:
              "r(pac2) differs from the second partial autocorrelation of growth. Check that the variable is growth.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The autocorrelation at lag 1 is about 0.51 and at lag 2 about 0.23, and the partial autocorrelation at lag 2 is about -0.05. With 120 quarters a coefficient needs to be beyond about 0.18 in absolute value to stand out from noise. Which simple model does the early pattern suggest?",
          answers: [
            "An AR(1): the autocorrelations decay by a roughly constant factor and the partial autocorrelation is negligible after lag 1",
            "An AR(2): the partial autocorrelation at lag 2 is the clear signal",
            "A random walk: the autocorrelations stay close to one",
            "White noise: all the autocorrelations are zero",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "A partial autocorrelation of about -0.05 at lag 2 is well inside the noise band. It is the lag 1 value, about 0.51, that stands out.",
            "A random walk has autocorrelations near one at every lag, falling very slowly. Here lag 1 is about 0.51 and lag 2 about 0.23.",
            "The first two autocorrelations, about 0.51 and 0.23, and the Prob>Q column are far from what white noise would give.",
          ],
          feedback:
            "A first-order autoregression has autocorrelations that decay geometrically: 0.51 squared is 0.26, close to the 0.23 at lag 2, and its partial autocorrelations vanish after lag 1.",
        },
        hints: [
          "corrgram takes a variable and a lags() option; the AC and PAC columns come with Q statistics.",
          "corrgram growth, lags(8)",
        ],
        solution:
          "sysuse macro, clear\nformat date %tq\ntsset date\ncorrgram growth, lags(8)",
        explanation:
          "The first autocorrelation, 0.51, is also the first partial autocorrelation by construction. The partial autocorrelation at lag 2, about -0.05, shows that lag 2 adds nothing once lag 1 is in, while the autocorrelation at lag 2 is explained by the lag-1 relation chained twice. The autocorrelations at lags 6 to 8 are about 0.25 to 0.28, which is larger than lags 3 to 5 and worth a second look; part e returns to it after the AR(1) is fitted.",
      },
      {
        id: "b",
        title: "Fit an AR(1) by least squares",
        prompt:
          "Regress growth on its own first lag. Then display the mean of growth that this model implies: the intercept divided by one minus the slope.",
        checks: [
          {
            id: "cmd",
            label: "The model is a regression",
            kind: "text",
            expr: "e(cmd)",
            equals: "regress",
            message:
              "The last estimation command should be regress, with L.growth as the regressor.",
          },
          {
            id: "n",
            label: "The model used 119 quarters",
            kind: "value",
            expr: "e(N)",
            message:
              "e(N) should be 119: all quarters that have a lag. Regress growth on L.growth without restricting the sample.",
          },
          {
            id: "slope",
            label: "The slope is the coefficient on L.growth",
            kind: "value",
            expr: "_b[L.growth]",
            message:
              "The coefficient on L.growth differs. Fit regress growth L.growth, outcome first.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What mean of growth does the fitted AR(1) imply, in percent a year? Give two decimals.",
          expr: "_b[_cons]/(1-_b[L.growth])",
          decimals: 2,
          mistakes: [
            {
              expr: "_b[_cons]",
              message:
                "That is the intercept. In an AR(1) the mean is the intercept divided by one minus the slope.",
            },
            {
              expr: "_b[L.growth]",
              message:
                "That is the slope, the persistence. The question asks for the mean it implies: the intercept divided by one minus the slope.",
            },
          ],
          feedback:
            "The implied mean is the level at which expected growth stops changing: the intercept divided by one minus the slope.",
        },
        hints: [
          "The regressor is the first lag: L.growth. The outcome goes first in regress.",
          "A series with mean m and slope p has intercept m(1 - p); solve for m.",
          "regress growth L.growth, then display _b[_cons]/(1-_b[L.growth]).",
        ],
        solution: "regress growth L.growth\ndisplay _b[_cons]/(1-_b[L.growth])",
        explanation:
          "The slope, about 0.51, is the persistence: a deviation of growth from its mean is expected to be about half as large a quarter later and about a quarter as large two quarters later, which matches the autocorrelations in part a. The intercept, about 1.27, is not the mean. The mean implied by the model is 1.27 divided by 0.49, about 2.61. The regression uses 119 quarters because the first has no lag. Its standard errors assume independent errors, a premise part e examines.",
      },
      {
        id: "c",
        title: "The same model by maximum likelihood",
        prompt:
          "Fit the AR(1) with arima, which estimates by maximum likelihood: arima growth with an AR term of order 1. Compare its AR coefficient and constant with the regression's, and look at the number of observations.",
        checks: [
          {
            id: "cmd",
            label: "The model is an ARIMA fit",
            kind: "text",
            expr: "e(cmd)",
            equals: "arima",
            message: "The last estimation command should be arima.",
          },
          {
            id: "n",
            label: "arima used all 120 quarters",
            kind: "value",
            expr: "e(N)",
            message:
              "e(N) should be 120. Run arima growth, ar(1) on the full data.",
          },
          {
            id: "ar",
            label: "The AR(1) coefficient matches",
            kind: "value",
            expr: "_b[ARMA:L.ar]",
            message:
              "The AR coefficient differs. Fit exactly one autoregressive term: arima growth, ar(1).",
          },
          {
            id: "mean",
            label: "The constant matches",
            kind: "value",
            expr: "_b[growth:_cons]",
            message:
              "The constant differs. It should come from arima growth, ar(1) with no regressors added.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "arima's constant is about 2.57 and the regression intercept was about 1.27. Why do they differ?",
          answers: [
            "arima reports the mean of growth, while regress reports an intercept; the mean is the intercept divided by one minus the slope",
            "arima fits an AR(2), so its constant absorbs the second lag",
            "regress drops the first quarter, which shifts the constant by 1.3",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The ar(1) option fits one autoregressive term only, so no second lag is in the model. Compare the constant with the mean implied by part b.",
            "Dropping the first quarter changes the estimates slightly, not by half their size. The two constants mean different things.",
          ],
          feedback:
            "arima parameterises the model around the mean of the series, so its constant is a mean, near the 2.61 implied by the regression. regress parameterises it with an intercept.",
        },
        hints: [
          "arima takes the dependent variable first; the autoregressive order goes in the ar() option.",
          "arima growth, ar(1)",
        ],
        solution: "arima growth, ar(1)",
        explanation:
          "The AR coefficient is about 0.516 by maximum likelihood against 0.513 by least squares: the two estimators agree closely on an AR(1) of this length. arima uses all 120 quarters, because the first quarter enters the likelihood through the distribution of a stationary series, while regress must drop it for lack of a lag. The constants differ because they are different parameters. arima's constant, about 2.57, is the mean of growth; the regression's intercept, about 1.27, is the mean times one minus the slope. The implied mean from part b, 2.61, is close to arima's estimate but not identical, since the two estimators weight the first quarter differently.",
      },
      {
        id: "d",
        title: "Choose the lag length",
        prompt:
          "Use varsoc to compare autoregressions of growth with up to six lags. Read the AIC, HQIC and SBIC columns, and notice how many observations varsoc uses for every lag order.",
        checks: [
          {
            id: "mlag",
            label: "Up to six lags were compared",
            kind: "value",
            expr: "r(mlag)",
            equals: 6,
            message:
              "r(mlag) should be 6. Ask for six lags with the maxlag(6) option.",
          },
          {
            id: "n",
            label: "The common sample is right",
            kind: "value",
            expr: "r(N)",
            message:
              "r(N) differs. Run varsoc growth, maxlag(6) after tsset date, without restricting the sample.",
          },
          {
            id: "aic1",
            label: "The AIC at one lag matches",
            kind: "value",
            expr: "el(r(stats),2,7)",
            message:
              "The AIC row for one lag differs. Check that the variable is growth and that maxlag is 6.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Which lag order do AIC, HQIC and SBIC all star?",
          answers: ["One lag", "Two lags", "Four lags", "Six lags"],
          correct: 0,
          answerFeedback: [
            null,
            "At two lags all three criteria are a little higher than at one, and the likelihood-ratio test of the second lag has a p-value near 0.66.",
            "The criteria rise from one lag to four. Four lags are fitted, but none of the criteria prefers them.",
            "Only the LR column puts its star at six lags, and that sequential test rejects at 6 with a p-value near 0.04 after finding nothing at lags 2 to 5. The three criteria all prefer one lag.",
          ],
          feedback:
            "All three criteria are lowest at one lag. The likelihood-ratio statistic for adding a second lag is about 0.19, and the criteria's penalty for more parameters outweighs every small gain in fit after lag 1.",
        },
        hints: [
          "varsoc compares lag orders from zero up to maxlag() on one common sample.",
          "varsoc growth, maxlag(6)",
        ],
        solution: "varsoc growth, maxlag(6)",
        explanation:
          "varsoc fits each order on the same quarters, those that can supply six lags, so r(N) is 114 rather than the 119 that an AR(1) can use alone. That is what makes the criteria comparable; comparing AIC values from regressions on different samples is not. All three criteria choose one lag, and the likelihood-ratio column shows why: the second lag adds almost nothing, and the star at six lags in the LR column rests on one marginal test with nothing at lags 2 to 5. The conclusion matches the partial autocorrelations in part a.",
      },
      {
        id: "e",
        title: "Check the AR(1) residuals",
        prompt:
          "Refit the AR(1) by regress, save the residuals as u1 with predict, and run corrgram on u1 up to eight lags. Read the Prob>Q column at lag 8.",
        checks: [
          {
            id: "var",
            label: "u1 exists",
            kind: "variable",
            name: "u1",
            message:
              "Save the residuals in a variable called u1: predict u1, resid, after regress growth L.growth.",
          },
          {
            id: "values",
            label: "u1 holds the AR(1) residuals",
            kind: "value",
            expr: "u1[10]",
            message:
              "u1 differs from the residuals of regress growth L.growth. Refit the AR(1) by regress, then use predict u1, resid.",
          },
          {
            id: "lags",
            label: "Eight lags were computed on u1",
            kind: "value",
            expr: "r(lags)",
            equals: 8,
            message: "Run corrgram u1, lags(8).",
          },
          {
            id: "q8",
            label: "The Q statistic at lag 8 matches",
            kind: "value",
            expr: "r(q8)",
            message:
              "r(q8) differs. The corrgram should be of u1 with eight lags.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is Prob>Q at lag 8 for the AR(1) residuals? Give three decimals.",
          expr: "r(p8)",
          decimals: 3,
          mistakes: [
            {
              expr: "r(q8)",
              message:
                "That is the Q statistic itself. The question asks for its p-value, the Prob>Q column.",
            },
            {
              expr: "r(ac8)",
              message:
                "That is the residual autocorrelation at lag 8. The question asks for the p-value of the Q statistic, the Prob>Q column.",
            },
          ],
          feedback:
            "The p-value is far above 0.05, so there is no evidence against white-noise residuals through eight lags.",
        },
        hints: [
          "predict u1, resid saves residuals from the last regression, so run the regress first.",
          "regress growth L.growth, then predict u1, resid, then corrgram u1, lags(8).",
        ],
        solution:
          "regress growth L.growth\npredict u1, resid\ncorrgram u1, lags(8)",
        explanation:
          "The Q statistic at lag 8 is about 7.9 with a p-value of 0.445: through eight lags, nothing in the residuals departs from white noise. The autocorrelations at lags 6 to 8 that stood out in part a fall to about 0.12 to 0.15 here, inside the noise band, so the AR(1) has absorbed them. That supports using the AR(1)'s standard errors. It is a statement about these 120 invented quarters; a Q test has limited power against structure at particular lags, so a clean result is not proof.",
      },
    ],
    takeaway:
      "Read persistence from the autocorrelations, estimate it as the coefficient on the lag, convert to a mean when you need one (the intercept of a dynamic regression is not the series mean), and check the residuals before trusting the standard errors.",
  },

  {
    id: "ts-unit-roots",
    set: "time-series",
    title: "Unit roots and spurious regression",
    level: "Intermediate",
    minutes: 35,
    dataset: "macro",
    skills: [
      "dfuller",
      "augmenting lags",
      "trend and critical values",
      "random walks",
      "spurious regression",
    ],
    brief: [
      "The Dickey-Fuller test takes a unit root as its null hypothesis and rejects it only when its statistic is more negative than a critical value taken from a nonstandard distribution. The answer depends on the lags and deterministic terms you allow, and a failure to reject is weak evidence, not a finding of a unit root. You will test two series in the invented macro file, vary the specification, and then construct two random walks, which have unit roots by design, to see what a regression of one on the other does.",
      "The macro series and the random walks are invented. Nothing you find shows a real relation between any two series. The starter declares time for you. Work in the editor, run your do-file, then check each part; checks read your session, so run everything up to the part you are checking.",
    ],
    starter: `* Unit roots and spurious regression
sysuse macro, clear
format date %tq
tsset date

* Part a: a first test of inflation
____

* Part b: unemployment with and without augmenting lags
____

* Part c: a deterministic trend and the critical values
____

* Part d: two random walks, and tests on one of them
____

* Part e: regress one walk on the other
____
`,
    parts: [
      {
        id: "a",
        title: "A first Dickey-Fuller test",
        prompt:
          "Test inflation for a unit root with dfuller, with no extra lags. Compare the Z(t) statistic with the 5% critical value.",
        checks: [
          {
            id: "zt",
            label: "Z(t) matches the test of inflation",
            kind: "value",
            expr: "r(Zt)",
            message:
              "r(Zt) differs from the Dickey-Fuller statistic for inflation. Run dfuller inflation with the default options.",
          },
          {
            id: "lags",
            label: "No augmenting lags were used",
            kind: "value",
            expr: "r(lags)",
            equals: 0,
            message:
              "r(lags) should be 0. Run dfuller inflation without a lags() option.",
          },
          {
            id: "n",
            label: "The test used 119 quarters",
            kind: "value",
            expr: "r(N)",
            message:
              "r(N) should be 119, the sample of the test of inflation. Do not restrict the sample.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Z(t) is about -5.34 and the 5% critical value about -2.89. What does the test say?",
          answers: [
            "It rejects the unit root at 5%: Z(t) is below the critical value",
            "It fails to reject the unit root, because Z(t) is far from zero",
            "It proves that inflation is stationary",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The test rejects for statistics more negative than the critical value, not for ones near zero. A value of -5.34 is well past -2.89.",
            "A rejection is evidence against a unit root at a stated error rate. It does not prove stationarity, and the test uses only this sample.",
          ],
          feedback:
            "The null is a unit root and the statistic is well below the critical values at 1%, 5% and 10%, so the test rejects it. That is evidence against a unit root in these 119 quarters, not proof of stationarity.",
        },
        hints: [
          "dfuller takes the variable name and reports Z(t) with critical values at 1%, 5% and 10%.",
          "dfuller inflation",
        ],
        solution:
          "sysuse macro, clear\nformat date %tq\ntsset date\ndfuller inflation",
        explanation:
          "The null hypothesis is that inflation has a unit root, and it is rejected only by a statistic more negative than the critical value. Here Z(t) is about -5.34 against a 1% critical value of about -3.50, so the test rejects decisively, with a p-value close to zero. This is the default specification, with a constant, no trend and no augmenting lags; each of those is a choice, and the next parts change them.",
      },
      {
        id: "b",
        title: "How many lags to allow",
        prompt:
          "Test unemployment twice: first with no augmenting lags, then with four, using lags(4). Compare Z(t) with the 5% critical value each time.",
        checks: [
          {
            id: "lags",
            label: "The last test used four lags",
            kind: "value",
            expr: "r(lags)",
            equals: 4,
            message:
              "r(lags) should be 4. Run the second test as dfuller unemployment, lags(4).",
          },
          {
            id: "zt",
            label: "Z(t) matches the four-lag test",
            kind: "value",
            expr: "r(Zt)",
            message:
              "r(Zt) differs from the four-lag test of unemployment. Check the variable and the lags(4) option.",
          },
          {
            id: "n",
            label: "The four-lag sample is right",
            kind: "value",
            expr: "r(N)",
            message:
              "r(N) should be the sample of the four-lag test, which loses the quarters needed for its lags.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is Z(t) in the four-lag test of unemployment? Give two decimals.",
          expr: "r(Zt)",
          decimals: 2,
          mistakes: [
            {
              value: -3.68,
              message:
                "-3.68 is Z(t) in the test with no lags. The question asks about the second test, with lags(4).",
            },
          ],
          feedback:
            "With four lags Z(t) is about -2.86, which is not below the 5% critical value of about -2.89 but is below the 10% value of about -2.58.",
        },
        hints: [
          "Augmenting lags enter as lags(n) after a comma.",
          "dfuller unemployment, then dfuller unemployment, lags(4).",
        ],
        solution: "dfuller unemployment\ndfuller unemployment, lags(4)",
        explanation:
          "With no lags the test rejects a unit root in unemployment at 1%: Z(t) is about -3.68 against -3.50. With four lags Z(t) is about -2.86, which misses the 5% critical value, about -2.89, by a hair (the p-value is 0.050) and rejects only at 10%. The verdict at the margin depends on a modelling choice. Lags are meant to soak up autocorrelation in the changes, and the ADF regression with one lag, which you can print with the regress option, puts a coefficient of about -0.017, with a standard error of about 0.095, on the lagged difference. There is nothing for extra lags to absorb, so four lags mainly cost power. Report the lag choice and how the conclusion moves with it.",
      },
      {
        id: "c",
        title: "A deterministic trend",
        prompt:
          "Repeat the test on unemployment with a deterministic trend and two augmenting lags: dfuller with the trend and lags(2) options. The critical values depend on the specification; read the new 5% value.",
        checks: [
          {
            id: "lags",
            label: "Two lags were used",
            kind: "value",
            expr: "r(lags)",
            equals: 2,
            message: "r(lags) should be 2. Add the lags(2) option.",
          },
          {
            id: "cv",
            label: "The 5% critical value is the trend one",
            kind: "value",
            expr: "r(cv_5)",
            message:
              "r(cv_5) does not match the trend specification. Add the trend option, which changes the critical values.",
          },
          {
            id: "zt",
            label: "Z(t) matches",
            kind: "value",
            expr: "r(Zt)",
            message: "r(Zt) differs. Run dfuller unemployment, trend lags(2).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the 5% critical value for this test? Give two decimals.",
          expr: "r(cv_5)",
          decimals: 2,
          mistakes: [
            {
              value: -2.89,
              message:
                "-2.89 is the 5% critical value for the version with a constant and no trend. The trend option moves it further from zero.",
            },
          ],
          feedback:
            "With a trend the 5% critical value is about -3.45. Z(t) of about -3.95 is below it, so the unit root is rejected at 5% but not at 1%.",
        },
        hints: [
          "trend adds a time trend to the test regression; lags(2) adds two augmenting lags.",
          "dfuller unemployment, trend lags(2)",
        ],
        solution: "dfuller unemployment, trend lags(2)",
        explanation:
          "A trend regressor changes the distribution of the statistic, so the critical values move away from zero: the 5% value goes from about -2.89 to about -3.45. Using the no-trend value with a trended test would reject too often. Z(t) here is about -3.95, so the unit root is rejected at 5% but not at 1% (about -4.03). Whether to include a trend is a question about the series, not a setting to pick the verdict you prefer; an unneeded trend costs power.",
      },
      {
        id: "d",
        title: "Build two random walks",
        prompt:
          "Build series that have unit roots by construction. Set the seed to 2, draw two independent standard normal variables e1 then e2 with rnormal(), and cumulate them into random walks w1 and w2 with sum(). Test w1 for a unit root, then test its first difference D.w1. The walks are invented and independent of each other and of the macro series.",
        checks: [
          {
            id: "w1",
            label: "w1 exists",
            kind: "variable",
            name: "w1",
            message:
              "Create w1 as the running sum of e1: generate w1 = sum(e1).",
          },
          {
            id: "w2",
            label: "w2 exists",
            kind: "variable",
            name: "w2",
            message:
              "Create w2 as the running sum of e2: generate w2 = sum(e2).",
          },
          {
            id: "draw",
            label: "The draws match seed 2, in order",
            kind: "value",
            expr: "w1[120]",
            message:
              "The last value of w1 differs from the walk built with set seed 2, drawing e1 and then e2 with rnormal().",
          },
          {
            id: "zt",
            label: "The last test was of the first difference",
            kind: "value",
            expr: "r(Zt)",
            message:
              "r(Zt) should come from dfuller D.w1, run after dfuller w1.",
          },
          {
            id: "n",
            label: "The difference test used 118 quarters",
            kind: "value",
            expr: "r(N)",
            equals: 118,
            message:
              "r(N) should be 118, the sample of dfuller D.w1: the difference loses a quarter and the test a second.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is Z(t) for the first difference of w1? Give two decimals.",
          expr: "r(Zt)",
          decimals: 2,
          mistakes: [
            {
              value: -1.29,
              message:
                "-1.29 is Z(t) for the level of w1. The question asks about the first difference, D.w1.",
            },
          ],
          feedback:
            "The level of w1 does not reject the unit root, while its first difference rejects decisively: the change in a random walk is white noise.",
        },
        hints: [
          "set seed 2 makes the draws repeatable. Draw e1 first and e2 second.",
          "generate e1 = rnormal(), generate e2 = rnormal(), then generate w1 = sum(e1) and generate w2 = sum(e2).",
          "dfuller w1, then dfuller D.w1; the operator works inside dfuller.",
        ],
        solution:
          "set seed 2\ngenerate e1 = rnormal()\ngenerate e2 = rnormal()\ngenerate w1 = sum(e1)\ngenerate w2 = sum(e2)\ndfuller w1\ndfuller D.w1",
        explanation:
          "For the level of w1, Z(t) is about -1.29 with a p-value of 0.63: the test cannot reject a unit root, which here is true by construction. For its first difference, Z(t) is about -9.37 and the test rejects at any conventional level: the change in a random walk is just the draw e1, a stationary series. That is the meaning of integrated of order one: the level has a unit root and the first difference does not. The Console's random numbers are its own, so do not expect to reproduce these draws in Stata with the same seed.",
      },
      {
        id: "e",
        title: "Regress one walk on the other",
        prompt:
          "Regress w1 on w2 in levels and read the slope, its t statistic and the R-squared. Save the residuals as u and regress them on their own first lag. Then create dw1 and dw2 as the first differences and regress dw1 on dw2.",
        checks: [
          {
            id: "u",
            label: "u holds the levels residuals",
            kind: "value",
            expr: "u[50]",
            message:
              "u should hold the residuals of regress w1 w2, saved with predict u, resid before any differencing.",
          },
          {
            id: "n",
            label: "The differences regression used 119 quarters",
            kind: "value",
            expr: "e(N)",
            message:
              "e(N) should be the sample of regress dw1 dw2, the last model, run on the first differences.",
          },
          {
            id: "slope",
            label: "The differenced slope matches",
            kind: "value",
            expr: "_b[dw2]",
            message:
              "The slope on dw2 differs. Create dw1 = D.w1 and dw2 = D.w2 and regress dw1 dw2.",
          },
          {
            id: "r2",
            label: "The differenced R-squared matches",
            kind: "value",
            expr: "e(r2)",
            message:
              "e(r2) differs from the regression of dw1 on dw2. The last regression should be on the differences.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the t statistic on dw2 in the regression of the differences? Give two decimals.",
          expr: "_b[dw2]/_se[dw2]",
          decimals: 2,
          mistakes: [
            {
              value: -17.5,
              message:
                "-17.5 is the t statistic from the regression in levels. The question asks about the regression of the differences, dw1 on dw2.",
            },
          ],
          feedback:
            "In differences the apparent relation disappears: a t statistic of about -0.65 is nowhere near significance.",
        },
        hints: [
          "The levels regression is regress w1 w2. predict u, resid saves its residuals; regress u L.u gives their persistence.",
          "generate dw1 = D.w1 and generate dw2 = D.w2 create the differences; regress dw1 dw2 is the last model.",
        ],
        solution:
          "regress w1 w2\npredict u, resid\nregress u L.u\ngenerate dw1 = D.w1\ngenerate dw2 = D.w2\nregress dw1 dw2",
        explanation:
          "In levels, w1 on w2 gives a slope of about -0.61 with a t statistic of about -17.5 and an R-squared of about 0.72, yet the two walks were drawn independently and their shocks have a sample correlation of about -0.06. The residuals are highly persistent: regressing them on their own lag gives a coefficient of about 0.91, close to a unit root, which is the signature of a spurious regression. The usual t distribution does not apply because the errors are not stationary. In differences the pretence collapses: the slope has a t statistic of about -0.65 and the R-squared is near 0.004. Persistent but stationary series, which is what the tests in parts a to c suggest for the macro file, raise a different problem, serial correlation in the errors, taken up in the policy-rule problem.",
      },
    ],
    takeaway:
      "A Dickey-Fuller rejection is evidence against a unit root, and the verdict can move with the lags and trend you allow, so report the specification. A regression of one persistent level on another that returns a large t statistic and a residual autocorrelation near one should send you back to the differences.",
  },

  {
    id: "ts-okun-dynamic",
    set: "time-series",
    title: "Unemployment and growth: standard errors and dynamics",
    level: "Advanced",
    minutes: 45,
    dataset: "macro",
    skills: [
      "serial correlation diagnosis",
      "Newey-West standard errors",
      "lagged dependent variable",
      "long-run multiplier",
      "var",
      "vargranger",
    ],
    brief: [
      "An analyst regresses the unemployment rate on GDP growth in the invented macro file, an Okun-style relation. The first regression is simple to run and looks strong. This problem asks whether its standard errors can be trusted, repairs them with Newey-West errors, fits a dynamic version that explains the persistence in unemployment instead of correcting for it, and finishes with a small vector autoregression and a Granger test between inflation and unemployment.",
      "The series are simulated. What you estimate is a relation among these 120 invented quarters, not a finding about any economy, and a Granger test measures predictive content, not causation. The starter declares time for you. Work in the editor, run your do-file, then check each part; checks read your session, so run everything up to the part you are checking.",
    ],
    starter: `* Unemployment and growth: standard errors and dynamics
sysuse macro, clear
format date %tq
tsset date

* Part a: the static regression
____

* Part b: is the error serially correlated?
____

* Part c: Newey-West standard errors
____

* Part d: a dynamic model with lagged unemployment
____

* Part e: inflation and unemployment in a small VAR
____
`,
    parts: [
      {
        id: "a",
        title: "The static regression",
        prompt:
          "Regress unemployment on growth with conventional standard errors. Read the slope and its standard error.",
        checks: [
          {
            id: "cmd",
            label: "The model is a regression",
            kind: "text",
            expr: "e(cmd)",
            equals: "regress",
            message: "The last estimation command should be regress.",
          },
          {
            id: "n",
            label: "The model used 120 quarters",
            kind: "value",
            expr: "e(N)",
            message:
              "e(N) should be 120. Regress unemployment on growth in the full data.",
          },
          {
            id: "slope",
            label: "The slope on growth matches",
            kind: "value",
            expr: "_b[growth]",
            message:
              "The slope on growth differs. Fit regress unemployment growth, outcome first.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is the slope on growth? Give three decimals.",
          expr: "_b[growth]",
          decimals: 3,
          mistakes: [
            {
              expr: "_b[growth]/_se[growth]",
              message:
                "That is the t statistic. The question asks for the coefficient, the first column of the growth row.",
            },
            {
              expr: "_b[_cons]",
              message:
                "That is the intercept. The question asks for the slope on growth.",
            },
          ],
          feedback:
            "A one-point higher growth rate goes with an unemployment rate about 0.19 points lower in these quarters. The standard error beside it is the next thing to examine.",
        },
        hints: [
          "The outcome goes first in regress, then the regressor.",
          "regress unemployment growth",
        ],
        solution:
          "sysuse macro, clear\nformat date %tq\ntsset date\nregress unemployment growth",
        explanation:
          "The slope is about -0.187 with a conventional standard error of about 0.028, so a t statistic near -6.6 and an R-squared near 0.27. Those conventional standard errors assume the errors are independent across quarters. For unemployment, which moves slowly, that is the assumption most likely to fail, and part b checks it.",
      },
      {
        id: "b",
        title: "Diagnose serial correlation",
        prompt:
          "Save the residuals from the static regression as uhat with predict, then regress uhat on its own first lag. The slope on L.uhat is the first-order autocorrelation of the residuals.",
        checks: [
          {
            id: "var",
            label: "uhat exists",
            kind: "variable",
            name: "uhat",
            message:
              "Save the residuals as uhat with predict uhat, resid, straight after the regression.",
          },
          {
            id: "n",
            label: "The residual regression used 119 quarters",
            kind: "value",
            expr: "e(N)",
            message:
              "e(N) should be 119, the quarters that have a lagged residual. Run regress uhat L.uhat.",
          },
          {
            id: "rho",
            label: "The autocorrelation matches",
            kind: "value",
            expr: "_b[L.uhat]",
            message:
              "The coefficient on L.uhat differs. Check that uhat holds the residuals of regress unemployment growth.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is the coefficient on L.uhat? Give two decimals.",
          expr: "_b[L.uhat]",
          decimals: 2,
          mistakes: [
            {
              expr: "e(r2)",
              message:
                "That is the R-squared of the auxiliary regression. The question asks for the coefficient on L.uhat.",
            },
          ],
          feedback:
            "The residuals are strongly autocorrelated: about 0.64 of one quarter's error carries into the next. The conventional standard errors assume this is zero.",
        },
        hints: [
          "predict with the resid option saves the residuals from the last regression.",
          "predict uhat, resid, then regress uhat L.uhat.",
        ],
        solution: "predict uhat, resid\nregress uhat L.uhat",
        explanation:
          "A residual autocorrelation of about 0.64 with a standard error of about 0.07 is not a small departure from independence. Positive serial correlation in the errors, with a regressor that is itself persistent, means the conventional standard error understates the sampling variation of the slope. The coefficient on growth itself is still unbiased if growth is exogenous. Because the Console does not provide estat bgodfrey or estat durbinalt, regressing the residual on its lag is the available check; it is the same idea as the Breusch-Godfrey test, though it ignores the estimation of the original model, so treat it as a first diagnostic.",
      },
      {
        id: "c",
        title: "Newey-West standard errors",
        prompt:
          "Refit the static regression with Newey-West standard errors using newey with lag(4), a lag length that grows slowly with the sample size. The coefficients stay the same; only the standard errors change.",
        checks: [
          {
            id: "cmd",
            label: "The model is newey",
            kind: "text",
            expr: "e(cmd)",
            equals: "newey",
            message:
              "The last estimation command should be newey, which takes the same variable list as regress.",
          },
          {
            id: "lag",
            label: "The maximum lag is four",
            kind: "value",
            expr: "e(lag)",
            equals: 4,
            message:
              "e(lag) should be 4. State the lag with the lag(4) option; newey requires it.",
          },
          {
            id: "se",
            label: "The standard error matches",
            kind: "value",
            expr: "_se[growth]",
            message:
              "The standard error of growth differs. Fit newey unemployment growth, lag(4).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the Newey-West standard error of the slope on growth? Give three decimals.",
          expr: "_se[growth]",
          decimals: 3,
          mistakes: [
            {
              value: 0.028,
              message:
                "0.028 is the conventional standard error from part a. The question asks about the Newey-West regression, which accounts for the serial correlation.",
            },
          ],
          feedback:
            "The Newey-West standard error, about 0.041, is roughly half as large again as the conventional 0.028, as the residual autocorrelation in part b would lead you to expect.",
        },
        hints: [
          "newey is written like regress but needs a lag(#) option for the autocorrelation window.",
          "newey unemployment growth, lag(4)",
        ],
        solution: "newey unemployment growth, lag(4)",
        explanation:
          "The coefficient is unchanged at -0.187. The standard error rises from about 0.028 to about 0.041, so the t statistic falls from about -6.6 to about -4.5. The slope remains clearly different from zero, but the evidence is weaker than the first regression suggested. The lag is a choice: the same regression with lag(1) gives a standard error of about 0.035 and with lag(8) about 0.040, so the answer is not sensitive past a few lags here. A common rule sets the lag near four times (T/100) to the power 2/9, about 4 for 120 quarters.",
      },
      {
        id: "d",
        title: "A dynamic model",
        prompt:
          "Instead of correcting the standard errors, model the persistence: regress unemployment on its own first lag and on growth. Store the long-run multiplier, the slope on growth divided by one minus the coefficient on L.unemployment, in a scalar named lr and display it. Then save the residuals as v and regress them on their own first lag.",
        checks: [
          {
            id: "var",
            label: "v exists",
            kind: "variable",
            name: "v",
            message:
              "Save the residuals of the dynamic model as v with predict v, resid, straight after the regression.",
          },
          {
            id: "values",
            label: "v holds the dynamic model's residuals",
            kind: "value",
            expr: "v[10]",
            message:
              "v differs from the residuals of regress unemployment L.unemployment growth. Fit that model before predict v, resid.",
          },
          {
            id: "n",
            label: "The residual regression used 118 quarters",
            kind: "value",
            expr: "e(N)",
            message:
              "e(N) should be 118. The dynamic model loses the first quarter, and the lagged residual loses another.",
          },
          {
            id: "rho",
            label: "The residual autocorrelation matches",
            kind: "value",
            expr: "_b[L.v]",
            message:
              "The coefficient on L.v differs. Run regress v L.v on the dynamic model's residuals.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the long-run multiplier of growth on unemployment in the dynamic model? Give two decimals.",
          expr: "lr",
          decimals: 2,
          mistakes: [
            {
              value: -0.19,
              message:
                "-0.19 is the slope from the static regression. The question asks for the long-run multiplier from the dynamic model: the growth slope divided by one minus the coefficient on L.unemployment.",
            },
            {
              value: -0.1,
              message:
                "-0.10 is the impact effect, the slope on growth in the dynamic model. The long-run multiplier divides it by one minus the coefficient on L.unemployment.",
            },
          ],
          feedback:
            "The long-run multiplier is the slope on growth divided by one minus the coefficient on lagged unemployment. The impact effect accumulates over time because unemployment carries part of each quarter's change forward.",
        },
        hints: [
          "The regressors are L.unemployment and growth. Lags in regress use the same operator as before.",
          "A coefficient b on growth and c on L.unemployment give a long-run effect of b/(1-c).",
          "regress unemployment L.unemployment growth; scalar lr = _b[growth]/(1-_b[L.unemployment]); predict v, resid; regress v L.v.",
        ],
        solution:
          'regress unemployment L.unemployment growth\nscalar lr = _b[growth] / (1 - _b[L.unemployment])\ndisplay "long-run multiplier: " lr\npredict v, resid\nregress v L.v',
        explanation:
          "In the dynamic model the coefficient on lagged unemployment is about 0.70 and the impact effect of growth is about -0.097, so the long-run multiplier is about -0.097 / 0.304, or -0.32. The static slope, -0.19, is neither: it blends the impact effect and the accumulated effect and leaves the persistence in the error term, which is what part b detected. The dynamic model's residuals show no first-order autocorrelation: the coefficient on L.v is about -0.04 with a standard error of about 0.09. Modelling the dynamics removed the problem that Newey-West only corrected for. The short-run effect, the long-run multiplier and the persistence are three separate quantities that the static slope cannot tell apart; and a lagged dependent variable changes what the coefficient on growth means, so it is not comparable with part a's.",
      },
      {
        id: "e",
        title: "A small VAR and a Granger test",
        prompt:
          "Use varsoc to pick a lag order for inflation and unemployment with up to four lags, fit a VAR with that order using var, and run vargranger. The test in the first row asks whether lagged unemployment helps predict inflation, beyond inflation's own lags.",
        checks: [
          {
            id: "cmd",
            label: "The last model is a VAR",
            kind: "text",
            expr: "e(cmd)",
            equals: "var",
            message: "The last estimation command should be var.",
          },
          {
            id: "lags",
            label: "The VAR has one lag",
            kind: "value",
            expr: "e(mlag)",
            equals: 1,
            message:
              "e(mlag) should be 1, the order varsoc selects for this pair. Fit var inflation unemployment, lags(1).",
          },
          {
            id: "p",
            label: "The Granger p-value matches",
            kind: "value",
            expr: "el(r(gstats),1,3)",
            message:
              "The first row of r(gstats) differs. Run vargranger straight after var inflation unemployment, lags(1).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the p-value of the test that lagged unemployment does not help predict inflation? Give three decimals.",
          expr: "el(r(gstats),1,3)",
          decimals: 3,
          mistakes: [
            {
              value: 0.172,
              message:
                "0.172 is the p-value for the other direction: whether lagged inflation helps predict unemployment. The question asks about unemployment in the inflation equation.",
            },
            {
              value: 0.0524,
              message:
                "0.052 comes from a VAR with two lags. varsoc selects one lag for this pair, so fit the VAR with lags(1).",
            },
          ],
          feedback:
            "At one lag the test cannot reject that unemployment adds nothing to the prediction of inflation, with a p-value near 0.14.",
        },
        hints: [
          "varsoc inflation unemployment, maxlag(4) lists the criteria; read the starred row.",
          "var inflation unemployment, lags(1), then vargranger straight after it.",
        ],
        solution:
          "varsoc inflation unemployment, maxlag(4)\nvar inflation unemployment, lags(1)\nvargranger",
        explanation:
          "varsoc selects one lag by every criterion it reports. With one lag, vargranger gives a p-value of about 0.14 for unemployment in the inflation equation and about 0.17 for inflation in the unemployment equation, so neither lagged series is useful beyond the other's own lag at conventional levels. The conclusion is sensitive to the lag: a VAR with two lags gives a p-value of about 0.052 for the first test, on the edge of 5%, which is a reason to report the lag selection with the result. A Granger test measures whether a lagged series improves prediction. It says nothing about which series moves the other, and with simulated data it says nothing about any real economy.",
      },
    ],
    takeaway:
      "A static regression of a persistent series leaves the persistence in the errors. Diagnose the autocorrelation, report heteroskedasticity-and-autocorrelation-robust errors when you keep the static model, and prefer a dynamic model when you want the short-run and long-run effects separately.",
  },
];
