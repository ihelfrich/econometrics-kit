// Console problems: theory by simulation (stage 7 of docs/curriculum-path.md).
// Each problem states a result with its conditions, computes the value the
// theory predicts, checks it against a seeded simulation with its Monte Carlo
// error, and then breaks one condition to show what fails. Simulated draws
// are fixed by set seed lines in the starter, so a student's numbers equal
// the reference run's and checks can compare them closely.
export const THEORY_SIM_PROBLEMS = [
  {
    id: "variance-divides-by-n",
    set: "theory-sim",
    title: "Biased but consistent: a variance that divides by n",
    level: "Advanced",
    minutes: 35,
    dataset: "labor",
    skills: [
      "bias and consistency",
      "sampling from a finite population",
      "simulate with a program",
      "Monte Carlo standard error",
      "an unbiased but inconsistent estimator",
    ],
    brief: [
      "The maximum likelihood estimator of a variance divides the sum of squared deviations by n, not n - 1. Its expectation is (n - 1)/n times the true variance, so its bias is exactly -σ²/n: negative at every sample size, and shrinking to zero as n grows. That is the textbook case of an estimator that is biased but consistent. Its mirror image is an estimator that is unbiased but not consistent, and this problem builds both.",
      "You will treat the 586 workers with a recorded wage in the labor dataset as a whole population, so its variance is a known truth. Drawing workers with replacement makes each draw independent with the population's distribution, which is the setting in which the formula above holds exactly, whatever the shape of the wage distribution. The dataset is fictional, so nothing here describes real workers.",
      "The starter fixes the random-number seed before each simulation. That is not a formality: with the same seed your 200 samples are the same 200 samples as the worked solution's, so the checks can compare your numbers with the reference to many digits. A different seed would give different, equally valid numbers that differ by Monte Carlo error.",
    ],
    starter: `* Biased but consistent: a variance that divides by n

* Part a: the 586 wages as a population
sysuse labor, clear
keep if !missing(wage)
quietly summarize wage
scalar mu = r(mean)
scalar sig2 = ____
generate d4 = (wage - scalar(mu))^4
quietly summarize d4
scalar m4 = ____

* Part b: 200 samples of 10 workers, drawn with replacement
capture program drop wagedraw
program define wagedraw, rclass
    args n
    preserve
    bsample \`n'
    quietly summarize wage
    return scalar mle = ____
    return scalar s2 = r(Var)
    return scalar first = (wage[1] - scalar(mu))^2
    restore
end
set seed 2027
simulate mle=r(mle) s2=r(s2) first=r(first), reps(200) nodots: wagedraw ____
summarize mle s2 first
quietly summarize first
scalar sd_first10 = r(sd)
quietly summarize mle
scalar bias10 = ____
scalar mcse10 = ____
scalar theory10 = ____

* Part c: the same experiment with samples of 100
sysuse labor, clear
keep if !missing(wage)
set seed 2028
simulate mle=r(mle) s2=r(s2) first=r(first), reps(200) nodots: wagedraw 100
summarize mle s2 first
quietly summarize mle
scalar bias100 = ____
scalar mcse100 = ____
scalar theory100 = ____

* Part d: an estimator that ignores n
quietly summarize first
scalar sd_first100 = ____
scalar sd_theory = ____
`,
    parts: [
      {
        id: "a",
        title: "Fix the population and its variance",
        prompt:
          "Keep the 586 workers with a wage and treat them as the population. Store the population mean in mu (the starter does this), the population variance in sig2, and the population fourth central moment, the mean of (wage - mu)^4, in m4. A population variance averages squared deviations over all N members, so it divides by N, not N - 1.",
        checks: [
          {
            id: "obs",
            label: "The population has 586 workers",
            kind: "observations",
            equals: 586,
            message:
              "Drop the workers whose wage is missing with keep if !missing(wage). The population is the 586 workers with a recorded wage.",
          },
          {
            id: "sig2",
            label: "sig2 is the population variance, dividing by N",
            kind: "value",
            expr: "scalar(sig2)",
            message:
              "summarize reports r(Var), which divides by N - 1. Multiply it by (r(N) - 1)/r(N) to divide by N instead.",
          },
          {
            id: "m4",
            label: "m4 is the mean of the fourth powers of deviations",
            kind: "value",
            expr: "scalar(m4)",
            message:
              "After summarize d4, the fourth central moment is the mean of d4, r(mean), not its sum or its standard deviation.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the population variance of wages, sig2? Give two decimals.",
          expr: "scalar(sig2)",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(sig2) * 586 / 585",
              message:
                "That is r(Var), which divides by N - 1. Here the 586 workers are the whole population, not a sample from one, so their variance divides by N.",
            },
            {
              expr: "sqrt(scalar(sig2))",
              message:
                "That is the population standard deviation. The question asks for the variance, its square.",
            },
          ],
          feedback:
            "The population variance is 66.73 dollars squared. Every simulation below is judged against this number.",
        },
        hints: [
          "r(Var) and r(N) are both available straight after quietly summarize wage.",
          "Dividing by N rather than N - 1 means multiplying r(Var) by (r(N) - 1)/r(N).",
          "scalar sig2 = r(Var) * (r(N) - 1) / r(N), and after summarize d4, scalar m4 = r(mean).",
        ],
        solution:
          "sysuse labor, clear\nkeep if !missing(wage)\nquietly summarize wage\nscalar mu = r(mean)\nscalar sig2 = r(Var) * (r(N) - 1) / r(N)\ngenerate d4 = (wage - scalar(mu))^4\nquietly summarize d4\nscalar m4 = r(mean)",
        explanation:
          "The population mean is 18.95 dollars and the population variance 66.73. Dividing by N is right here because nothing is being estimated: these 586 numbers are the whole population of the experiment. The fourth central moment, about 17,534, is 3.94 times σ⁴, so wages here have somewhat heavier tails than a normal distribution, whose ratio would be 3. That ratio, the kurtosis, will govern how noisy the variance estimators are, but not their bias: the bias of the divide-by-n estimator is -σ²/n for any distribution with a finite variance.",
      },
      {
        id: "b",
        title: "Simulate samples of 10",
        prompt:
          "Complete the program so that mle is the variance that divides by the sample size, then run 200 replications with samples of 10. Store the simulated bias of mle, its mean minus sig2, in bias10; its Monte Carlo standard error, the standard deviation of mle divided by the square root of the number of replications, in mcse10; and the theoretical bias -sig2/10 in theory10. The starter also keeps the spread of first in sd_first10 for part d.",
        predict: {
          kind: "choice",
          prompt:
            "Across 200 samples of 10 workers, where will the average of mle fall relative to the true 66.73?",
          answers: [
            "About 6.7 below it, since the estimator's expectation is 0.9 times the truth",
            "Close to it, since every sample is drawn from the right population",
            "Above it, since small samples overstate spread",
          ],
          correct: 0,
          reveal:
            "The average of mle is about 60.2, close to the predicted 66.73 × 0.9 = 60.05. Sample deviations are measured from the sample mean, which sits closer to the sample's own points than the population mean does, so squared deviations are too small on average by exactly one observation's worth. Dividing by n - 1 instead puts that observation back, which is why s2 averages close to 66.7.",
        },
        checks: [
          {
            id: "reps",
            label: "The simulation has 200 replications",
            kind: "observations",
            equals: 200,
            message:
              "simulate replaces the data with one row per replication. Run it with reps(200) and samples of 10: wagedraw 10.",
          },
          {
            id: "bias",
            label: "bias10 is the mean of mle minus sig2",
            kind: "value",
            expr: "scalar(bias10)",
            message:
              "After quietly summarize mle, the simulated bias is r(mean) - sig2. If it is far from -6.5, check that mle divides by r(N), that the seed is 2027 and that the samples have 10 workers.",
          },
          {
            id: "mcse",
            label: "mcse10 is the Monte Carlo standard error of that mean",
            kind: "value",
            expr: "scalar(mcse10)",
            message:
              "The Monte Carlo standard error of an average over replications is r(sd) / sqrt(r(N)), the standard deviation of mle across replications over the square root of 200.",
          },
          {
            id: "theory",
            label: "theory10 is -sig2/10",
            kind: "value",
            expr: "scalar(theory10)",
            message:
              "The theoretical bias of the divide-by-n estimator is -σ²/n, so theory10 = -sig2 / 10.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the Monte Carlo standard error of the average of mle, mcse10? Give two decimals.",
          expr: "scalar(mcse10)",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(mcse10) * sqrt(200)",
              message:
                "That is the standard deviation of mle across samples, how much one sample's estimate varies. The uncertainty in the average of 200 such estimates is that divided by the square root of 200.",
            },
          ],
          feedback:
            "The Monte Carlo standard error is 2.33. The simulated bias, -6.49, sits 0.08 Monte Carlo standard errors from the theoretical -6.67: as close an agreement as 200 replications can show.",
        },
        hints: [
          "Inside the program, r(Var) divides by r(N) - 1; mle needs r(Var) * (r(N) - 1) / r(N).",
          "After quietly summarize mle, r(mean), r(sd) and r(N) describe the 200 estimates.",
          "return scalar mle = r(Var) * (r(N) - 1) / r(N); run wagedraw 10; then scalar bias10 = r(mean) - sig2, scalar mcse10 = r(sd) / sqrt(r(N)), scalar theory10 = -sig2 / 10.",
        ],
        solution:
          "capture program drop wagedraw\nprogram define wagedraw, rclass\n    args n\n    preserve\n    bsample `n'\n    quietly summarize wage\n    return scalar mle = r(Var) * (r(N) - 1) / r(N)\n    return scalar s2 = r(Var)\n    return scalar first = (wage[1] - scalar(mu))^2\n    restore\nend\nset seed 2027\nsimulate mle=r(mle) s2=r(s2) first=r(first), reps(200) nodots: wagedraw 10\nsummarize mle s2 first\nquietly summarize first\nscalar sd_first10 = r(sd)\nquietly summarize mle\nscalar bias10 = r(mean) - sig2\nscalar mcse10 = r(sd) / sqrt(r(N))\nscalar theory10 = -sig2 / 10",
        explanation:
          "The average of mle is 60.24, a simulated bias of -6.49 against a theoretical -6.67, and the Monte Carlo standard error is 2.33, so the two differ by less than a tenth of a standard error. The bias is also nearly three Monte Carlo standard errors from zero, so 200 replications are enough to see it. The unbiased s2 averages 66.93, 0.20 above the truth with a Monte Carlo standard error of 2.59. Notice what the comparison needs: a theoretical value, a simulated value and the simulation's own uncertainty. Without the third, a gap of 0.18 between -6.49 and -6.67 could not be read at all. The standard deviation of mle across samples, 32.9, measures how far a single estimate strays; it is not the uncertainty of the average.",
      },
      {
        id: "c",
        title: "Let n grow",
        prompt:
          "Reload the population, because simulate replaced it with the results, and rerun the experiment with samples of 100 (the starter fixes the seed at 2028). Store bias100, mcse100 and theory100 = -sig2/100 as before.",
        predict: {
          kind: "choice",
          prompt:
            "At n = 100 the theoretical bias is -0.67. Will 200 replications be able to tell the bias of mle apart from zero?",
          answers: [
            "Yes: the bias is still negative, so the average will clearly fall below 66.73",
            "No: the Monte Carlo standard error will be about as large as the bias itself",
            "Yes, and more easily than at n = 10, since larger samples give more precise estimates",
          ],
          correct: 1,
          reveal:
            "The Monte Carlo standard error is 0.83, larger than the bias of 0.67 it is trying to detect. Larger samples do make each estimate more precise, its standard deviation falls from about 33 to about 12, but the bias falls faster, by a factor of 10 rather than about 3. Detecting a bias of -σ²/n needs a Monte Carlo standard error well below it, and that takes more replications as n grows, not fewer.",
        },
        checks: [
          {
            id: "reps",
            label: "The simulation has 200 replications",
            kind: "observations",
            equals: 200,
            message:
              "Reload the population with sysuse labor, clear and keep if !missing(wage) before simulating again, then run wagedraw 100 with reps(200).",
          },
          {
            id: "bias",
            label: "bias100 is the mean of mle minus sig2",
            kind: "value",
            expr: "scalar(bias100)",
            message:
              "After quietly summarize mle in the new simulation, bias100 = r(mean) - sig2. Check that the seed is 2028 and the sample size 100.",
          },
          {
            id: "mcse",
            label: "mcse100 is the Monte Carlo standard error",
            kind: "value",
            expr: "scalar(mcse100)",
            message:
              "mcse100 = r(sd) / sqrt(r(N)) from the summary of mle in the samples of 100.",
          },
          {
            id: "theory",
            label: "theory100 is -sig2/100",
            kind: "value",
            expr: "scalar(theory100)",
            message:
              "The theoretical bias at n = 100 is -sig2 / 100, about -0.67.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The simulated bias at n = 100 is -1.83, against a theoretical -0.67. What is the right reading?",
          answers: [
            "The simulation agrees with the theory: the gap of 1.17 is 1.4 Monte Carlo standard errors, well within what 200 replications produce by chance",
            "The formula -σ²/n fails at n = 100 because wages are not normally distributed",
            "The bias of the divide-by-n estimator must be growing with n",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The bias formula needs only a finite variance and independent draws. Normality affects the estimator's spread, through the fourth moment, not its expectation.",
            "The simulated bias is larger in magnitude than the theory, but 200 replications cannot resolve it: the Monte Carlo standard error is 0.83. Compare -6.49 at n = 10, which was measured with an error of 2.33.",
          ],
          feedback:
            "Read every simulated number against its Monte Carlo error. Here the gap is 1.4 standard errors, and even the unbiased s2 shows a simulated bias of -1.18 in these same samples.",
        },
        hints: [
          "The population is gone after the first simulate. sysuse labor, clear and keep if !missing(wage) restore it.",
          "The program wagedraw is still defined; only its argument changes.",
          "simulate mle=r(mle) s2=r(s2) first=r(first), reps(200) nodots: wagedraw 100, then the same three scalars with 100 in place of 10.",
        ],
        solution:
          "sysuse labor, clear\nkeep if !missing(wage)\nset seed 2028\nsimulate mle=r(mle) s2=r(s2) first=r(first), reps(200) nodots: wagedraw 100\nsummarize mle s2 first\nquietly summarize mle\nscalar bias100 = r(mean) - sig2\nscalar mcse100 = r(sd) / sqrt(r(N))\nscalar theory100 = -sig2 / 100",
        explanation:
          "Consistency is a statement about the whole sampling distribution collapsing onto the truth, and both halves show here. The bias, -σ²/n, falls tenfold. The standard deviation of mle falls from 32.9 to 11.7, close to the theoretical 33.8 and 11.4 that follow from Var(s²) = (μ₄ - σ⁴(n - 3)/(n - 1))/n, where μ₄ is the m4 you stored. Both go to zero, so mle converges in probability to σ². The bias goes to zero faster than the spread, which is why, at n = 100, the bias is a small part of the estimator's mean squared error and why the simulation can no longer see it.",
      },
      {
        id: "d",
        title: "An unbiased estimator that never improves",
        prompt:
          "The variable first is (x₁ - μ)², the squared deviation of the first worker drawn from the known population mean. Its expectation is σ² at every n, so it is unbiased, yet it ignores every observation but one. Store its standard deviation in the samples of 100 in sd_first100, and its theoretical standard deviation, sqrt(m4 - sig2^2), in sd_theory.",
        predict: {
          kind: "choice",
          prompt:
            "The standard deviation of first was 79.7 in samples of 10. What will it be in samples of 100?",
          answers: [
            "About 25, smaller by the square root of 10",
            "About 8, smaller by a factor of 10",
            "About the same, near 80",
          ],
          correct: 2,
          reveal:
            "It is 78.8. first uses one draw whatever n is, so its distribution does not depend on n at all and the two simulations differ only by Monte Carlo error. Unbiasedness says where an estimator is centered; it says nothing about whether more data help.",
        },
        checks: [
          {
            id: "sd",
            label: "sd_first100 is the standard deviation of first at n = 100",
            kind: "value",
            expr: "scalar(sd_first100)",
            message:
              "Summarize first in the samples of 100 and store r(sd). Run this part after part c's simulation, not after reloading the population.",
          },
          {
            id: "theory",
            label: "sd_theory is sqrt(m4 - sig2^2)",
            kind: "value",
            expr: "scalar(sd_theory)",
            message:
              "Var((x - μ)²) = E[(x - μ)⁴] - (E[(x - μ)²])² = m4 - sig2². Take its square root.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is sd_first100 / sd_first10, the ratio of the spread of first at n = 100 to its spread at n = 10? Give two decimals.",
          expr: "scalar(sd_first100) / scalar(sd_first10)",
          decimals: 2,
          mistakes: [
            {
              value: 0.32,
              message:
                "0.32 is 1 / sqrt(10), what the ratio would be if first averaged over the sample. Compute the ratio from your two stored scalars.",
            },
          ],
          feedback:
            "The ratio is 0.99: no improvement at all. For mle the same ratio is 11.7 / 32.9, about 0.36.",
        },
        hints: [
          "The data in memory are the 200 replications with samples of 100; first is one of the variables.",
          "m4 and sig2 are scalars from part a and survive every simulate.",
          "quietly summarize first, scalar sd_first100 = r(sd), scalar sd_theory = sqrt(m4 - sig2^2).",
        ],
        solution:
          "quietly summarize first\nscalar sd_first100 = r(sd)\nscalar sd_theory = sqrt(m4 - sig2^2)",
        explanation:
          "first averages 58.8 across these 200 draws, against a true 66.7 and a Monte Carlo standard error of 5.6, so the simulation is consistent with its being unbiased. Its theoretical standard deviation is 114, and the simulated 78.8 falls short of that for an instructive reason: first is the square of a heavy-tailed deviation, so its own spread depends on the eighth moment of wages, and 200 draws rarely include the rare huge values that make the standard deviation 114. A Monte Carlo estimate of a spread can be far less precise than one of a mean. The pair of estimators separates two properties a qualifying exam likes to blur: mle is biased and consistent, since its bias and variance both vanish; first is unbiased and inconsistent, since its variance never moves. Consistency needs the whole distribution to collapse, and unbiasedness is neither necessary nor sufficient for it.",
      },
    ],
    takeaway:
      "A simulation can confirm that the divide-by-n variance has bias -σ²/n and that its whole distribution collapses on σ², which is what consistency means. It cannot detect a bias smaller than its own Monte Carlo error, and it shows that unbiasedness alone, as in (x₁ - μ)², guarantees nothing as n grows.",
  },
  {
    id: "clt-skewed-mean",
    set: "theory-sim",
    title: "The central limit theorem for a skewed mean",
    level: "Advanced",
    minutes: 40,
    dataset: "firms",
    skills: [
      "central limit theorem",
      "skewness of a sample mean",
      "exact tail probabilities",
      "Monte Carlo error of a proportion",
      "the Cauchy counterexample",
    ],
    brief: [
      "Sales of the 60 fictional firms in the firms dataset are strongly right-skewed, so a normal interval for mean sales from a handful of firms deserves suspicion. The central limit theorem says that for independent draws with a finite variance, √n(x̄ - μ)/σ converges in distribution to a standard normal. It says nothing about how large n must be, and the answer depends on the skewness.",
      "You will study the question where the theory is exact. The exponential distribution with mean 1 has standard deviation 1 and skewness 2, close to the firms' sales, and the sum of n independent exponentials has a gamma distribution, so every tail probability of the standardized mean can be computed exactly with gammap(). The skewness of a mean of n independent draws is the population skewness divided by √n, also exactly. Simulations then check both facts, with Monte Carlo error attached, and a last part removes the condition the theorem needs.",
      "The starter fixes the seed before each simulation so that your draws equal the worked solution's and your counts can be checked exactly.",
    ],
    starter: `* The central limit theorem for a skewed mean

* Part a: how skewed are firm sales?
sysuse firms, clear
keep if year == 2021
summarize sales, ____
scalar skew_sales = ____

* Part b: standardized means of 5 exponential draws
capture program drop meanexp
program define meanexp, rclass
    args n
    drop _all
    set obs \`n'
    generate x = rexponential(1)
    quietly summarize x
    return scalar z = ____
end
set seed 3101
simulate z=r(z), reps(200) nodots: meanexp 5
summarize z, detail
scalar skew5 = r(skewness)
scalar skew_theory5 = ____
count if z > invnormal(0.95)
scalar up5 = r(N) / 200
count if z < -invnormal(0.95)
scalar lo5 = ____

* Part c: the exact tails at n = 5
scalar up5_exact = 1 - gammap(5, ____)
scalar lo5_exact = gammap(5, ____)
scalar mcse_up5 = ____

* Part d: the same at n = 100
set seed 3102
simulate z=r(z), reps(200) nodots: meanexp ____
summarize z, detail
scalar skew100 = r(skewness)
count if z > invnormal(0.95)
scalar up100 = r(N) / 200
scalar up100_exact = ____

* Part e: a distribution without a variance
capture program drop meancauchy
program define meancauchy, rclass
    args n
    drop _all
    set obs \`n'
    generate x = rt(1)
    quietly summarize x
    return scalar xbar = r(mean)
end
set seed 3106
simulate xbar=r(xbar), reps(200) nodots: meancauchy 100
count if ____
scalar far100 = r(N) / 200
`,
    parts: [
      {
        id: "a",
        title: "Measure the skewness of firm sales",
        prompt:
          "Keep the 60 firms' sales in 2021, summarize sales with the detail option, and store the skewness in skew_sales.",
        checks: [
          {
            id: "obs",
            label: "One year of 60 firms is in memory",
            kind: "observations",
            equals: 60,
            message:
              "Keep a single year, keep if year == 2021, so that each firm appears once.",
          },
          {
            id: "skew",
            label: "skew_sales is the skewness of 2021 sales",
            kind: "value",
            expr: "scalar(skew_sales)",
            message:
              "summarize sales, detail reports the skewness in r(skewness). Store it straight after that command.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is the skewness of 2021 sales? Give two decimals.",
          expr: "scalar(skew_sales)",
          decimals: 2,
          mistakes: [
            {
              value: 6.93,
              message:
                "6.93 is the kurtosis, the standardized fourth moment. Skewness is the standardized third moment, listed just above it.",
            },
          ],
          feedback:
            "The skewness is 1.95, close to the exponential distribution's 2. The mean, 171, sits far above the median, 97: a few large firms pull it up.",
        },
        hints: [
          "The detail option of summarize adds percentiles, skewness and kurtosis.",
          "r(skewness) is set by summarize, detail.",
          "summarize sales, detail, then scalar skew_sales = r(skewness).",
        ],
        solution:
          "sysuse firms, clear\nkeep if year == 2021\nsummarize sales, detail\nscalar skew_sales = r(skewness)",
        explanation:
          "With a skewness near 2, the distribution of sales looks like an exponential: most firms small, a long tail of large ones. A sample mean inherits a damped version of this shape. The question for the rest of the problem is how damped, at a given n, and what that does to a normal interval or test. Working with an exponential population rather than these 60 firms is what makes the answer exact.",
      },
      {
        id: "b",
        title: "Simulate standardized means at n = 5",
        prompt:
          "Complete the program so that it returns z = √n(x̄ - 1), the mean of n exponential draws standardized with the known mean and standard deviation, both 1. Run 200 replications with n = 5. Store the simulated skewness of z in skew5 (the starter does this) and the theoretical skewness, 2/√5, in skew_theory5. Then store the shares of z above 1.645 and below -1.645 in up5 and lo5.",
        predict: {
          kind: "choice",
          prompt:
            "A normal z puts 5 percent beyond each of ±1.645. For the standardized mean of 5 exponential draws, which tail will hold more?",
          answers: [
            "The upper tail, above 1.645",
            "The lower tail, below -1.645",
            "Neither; the two tails will be about equal",
          ],
          correct: 0,
          reveal:
            "The upper tail holds 17 of 200 draws, the lower tail 2. A mean of a right-skewed variable is itself right-skewed: a single large draw can pull it far up, but nothing can pull it far below zero, since exponential draws are never negative. The lower tail of x̄ is bounded at 0, which is z = -√5 = -2.24.",
        },
        checks: [
          {
            id: "reps",
            label: "The simulation has 200 replications",
            kind: "observations",
            equals: 200,
            message:
              "Run simulate z=r(z), reps(200) nodots: meanexp 5 after set seed 3101.",
          },
          {
            id: "skew5",
            label: "skew5 is the skewness of the simulated z",
            kind: "value",
            expr: "scalar(skew5)",
            message:
              "skew5 is r(skewness) after summarize z, detail. If it differs from the reference, the draws differ: check that the seed is 3101, that the program draws rexponential(1) and that the sample size is 5.",
          },
          {
            id: "theory",
            label: "skew_theory5 is 2/√5",
            kind: "value",
            expr: "scalar(skew_theory5)",
            message:
              "The skewness of a mean of n independent draws is the population skewness over √n: 2 / sqrt(5).",
          },
          {
            id: "up",
            label: "up5 is the share of z above 1.645",
            kind: "value",
            expr: "scalar(up5)",
            message:
              "count if z > invnormal(0.95) sets r(N); divide it by 200.",
          },
          {
            id: "lo",
            label: "lo5 is the share of z below -1.645",
            kind: "value",
            expr: "scalar(lo5)",
            message:
              "Use the second count, count if z < -invnormal(0.95), and divide its r(N) by 200.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What skewness does theory give for z at n = 5? Give two decimals.",
          expr: "scalar(skew_theory5)",
          decimals: 2,
          mistakes: [
            {
              value: 2,
              message:
                "2 is the skewness of a single exponential draw. Averaging n independent draws divides the skewness by √n.",
            },
            {
              value: 0.4,
              message:
                "0.4 is 2/n. The third cumulant of a sum grows like n and its standard deviation like √n, so the skewness of the mean is 2/√n.",
            },
          ],
          feedback:
            "Theory says 0.89; the 200 simulated values give 0.75. The standard error of a sample skewness from 200 draws is at least 0.17, more for skewed data, so the two agree.",
        },
        hints: [
          "The program sees the sample size as the local macro `n'. r(mean) is the sample mean after summarize.",
          "Shares are counts over replications: r(N) after count, divided by 200.",
          "return scalar z = sqrt(`n') * (r(mean) - 1); scalar skew_theory5 = 2 / sqrt(5); scalar lo5 = r(N) / 200.",
        ],
        solution:
          "capture program drop meanexp\nprogram define meanexp, rclass\n    args n\n    drop _all\n    set obs `n'\n    generate x = rexponential(1)\n    quietly summarize x\n    return scalar z = sqrt(`n') * (r(mean) - 1)\nend\nset seed 3101\nsimulate z=r(z), reps(200) nodots: meanexp 5\nsummarize z, detail\nscalar skew5 = r(skewness)\nscalar skew_theory5 = 2 / sqrt(5)\ncount if z > invnormal(0.95)\nscalar up5 = r(N) / 200\ncount if z < -invnormal(0.95)\nscalar lo5 = r(N) / 200",
        explanation:
          "At n = 5, 8.5 percent of standardized means exceed 1.645 and 1 percent fall below -1.645. A one-sided 5 percent test of a high mean would reject too often; one of a low mean almost never. A two-sided 10 percent test, which adds the two tails, looks nearly right at 9.5 percent, which is exactly how skewness hides: it moves probability from one tail to the other. Why skewness falls like 1/√n: cumulants of independent sums add, so the third cumulant of a sum is n times γσ³ while its standard deviation is √n σ, and the ratio, the skewness, is γ/√n.",
      },
      {
        id: "c",
        title: "Compute the exact tails",
        prompt:
          "The sum of n independent exponentials with mean 1 has a gamma distribution with shape n, and gammap(n, s) is its distribution function at s. z > c holds exactly when the sum exceeds n + c√n. Store the exact upper tail, P(z > 1.645), in up5_exact and the exact lower tail, P(z < -1.645), in lo5_exact. Then store the Monte Carlo standard error of a simulated share near up5_exact, sqrt(p(1 - p)/200) with p = up5_exact, in mcse_up5.",
        checks: [
          {
            id: "up",
            label: "up5_exact is 1 - gammap(5, 5 + 1.645√5)",
            kind: "value",
            expr: "scalar(up5_exact)",
            message:
              "z > c means the sum of 5 draws exceeds 5 + c√5. Use c = invnormal(0.95) and 1 - gammap(5, 5 + invnormal(0.95) * sqrt(5)).",
          },
          {
            id: "lo",
            label: "lo5_exact is gammap(5, 5 - 1.645√5)",
            kind: "value",
            expr: "scalar(lo5_exact)",
            message:
              "The lower tail is the gamma distribution function at 5 - invnormal(0.95) * sqrt(5), with no 1 minus in front.",
          },
          {
            id: "mcse",
            label: "mcse_up5 is sqrt(p(1 - p)/200)",
            kind: "value",
            expr: "scalar(mcse_up5)",
            message:
              "A share of 200 independent replications has standard error sqrt(p * (1 - p) / 200). Use p = up5_exact.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the exact probability that z exceeds 1.645 at n = 5? Give three decimals.",
          expr: "scalar(up5_exact)",
          decimals: 3,
          mistakes: [
            {
              value: 0.05,
              message:
                "0.05 is what the normal approximation says. The exact gamma calculation gives the probability for samples of 5.",
            },
            {
              expr: "scalar(up5)",
              message:
                "That is the simulated share from part b. The question asks for the exact value from gammap(), which the simulation estimates.",
            },
          ],
          feedback:
            "The exact upper tail is 0.067, a third larger than the nominal 0.05. The simulated 0.085 is 1.0 Monte Carlo standard errors from it.",
        },
        hints: [
          "With mean 1 and standard deviation 1, z = (S - n)/√n, where S is the sum. Solve z > c for S.",
          "gammap(a, x) is the probability that a gamma variable with shape a and scale 1 is at most x.",
          "scalar up5_exact = 1 - gammap(5, 5 + invnormal(0.95) * sqrt(5)), scalar lo5_exact = gammap(5, 5 - invnormal(0.95) * sqrt(5)), scalar mcse_up5 = sqrt(up5_exact * (1 - up5_exact) / 200).",
        ],
        solution:
          "scalar up5_exact = 1 - gammap(5, 5 + invnormal(0.95) * sqrt(5))\nscalar lo5_exact = gammap(5, 5 - invnormal(0.95) * sqrt(5))\nscalar mcse_up5 = sqrt(up5_exact * (1 - up5_exact) / 200)",
        explanation:
          "The exact tails at n = 5 are 0.067 above and 0.011 below, against 0.05 each under the normal approximation. The simulation's 0.085 and 0.010 sit within 1.0 and 0.2 Monte Carlo standard errors of them (the second standard error is sqrt(0.011 × 0.989/200) = 0.0075). The exact calculation is what a simulation of 200 replications cannot give on its own: with a Monte Carlo error near 0.018, 200 draws could not distinguish 0.067 from 0.05. Here the theory is sharper than the experiment, and the experiment's job is to confirm that you have the theory right.",
      },
      {
        id: "d",
        title: "Let n grow to 100",
        prompt:
          "Rerun the simulation with n = 100 (the starter sets the seed to 3102). Store the simulated skewness in skew100 (done in the starter), the simulated upper tail share in up100, and the exact upper tail, 1 - gammap(100, 100 + invnormal(0.95) * 10), in up100_exact.",
        predict: {
          kind: "number",
          prompt:
            "What skewness does theory give for z at n = 100? Commit to a number with two decimals.",
          expr: "2 / sqrt(100)",
          decimals: 2,
          reveal:
            "Theory says 0.20 and the simulation gives 0.09, a gap well inside the sampling error of a skewness from 200 draws. The theoretical skewness has fallen from 0.89 at n = 5 to 0.20, but it is not zero, which is why the exact upper tail remains 0.055 rather than 0.05.",
        },
        checks: [
          {
            id: "reps",
            label: "The simulation has 200 replications",
            kind: "observations",
            equals: 200,
            message:
              "Run simulate z=r(z), reps(200) nodots: meanexp 100 after set seed 3102.",
          },
          {
            id: "skew",
            label: "skew100 is the skewness of z at n = 100",
            kind: "value",
            expr: "scalar(skew100)",
            message:
              "After summarize z, detail on the n = 100 simulation, store r(skewness). Check the seed and the argument 100.",
          },
          {
            id: "up",
            label: "up100 is the share of z above 1.645",
            kind: "value",
            expr: "scalar(up100)",
            message: "count if z > invnormal(0.95), then divide r(N) by 200.",
          },
          {
            id: "exact",
            label: "up100_exact is the exact gamma tail at n = 100",
            kind: "value",
            expr: "scalar(up100_exact)",
            message:
              "Replace 5 with 100 in part c's formula: 1 - gammap(100, 100 + invnormal(0.95) * sqrt(100)).",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The exact upper tail is 0.055 at n = 100 and the simulated share is 0.065. Could these 200 replications show that the normal approximation's 0.05 is wrong at n = 100?",
          answers: [
            "No: the Monte Carlo standard error of a share near 0.05 is about 0.016, three times the 0.005 gap between 0.055 and 0.05",
            "Yes: the simulated 0.065 is above 0.05, so the approximation is rejected",
            "Yes: any departure from 0.05 in a simulation is evidence against the theorem",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "0.065 is 13 draws out of 200, against an expected 10 or 11. A Monte Carlo standard error of 0.016 makes that difference about one standard error.",
            "A simulation has its own sampling error. Departures smaller than about two Monte Carlo standard errors are what 200 replications produce when the theory is exactly right.",
          ],
          feedback:
            "To see a 0.005 error in a tail probability you would need a Monte Carlo standard error near 0.002, which takes about 12,000 replications. The exact calculation settles in one line what the simulation would need hours to resolve.",
        },
        hints: [
          "The program meanexp is still defined. Only the argument changes.",
          "The gamma shape is now 100 and √100 = 10.",
          "simulate z=r(z), reps(200) nodots: meanexp 100; scalar up100_exact = 1 - gammap(100, 100 + invnormal(0.95) * sqrt(100)).",
        ],
        solution:
          "set seed 3102\nsimulate z=r(z), reps(200) nodots: meanexp 100\nsummarize z, detail\nscalar skew100 = r(skewness)\ncount if z > invnormal(0.95)\nscalar up100 = r(N) / 200\nscalar up100_exact = 1 - gammap(100, 100 + invnormal(0.95) * sqrt(100))",
        explanation:
          "At n = 100 the exact tails are 0.055 above and 0.044 below: the central limit theorem has done most of its work, and what remains is the skewness term of order 1/√n. That term is the first correction in the Edgeworth expansion, P(z ≤ c) ≈ Φ(c) - γ(c² - 1)φ(c)/(6√n), which at c = 1.645 and γ = 2 gives an upper tail of 0.0559 against the exact 0.0553: one term of the expansion accounts for nearly all of the departure from 0.05. For the firms' sales, skewness 1.95, the same arithmetic says a normal interval for mean sales from 5 firms misallocates its error badly and one from 100 firms only slightly.",
      },
      {
        id: "e",
        title: "Remove the finite variance",
        prompt:
          "Every result so far has leaned on a finite variance, and the Cauchy distribution, a Student t with one degree of freedom, has neither a variance nor a mean. The starter's program returns the plain mean of 100 Cauchy draws. Count the replications in which that mean is more than 1 from the center, |x̄| > 1, and store their share in far100.",
        predict: {
          kind: "choice",
          prompt:
            "A single Cauchy draw falls more than 1 from the center half the time. For the mean of 100 draws, what share of the 200 means will lie beyond ±1?",
          answers: [
            "Under 1 percent, since averaging 100 draws shrinks the spread tenfold",
            "About 5 percent",
            "About half, the same as for one draw",
          ],
          correct: 2,
          reveal:
            "98 of the 200 means, 49 percent, lie beyond ±1. The mean of n independent Cauchy draws has exactly the same Cauchy distribution as one draw, for every n. Averaging does not help because a single draw in the tail is large enough to dominate the sum of the other 99.",
        },
        checks: [
          {
            id: "reps",
            label: "The Cauchy simulation has 200 replications",
            kind: "observations",
            equals: 200,
            message:
              "Run the starter's meancauchy simulation with seed 3106 and reps(200) before counting.",
          },
          {
            id: "far",
            label: "far100 is the share of means beyond ±1",
            kind: "value",
            expr: "scalar(far100)",
            message:
              "The condition is abs(xbar) > 1. Divide the count, r(N), by 200.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What share of the 200 means lies beyond ±1? Give two decimals.",
          expr: "scalar(far100)",
          decimals: 2,
          mistakes: [
            {
              value: 98,
              message:
                "98 is the count. The share divides it by the 200 replications.",
            },
          ],
          feedback:
            "0.49, against an exact 0.5 for every n; the Monte Carlo standard error is sqrt(0.5 × 0.5/200) = 0.035.",
        },
        hints: [
          "abs() gives the absolute value of each simulated mean.",
          "count sets r(N); divide by the number of replications.",
          "count if abs(xbar) > 1, then scalar far100 = r(N) / 200.",
        ],
        solution:
          "capture program drop meancauchy\nprogram define meancauchy, rclass\n    args n\n    drop _all\n    set obs `n'\n    generate x = rt(1)\n    quietly summarize x\n    return scalar xbar = r(mean)\nend\nset seed 3106\nsimulate xbar=r(xbar), reps(200) nodots: meancauchy 100\ncount if abs(xbar) > 1\nscalar far100 = r(N) / 200",
        explanation:
          "The Cauchy's characteristic function is exp(-|t|), so the mean of n draws has characteristic function exp(-|t|/n)ⁿ = exp(-|t|): the same distribution. The law of large numbers fails as well as the central limit theorem, because there is no mean to converge to. Scaling by √n, as in part b, would make the spread grow without bound. This is the counterexample that tells you which condition was doing the work: the central limit theorem for independent identically distributed draws needs a finite variance, and skewness, as parts b to d showed, only slows it down. Heavy tails in real data, such as firm sizes, sit between these cases, and a sample mean of a variable with an infinite or enormous variance can be dominated by its largest observation.",
      },
    ],
    takeaway:
      "For independent draws with a finite variance the standardized mean is approximately normal, and its skewness, γ/√n, says how far from normal it still is at a given n: at n = 5 with γ = 2 the upper 5 percent tail is really 6.7 percent. When the variance is infinite, as for the Cauchy, the mean never settles at all.",
  },
  {
    id: "coverage-shared-schools",
    set: "theory-sim",
    title: "Coverage when pupils share a school",
    level: "Advanced",
    minutes: 35,
    dataset: "schools",
    skills: [
      "coverage of confidence intervals",
      "Monte Carlo standard error of a proportion",
      "intraclass correlation and the design effect",
      "clustered standard errors",
      "simulation on a fixed design",
    ],
    brief: [
      "A 95 percent confidence interval is a procedure: over repeated samples it should contain the true parameter 95 percent of the time. That is a claim you can check by simulation, and the check has its own uncertainty, since a coverage rate estimated from 200 intervals has a Monte Carlo standard error of about 1.5 percentage points.",
      "You will keep the design of the schools dataset, 24 fictional schools of 20 pupils with the program assigned to 12 whole schools, and simulate outcomes that the program does not affect, so the true effect is zero. Pupils in a school share a school component whose share of the variance, the intraclass correlation ρ, you choose. Each replication regresses the outcome on treated twice, once with conventional and once with school-clustered standard errors, and records whether each 95 percent interval contains zero. Since the true effect is zero, an interval that misses it is a false finding.",
      "The program replaces the outcome on the data already in memory, so the schools and their assignment stay fixed from one replication to the next. The starter fixes the seed before each simulation so that your coverage counts match the worked solution's exactly.",
    ],
    starter: `* Coverage when pupils share a school

* Part a: independent pupils
sysuse schools, clear
capture program drop cover
program define cover, rclass
    args rho
    capture drop v y
    bysort school: generate v = rnormal() if _n == 1
    by school: replace v = v[1]
    generate y = sqrt(\`rho') * v + sqrt(1 - \`rho') * rnormal()
    quietly regress y treated
    return scalar b = _b[treated]
    return scalar se = _se[treated]
    return scalar conv = abs(_b[treated]) <= ____ * _se[treated]
    quietly regress y treated, vce(cluster school)
    return scalar secl = _se[treated]
    return scalar clus = abs(_b[treated]) <= invttail(e(df_r), 0.025) * _se[treated]
end
set seed 4401
simulate b=r(b) se=r(se) conv=r(conv) secl=r(secl) clus=r(clus), reps(200) nodots: cover ____
quietly summarize conv
scalar cov0 = ____
scalar mcse = ____

* Part b: pupils who share a school, conventional intervals
sysuse schools, clear
set seed 4402
simulate b=r(b) se=r(se) conv=r(conv) secl=r(secl) clus=r(clus), reps(200) nodots: cover 0.1
quietly summarize conv
scalar cov_conv = ____
scalar cov_theory = ____

* Part c: intervals clustered by school
quietly summarize clus
scalar cov_clus = ____

* Part d: the design effect, measured and predicted
quietly summarize b
scalar sd_b = r(sd)
quietly summarize se
scalar deff_sim = ____
scalar deff_theory = ____
`,
    parts: [
      {
        id: "a",
        title: "Coverage with independent pupils",
        prompt:
          "Complete the conventional coverage indicator: the interval covers zero when |b| is at most the t critical value, invttail(e(df_r), 0.025), times the standard error. Run 200 replications with ρ = 0, store the share of conventional intervals that cover zero in cov0, and store the Monte Carlo standard error of a coverage rate whose true value is 0.95, sqrt(0.95 × 0.05/200), in mcse.",
        predict: {
          kind: "number",
          prompt:
            "With independent pupils, what share of the 200 conventional intervals will contain zero? Commit to a number with three decimals.",
          expr: "scalar(cov0)",
          decimals: 3,
          reveal:
            "193 of 200, a coverage of 0.965. That is one Monte Carlo standard error above 0.95. If you predicted 0.95 exactly, you had the theory right: the simulation can only estimate it to within about 0.015, and any number from 0.92 to 0.98 would have been unremarkable.",
        },
        checks: [
          {
            id: "reps",
            label: "The simulation has 200 replications",
            kind: "observations",
            equals: 200,
            message:
              "Run the simulation with reps(200) and the argument 0, cover 0, after set seed 4401.",
          },
          {
            id: "cov0",
            label: "cov0 is the conventional coverage rate",
            kind: "value",
            expr: "scalar(cov0)",
            message:
              "conv is 1 when the interval covers zero, so its mean is the coverage rate: scalar cov0 = r(mean) after summarizing conv. If the value differs, check the critical value invttail(e(df_r), 0.025) in the program.",
          },
          {
            id: "mcse",
            label: "mcse is sqrt(0.95 × 0.05/200)",
            kind: "value",
            expr: "scalar(mcse)",
            message:
              "The standard error of a proportion p estimated from 200 independent replications is sqrt(p * (1 - p) / 200), with p = 0.95.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the Monte Carlo standard error of a coverage rate of 0.95 estimated from 200 intervals? Give three decimals.",
          expr: "scalar(mcse)",
          decimals: 3,
          mistakes: [
            {
              expr: "sqrt(0.95 * 0.05)",
              message:
                "That is the standard deviation of a single 0-1 coverage indicator. The coverage rate averages 200 of them, so divide by the square root of 200.",
            },
            {
              expr: "0.95 * 0.05 / 200",
              message:
                "That is the variance of the coverage rate. Take its square root to get a standard error.",
            },
          ],
          feedback:
            "The Monte Carlo standard error is 0.015, so a correctly sized procedure will show a simulated coverage between about 0.92 and 0.98 in 200 replications.",
        },
        hints: [
          "The regression's residual degrees of freedom are e(df_r), and invttail(df, 0.025) is the two-sided 95 percent critical value.",
          "The mean of a 0-1 variable is the share of ones. After quietly summarize conv, that is r(mean).",
          "Use invttail(e(df_r), 0.025) in the program and cover 0 in simulate; scalar cov0 = r(mean); scalar mcse = sqrt(0.95 * 0.05 / 200).",
        ],
        solution:
          "sysuse schools, clear\ncapture program drop cover\nprogram define cover, rclass\n    args rho\n    capture drop v y\n    bysort school: generate v = rnormal() if _n == 1\n    by school: replace v = v[1]\n    generate y = sqrt(`rho') * v + sqrt(1 - `rho') * rnormal()\n    quietly regress y treated\n    return scalar b = _b[treated]\n    return scalar se = _se[treated]\n    return scalar conv = abs(_b[treated]) <= invttail(e(df_r), 0.025) * _se[treated]\n    quietly regress y treated, vce(cluster school)\n    return scalar secl = _se[treated]\n    return scalar clus = abs(_b[treated]) <= invttail(e(df_r), 0.025) * _se[treated]\nend\nset seed 4401\nsimulate b=r(b) se=r(se) conv=r(conv) secl=r(secl) clus=r(clus), reps(200) nodots: cover 0\nquietly summarize conv\nscalar cov0 = r(mean)\nscalar mcse = sqrt(0.95 * 0.05 / 200)",
        explanation:
          "With ρ = 0 the 480 errors are independent, normal and of equal variance, which are exactly the conditions under which the conventional t interval has 95 percent coverage in every sample size. The simulated 0.965 is one Monte Carlo standard error from 0.95. The clustered intervals in the same replications cover 95.5 percent of the time, so clustering costs little when it is not needed. The point of this baseline is calibration: before you trust a simulation to show that a procedure fails, check that it shows a correct procedure succeeding.",
      },
      {
        id: "b",
        title: "Share a school component",
        prompt:
          "Rerun the experiment with ρ = 0.1 (the starter reloads the schools and fixes the seed at 4402). Store the conventional coverage in cov_conv. Then compute what theory predicts: with m = 20 pupils per school and treatment constant within a school, the true variance of the estimate is about 1 + (m - 1)ρ times what the conventional formula assumes, so its standard error is too small by the square root of that design effect, and the coverage of a nominal 95 percent interval is about 2Φ(1.96/√(1 + 19ρ)) - 1. Store that in cov_theory.",
        predict: {
          kind: "choice",
          prompt:
            "Only a tenth of the outcome's variance is shared within a school. What will the conventional coverage be?",
          answers: [
            "Still about 95 percent, since a correlation of 0.1 is small",
            "About 90 percent",
            "About 75 percent",
          ],
          correct: 2,
          reveal:
            "Conventional coverage falls to 0.75. A correlation of 0.1 between any two pupils is small, but it is shared by 20 pupils who all receive the same treatment, and it is the sum over the school, 1 + 19 × 0.1 = 2.9, that sets the design effect. One interval in four now excludes a true effect of zero.",
        },
        checks: [
          {
            id: "reps",
            label: "The simulation has 200 replications",
            kind: "observations",
            equals: 200,
            message:
              "Reload the schools with sysuse schools, clear, set seed 4402 and run the simulation with cover 0.1.",
          },
          {
            id: "cov",
            label: "cov_conv is the conventional coverage at ρ = 0.1",
            kind: "value",
            expr: "scalar(cov_conv)",
            message:
              "Summarize conv from the ρ = 0.1 simulation and store r(mean). Check the seed, 4402, and the argument 0.1.",
          },
          {
            id: "theory",
            label: "cov_theory is 2Φ(1.96/√2.9) - 1",
            kind: "value",
            expr: "scalar(cov_theory)",
            tol: 1e-4,
            message:
              "Use 2 * normal(1.96 / sqrt(1 + 19 * 0.1)) - 1. normal() is the standard normal distribution function.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What coverage does theory predict for the conventional interval at ρ = 0.1? Give three decimals.",
          expr: "scalar(cov_theory)",
          decimals: 3,
          tolerance: 0.001,
          mistakes: [
            {
              expr: "normal(1.96 / sqrt(2.9))",
              message:
                "That is the probability below the upper limit only. Coverage needs both tails: 2Φ(c) - 1.",
            },
            {
              expr: "2 * normal(1.96 / 2.9) - 1",
              message:
                "That divides the critical value by the design effect, a ratio of variances. The standard error is too small by its square root.",
            },
          ],
          feedback:
            "Theory predicts 0.750, and the simulation gives 0.750. With a Monte Carlo standard error near 0.031 at this coverage, the exact agreement is partly luck, but a gap from 0.95 of 0.20 is more than six standard errors.",
        },
        hints: [
          "The interval is b ± 1.96 × (conventional se). If the true se is √2.9 times larger, b/true se is standard normal, and coverage is P(|Z| ≤ 1.96/√2.9).",
          "P(|Z| ≤ c) = 2Φ(c) - 1, and Φ is normal() in the Console.",
          "scalar cov_conv = r(mean) after quietly summarize conv; scalar cov_theory = 2 * normal(1.96 / sqrt(1 + 19 * 0.1)) - 1.",
        ],
        solution:
          "sysuse schools, clear\nset seed 4402\nsimulate b=r(b) se=r(se) conv=r(conv) secl=r(secl) clus=r(clus), reps(200) nodots: cover 0.1\nquietly summarize conv\nscalar cov_conv = r(mean)\nscalar cov_theory = 2 * normal(1.96 / sqrt(1 + 19 * 0.1)) - 1",
        explanation:
          "The design effect formula 1 + (m - 1)ρ is the variance of a school mean relative to a mean of m independent pupils, and it carries over to the treatment estimate because treatment varies only between schools. The conventional formula assumes 480 independent pupils; the design behaves like 480/2.9 ≈ 166 of them. The large-sample prediction, 0.750, ignores the t distribution and the estimation of variances, and it matches the simulated 0.750 to within Monte Carlo error. The failure has nothing to do with the estimate, which is unbiased: it is the uncertainty statement that is wrong, so the 5 percent false-positive rate the analyst thinks she has is really 25 percent.",
      },
      {
        id: "c",
        title: "Cluster at the unit of assignment",
        prompt:
          "In the same 200 replications, the program also built an interval from school-clustered standard errors with a t critical value on 23 degrees of freedom. Store its coverage in cov_clus.",
        checks: [
          {
            id: "cov",
            label: "cov_clus is the clustered coverage at ρ = 0.1",
            kind: "value",
            expr: "scalar(cov_clus)",
            message:
              "Summarize clus, not conv, from the ρ = 0.1 simulation and store r(mean).",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The clustered coverage is 0.945. What does that license you to say?",
          answers: [
            "That the clustered interval's coverage is consistent with 95 percent: the gap is a third of a Monte Carlo standard error, though 200 replications cannot rule out errors of two or three points",
            "That clustered intervals have exactly 95 percent coverage in this design",
            "That clustered intervals undercover, since 0.945 is below 0.95",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "A simulation of 200 intervals estimates coverage only to within about 0.03 at 95 percent confidence. With 24 clusters the clustered interval is known to undercover slightly; this simulation is too small to see it.",
            "0.945 is 189 of 200, one interval fewer than 0.95 would give. That difference is far inside the Monte Carlo error.",
          ],
          feedback:
            "The repair works to the precision this simulation can measure. Claims about the second decimal of coverage need thousands of replications.",
        },
        hints: [
          "The data in memory are still the 200 replications with ρ = 0.1.",
          "clus is the 0-1 coverage indicator for the clustered interval.",
          "quietly summarize clus, then scalar cov_clus = r(mean).",
        ],
        solution: "quietly summarize clus\nscalar cov_clus = r(mean)",
        explanation:
          "Clustering by school estimates the variance from the variation in school-level sums of residual-weighted treatment, so it allows any correlation within a school and assumes independence only between schools, which is what the design guarantees. Coverage returns to 0.945. Two caveats belong with the result. The cluster-robust variance is consistent as the number of clusters grows, and 24 is modest: the t distribution on 23 degrees of freedom helps, and with far fewer clusters a wild cluster bootstrap or randomization inference would be the better tool. And the repair is only as good as the cluster definition: had the shared component lived at the level of districts, clustering by school would have undercovered too.",
      },
      {
        id: "d",
        title: "Measure the design effect",
        prompt:
          "The variance the conventional formula misses can be measured directly. Store the squared ratio of the standard deviation of b across replications to the mean conventional standard error in deff_sim, and the theoretical design effect, 1 + 19 × 0.1, in deff_theory.",
        predict: {
          kind: "choice",
          prompt:
            "The mean conventional standard error is about 0.091. What will the standard deviation of b across the 200 replications be?",
          answers: [
            "About 0.09, since the conventional standard error is an unbiased estimate of it",
            "About 0.15, √2.9 times larger",
            "About 0.26, 2.9 times larger",
          ],
          correct: 1,
          reveal:
            "It is 0.163, against a mean conventional standard error of 0.091 and a mean clustered standard error of 0.151. The conventional standard error does not even estimate the right quantity under clustering; the clustered one targets the true sampling spread.",
        },
        checks: [
          {
            id: "deff",
            label: "deff_sim is (sd of b / mean se)²",
            kind: "value",
            expr: "scalar(deff_sim)",
            message:
              "sd_b is stored for you. After quietly summarize se, divide sd_b by r(mean) and square the ratio.",
          },
          {
            id: "theory",
            label: "deff_theory is 1 + 19 × 0.1",
            kind: "value",
            expr: "scalar(deff_theory)",
            message:
              "The design effect for clusters of m = 20 with intraclass correlation 0.1 is 1 + (20 - 1) * 0.1.",
          },
        ],
        question: {
          kind: "number",
          prompt: "What is the simulated design effect? Give two decimals.",
          expr: "scalar(deff_sim)",
          decimals: 2,
          mistakes: [
            {
              expr: "sqrt(scalar(deff_sim))",
              message:
                "That is the ratio of standard deviations. A design effect compares variances, so square it.",
            },
          ],
          feedback:
            "The simulated design effect is 3.22 against a theoretical 2.9. The standard deviation from 200 replications has a relative Monte Carlo error of about 1/√400 = 5 percent, so its square is uncertain by about 10 percent, roughly ±0.3: the two agree.",
        },
        hints: [
          "The sampling standard deviation of b is the standard deviation of the 200 estimates; the starter stores it in sd_b.",
          "After quietly summarize se, r(mean) is the average conventional standard error.",
          "scalar deff_sim = (sd_b / r(mean))^2, scalar deff_theory = 1 + 19 * 0.1.",
        ],
        solution:
          "quietly summarize b\nscalar sd_b = r(sd)\nquietly summarize se\nscalar deff_sim = (sd_b / r(mean))^2\nscalar deff_theory = 1 + 19 * 0.1",
        explanation:
          "A standard error is an estimate of the standard deviation of the estimator across repeated samples, and a simulation lets you see both at once. Here the conventional standard error averages 0.091 while the estimates actually spread with standard deviation 0.163, a variance ratio of 3.22; the theory says 2.9, and the difference is within Monte Carlo error. This is the coverage failure of part b in another form: an interval built from a standard error that is too small by a factor of 1.7 to 1.8 covers about 75 percent of the time. The unit of independent variation is the unit of assignment, here the school, and no number of pupils per school can substitute for more schools.",
      },
    ],
    takeaway:
      "Coverage is a property of a procedure, and a simulation can check it to within its Monte Carlo error, about 1.5 points for 200 intervals. With treatment assigned by school and an intraclass correlation of only 0.1, conventional intervals cover 75 percent, as the design effect predicts; clustering at the unit of assignment restores coverage near 95 percent, though this simulation cannot certify the second decimal.",
  },
  {
    id: "delta-method-wage-peak",
    set: "theory-sim",
    title: "The delta method: at what experience do wages peak?",
    level: "Advanced",
    minutes: 45,
    dataset: "labor",
    skills: [
      "delta method by hand from e(V)",
      "nlcom",
      "bootstrap standard errors",
      "simulation under a calibrated truth",
      "ratio estimators with a weak denominator",
    ],
    brief: [
      "A quadratic in experience is the workhorse wage profile, and the experience at which predicted log wages peak, -β₁/(2β₂), is a nonlinear function of two coefficients. The delta method gives its standard error from a first-order Taylor expansion: if √n(θ̂ - θ) is approximately normal with variance V, then g(θ̂) is approximately normal with variance ∇g′V∇g. The expansion is accurate when the estimate stays where g is close to linear, and for a ratio that means a denominator well away from zero relative to its own standard error.",
      "You will compute the peak and its delta-method standard error by hand from e(V), check it against nlcom, compare it with a bootstrap, and then simulate wages from a known truth calibrated to the estimates, keeping the 586 workers' experience and schooling fixed, to see the estimator's actual sampling distribution. A last part weakens the curvature until the delta method's interval stops covering the truth. The labor data are fictional.",
      "The starter fixes the seeds for the bootstrap and both simulations so that your numbers equal the worked solution's.",
    ],
    starter: `* The delta method: at what experience do wages peak?

* Part a: the wage profile and its peak
sysuse labor, clear
generate lnwage = ln(wage)
generate exper2 = experience^2
regress lnwage experience exper2 education
scalar peak = ____
scalar t_b2 = _b[exper2] / _se[exper2]

* Part b: the delta method by hand
matrix V = e(V)
scalar g1 = ____
scalar g2 = ____
scalar se_delta = sqrt(g1^2 * V[1,1] + ____ + g2^2 * V[2,2])
nlcom -_b[experience] / (2 * _b[exper2])

* Part c: the bootstrap
bootstrap peak=(-_b[experience] / (2 * _b[exper2])), reps(200) seed(5101) nodots: ____
scalar se_boot = _se[peak]

* Part d: a known truth that looks like these data
quietly regress lnwage experience exper2 education
keep if e(sample)
scalar b1 = _b[experience]
scalar b2 = _b[exper2]
scalar rmse = e(rmse)
predict base, xb
replace base = base - b2 * exper2
capture program drop peakdraw
program define peakdraw, rclass
    args k
    capture drop y
    generate y = base + \`k' * scalar(b2) * exper2 + rnormal(0, scalar(rmse))
    quietly regress y experience exper2 education
    quietly nlcom -_b[experience] / (2 * _b[exper2])
    return scalar peak = el(r(b), 1, 1)
    return scalar se = sqrt(el(r(V), 1, 1))
    return scalar cover = abs(el(r(b), 1, 1) + scalar(b1) / (2 * \`k' * scalar(b2))) <= invnormal(0.975) * sqrt(el(r(V), 1, 1))
end
preserve
set seed 5102
simulate peak=r(peak) se=r(se) cover=r(cover), reps(200) nodots: peakdraw 1
quietly summarize peak
scalar sd_peak = ____
quietly summarize se
scalar mean_se = ____
quietly summarize cover
scalar cov1 = ____
restore

* Part e: a quarter of the curvature
set seed 5103
simulate peak=r(peak) se=r(se) cover=r(cover), reps(200) nodots: peakdraw ____
quietly summarize cover
scalar cov_weak = r(mean)
count if peak < 0
scalar share_neg = ____
scalar t_weak = ____
`,
    parts: [
      {
        id: "a",
        title: "Estimate the profile and its peak",
        prompt:
          "Regress log wage on experience, its square and education. Store the experience at which the predicted log wage peaks, -β₁/(2β₂) with β₁ the coefficient on experience and β₂ that on its square, in peak. The starter stores the t statistic of the squared term in t_b2.",
        predict: {
          kind: "choice",
          prompt:
            "The data cover 0 to 39 years of experience. Where do you expect the estimated peak to fall?",
          answers: [
            "Inside the data, somewhere in the middle of a career",
            "Beyond 39 years, outside the data",
            "At zero experience",
          ],
          correct: 0,
          reveal:
            "The peak is at 27.2 years, inside the data and well supported by them: many workers have between 20 and 35 years of experience. A peak outside the data would be an extrapolation of the quadratic's shape, not a finding about wages, and part e shows what happens to its standard error then.",
        },
        checks: [
          {
            id: "n",
            label: "The regression uses the 586 workers with a wage",
            kind: "value",
            expr: "e(N)",
            equals: 586,
            message:
              "ln(wage) is missing for the 14 workers without a wage, so the regression has 586 observations. Check the outcome and the regressors.",
          },
          {
            id: "b2",
            label: "The model includes the squared term",
            kind: "value",
            expr: "_b[exper2]",
            message:
              "Generate exper2 = experience^2 and include it with experience and education: regress lnwage experience exper2 education.",
          },
          {
            id: "peak",
            label: "peak is -β₁/(2β₂)",
            kind: "value",
            expr: "scalar(peak)",
            message:
              "Set the derivative β₁ + 2β₂·experience to zero: peak = -_b[experience] / (2 * _b[exper2]).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "At how many years of experience does the predicted log wage peak? Give one decimal.",
          expr: "scalar(peak)",
          decimals: 1,
          mistakes: [
            {
              expr: "-_b[experience] / _b[exper2]",
              message:
                "That omits the 2. The derivative of β₂x² is 2β₂x, so the peak solves β₁ + 2β₂x = 0.",
            },
            {
              expr: "_b[experience] / (2 * _b[exper2])",
              message:
                "The sign is wrong: with β₁ > 0 and β₂ < 0, the peak is at a positive experience, -β₁/(2β₂).",
            },
          ],
          feedback:
            "Wages peak at 27.2 years of experience, holding education fixed. The squared term's t statistic is -3.95.",
        },
        hints: [
          "A quadratic a + β₁x + β₂x² has its turning point where the derivative is zero.",
          "_b[experience] and _b[exper2] are the two coefficients you need.",
          "scalar peak = -_b[experience] / (2 * _b[exper2])",
        ],
        solution:
          "sysuse labor, clear\ngenerate lnwage = ln(wage)\ngenerate exper2 = experience^2\nregress lnwage experience exper2 education\nscalar peak = -_b[experience] / (2 * _b[exper2])\nscalar t_b2 = _b[exper2] / _se[exper2]",
        explanation:
          "Log wages rise by about 3.3 percent per year early in a career, with the increment falling by 0.12 points each year, so the profile turns down at 27.2 years. The peak is a ratio, and its precision depends on both coefficients and on their covariance. The squared term is estimated with a t statistic of -3.95: clearly negative, but not with the overwhelming precision that would make a ratio with it in the denominator well behaved, and part e returns to it.",
      },
      {
        id: "b",
        title: "The delta method by hand",
        prompt:
          "With g(β₁, β₂) = -β₁/(2β₂), the gradient is ∂g/∂β₁ = -1/(2β₂) and ∂g/∂β₂ = β₁/(2β₂²). Store them in g1 and g2, then combine them with the 2 × 2 block of e(V) for experience and exper2: Var(peak) ≈ g1²V₁₁ + 2g1g2V₁₂ + g2²V₂₂. Store the standard error in se_delta and compare it with nlcom.",
        checks: [
          {
            id: "g1",
            label: "g1 is -1/(2β₂)",
            kind: "value",
            expr: "scalar(g1)",
            message:
              "Differentiate -β₁/(2β₂) with respect to β₁: g1 = -1 / (2 * _b[exper2]).",
          },
          {
            id: "g2",
            label: "g2 is β₁/(2β₂²)",
            kind: "value",
            expr: "scalar(g2)",
            message:
              "Differentiate -β₁/(2β₂) with respect to β₂: g2 = _b[experience] / (2 * _b[exper2]^2).",
          },
          {
            id: "se",
            label: "se_delta matches the delta-method formula",
            kind: "value",
            expr: "scalar(se_delta)",
            message:
              "The middle term is 2 * g1 * g2 * V[1,2]. experience is the first coefficient in e(V) and exper2 the second.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the delta-method standard error of the peak? Give two decimals.",
          expr: "scalar(se_delta)",
          decimals: 2,
          mistakes: [
            {
              expr: "sqrt(scalar(g1)^2 * el(V,1,1) + scalar(g2)^2 * el(V,2,2))",
              message:
                "That leaves out the covariance term. The two coefficients are strongly negatively correlated, and the term 2·g1·g2·V₁₂ matters a great deal here.",
            },
          ],
          feedback:
            "The delta-method standard error is 2.87, the same as nlcom's. Dropping the covariance term would give a quite different number.",
        },
        hints: [
          "The scalars must be computed while the wage regression is the active estimate.",
          "V[1,1] is the variance of the experience coefficient, V[2,2] that of exper2, V[1,2] their covariance.",
          "scalar g1 = -1 / (2 * _b[exper2]), scalar g2 = _b[experience] / (2 * _b[exper2]^2), and the middle term 2 * g1 * g2 * V[1,2].",
        ],
        solution:
          "matrix V = e(V)\nscalar g1 = -1 / (2 * _b[exper2])\nscalar g2 = _b[experience] / (2 * _b[exper2]^2)\nscalar se_delta = sqrt(g1^2 * V[1,1] + 2 * g1 * g2 * V[1,2] + g2^2 * V[2,2])\nnlcom -_b[experience] / (2 * _b[exper2])",
        explanation:
          "nlcom does exactly this calculation, with a numerical gradient: its standard error, 2.87, matches yours. The covariance term is large because a sample that happens to give a steeper initial rise (larger β₁) also gives a faster decline (more negative β₂) to fit the same data, and the two errors partly cancel in the ratio. The delta method's justification is asymptotic: g(β̂) - g(β) ≈ ∇g′(β̂ - β), with the remainder negligible when β̂ is close to β relative to the curvature of g. For a ratio, the curvature is set by the denominator, so the approximation is good when β₂ is many standard errors from zero.",
      },
      {
        id: "c",
        title: "Bootstrap the peak",
        prompt:
          "Bootstrap the peak with 200 replications, resampling workers, by putting the wage regression after the colon (the starter fixes the seed at 5101). Store the bootstrap standard error in se_boot.",
        predict: {
          kind: "choice",
          prompt:
            "The delta-method standard error is 2.87. What will the bootstrap standard error be?",
          answers: [
            "Within about 10 percent of 2.87",
            "Noticeably larger, by a third or more",
            "Noticeably smaller, by a third or more",
          ],
          correct: 1,
          reveal:
            "It is 4.04, 41 percent larger. The bootstrap sees the whole distribution of the ratio across resamples, including draws where β₂ is small and the peak shoots out to 35 or 40 years. The delta method sees only the slope of g at the estimate. When the two disagree this much, the linear approximation is under strain, and the next part asks which one describes the truth.",
        },
        checks: [
          {
            id: "reps",
            label: "The bootstrap ran 200 replications",
            kind: "value",
            expr: "e(N_reps)",
            equals: 200,
            message:
              "Use reps(200) and seed(5101) as in the starter, with regress lnwage experience exper2 education after the colon.",
          },
          {
            id: "vce",
            label: "The standard error is a bootstrap one",
            kind: "text",
            expr: "e(vcetype)",
            equals: "Bootstrap",
            message:
              "The last estimation in this part should be the bootstrap, so that e(vcetype) is Bootstrap.",
          },
          {
            id: "se",
            label: "se_boot is the bootstrap standard error of the peak",
            kind: "value",
            expr: "scalar(se_boot)",
            message:
              "After the bootstrap, scalar se_boot = _se[peak]. Check that the regression after the colon is the same as in part a.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the bootstrap standard error of the peak? Give two decimals.",
          expr: "scalar(se_boot)",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(se_delta)",
              message:
                "That is the delta-method standard error from part b. Read the bootstrap standard error from the bootstrap table or from _se[peak].",
            },
          ],
          feedback:
            "The bootstrap standard error is 4.04. With 200 replications it carries a Monte Carlo error of about 4.04/√400 ≈ 0.2, so the gap from 2.87 is not resampling noise.",
        },
        hints: [
          "The bootstrap prefix needs the expression to collect before the comma and the estimation command after the colon.",
          "The command after the colon is the regression from part a.",
          "bootstrap peak=(-_b[experience] / (2 * _b[exper2])), reps(200) seed(5101) nodots: regress lnwage experience exper2 education",
        ],
        solution:
          "bootstrap peak=(-_b[experience] / (2 * _b[exper2])), reps(200) seed(5101) nodots: regress lnwage experience exper2 education\nscalar se_boot = _se[peak]",
        explanation:
          "The bootstrap resamples workers, the independent units here, and recomputes the whole ratio in each resample, so it does not linearize. Its standard deviation, 4.04, exceeds the delta method's 2.87 because the distribution of the ratio is skewed to the right: small values of |β̂₂| produce late peaks, and nothing comparable pulls the peak early. Note that the bootstrap standard error itself summarizes a skewed distribution with one number; a percentile interval would represent the asymmetry better than ±1.96 standard errors.",
      },
      {
        id: "d",
        title: "Simulate from a known truth",
        prompt:
          "Build a truth that looks like these data: keep the estimation sample, set the true coefficients to the estimates, and draw new log wages with normal errors whose standard deviation is the regression's root mean squared error, holding each worker's experience and schooling fixed. The program's argument k scales the true curvature; k = 1 is the estimated world, whose true peak is 27.2. Inside preserve and restore, run 200 replications, and store the standard deviation of the 200 peaks in sd_peak, the mean delta-method standard error in mean_se, and the coverage of the delta-method 95 percent interval in cov1.",
        predict: {
          kind: "number",
          prompt:
            "What will the standard deviation of the estimated peak be across 200 samples from this known truth? Commit to a number with one decimal.",
          expr: "scalar(sd_peak)",
          decimals: 1,
          reveal:
            "It is 3.6, between the delta method's 2.87 at the original estimate and the bootstrap's 4.04. Its Monte Carlo error is about 3.6/√400 ≈ 0.18. The mean of the 200 delta-method standard errors is 3.5, close to it, but their median is 2.8: in most samples the delta method understates the spread, and in a few it overstates it greatly.",
        },
        checks: [
          {
            id: "sd",
            label: "sd_peak is the standard deviation of the simulated peaks",
            kind: "value",
            expr: "scalar(sd_peak)",
            message:
              "After quietly summarize peak, store r(sd). The seed must be 5102 and the argument 1. Store the scalars before restore, which brings back the wage data.",
          },
          {
            id: "se",
            label: "mean_se is the mean delta-method standard error",
            kind: "value",
            expr: "scalar(mean_se)",
            message:
              "After quietly summarize se, store r(mean), the average of nlcom's standard errors across replications.",
          },
          {
            id: "cov",
            label: "cov1 is the coverage of the delta-method interval",
            kind: "value",
            expr: "scalar(cov1)",
            message:
              "cover is 1 when the delta-method interval contains the true peak, -b1/(2 · k · b2). Its mean is the coverage.",
          },
          {
            id: "restored",
            label: "The wage data are back after restore",
            kind: "observations",
            equals: 586,
            message:
              "End the part with restore, so that the 586 workers and the variable base are in memory for part e.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What share of the 200 delta-method intervals contains the true peak of 27.2? Give two decimals.",
          expr: "scalar(cov1)",
          decimals: 2,
          mistakes: [
            {
              value: 184,
              message:
                "184 is the number of covering intervals. Coverage is the share, the mean of cover.",
            },
          ],
          feedback:
            "The delta-method interval covers 92 percent of the time, two Monte Carlo standard errors (about 0.015 each) below 95. With the curvature as precisely estimated as it is here, a t of about -4, the delta method is serviceable but already a little optimistic.",
        },
        hints: [
          "Each scalar comes straight after the quietly summarize of its variable: r(sd) for the spread of peak, r(mean) for se and cover.",
          "simulate replaces the data; restore brings back the wage data saved by preserve.",
          "scalar sd_peak = r(sd), scalar mean_se = r(mean), scalar cov1 = r(mean), each after its summarize, then restore.",
        ],
        solution:
          "quietly regress lnwage experience exper2 education\nkeep if e(sample)\nscalar b1 = _b[experience]\nscalar b2 = _b[exper2]\nscalar rmse = e(rmse)\npredict base, xb\nreplace base = base - b2 * exper2\ncapture program drop peakdraw\nprogram define peakdraw, rclass\n    args k\n    capture drop y\n    generate y = base + `k' * scalar(b2) * exper2 + rnormal(0, scalar(rmse))\n    quietly regress y experience exper2 education\n    quietly nlcom -_b[experience] / (2 * _b[exper2])\n    return scalar peak = el(r(b), 1, 1)\n    return scalar se = sqrt(el(r(V), 1, 1))\n    return scalar cover = abs(el(r(b), 1, 1) + scalar(b1) / (2 * `k' * scalar(b2))) <= invnormal(0.975) * sqrt(el(r(V), 1, 1))\nend\npreserve\nset seed 5102\nsimulate peak=r(peak) se=r(se) cover=r(cover), reps(200) nodots: peakdraw 1\nquietly summarize peak\nscalar sd_peak = r(sd)\nquietly summarize se\nscalar mean_se = r(mean)\nquietly summarize cover\nscalar cov1 = r(mean)\nrestore",
        explanation:
          "In a world built to look like these data, the estimated peak has a sampling standard deviation of 3.6 and a right-skewed distribution (the simulated skewness is 1.4), its median is 27.0 and its mean 27.9. The delta method's interval covers the true peak in 92 percent of samples. The bootstrap's 4.04 overstated the spread a little and the delta method's 2.87 at the original estimate understated it; neither is the sampling standard deviation, and with a skewed estimator a single standard error of either kind summarizes it imperfectly. What the simulation adds that neither formula can is a known truth, so the procedures can be scored rather than compared with each other. The truth here is calibrated to the estimates, which is a parametric bootstrap: it tells you how the method behaves if the world resembles the estimate, not that it does.",
      },
      {
        id: "e",
        title: "Weaken the curvature",
        prompt:
          "Rerun the simulation with k = 0.25, a quarter of the estimated curvature (the starter fixes the seed at 5103). The true peak moves to about 109 years, far outside the data. Store the coverage in cov_weak (the starter does this), the share of samples in which the estimated peak is negative, a quadratic that turns up instead of down, in share_neg, and the expected t statistic of the squared term in this world, 0.25 times t_b2, in t_weak.",
        predict: {
          kind: "choice",
          prompt:
            "With a quarter of the curvature, what will happen to the delta-method interval's coverage of the true peak?",
          answers: [
            "It stays near 95 percent, since the delta method's standard error grows to match",
            "It falls well below 95 percent, and many estimated peaks land on the wrong side of the data altogether",
            "It rises above 95 percent, since the intervals become very wide",
          ],
          correct: 1,
          reveal:
            "Coverage falls to 82 percent, and 29 of the 200 estimated peaks are negative: in those samples the estimated profile turns up, not down, and the ratio flips sign. The delta method's standard errors become enormous in some samples and small in others, and they do not describe a distribution that has no useful mean.",
        },
        checks: [
          {
            id: "cov",
            label: "cov_weak is the coverage at k = 0.25",
            kind: "value",
            expr: "scalar(cov_weak)",
            message:
              "Run peakdraw 0.25 with seed 5103 after part d's restore, then summarize cover and store r(mean).",
          },
          {
            id: "neg",
            label: "share_neg is the share of negative estimated peaks",
            kind: "value",
            expr: "scalar(share_neg)",
            message: "count if peak < 0 sets r(N); divide it by 200.",
          },
          {
            id: "t",
            label: "t_weak is 0.25 × t_b2",
            kind: "value",
            expr: "scalar(t_weak)",
            message:
              "The standard error of the squared term depends on the design and the error variance, which are unchanged; only the true coefficient shrinks. So t_weak = 0.25 * t_b2.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the expected t statistic of the squared term in the weak-curvature world, t_weak? Give two decimals.",
          expr: "scalar(t_weak)",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(t_b2)",
              message:
                "That is the t statistic in the estimated world. Shrinking the true coefficient by four leaves its standard error unchanged, so the t statistic shrinks by four.",
            },
          ],
          feedback:
            "The expected t is -0.99: the denominator of the ratio is about one standard error from zero, so it changes sign in a sizable share of samples, and the ratio has no finite moments to approximate.",
        },
        hints: [
          "peakdraw is still defined, and part d's restore put back the data it needs.",
          "A negative peak is a row with peak < 0; count sets r(N).",
          "simulate with peakdraw 0.25; scalar share_neg = r(N) / 200 after count if peak < 0; scalar t_weak = 0.25 * t_b2.",
        ],
        solution:
          "set seed 5103\nsimulate peak=r(peak) se=r(se) cover=r(cover), reps(200) nodots: peakdraw 0.25\nquietly summarize cover\nscalar cov_weak = r(mean)\ncount if peak < 0\nscalar share_neg = r(N) / 200\nscalar t_weak = 0.25 * t_b2",
        explanation:
          "The delta method's conditions still hold in the limit, since β₂ is not zero, but at this sample size the estimate of β₂ is about one standard error from zero, the linear approximation fails over most of the range the estimate visits, and the interval covers the truth 82 percent of the time. This is the same pathology as a weak instrument, whose estimator is also a ratio with a noisy denominator, and the diagnostic is the same: the t statistic of the denominator. A practical reading for applied work: report a turning point only when the curvature is precisely estimated, and when the turning point lies outside the data, say that the profile does not turn within the data rather than reporting where an extrapolated parabola would.",
      },
    ],
    takeaway:
      "The delta method's standard error for a ratio of coefficients matches nlcom exactly and is accurate when the denominator is many standard errors from zero; with a t near 4 it already understates the spread and covers about 92 percent, and with a t near 1 it fails. A simulation from a calibrated truth scores the method; agreement between two formulas does not.",
  },
  {
    id: "probit-likelihood-by-hand",
    set: "theory-sim",
    title: "A probit likelihood, built by hand",
    level: "Advanced",
    minutes: 40,
    dataset: "labor",
    skills: [
      "log-likelihood contributions",
      "scores and the outer product of gradients",
      "the information equality",
      "likelihood-ratio tests by hand and with lrtest",
      "nested models on a common sample",
    ],
    brief: [
      "Maximum likelihood output is easy to read as a black box: a log-likelihood, coefficients, standard errors and a test statistic. This problem opens the box on a probit for union membership in the labor data, which are fictional. You will rebuild the log-likelihood from each worker's contribution, compute the standard errors a second way from the scores, which the information equality says should agree with the default ones, and build a likelihood-ratio test by hand.",
      "The last part breaks a condition of the likelihood-ratio test that output never shows: the two models must be fitted to the same observations. A regressor with missing values quietly changes the sample, and a test statistic computed across two samples is not a test of anything.",
      "Nothing in this problem is random, so the checks compare your numbers directly with the worked solution's.",
    ],
    starter: `* A probit likelihood, built by hand

* Part a: the log-likelihood from its contributions
sysuse labor, clear
probit union female education experience
scalar ll_full = e(ll)
predict xb, xb
generate llc = ____
quietly summarize llc
scalar ll_hand = ____

* Part b: scores and the information equality
generate lambda = normalden(xb) * (union - normal(xb)) / (normal(xb) * normal(-xb))
generate s_fem = lambda * female
generate s_edu = lambda * education
generate s_exp = lambda * experience
generate s_con = lambda
matrix accum S = s_fem s_edu s_exp s_con, noconstant
matrix VO = ____
scalar se_opg = sqrt(VO[2,2])
quietly probit union female education experience
scalar ratio = ____

* Part c: a likelihood-ratio test for education
estimates store full
probit union female experience
estimates store noeduc
scalar lr = ____
scalar p_lr = ____
lrtest full noeduc

* Part d: a regressor with missing values
generate lnwage = ln(wage)
probit union female education experience lnwage
estimates store withwage
scalar lr_wrong = ____
capture noisily lrtest withwage full
probit union female education experience if ____
estimates store common
lrtest withwage common
scalar lr_right = r(chi2)
`,
    parts: [
      {
        id: "a",
        title: "Rebuild the log-likelihood",
        prompt:
          "For a probit, worker i contributes yᵢ ln Φ(xᵢ′β) + (1 - yᵢ) ln Φ(-xᵢ′β) to the log-likelihood. After fitting the model, the starter predicts the linear index xᵢ′β̂ as xb. Generate each worker's contribution in llc, and store their sum in ll_hand.",
        predict: {
          kind: "choice",
          prompt:
            "Your sum of 600 contributions, built from the index that probit reports, will differ from e(ll) by",
          answers: [
            "nothing beyond rounding: e(ll) is that sum evaluated at the estimates",
            "a constant, since Stata drops terms that do not involve β",
            "a few percent, since probit maximizes numerically and stops early",
          ],
          correct: 0,
          reveal:
            "The sum is -377.5832, equal to e(ll) to the seventh decimal place. Probit's log-likelihood has no constant to drop: each contribution is the log of a probability. The tiny difference comes from storing xb in single precision.",
        },
        checks: [
          {
            id: "ll",
            label: "The probit log-likelihood is in e(ll)",
            kind: "value",
            expr: "e(ll)",
            message:
              "The last model in this part should be probit union female education experience on all 600 workers.",
          },
          {
            id: "llc",
            label: "llc holds each worker's contribution",
            kind: "variable",
            name: "llc",
            message:
              "Generate llc = union * ln(normal(xb)) + (1 - union) * ln(normal(-xb)).",
          },
          {
            id: "hand",
            label: "ll_hand is the sum of the contributions",
            kind: "value",
            expr: "scalar(ll_hand)",
            tol: 1e-4,
            message:
              "After quietly summarize llc, the sum is r(sum), not r(mean). It should equal e(ll) to about four decimals.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the log-likelihood at the estimates? Give two decimals.",
          expr: "scalar(ll_full)",
          decimals: 2,
          mistakes: [
            {
              expr: "e(ll_0)",
              message:
                "That is the log-likelihood of the constant-only model, e(ll_0). The question asks for the fitted model's.",
            },
            {
              expr: "scalar(ll_full) / 600",
              message:
                "That is the average contribution. The log-likelihood is the sum over the 600 workers.",
            },
          ],
          feedback:
            "The log-likelihood is -377.58, against -390.29 for a model with only a constant, which is 600 times p̂ ln p̂ + (1 - p̂) ln(1 - p̂) with p̂ = 0.355.",
        },
        hints: [
          "normal() is Φ, and Φ(-x) = 1 - Φ(x) is the probability of a zero.",
          "summarize stores the total of a variable in r(sum).",
          "generate llc = union * ln(normal(xb)) + (1 - union) * ln(normal(-xb)), then scalar ll_hand = r(sum).",
        ],
        solution:
          "sysuse labor, clear\nprobit union female education experience\nscalar ll_full = e(ll)\npredict xb, xb\ngenerate llc = union * ln(normal(xb)) + (1 - union) * ln(normal(-xb))\nquietly summarize llc\nscalar ll_hand = r(sum)",
        explanation:
          "The log-likelihood is the sum of 600 log probabilities, each the model's probability of what the worker actually did. Writing it out shows what probit maximizes and why ln Φ(-x) rather than ln(1 - Φ(x)) is used for the zeros: for large x, 1 - Φ(x) loses all its digits in floating point while Φ(-x) does not. Once the contributions exist, every likelihood-based quantity, a test, a pseudo-R², an information criterion, can be built from them.",
      },
      {
        id: "b",
        title: "Check the information equality",
        prompt:
          "The score of worker i is λᵢxᵢ, with λᵢ = φ(xᵢ′β)(yᵢ - Φ)/(Φ(1 - Φ)); the starter generates the four score variables. The outer product of gradients estimator of the variance is the inverse of Σ sᵢsᵢ′, which matrix accum builds. Store that inverse in VO with invsym(), and the ratio of the OPG standard error of education to probit's default standard error, which comes from the Hessian, in ratio.",
        predict: {
          kind: "choice",
          prompt:
            "The default standard errors invert the negative Hessian; the OPG standard errors invert the sum of squared scores. In a correctly specified probit with 600 workers, how will they compare?",
          answers: [
            "Within a few percent of each other",
            "The OPG ones will be about twice as large",
            "They measure different things and need not be close",
          ],
          correct: 0,
          reveal:
            "The OPG standard error of education is 0.02521 against 0.02528 from the Hessian, a ratio of 0.997. The information equality, E[ss′] = -E[H] at the true parameter, is what makes two estimators built from different derivatives target the same variance.",
        },
        checks: [
          {
            id: "opg",
            label: "se_opg is the OPG standard error of education",
            kind: "value",
            expr: "scalar(se_opg)",
            message:
              "VO = invsym(S) inverts the summed outer product of the scores. education is the second score, so its variance is VO[2,2].",
          },
          {
            id: "ratio",
            label: "ratio is se_opg / _se[education]",
            kind: "value",
            expr: "scalar(ratio)",
            message:
              "Refit the probit, then scalar ratio = se_opg / _se[education].",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the ratio of the OPG to the Hessian standard error for education? Give three decimals.",
          expr: "scalar(ratio)",
          decimals: 3,
          mistakes: [
            {
              expr: "scalar(ratio)^2",
              message:
                "That is the ratio of variances. The question asks for the ratio of standard errors.",
            },
          ],
          feedback:
            "The two standard errors differ by 0.3 percent, a ratio of 0.997. Two estimates of the same information matrix agree to within a fraction of a percent.",
        },
        hints: [
          "invsym() inverts a symmetric matrix.",
          "After the probit is refitted, _se[education] is its default standard error.",
          "matrix VO = invsym(S), then scalar ratio = se_opg / _se[education].",
        ],
        solution:
          "generate lambda = normalden(xb) * (union - normal(xb)) / (normal(xb) * normal(-xb))\ngenerate s_fem = lambda * female\ngenerate s_edu = lambda * education\ngenerate s_exp = lambda * experience\ngenerate s_con = lambda\nmatrix accum S = s_fem s_edu s_exp s_con, noconstant\nmatrix VO = invsym(S)\nscalar se_opg = sqrt(VO[2,2])\nquietly probit union female education experience\nscalar ratio = se_opg / _se[education]",
        explanation:
          "The scores also sum to zero across workers, up to the convergence tolerance, since that is the first-order condition the estimates solve; summarize the four score variables to see it. The information equality holds when the model is correctly specified, and both variance estimators are then consistent. When it fails, say because the latent error is heteroskedastic or not normal, the Hessian and the score covariance stop agreeing, the quasi-MLE converges to a pseudo-true value, and the sandwich H⁻¹(Σ sᵢsᵢ′)H⁻¹, which vce(robust) reports, is the variance that remains valid for that value. A large gap between default and robust standard errors in a likelihood model is therefore evidence of misspecification, not a reason to report the smaller one.",
      },
      {
        id: "c",
        title: "A likelihood-ratio test by hand",
        prompt:
          "Store the full model, fit the model without education, and compute the likelihood-ratio statistic, twice the gain in log-likelihood from adding education, in lr, and its p-value from a chi-squared distribution with one degree of freedom in p_lr. Then confirm with lrtest.",
        predict: {
          kind: "choice",
          prompt:
            "In the full model education had z = -3.13, so z² = 9.8. How will the likelihood-ratio statistic for dropping education compare?",
          answers: [
            "Close to 9.8, since the Wald and likelihood-ratio tests are asymptotically equivalent",
            "Close to 3.13, since it is on the scale of z",
            "Far larger, since the likelihood-ratio test uses the whole likelihood",
          ],
          correct: 0,
          reveal:
            "The likelihood-ratio statistic is 9.92, against a squared Wald z of 9.81. Both are quadratic approximations to the same log-likelihood difference under the null; they agree when the log-likelihood is close to quadratic in the coefficient over the range between the two estimates.",
        },
        checks: [
          {
            id: "lr",
            label: "lr is 2(ll_full - ll_restricted)",
            kind: "value",
            expr: "scalar(lr)",
            message:
              "After the restricted probit, lr = 2 * (ll_full - e(ll)). ll_full was stored in part a.",
          },
          {
            id: "p",
            label: "p_lr is chi2tail(1, lr)",
            kind: "value",
            expr: "scalar(p_lr)",
            message:
              "One restriction means one degree of freedom: p_lr = chi2tail(1, lr).",
          },
          {
            id: "lrtest",
            label: "lrtest reports the same statistic",
            kind: "value",
            expr: "r(chi2)",
            message:
              "Run lrtest full noeduc after storing both models; r(chi2) should equal your lr.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the likelihood-ratio statistic for dropping education? Give two decimals.",
          expr: "scalar(lr)",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(lr) / 2",
              message:
                "That is the difference in log-likelihoods. The statistic is twice it.",
            },
          ],
          feedback:
            "The statistic is 9.92 with a p-value of 0.0016, the same as lrtest reports.",
        },
        hints: [
          "estimates store saves a model under a name; e(ll) after the restricted fit is its log-likelihood.",
          "chi2tail(df, x) is the upper-tail probability.",
          "scalar lr = 2 * (ll_full - e(ll)), scalar p_lr = chi2tail(1, lr), lrtest full noeduc.",
        ],
        solution:
          "estimates store full\nprobit union female experience\nestimates store noeduc\nscalar lr = 2 * (ll_full - e(ll))\nscalar p_lr = chi2tail(1, lr)\nlrtest full noeduc",
        explanation:
          "Under the null that education's coefficient is zero, and with the restricted model nested in the unrestricted one on the same observations, 2(ℓ_U - ℓ_R) is asymptotically chi-squared with degrees of freedom equal to the number of restrictions. The proof expands ℓ_R around the unrestricted estimate to second order, which is where the information matrix, and so the information equality of part b, enters: the chi-squared limit needs -H to equal the variance of the score. Under misspecification the likelihood-ratio statistic loses its chi-squared limit while a Wald test with a robust variance keeps a valid one.",
      },
      {
        id: "d",
        title: "Keep the sample fixed",
        prompt:
          "Add log wage, which is missing for 14 workers, and store the model as withwage. Store the naive statistic, 2(e(ll) - ll_full), in lr_wrong and watch lrtest refuse it. Then refit the three-regressor model on the estimation sample of withwage, with if e(sample), and let lrtest compare the two models on common ground. The starter stores that statistic as lr_right.",
        predict: {
          kind: "choice",
          prompt:
            "The naive statistic compares a model fitted to 586 workers with one fitted to 600. Will the correct statistic, on 586 workers for both, be larger or smaller than the naive one?",
          answers: [
            "Smaller, because part of the naive gap comes from dropping 14 workers' contributions, not from lnwage",
            "Larger, because the restricted model fits worse on fewer workers",
            "The same, since the 14 workers are a small share of 600",
          ],
          correct: 0,
          reveal:
            "The naive statistic is 51.5 and the correct one 30.4. The 600-worker log-likelihood includes 14 more negative terms, so it is lower for reasons unrelated to log wage, and doubling the difference inflates the statistic by about 21. A log-likelihood is a sum over observations, and two sums over different sets are not comparable.",
        },
        checks: [
          {
            id: "wrong",
            label: "lr_wrong is the naive statistic across samples",
            kind: "value",
            expr: "scalar(lr_wrong)",
            message:
              "Straight after the probit with lnwage, lr_wrong = 2 * (e(ll) - ll_full), using ll_full from the 600-worker model.",
          },
          {
            id: "n",
            label: "The comparison model uses the 586 workers with a wage",
            kind: "value",
            expr: "e(N)",
            equals: 586,
            message:
              "Refit probit union female education experience if e(sample), straight after the model with lnwage, so that it uses the same 586 workers.",
          },
          {
            id: "right",
            label:
              "lr_right is the likelihood-ratio statistic on a common sample",
            kind: "value",
            expr: "scalar(lr_right)",
            message:
              "After lrtest withwage common, store r(chi2). If lrtest says the observations differ, the restricted model was not fitted with if e(sample).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the likelihood-ratio statistic for lnwage on the common sample? Give two decimals.",
          expr: "scalar(lr_right)",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(lr_wrong)",
              message:
                "That compares log-likelihoods over 586 and 600 workers. lrtest refused it for a reason: refit the smaller model on the 586 and compare those.",
            },
          ],
          feedback:
            "The statistic is 30.39 on one degree of freedom. The naive 51.50 overstated it by 70 percent, though both reject; with a weaker regressor, the same mistake could manufacture a rejection.",
        },
        hints: [
          "e(sample) marks the observations the most recent estimation used.",
          "The naive statistic uses e(ll) of the lnwage model and ll_full from part a.",
          "scalar lr_wrong = 2 * (e(ll) - ll_full), then probit union female education experience if e(sample).",
        ],
        solution:
          "generate lnwage = ln(wage)\nprobit union female education experience lnwage\nestimates store withwage\nscalar lr_wrong = 2 * (e(ll) - ll_full)\ncapture noisily lrtest withwage full\nprobit union female education experience if e(sample)\nestimates store common\nlrtest withwage common\nscalar lr_right = r(chi2)",
        explanation:
          "lrtest checks that the two models used the same number of observations and refuses otherwise; a statistic computed by hand has no such guard, which is the reason to do this part. The repair, fitting both models on the observations where every variable in the larger model is present, is the sample accounting that every comparison of nested models needs, whether the statistic is a likelihood ratio, an F test or a change in R². It also changes what the test is about: the comparison is now among the 586 workers with a recorded wage, and if wages are missing for reasons related to union membership, that population differs from the 600. The squared Wald z for lnwage in the larger model is 29.0, close to the correct likelihood-ratio statistic of 30.4 and far from the naive 51.5.",
      },
    ],
    takeaway:
      "A probit's log-likelihood is a sum of log probabilities you can rebuild, its default and score-based standard errors agree because of the information equality, and a likelihood-ratio test is twice a difference of two such sums. That difference means something only when both sums run over the same observations.",
  },
];
