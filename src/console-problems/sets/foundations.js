// Console problems: variation and uncertainty, stage 1 of the Path (see
// docs/curriculum-path.md). Two problems simulate data from a population the
// student sets up, so the truth is known; three use the fictional
// blood-pressure trial (sysuse health), whose construction is described in
// src/console-datasets.js. Every problem asks for a prediction before at
// least one part is checked.
export const FOUNDATIONS_PROBLEMS = [
  {
    id: "sd-versus-se-by-simulation",
    set: "foundations",
    title: "Standard deviation and standard error, in a world you built",
    level: "Introductory",
    minutes: 30,
    dataset: "study",
    skills: [
      "standard deviation",
      "standard error of the mean",
      "program define",
      "simulate",
      "sampling distributions",
    ],
    brief: [
      "Two numbers with similar names do different jobs, and confusing them is one of the commonest slips in a first statistics course. The standard deviation says how far individual scores sit from their mean. The standard error says how far a sample mean would sit from the population mean if you drew the sample again. Students mix them up because one formula turns the first into the second, and the formula is easy to apply without seeing what it means.",
      "You start with 23 real-looking exam scores from the study file, which are fictional. Then you build a world where the truth is known: exam scores drawn from a normal population with mean 70 and standard deviation 14. A normal population allows the odd score above 100, which does not matter for what follows. You draw 200 samples of 25 scores, then 200 samples of 100, and watch which spread shrinks.",
      "The starter fixes the random-number seed before each simulation. That makes your 200 samples the same as the worked solution's, so the checks can compare your numbers with it, and it makes the simulation reproducible, which any simulation you report should be.",
    ],
    starter: `* Standard deviation and standard error, in a world you built
sysuse study, clear

* Part a: one real sample of exam scores
summarize score
scalar sd_score = r(sd)
scalar se_score = r(sd)/____

* Part b: 200 samples of 25 scores from a population with mean 70 and SD 14
capture program drop onesample
program define onesample, rclass
    args n
    drop _all
    set obs \`n'
    generate score = 70 + 14*rnormal()
    summarize score
    return scalar mean = r(mean)
    return scalar sd = ____
end
set seed 1919
simulate m=r(mean) s=r(sd), reps(200) nodots: onesample 25
summarize m
scalar sem25 = ____
summarize s
scalar sd25 = ____

* Part c: the same experiment with 100 scores in each sample
set seed 1919
simulate m=r(mean) s=r(sd), reps(200) nodots: onesample ____
summarize m
scalar sem100 = r(sd)
summarize s
scalar sd100 = r(mean)

* Part d: the standard error each sample would have reported
generate se_hat = ____
summarize se_hat
`,
    parts: [
      {
        id: "a",
        title: "The spread of the scores and the uncertainty of their mean",
        prompt:
          "Load the study data and summarize the exam scores. Store the standard deviation in a scalar sd_score and the estimated standard error of the mean in se_score. Use the number of students who actually have a score.",
        checks: [
          {
            id: "sd",
            label: "sd_score holds the standard deviation of score",
            kind: "value",
            expr: "sd_score",
            message:
              "Store r(sd) from summarize score in sd_score, before any other command replaces r().",
          },
          {
            id: "se",
            label: "se_score holds the standard error of the mean",
            kind: "value",
            expr: "se_score",
            message:
              "The standard error of a mean is the standard deviation divided by the square root of the number of scores used: r(sd)/sqrt(r(N)).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the estimated standard error of the mean exam score? Give two decimals.",
          expr: "se_score",
          decimals: 2,
          mistakes: [
            {
              expr: "sd_score",
              message:
                "That is the standard deviation of the scores. It says how spread out the students are. The standard error of their mean divides it by the square root of the number of scores.",
            },
            {
              expr: "sd_score/sqrt(24)",
              message:
                "That divides by the square root of 24, the number of rows. One student has no score, so the mean uses 23 scores. Read the Obs column, which r(N) stores.",
            },
            {
              expr: "sd_score/23",
              message:
                "That divides by n rather than by the square root of n. Averaging n independent scores divides the variance by n, so the standard deviation of the average falls by the square root of n.",
            },
          ],
          feedback:
            "About 2.90 points: 13.92 divided by the square root of 23. The scores spread over roughly 14 points either side of 69, but the mean of 23 of them is uncertain by only about 3 points.",
        },
        hints: [
          "summarize stores the standard deviation in r(sd) and the number of nonmissing scores in r(N).",
          "The standard error of a mean is s divided by the square root of n.",
          "scalar se_score = r(sd)/sqrt(r(N))",
        ],
        solution:
          "sysuse study, clear\nsummarize score\nscalar sd_score = r(sd)\nscalar se_score = r(sd)/sqrt(r(N))",
        explanation:
          "The file has 24 students and 23 scores, so n is 23, not 24. The standard deviation, 13.92, describes the students. The standard error, 2.90, describes a single number, the mean, and how much it would move if a different 23 students had been sampled from the same population. The formula s/√n is an estimate that rests on the scores being independent draws. Part a cannot show that the formula is right. The next parts build a population where you can see it.",
      },
      {
        id: "b",
        title: "Two hundred samples of 25",
        prompt:
          "Complete the program onesample so that it returns each sample's standard deviation as well as its mean. Then draw 200 samples of 25 scores with simulate. Summarize m, the 200 sample means, and store its standard deviation as sem25. Summarize s, the 200 sample standard deviations, and store its mean as sd25.",
        checks: [
          {
            id: "rows",
            label: "Memory holds the 200 simulated samples",
            kind: "observations",
            message:
              "After simulate, memory holds one row per sample. Run simulate with reps(200) and do not reload the study data afterward.",
          },
          {
            id: "sem",
            label: "sem25 is the standard deviation of the 200 sample means",
            kind: "value",
            expr: "sem25",
            message:
              "Run summarize m, then scalar sem25 = r(sd). Check that set seed 1919 runs just before simulate, so your samples match the worked solution's.",
          },
          {
            id: "sd",
            label: "sd25 is the average within-sample standard deviation",
            kind: "value",
            expr: "sd25",
            message:
              "Run summarize s, then scalar sd25 = r(mean). The program must return r(sd) from its own summarize as the scalar sd.",
          },
        ],
        predict: {
          kind: "number",
          prompt:
            "The population standard deviation is 14 and each sample has 25 scores. Before you run it, how large do you expect the standard deviation of the 200 sample means to be?",
          expr: "sem25",
          decimals: 2,
          reveal:
            "Theory says 14/√25 = 2.8, and the 200 samples give 2.84. Two hundred samples estimate a spread with a relative error of about 5 percent, so a gap this size is simulation noise. If you predicted something near 14, you predicted the spread of single scores, which is the number the next question asks you to tell apart.",
        },
        question: {
          kind: "choice",
          prompt:
            "Which number in your output is the standard error of the mean of 25 scores?",
          answers: [
            "The standard deviation of m, about 2.84",
            "The mean of s, about 13.8",
            "The standard deviation of s, about 2.07",
            "The mean of m, about 70.1",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The mean of s is the typical spread of scores within one sample. It estimates the population standard deviation, 14, and it says nothing about how far a sample mean strays.",
            "The standard deviation of s measures how much the sample standard deviation itself varies from sample to sample. It is the standard error of s, not of the mean.",
            "The mean of the 200 means sits close to 70 because the sample mean is unbiased. Its center says nothing about its spread.",
          ],
          feedback:
            "The standard error of a statistic is the standard deviation of that statistic across repeated samples. Here you can compute it directly, because you drew the repeated samples.",
        },
        hints: [
          "Inside the program, summarize has just run, so r(sd) is the sample's standard deviation: return scalar sd = r(sd).",
          "After simulate, the data in memory are the 200 results. summarize m stores their standard deviation in r(sd).",
          "summarize m\nscalar sem25 = r(sd)\nsummarize s\nscalar sd25 = r(mean)",
        ],
        solution:
          "capture program drop onesample\nprogram define onesample, rclass\n    args n\n    drop _all\n    set obs `n'\n    generate score = 70 + 14*rnormal()\n    summarize score\n    return scalar mean = r(mean)\n    return scalar sd = r(sd)\nend\nset seed 1919\nsimulate m=r(mean) s=r(sd), reps(200) nodots: onesample 25\nsummarize m\nscalar sem25 = r(sd)\nsummarize s\nscalar sd25 = r(mean)",
        explanation:
          "Each row of the simulated data is one study of 25 students. Within a study the scores spread with a standard deviation near 14, and the average of those 200 within-sample spreads is 13.76. Across studies the means spread with a standard deviation of 2.84. These are two different spreads of two different things. The capture program drop line lets you rerun the do-file without Stata refusing to redefine the program.",
      },
      {
        id: "c",
        title: "Quadruple the sample",
        prompt:
          "Repeat the experiment with 100 scores per sample, resetting the seed first, and store sem100 and sd100 in the same way.",
        checks: [
          {
            id: "sem",
            label: "sem100 is the spread of the 200 means of 100 scores",
            kind: "value",
            expr: "sem100",
            message:
              "Run onesample with 100 inside simulate, after set seed 1919, then summarize m and store r(sd) in sem100.",
          },
          {
            id: "sd",
            label: "sd100 is the average within-sample standard deviation",
            kind: "value",
            expr: "sd100",
            message:
              "After the second simulate, summarize s and store r(mean) in sd100.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "Going from 25 to 100 scores per sample, what happens to the two spreads?",
          answers: [
            "The spread of scores within a sample stays near 14; the spread of the sample means roughly halves",
            "Both roughly halve",
            "Both fall to about a quarter",
            "The spread of scores within a sample roughly halves; the spread of the sample means stays the same",
          ],
          correct: 0,
          reveal:
            "The within-sample standard deviation barely moves, from 13.76 to 13.93, while the standard deviation of the means falls from 2.84 to 1.39. A bigger sample measures the population more precisely. It does not make the population less varied.",
        },
        question: {
          kind: "number",
          prompt:
            "By what factor did the spread of the sample means fall? Give sem25/sem100 to two decimals.",
          expr: "sem25/sem100",
          decimals: 2,
          mistakes: [
            {
              value: 4,
              message:
                "Four is the ratio of the sample sizes. A standard error falls with the square root of n, so quadrupling n should about halve it.",
            },
            {
              value: 2,
              message:
                "Two is what the formula predicts, √(100/25). The question asks what your simulation gives, which differs a little because 200 samples estimate each spread with error.",
            },
            {
              expr: "sd25/sd100",
              message:
                "That ratio compares the spreads of the scores themselves, which stay near 14. The question is about the spread of the means.",
            },
          ],
          feedback:
            "About 2.04, against the 2 that √(100/25) predicts. To halve a standard error you need four times the data, which is why precision gets expensive.",
        },
        hints: [
          "Change only the argument to onesample. Keep set seed 1919 on the line before simulate.",
          "simulate replaces the data in memory, so the results of part b are gone. That is why you stored them in scalars.",
          "set seed 1919\nsimulate m=r(mean) s=r(sd), reps(200) nodots: onesample 100",
        ],
        solution:
          "set seed 1919\nsimulate m=r(mean) s=r(sd), reps(200) nodots: onesample 100\nsummarize m\nscalar sem100 = r(sd)\nsummarize s\nscalar sd100 = r(mean)",
        explanation:
          "The standard deviation of a mean of n independent draws is σ/√n: 14/5 = 2.8 for n = 25 and 14/10 = 1.4 for n = 100. The simulation gives 2.84 and 1.39. The within-sample standard deviation estimates σ itself, so it stays near 14 whatever n is. That is the cleanest way to keep the two apart. Ask whether the number should shrink if you collected more data. If it should, it is a standard error.",
      },
      {
        id: "d",
        title: "What one sample would have reported",
        prompt:
          "A real study has one sample, so it estimates the standard error as s/√n. In the simulated results for n = 100, generate se_hat = s/sqrt(100) and summarize it. Compare its mean with sem100.",
        checks: [
          {
            id: "var",
            label: "se_hat exists",
            kind: "variable",
            name: "se_hat",
            message:
              "Generate se_hat in the simulated data from part c: generate se_hat = s/sqrt(100).",
          },
          {
            id: "mean",
            label: "The last summarize reports the mean of se_hat",
            kind: "value",
            expr: "r(mean)",
            message:
              "Summarize se_hat last, so that r(mean) is the average estimated standard error across the 200 samples.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "A report says: 100 students, mean score 71.2, standard deviation 13.6. You want a 95 percent interval for the population's mean score. Which calculation is right?",
          answers: [
            "71.2 ± 1.98 × 13.6/√100, about 68.5 to 73.9",
            "71.2 ± 1.96 × 13.6, about 44.5 to 97.9",
            "71.2 ± 1.98 × 13.6/100, about 71.0 to 71.5",
            "71.2 ± 1.98 × √13.6, about 63.9 to 78.5",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "That band describes where about 95 percent of individual students' scores fall, if scores are roughly normal. It is a statement about students, not about the mean.",
            "Dividing by n instead of √n makes the interval ten times too narrow. The variance of a mean is σ²/n, so its standard deviation is σ/√n.",
            "The square root belongs on n, not on the standard deviation. 13.6 is already a standard deviation, not a variance.",
          ],
          feedback:
            "The question is about the mean, so the spread that matters is the standard error, 13.6/10 = 1.36, and the critical value is t with 99 degrees of freedom, 1.98.",
        },
        hints: [
          "Each row of the simulated data holds one sample's s. Dividing it by √100 gives the standard error that sample would have reported.",
          "generate se_hat = s/sqrt(100)\nsummarize se_hat",
        ],
        solution: "generate se_hat = s/sqrt(100)\nsummarize se_hat",
        explanation:
          "The average estimated standard error is 1.393, and the actual spread of the means is 1.393. The one-sample formula is right on average, though any single sample's estimate ranges here from 1.15 to 1.73. That is the bargain a real study makes. It never sees the 200 samples, so it trusts s/√n, and the simulation shows the trust is earned when scores are independent draws from a population like this one.",
      },
    ],
    takeaway:
      "A standard deviation describes how much individual values vary and does not shrink as the sample grows; a standard error describes how much an estimate would vary across repeated samples and falls with √n. The simulation licenses that claim for independent draws from a normal population at these sample sizes. It does not show that s/√n is reliable for small samples from a strongly skewed population or for clustered data, which would need their own simulation.",
  },
  {
    id: "confidence-interval-by-hand",
    set: "foundations",
    title: "A confidence interval by hand, then by command",
    level: "Introductory",
    minutes: 35,
    dataset: "health",
    skills: [
      "standard error of a mean",
      "invttail",
      "ci means",
      "one-sample ttest",
      "z versus t",
    ],
    brief: [
      "A fictional trial gave a blood-pressure drug to a random half of 360 patients. The data are simulated, so no real drug or patient is described. Here you look only at the treated patients who came back at 12 weeks and ask how precisely they pin down the average 12-week systolic pressure of patients like them on the drug.",
      "You build the 95 percent interval yourself from summarize and invttail, check it against ci means and ttest, and use it to ask whether the mean differs from 140 mmHg, a common threshold for high systolic pressure. Then you cut the sample to eight patients and see when the choice between z and t starts to matter.",
    ],
    starter: `* A confidence interval by hand, then by command
sysuse health, clear

* Part a: the ingredients, from treated patients with a 12-week reading
summarize bp_after if treated == 1
scalar xbar = r(mean)
scalar se_mean = ____
scalar df = ____

* Part b: the 95 percent interval by hand
scalar tcrit = invttail(df, ____)
scalar lo = xbar - tcrit*se_mean
scalar hi = ____

* Part c: the same interval from ci means
ci means bp_after if ____

* Part d: is the treated mean different from 140 mmHg?
ttest bp_after == ____ if treated == 1

* Part e: an early look at eight patients
keep if treated == 1 & bp_after < .
keep in 1/8
summarize bp_after
scalar se8 = r(sd)/sqrt(r(N))
scalar hw_t = invttail(____, 0.025)*se8
scalar hw_z = invnormal(____)*se8
ci means bp_after
`,
    parts: [
      {
        id: "a",
        title: "The ingredients of an interval",
        prompt:
          "Summarize bp_after for treated patients. Store the mean in xbar, the standard error of the mean in se_mean and the degrees of freedom for a t interval in df.",
        checks: [
          {
            id: "xbar",
            label: "xbar is the treated patients' mean at 12 weeks",
            kind: "value",
            expr: "xbar",
            message:
              "Summarize bp_after if treated == 1 and store r(mean) in xbar.",
          },
          {
            id: "se",
            label: "se_mean is the standard error of that mean",
            kind: "value",
            expr: "se_mean",
            message:
              "The standard error of a mean is r(sd)/sqrt(r(N)). Store it before another command replaces r().",
          },
          {
            id: "df",
            label: "df is the number of patients minus one",
            kind: "value",
            expr: "df",
            equals: 164,
            message:
              "A one-sample t interval has n - 1 degrees of freedom, where n is the number of treated patients with a 12-week reading, r(N).",
          },
        ],
        predict: {
          kind: "number",
          prompt:
            "The treated patients' 12-week readings have a standard deviation of about 15 mmHg, and 165 of them have a reading. Predict the standard error of their mean.",
          expr: "se_mean",
          decimals: 2,
          reveal:
            "It is 1.16 mmHg: 14.95 divided by √165, which is close to 12.8. The patients differ from one another by about 15 mmHg, but their average is pinned down to within a little over 1 mmHg.",
        },
        question: {
          kind: "choice",
          prompt:
            "You will multiply the standard error by a critical value. Which one, and why?",
          answers: [
            "t with 164 degrees of freedom, because the standard error uses the sample standard deviation, not a known population one",
            "z, because the sample has more than 30 patients",
            "z, because blood pressure is roughly normal",
            "t with 165 degrees of freedom, one for each patient",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The rule of thirty is about when z becomes a close approximation, not about which distribution is right. With 164 degrees of freedom the two critical values differ by only 0.015, so z would do little harm here; in part e it does more.",
            "Normal data make the t statistic follow a t distribution exactly. The reason for t is that the standard deviation was estimated, which adds uncertainty that z ignores.",
            "Estimating the mean uses up one degree of freedom, since the deviations from the sample mean must sum to zero. The count is n - 1 = 164.",
          ],
          feedback:
            "The statistic (x̄ - μ)/(s/√n) has a t distribution with n - 1 degrees of freedom when the data are normal and σ is replaced by its estimate s. That replacement is the whole reason for t.",
        },
        hints: [
          "summarize stores the mean, standard deviation and count in r(mean), r(sd) and r(N).",
          "scalar se_mean = r(sd)/sqrt(r(N))\nscalar df = r(N) - 1",
        ],
        solution:
          "sysuse health, clear\nsummarize bp_after if treated == 1\nscalar xbar = r(mean)\nscalar se_mean = r(sd)/sqrt(r(N))\nscalar df = r(N) - 1",
        explanation:
          "Of the 174 patients given the drug, 165 have a 12-week reading, and those 165 are the sample. Their mean is 137.03 mmHg and their standard deviation 14.95 mmHg, so the standard error is 1.16 mmHg. Every later number in this problem is built from these three scalars, so it is worth knowing which rows produced them before going on.",
      },
      {
        id: "b",
        title: "The 95 percent interval by hand",
        prompt:
          "Store the critical value for a two-sided 95 percent interval in tcrit, using invttail, and the lower and upper limits in lo and hi.",
        checks: [
          {
            id: "tcrit",
            label: "tcrit is the 97.5th percentile of t with 164 df",
            kind: "value",
            expr: "tcrit",
            message:
              "invttail(df, p) returns the value with probability p above it. A two-sided 95 percent interval leaves 0.025 in each tail, so use invttail(df, 0.025).",
          },
          {
            id: "lo",
            label: "lo is the lower limit",
            kind: "value",
            expr: "lo",
            message:
              "The lower limit is xbar - tcrit*se_mean. Check that se_mean is the standard error, not the standard deviation.",
          },
          {
            id: "hi",
            label: "hi is the upper limit",
            kind: "value",
            expr: "hi",
            message: "The upper limit is xbar + tcrit*se_mean.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is the lower limit of the interval? Give two decimals.",
          expr: "lo",
          decimals: 2,
          mistakes: [
            {
              expr: "xbar - invnormal(0.975)*se_mean",
              message:
                "That uses the z critical value, 1.96. With 164 degrees of freedom t is 1.975, so the limits move by about 0.02 mmHg. Small here, but the t interval is the correct one.",
            },
            {
              expr: "xbar - tcrit*se_mean*sqrt(df + 1)",
              message:
                "That multiplies the standard deviation, not the standard error, by the critical value. The result brackets individual patients, not their mean.",
            },
            {
              expr: "xbar - invttail(df, 0.05)*se_mean",
              message:
                "invttail(df, 0.05) puts 5 percent in one tail, which gives a 90 percent two-sided interval. A 95 percent interval needs 0.025 in each tail.",
            },
          ],
          feedback:
            "About 134.73 mmHg, and the upper limit is 139.33. The interval is the mean plus or minus 1.975 standard errors, about 2.3 mmHg either way.",
        },
        hints: [
          "invttail takes the degrees of freedom and the probability in the upper tail.",
          "scalar tcrit = invttail(df, 0.025)\nscalar hi = xbar + tcrit*se_mean",
        ],
        solution:
          "scalar tcrit = invttail(df, 0.025)\nscalar lo = xbar - tcrit*se_mean\nscalar hi = xbar + tcrit*se_mean",
        explanation:
          "The interval runs from 134.73 to 139.33 mmHg. Its width comes from two things: the standard error, which shrinks with √n, and the critical value, which depends on the confidence level and, through t, on how well the standard deviation is estimated. Doing it by hand once shows that the interval is nothing more than these three numbers.",
      },
      {
        id: "c",
        title: "The same interval from ci means",
        prompt:
          "Run ci means on bp_after for the treated patients and check that its limits match lo and hi.",
        checks: [
          {
            id: "lb",
            label: "ci means reports the lower limit",
            kind: "value",
            expr: "r(lb)",
            message:
              "Run ci means bp_after if treated == 1 so that r(lb) holds its lower limit. Without the if condition it uses every patient.",
          },
          {
            id: "ub",
            label: "ci means reports the upper limit",
            kind: "value",
            expr: "r(ub)",
            message:
              "r(ub) should match your hi. Restrict ci means to the treated patients.",
          },
          {
            id: "n",
            label: "ci means used the 165 treated patients with a reading",
            kind: "value",
            expr: "r(N)",
            equals: 165,
            message:
              "The interval should use treated patients only: ci means bp_after if treated == 1.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Which sentence correctly describes the interval 134.7 to 139.3?",
          answers: [
            "It came from a procedure that captures the true mean in 95 percent of samples; this interval either contains it or does not",
            "There is a 95 percent probability that the true mean lies between 134.7 and 139.3",
            "About 95 percent of treated patients have a 12-week pressure between 134.7 and 139.3",
            "If the trial were run again, 95 percent of new sample means would fall between 134.7 and 139.3",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Once the interval is computed, the true mean is a fixed number, and in this framework probability attaches to the procedure, not to this interval. A Bayesian credible interval does make that statement, under a prior.",
            "Individual patients spread about 15 mmHg either side of the mean, so far fewer than 95 percent of them fall in a band 4.6 mmHg wide. The interval is about the mean, not about patients.",
            "The interval is centered on this sample's mean, not the true mean, so new sample means would land inside it less often than 95 percent of the time, about 83 percent when both are normal.",
          ],
          feedback:
            "The 95 percent is a property of the method. Repeated over many trials, intervals built this way would cover the true mean 95 times in 100.",
        },
        hints: [
          "ci means takes a variable list and an if condition, like summarize.",
          "ci means bp_after if treated == 1",
        ],
        solution: "ci means bp_after if treated == 1",
        explanation:
          "ci means reproduces lo and hi to every printed digit, because it does the same arithmetic: the mean, s/√n and the t critical value with n - 1 degrees of freedom. The command saves time. It adds no information that your three scalars did not already hold.",
      },
      {
        id: "d",
        title: "Is the mean different from 140?",
        prompt:
          "Before computing, write the hypotheses: H0: μ = 140 against Ha: μ ≠ 140, where μ is the mean 12-week pressure of treated patients. Then test them with ttest.",
        checks: [
          {
            id: "t",
            label: "ttest compared the treated mean with 140",
            kind: "value",
            expr: "r(t)",
            message:
              "Run ttest bp_after == 140 if treated == 1. The t statistic depends on the value tested and on the sample.",
          },
          {
            id: "df",
            label: "The test has 164 degrees of freedom",
            kind: "value",
            expr: "r(df_t)",
            equals: 164,
            message:
              "Restrict the test to treated patients so that it uses the same 165 readings as your interval.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "Your interval from part b runs from 134.7 to 139.3, so 140 lies outside it. Will the two-sided p-value be above or below 0.05?",
          answers: [
            "Below 0.05",
            "Above 0.05",
            "It cannot be told from the interval",
          ],
          correct: 0,
          reveal:
            "The two-sided p-value comes out at 0.012, below 0.05 as the interval implied. A 95 percent t interval contains exactly the values that a two-sided t test at the 5 percent level would not reject. The interval and the test use the same mean, standard error and critical value, so they must agree.",
        },
        question: {
          kind: "number",
          prompt: "What is the t statistic? Give two decimals.",
          expr: "r(t)",
          decimals: 2,
          mistakes: [
            {
              expr: "-r(t)",
              message:
                "The sign is reversed. ttest computes (mean - 140)/se, and the treated mean is below 140, so t is negative.",
            },
            {
              expr: "(xbar - 140)/(se_mean*sqrt(165))",
              message:
                "That divides by the standard deviation, not the standard error. The test is about the mean, so the distance is measured in standard errors.",
            },
          ],
          feedback:
            "About -2.55: the treated mean is 2.97 mmHg below 140, which is 2.55 standard errors.",
        },
        hints: [
          "ttest variable == value tests a single mean against a number.",
          "ttest bp_after == 140 if treated == 1",
        ],
        solution: "ttest bp_after == 140 if treated == 1",
        explanation:
          "ttest reports the same interval as ci means, then the t statistic, (137.03 - 140)/1.164 = -2.55, and three p-values, one for each possible alternative. The one in the middle, 0.012, belongs to the two-sided alternative you wrote down first. A difference of 3 mmHg from a clinical threshold is precisely estimated. Whether it matters for patients is a separate question that the p-value does not answer.",
      },
      {
        id: "e",
        title: "Eight patients: z or t?",
        prompt:
          "Keep the first eight treated patients with a 12-week reading. Store the half-width of a 95 percent t interval in hw_t and of a z interval in hw_z, then run ci means.",
        checks: [
          {
            id: "rows",
            label: "Eight patients remain in memory",
            kind: "observations",
            message:
              "Keep treated patients with a reading, then keep in 1/8. The data stay sorted by id.",
          },
          {
            id: "t",
            label: "hw_t uses t with 7 degrees of freedom",
            kind: "value",
            expr: "hw_t",
            message:
              "With eight patients a t interval has 7 degrees of freedom: invttail(7, 0.025)*se8.",
          },
          {
            id: "z",
            label: "hw_z uses the normal critical value",
            kind: "value",
            expr: "hw_z",
            message:
              "invnormal(0.975) is 1.96, the point with 2.5 percent of the normal distribution above it.",
          },
          {
            id: "ub",
            label: "ci means ran on the eight patients",
            kind: "value",
            expr: "r(ub)",
            message:
              "Run ci means bp_after last, after keeping the eight patients.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "With eight patients, how will the t interval compare with the z interval?",
          answers: [
            "About a fifth wider",
            "The same width, since both use the same standard error",
            "About twice as wide",
            "Narrower, because t is designed for small samples",
          ],
          correct: 0,
          reveal:
            "The t interval is 21 percent wider: 2.365 against 1.960 standard errors. With 164 degrees of freedom the difference was under 1 percent. The t distribution's heavier tails pay for not knowing σ, and with seven degrees of freedom the sample standard deviation is a rough estimate.",
        },
        question: {
          kind: "number",
          prompt:
            "What is the half-width of the 95 percent t interval, in mmHg? Give two decimals.",
          expr: "hw_t",
          decimals: 2,
          mistakes: [
            {
              expr: "hw_z",
              message:
                "That is the z half-width. With σ estimated from eight readings, z understates the uncertainty, and the interval covers the mean less often than 95 percent of the time.",
            },
            {
              expr: "invttail(8, 0.025)*se8",
              message:
                "That uses 8 degrees of freedom. Eight readings give n - 1 = 7.",
            },
            {
              expr: "invttail(7, 0.025)*se8*sqrt(8)",
              message:
                "That multiplies the standard deviation, not the standard error, by the critical value.",
            },
          ],
          feedback:
            "About 13.30 mmHg, against 11.03 for z. ci means confirms the t interval, 127.8 to 154.4, using the same arithmetic as your hand calculation.",
        },
        hints: [
          "summarize stores r(N) = 8, so the t interval has 7 degrees of freedom.",
          "scalar hw_t = invttail(7, 0.025)*se8\nscalar hw_z = invnormal(0.975)*se8",
        ],
        solution:
          "keep if treated == 1 & bp_after < .\nkeep in 1/8\nsummarize bp_after\nscalar se8 = r(sd)/sqrt(r(N))\nscalar hw_t = invttail(7, 0.025)*se8\nscalar hw_z = invnormal(0.975)*se8\nci means bp_after",
        explanation:
          "Eight readings give a mean of 141.1 mmHg with a standard error of 5.6 mmHg, five times the full sample's. The t interval is 13.3 mmHg either side, the z interval 11.0. The t interval is the right one here: if the readings are roughly normal, it covers the mean 95 percent of the time, and the z interval covers it less often. Note the one patient at 106 mmHg. With eight readings a single value moves both the mean and the standard deviation, and no critical value repairs that.",
      },
    ],
    takeaway:
      "A 95 percent interval for a mean is x̄ ± t(n - 1) × s/√n, and ci means and ttest compute exactly that; the choice between t and z matters little at 165 patients and a good deal at eight. The evidence licenses the claim that, in this simulated trial, treated patients' mean 12-week pressure is estimated at 137.0 mmHg with an interval of 134.7 to 139.3. It does not license a statement about individual patients, or the claim that the drug caused the level, which needs the comparison with the control arm.",
  },
  {
    id: "paired-or-independent",
    set: "foundations",
    title: "Paired and independent comparisons of the same readings",
    level: "Intermediate",
    minutes: 40,
    dataset: "health",
    skills: [
      "paired t-test",
      "two-sample t-test",
      "degrees of freedom",
      "one-sided and two-sided p-values",
      "sample accounting",
    ],
    brief: [
      "The fictional blood-pressure trial measured every patient twice, at entry and at 12 weeks. The data are simulated, so no real drug or patient is described. Two questions can be put to these readings, and they need different tests. Did pressure change between the two visits? That compares each patient with themselves. Did the drug lower pressure relative to no drug? That compares two different groups of patients.",
      "You will count the patients who have both readings, run the paired test, then run the same readings through an independent-samples test to see what pairing buys. Last, you look at one clinic's patients, state a directional alternative before computing, and read the one-sided p-value from the right column.",
    ],
    starter: `* Paired and independent comparisons of the same readings
sysuse health, clear

* Part a: who has both readings?
generate change = ____
count if bp_before < . & ____ < .

* Part b: the paired test
ttest bp_after = ____
scalar se_paired = r(se)

* Part c: the same readings treated as two independent samples
correlate bp_after bp_before
ttest bp_after == bp_before if bp_after < ., ____
scalar se_unpaired = r(se)

* Part d: did the drug lower pressure in clinic 3?
ttest bp_after if clinic == 3, by(____)

* Part e: one-sided and two-sided p-values
scalar p_two = r(p)
scalar p_one = r(____)
`,
    parts: [
      {
        id: "a",
        title: "Pairs before tests",
        prompt:
          "Generate change as the 12-week reading minus the entry reading, then count the patients who have both readings.",
        checks: [
          {
            id: "change",
            label: "change exists",
            kind: "variable",
            name: "change",
            message:
              "Create the difference: generate change = bp_after - bp_before.",
          },
          {
            id: "defined",
            label: "change is defined for the 342 patients with both readings",
            kind: "count",
            if: "change < .",
            equals: 342,
            message:
              "change should be missing only where bp_after is missing. Subtract in the order after minus before.",
          },
          {
            id: "count",
            label: "The count found 342 complete pairs",
            kind: "value",
            expr: "r(N)",
            equals: 342,
            message:
              "Run count if bp_before < . & bp_after < . last, so that r(N) holds the number of complete pairs.",
          },
        ],
        predict: {
          kind: "number",
          prompt:
            "A paired test works on the differences. How many degrees of freedom will it have?",
          expr: "r(N) - 1",
          decimals: 0,
          reveal:
            "341: one difference per patient, 342 differences, minus one for their mean. Counting 684 readings and subtracting two gives 682, which treats each patient as two unrelated people.",
        },
        question: {
          kind: "choice",
          prompt:
            "To ask whether pressure changed between entry and 12 weeks, which comparison fits these data?",
          answers: [
            "A paired test on the 342 within-patient differences",
            "An independent two-sample test of the 342 readings at 12 weeks against the 360 at entry",
            "An independent two-sample test of the 342 readings at 12 weeks against the same patients' 342 entry readings",
            "A regression of bp_after on treated",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The two sets of readings come from largely the same people, so they are not independent samples. Mixing in the 18 patients with no second reading also compares different groups of patients at the two dates.",
            "Same patients, but an independent test ignores that each 12-week reading belongs with an entry reading. It throws away the pairing, which, as part c shows, is where most of the precision comes from.",
            "That regression compares the two arms at 12 weeks. It answers whether the drug made a difference, not whether pressure changed over time.",
          ],
          feedback:
            "Each patient is measured twice, so the unit is the patient and the data are 342 differences. A patient with a high reading at entry tends to have a high reading later, and differencing removes that patient-level component.",
        },
        hints: [
          "Subtract in the order after minus before, so that a fall shows as a negative number.",
          "Missing values propagate: change is missing whenever bp_after is.",
          "generate change = bp_after - bp_before\ncount if bp_before < . & bp_after < .",
        ],
        solution:
          "sysuse health, clear\ngenerate change = bp_after - bp_before\ncount if bp_before < . & bp_after < .",
        explanation:
          "All 360 patients have an entry reading and 342 have a 12-week reading, so 342 pairs can be compared. The 18 without a second reading drop out of every paired calculation. Saying so before testing is sample accounting: a test statistic is not read until you know which rows produced it.",
      },
      {
        id: "b",
        title: "The paired test",
        prompt:
          "Run the paired t-test of bp_after against bp_before and store its standard error in se_paired. The null is that the mean change is zero.",
        checks: [
          {
            id: "df",
            label: "The test has 341 degrees of freedom",
            kind: "value",
            expr: "r(df_t)",
            equals: 341,
            message:
              "A paired test is written ttest bp_after = bp_before, with a single equals sign between two variables.",
          },
          {
            id: "mean",
            label: "The mean difference is after minus before",
            kind: "value",
            expr: "r(mu_diff)",
            message:
              "Put bp_after first so that the difference is after minus before, the same as change.",
          },
          {
            id: "se",
            label: "se_paired holds the paired standard error",
            kind: "value",
            expr: "se_paired",
            message:
              "Store r(se) right after the paired ttest, before any other command replaces r().",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the standard error of the mean change, in mmHg? Give two decimals.",
          expr: "se_paired",
          decimals: 2,
          mistakes: [
            {
              expr: "r(sd_diff)",
              message:
                "That is the standard deviation of the 342 changes, the spread across patients. The standard error divides it by √342.",
            },
          ],
          feedback:
            "The standard error of the mean change is about 0.54 mmHg, so a mean change of -7.14 mmHg gives t = -13.2 on 341 degrees of freedom.",
        },
        hints: [
          "ttest varA = varB runs a paired test on the differences varA - varB.",
          "ttest bp_after = bp_before\nscalar se_paired = r(se)",
        ],
        solution: "ttest bp_after = bp_before\nscalar se_paired = r(se)",
        explanation:
          "The paired test is a one-sample test on change: its mean is -7.14 mmHg, its standard deviation 10.0, and its standard error 10.0/√342 = 0.54. Pressure fell, on average, by 7 mmHg between visits. This pools both arms, so it mixes the drug's effect with any change that would have happened without the drug, which is what the control arm is there to measure.",
      },
      {
        id: "c",
        title: "Throw the pairing away",
        prompt:
          "Correlate the two readings, then run an independent two-sample test of the same 342 pairs of readings with the unpaired option, restricted to patients with a 12-week reading. Store its standard error in se_unpaired.",
        checks: [
          {
            id: "df",
            label: "The unpaired test has 682 degrees of freedom",
            kind: "value",
            expr: "r(df_t)",
            equals: 682,
            message:
              "Use ttest bp_after == bp_before if bp_after < ., unpaired. Without the if condition, the 18 entry readings without a partner are included.",
          },
          {
            id: "se",
            label: "se_unpaired holds the unpaired standard error",
            kind: "value",
            expr: "se_unpaired",
            message: "Store r(se) right after the unpaired ttest.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "The two readings are strongly correlated across patients. Compared with the paired test, the unpaired standard error will be:",
          answers: ["Larger", "About the same", "Smaller"],
          correct: 0,
          reveal:
            "The unpaired standard error is 1.04, against 0.54 for the paired test. The variance of a difference is Var(after) + Var(before) - 2 Cov(after, before). The unpaired test drops the covariance term, and with a correlation of 0.76 that term is most of what keeps the variance small.",
        },
        question: {
          kind: "number",
          prompt:
            "How many times larger is the unpaired standard error than the paired one? Give se_unpaired/se_paired to two decimals.",
          expr: "se_unpaired/se_paired",
          decimals: 2,
          mistakes: [
            {
              expr: "se_paired/se_unpaired",
              message:
                "That is the inverse ratio. Divide the unpaired standard error by the paired one.",
            },
          ],
          feedback:
            "Ignoring the pairing multiplies the standard error by about 1.93, which costs as much precision as discarding nearly three quarters of the patients.",
        },
        hints: [
          "The option unpaired tells ttest to treat two variables as independent samples.",
          "ttest bp_after == bp_before if bp_after < ., unpaired\nscalar se_unpaired = r(se)",
        ],
        solution:
          "correlate bp_after bp_before\nttest bp_after == bp_before if bp_after < ., unpaired\nscalar se_unpaired = r(se)",
        explanation:
          "The mean difference is the same, -7.14 mmHg, because a difference of means equals the mean of differences. What changes is the standard error and the degrees of freedom. The unpaired test claims 682 degrees of freedom from 342 people, and it measures the noise in the difference as if the two readings were unrelated. A patient's entry pressure predicts their later pressure (correlation 0.76), so the paired test removes the between-patient variation and keeps only the change. Using the unpaired test here is not conservative caution. It answers the question with the wrong model of the data.",
      },
      {
        id: "d",
        title: "One clinic, a stated alternative",
        prompt:
          "The clinic 3 investigators said in advance that the drug would lower 12-week pressure. Write the null and the alternative first, then compare treated and control patients in clinic 3 with an independent two-sample test.",
        checks: [
          {
            id: "df",
            label: "The test uses the 58 clinic 3 patients with a reading",
            kind: "value",
            expr: "r(df_t)",
            equals: 56,
            message:
              "Restrict to clinic 3 and compare by treatment arm: ttest bp_after if clinic == 3, by(treated). Two groups of 23 and 35 give 56 degrees of freedom.",
          },
          {
            id: "diff",
            label: "The difference is control mean minus treated mean",
            kind: "value",
            expr: "r(mu_diff)",
            message:
              "ttest with by(treated) reports mean(0) - mean(1). Check that the grouping variable is treated and the outcome is bp_after.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "Clinic 3 has 58 patients with a 12-week reading. Will a two-sided test at the 5 percent level reject the null of no difference?",
          answers: ["Yes", "No"],
          correct: 1,
          reveal:
            "The test does not reject, with a two-sided p-value of 0.12. The estimated effect is 6.3 mmHg with a standard error of 3.9. The simulation that made these data built in a true effect of 8 mmHg, so this is a real effect that a sample this small often misses. A failure to reject is not evidence of no effect.",
        },
        question: {
          kind: "choice",
          prompt:
            "ttest reports diff = mean(0) - mean(1), control minus treated. Which hypotheses match the investigators' stated question?",
          answers: [
            "H0: diff = 0 against Ha: diff > 0",
            "H0: diff = 0 against Ha: diff < 0",
            "H0: diff = 0 against Ha: diff ≠ 0",
            "H0: diff > 0 against Ha: diff = 0",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "diff is control minus treated. If the drug lowers pressure, the control mean is higher, so diff is positive under the alternative.",
            "A two-sided alternative asks whether the drug changed pressure in either direction. It is the conventional default and often what a journal expects, but the question fixed in advance here was directional.",
            "The null is the statement of no effect that the data must argue against. The claim you hope to support goes in the alternative.",
          ],
          feedback:
            "The drug lowering pressure means the control mean exceeds the treated mean, so Ha: diff > 0. The p-value for it is in the right-hand column, Pr(T > t).",
        },
        hints: [
          "by() names the variable that defines the two groups.",
          "ttest bp_after if clinic == 3, by(treated)",
        ],
        solution: "ttest bp_after if clinic == 3, by(treated)",
        explanation:
          "In clinic 3, 23 control patients average 6.3 mmHg higher at 12 weeks than 35 treated patients, with a standard error of 3.9 and 56 degrees of freedom. These are different people in the two groups, so there is nothing to pair and the independent test is the right tool. The direction of the alternative has to be fixed by the question before the output is read, because the output offers all three p-values and one of them will always look best.",
      },
      {
        id: "e",
        title: "Read the right p-value",
        prompt:
          "Store the two-sided p-value in p_two and the p-value for your alternative, Ha: diff > 0, in p_one.",
        checks: [
          {
            id: "two",
            label: "p_two is the two-sided p-value",
            kind: "value",
            expr: "p_two",
            message:
              "Store r(p), the p-value for Ha: diff ≠ 0, right after the clinic 3 ttest.",
          },
          {
            id: "one",
            label: "p_one is the upper-tail p-value",
            kind: "value",
            expr: "p_one",
            message:
              "The alternative diff > 0 uses the upper tail, Pr(T > t), which ttest stores in r(p_u). r(p_l) is the lower tail.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is the one-sided p-value? Give three decimals.",
          expr: "p_one",
          decimals: 3,
          mistakes: [
            {
              expr: "p_two",
              message:
                "That is the two-sided p-value, for Ha: diff ≠ 0. The stated alternative was diff > 0.",
            },
            {
              expr: "1 - p_one",
              message:
                "That is the lower-tail p-value, Pr(T < t), for Ha: diff < 0, the opposite of the stated alternative.",
            },
          ],
          feedback:
            "About 0.059, half of the two-sided 0.118 because the estimate went in the predicted direction. Neither crosses 0.05.",
        },
        hints: [
          "ttest stores the lower-tail, two-sided and upper-tail p-values in r(p_l), r(p) and r(p_u).",
          "scalar p_two = r(p)\nscalar p_one = r(p_u)",
        ],
        solution: "scalar p_two = r(p)\nscalar p_one = r(p_u)",
        explanation:
          "When the estimate lies on the predicted side, the one-sided p-value is half the two-sided one: 0.059 against 0.118. That halving is why a one-sided test must be chosen before the data are seen. Choosing it afterward, because the estimate happened to fall on one side, doubles the real false-positive rate. In the other direction the one-sided p-value would be 0.94, and no honest reading could turn that into support for the drug.",
      },
    ],
    takeaway:
      "Two readings on the same patients call for a paired test with n - 1 degrees of freedom, and treating them as independent nearly doubles the standard error here; different patients in two arms call for an independent test with n1 + n2 - 2. The evidence licenses the claims that pressure fell by about 7 mmHg between visits and that clinic 3 alone does not reject no effect at 5 percent. It does not license the claim that the drug has no effect in clinic 3, which a sample of 58 is too small to establish.",
  },
  {
    id: "power-by-simulation",
    set: "foundations",
    title: "How often would a 60-patient trial find the effect?",
    level: "Intermediate",
    minutes: 35,
    dataset: "health",
    skills: [
      "power",
      "size of a test",
      "program define",
      "simulate",
      "Monte Carlo error",
    ],
    brief: [
      "A team is planning a small trial of a blood-pressure drug: 60 patients, half of them treated, systolic pressure measured at 12 weeks, and a two-sample t-test at the 5 percent level. They expect an effect of about 8 mmHg. How likely is such a trial to detect it? A single trial's p-value cannot answer that. Power is a property of the design, and you can estimate it by running the design many times in a world where you choose the truth.",
      "You take a planning standard deviation from the control arm of the fictional trial in sysuse health, write a program that runs one simulated trial, and use simulate to run 200 of them: first with no effect, to check that the test rejects about 5 percent of the time, then with an 8 mmHg effect, then with twice as many patients. The starter fixes the random-number seed before each simulation so that your trials match the worked solution's and the numbers can be reproduced.",
    ],
    starter: `* How often would a 60-patient trial detect an 8 mmHg effect?
sysuse health, clear

* Part a: a planning SD from the control arm, then one simulated trial
summarize bp_after if treated == 0
scalar sd_plan = ____
capture program drop trial
program define trial, rclass
    args n effect
    drop _all
    set obs \`n'
    generate treated = _n <= \`n'/2
    generate bp = 145 - \`effect'*treated + 15*rnormal()
    ttest bp, by(treated)
    return scalar p = ____
    return scalar diff = r(mu_diff)
end
set seed 18
trial 60 8

* Part b: 200 trials of a drug that does nothing
set seed 3141
simulate p=r(p), reps(200) nodots: trial 60 ____
generate reject = p < 0.05
summarize reject
scalar size = r(mean)

* Part c: 200 trials of a drug that lowers pressure by 8 mmHg
set seed 3141
simulate p=r(p), reps(200) nodots: trial 60 8
generate reject = ____
summarize reject
scalar power60 = r(mean)

* Part d: twice as many patients
set seed 3141
simulate p=r(p), reps(200) nodots: trial ____ 8
generate reject = p < 0.05
summarize reject
scalar power120 = r(mean)
scalar mcse = ____
`,
    parts: [
      {
        id: "a",
        title: "A planning number and one simulated trial",
        prompt:
          "Store the standard deviation of 12-week pressure in the control arm in sd_plan. Complete the program trial so that it returns the two-sided p-value, then run one trial of 60 patients with an 8 mmHg effect.",
        checks: [
          {
            id: "sd",
            label: "sd_plan is the control arm's standard deviation",
            kind: "value",
            expr: "sd_plan",
            message:
              "Store r(sd) from summarize bp_after if treated == 0 in sd_plan, before anything else replaces r().",
          },
          {
            id: "p",
            label: "The program returned the trial's two-sided p-value",
            kind: "value",
            expr: "r(p)",
            message:
              "Inside the program, ttest has just run, so r(p) is its two-sided p-value: return scalar p = r(p). Run trial 60 8 right after set seed 18.",
          },
          {
            id: "diff",
            label: "The program returned the estimated difference",
            kind: "value",
            expr: "r(diff)",
            message:
              "Run trial 60 8 last in this part, so that r(diff) is that trial's control-minus-treated difference.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "This trial estimates a 5.5 mmHg effect with p = 0.14. Which approach tells the team how likely a 60-patient trial is to detect an 8 mmHg effect?",
          answers: [
            "Run many simulated trials of this design with an 8 mmHg effect and count the share that reject at 5 percent",
            "Use this trial's p-value: it is above 0.05, so the design cannot detect the effect",
            "Take 1 minus this trial's p-value, 0.86, as the chance of detecting the effect",
            "Compare the estimate, 5.5 mmHg, with the true effect, 8 mmHg",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "One trial is one draw. Another seed gives an estimate of 19 mmHg and p below 0.001 from the same design. A single p-value cannot tell you how often the design succeeds.",
            "A p-value is the probability, under the null, of a result at least this extreme. One minus it is not the probability of anything about the design.",
            "The gap between one estimate and the truth is one draw of sampling error. Power is about the whole distribution of results the design would produce.",
          ],
          feedback:
            "Power is the probability that the test rejects when the effect is real, a property of the design, the effect size, the noise and the level. Simulation estimates it by running the design repeatedly.",
        },
        hints: [
          "summarize stores the standard deviation in r(sd).",
          "Inside the program, the last command before return is ttest, which stores its two-sided p-value in r(p).",
          "scalar sd_plan = r(sd)\n...\n    return scalar p = r(p)",
        ],
        solution:
          "sysuse health, clear\nsummarize bp_after if treated == 0\nscalar sd_plan = r(sd)\ncapture program drop trial\nprogram define trial, rclass\n    args n effect\n    drop _all\n    set obs `n'\n    generate treated = _n <= `n'/2\n    generate bp = 145 - `effect'*treated + 15*rnormal()\n    ttest bp, by(treated)\n    return scalar p = r(p)\n    return scalar diff = r(mu_diff)\nend\nset seed 18\ntrial 60 8",
        explanation:
          "The control arm's 12-week standard deviation is 14.8 mmHg, which the program rounds to 15. A planning number should come from data like the trial's, and the sensitivity of the answer to it is worth checking. In the simulated world the drug lowers pressure by exactly 8 mmHg, and this one trial estimates 5.5 and fails to reject. Nothing went wrong. A design with a standard error near 3.9 mmHg will miss an 8 mmHg effect often, and the next parts measure how often.",
      },
      {
        id: "b",
        title: "A drug that does nothing",
        prompt:
          "Simulate 200 trials of 60 patients with no effect. Mark the trials that reject at 5 percent and store the share in size.",
        checks: [
          {
            id: "rows",
            label: "Memory holds the 200 simulated trials",
            kind: "observations",
            message:
              "simulate replaces the data with one row per trial. Run it with reps(200).",
          },
          {
            id: "size",
            label: "size is the share of null trials that reject",
            kind: "value",
            expr: "size",
            message:
              "Run trial 60 0 inside simulate, after set seed 3141, then summarize reject and store r(mean) in size.",
          },
        ],
        predict: {
          kind: "number",
          prompt:
            "With no effect, what share of the 200 trials do you expect to reject at the 5 percent level?",
          expr: "size",
          decimals: 2,
          reveal:
            "Exactly 10 of the 200 null trials reject, a share of 0.05. When the null is true, a test at the 5 percent level rejects 5 percent of the time by construction. With 200 trials the share has a Monte Carlo standard error of about 0.015, so anything from 0.02 to 0.08 would have been unremarkable.",
        },
        question: {
          kind: "choice",
          prompt: "What does the share of rejections in part b estimate?",
          answers: [
            "The size of the test: the probability of rejecting when the null is true",
            "The power of the trial",
            "The probability that the null is true when the test rejects",
            "The average p-value of the trials",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Power is the rejection rate when the effect is real. Here the effect was set to zero, so every rejection is a false positive.",
            "That probability depends on how often tested drugs work, which no simulation of one design can tell you. The share here is the probability of rejecting given that the null holds.",
            "The share counts p-values below 0.05. Under the null, p-values are spread evenly between 0 and 1, so their average is near 0.5.",
          ],
          feedback:
            "Running the design with the effect switched off checks that the test does what it claims. A size far from 0.05 would mean the test or the program is wrong, and power estimates from it could not be trusted.",
        },
        hints: [
          "The second argument to trial is the effect. Set it to 0.",
          "p < 0.05 is 1 when the trial rejects and 0 otherwise, so its mean is the share that reject.",
          "simulate p=r(p), reps(200) nodots: trial 60 0",
        ],
        solution:
          "set seed 3141\nsimulate p=r(p), reps(200) nodots: trial 60 0\ngenerate reject = p < 0.05\nsummarize reject\nscalar size = r(mean)",
        explanation:
          "Ten of 200 null trials reject, a share of 0.050. A check against a known truth is the first thing to run in any simulation: if the program had a mistake, such as returning the wrong tail's p-value, the rejection rate under the null would show it before any power figure was believed.",
      },
      {
        id: "c",
        title: "A drug that works",
        prompt:
          "Simulate 200 trials of 60 patients with an 8 mmHg effect, using the same seed. Store the share that reject in power60.",
        checks: [
          {
            id: "power",
            label: "power60 is the share of 60-patient trials that reject",
            kind: "value",
            expr: "power60",
            message:
              "Run trial 60 8 inside simulate, after set seed 3141. generate reject = p < 0.05, summarize it and store r(mean).",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "The team expects 8 mmHg, about half a standard deviation. With 30 patients per arm, the power will be:",
          answers: ["Below 0.3", "Between 0.3 and 0.7", "Above 0.7"],
          correct: 1,
          reveal:
            "The 60-patient trials reject 53.5 percent of the time. The standard error of the difference is 15 × √(2/30) = 3.9 mmHg, so an 8 mmHg effect sits about 2.1 standard errors from zero, barely past the critical value of 2.0. Such a trial is close to a coin flip. The normal-approximation formula gives 0.53, which the simulation matches within its error.",
        },
        question: {
          kind: "number",
          prompt: "What share of the 200 trials reject? Give three decimals.",
          expr: "power60",
          decimals: 3,
          mistakes: [
            {
              expr: "1 - power60",
              message:
                "That is the share that fail to reject, the Type II error rate, often written β. Power is 1 - β.",
            },
          ],
          feedback:
            "0.535: about half of these trials would find the effect and half would report that the drug did not significantly lower pressure, although it does.",
        },
        hints: [
          "The same seed as part b gives the same random draws, now with the effect added. That makes the comparison between parts sharper.",
          "generate reject = p < 0.05",
        ],
        solution:
          "set seed 3141\nsimulate p=r(p), reps(200) nodots: trial 60 8\ngenerate reject = p < 0.05\nsummarize reject\nscalar power60 = r(mean)",
        explanation:
          "With 60 patients the design rejects in about 54 percent of trials, so nearly half of the trials of a drug that works would end in a nonsignificant result. A team that ran this design and reported no significant effect would have learned little. The trial in part a, which missed, was a typical outcome of the design.",
      },
      {
        id: "d",
        title: "Twice as many patients",
        prompt:
          "Simulate 200 trials of 120 patients with the same effect and seed, store the share that reject in power120, and store its Monte Carlo standard error, the standard error of a proportion estimated from 200 trials, in mcse.",
        checks: [
          {
            id: "power",
            label: "power120 is the share of 120-patient trials that reject",
            kind: "value",
            expr: "power120",
            message:
              "Run trial 120 8 inside simulate, after set seed 3141, and store the mean of reject in power120.",
          },
          {
            id: "mcse",
            label: "mcse is the simulation's standard error for power120",
            kind: "value",
            expr: "mcse",
            tol: 0.0002,
            message:
              "A share p estimated from 200 independent trials has standard error sqrt(p*(1 - p)/200).",
          },
        ],
        predict: {
          kind: "choice",
          prompt: "Doubling the trial from 60 to 120 patients will:",
          answers: [
            "Roughly double the power",
            "Raise the power, but by much less than double",
            "Barely change the power",
          ],
          correct: 1,
          reveal:
            "Doubling the trial raises power from 0.535 to 0.815, well short of double. Doubling n divides the standard error by √2, so the effect moves from 2.1 to 2.9 standard errors from zero. Power cannot exceed 1, and it climbs fastest in the middle of its range, which is where this design started.",
        },
        question: {
          kind: "number",
          prompt:
            "What is the Monte Carlo standard error of power120? Give three decimals.",
          expr: "mcse",
          decimals: 3,
          tolerance: 0.001,
          mistakes: [
            {
              expr: "r(sd)",
              message:
                "That is the standard deviation of the 0/1 reject variable across trials. The standard error of its mean divides by √200.",
            },
          ],
          feedback:
            "About 0.027, so the estimate is 0.815 give or take about 0.05 at 95 percent. The formula's 0.83 lies well inside that band. More repetitions would narrow it; 200 is enough to tell 0.54 from 0.82.",
        },
        hints: [
          "The first argument to trial is the total number of patients.",
          "The standard error of a proportion is sqrt(p*(1 - p)/n), with n the number of simulated trials.",
          "scalar mcse = sqrt(power120*(1 - power120)/200)",
        ],
        solution:
          "set seed 3141\nsimulate p=r(p), reps(200) nodots: trial 120 8\ngenerate reject = p < 0.05\nsummarize reject\nscalar power120 = r(mean)\nscalar mcse = sqrt(power120*(1 - power120)/200)",
        explanation:
          "With 60 patients per arm the trial rejects 82 percent of the time, close to the conventional target of 80 percent. Every power figure from a simulation is itself an estimate, and its Monte Carlo standard error, 0.027 here, should be reported with it. The answer also rests on the planning inputs: a standard deviation of 18 rather than 15, or a true effect of 6 rather than 8, would lower it, and rerunning the simulation with those values is how a planner checks.",
      },
    ],
    takeaway:
      "Power is the share of trials of a given design that would reject when the effect is real; simulation estimates it, with a Monte Carlo error that belongs in the report. In this simulated world, 60 patients detect an 8 mmHg effect about half the time and 120 about 82 percent of the time. That licenses a planning claim conditional on the assumed standard deviation and effect, not a guarantee about any single trial, and a nonsignificant result from an underpowered trial is not evidence that the drug does nothing.",
  },
  {
    id: "regression-as-a-comparison",
    set: "foundations",
    title: "A regression on one dummy is a comparison of two means",
    level: "Introductory",
    minutes: 30,
    dataset: "health",
    skills: [
      "difference in means",
      "regress on a dummy",
      "reading regression output",
      "two-sample t-test",
      "HC2 and Welch standard errors",
    ],
    brief: [
      "The first regression most students run is also the oldest comparison in statistics. In the fictional blood-pressure trial, regress the 12-week reading on the treatment indicator and every number in the output has a meaning you already know from a two-sample t-test: a difference in means, its standard error, its t statistic, its p-value and its interval. The data are simulated, so no real drug or patient is described.",
      "You compute the group means by hand, fit the regression, match it against ttest, then relax the equal-variance assumption on both sides. The last part asks what the comparison entitles you to say.",
    ],
    starter: `* A regression on one dummy is a comparison of two means
sysuse health, clear

* Part a: the two group means
summarize bp_after if treated == 0
scalar m0 = r(mean)
summarize bp_after if treated == 1
scalar m1 = ____
scalar gap = ____

* Part b: the same comparison as a regression
regress bp_after ____

* Part c: the two-sample t-test
ttest bp_after, by(____)

* Part d: allow the two groups different variances
ttest bp_after, by(treated) unequal
scalar se_welch = r(se)
regress bp_after treated, vce(____)

* Part e: the interval and the claim
regress bp_after treated
matrix T = r(table)
scalar lo = T[____, 1]
scalar hi = T[____, 1]
`,
    parts: [
      {
        id: "a",
        title: "Two means by hand",
        prompt:
          "Store the mean 12-week pressure of the control arm in m0 and of the treated arm in m1, and the treated-minus-control difference in gap.",
        checks: [
          {
            id: "m0",
            label: "m0 is the control mean",
            kind: "value",
            expr: "m0",
            message:
              "Summarize bp_after if treated == 0 and store r(mean) in m0.",
          },
          {
            id: "m1",
            label: "m1 is the treated mean",
            kind: "value",
            expr: "m1",
            message:
              "Summarize bp_after if treated == 1 and store r(mean) in m1.",
          },
          {
            id: "gap",
            label: "gap is treated minus control",
            kind: "value",
            expr: "gap",
            message:
              "gap should be m1 - m0, so that a fall shows as a negative number.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By how much does the treated arm's mean differ from the control arm's, treated minus control, in mmHg? Give two decimals.",
          expr: "gap",
          decimals: 2,
          mistakes: [
            {
              expr: "m0 - m1",
              message:
                "That is control minus treated. The question asks for treated minus control, which is negative here.",
            },
            {
              expr: "m1",
              message:
                "That is the treated mean itself. Subtract the control mean.",
            },
          ],
          feedback:
            "About -8.88 mmHg: 137.03 in the treated arm against 145.92 in the control arm, from 165 and 177 patients.",
        },
        hints: [
          "summarize with an if condition stores that group's mean in r(mean).",
          "scalar m1 = r(mean)\nscalar gap = m1 - m0",
        ],
        solution:
          "sysuse health, clear\nsummarize bp_after if treated == 0\nscalar m0 = r(mean)\nsummarize bp_after if treated == 1\nscalar m1 = r(mean)\nscalar gap = m1 - m0",
        explanation:
          "The control arm has 177 patients with a 12-week reading and the treated arm 165, 342 in all. The 18 patients who left before 12 weeks are in neither mean. Treated patients average 8.88 mmHg lower.",
      },
      {
        id: "b",
        title: "The same comparison as a regression",
        prompt:
          "Regress bp_after on treated. Find gap and m0 in the output before reading anything else.",
        checks: [
          {
            id: "b",
            label: "The treated coefficient matches the specification",
            kind: "value",
            expr: "_b[treated]",
            message:
              "Regress bp_after on treated alone, with no other variables.",
          },
          {
            id: "cons",
            label: "The constant is estimated",
            kind: "value",
            expr: "_b[_cons]",
            message:
              "Keep the constant in the model. Do not use the noconstant option.",
          },
          {
            id: "n",
            label: "The regression uses the 342 patients with a reading",
            kind: "value",
            expr: "e(N)",
            equals: 342,
            message:
              "Use every patient with a 12-week reading. Do not restrict the sample.",
          },
        ],
        predict: {
          kind: "choice",
          prompt: "Before you run it: the coefficient on treated will equal",
          answers: [
            "gap, the treated mean minus the control mean",
            "m1, the treated mean",
            "The mean of everyone in the sample",
            "Something different from gap, because regression also adjusts for the spread of the data",
          ],
          correct: 0,
          reveal:
            "The coefficient on treated is -8.885, which matches gap to every digit. With one dummy, the fitted value for a control patient is the constant and for a treated patient the constant plus the slope. Least squares sets each fitted value to its group's mean, so the slope is the difference in means.",
        },
        question: {
          kind: "choice",
          prompt: "What is the constant, 145.92?",
          answers: [
            "The mean 12-week pressure of the control arm",
            "The pressure a patient would have with no treatment and no other influences",
            "The mean 12-week pressure of all 342 patients",
            "The effect of not taking the drug",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The constant is a fitted value at treated = 0, and every control patient has treated = 0. It is their mean, nothing more abstract.",
            "The overall mean is 141.63. The constant is the mean of the group coded 0.",
            "An effect is a difference between two situations. The constant is a level: the predicted pressure for the reference group.",
          ],
          feedback:
            "The constant is the fitted value when treated is 0, which is the control mean, m0. Here zero is a real group, so the constant is meaningful; with a continuous regressor it often is not.",
        },
        hints: [
          "regress takes the outcome first, then the regressors.",
          "regress bp_after treated",
        ],
        solution: "regress bp_after treated",
        explanation:
          "The coefficient, -8.885, is gap, and the constant, 145.915, is m0. That is all the regression does here: it compares the two groups. Its standard error, 1.611, and its t statistic, -5.52 on 340 degrees of freedom, are the next things to read, and the next part shows where they come from.",
      },
      {
        id: "c",
        title: "The two-sample t-test",
        prompt:
          "Run a two-sample t-test of bp_after by treated with equal variances, the default, and compare it with the regression line for treated.",
        checks: [
          {
            id: "t",
            label: "ttest compared the arms",
            kind: "value",
            expr: "r(t)",
            message:
              "Run ttest bp_after, by(treated). The outcome goes before the comma and the grouping variable in by().",
          },
          {
            id: "df",
            label: "The test has 340 degrees of freedom",
            kind: "value",
            expr: "r(df_t)",
            equals: 340,
            message:
              "With equal variances the two-sample test has n0 + n1 - 2 = 340 degrees of freedom. Do not add the unequal option in this part.",
          },
        ],
        predict: {
          kind: "number",
          prompt:
            "Predict the standard error ttest will report for the difference in means, in mmHg.",
          expr: "r(se)",
          decimals: 2,
          reveal:
            "It is 1.61, the regression's standard error for treated to every digit. Both pool the two groups' variances into one estimate and use 340 degrees of freedom, so they are the same calculation written two ways.",
        },
        question: {
          kind: "choice",
          prompt:
            "ttest reports t = 5.52 and regress reports t = -5.52. Why the opposite signs?",
          answers: [
            "ttest's diff is mean(0) - mean(1), control minus treated, while the regression slope is treated minus control",
            "The two commands use different standard errors",
            "ttest reports an absolute value",
            "One of the two is wrong",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The standard errors are identical, 1.611. Only the direction of the subtraction differs.",
            "ttest does report negative statistics when the first group's mean is lower. Its first group here is the control arm.",
            "Both are right. They subtract in opposite orders, so every signed number flips and nothing else changes.",
          ],
          feedback:
            "Same magnitude, same p-value, same degrees of freedom. Reading the direction of a difference from the output's own label, here diff = mean(0) - mean(1), avoids the sign error.",
        },
        hints: [
          "ttest varname, by(groupvar) compares the means of varname across the two groups.",
          "ttest bp_after, by(treated)",
        ],
        solution: "ttest bp_after, by(treated)",
        explanation:
          "The difference, its standard error, t, degrees of freedom and p-value agree with the regression line for treated, up to sign. The equal-variance t-test is a regression on a dummy. The one small difference is the standard error of each group's mean: ttest uses each group's own standard deviation, while the regression's constant uses the pooled residual one, so the regression reports 1.119 for the constant against ttest's 1.114 for the control mean.",
      },
      {
        id: "d",
        title: "Different variances on both sides",
        prompt:
          "Run the unequal-variance t-test and store its standard error in se_welch. Then refit the regression with HC2 standard errors, vce(hc2), and compare.",
        checks: [
          {
            id: "welch",
            label: "se_welch is the unequal-variance standard error",
            kind: "value",
            expr: "se_welch",
            message:
              "Run ttest bp_after, by(treated) unequal and store r(se) right after it.",
          },
          {
            id: "hc2",
            label: "The regression uses HC2 standard errors",
            kind: "value",
            expr: "_se[treated]",
            message:
              "Refit with regress bp_after treated, vce(hc2). The HC1 robust option gives a slightly different number.",
          },
        ],
        predict: {
          kind: "choice",
          prompt:
            "The two arms have standard deviations of 14.8 and 15.0 mmHg and similar sizes. Compared with 1.611, the unequal-variance standard error will be:",
          answers: ["Much larger", "About the same", "Much smaller"],
          correct: 1,
          reveal:
            "The unequal-variance standard error is 1.6113, against 1.6108 with equal variances. With nearly equal spreads and nearly equal group sizes, pooling the variances costs nothing. The HC2 regression standard error is 1.6113 too, exactly the Welch figure, because HC2 with a single dummy reduces to the Welch formula.",
        },
        question: {
          kind: "choice",
          prompt:
            "When does the choice between equal-variance and unequal-variance standard errors matter most?",
          answers: [
            "When the groups have different spreads and different sizes",
            "When the sample is large",
            "When the difference in means is large",
            "Whenever the p-value is below 0.05",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "With large samples the two standard errors converge when the groups are balanced, and they can stay apart when the groups are unbalanced. Size alone is not the trigger.",
            "The standard error does not depend on the size of the difference, only on the spreads and the group sizes.",
            "The choice should be made from the design and the data's spread, not from whether a result is significant.",
          ],
          feedback:
            "The pooled formula weights each group's variance by its size. If the smaller group is also the more variable, pooling understates the standard error, and the unequal-variance version, or HC2 in a regression, protects against that.",
        },
        hints: [
          "The unequal option asks ttest for the Welch standard error and Satterthwaite's degrees of freedom.",
          "ttest bp_after, by(treated) unequal\nscalar se_welch = r(se)\nregress bp_after treated, vce(hc2)",
        ],
        solution:
          "ttest bp_after, by(treated) unequal\nscalar se_welch = r(se)\nregress bp_after treated, vce(hc2)",
        explanation:
          "The Welch standard error and the HC2 standard error agree to every digit, 1.6113, so the regression can reproduce the unequal-variance test as well as the equal-variance one. The degrees of freedom differ: ttest uses Satterthwaite's 337.9, while regress keeps 340. With samples this large that changes nothing visible. Here the arms are so alike in spread and size that every version gives the same answer, which is worth checking rather than assuming.",
      },
      {
        id: "e",
        title: "The interval and the claim",
        prompt:
          "Refit the equal-variance regression and store the lower and upper limits of the 95 percent interval for treated in lo and hi, from r(table).",
        checks: [
          {
            id: "lo",
            label: "lo is the lower limit for treated",
            kind: "value",
            expr: "lo",
            message:
              "The rows of r(table) are b, se, t, pvalue, ll, ul, df, crit and eform. The lower limit is row 5, column 1.",
          },
          {
            id: "hi",
            label: "hi is the upper limit for treated",
            kind: "value",
            expr: "hi",
            message:
              "The upper limit is row 6 of r(table). Refit regress bp_after treated without vce() so the interval matches the equal-variance test.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Which claim does this evidence license?",
          answers: [
            "Among patients who completed the trial, assignment to the drug lowered average 12-week pressure by about 8.9 mmHg, with a 95 percent interval of about 5.7 to 12.1, provided that dropout was unrelated to how patients would have responded",
            "The drug lowers every patient's pressure by 8.9 mmHg",
            "Because p < 0.001, the drug's effect is large and clinically important",
            "Untreated patients in general have a systolic pressure of 145.9 mmHg",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "A difference in means is an average effect. A trial sees each patient in only one arm, so it cannot tell whether the drug lowered everyone's pressure by the same amount or some patients' by a lot and others' not at all.",
            "The p-value measures how surprising the data would be with no effect. Whether 9 mmHg matters clinically is a separate judgment that the p-value does not make.",
            "The constant is the mean of this trial's control arm at 12 weeks. Patients outside the trial, or measured at another time, could differ.",
          ],
          feedback:
            "Random assignment makes the difference in means an estimate of the average effect of assignment. The 18 patients who left are the caveat, so the claim names the completers and the assumption about dropout. The simulation behind these data built in a true effect of 8 mmHg, which the interval contains.",
        },
        hints: [
          "Copy r(table) into a matrix first, since scalar cannot index r(table) directly.",
          "matrix T = r(table)\nscalar lo = T[5, 1]\nscalar hi = T[6, 1]",
        ],
        solution:
          "regress bp_after treated\nmatrix T = r(table)\nscalar lo = T[5, 1]\nscalar hi = T[6, 1]",
        explanation:
          "The interval runs from -12.05 to -5.72 mmHg. It is the same interval ttest reports for diff, with the sign flipped. Read the output in order: the sample (342 completers), the comparison (treated against control), the estimate (-8.9), its uncertainty (standard error 1.6, interval -12.1 to -5.7), and then the claim the design supports. Randomization licenses a causal reading of the difference. The regression output alone, without the design, would license only a comparison.",
      },
    ],
    takeaway:
      "A regression of an outcome on a single 0/1 dummy is a difference in means: the constant is the mean of the group coded 0, the slope is the difference, and its conventional standard error is the equal-variance two-sample t-test's, while HC2 reproduces the unequal-variance one. In a randomized trial that licenses a claim about the average effect of assignment among those measured. It does not license a claim about any individual patient, or about patients who left the trial.",
  },
];
