// Known truth: see docs/curriculum-path.md. Every problem here simulates its
// own data with clear, set seed, set obs and generate, so the learner writes
// the true parameter into the do-file and then watches an estimator hit or
// miss it. The dataset field names a Console dataset only because the schema
// requires one; each starter clears memory before it simulates.
export const KNOWN_TRUTH_PROBLEMS = [
  {
    id: "kt-omitted-sign",
    set: "known-truth",
    title: "Omitted-variable bias: predict the sign, then check the identity",
    level: "Advanced",
    minutes: 35,
    dataset: "study",
    skills: [
      "simulating a data-generating process",
      "short and long regressions",
      "the auxiliary regression",
      "the omitted-variable identity",
      "the sign of a bias",
    ],
    brief: [
      "In this problem you build a world in which you know the answer. Four hundred fictional students each have an ability level, study some number of hours (abler students study a little more), and earn a test score that rises by exactly 2 points for each hour of study and by 3 points for each unit of ability. You write those numbers into your own generate lines, so the true effect of an hour of study is 2 because you said so. The data are synthetic and describe no real students.",
      "Then you play an analyst who never measured ability, and before each regression you commit to a prediction about which way the estimate misses 2, and then you check it, first against the truth and then against the omitted-variable identity, which holds exactly in any sample. The starter fixes the random-number seed with set seed 4101 so that your draws match the worked solution's draw for draw. Without it every run would produce a different sample and your numbers could not be compared with the reference.",
    ],
    starter: `* Omitted-variable bias with a known truth
clear
set seed 4101
set obs 400

* Part a: build the world; the true effect of hours on score is 2
generate ability = rnormal()
generate hours = ____*ability + rnormal()
generate score = 10 + ____*hours + 3*ability + rnormal(0, 2)

* Part b: the short regression, as if ability had never been measured
regress score ____
scalar b_short = _b[hours]

* Part c: the long regression, the auxiliary regression and the identity
regress score hours ____
scalar b_long = _b[hours]
scalar gamma = _b[ability]
regress ____ hours
scalar delta = _b[hours]
scalar gap = b_short - (b_long + gamma*delta)
display %20.15f gap

* Part d: flip the link between ability and hours
generate hours2 = ____*ability + rnormal()
generate score2 = 10 + 2*hours2 + 3*ability + rnormal(0, 2)
regress score2 ____
scalar b_flip = _b[hours2]
`,
    parts: [
      {
        id: "a",
        title: "Write the truth into the data",
        prompt:
          "Fill in the generate lines so that hours rises by 0.5 for each unit of ability plus independent noise, and score equals 10 plus 2 times hours plus 3 times ability plus noise with standard deviation 2. Keep the three lines in the order the starter gives, since the seed hands out random numbers in sequence.",
        checks: [
          {
            id: "n",
            label: "The simulated data hold 400 students",
            kind: "observations",
            equals: 400,
            message:
              "Keep set obs 400 from the starter and do not drop any rows.",
          },
          {
            id: "hours",
            label: "hours depends on ability with slope 0.5",
            kind: "value",
            expr: "hours[1] + hours[2] + hours[400]",
            tol: 1e-5,
            message:
              "Your hours values differ from the reference. Use generate hours = 0.5*ability + rnormal(), after ability and before score, with set seed 4101 run first.",
          },
          {
            id: "score",
            label: "score has a true hours effect of 2",
            kind: "value",
            expr: "score[1] + score[2] + score[400]",
            tol: 1e-5,
            message:
              "Your score values differ from the reference. Use generate score = 10 + 2*hours + 3*ability + rnormal(0, 2), and generate it last.",
          },
        ],
        hints: [
          "Each blank is a coefficient in the data-generating process the prompt describes.",
          "The seed fixes the sequence of draws, so the three generate lines must run in the starter's order: ability, then hours, then score.",
          "generate hours = 0.5*ability + rnormal()\ngenerate score = 10 + 2*hours + 3*ability + rnormal(0, 2)",
        ],
        solution:
          "clear\nset seed 4101\nset obs 400\ngenerate ability = rnormal()\ngenerate hours = 0.5*ability + rnormal()\ngenerate score = 10 + 2*hours + 3*ability + rnormal(0, 2)",
        explanation:
          "These three lines are the whole truth about this world: hours has a causal effect of 2 on score, ability has an effect of 3, and ability also pushes hours up. No regression run later can know these numbers; you know them because you wrote them. That is what makes simulation useful for studying an estimator: you can set its output beside the value that produced the data, which real data never let you do.",
      },
      {
        id: "b",
        title: "The short regression",
        prompt:
          "Regress score on hours alone, as an analyst without a measure of ability would, and store the slope as b_short.",
        predict: {
          kind: "choice",
          prompt:
            "Ability raises scores and abler students study more. Before you run the regression, where will the slope on hours land?",
          answers: ["Above 2", "Below 2", "Close to 2"],
          correct: 0,
          reveal:
            "The slope lands near 3, well above 2, because hours carries part of ability's effect:  students with more hours are on average abler, and the regression credits that to hours. Two positive links (ability to score, ability to hours) make an upward bias.",
        },
        checks: [
          {
            id: "dep",
            label: "The model has score as its outcome",
            kind: "text",
            expr: "e(depvar)",
            equals: "score",
            message: "The outcome is score: regress score hours.",
          },
          {
            id: "k",
            label: "hours is the only regressor",
            kind: "value",
            expr: "e(df_m)",
            equals: 1,
            message:
              "The short regression leaves ability out. Regress score on hours and nothing else.",
          },
          {
            id: "b",
            label: "The slope on hours matches the reference",
            kind: "value",
            expr: "_b[hours]",
            message:
              "The slope on hours differs from the reference. Check that part a's lines match the prompt and ran after set seed 4101.",
          },
          {
            id: "scalar",
            label: "b_short holds that slope",
            kind: "value",
            expr: "scalar(b_short)",
            message:
              "Store the slope right after the regression: scalar b_short = _b[hours].",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By how much does b_short exceed the true effect you wrote into the data? Give three decimals.",
          expr: "scalar(b_short) - 2",
          decimals: 3,
          mistakes: [
            {
              expr: "scalar(b_short)",
              message:
                "That is the slope itself. The question asks how far it sits from the true effect, 2.",
            },
            {
              expr: "_se[hours]",
              message:
                "That is the standard error, which measures sampling spread. The bias is the slope minus the truth.",
            },
          ],
          feedback:
            "The short slope overstates the effect of an hour of study by about one point, half again the true value. Its standard error is about 0.16, so the regression reports this wrong number with great confidence.",
        },
        hints: [
          "The short regression has one regressor.",
          "Store the slope in a scalar before running anything else, since the next regression replaces _b[].",
          "regress score hours\nscalar b_short = _b[hours]",
        ],
        solution: "regress score hours\nscalar b_short = _b[hours]",
        explanation:
          "In the population the short slope converges to 2 plus 3 times the slope from regressing ability on hours. That auxiliary slope is cov(hours, ability)/var(hours) = 0.5/1.25 = 0.4, so the short regression aims at 2 + 3*0.4 = 3.2. This sample gives 3.05: the target is 3.2 and sampling error moves it around. The point of the exercise is that the bias does not come from a small sample. It comes from what the regression compares: students who study more are also abler, and a regression that cannot see ability gives hours the credit.",
      },
      {
        id: "c",
        title: "The long regression and the identity",
        prompt:
          "Regress score on hours and ability; store the slope on hours as b_long and the slope on ability as gamma. Then regress ability on hours and store that slope as delta. Finally store gap = b_short - (b_long + gamma*delta) and display it with many decimals.",
        predict: {
          kind: "choice",
          prompt:
            "Before you display gap: how close will b_long + gamma*delta come to b_short in this sample?",
          answers: [
            "Equal, apart from rounding in the last digit or two the computer carries",
            "Close, but off by sampling error of a few hundredths",
            "Off by about 1, the size of the bias",
          ],
          correct: 0,
          reveal:
            "The gap is zero to machine precision. The identity b_short = b_long + gamma times delta is algebra about least-squares fits in one sample, not a statement about expectations, so it holds exactly whenever the three regressions use the same observations.",
        },
        checks: [
          {
            id: "blong",
            label: "b_long is the hours slope with ability held fixed",
            kind: "value",
            expr: "scalar(b_long)",
            message:
              "Run regress score hours ability and store scalar b_long = _b[hours] before the next regression.",
          },
          {
            id: "gamma",
            label: "gamma is the ability slope in the long regression",
            kind: "value",
            expr: "scalar(gamma)",
            message:
              "Store scalar gamma = _b[ability] straight after the long regression.",
          },
          {
            id: "delta",
            label: "delta is the slope of ability on hours",
            kind: "value",
            expr: "scalar(delta)",
            message:
              "The auxiliary regression puts the omitted variable on the left: regress ability hours, then scalar delta = _b[hours]. Regressing hours on ability gives a different number.",
          },
          {
            id: "gap",
            label: "The identity holds to machine precision",
            kind: "value",
            expr: "scalar(gap)",
            equals: 0,
            tol: 1e-9,
            message:
              "gap should be zero up to rounding. If it is not, one of the three scalars comes from the wrong regression or was stored after a later regression replaced _b[].",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is gamma times delta in your sample? Give four decimals.",
          expr: "scalar(gamma) * scalar(delta)",
          decimals: 4,
          mistakes: [
            {
              expr: "scalar(b_short) - 2",
              message:
                "That is the distance from b_short to the truth. gamma times delta is the distance from b_short to b_long, and b_long is itself an estimate that misses 2 a little.",
            },
            {
              value: 1.2,
              message:
                "1.2 is the population bias, 3*0.4. The question asks for the sample product, built from your own gamma and delta.",
            },
          ],
          feedback:
            "gamma times delta is about 1.026, exactly b_short minus b_long. It differs from b_short minus 2 (about 1.048) because b_long is 2.02, not 2: the long regression is unbiased, not error-free.",
        },
        hints: [
          "Three regressions: score on hours and ability; ability on hours; and you already have the short one.",
          "Each scalar must be stored before the next regression runs, because _b[] always refers to the last model.",
          "regress score hours ability\nscalar b_long = _b[hours]\nscalar gamma = _b[ability]\nregress ability hours\nscalar delta = _b[hours]\nscalar gap = b_short - (b_long + gamma*delta)",
        ],
        solution:
          "regress score hours ability\nscalar b_long = _b[hours]\nscalar gamma = _b[ability]\nregress ability hours\nscalar delta = _b[hours]\nscalar gap = b_short - (b_long + gamma*delta)\ndisplay %20.15f gap",
        explanation:
          "The identity splits the short slope into the long slope and a term for what was left out: gamma, how much the omitted variable moves the outcome, times delta, how strongly it moves with the included variable. In this sample gamma is 3.01 and delta is 0.34, against 3 and 0.4 in the population. Two things are worth keeping apart. The identity is exact in the sample. The statement that the long regression recovers the truth is true only in expectation: b_long is 2.02 here, and another seed would give another number near 2.",
      },
      {
        id: "d",
        title: "Flip the sign of the link",
        prompt:
          "Now let abler students study less: generate hours2 = -0.5*ability plus independent noise, and score2 = 10 + 2*hours2 + 3*ability plus noise with standard deviation 2, in that order. The true effect of an hour is still 2. Regress score2 on hours2 alone and store the slope as b_flip.",
        predict: {
          kind: "choice",
          prompt:
            "Ability still raises scores, but it now lowers hours. Where will the short slope on hours2 land?",
          answers: ["Above 2", "Below 2", "Close to 2"],
          correct: 1,
          reveal:
            "The slope falls to about 0.6, far below 2, because one link is positive (ability raises scores) and one is negative (ability lowers hours), so the product gamma times delta is negative and the bias is downward. Students who study more are now less able, and the regression charges hours with the ability they lack.",
        },
        checks: [
          {
            id: "hours2",
            label: "hours2 falls with ability",
            kind: "value",
            expr: "hours2[1] + hours2[2] + hours2[400]",
            tol: 1e-5,
            message:
              "Your hours2 values differ from the reference. Use generate hours2 = -0.5*ability + rnormal(), after all of parts a to c have run.",
          },
          {
            id: "dep",
            label: "The last model has score2 as its outcome",
            kind: "text",
            expr: "e(depvar)",
            equals: "score2",
            message:
              "Regress the new outcome on the new hours: regress score2 hours2.",
          },
          {
            id: "b",
            label: "The short slope on hours2 matches the reference",
            kind: "value",
            expr: "_b[hours2]",
            message:
              "The slope differs from the reference. Generate hours2 before score2, and regress score2 on hours2 alone.",
          },
          {
            id: "scalar",
            label: "b_flip holds that slope",
            kind: "value",
            expr: "scalar(b_flip)",
            message: "Store the slope with scalar b_flip = _b[hours2].",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "A third world: ability lowers scores (a distracting talent, say) and abler students study less. If an analyst leaves ability out, the short slope on hours will be",
          answers: [
            "above the true effect",
            "below the true effect",
            "unbiased, since the two negative links cancel",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Multiply the signs of the two links: gamma is negative and delta is negative, so gamma times delta is positive and the bias is upward.",
            "The links do not cancel; they multiply. A negative gamma times a negative delta is positive, so the short slope overstates the effect.",
          ],
          feedback:
            "The sign of the bias is the sign of gamma times the sign of delta. Two negative links give an upward bias, just as two positive links did in part b. The rule needs both links; reasoning from either alone gets the sign wrong half the time.",
        },
        hints: [
          "Copy part a's two generate lines with new names and a negative coefficient on ability in the hours line.",
          "The draws continue from where part c left the sequence, so generate hours2 first and score2 second.",
          "generate hours2 = -0.5*ability + rnormal()\ngenerate score2 = 10 + 2*hours2 + 3*ability + rnormal(0, 2)\nregress score2 hours2\nscalar b_flip = _b[hours2]",
        ],
        solution:
          "generate hours2 = -0.5*ability + rnormal()\ngenerate score2 = 10 + 2*hours2 + 3*ability + rnormal(0, 2)\nregress score2 hours2\nscalar b_flip = _b[hours2]",
        explanation:
          "Nothing about the effect of studying changed between the two worlds; only the way ability sorts students into hours did. In the population the short slope is now 2 + 3*(-0.4) = 0.8, and this sample gives 0.59. The same true effect produces an estimate of 3 in one world and 0.6 in the other, and neither regression output contains any warning. The sign of an omitted-variable bias is an argument about two links, and you have to make it from knowledge of how the data arose.",
      },
    ],
    takeaway:
      "When a variable that affects the outcome is omitted, the short slope equals the long slope plus gamma times delta, exactly, in any sample, and its bias takes the sign of gamma times delta. A regression of score on hours alone licenses a statement about how scores differ across students who study different amounts; it does not license a statement about what an extra hour of study does unless every such omitted link is ruled out.",
  },
  {
    id: "kt-collinear-or-endogenous",
    set: "known-truth",
    title: "Correlated regressors, or a regressor correlated with the error?",
    level: "Advanced",
    minutes: 40,
    dataset: "study",
    skills: [
      "multicollinearity",
      "variance inflation",
      "Monte Carlo with simulate",
      "reverse causality",
      "endogeneity and consistency",
    ],
    brief: [
      "Students and analysts often confuse two problems that sound alike. In the first, two regressors move together closely, but both are unrelated to the error: that is multicollinearity. In the second, the regressor itself responds to the outcome, so it is correlated with the error: that is endogeneity, here from reverse causality. You will simulate both, with true slopes you set, and watch what each does to an estimate across many samples and in one very large one.",
      "All of these data are synthetic, and the starter fixes the seed with set seed 5150 so that your samples, and the 200 samples inside each simulation, match the worked solution's; without it the checks could not compare your numbers. Keep the generate lines in the order the starter gives, because the seed hands out random numbers in sequence. The capture program drop lines let you rerun the do-file without an error about a program that already exists.",
    ],
    starter: `* Multicollinearity versus reverse causality, with known truths
clear
set seed 5150

* Part a: one sample with highly correlated regressors; true slopes are 1 and 1
set obs 100
generate z = rnormal()
generate x = 0.9*z + sqrt(0.19)*rnormal()
generate e = rnormal()
generate y = 1 + ____*x + ____*z + e
correlate x z
regress y x z
estat ____

* Part b: 200 samples from the same design
capture program drop collinear
program define collinear, rclass
    drop _all
    set obs 100
    generate z = rnormal()
    generate x = 0.9*z + sqrt(0.19)*rnormal()
    generate y = 1 + x + z + rnormal()
    quietly regress y x z
    return scalar b = _b[x]
    return scalar se = _se[x]
end
simulate b = r(b) se = r(se), reps(____): collinear
summarize b
scalar sd_b = ____

* Part c: are the reported standard errors honest?
summarize ____
scalar ratio = sd_b / r(mean)

* Part d: x responds to y; the true effect of x on y is 1
capture program drop feedback
program define feedback, rclass
    drop _all
    set obs 100
    generate u = rnormal()
    generate v = rnormal()
    generate y = 2*(1 + v + u)
    generate x = 0.5*y + v
    quietly regress y x
    return scalar b = _b[x]
    return scalar se = _se[x]
end
simulate b = r(b) se = r(se), reps(200): ____
summarize b
scalar m_fb = ____
summarize se

* Part e: the feedback design with 5,000 observations
clear
set obs 5000
generate u = rnormal()
generate v = rnormal()
generate y = 2*(1 + v + u)
generate x = 0.5*y + v
regress y ____
correlate x ____
`,
    parts: [
      {
        id: "a",
        title: "One sample with collinear regressors",
        prompt:
          "Complete the outcome line so that y = 1 + 1*x + 1*z + e. By construction x and z have unit variance and correlation 0.9, and e is independent of both. Look at the correlation, regress y on x and z, and then ask for the variance inflation factors with estat vif.",
        checks: [
          {
            id: "n",
            label: "The regression uses 100 observations",
            kind: "value",
            expr: "e(N)",
            equals: 100,
            message: "Keep set obs 100 and regress y on x and z.",
          },
          {
            id: "b",
            label: "The slope on x matches the reference",
            kind: "value",
            expr: "_b[x]",
            message:
              "The slope differs from the reference. Generate z, x, e and y in the starter's order after set seed 5150, with y = 1 + 1*x + 1*z + e.",
          },
          {
            id: "vif",
            label: "estat vif has run on this model",
            kind: "value",
            expr: "r(vif_1)",
            message:
              "Run estat vif straight after regress y x z; it stores the inflation factors in r().",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What variance inflation factor does estat vif report for x? Give two decimals.",
          expr: "r(vif_1)",
          decimals: 2,
          mistakes: [
            {
              value: 0.9,
              message:
                "0.90 is the correlation between x and z. The variance inflation factor is 1/(1 - R-squared) from regressing x on the other regressors.",
            },
            {
              expr: "sqrt(r(vif_1))",
              message:
                "That is the square root of the factor, which is how much the standard error is inflated. The question asks for the variance factor itself.",
            },
            {
              expr: "1/r(vif_1)",
              message:
                "That is 1/VIF, the tolerance, in the table's last column. Read the VIF column.",
            },
          ],
          feedback:
            "The factor is about 5.5: the variance of the slope on x is five and a half times what it would be if x and z were uncorrelated, so its standard error is about 2.3 times larger. The population value is 1/(1 - 0.81) = 5.26.",
        },
        hints: [
          "Both true slopes are 1, so both blanks in the y line are 1.",
          "estat vif is a postestimation command; it needs the regression to have just run.",
          "generate y = 1 + 1*x + 1*z + e\ncorrelate x z\nregress y x z\nestat vif",
        ],
        solution:
          "clear\nset seed 5150\nset obs 100\ngenerate z = rnormal()\ngenerate x = 0.9*z + sqrt(0.19)*rnormal()\ngenerate e = rnormal()\ngenerate y = 1 + 1*x + 1*z + e\ncorrelate x z\nregress y x z\nestat vif",
        explanation:
          "This one sample gives a slope of 1.13 on x with a standard error of 0.25, and a factor of 5.5. Nothing is wrong with the estimator. With x and z moving together, the data contain little variation in x that is separate from z, and the slope on x is estimated from that small separate part alone. Less independent variation means less precision. It does not mean bias, because e was drawn independently of both regressors.",
      },
      {
        id: "b",
        title: "Two hundred collinear samples",
        prompt:
          "The program collinear draws a fresh sample from the same design and returns the slope on x and its standard error. Run it 200 times with simulate, summarize the 200 slopes, and store their standard deviation as sd_b.",
        predict: {
          kind: "choice",
          prompt: "Across 200 samples, where will the average slope on x land?",
          answers: [
            "Close to 1, the true slope",
            "Well above 1, because x also carries part of z's effect",
            "Close to 0, because z soaks up x's effect",
          ],
          correct: 0,
          reveal:
            "The average is 1.01. z is in the regression, so x is not credited with z's effect, and the error is independent of both. Individual slopes range from about 0.4 to 1.5, which is the imprecision collinearity causes, but they are centered on the truth.",
        },
        checks: [
          {
            id: "reps",
            label: "The simulation has 200 rows, one per sample",
            kind: "observations",
            equals: 200,
            message:
              "simulate should run reps(200) and leave 200 rows, one per simulated sample.",
          },
          {
            id: "mean",
            label: "The summary is of the 200 slopes",
            kind: "value",
            expr: "r(mean)",
            message:
              "Run summarize b straight after simulate; its mean should match the reference.",
          },
          {
            id: "sd",
            label: "sd_b holds the standard deviation of the slopes",
            kind: "value",
            expr: "scalar(sd_b)",
            message:
              "After summarize b, store scalar sd_b = r(sd). That spread is the slope's true sampling standard deviation in this design.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is the mean of the 200 slopes on x? Give two decimals.",
          expr: "r(mean)",
          decimals: 2,
          mistakes: [
            {
              expr: "r(sd)",
              message:
                "That is the standard deviation of the slopes, their spread. The question asks for their average.",
            },
          ],
          feedback:
            "The average slope is 1.01 against a truth of 1. Collinearity left the estimator unbiased.",
        },
        hints: [
          "The program is already written; simulate needs the number of repetitions.",
          "summarize leaves the standard deviation in r(sd).",
          "simulate b = r(b) se = r(se), reps(200): collinear\nsummarize b\nscalar sd_b = r(sd)",
        ],
        solution:
          "capture program drop collinear\nprogram define collinear, rclass\n    drop _all\n    set obs 100\n    generate z = rnormal()\n    generate x = 0.9*z + sqrt(0.19)*rnormal()\n    generate y = 1 + x + z + rnormal()\n    quietly regress y x z\n    return scalar b = _b[x]\n    return scalar se = _se[x]\nend\nsimulate b = r(b) se = r(se), reps(200): collinear\nsummarize b\nscalar sd_b = r(sd)",
        explanation:
          "The 200 slopes average 1.01, and a Monte Carlo standard error of about 0.225/sqrt(200) = 0.016 puts that within one simulation error of 1. Their standard deviation, 0.225, is the slope's actual sampling spread in this design, close to the theoretical sqrt(1/(100*0.19)) = 0.229. Each sample's slope can be far from 1, but there is no tendency to miss in one direction.",
      },
      {
        id: "c",
        title: "Are the standard errors honest?",
        prompt:
          "Summarize se, the 200 reported standard errors, and store ratio = sd_b / r(mean), the actual spread of the slopes over the average reported standard error.",
        predict: {
          kind: "choice",
          prompt:
            "Collinearity made the standard errors large. Will the average reported standard error be much smaller than the actual spread of the slopes, about equal to it, or much larger?",
          answers: ["Much smaller", "About equal", "Much larger"],
          correct: 1,
          reveal:
            "The slopes spread with standard deviation 0.225 and the average reported standard error is 0.235, so the two are about equal. The large standard errors are not a malfunction. They report correctly that these data cannot pin down the slope on x.",
        },
        checks: [
          {
            id: "mean-se",
            label: "The last summary is of the reported standard errors",
            kind: "value",
            expr: "r(mean)",
            message:
              "Run summarize se, so that r(mean) is the average reported standard error.",
          },
          {
            id: "ratio",
            label: "ratio compares the actual spread with the reported one",
            kind: "value",
            expr: "scalar(ratio)",
            message:
              "Store scalar ratio = sd_b / r(mean) straight after summarize se.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is ratio? Give two decimals.",
          expr: "scalar(ratio)",
          decimals: 2,
          mistakes: [
            {
              expr: "1/scalar(ratio)",
              message:
                "That is the reported standard error over the actual spread, the inverse of what was asked. Put sd_b on top.",
            },
          ],
          feedback:
            "A ratio of 0.96 means the conventional standard error tracks the true sampling spread closely here, because the assumptions behind it (errors independent of the regressors, constant variance) hold by construction.",
        },
        hints: [
          "The variable se holds the 200 standard errors the program returned.",
          "summarize se leaves their average in r(mean).",
          "summarize se\nscalar ratio = sd_b / r(mean)",
        ],
        solution: "summarize se\nscalar ratio = sd_b / r(mean)",
        explanation:
          "Multicollinearity is a precision problem, and the standard error already measures precision. A wide interval on x is the honest answer to a question the data can barely address: how y moves with x when z is held fixed, in data where x and z rarely move apart. The remedies are more data or more independent variation in x. Dropping z would shrink the standard error and bring back exactly the omitted-variable bias that including it prevents.",
      },
      {
        id: "d",
        title: "A regressor that responds to the outcome",
        prompt:
          "In the second design y = 1 + 1*x + u, but x also responds to y: x = 0.5*y + v, with u and v independent standard normal draws. The program feedback generates the solved system (y = 2*(1 + v + u), then x = 0.5*y + v) and returns the slope from regressing y on x. Run it 200 times, summarize b and store its mean as m_fb, then summarize se.",
        predict: {
          kind: "choice",
          prompt:
            "The true effect of x on y is 1. Across 200 samples, where will the average slope land?",
          answers: ["Close to 1", "Above 1", "Below 1"],
          correct: 1,
          reveal:
            "The average lands at 1.20, because when u is high, y is high, and through x = 0.5y + v x is high too, so x and u are positively correlated. The regression attributes part of u's effect on y to x.",
        },
        checks: [
          {
            id: "reps",
            label: "The simulation has 200 rows",
            kind: "observations",
            equals: 200,
            message: "Run simulate with reps(200) and the program feedback.",
          },
          {
            id: "mean",
            label: "m_fb holds the mean of the feedback slopes",
            kind: "value",
            expr: "scalar(m_fb)",
            message:
              "Run summarize b after simulate and store scalar m_fb = r(mean). If it still differs, check that the simulation ran the program feedback after parts a to c.",
          },
          {
            id: "se",
            label: "The last summary is of the reported standard errors",
            kind: "value",
            expr: "r(mean)",
            message:
              "Finish with summarize se, so that its mean, the average reported standard error, can be compared with the spread of b.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is the mean of the 200 slopes? Give two decimals.",
          expr: "scalar(m_fb)",
          decimals: 2,
          mistakes: [
            {
              value: 1,
              message:
                "1 is the true effect you set. Read the mean of b from your summarize output.",
            },
          ],
          feedback:
            "The mean is 1.20, against a truth of 1. The standard errors average 0.040, so a typical sample reports the slope as 1.20 plus or minus 0.08 and confidently excludes the truth.",
        },
        hints: [
          "The program is written; simulate needs its name after the colon.",
          "Summarize b and store its mean before you summarize se, since each summarize replaces r(mean).",
          "simulate b = r(b) se = r(se), reps(200): feedback\nsummarize b\nscalar m_fb = r(mean)\nsummarize se",
        ],
        solution:
          "capture program drop feedback\nprogram define feedback, rclass\n    drop _all\n    set obs 100\n    generate u = rnormal()\n    generate v = rnormal()\n    generate y = 2*(1 + v + u)\n    generate x = 0.5*y + v\n    quietly regress y x\n    return scalar b = _b[x]\n    return scalar se = _se[x]\nend\nsimulate b = r(b) se = r(se), reps(200): feedback\nsummarize b\nscalar m_fb = r(mean)\nsummarize se",
        explanation:
          "Solving the two equations gives y = 2(1 + u + v) and x = 1 + u + 2v. So cov(x, u) = 1 and var(x) = 5, and the slope converges to 1 + cov(x, u)/var(x) = 1.2, which is where the 200 estimates sit. Compare the collinear design: there the regressors were correlated with each other, which cost precision; here the regressor is correlated with the error, which moves the center. The standard errors in this design are small and accurate about spread, and they say nothing about the bias.",
      },
      {
        id: "e",
        title: "More data, same answer",
        prompt:
          "Clear memory and draw one sample of 5,000 from the feedback design, generating u, v, y and x in that order. Regress y on x, then correlate x with the structural error u, which you can see only because you simulated it.",
        predict: {
          kind: "choice",
          prompt:
            "With 50 times as many observations as each simulated sample, the slope on x will be",
          answers: [
            "close to 1, because bias shrinks as the sample grows",
            "close to 1.2, with a much narrower interval that excludes 1",
            "anywhere between 1 and 1.2, with a wide interval",
          ],
          correct: 1,
          reveal:
            "The slope is 1.20 with a standard error of 0.006, so the 95 percent interval runs from 1.19 to 1.21 and is nowhere near 1. A larger sample shrinks the spread around the probability limit; it does nothing about where that limit is.",
        },
        checks: [
          {
            id: "n",
            label: "The regression uses 5,000 observations",
            kind: "value",
            expr: "e(N)",
            equals: 5000,
            message:
              "Clear memory, set obs 5000 and regenerate u, v, y and x before the regression.",
          },
          {
            id: "b",
            label: "The slope on x matches the reference",
            kind: "value",
            expr: "_b[x]",
            message:
              "The slope differs from the reference. Generate u, v, y and x in that order after the simulations in parts b and d, and regress y on x alone.",
          },
          {
            id: "rho",
            label: "The last correlation is between x and u",
            kind: "value",
            expr: "r(rho)",
            message:
              "Run correlate x u after the regression, so that r(rho) is the correlation between the regressor and the structural error.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Which statement describes the two designs correctly?",
          answers: [
            "Both suffer from multicollinearity, since in each a regressor is highly correlated with something else in the model",
            "The first has regressors correlated with each other but not with the error, so estimates are unbiased and imprecise; the second has a regressor correlated with the error because x responds to y, so the estimate is biased and more data only make it precisely wrong",
            "The first is endogenous, because x and z are correlated; the second is fine once robust standard errors are used",
            "Both are fixed by a larger sample: the first because standard errors shrink, the second because the bias shrinks",
          ],
          correct: 1,
          answerFeedback: [
            "Multicollinearity is correlation among regressors, and it was only the first design's problem. In the second, x is correlated with the structural error u, about 0.45 in your large sample, which is endogeneity.",
            null,
            "Correlation between two regressors is not endogeneity; endogeneity is correlation between a regressor and the error. And robust standard errors change only the spread reported, not the center, so they cannot remove a bias.",
            "A larger sample helps the first design, whose estimates were already centered on the truth. In the second the bias stays at 0.2 however large n gets, as the 5,000-observation sample showed.",
          ],
          feedback:
            "Multicollinearity concerns how regressors relate to each other and affects precision. Endogeneity concerns how a regressor relates to the error and affects what the estimate converges to. Reverse causality is one route to endogeneity; omitted variables and measurement error are others.",
        },
        hints: [
          "clear removes the simulated results; set obs 5000 makes room for the new sample.",
          "Copy the four generate lines from the program, in the same order.",
          "clear\nset obs 5000\ngenerate u = rnormal()\ngenerate v = rnormal()\ngenerate y = 2*(1 + v + u)\ngenerate x = 0.5*y + v\nregress y x\ncorrelate x u",
        ],
        solution:
          "clear\nset obs 5000\ngenerate u = rnormal()\ngenerate v = rnormal()\ngenerate y = 2*(1 + v + u)\ngenerate x = 0.5*y + v\nregress y x\ncorrelate x u",
        explanation:
          "The correlation between x and u is about 0.45, the population value 1/sqrt(5). In part a the correlation that mattered, between x and the error e, was zero by construction, while x and z were correlated at 0.9. That contrast is the whole difference. A high correlation among regressors costs precision and nothing else; a correlation between a regressor and the error, here created by feedback from y to x, shifts the estimate, and no amount of data or standard-error adjustment moves it back. Recovering the effect would need a source of variation in x unrelated to u, such as an instrument.",
      },
    ],
    takeaway:
      "Correlated regressors make an unbiased estimate imprecise, and the standard errors report that honestly; a regressor correlated with the error, as when x responds to y, makes the estimate converge to the wrong value, and a larger sample only narrows the interval around it. A high VIF licenses a statement about precision, never one about bias.",
  },
  {
    id: "kt-measurement-error",
    set: "known-truth",
    title: "Measurement error in x and in y",
    level: "Intermediate",
    minutes: 35,
    dataset: "study",
    skills: [
      "classical measurement error",
      "attenuation and the reliability ratio",
      "error in the outcome",
      "standard errors",
      "correcting for attenuation",
    ],
    brief: [
      "A regressor measured with error does not behave like an outcome measured with error, and the difference matters every time a survey asks people to report something they do not know exactly. You will simulate 1,000 observations of a true regressor xstar with variance 4 and an outcome y whose true slope on xstar is 0.5, then add noise first to the regressor and then to the outcome, and compare each estimate with the slope you set.",
      "The data are synthetic, and the starter fixes the seed with set seed 3303 so that your draws match the worked solution's; without it your numbers could not be compared with the reference. Keep the generate lines in the starter's order, since each one takes the next numbers in the seed's sequence.",
    ],
    starter: `* Measurement error with a known truth
clear
set seed 3303
set obs 1000

* Part a: the true regressor and the outcome; the true slope is 0.5
generate xstar = rnormal(0, 2)
generate y = 1 + ____*xstar + rnormal()
regress y xstar
scalar b_star = _b[xstar]
scalar se_clean = _se[xstar]

* Part b: measure x with classical error of variance 1
generate u = rnormal(0, 1)
generate x = xstar + ____
regress y x
scalar b_noisy = _b[x]
quietly summarize xstar
scalar v_star = r(Var)
quietly summarize u
scalar v_u = r(Var)
scalar lambda = ____

* Part c: a negative true slope, measured with the same noisy x
generate y2 = 1 - 0.5*xstar + rnormal()
regress y2 ____

* Part d: error in the outcome instead
generate ynoisy = y + rnormal(0, 2)
regress ____ xstar
scalar se_ratio = _se[xstar] / se_clean

* Part e: correct the noisy-x slope with the design reliability
scalar b_fix = ____
display b_fix
`,
    parts: [
      {
        id: "a",
        title: "The world without measurement error",
        prompt:
          "Complete the outcome line so that y = 1 + 0.5*xstar + a standard normal error. Regress y on xstar and store the slope as b_star and its standard error as se_clean.",
        checks: [
          {
            id: "n",
            label: "The regression uses 1,000 observations",
            kind: "value",
            expr: "e(N)",
            equals: 1000,
            message: "Keep set obs 1000 and regress y on xstar.",
          },
          {
            id: "b",
            label: "The slope on xstar matches the reference",
            kind: "value",
            expr: "_b[xstar]",
            message:
              "The slope differs from the reference. Generate xstar then y after set seed 3303, with y = 1 + 0.5*xstar + rnormal().",
          },
          {
            id: "bstar",
            label: "b_star holds the slope on xstar",
            kind: "value",
            expr: "scalar(b_star)",
            message:
              "Store scalar b_star = _b[xstar] straight after the regression.",
          },
          {
            id: "seclean",
            label: "se_clean holds its standard error",
            kind: "value",
            expr: "scalar(se_clean)",
            message:
              "Store scalar se_clean = _se[xstar] straight after the regression; part d compares a new standard error with it.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What slope does the regression on the true regressor give? Give three decimals.",
          expr: "_b[xstar]",
          decimals: 3,
          mistakes: [
            {
              expr: "_se[xstar]",
              message:
                "That is the standard error. The slope is in the Coefficient column.",
            },
          ],
          feedback:
            "The slope is 0.489, within one standard error (0.015) of the 0.5 you set, and it is the benchmark for the noisy regressions that follow.",
        },
        hints: [
          "The true slope is the coefficient on xstar in the y line.",
          "Store both numbers before running another regression.",
          "generate y = 1 + 0.5*xstar + rnormal()\nregress y xstar\nscalar b_star = _b[xstar]\nscalar se_clean = _se[xstar]",
        ],
        solution:
          "clear\nset seed 3303\nset obs 1000\ngenerate xstar = rnormal(0, 2)\ngenerate y = 1 + 0.5*xstar + rnormal()\nregress y xstar\nscalar b_star = _b[xstar]\nscalar se_clean = _se[xstar]",
        explanation:
          "With the true regressor in hand, least squares recovers the slope up to sampling error. xstar has variance 4 by construction, which will matter in the next part: how badly noise distorts a slope depends on how large the noise is relative to the signal.",
      },
      {
        id: "b",
        title: "Noise in the regressor",
        prompt:
          "Draw u, a standard normal measurement error, and build the observed regressor x = xstar + u. Regress y on x and store the slope as b_noisy. Then compute the sample reliability ratio lambda = v_star / (v_star + v_u) from the variances the starter stores.",
        predict: {
          kind: "number",
          prompt:
            "The reliability ratio in this design is var(xstar)/(var(xstar) + var(u)) = 4/5. Predict the slope on the noisy x, to two decimals.",
          expr: "_b[x]",
          decimals: 2,
          reveal:
            "Theory says 0.5*0.8 = 0.40, and the regression gives 0.40. Noise in x adds variance to the regressor that has no relation to y, so the slope, a covariance over a variance, is divided by too large a number.",
        },
        checks: [
          {
            id: "x",
            label: "x is xstar plus the measurement error",
            kind: "count",
            if: "abs(x - xstar - u) < 1e-4",
            equals: 1000,
            message:
              "Build the observed regressor as generate x = xstar + u, after generating u.",
          },
          {
            id: "b",
            label: "The slope on x matches the reference",
            kind: "value",
            expr: "scalar(b_noisy)",
            message:
              "Regress y on x and store scalar b_noisy = _b[x]. If it still differs, check that u was drawn right after part a's lines.",
          },
          {
            id: "lambda",
            label: "lambda is the sample reliability ratio",
            kind: "value",
            expr: "scalar(lambda)",
            message:
              "lambda is v_star / (v_star + v_u): the share of the observed regressor's variance that is signal.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is lambda in your sample? Give three decimals.",
          expr: "scalar(lambda)",
          decimals: 3,
          mistakes: [
            {
              expr: "scalar(b_noisy) / scalar(b_star)",
              message:
                "That is how much the slope actually shrank, b_noisy / b_star. It is close to lambda but not equal, since the sample covariances of u with xstar and with y's error are not exactly zero.",
            },
            {
              expr: "scalar(v_u) / (scalar(v_star) + scalar(v_u))",
              message:
                "That is the noise share of the variance. The reliability ratio is the signal share, v_star over the total.",
            },
          ],
          feedback:
            "lambda is 0.798, and b_noisy / b_star is 0.822. Attenuation by the reliability ratio is a statement about probability limits; in one sample the shrinkage is close to lambda, not equal to it to the last digit.",
        },
        hints: [
          "The observed regressor is the truth plus the error you just drew.",
          "The reliability ratio is the signal variance over the total variance.",
          "generate x = xstar + u\nregress y x\nscalar b_noisy = _b[x]\n... then scalar lambda = v_star / (v_star + v_u)",
        ],
        solution:
          "generate u = rnormal(0, 1)\ngenerate x = xstar + u\nregress y x\nscalar b_noisy = _b[x]\nquietly summarize xstar\nscalar v_star = r(Var)\nquietly summarize u\nscalar v_u = r(Var)\nscalar lambda = v_star / (v_star + v_u)",
        explanation:
          "With classical error (u independent of xstar and of y's error), the slope on x converges to the true slope times var(xstar)/(var(xstar) + var(u)). Here that is 0.5*0.8 = 0.40, and the sample gives 0.402. Notice that the standard error barely changed and the t statistic is still 26: the regression gives no sign that anything is wrong. Attenuation is invisible in the output; you can see it here only because you know the truth.",
      },
      {
        id: "c",
        title: "Attenuation runs toward zero",
        prompt:
          "Generate a second outcome with a negative true slope, y2 = 1 - 0.5*xstar + a standard normal error (the starter writes it), and regress y2 on the noisy x.",
        predict: {
          kind: "choice",
          prompt:
            "The true slope is -0.5 and x is measured with the same noise. Where will the estimated slope land?",
          answers: [
            "Below -0.5, more negative than the truth",
            "Between -0.5 and 0",
            "Close to -0.5",
          ],
          correct: 1,
          reveal:
            "The slope comes out at -0.40, because attenuation multiplies the slope by a number between 0 and 1: it pulls the estimate toward zero, not downward: a positive slope shrinks and a negative slope becomes less negative.",
        },
        checks: [
          {
            id: "dep",
            label: "The model has y2 as its outcome",
            kind: "text",
            expr: "e(depvar)",
            equals: "y2",
            message:
              "Regress the new outcome on the noisy regressor: regress y2 x.",
          },
          {
            id: "b",
            label: "The slope uses the noisy regressor",
            kind: "value",
            expr: "_b[x]",
            message:
              "The regressor should be x, the noisy measure, not xstar. If the slope still differs, check that y2 was generated after part b.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is the slope on x? Give three decimals.",
          expr: "_b[x]",
          decimals: 3,
          mistakes: [
            {
              expr: "-_b[x]",
              message:
                "Keep the sign. The true slope is negative and so is the estimate; attenuation shrinks its size.",
            },
          ],
          feedback:
            "The slope is -0.403, about 0.8 times the true -0.5. Saying measurement error biases a slope downward is right only for positive slopes; the general statement is toward zero.",
        },
        hints: [
          "The starter already generates y2; you need the regression.",
          "Use x, not xstar, as the regressor.",
          "regress y2 x",
        ],
        solution: "generate y2 = 1 - 0.5*xstar + rnormal()\nregress y2 x",
        explanation:
          "The probability limit is lambda times the true slope, whatever its sign: 0.8*(-0.5) = -0.4. A reader who remembers attenuation as downward bias will get a negative coefficient's correction backwards, and will conclude wrongly that a negative estimate overstates the harm. Attenuation makes any effect look weaker than it is.",
      },
      {
        id: "d",
        title: "Noise in the outcome",
        prompt:
          "Now measure the outcome with error instead: ynoisy = y + a normal error with standard deviation 2 (the starter writes it). Regress ynoisy on the true regressor xstar and store se_ratio, the new standard error over se_clean.",
        predict: {
          kind: "choice",
          prompt:
            "The error in ynoisy is independent of xstar. Compared with part a, the slope on xstar will be",
          answers: [
            "attenuated toward zero, as in part b",
            "near 0.5 again, with a larger standard error",
            "near 0.5 with the same standard error",
          ],
          correct: 1,
          reveal:
            "The slope is 0.53 and the standard error is 2.3 times what it was. Noise in the outcome is absorbed into the regression error: it does not move the slope's center, but it makes the error variance larger and every estimate less precise.",
        },
        checks: [
          {
            id: "dep",
            label: "The model has ynoisy as its outcome",
            kind: "text",
            expr: "e(depvar)",
            equals: "ynoisy",
            message:
              "Regress the noisy outcome on the true regressor: regress ynoisy xstar.",
          },
          {
            id: "b",
            label: "The slope on xstar matches the reference",
            kind: "value",
            expr: "_b[xstar]",
            message:
              "The regressor should be xstar. If the slope still differs, check that ynoisy was generated after y2.",
          },
          {
            id: "ratio",
            label: "se_ratio compares the two standard errors",
            kind: "value",
            expr: "scalar(se_ratio)",
            message:
              "Store scalar se_ratio = _se[xstar] / se_clean straight after the regression.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is se_ratio? Give two decimals.",
          expr: "scalar(se_ratio)",
          decimals: 2,
          mistakes: [
            {
              expr: "1/scalar(se_ratio)",
              message:
                "That is the inverse. Put the new standard error, from the ynoisy regression, on top.",
            },
          ],
          feedback:
            "The standard error is 2.31 times larger. Theory gives sqrt((1 + 4)/1) = 2.24: the error variance went from 1 to 5, and standard errors scale with the error's standard deviation.",
        },
        hints: [
          "The outcome is the noisy one and the regressor is the true one.",
          "_se[xstar] after the new regression, divided by the scalar from part a.",
          "regress ynoisy xstar\nscalar se_ratio = _se[xstar] / se_clean",
        ],
        solution:
          "generate ynoisy = y + rnormal(0, 2)\nregress ynoisy xstar\nscalar se_ratio = _se[xstar] / se_clean",
        explanation:
          "Classical error on the left-hand side is just more regression error: the conditional mean of ynoisy given xstar is the same line as before, so least squares still estimates it without bias. What it costs is precision. The asymmetry with part b is the lesson: error in x changes what the slope converges to; error in y changes only how noisy the estimate is.",
      },
      {
        id: "e",
        title: "Undo the attenuation",
        prompt:
          "In this design you know the reliability ratio is 0.8. Store b_fix = b_noisy / 0.8, the attenuation-corrected slope, and compare it with the 0.5 you set.",
        checks: [
          {
            id: "fix",
            label: "b_fix is b_noisy divided by the design reliability",
            kind: "value",
            expr: "scalar(b_fix)",
            message:
              "Divide the noisy-x slope by the reliability ratio: scalar b_fix = b_noisy / 0.8.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The corrected slope is 0.502. What made the correction possible, and when would it fail?",
          answers: [
            "Knowing var(u) relative to var(xstar), which real data reveal only through a validation sample or repeated measures; it also requires the error to be classical, independent of xstar and of the outcome",
            "Nothing special: any slope can be divided by its R-squared to remove attenuation",
            "The large sample; with 1,000 observations attenuation disappears on its own",
            "Robust standard errors, which correct for measurement error in the regressor",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "R-squared measures how well x predicts y, not how much of x's variance is noise. The correction needs the reliability ratio, which comes from outside the regression.",
            "Attenuation is a bias in the probability limit, so it does not shrink as n grows: part b's 0.40 is what the slope converges to.",
            "Robust standard errors change the reported spread, never the coefficient, so they cannot remove a bias.",
          ],
          feedback:
            "The correction needs the reliability ratio, which the regression cannot estimate from y and x alone. In practice it comes from a validation study, repeated measurements of the same quantity, or an instrument such as a second independent measure. If the error is not classical, for example if people with high xstar under-report it, the simple ratio does not apply.",
        },
        hints: [
          "The reliability ratio in the design is 4/(4 + 1).",
          "Divide the attenuated slope by the factor that attenuated it.",
          "scalar b_fix = b_noisy / 0.8",
        ],
        solution: "scalar b_fix = b_noisy / 0.8\ndisplay b_fix",
        explanation:
          "Dividing 0.402 by 0.8 gives 0.502, close to the true 0.5. The correction worked because you designed the noise and so know its variance. An analyst with real survey data knows neither; the reliability ratio must come from evidence outside the regression, and the corrected estimate inherits that evidence's uncertainty.",
      },
    ],
    takeaway:
      "Classical error in a regressor pulls its slope toward zero by the reliability ratio, whatever the sign, and the output shows no warning; classical error in the outcome leaves the slope centered on the truth and only widens its standard error. A slope on a noisy regressor licenses a lower bound on the size of the effect, not an estimate of it, unless the reliability is known from outside the data.",
  },
  {
    id: "kt-heteroskedastic-errors",
    set: "known-truth",
    title:
      "Which standard error tracks the truth when variance is not constant",
    level: "Intermediate",
    minutes: 35,
    dataset: "study",
    skills: [
      "heteroskedasticity",
      "conventional and robust standard errors",
      "the true error",
      "Monte Carlo with simulate",
      "sampling standard deviation",
    ],
    brief: [
      "A standard error is meant to estimate one number: the standard deviation of the estimator across repeated samples. In real data that number is unknown, so there is no way to see which formula gets close to it. In a simulation you can draw the repeated samples yourself and measure it directly. You will build data whose error variance grows with x, in a pattern you choose, and then compare the conventional and the robust standard errors with the actual spread of the slope across 200 samples.",
      "The data are synthetic, and the starter fixes the seed with set seed 4404 so that your samples match the worked solution's; without it the checks could not compare your numbers with the reference. Keep the lines in the starter's order. The capture program drop lines let you rerun the do-file without an error about a program that already exists.",
    ],
    starter: `* Conventional versus robust standard errors under a known variance pattern
clear
set seed 4404
set obs 200

* Part a: one sample whose error has standard deviation |x|; the true slope is 2
generate x = rnormal()
generate y = 1 + 2*x + ____*rnormal()
regress y x
scalar se_conv = _se[x]
regress y x, ____
scalar se_rob = _se[x]

* Part b: recover the variance pattern from the true error
generate e = y - (1 + 2*x)
generate esq = e^2
generate xsq = x^2
regress ____ xsq

* Part c: 200 samples from the same design
capture program drop hetero
program define hetero, rclass
    drop _all
    set obs 200
    generate x = rnormal()
    generate y = 1 + 2*x + abs(x)*rnormal()
    quietly regress y x
    return scalar b = _b[x]
    return scalar se_c = _se[x]
    quietly regress y x, vce(robust)
    return scalar se_r = _se[x]
end
simulate b = r(b) se_c = r(se_c) se_r = r(se_r), reps(200): hetero
summarize b
scalar sd_b = r(sd)
summarize se_c
scalar m_c = ____
summarize se_r
scalar m_r = r(mean)

* Part d: the same experiment with constant error variance
capture program drop homo
program define homo, rclass
    drop _all
    set obs 200
    generate x = rnormal()
    generate y = 1 + 2*x + rnormal()
    quietly regress y x
    return scalar b = _b[x]
    return scalar se_c = _se[x]
    quietly regress y x, vce(robust)
    return scalar se_r = _se[x]
end
simulate b = r(b) se_c = r(se_c) se_r = r(se_r), reps(200): ____
summarize b se_c se_r
`,
    parts: [
      {
        id: "a",
        title: "Two standard errors for one slope",
        prompt:
          "Complete the outcome line so that the error is abs(x) times a standard normal draw: its variance given x is x squared. Regress y on x and store the conventional standard error as se_conv; then rerun with vce(robust) and store se_rob.",
        predict: {
          kind: "choice",
          prompt:
            "The error is small where x is near zero and large where x is far from it. Which standard error will be larger?",
          answers: [
            "The conventional one",
            "The robust one",
            "They will be about the same",
          ],
          correct: 1,
          reveal:
            "The robust standard error is 0.132 against a conventional 0.078. The conventional formula uses one average error variance for every observation. Here the noisiest observations are the ones far from the mean of x, which are exactly the ones with the most leverage over the slope, so the average understates the slope's uncertainty.",
        },
        checks: [
          {
            id: "b",
            label: "The slope matches the reference",
            kind: "value",
            expr: "_b[x]",
            message:
              "The slope differs from the reference. Generate x and then y = 1 + 2*x + abs(x)*rnormal() after set seed 4404.",
          },
          {
            id: "vce",
            label: "The last model uses robust standard errors",
            kind: "text",
            expr: "e(vcetype)",
            equals: "Robust",
            message: "Rerun the regression with the option vce(robust).",
          },
          {
            id: "scalars",
            label: "se_conv and se_rob hold the two standard errors",
            kind: "value",
            expr: "scalar(se_rob) / scalar(se_conv)",
            message:
              "Store scalar se_conv = _se[x] after the plain regression and scalar se_rob = _se[x] after the robust one.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is se_rob divided by se_conv? Give two decimals.",
          expr: "scalar(se_rob) / scalar(se_conv)",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(se_conv) / scalar(se_rob)",
              message:
                "That is the inverse. Put the robust standard error on top.",
            },
          ],
          feedback:
            "The robust standard error is 1.68 times the conventional one. The coefficient is identical in both regressions: only the variance estimate changed.",
        },
        hints: [
          "The error's standard deviation is the absolute value of x, written abs(x).",
          "Robust standard errors are a vce() option on regress.",
          "generate y = 1 + 2*x + abs(x)*rnormal()\n... then regress y x, vce(robust)",
        ],
        solution:
          "clear\nset seed 4404\nset obs 200\ngenerate x = rnormal()\ngenerate y = 1 + 2*x + abs(x)*rnormal()\nregress y x\nscalar se_conv = _se[x]\nregress y x, vce(robust)\nscalar se_rob = _se[x]",
        explanation:
          "One sample shows that the two formulas disagree, but not which one is right. For that you need the true standard deviation of the slope across samples, which part c measures. The theory for this design says the robust formula should win: with x standard normal and var(e | x) = x squared, the true variance of the slope is E[x^4]/n = 3/n, while the conventional formula estimates E[x^2]/n = 1/n.",
      },
      {
        id: "b",
        title: "See the variance pattern you built",
        prompt:
          "Because you simulated the data, you can compute the true error e = y - (1 + 2*x), which no analyst ever sees. The starter builds e, its square esq and xsq = x squared. Regress esq on xsq.",
        checks: [
          {
            id: "dep",
            label: "The model has esq as its outcome",
            kind: "text",
            expr: "e(depvar)",
            equals: "esq",
            message: "Put the squared error on the left: regress esq xsq.",
          },
          {
            id: "b",
            label: "The slope on xsq matches the reference",
            kind: "value",
            expr: "_b[xsq]",
            message:
              "The slope differs from the reference. Build e from the true line 1 + 2*x, square it, and regress it on x squared.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is the slope on xsq? Give two decimals.",
          expr: "_b[xsq]",
          decimals: 2,
          mistakes: [
            {
              expr: "_b[_cons]",
              message:
                "That is the intercept. The slope is the coefficient on xsq.",
            },
          ],
          feedback:
            "The slope is 1.26 with a standard error of 0.14, within two standard errors of the 1 you built in, and the intercept is near 0. The squared error rises one for one with x squared, which is what var(e | x) = x squared means.",
        },
        hints: [
          "The squared true error is esq.",
          "Its expected value given x is x squared, so regress it on xsq.",
          "regress esq xsq",
        ],
        solution:
          "generate e = y - (1 + 2*x)\ngenerate esq = e^2\ngenerate xsq = x^2\nregress esq xsq",
        explanation:
          "In the population E[e^2 | x] = x^2 exactly, so this regression has true intercept 0 and slope 1. Squared errors are very noisy, which is why the slope is only within a couple of standard errors of 1 even with 200 observations. Tests for heteroskedasticity such as Breusch-Pagan and White run this kind of auxiliary regression on the residuals, because in real data the true errors are unknown.",
      },
      {
        id: "c",
        title: "The true sampling spread",
        prompt:
          "The program hetero draws a fresh sample from the same design and returns the slope with both standard errors. Simulate 200 samples. Store the standard deviation of the 200 slopes as sd_b, the mean conventional standard error as m_c and the mean robust standard error as m_r.",
        predict: {
          kind: "choice",
          prompt:
            "The standard deviation of the 200 slopes is the slope's true sampling standard deviation. Which average standard error will sit closer to it?",
          answers: ["The conventional one", "The robust one", "Both equally"],
          correct: 1,
          reveal:
            "The slopes spread with a standard deviation of 0.116; the robust standard errors average 0.117, while the conventional ones average 0.070, about 40 percent too small. Intervals built from the conventional formula would be far too narrow and would cover the true slope much less often than 95 percent of the time.",
        },
        checks: [
          {
            id: "reps",
            label: "The simulation has 200 rows",
            kind: "observations",
            equals: 200,
            message: "Run simulate with reps(200) and the program hetero.",
          },
          {
            id: "sd",
            label: "sd_b is the standard deviation of the slopes",
            kind: "value",
            expr: "scalar(sd_b)",
            message:
              "After summarize b, store scalar sd_b = r(sd), the spread of the slopes, not their mean.",
          },
          {
            id: "mc",
            label: "m_c is the mean conventional standard error",
            kind: "value",
            expr: "scalar(m_c)",
            message: "After summarize se_c, store scalar m_c = r(mean).",
          },
          {
            id: "mr",
            label: "m_r is the mean robust standard error",
            kind: "value",
            expr: "scalar(m_r)",
            message: "After summarize se_r, store scalar m_r = r(mean).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many times larger is the true spread sd_b than the average conventional standard error m_c? Give two decimals.",
          expr: "scalar(sd_b) / scalar(m_c)",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(sd_b) / scalar(m_r)",
              message:
                "That compares the spread with the robust standard error. The question asks about the conventional one, m_c.",
            },
            {
              expr: "scalar(m_c) / scalar(sd_b)",
              message: "That is the inverse. Put sd_b on top.",
            },
          ],
          feedback:
            "The true spread is 1.66 times the conventional standard error. Theory for this design gives sqrt(3) = 1.73; the gap is simulation error from 200 draws.",
        },
        hints: [
          "summarize leaves r(mean) and r(sd); store the one each scalar needs before the next summarize.",
          "m_c is an average of standard errors, so it takes r(mean).",
          "summarize se_c\nscalar m_c = r(mean)",
        ],
        solution:
          "capture program drop hetero\nprogram define hetero, rclass\n    drop _all\n    set obs 200\n    generate x = rnormal()\n    generate y = 1 + 2*x + abs(x)*rnormal()\n    quietly regress y x\n    return scalar b = _b[x]\n    return scalar se_c = _se[x]\n    quietly regress y x, vce(robust)\n    return scalar se_r = _se[x]\nend\nsimulate b = r(b) se_c = r(se_c) se_r = r(se_r), reps(200): hetero\nsummarize b\nscalar sd_b = r(sd)\nsummarize se_c\nscalar m_c = r(mean)\nsummarize se_r\nscalar m_r = r(mean)",
        explanation:
          "Real data never allow this comparison: each standard-error formula against the quantity it is supposed to estimate. The robust formula is built from each observation's own squared residual, weighted by how far its x lies from the mean, so it adapts to variance that rises where x is extreme. The conventional formula assumes that pattern away. Note also the mean of the 200 slopes, 2.01: heteroskedasticity did nothing to the slope's center.",
      },
      {
        id: "d",
        title: "A control with constant variance",
        prompt:
          "The program homo repeats the experiment with an error of constant variance 1. Simulate 200 samples from it and summarize b, se_c and se_r together.",
        predict: {
          kind: "choice",
          prompt:
            "When the error variance really is constant, how will the average robust standard error compare with the average conventional one?",
          answers: [
            "Much larger, as in part c",
            "About the same",
            "Much smaller",
          ],
          correct: 1,
          reveal:
            "They average 0.0707 and 0.0705, and both match the slopes' spread of 0.066 up to simulation error. When the conventional assumption holds, the robust formula gives nearly the same answer, so with a sample of a few hundred there is little to lose by reporting it.",
        },
        checks: [
          {
            id: "reps",
            label: "The simulation has 200 rows",
            kind: "observations",
            equals: 200,
            message: "Run simulate with reps(200) and the program homo.",
          },
          {
            id: "homo",
            label:
              "The simulated slopes come from the constant-variance design",
            kind: "count",
            if: "abs(b - 2) < 0.1",
            message:
              "The slopes differ from the reference. Run simulate b = r(b) se_c = r(se_c) se_r = r(se_r), reps(200): homo after part c.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "What did the error pattern in parts a to c do to the regression?",
          answers: [
            "It biased the slope away from 2, so the robust standard error was needed to correct the coefficient",
            "It left the slope centered on 2 but made the conventional standard error too small; the robust standard error tracked the true spread",
            "It made both standard errors too small, so neither can be trusted",
            "Nothing, since a Breusch-Pagan test would be needed before heteroskedasticity could matter",
          ],
          correct: 1,
          answerFeedback: [
            "The 200 slopes averaged 2.01, so the slope was not biased. And vce(robust) never changes a coefficient, only its standard error.",
            null,
            "The robust standard errors averaged 0.117 against a true spread of 0.116; only the conventional formula was wrong.",
            "The error variance depends on x whether or not anyone tests for it, and the simulation measured the damage directly. A test's failure to reject would not have made the conventional formula right.",
          ],
          feedback:
            "Heteroskedasticity is a threat to inference, not to the estimate: the slope stays unbiased and consistent, while the conventional standard error measures the wrong thing. The robust standard error is valid in both designs, which is why it is the safer default.",
        },
        hints: [
          "The program is written; simulate needs its name after the colon.",
          "summarize accepts several variables at once.",
          "simulate b = r(b) se_c = r(se_c) se_r = r(se_r), reps(200): homo\nsummarize b se_c se_r",
        ],
        solution:
          "capture program drop homo\nprogram define homo, rclass\n    drop _all\n    set obs 200\n    generate x = rnormal()\n    generate y = 1 + 2*x + rnormal()\n    quietly regress y x\n    return scalar b = _b[x]\n    return scalar se_c = _se[x]\n    quietly regress y x, vce(robust)\n    return scalar se_r = _se[x]\nend\nsimulate b = r(b) se_c = r(se_c) se_r = r(se_r), reps(200): homo\nsummarize b se_c se_r",
        explanation:
          "The control shows that the gap in part c came from the variance pattern and not from the robust formula itself. With constant variance both formulas estimate the same quantity and agree. Robust standard errors are not free in very small samples, where they can be biased downward, but with 200 observations the cost is negligible next to the 40 percent understatement the conventional formula made under heteroskedasticity.",
      },
    ],
    takeaway:
      "When the error variance depends on the regressor, least squares still centers on the true slope, but the conventional standard error stops measuring the slope's sampling spread and can understate it badly; the robust standard error tracks it. A slope with a robust standard error licenses an interval that is valid whether or not the variance is constant; a conventional one licenses that interval only if constant variance is known to hold.",
  },
  {
    id: "kt-selected-on-outcome",
    set: "known-truth",
    title: "A sample selected on the outcome",
    level: "Intermediate",
    minutes: 30,
    dataset: "study",
    skills: [
      "sample selection",
      "truncation on the outcome",
      "selection on a regressor",
      "the error's conditional mean",
      "known truth",
    ],
    brief: [
      "A program evaluates the return to schooling using records of people who earn above a threshold, perhaps because only they file a particular tax form or appear in a particular registry. Another analyst uses only workers with more than 12 years of schooling. Both samples are smaller than the population, but only one of them distorts the slope. You will simulate 1,000 fictional workers with a known return of 1.5 (thousand dollars of annual earnings per year of schooling), then cut the sample each way and compare.",
      "The data are synthetic, and the starter fixes the seed with set seed 5505 so that your draws match the worked solution's; without it your numbers could not be compared with the reference. Keep the three generate lines in the starter's order.",
    ],
    starter: `* Selection on the outcome, with a known truth
clear
set seed 5505
set obs 1000

* Part a: the population; the true return to a year of schooling is 1.5
generate educ = rnormal(12, 2)
generate e = rnormal(0, 4)
generate earn = 5 + ____*educ + e
regress earn educ

* Part b: keep only people earning more than 25
count if earn > 25
regress earn educ if ____
scalar b_trunc = _b[educ]

* Part c: keep only people with more than 12 years of schooling
regress earn educ if ____
scalar b_xsel = _b[educ]

* Part d: the true error among the people who passed the earnings cut
summarize e if earn > 25 & educ > 13
scalar m_high = r(mean)
summarize e if earn > 25 & educ < 11
scalar m_low = ____
`,
    parts: [
      {
        id: "a",
        title: "The full population",
        prompt:
          "Complete the earnings line so that earn = 5 + 1.5*educ + e, where e is the error the starter draws with standard deviation 4. Regress earn on educ in all 1,000 workers.",
        checks: [
          {
            id: "n",
            label: "The regression uses all 1,000 workers",
            kind: "value",
            expr: "e(N)",
            equals: 1000,
            message: "Regress earn on educ without any if condition.",
          },
          {
            id: "b",
            label: "The slope matches the reference",
            kind: "value",
            expr: "_b[educ]",
            message:
              "The slope differs from the reference. Generate educ, e and earn in the starter's order after set seed 5505, with earn = 5 + 1.5*educ + e.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the slope on educ in the full sample? Give two decimals.",
          expr: "_b[educ]",
          decimals: 2,
          mistakes: [
            {
              expr: "_b[_cons]",
              message:
                "That is the intercept. The return to schooling is the coefficient on educ.",
            },
          ],
          feedback:
            "The slope is 1.51 with a standard error of 0.06, right on the 1.5 you set, and it is the benchmark for the two selected samples.",
        },
        hints: [
          "The true return is the coefficient on educ in the earnings line.",
          "Use every observation for this regression.",
          "generate earn = 5 + 1.5*educ + e\nregress earn educ",
        ],
        solution:
          "clear\nset seed 5505\nset obs 1000\ngenerate educ = rnormal(12, 2)\ngenerate e = rnormal(0, 4)\ngenerate earn = 5 + 1.5*educ + e\nregress earn educ",
        explanation:
          "The error e is stored as a variable here, which is the privilege of simulation: you will be able to look at it inside each selected sample. In the full population e is independent of educ, so least squares recovers 1.5 up to sampling error.",
      },
      {
        id: "b",
        title: "Keep only the high earners",
        prompt:
          "Count the workers earning more than 25, then regress earn on educ in that group only and store the slope as b_trunc.",
        predict: {
          kind: "choice",
          prompt:
            "Mean earnings in the population are about 23, so the cut drops most workers. In the remaining sample, the slope on educ will be",
          answers: [
            "larger than 1.5",
            "smaller than 1.5, closer to zero",
            "close to 1.5, only less precise",
          ],
          correct: 1,
          reveal:
            "The slope falls to 0.57, well under half the truth. A worker with little schooling clears the cut only with a large positive error, while a worker with much schooling clears it with an ordinary one. Among the survivors the low-schooling workers are unusually lucky, which raises the left end of the line and flattens it.",
        },
        checks: [
          {
            id: "n",
            label: "The regression uses only workers earning more than 25",
            kind: "value",
            expr: "e(N)",
            message:
              "Restrict the regression with if earn > 25; the sample size should equal the count you just ran.",
          },
          {
            id: "b",
            label: "b_trunc holds the slope in the truncated sample",
            kind: "value",
            expr: "scalar(b_trunc)",
            message:
              "Store scalar b_trunc = _b[educ] straight after the restricted regression.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is b_trunc? Give two decimals.",
          expr: "scalar(b_trunc)",
          decimals: 2,
          mistakes: [
            {
              value: 1.51,
              message:
                "1.51 is the full-sample slope from part a. Read the slope from the regression restricted to earn > 25.",
            },
          ],
          feedback:
            "The slope is 0.57 in 369 workers. Its standard error, 0.07, is small, so the truncated regression reports a return of about 570 dollars per year of schooling with confidence, and the truth is more than two and a half times that.",
        },
        hints: [
          "count and regress both take an if condition.",
          "The condition is on earn, the outcome.",
          "regress earn educ if earn > 25\nscalar b_trunc = _b[educ]",
        ],
        solution:
          "count if earn > 25\nregress earn educ if earn > 25\nscalar b_trunc = _b[educ]",
        explanation:
          "Selecting on the outcome selects on the error, because whether a worker is kept depends on 5 + 1.5*educ + e, so among the kept, low educ comes with high e. The error is no longer mean zero given educ: its conditional mean falls as educ rises, and least squares mistakes that falling error for a flatter line. The bias is toward zero here because the cut is from below; the sample size and the standard error give no hint of it.",
      },
      {
        id: "c",
        title: "Keep only the well educated",
        prompt:
          "Return to the full population and cut it a different way: regress earn on educ for workers with more than 12 years of schooling, and store the slope as b_xsel.",
        predict: {
          kind: "choice",
          prompt:
            "This cut also drops about half the sample, but on a regressor rather than the outcome. The slope on educ will be",
          answers: [
            "close to 1.5, with a larger standard error",
            "smaller than 1.5, as in part b",
            "larger than 1.5",
          ],
          correct: 0,
          reveal:
            "The slope is 1.45 with a standard error of 0.15, within half a standard error of 1.5. Whether a worker is kept depends only on educ, and e is independent of educ, so the error still has mean zero at every level of schooling in the kept sample. The cost is precision: less variation in educ, so a larger standard error.",
        },
        checks: [
          {
            id: "n",
            label: "The regression uses only workers with more than 12 years",
            kind: "value",
            expr: "e(N)",
            message:
              "Restrict the regression with if educ > 12, on the full data; do not keep the earnings cut from part b.",
          },
          {
            id: "b",
            label: "b_xsel holds the slope in that sample",
            kind: "value",
            expr: "scalar(b_xsel)",
            message:
              "Store scalar b_xsel = _b[educ] straight after the regression restricted to educ > 12.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many workers does the regression use?",
          expr: "e(N)",
          decimals: 0,
          mistakes: [
            {
              value: 369,
              message:
                "369 is the size of the earnings-truncated sample from part b. This regression keeps workers with educ > 12.",
            },
            {
              value: 1000,
              message:
                "1,000 is the full population. Restrict the regression with if educ > 12.",
            },
          ],
          feedback:
            "The regression uses 503 workers, more than the truncated sample, yet the difference that matters is not size. Selecting on educ leaves the slope where it was; selecting on earn cut it by more than half.",
        },
        hints: [
          "The condition is now on the regressor.",
          "Use the full data: an if condition applies only to the command it is attached to.",
          "regress earn educ if educ > 12\nscalar b_xsel = _b[educ]",
        ],
        solution: "regress earn educ if educ > 12\nscalar b_xsel = _b[educ]",
        explanation:
          "The regression estimates the conditional mean of earnings given schooling, so choosing whom to keep by schooling changes which part of that line you observe, but not the line itself, so the slope is still identified; it is estimated less precisely because educ now varies over a narrower range. Choosing whom to keep by earnings changes the conditional mean of the error and so the line. The rule to carry away: selection on x is harmless for the slope when the model is right, selection on y is not.",
      },
      {
        id: "d",
        title: "Look at the error the selection kept",
        prompt:
          "Among workers who passed the earnings cut, summarize the true error e for those with more than 13 years of schooling and store the mean as m_high; then for those with fewer than 11 years and store the mean as m_low.",
        predict: {
          kind: "choice",
          prompt:
            "In the population e has mean zero at every level of schooling. Among the high earners with fewer than 11 years of schooling, the mean of e will be",
          answers: ["about zero", "large and positive", "negative"],
          correct: 1,
          reveal:
            "It is 6.6, against 2.3 among the high earners with more than 13 years. Low-schooling workers cleared the cut only with large positive errors. The truncated regression saw that gap in the error and read it as a flatter return to schooling.",
        },
        checks: [
          {
            id: "high",
            label: "m_high is the mean error of well-educated high earners",
            kind: "value",
            expr: "scalar(m_high)",
            message:
              "Run summarize e if earn > 25 & educ > 13 and store scalar m_high = r(mean).",
          },
          {
            id: "low",
            label: "m_low is the mean error of less-educated high earners",
            kind: "value",
            expr: "scalar(m_low)",
            message:
              "Run summarize e if earn > 25 & educ < 11 and store scalar m_low = r(mean), the mean, not the standard deviation.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Which statement names what went wrong in part b?",
          answers: [
            "The truncated sample was too small, so the slope was imprecise",
            "Selection on the outcome: keeping workers by earnings made the error's mean depend on schooling, so the slope is biased toward zero however many such workers are observed",
            "Omitted-variable bias: the regression left out a variable that affects earnings",
            "Heteroskedasticity: the error variance differs between the two schooling groups",
          ],
          correct: 1,
          answerFeedback: [
            "369 workers gave a standard error of 0.07, so the slope was precise; it was precisely wrong. And part c used a sample of similar size without trouble.",
            null,
            "No variable was left out: earnings depend only on schooling and e. The problem is which workers the sample kept.",
            "Unequal variance would affect standard errors, not the slope's center. Here the error's mean, not its variance, depends on schooling.",
          ],
          feedback:
            "Truncation on the outcome makes E[e | educ, selected] fall as educ rises, which violates the condition least squares needs. Recovering the return would need a model of the selection itself, such as a truncated-regression likelihood or a selection model with information on who was excluded.",
        },
        hints: [
          "summarize takes an if condition with two parts joined by &.",
          "r(mean) after each summarize is the average error in that group.",
          "summarize e if earn > 25 & educ < 11\nscalar m_low = r(mean)",
        ],
        solution:
          "summarize e if earn > 25 & educ > 13\nscalar m_high = r(mean)\nsummarize e if earn > 25 & educ < 11\nscalar m_low = r(mean)",
        explanation:
          "In the population the mean of e is near zero in both schooling groups. After the earnings cut it is 6.6 for the less educated and 2.3 for the more educated. The two groups sit about 4.1 years of schooling apart, so the error falls by roughly 1 for each year of schooling among the people the cut kept. That falling error is the bias: regress e on educ in the truncated sample and the slope is -0.93, exactly the truncated 0.57 minus the true 1.5. An analyst with real data cannot compute e, so the warning has to come from knowing how the sample was drawn.",
      },
    ],
    takeaway:
      "A sample chosen by the value of the outcome biases the slope, here toward zero, because selection makes the error's mean depend on the regressor; a sample chosen by the regressor leaves the slope unbiased and only less precise. A regression on a sample selected by its outcome licenses a description of that selected group, not an estimate of the population relation.",
  },
];
