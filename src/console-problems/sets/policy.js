// Policy evaluation: the problems a master's student meets in applied policy
// work, after the core of regression and the first research designs. Every
// problem simulates its own data with clear, set seed and set obs, so each
// truth is one the learner can read in the generate lines. The dataset field
// names a Console dataset only because the schema requires one; each starter
// clears memory before it simulates.

const SURVEY_SETUP = `clear
set seed 2026
set obs 30
generate district = _n
generate byte rural = district > 20
generate u = rnormal(0, 2)
expand 40
generate school = round(cond(rural, rnormal(8.5, 3), rnormal(10, 3)))
replace school = 0 if school < 0
replace school = 18 if school > 18
generate income = cond(rural, 16 + 0.6*school, 12 + 1.6*school) + u + rnormal(0, 6)
generate wt = cond(rural, 375, 1125)`;

const POWER_SETUP = `clear
set seed 515
set obs 40
generate school = _n
generate a = rnormal(0, sqrt(0.15))
expand 25
generate score = a + rnormal(0, sqrt(0.85))`;

const TRIAL_PROGRAM = `capture program drop trial
program define trial, rclass
    args effect
    drop _all
    set obs 40
    generate school = _n
    generate byte treat = school <= 20
    generate a = rnormal(0, sqrt(0.15))
    expand 25
    generate score = \`effect'*treat + a + rnormal(0, sqrt(0.85))
    regress score treat, vce(cluster school)
    return scalar p_cl = 2*ttail(e(df_r), abs(_b[treat]/_se[treat]))
    regress score treat
    return scalar p_iid = 2*ttail(e(df_r), abs(_b[treat]/_se[treat]))
end`;

const ATTRITION_SETUP = `clear
set seed 808
set obs 800
generate id = _n
generate region = ceil(_n/200)
generate u = runiform()
bysort region (u): generate byte treat = _n <= 100
generate ability = rnormal(0, 4)
generate y0 = 8 + 3*region + ability + rnormal(0, 3)
generate y1 = 9 + 3*region + ability + rnormal(0, 3) + 2*treat
generate s = ability + rnormal(0, 2)
_pctile s, p(10 25)
generate byte respond = cond(treat, s > r(r1), s > r(r2))`;

const TRAINING_SETUP = `clear
set seed 3
set obs 1000
generate byte treat = _n <= 500
generate motive = rnormal()
generate w0 = 9 + 2*motive + rnormal(0, 2)
generate e_job = rnormal()
generate byte skilled0 = 0.8*motive + e_job > 0.8
generate byte skilled1 = 0.8 + 0.8*motive + e_job > 0.8
generate e_wage = rnormal(0, 2)
generate wage0 = 10 + 3*skilled0 + 2*motive + e_wage
generate wage1 = 11 + 3*skilled1 + 2*motive + e_wage
generate byte skilled = cond(treat, skilled1, skilled0)
generate wage = cond(treat, wage1, wage0)
generate te = wage1 - wage0`;

const STAGGER_SETUP = `clear
set seed 6
set obs 60
generate county = _n
generate adopt = cond(county <= 20, 4, cond(county <= 40, 7, 0))
generate a = rnormal(0, 2)
expand 10
bysort county: generate year = _n
generate byte D = adopt > 0 & year >= adopt
generate te = cond(D, year - adopt + 1, 0)
generate y = 20 + a + 0.5*year + te + rnormal(0, 1)`;

const ONE_STATE_SETUP = `clear
set seed 1990
set obs 20
generate state = _n
generate a = rnormal(0, 3)
expand 12
bysort state: generate year = _n
generate e = rnormal()
bysort state (year): replace e = 0.7*e[_n-1] + sqrt(0.51)*e if _n > 1
generate byte D = state == 1 & year >= 7
generate y = 50 + a + 0.3*year + 1.5*D + e`;

const OUTCOMES_SETUP = `clear
set seed 4242
set obs 400
generate byte treat = _n <= 200
generate f = rnormal()
forvalues k = 1/8 {
    generate y\`k' = 0.15*treat + 0.4*f + sqrt(0.84)*rnormal()
}`;

const COST_SETUP = `clear
set seed 2
set obs 1200
generate byte treat = _n <= 600
generate byte employed = runiform() < 0.40 + 0.08*treat`;

export const POLICY_PROBLEMS = [
  {
    id: "policy-survey-weights",
    set: "policy",
    title: "A household survey that oversamples rural districts",
    level: "Intermediate",
    minutes: 40,
    dataset: "study",
    skills: [
      "sampling weights",
      "svyset with strata and clusters",
      "design effects",
      "effective sample size",
      "when to weight a regression",
    ],
    brief: [
      "A ministry surveyed 1,200 households to measure monthly income, recorded in hundreds of dollars. It drew 40 households from each of 30 districts: 20 urban districts and 10 rural ones. Rural households are about one in seven in the country but one in three in the sample, because the ministry wanted precise rural figures. Each household's weight, wt, is the number of households it stands for: 1,125 for an urban household and 375 for a rural one.",
      "The data are simulated, and the generate lines state the truth. Urban income rises by 1.6 for each year of school and rural income by 0.6, and every district adds its own shift, so households in one district resemble each other. You will estimate a national mean and its standard error, then a national slope, and decide when the weights change the answer and when they should not.",
      "The seed is fixed in the starter so that your draws equal the worked solution's. Run your do-file, then check each part.",
    ],
    starter: `* A household survey with an oversampled rural stratum
* Synthetic data. The seed is fixed so your draws match the worked solution.
${SURVEY_SETUP}

* Part a: the sample mean and the population mean
summarize ____
scalar m_unw = r(mean)
mean income [pweight = ____]
scalar m_w = _b[income]
scalar se_srs = _se[income]

* Part b: a standard error that respects the design
svyset ____ [pweight = wt], strata(rural)
svy: mean income
scalar se_svy = _se[income]
scalar deff = ____

* Part c: one slope for the country
regress income school
scalar b_unw = _b[school]
svy: regress income ____
scalar b_w = _b[school]

* Part d: model the difference the weights were correcting
regress income c.school##i.rural
scalar bu_unw = _b[school]
scalar br_unw = ____
svy: regress income c.school##i.rural
scalar bu_w = _b[school]
`,
    parts: [
      {
        id: "a",
        title: "The sample mean and the population mean",
        prompt:
          "Store the unweighted mean income of the 1,200 households in m_unw. Then estimate the mean with probability weights, mean income [pweight = wt], and store the estimate in m_w and its standard error in se_srs.",
        predict: {
          kind: "choice",
          prompt:
            "Rural households earn less and are overrepresented in the sample. How will the weighted mean compare with the unweighted one?",
          answers: [
            "Higher, because the weights shrink the rural share back to its size in the population",
            "About the same, because weights change standard errors rather than means",
            "Lower, because rural households receive the larger weights",
          ],
          correct: 0,
          reveal:
            "The weighted mean is 27.45 and the unweighted mean 25.98. Each rural household stands for 375 others and each urban one for 1,125, so weighting returns the rural share from one in three to one in seven and the mean rises toward the richer urban figure.",
        },
        checks: [
          {
            id: "unw",
            label: "m_unw is the sample mean",
            kind: "value",
            expr: "scalar(m_unw)",
            message:
              "Run summarize income with no weights and store r(mean) in m_unw.",
          },
          {
            id: "w",
            label: "m_w is the weighted mean",
            kind: "value",
            expr: "scalar(m_w)",
            message:
              "Use mean income [pweight = wt] and store _b[income] in m_w.",
          },
          {
            id: "se",
            label: "se_srs is its standard error",
            kind: "value",
            expr: "scalar(se_srs)",
            message:
              "Store _se[income] from the weighted mean command in se_srs.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By how much, in hundreds of dollars a month, does the unweighted mean understate the population mean? Give the weighted mean minus the unweighted mean.",
          expr: "scalar(m_w) - scalar(m_unw)",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(m_unw) - scalar(m_w)",
              message:
                "That is the right size with the wrong sign: subtract the unweighted mean from the weighted one.",
            },
          ],
          feedback:
            "The unweighted mean answers a question nobody asked: the average income of households in this particular sample, one third of them rural by the ministry's choice. The weighted mean estimates the national average, because each household counts for the households it represents.",
        },
        hints: [
          "summarize leaves the mean in r(mean); mean leaves it in _b[income].",
          "A probability weight goes in square brackets after the variable list: [pweight = wt].",
          "summarize income\nscalar m_unw = r(mean)\nmean income [pweight = wt]\nscalar m_w = _b[income]\nscalar se_srs = _se[income]",
        ],
        solution: `${SURVEY_SETUP}
summarize income
scalar m_unw = r(mean)
mean income [pweight = wt]
scalar m_w = _b[income]
scalar se_srs = _se[income]`,
        explanation:
          "The two means differ by 1.48, almost six times the standard error the weighted command reports. The true national mean in this simulation is about 26.97: six sevenths of households are urban with a mean near 28, and one seventh are rural with a mean near 21. The weighted estimate is the one aimed at it. Oversampling a group is a sound way to measure that group precisely, and the price is that every national figure must be weighted back.",
      },
      {
        id: "b",
        title: "A standard error that respects the design",
        prompt:
          "The weighted mean above treated the 1,200 households as independent draws. Declare the design with svyset: districts are the primary sampling units, rural and urban are strata, and wt is the probability weight. Estimate the mean with svy: mean, store its standard error in se_svy, and store the design effect, the ratio of the two variances, in deff.",
        predict: {
          kind: "choice",
          prompt:
            "Households in a district share its economy. How will the design-based standard error compare with the one in part a?",
          answers: [
            "Larger, because 40 households from one district carry less information than 40 from 40 districts",
            "About the same, since the weights and the mean are unchanged",
            "Smaller, because stratification always improves precision",
          ],
          correct: 0,
          reveal:
            "The design-based standard error, 0.50, is twice the naive 0.25, and the design effect is 3.92. Stratification does help a little, but clustering costs far more here.",
        },
        checks: [
          {
            id: "psu",
            label: "The design has 30 sampling units in 2 strata",
            kind: "value",
            expr: "e(N_psu)",
            equals: 30,
            message:
              "Name district as the sampling unit: svyset district [pweight = wt], strata(rural).",
          },
          {
            id: "sesvy",
            label: "se_svy is the design-based standard error",
            kind: "value",
            expr: "scalar(se_svy)",
            message: "Run svy: mean income and store _se[income] in se_svy.",
          },
          {
            id: "deff",
            label: "deff is the ratio of variances",
            kind: "value",
            expr: "scalar(deff)",
            message:
              "The design effect compares variances, the squares of standard errors: deff = (se_svy/se_srs)^2.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "The effective sample size is the number of independent households that would give the same precision: the sample size divided by the design effect. What is it, to the nearest household?",
          expr: "1200/scalar(deff)",
          decimals: 0,
          mistakes: [
            {
              expr: "1200*scalar(deff)",
              message:
                "Clustering costs precision, so the effective sample is smaller than 1,200: divide by the design effect.",
            },
            {
              expr: "1200/sqrt(scalar(deff))",
              message:
                "The design effect is a ratio of variances, and variance falls in proportion to n, so divide by deff itself, not by its square root.",
            },
          ],
          feedback:
            "The 1,200 interviews carry the information of about 306 independent households. The design effect is roughly 1 + (m - 1)ρ, where m is the 40 households per district and ρ the share of income variance that lies between districts: a modest ρ of about 0.075 multiplied by 39 neighbors is enough to nearly quadruple the variance.",
        },
        hints: [
          "svyset takes the sampling unit first, then the weight in brackets, then strata() as an option.",
          "The design effect squares the ratio of standard errors.",
          "svyset district [pweight = wt], strata(rural)\nsvy: mean income\nscalar se_svy = _se[income]\nscalar deff = (se_svy/se_srs)^2",
        ],
        solution: `svyset district [pweight = wt], strata(rural)
svy: mean income
scalar se_svy = _se[income]
scalar deff = (se_svy/se_srs)^2`,
        explanation:
          "The estimate does not move, because svy uses the same weights, but its standard error doubles, from 0.25 to 0.50. With 30 districts the survey has 28 degrees of freedom, 30 units less 2 strata, and svy uses t with those 28 degrees rather than the normal. The naive interval would claim a precision the survey does not have. Any figure from a clustered survey, a mean, a proportion or a regression, needs the design declared before its standard error can be read.",
      },
      {
        id: "c",
        title: "One slope for the country",
        prompt:
          "Regress income on years of school without weights and store the slope in b_unw. Then run the same regression under the survey design and store its slope in b_w.",
        predict: {
          kind: "choice",
          prompt:
            "Schooling pays 1.6 per year in towns and 0.6 in the country, and the sample has too many rural households. How will the weighted slope compare with the unweighted one?",
          answers: [
            "Steeper, because weighting gives urban households, with the steeper slope, their full share",
            "The same, because weights do not change a regression slope",
            "Flatter, because weighting removes the rural households' influence",
          ],
          correct: 0,
          reveal:
            "The weighted slope is 1.62 and the unweighted slope 1.52. The sample gives the flat rural relationship twice its national share, which pulls the unweighted slope toward 0.6.",
        },
        checks: [
          {
            id: "bunw",
            label: "b_unw is the unweighted slope",
            kind: "value",
            expr: "scalar(b_unw)",
            message: "Run regress income school and store _b[school] in b_unw.",
          },
          {
            id: "bw",
            label: "b_w is the weighted slope",
            kind: "value",
            expr: "scalar(b_w)",
            message:
              "Run svy: regress income school and store _b[school] in b_w.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "What does the weighted slope estimate when the effect of schooling differs between town and country?",
          answers: [
            "The slope of the least-squares line through the whole national population, a summary that mixes the two relationships in proportion to their population shares and spreads in schooling",
            "The causal return to a year of school for the average household",
            "The urban return, since urban households are the majority",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Neither slope is causal here without an argument about what else differs with schooling, and a single least-squares slope is not in general the average of the group slopes.",
            "The weighted slope lies between the two group slopes, not at the urban one: the rural households still count, at their population share.",
          ],
          feedback:
            "With weights, the regression estimates the line you would fit if you had interviewed every household in the country: a census regression. That is a well-defined descriptive target, and the unweighted slope does not estimate it. Whether it is the number a policy question needs is a separate matter, taken up in part d.",
        },
        hints: [
          "svy: regress uses the design declared in part b: the weights and the clustered standard errors.",
          "The slope is _b[school] after either command.",
          "regress income school\nscalar b_unw = _b[school]\nsvy: regress income school\nscalar b_w = _b[school]",
        ],
        solution: `regress income school
scalar b_unw = _b[school]
svy: regress income school
scalar b_w = _b[school]`,
        explanation:
          "The unweighted slope is 1.52 and the weighted slope 1.62, against group slopes of 1.65 in towns and 0.62 in the country. Weighting moves the pooled slope because the effect of schooling differs between the groups that were sampled at different rates. If the slope were the same in both groups, the weights would change only the precision.",
      },
      {
        id: "d",
        title: "Model the difference the weights were correcting",
        prompt:
          "Let the slope differ by stratum: regress income on c.school##i.rural without weights. Store the urban slope in bu_unw and the rural slope, the urban slope plus the interaction, in br_unw. Then fit the same model under the survey design and store its urban slope in bu_w.",
        predict: {
          kind: "choice",
          prompt:
            "Once the model lets each stratum have its own slope, how far apart will the weighted and unweighted urban slopes be?",
          answers: [
            "Identical, because the weight is constant within each stratum and each slope is fit within one stratum",
            "Still about 0.1 apart, as in part c",
            "Further apart, because the interaction adds noise",
          ],
          correct: 0,
          reveal:
            "Both urban slopes are 1.6451, equal in every digit shown, and the rural slope is 0.62. A weight that is constant within a group cannot change a fit made inside that group.",
        },
        checks: [
          {
            id: "bu",
            label: "bu_unw is the urban slope",
            kind: "value",
            expr: "scalar(bu_unw)",
            message:
              "After regress income c.school##i.rural, the urban slope is _b[school], because urban is the base category.",
          },
          {
            id: "br",
            label: "br_unw is the rural slope",
            kind: "value",
            expr: "scalar(br_unw)",
            message:
              "The rural slope adds the interaction to the base slope: _b[school] + _b[1.rural#c.school].",
          },
          {
            id: "buw",
            label: "bu_w is the weighted urban slope",
            kind: "value",
            expr: "scalar(bu_w)",
            message:
              "Run svy: regress income c.school##i.rural and store _b[school] in bu_w.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "A colleague wants the effect of schooling for a policy brief and asks whether to weight. Which advice fits what you found?",
          answers: [
            "Weight to describe the population; for an effect, model the heterogeneity the weights correlate with, report the group slopes, and treat a gap between weighted and unweighted estimates as a sign that something is heterogeneous",
            "Always weight, since unweighted estimates are biased",
            "Never weight a regression, since weights only matter for means",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Part d shows a model in which weighting changes nothing, and in such a model the unweighted fit is the more precise. Weights are needed for descriptive population figures, not automatically for every slope.",
            "Part c shows weights moving a regression slope. They matter whenever the relationship differs across groups sampled at different rates.",
          ],
          feedback:
            "This is the argument of Solon, Haider and Wooldridge, 'What are we weighting for?' (2015): weights are essential for population descriptions, while for effects the informative step is to find and model the heterogeneity that makes weighting matter. Standard errors are another matter: they still follow the design, so keep svy for inference either way.",
        },
        hints: [
          "With c.school##i.rural, _b[school] is the slope in the base category, urban.",
          "The interaction coefficient is named 1.rural#c.school.",
          "regress income c.school##i.rural\nscalar bu_unw = _b[school]\nscalar br_unw = _b[school] + _b[1.rural#c.school]\nsvy: regress income c.school##i.rural\nscalar bu_w = _b[school]",
        ],
        solution: `regress income c.school##i.rural
scalar bu_unw = _b[school]
scalar br_unw = _b[school] + _b[1.rural#c.school]
svy: regress income c.school##i.rural
scalar bu_w = _b[school]`,
        explanation:
          "The urban slope is 1.65 and the rural slope 0.62 whether or not the households are weighted, because the weights are constant inside each stratum and the interacted model fits each stratum separately. The weighted pooled slope of part c, 1.62, is then just one way of averaging these two, with population shares as weights; the brief can report it, but the two group slopes say more.",
      },
    ],
    takeaway:
      "Weights turn a sample back into the population it was drawn from, so national means and shares must be weighted, and their standard errors must follow the clusters and strata of the design. For a regression, a gap between the weighted and unweighted estimates signals heterogeneity: model it, and the weights stop mattering for the estimate though not for the standard error.",
  },
  {
    id: "policy-cluster-power",
    set: "policy",
    title:
      "Planning a school pilot: intraclass correlation and the smallest detectable effect",
    level: "Intermediate",
    minutes: 40,
    dataset: "study",
    skills: [
      "intraclass correlation",
      "design effects",
      "minimum detectable effects",
      "power by simulation",
      "false positives from ignored clustering",
    ],
    brief: [
      "A foundation will fund a reading program if a trial can detect a worthwhile effect, and the program can only be given to whole schools. You have last year's test scores from 40 schools with 25 pupils each, standardized so that the pupil-level standard deviation is about 1, and you must say how small an effect a trial of that size could find.",
      "The data are simulated. Each school's mean differs from the others' by a draw with variance 0.15, and pupils within a school vary with variance 0.85, so 15 percent of the variance in scores lies between schools. You will estimate that share from the pilot, turn it into a minimum detectable effect, and then check the formula by running two hundred trials yourself.",
      "The seed is fixed in the starter so that your draws equal the worked solution's. Run your do-file, then check each part.",
    ],
    starter: `* Planning a school-randomized trial from pilot data
* Synthetic data. The seed is fixed so your draws match the worked solution.
${POWER_SETUP}

* Part a: how much of the variance lies between schools?
mixed score || ____:
scalar v_school = exp(2*_b[lns1_1_1:_cons])
scalar v_pupil = exp(2*_b[lnsig_e:_cons])
scalar rho = ____

* Part b: the design effect of 25 pupils per school
scalar deff = ____

* Part c: the minimum detectable effect, three ways
scalar m_z = invnormal(0.975) + invnormal(0.80)
scalar mde40 = m_z*sqrt((rho + (1 - rho)/25)/(0.25*40))
scalar mde_m = m_z*sqrt((rho + (1 - rho)/____)/(0.25*40))
scalar mde_j = m_z*sqrt((rho + (1 - rho)/25)/(0.25*____))

* Part d: two hundred trials with an effect the size of mde40
${TRIAL_PROGRAM}
simulate p_cl=r(p_cl) p_iid=r(p_iid), reps(200) seed(77): trial \`=mde40'
count if p_cl < ____
scalar power_cl = r(N)/200

* Part e: two hundred trials of a program that does nothing
simulate p_cl=r(p_cl) p_iid=r(p_iid), reps(200) seed(78): trial ____
count if p_iid < 0.05
scalar fp_iid = r(N)/200
count if p_cl < 0.05
scalar fp_cl = r(N)/200
`,
    parts: [
      {
        id: "a",
        title: "How much of the variance lies between schools",
        prompt:
          "Fit a random-intercept model of score with school as the group, read the between-school and within-school variances from it, and store the intraclass correlation, the between-school share of the total variance, in rho.",
        predict: {
          kind: "number",
          prompt:
            "The simulation puts 15 percent of the variance between schools. What intraclass correlation will 40 schools estimate?",
          expr: "scalar(rho)",
          decimals: 2,
          reveal:
            "The pilot estimates 0.162. With only 40 schools, the between-school variance is estimated from 40 school means, so an estimate within a few hundredths of the truth is as close as a pilot of this size can promise.",
        },
        checks: [
          {
            id: "rho",
            label: "rho is the between-school share",
            kind: "value",
            expr: "scalar(rho)",
            message:
              "After mixed score || school:, the intraclass correlation is v_school/(v_school + v_pupil).",
          },
        ],
        question: {
          kind: "choice",
          prompt: "What does an intraclass correlation of about 0.16 mean?",
          answers: [
            "Two pupils from the same school are more alike than two pupils from different schools, and about 16 percent of the variance in scores is a difference between schools",
            "Only 16 percent of pupils' scores depend on their school",
            "Schools explain 16 percent of the program's effect",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The intraclass correlation describes variance, not people: every pupil's score includes the school's shift, and that shift accounts for 16 percent of the total variance.",
            "There is no program in the pilot data; the intraclass correlation describes how scores cluster before anything is assigned.",
          ],
          feedback:
            "The intraclass correlation is also the correlation between the scores of two pupils drawn from the same school. It is the single number that decides how much a clustered design costs, which is why trial protocols report it and why a pilot that can estimate it is worth running.",
        },
        hints: [
          "The grouping variable goes after the two vertical bars: mixed score || school:.",
          "The model reports log standard deviations; the starter converts them to variances. rho divides the school variance by the total.",
          "mixed score || school:\nscalar v_school = exp(2*_b[lns1_1_1:_cons])\nscalar v_pupil = exp(2*_b[lnsig_e:_cons])\nscalar rho = v_school/(v_school + v_pupil)",
        ],
        solution: `${POWER_SETUP}
mixed score || school:
scalar v_school = exp(2*_b[lns1_1_1:_cons])
scalar v_pupil = exp(2*_b[lnsig_e:_cons])
scalar rho = v_school/(v_school + v_pupil)`,
        explanation:
          "The between-school variance is 0.150 and the within-school variance 0.777, so rho is 0.162, close to the 0.15 the simulation set. In education, intraclass correlations between 0.1 and 0.25 for test scores are common, and smaller values hold for outcomes like attendance that vary more among classmates.",
      },
      {
        id: "b",
        title: "The design effect of 25 pupils per school",
        prompt:
          "With m pupils per school, the variance of a mean is multiplied by the design effect 1 + (m - 1)ρ compared with a simple random sample of pupils. Store it in deff for m = 25.",
        checks: [
          {
            id: "deff",
            label: "deff is 1 + 24 rho",
            kind: "value",
            expr: "scalar(deff)",
            message: "With 25 pupils per school, deff = 1 + (25 - 1)*rho.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "The pilot tested 1,000 pupils. How many independent pupils would give the same precision? Round to the nearest pupil.",
          expr: "1000/scalar(deff)",
          decimals: 0,
          mistakes: [
            {
              expr: "1000*scalar(deff)",
              message:
                "Clustering makes the sample worth less, not more: divide 1,000 by the design effect.",
            },
            {
              expr: "1000/(1 + 25*scalar(rho))",
              message:
                "The design effect uses m - 1, the other pupils in the same school, not m.",
            },
          ],
          feedback:
            "A thousand pupils in 40 schools are worth about 204 independent pupils. The 24 classmates who share each pupil's school multiply even a modest correlation into a design effect near 5.",
        },
        hints: [
          "The design effect grows with both the cluster size and the intraclass correlation.",
          "Each pupil has m - 1 = 24 schoolmates.",
          "scalar deff = 1 + (25 - 1)*rho",
        ],
        solution: "scalar deff = 1 + (25 - 1)*rho",
        explanation:
          "The design effect is 4.89, so the effective sample is 1,000/4.89, about 204 pupils. That is the arithmetic behind the most common mistake in planning cluster trials: counting interviews or pupils instead of the clusters that were randomized.",
      },
      {
        id: "c",
        title: "The minimum detectable effect, three ways",
        prompt:
          "For a trial with J schools, half of them treated, and m pupils per school, the effect detectable with 80 percent power in a two-sided 5 percent test is M·√((ρ + (1 - ρ)/m)/(P(1 - P)J)), where M = z(0.975) + z(0.80) and P = 0.5. The starter computes mde40 for 40 schools of 25. Complete mde_m, which doubles the pupils tested in each school to 50, and mde_j, which doubles the schools to 80.",
        predict: {
          kind: "choice",
          prompt:
            "Both options double the number of pupils tested, from 1,000 to 2,000. Which lowers the detectable effect more?",
          answers: [
            "Doubling the schools",
            "Doubling the pupils per school",
            "They are equivalent, since the total sample is the same",
          ],
          correct: 0,
          reveal:
            "Doubling the schools takes the detectable effect from 0.39 to 0.28 standard deviations; doubling the pupils per school only takes it to 0.37. The between-school term ρ does not shrink when more pupils are tested in the same schools.",
        },
        checks: [
          {
            id: "mdem",
            label: "mde_m uses 50 pupils per school",
            kind: "value",
            expr: "scalar(mde_m)",
            message:
              "Replace m = 25 with 50 inside the first term only: (rho + (1 - rho)/50).",
          },
          {
            id: "mdej",
            label: "mde_j uses 80 schools",
            kind: "value",
            expr: "scalar(mde_j)",
            message: "Replace J = 40 with 80 in the denominator: (0.25*80).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the minimum detectable effect of the 40-school trial, in standard deviations?",
          expr: "scalar(mde40)",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(m_z)*sqrt(1/(0.25*1000))",
              message:
                "That treats the 1,000 pupils as independent. The between-school variance does not average away within a school, so the formula needs ρ.",
            },
          ],
          feedback:
            "The trial can detect 0.39 standard deviations, a large effect for an education program. A design that treated pupils as independent would promise 0.18, less than half, and a trial planned on that promise would usually miss a real effect of 0.25.",
        },
        hints: [
          "The cluster size m divides only the within-school share, (1 - ρ)/m.",
          "The number of schools J multiplies P(1 - P) in the denominator.",
          "scalar mde_m = m_z*sqrt((rho + (1 - rho)/50)/(0.25*40))\nscalar mde_j = m_z*sqrt((rho + (1 - rho)/25)/(0.25*80))",
        ],
        solution: `scalar m_z = invnormal(0.975) + invnormal(0.80)
scalar mde40 = m_z*sqrt((rho + (1 - rho)/25)/(0.25*40))
scalar mde_m = m_z*sqrt((rho + (1 - rho)/50)/(0.25*40))
scalar mde_j = m_z*sqrt((rho + (1 - rho)/25)/(0.25*80))`,
        explanation:
          "The three detectable effects are 0.39, 0.37 and 0.28 standard deviations. As m grows the bracket falls toward ρ and no further, so testing ever more pupils in the same schools buys almost nothing once m is past about (1 - ρ)/ρ, here about 5. The number of schools sets the precision of a school-randomized trial, and the budget question is usually what an extra school costs compared with an extra pupil.",
      },
      {
        id: "d",
        title: "Two hundred trials at the detectable effect",
        prompt:
          "The program trial simulates one trial of 40 schools, treats the first 20, and returns two p-values: p_cl from standard errors clustered by school and p_iid from conventional ones. Run it two hundred times with an effect equal to mde40, count the trials whose clustered p-value is below 0.05, and store the share in power_cl.",
        predict: {
          kind: "number",
          prompt:
            "The formula promises 80 percent power at this effect. What share of the 200 simulated trials will reject at the 5 percent level?",
          expr: "scalar(power_cl)",
          decimals: 2,
          reveal:
            "161 of the 200 trials reject, a share of 0.805. With 200 trials the Monte Carlo standard error of a share near 0.8 is about 0.03, so the simulation confirms the formula.",
        },
        checks: [
          {
            id: "reps",
            label: "Two hundred simulated trials are in memory",
            kind: "observations",
            equals: 200,
            message:
              "Run simulate with reps(200) and seed(77), calling trial with the effect mde40.",
          },
          {
            id: "power",
            label: "power_cl is the clustered rejection rate",
            kind: "value",
            expr: "scalar(power_cl)",
            message:
              "Count the trials with p_cl < 0.05 and divide by 200: count if p_cl < 0.05, then scalar power_cl = r(N)/200.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Why check a power formula by simulation when the formula is standard?",
          answers: [
            "A simulation can include what the formula leaves out, such as unequal cluster sizes, few clusters, covariates or the exact test to be run, and it uses the analysis code the trial will actually use",
            "Formulas are approximations and simulations are exact",
            "A simulation removes the need to guess the intraclass correlation",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "A simulation is exact only for the world it simulates; its answer is as good as the assumed effect, intraclass correlation and variances.",
            "The simulation used the pilot's estimate of ρ like the formula did. Both answers are conditional on that guess, so a careful plan shows power over a range of ρ.",
          ],
          feedback:
            "Here the formula and the simulation agree because the simulated trial is the formula's ideal case. In practice the simulation earns its place when the design departs from that case: a few large schools, stratified assignment, a baseline covariate, or a binary outcome.",
        },
        hints: [
          "`=mde40' puts the value of the scalar into the command line, so trial receives it as its effect.",
          "After simulate, each row is one trial, with p_cl and p_iid as variables.",
          "simulate p_cl=r(p_cl) p_iid=r(p_iid), reps(200) seed(77): trial `=mde40'\ncount if p_cl < 0.05\nscalar power_cl = r(N)/200",
        ],
        solution: `${TRIAL_PROGRAM}
simulate p_cl=r(p_cl) p_iid=r(p_iid), reps(200) seed(77): trial \`=mde40'
count if p_cl < 0.05
scalar power_cl = r(N)/200`,
        explanation:
          "161 of 200 trials find the effect, 80.5 percent, as the formula promised. The other 39 trials ran a program that works and found nothing significant, which is what 80 percent power means: a trial designed at its minimum detectable effect fails one time in five.",
      },
      {
        id: "e",
        title: "Two hundred trials of a program that does nothing",
        prompt:
          "Rerun the simulation with seed(78) and an effect of 0. Store the share of trials that reject with conventional standard errors in fp_iid and the share that reject with clustered standard errors in fp_cl.",
        predict: {
          kind: "choice",
          prompt:
            "The program does nothing, so a 5 percent test should reject in about 10 of the 200 trials. How often will the conventional standard errors reject?",
          answers: [
            "Roughly a third of the time",
            "About 5 percent of the time",
            "Never, because there is no effect to find",
          ],
          correct: 0,
          reveal:
            "Conventional standard errors reject in 67 of 200 trials, 33.5 percent; clustered ones in 13, 6.5 percent. Ignoring the schools turns a 5 percent test into one that finds a useless program effective one time in three.",
        },
        checks: [
          {
            id: "fpiid",
            label: "fp_iid is the conventional false-positive rate",
            kind: "value",
            expr: "scalar(fp_iid)",
            message:
              "Simulate with trial 0 and seed(78), then count if p_iid < 0.05 and divide by 200.",
          },
          {
            id: "fpcl",
            label: "fp_cl is the clustered false-positive rate",
            kind: "value",
            expr: "scalar(fp_cl)",
            message: "Count the trials with p_cl < 0.05 and divide by 200.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By what factor does ignoring the clustering inflate the false-positive rate relative to the nominal 5 percent? Give fp_iid divided by 0.05, to one decimal.",
          expr: "scalar(fp_iid)/0.05",
          decimals: 1,
          mistakes: [
            {
              expr: "scalar(fp_cl)/0.05",
              message:
                "That uses the clustered rate, which is close to the nominal level. The question asks about the conventional standard errors.",
            },
          ],
          feedback:
            "The conventional test rejects 6.7 times as often as it claims to. Its standard error assumes 1,000 independent pupils when the program varies only across 40 schools, so it is too small by about the square root of the design effect, √4.9 ≈ 2.2.",
        },
        hints: [
          "The first argument of trial is the effect, so trial 0 simulates a program with no effect.",
          "Count the rejections for each p-value separately and divide each count by 200.",
          "simulate p_cl=r(p_cl) p_iid=r(p_iid), reps(200) seed(78): trial 0\ncount if p_iid < 0.05\nscalar fp_iid = r(N)/200\ncount if p_cl < 0.05\nscalar fp_cl = r(N)/200",
        ],
        solution: `simulate p_cl=r(p_cl) p_iid=r(p_iid), reps(200) seed(78): trial 0
count if p_iid < 0.05
scalar fp_iid = r(N)/200
count if p_cl < 0.05
scalar fp_cl = r(N)/200`,
        explanation:
          "With no effect, the clustered test rejects in 6.5 percent of trials, within sampling error of 5 percent, and the conventional test in 33.5 percent. The clustered rate is slightly high because 40 clusters is a modest number, and with fewer than about 30 clusters the excess grows; the wild cluster bootstrap is the usual remedy. The planning and the analysis must use the same unit: the unit that was randomized.",
      },
    ],
    takeaway:
      "In a cluster-randomized trial the intraclass correlation sets the design effect, 1 + (m - 1)ρ, and the number of clusters, more than the number of people, sets the smallest effect the trial can detect. Simulate the planned analysis to confirm the power, and analyze at the level of assignment, or a useless program will look effective far more often than the test admits.",
  },
  {
    id: "policy-rct-attrition",
    set: "policy",
    title:
      "A job-search pilot: strata, a baseline outcome and the people who stopped answering",
    level: "Advanced",
    minutes: 45,
    dataset: "study",
    skills: [
      "stratified randomization",
      "baseline adjustment (ANCOVA)",
      "differential attrition",
      "Lee bounds",
      "reporting an interval instead of a point",
    ],
    brief: [
      "An employment agency offered intensive job-search help to half of 800 jobseekers, randomized separately within each of its 4 regions, exactly 100 treated and 100 controls per region. Earnings before the program, y0, and six months later, y1, are in hundreds of dollars a month. The program raises earnings by exactly 2, that is $200 a month, for everyone.",
      "The data are simulated, and in this world you see y1 for everyone. In the real follow-up survey, respond marks who answered: 90 percent of the treated but only 75 percent of the controls, because the caseworkers kept in touch with their clients. People with less earning power were the most likely to drift away, which the simulation builds in through ability, a trait no survey records.",
      "The seed is fixed in the starter so that your draws equal the worked solution's. Run your do-file, then check each part.",
    ],
    starter: `* A stratified job-search experiment with differential attrition
* Synthetic data. The seed is fixed so your draws match the worked solution.
${ATTRITION_SETUP}

* Part a: three estimates with complete follow-up
regress y1 treat, vce(robust)
scalar se_dm = _se[treat]
regress y1 treat i.____, vce(robust)
scalar se_fe = _se[treat]
regress y1 treat i.region ____, vce(robust)
scalar se_an = _se[treat]

* Part b: who answered the follow-up survey?
regress ____ treat i.region, vce(robust)
scalar gap_resp = _b[treat]

* Part c: the estimate the survey alone would give
regress y1 treat if ____, vce(robust)
scalar b_naive = _b[treat]

* Part d: Lee bounds
summarize respond if treat == 1
scalar q_t = r(mean)
summarize respond if treat == 0
scalar q_c = r(mean)
scalar ptrim = ____
summarize y1 if treat == 0 & respond
scalar m_c = r(mean)
_pctile y1 if treat == 1 & respond, p(\`=100*ptrim' \`=100*(1 - ptrim)')
scalar lo_cut = r(r1)
scalar hi_cut = r(r2)
summarize y1 if treat == 1 & respond & y1 <= hi_cut
scalar lee_lo = r(mean) - m_c
summarize y1 if treat == 1 & respond & y1 >= ____
scalar lee_hi = r(mean) - m_c
`,
    parts: [
      {
        id: "a",
        title: "Three estimates with complete follow-up",
        prompt:
          "Using y1 for all 800 people, estimate the effect three ways with robust standard errors: a plain difference in means, the same regression with region dummies for the strata, and that regression with baseline earnings y0 added. Store the three standard errors of treat in se_dm, se_fe and se_an.",
        predict: {
          kind: "choice",
          prompt:
            "Which of the three estimates will have the smallest standard error?",
          answers: [
            "The one with the region dummies and baseline earnings",
            "The one with the region dummies alone",
            "The plain difference, because every control added costs a degree of freedom",
          ],
          correct: 0,
          reveal:
            "The standard errors are 0.42, 0.36 and 0.27. Each addition explains some of the variation in earnings that has nothing to do with the program, and baseline earnings explain the most.",
        },
        checks: [
          {
            id: "dm",
            label: "se_dm is from the difference in means",
            kind: "value",
            expr: "scalar(se_dm)",
            message:
              "Regress y1 on treat alone with vce(robust) and store _se[treat] in se_dm.",
          },
          {
            id: "fe",
            label: "se_fe adds the strata",
            kind: "value",
            expr: "scalar(se_fe)",
            message:
              "Add the randomization strata as dummies, i.region, and store _se[treat] in se_fe.",
          },
          {
            id: "an",
            label: "se_an adds baseline earnings",
            kind: "value",
            expr: "scalar(se_an)",
            message:
              "Add y0 to the regression with i.region and store _se[treat] in se_an.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "Variance falls in proportion to the sample size, so (se_dm/se_an)² says how many times larger a trial analyzed by a difference in means would need to be to match the adjusted estimate. What is it, to one decimal?",
          expr: "(scalar(se_dm)/scalar(se_an))^2",
          decimals: 1,
          mistakes: [
            {
              expr: "scalar(se_dm)/scalar(se_an)",
              message:
                "That is the ratio of standard errors. Sample size works on the variance, so square it.",
            },
          ],
          feedback:
            "Adjusting for the baseline outcome is worth 2.4 times the sample. Its estimate here, 1.82, differs from the difference in means, 2.14, but both are unbiased under randomization: they are two noisy estimates of 2, and the adjusted one is the less noisy. Pre-specify the covariates in the analysis plan so that the choice cannot follow the results.",
        },
        hints: [
          "The strata enter as i.region; baseline earnings as y0.",
          "Each regression replaces _se[treat], so store it straight after each one.",
          "regress y1 treat, vce(robust)\nscalar se_dm = _se[treat]\nregress y1 treat i.region, vce(robust)\nscalar se_fe = _se[treat]\nregress y1 treat i.region y0, vce(robust)\nscalar se_an = _se[treat]",
        ],
        solution: `${ATTRITION_SETUP}
regress y1 treat, vce(robust)
scalar se_dm = _se[treat]
regress y1 treat i.region, vce(robust)
scalar se_fe = _se[treat]
regress y1 treat i.region y0, vce(robust)
scalar se_an = _se[treat]`,
        explanation:
          "The first two estimates are both 2.14, to every digit. Exactly half of each region was treated, so treatment is uncorrelated with the region dummies, and the two differ only in precision, because region explains part of the variance in earnings. Controlling for the strata of a stratified design is standard because the design used them. Baseline earnings explain much more, and cut the standard error to 0.27.",
      },
      {
        id: "b",
        title: "Who answered the follow-up survey",
        prompt:
          "Regress respond on treat and the region dummies, with robust standard errors, and store the treatment coefficient, the difference in response rates, in gap_resp.",
        checks: [
          {
            id: "gap",
            label: "gap_resp is the difference in response rates",
            kind: "value",
            expr: "scalar(gap_resp)",
            message:
              "The outcome here is respond: regress respond treat i.region, vce(robust).",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Response is 15 points higher among the treated. Why is that a threat to the comparison, and not only a loss of sample?",
          answers: [
            "Randomization made the full groups comparable, but the respondents in each group are those who chose to answer, and the extra treated respondents are people who would have been missing as controls",
            "Fewer controls means a larger standard error, which is the whole of the problem",
            "It shows the randomization failed, so the experiment must be discarded",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Precision is a smaller issue. The respondents in the two arms are now different kinds of people, which biases the estimate however large the sample.",
            "The randomization worked; the comparison of the full groups is still valid. It is the follow-up, not the assignment, that broke the balance.",
          ],
          feedback:
            "Attrition that differs by arm, or that depends on the outcome differently in each arm, turns a randomized comparison into an observational one among respondents. Equal response rates do not guarantee safety either, but a gap of this size is a warning that a report must address.",
        },
        hints: [
          "respond is 1 for people who answered and 0 for the rest, so a regression of it on treat compares response rates.",
          "Keep the strata, as in part a.",
          "regress respond treat i.region, vce(robust)\nscalar gap_resp = _b[treat]",
        ],
        solution: `regress respond treat i.region, vce(robust)
scalar gap_resp = _b[treat]`,
        explanation:
          "90.3 percent of the treated answered against 75.0 percent of the controls, a gap of 15.3 points with a standard error near 2.6. A gap of this size cannot be put down to chance, and the agency's own account explains it: caseworkers kept in touch with their clients, including the ones a survey usually loses.",
      },
      {
        id: "c",
        title: "The estimate the survey alone would give",
        prompt:
          "Estimate the effect among respondents only, by a difference in means with robust standard errors, and store it in b_naive.",
        predict: {
          kind: "choice",
          prompt:
            "The program raises everyone's earnings by 2, and the people lost to follow-up are mostly controls with low earning power. Where will the estimate among respondents land?",
          answers: [
            "Below 2, because the control respondents are a better-off group than the controls as a whole",
            "Close to 2, because the program was randomized",
            "Above 2, because the treated respondents include more people",
          ],
          correct: 0,
          reveal:
            "It is 1.28, about two thirds of the truth. The controls who stayed in the survey are the better earners, while the treated respondents include many of the people who would have dropped out as controls.",
        },
        checks: [
          {
            id: "naive",
            label: "b_naive uses respondents only",
            kind: "value",
            expr: "scalar(b_naive)",
            message:
              "Restrict the regression to people who answered: regress y1 treat if respond, vce(robust).",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Would adding y0 and the region dummies to the respondents-only regression solve the problem?",
          answers: [
            "Only partly: y0 captures some of the earning power that drove attrition, but not the part a survey never measures, so the estimate stays biased by an unknown amount",
            "Yes, since controlling for baseline earnings makes the respondents comparable",
            "No, it makes the bias worse, because y0 is affected by the program",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Baseline earnings measure earning power with error. Here the adjusted respondents-only estimate is 1.44, still well below 2.",
            "y0 was measured before the program began, so the program cannot have affected it; it is a legitimate control, only an incomplete one.",
          ],
          feedback:
            "Adjusting for baseline covariates helps only to the extent that they capture what drives response. The bias that remains is unknown in size, and this is why attrition calls for bounds rather than an adjusted point estimate presented as if the problem were solved.",
        },
        hints: [
          "The condition if respond keeps the rows where respond is 1.",
          "Compare the result with the full-sample difference in means from part a, 2.14.",
          "regress y1 treat if respond, vce(robust)\nscalar b_naive = _b[treat]",
        ],
        solution: `regress y1 treat if respond, vce(robust)
scalar b_naive = _b[treat]`,
        explanation:
          "Among respondents the program appears to raise earnings by 1.28, against 2.14 in the full sample and 2 in truth. Nothing about the program changed; the people being compared did. An analyst who sees only the survey would report an effect a third too small and could not tell from the respondents alone that anything was wrong.",
      },
      {
        id: "d",
        title: "Lee bounds",
        prompt:
          "Lee bounds assume the program only ever makes people more likely to answer, never less. Then the treated respondents include all the people who would have answered as controls plus an extra share, (q_t - q_c)/q_t, who would not. Store that share in ptrim. Trimming that share from the top of the treated respondents' earnings gives the lowest effect consistent with the data, lee_lo; trimming it from the bottom gives the highest, lee_hi. The starter computes the cut points; finish the upper bound.",
        predict: {
          kind: "choice",
          prompt:
            "Will the interval from lee_lo to lee_hi contain the true effect of 2?",
          answers: [
            "Yes, but the interval will be wide",
            "Yes, and it will be narrow, since the bounds use all the data",
            "No, because the bounds start from the biased respondents-only data",
          ],
          correct: 0,
          reveal:
            "The bounds run from -0.44 to 3.00 and contain 2. They are wide because 17 percent of the treated respondents have to be trimmed, and the data cannot say which 17 percent.",
        },
        checks: [
          {
            id: "ptrim",
            label: "ptrim is the share to trim",
            kind: "value",
            expr: "scalar(ptrim)",
            message:
              "The extra respondents are q_t - q_c, as a share of the treated respondents: ptrim = (q_t - q_c)/q_t.",
          },
          {
            id: "lo",
            label: "lee_lo trims the top",
            kind: "value",
            expr: "scalar(lee_lo)",
            message:
              "The lower bound keeps the treated respondents at or below hi_cut, the upper cut point, and subtracts the control mean.",
          },
          {
            id: "hi",
            label: "lee_hi trims the bottom",
            kind: "value",
            expr: "scalar(lee_hi)",
            message:
              "The upper bound keeps the treated respondents at or above lo_cut and subtracts the control mean.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "How should the pilot's report state its finding about earnings?",
          answers: [
            "Report the bounds: the response gap leaves the effect on earnings anywhere from slightly negative to about $300 a month, and the next survey must reduce attrition, for example by tracking people as hard in the control group as in the treated one",
            "Report 1.28 with a note that attrition may cause some bias",
            "Report the midpoint of the bounds, 1.28, as the corrected estimate",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "A footnote does not tell the reader that the true effect could be twice as large as the estimate, or zero. Bounds put that uncertainty in the headline, where it belongs.",
            "The midpoint is an arithmetic coincidence here, not an estimate: the bounds say every value in between is consistent with the data, and no value in between is more likely than another.",
          ],
          feedback:
            "Lee bounds need no model of why people dropped out, only that the program never made anyone less likely to answer. Their width is the honest price of the attrition, and narrowing them requires better follow-up or covariates that predict response within strata, not a better estimator.",
        },
        hints: [
          "The share to trim compares the two response rates: (q_t - q_c)/q_t.",
          "lo_cut is the ptrim-th percentile and hi_cut the (1 - ptrim)-th; the upper bound keeps the treated respondents at or above lo_cut.",
          "scalar ptrim = (q_t - q_c)/q_t\n... \nsummarize y1 if treat == 1 & respond & y1 >= lo_cut\nscalar lee_hi = r(mean) - m_c",
        ],
        solution: `summarize respond if treat == 1
scalar q_t = r(mean)
summarize respond if treat == 0
scalar q_c = r(mean)
scalar ptrim = (q_t - q_c)/q_t
summarize y1 if treat == 0 & respond
scalar m_c = r(mean)
_pctile y1 if treat == 1 & respond, p(\`=100*ptrim' \`=100*(1 - ptrim)')
scalar lo_cut = r(r1)
scalar hi_cut = r(r2)
summarize y1 if treat == 1 & respond & y1 <= hi_cut
scalar lee_lo = r(mean) - m_c
summarize y1 if treat == 1 & respond & y1 >= lo_cut
scalar lee_hi = r(mean) - m_c`,
        explanation:
          "The share to trim is 0.169, and the bounds are -0.44 and 3.00. The lower bound supposes that the extra treated respondents were the highest earners, the upper that they were the lowest; the truth, 2, lies in between, and the respondents-only estimate of 1.28 is only one point in a wide range. These are bounds on the effect among people who would answer either way, which here is the same 2, since the effect is the same for everyone.",
      },
    ],
    takeaway:
      "In a randomized trial, adjust for the strata and the baseline outcome to buy precision, and check response rates by arm before reading any estimate from a follow-up survey. When attrition differs by arm, respondents are no longer a randomized comparison: report bounds, and fix the follow-up.",
  },
  {
    id: "policy-bad-controls",
    set: "policy",
    title: "Job training and wages: controlling for what the program changed",
    level: "Intermediate",
    minutes: 35,
    dataset: "study",
    skills: [
      "pre-treatment and post-treatment controls",
      "mediators",
      "collider bias",
      "precision controls",
      "total and direct effects",
    ],
    brief: [
      "A city randomized a training course among 1,000 unemployed adults. A year later it recorded each person's hourly wage, in dollars, and whether they held a skilled job. The course raises wages in two ways: directly, by $1 an hour, and by moving some people into skilled jobs, which pay $3 more. Motivation, which no survey measures, raises wages and makes a skilled job more likely. w0 is each person's wage before the course.",
      "The data are simulated, so each person's wage with and without the course, wage1 and wage0, is in memory, and te is the difference. Real data would show only wage. A reviewer has asked why the analysis does not control for occupation, and you will find out what that control does.",
      "The seed is fixed in the starter so that your draws equal the worked solution's. Run your do-file, then check each part.",
    ],
    starter: `* A randomized training course, and a control the program itself changed
* Synthetic data. The seed is fixed so your draws match the worked solution.
${TRAINING_SETUP}

* Part a: the true average effect and the randomized comparison
summarize te
scalar ate = ____
regress wage treat, vce(robust)
scalar b_none = _b[treat]

* Part b: a control measured before the course
regress wage treat ____, vce(robust)
scalar b_w0 = _b[treat]
scalar se_w0 = _se[treat]

* Part c: a control measured after the course
regress wage treat ____, vce(robust)
scalar b_med = _b[treat]
summarize motive if skilled == 1 & treat == 1
scalar mot_t = r(mean)
summarize motive if skilled == 1 & treat == ____
scalar mot_c = r(mean)
`,
    parts: [
      {
        id: "a",
        title: "The true average effect and the randomized comparison",
        prompt:
          "Store the mean of te, the average effect of the course in this simulated population, in ate. Then regress wage on treat with robust standard errors and store the coefficient in b_none.",
        predict: {
          kind: "choice",
          prompt:
            "The course adds $1 directly and $3 for everyone it moves into a skilled job. What is its average effect on wages?",
          answers: [
            "More than $1, because part of the effect works through the skilled jobs",
            "Exactly $1, the direct effect",
            "$4, the direct effect plus the skilled premium",
          ],
          correct: 0,
          reveal:
            "The average effect is $1.78: the direct $1 plus $3 times the 26 percent of people whom the course moves into a skilled job. The randomized comparison estimates $1.86.",
        },
        checks: [
          {
            id: "ate",
            label: "ate is the mean effect",
            kind: "value",
            expr: "scalar(ate)",
            message: "Summarize te and store r(mean) in ate.",
          },
          {
            id: "none",
            label: "b_none is the randomized comparison",
            kind: "value",
            expr: "scalar(b_none)",
            message:
              "Regress wage on treat alone, with vce(robust), and store _b[treat] in b_none.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Which effect does the regression of wage on treat estimate?",
          answers: [
            "The total effect of offering the course, through every channel including the skilled jobs",
            "The direct effect, holding the job fixed",
            "Neither, because motivation is omitted",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Nothing in this regression holds the job fixed. The course changed who holds a skilled job, and the comparison includes that change.",
            "Randomization makes motivation independent of treat, so leaving it out does not bias this comparison.",
          ],
          feedback:
            "Randomization makes the treated and control groups alike in motivation and everything else, so their difference in wages is the total effect of the course. For a policy decision about funding the course, the total effect is usually the number that matters.",
        },
        hints: [
          "te is wage1 - wage0 for each person; its mean is the average effect.",
          "The comparison is a regression of wage on treat with no other regressors.",
          "summarize te\nscalar ate = r(mean)\nregress wage treat, vce(robust)\nscalar b_none = _b[treat]",
        ],
        solution: `${TRAINING_SETUP}
summarize te
scalar ate = r(mean)
regress wage treat, vce(robust)
scalar b_none = _b[treat]`,
        explanation:
          "The average effect is $1.78 and the estimate $1.86, with a standard error of 0.23. The course moves 26 percent of people into skilled jobs, so 0.26 × 3 = $0.78 of the effect runs through jobs and $1 is direct.",
      },
      {
        id: "b",
        title: "A control measured before the course",
        prompt:
          "Add w0, the wage before the course, to the regression. Store the coefficient on treat in b_w0 and its standard error in se_w0.",
        checks: [
          {
            id: "bw0",
            label: "b_w0 adds the baseline wage",
            kind: "value",
            expr: "scalar(b_w0)",
            message:
              "Regress wage on treat and w0 with vce(robust) and store _b[treat] in b_w0.",
          },
          {
            id: "sew0",
            label: "se_w0 is its standard error",
            kind: "value",
            expr: "scalar(se_w0)",
            message: "Store _se[treat] from the same regression in se_w0.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Why is w0 a safe control here?",
          answers: [
            "It was measured before assignment, so the course cannot have changed it; it only absorbs variation in wages and sharpens the estimate",
            "It is safe because it is correlated with motivation",
            "It is safe because it is not significant",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Its correlation with motivation is why it improves precision, not why it is safe. A post-course variable correlated with motivation is the danger in part c.",
            "Its coefficient is large and significant, and that does not matter: what makes a control safe is that it was fixed before treatment.",
          ],
          feedback:
            "A covariate measured before random assignment cannot be affected by treatment, so adding it leaves the estimand unchanged and, when it predicts the outcome, reduces the standard error. Here the estimate moves to $1.78 and the standard error falls from 0.23 to 0.19.",
        },
        hints: [
          "Add w0 after treat in the regression.",
          "Store _se[treat] straight after the regression.",
          "regress wage treat w0, vce(robust)\nscalar b_w0 = _b[treat]\nscalar se_w0 = _se[treat]",
        ],
        solution: `regress wage treat w0, vce(robust)
scalar b_w0 = _b[treat]
scalar se_w0 = _se[treat]`,
        explanation:
          "With the baseline wage, the estimate is $1.78, equal to the true average effect to the cent in this draw, and the standard error is 0.19. A good control in an experiment changes precision and leaves the target alone.",
      },
      {
        id: "c",
        title: "A control measured after the course",
        prompt:
          "Now do what the reviewer asked: regress wage on treat and skilled, and store the coefficient on treat in b_med. Then compare the motivation of skilled workers in the two arms: store the mean of motive among skilled treated workers in mot_t and among skilled controls in mot_c.",
        predict: {
          kind: "choice",
          prompt:
            "Holding the job fixed should leave the direct effect of the course, $1. Where will the estimate land?",
          answers: ["Well below $1", "Close to $1", "Close to $1.78"],
          correct: 0,
          reveal:
            "It is $0.44, less than half the direct effect. Holding the job fixed compares skilled trainees with skilled controls, and the skilled controls are the more motivated group.",
        },
        checks: [
          {
            id: "med",
            label: "b_med holds the job fixed",
            kind: "value",
            expr: "scalar(b_med)",
            message:
              "Regress wage on treat and skilled, with vce(robust), and store _b[treat] in b_med.",
          },
          {
            id: "mott",
            label: "mot_t is the skilled trainees' motivation",
            kind: "value",
            expr: "scalar(mot_t)",
            message:
              "Summarize motive if skilled == 1 & treat == 1 and store r(mean) in mot_t.",
          },
          {
            id: "motc",
            label: "mot_c is the skilled controls' motivation",
            kind: "value",
            expr: "scalar(mot_c)",
            message:
              "Summarize motive if skilled == 1 & treat == 0 and store r(mean) in mot_c.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Why are the skilled controls more motivated than the skilled trainees?",
          answers: [
            "A control needed high motivation to reach a skilled job without help, while the course got some less motivated trainees there; conditioning on the job selects on motivation differently in each arm",
            "The randomization was unlucky and put more motivated people in the control group",
            "Motivated people were more likely to refuse the course",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Across everyone, motivation is balanced by randomization. The imbalance appears only after you select the skilled workers, which is what controlling for skilled does.",
            "Everyone assigned to the course took it in this simulation; the imbalance comes from conditioning on an outcome of the course.",
          ],
          feedback:
            "The job is a collider: both the course and motivation cause it, so comparing people with the same job makes the course and motivation negatively related among them. The estimate then mixes the direct effect with a motivation gap of 0.27 standard deviations, worth about $0.54 in wages. A variable the treatment changed cannot be held fixed without undoing the randomization.",
        },
        hints: [
          "Add skilled to the regression of wage on treat.",
          "Compare the mean of motive among people with skilled == 1, separately for treat == 1 and treat == 0.",
          "regress wage treat skilled, vce(robust)\nscalar b_med = _b[treat]\nsummarize motive if skilled == 1 & treat == 1\nscalar mot_t = r(mean)\nsummarize motive if skilled == 1 & treat == 0\nscalar mot_c = r(mean)",
        ],
        solution: `regress wage treat skilled, vce(robust)
scalar b_med = _b[treat]
summarize motive if skilled == 1 & treat == 1
scalar mot_t = r(mean)
summarize motive if skilled == 1 & treat == 0
scalar mot_c = r(mean)`,
        explanation:
          "Controlling for the job gives $0.44, which is neither the total effect of $1.78 nor the direct effect of $1. Skilled controls have a mean motivation of 0.75 and skilled trainees 0.48, so the comparison within skilled jobs pits trainees against a more motivated group. Answering the reviewer means explaining that occupation is an outcome of the course: the total effect is what the experiment identifies, and a direct effect needs a separate design or a model of how people reach skilled jobs.",
      },
    ],
    takeaway:
      "In an experiment, control for variables fixed before assignment, which buy precision, and never for variables the treatment could change. A post-treatment control removes part of the effect, and when an unmeasured trait also drives it, as motivation drives the job here, it biases even the direct effect it was meant to isolate.",
  },
  {
    id: "policy-staggered-did",
    set: "policy",
    title:
      "Staggered adoption: when two-way fixed effects compares the treated with the treated",
    level: "Advanced",
    minutes: 45,
    dataset: "study",
    skills: [
      "staggered difference-in-differences",
      "two-way fixed effects",
      "effects that grow over time",
      "forbidden comparisons",
      "the imputation estimator",
    ],
    brief: [
      "Sixty counties are observed for ten years. Twenty adopted a policy in year 4, twenty in year 7, and twenty never did. The policy's effect grows the longer it has been in place: 1 in the year of adoption, 2 the year after, and so on. Each county has its own level, a, and all counties share a trend of 0.5 a year.",
      "The data are simulated, so te holds each county-year's true effect, and the average over treated county-years is the target. You will see the standard regression with county and year dummies miss it, find the comparison responsible, and then build an estimator that never makes that comparison.",
      "The seed is fixed in the starter so that your draws equal the worked solution's. Run your do-file, then check each part.",
    ],
    starter: `* Staggered adoption in 60 counties over 10 years
* Synthetic data. The seed is fixed so your draws match the worked solution.
${STAGGER_SETUP}

* Part a: the target and the two-way fixed-effects estimate
summarize te if D
scalar att = r(mean)
regress y D i.county i.____, vce(cluster county)
scalar b_twfe = _b[D]

* Part b: the same regression when the effect does not grow
generate yc = y - te + ____*D
regress yc D i.county i.year, vce(cluster county)
scalar b_const = _b[D]

* Part c: the late adopters against the early adopters
generate byte late_post = adopt == 7 & year >= 7
regress y late_post i.county i.year if adopt > 0 & year >= ____, vce(cluster county)
scalar b_forbid = _b[late_post]

* Part d: impute each treated county's outcome without the policy
regress y i.county i.year if ____
predict y0hat
generate tau = y - y0hat
summarize tau if D
scalar b_imp = r(mean)
`,
    parts: [
      {
        id: "a",
        title: "The target and the two-way fixed-effects estimate",
        prompt:
          "Store the average true effect over treated county-years in att. Then regress y on D with county and year dummies, clustering by county, and store the coefficient on D in b_twfe.",
        predict: {
          kind: "choice",
          prompt:
            "The regression has a dummy for every county and every year, and the policy was never assigned on anything but timing. How will its coefficient compare with the average effect of 3.45?",
          answers: [
            "Clearly below it",
            "Close to it, within sampling error",
            "Clearly above it",
          ],
          correct: 0,
          reveal:
            "It is 2.24 with a standard error of 0.27, so its 95 percent interval excludes the average effect of 3.45. Nothing is omitted and there is no confounding: the miss comes from the regression's own comparisons.",
        },
        checks: [
          {
            id: "att",
            label: "att is the average effect on the treated",
            kind: "value",
            expr: "scalar(att)",
            message: "Summarize te if D and store r(mean) in att.",
          },
          {
            id: "twfe",
            label: "b_twfe has county and year dummies",
            kind: "value",
            expr: "scalar(b_twfe)",
            message:
              "Regress y on D, i.county and i.year with vce(cluster county) and store _b[D] in b_twfe.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "Work out the target by hand: early adopters are treated for 7 years with effects 1 to 7, late adopters for 4 years with effects 1 to 4, and the groups are the same size. What is the average effect over all treated county-years, to two decimals?",
          expr: "scalar(att)",
          decimals: 2,
          mistakes: [
            {
              value: 3.25,
              message:
                "That averages the two groups' mean effects, 4 and 2.5, equally. Early adopters contribute 7 treated years each and late adopters 4, so weight by years.",
            },
          ],
          feedback:
            "(7 × 4 + 4 × 2.5)/11 = 38/11 = 3.45. It is the average over treated county-years, the most common target in this literature, though a policy brief may prefer an effect a given number of years after adoption.",
        },
        hints: [
          "D is 1 in a county's adoption year and every year after.",
          "The year dummies are i.year.",
          "summarize te if D\nscalar att = r(mean)\nregress y D i.county i.year, vce(cluster county)\nscalar b_twfe = _b[D]",
        ],
        solution: `${STAGGER_SETUP}
summarize te if D
scalar att = r(mean)
regress y D i.county i.year, vce(cluster county)
scalar b_twfe = _b[D]`,
        explanation:
          "The target is 3.45 and the regression gives 2.24. Two-way fixed effects reports a weighted average of every two-by-two comparison in the data, including comparisons that use already-treated counties as controls. When effects are the same everywhere that does no harm; when they grow, it does.",
      },
      {
        id: "b",
        title: "The same regression when the effect does not grow",
        prompt:
          "Build yc, the outcome the counties would have had if the policy's effect were a constant 2 in every treated year: remove te from y and add 2 times D. Run the same regression on yc and store the coefficient in b_const.",
        predict: {
          kind: "choice",
          prompt:
            "Same counties, same timing, same noise, but now a constant effect of 2. Where will the coefficient land?",
          answers: ["Close to 2", "Clearly below 2", "Clearly above 2"],
          correct: 0,
          reveal:
            "It is 1.97. With a constant effect the two-way regression works, which shows that the problem in part a came from the effect changing over time.",
        },
        checks: [
          {
            id: "const",
            label: "b_const uses the constant-effect outcome",
            kind: "value",
            expr: "scalar(b_const)",
            message:
              "generate yc = y - te + 2*D, then regress yc D i.county i.year with vce(cluster county) and store _b[D].",
          },
        ],
        question: {
          kind: "choice",
          prompt: "What does the contrast between parts a and b establish?",
          answers: [
            "Staggered timing alone is harmless; the bias needs effects that differ across cohorts or change with time since adoption",
            "Two-way fixed effects is biased whenever adoption is staggered",
            "The counties in part a violated parallel trends",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Part b has exactly the same staggered timing and recovers 2. Timing becomes a problem only together with heterogeneous effects.",
            "Untreated outcomes follow the same trend in every county in both parts; parallel trends holds by construction.",
          ],
          feedback:
            "This is the result of Goodman-Bacon (2021) and de Chaisemartin and D'Haultfœuille (2020): the two-way estimate is a weighted average of comparisons, some of which use treated counties as controls. Those comparisons are fine if the controls' effects are constant, and wrong when they are still growing.",
        },
        hints: [
          "te is the grown effect; subtracting it gives the outcome without the policy, and adding 2*D gives a constant effect of 2.",
          "Keep the same regression as part a, with yc as the outcome.",
          "generate yc = y - te + 2*D\nregress yc D i.county i.year, vce(cluster county)\nscalar b_const = _b[D]",
        ],
        solution: `generate yc = y - te + 2*D
regress yc D i.county i.year, vce(cluster county)
scalar b_const = _b[D]`,
        explanation:
          "The constant-effect version gives 1.97 for a true 2. Only the pattern of effects changed between the two regressions, so it is the growth of the effect, combined with staggered timing, that pulled part a's estimate down by more than a full point.",
      },
      {
        id: "c",
        title: "The late adopters against the early adopters",
        prompt:
          "Isolate one comparison the two-way regression makes. Keep the adopting counties from year 4 on, when the early adopters are already treated, and estimate a difference in differences for the late adopters' switch in year 7 with the early adopters as controls. Store the coefficient on late_post in b_forbid.",
        predict: {
          kind: "choice",
          prompt:
            "The late adopters gain 1, 2, 3 and 4 in years 7 to 10. What will this comparison estimate?",
          answers: [
            "A negative effect",
            "About 2.5, the late adopters' average effect",
            "About 3.45",
          ],
          correct: 0,
          reveal:
            "It is -1.04. The early adopters, serving as controls, are still gaining from their own policy, whose effect rises from an average of 2 in years 4 to 6 to 5.5 in years 7 to 10. The comparison subtracts that rise of 3.5 from the late adopters' 2.5.",
        },
        checks: [
          {
            id: "forbid",
            label: "b_forbid compares late with early adopters",
            kind: "value",
            expr: "scalar(b_forbid)",
            message:
              "Restrict to adopt > 0 & year >= 4 and regress y on late_post with county and year dummies, clustered by county.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "Using only the true effects, what should this comparison estimate? Take the late adopters' average effect in years 7 to 10 and subtract the change in the early adopters' average effect between years 4 to 6 and years 7 to 10.",
          expr: "2.5 - (5.5 - 2)",
          decimals: 1,
          mistakes: [
            {
              value: 2.5,
              message:
                "That is the late adopters' own effect. The early adopters are the controls here, and their effect keeps changing; subtract that change.",
            },
          ],
          feedback:
            "2.5 - 3.5 = -1.0, and the estimate is -1.04. A comparison that uses already-treated units as controls treats the growth of their effect as if it were the trend the late adopters would have followed. These are the forbidden comparisons, and when they carry weight, the two-way estimate can even take the wrong sign.",
        },
        hints: [
          "From year 4 on, the only adopting counties untreated are the late ones, before year 7.",
          "late_post is 1 for late adopters in year 7 and after; restrict with if adopt > 0 & year >= 4.",
          "generate byte late_post = adopt == 7 & year >= 7\nregress y late_post i.county i.year if adopt > 0 & year >= 4, vce(cluster county)\nscalar b_forbid = _b[late_post]",
        ],
        solution: `generate byte late_post = adopt == 7 & year >= 7
regress y late_post i.county i.year if adopt > 0 & year >= 4, vce(cluster county)
scalar b_forbid = _b[late_post]`,
        explanation:
          "A policy that helps the late adopters by 2.5 on average appears to hurt them by 1.04 when the early adopters are the comparison. The two-way regression in part a includes this comparison among its building blocks, alongside clean comparisons with the never-treated, which is why its estimate fell below every true effect a long-treated county experiences.",
      },
      {
        id: "d",
        title: "Impute each treated county's outcome without the policy",
        prompt:
          "Fit county and year effects on the untreated county-years only, D == 0, which include the never-treated and the adopters' years before adoption. Predict y0hat for every row, take tau = y - y0hat, and store its mean over treated county-years in b_imp.",
        predict: {
          kind: "number",
          prompt:
            "The target is 3.45. What will the imputation estimator give?",
          expr: "scalar(b_imp)",
          decimals: 2,
          reveal:
            "It gives 3.41. Each treated county-year is compared only with what the untreated data predict for that county in that year, so no treated observation ever serves as a control.",
        },
        checks: [
          {
            id: "n",
            label: "The model is fit on the 380 untreated county-years",
            kind: "value",
            expr: "e(N)",
            equals: 380,
            message:
              "Fit regress y i.county i.year if D == 0: the never-treated and the adopters before adoption.",
          },
          {
            id: "imp",
            label: "b_imp is the mean imputed effect",
            kind: "value",
            expr: "scalar(b_imp)",
            message:
              "After the regression on untreated rows, predict y0hat, generate tau = y - y0hat, and store the mean of tau if D in b_imp.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "What lets the regression fit on untreated rows predict a treated county's outcome in a treated year?",
          answers: [
            "Every county has untreated years that pin down its own effect, and every year has untreated counties that pin down the year effect, so both pieces of the prediction are estimated without treated data",
            "The prediction extrapolates the treated county's pre-period trend",
            "It uses the treated rows' outcomes, which were excluded only from the standard errors",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The model has a level for each county and a shared effect for each year, not a county trend. The year effects come from the untreated counties.",
            "The treated rows are excluded from the fit entirely; their outcomes enter only through tau, after the prediction.",
          ],
          feedback:
            "This is the imputation estimator of Borusyak, Jaravel and Spiess (2024), close cousin of the cohort-by-cohort estimators of Callaway and Sant'Anna and of Sun and Abraham. Each requires never-treated or not-yet-treated units to estimate the year effects, and each makes parallel trends the only assumption, without the additional one that effects are constant.",
        },
        hints: [
          "Fit the model on the rows with D == 0 only; predict then fills y0hat on every row.",
          "tau is the observed outcome minus the imputed untreated outcome; average it over D == 1.",
          "regress y i.county i.year if D == 0\npredict y0hat\ngenerate tau = y - y0hat\nsummarize tau if D\nscalar b_imp = r(mean)",
        ],
        solution: `regress y i.county i.year if D == 0
predict y0hat
generate tau = y - y0hat
summarize tau if D
scalar b_imp = r(mean)`,
        explanation:
          "The imputed average is 3.41 against a target of 3.45. Averaging tau within each year since adoption would give an event study free of contamination, and standard errors would come from a bootstrap over counties or the estimator's own variance formula. The lesson for a policy evaluation with staggered timing is to report an estimator that compares treated units only with untreated ones, and to say which.",
      },
    ],
    takeaway:
      "With staggered adoption and effects that change over time, the two-way fixed-effects coefficient mixes clean comparisons with forbidden ones that use already-treated units as controls, and can land far from any average effect. Compare treated units only with never-treated or not-yet-treated ones, for example by imputing each treated unit's untreated outcome.",
  },
  {
    id: "policy-one-treated-state",
    set: "policy",
    title:
      "One state changes its policy: placebo states and a randomization p-value",
    level: "Advanced",
    minutes: 40,
    dataset: "study",
    skills: [
      "difference-in-differences with one treated unit",
      "clustered standard errors with few treated clusters",
      "placebo-in-space tests",
      "randomization inference",
      "serially correlated shocks",
    ],
    brief: [
      "In year 7 one state of twenty changed its policy, and the outcome is observed for twelve years in every state. Each state has its own level and every state shares a trend, but each state's yearly shocks persist: a good year tends to be followed by another, with an autocorrelation of 0.7.",
      "The data are simulated, and the policy's effect is 1.5. You will estimate it the standard way, see how confident the clustered standard errors are, and then ask a sharper question: how unusual is this state's change, compared with what you would have found had the policy been in any other state?",
      "The seed is fixed in the starter so that your draws equal the worked solution's. Run your do-file, then check each part.",
    ],
    starter: `* One treated state among twenty
* Synthetic data. The seed is fixed so your draws match the worked solution.
${ONE_STATE_SETUP}

* Part a: difference-in-differences with clustered errors
regress y D i.state i.year, vce(cluster ____)
scalar b_did = _b[D]
scalar p_cl = 2*ttail(e(df_r), abs(_b[D]/_se[D]))

* Part b: give the policy to each state in turn
generate double pl = .
generate double p_pl = .
forvalues s = 1/20 {
    quietly generate byte Dp = state == ____ & year >= 7
    quietly regress y Dp i.state i.year, vce(cluster state)
    quietly replace pl = _b[Dp] in \`s'
    quietly replace p_pl = 2*ttail(e(df_r), abs(_b[Dp]/_se[Dp])) in \`s'
    drop Dp
}
count if abs(pl) >= ____ & pl < .
scalar p_ri = r(N)/20

* Part c: how many placebo states look significant?
count if p_pl < 0.05 & inrange(_n, ____, 20)
scalar n_false = r(N)
`,
    parts: [
      {
        id: "a",
        title: "Difference-in-differences with clustered errors",
        prompt:
          "Regress y on D with state and year dummies, clustering by state. Store the coefficient in b_did and its two-sided p-value in p_cl.",
        predict: {
          kind: "choice",
          prompt:
            "The estimate will be near the true 1.5. How small will the clustered p-value be?",
          answers: [
            "Tiny, far below 0.01",
            "Around 0.05",
            "Well above 0.1, because only one state is treated",
          ],
          correct: 0,
          reveal:
            "The estimate is 1.29 and the clustered p-value 0.00004. By the usual reading, the effect is established beyond reasonable doubt.",
        },
        checks: [
          {
            id: "did",
            label: "b_did is the difference-in-differences estimate",
            kind: "value",
            expr: "scalar(b_did)",
            message:
              "Regress y on D with i.state and i.year, vce(cluster state), and store _b[D] in b_did.",
          },
          {
            id: "pcl",
            label: "p_cl is its clustered p-value",
            kind: "value",
            expr: "scalar(p_cl)",
            message:
              "Compute 2*ttail(e(df_r), abs(_b[D]/_se[D])) straight after the regression.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "What does the clustered standard error need that this design cannot supply?",
          answers: [
            "Many treated clusters: it estimates the variance of the effect from the treated units' residuals, and here that information comes from one state",
            "Many years per state",
            "Equal numbers of treated and untreated states before the policy",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "More years help with the serial correlation, but the standard error's weakness here is in the cross-section: one treated state.",
            "Before the policy no state is treated, so this cannot be the requirement. What matters is how many units ever receive the policy.",
          ],
          feedback:
            "Cluster-robust variance estimators are consistent as the number of clusters grows, and the relevant count is the number of treated clusters. With one, the treated state's contribution to the variance comes from a single state's residuals, which the state dummies and the policy dummy have nearly zeroed out. The standard error is then far too small (Conley and Taber 2011; MacKinnon and Webb 2017).",
        },
        hints: [
          "The dummies are i.state and i.year; the cluster variable is the unit of assignment.",
          "The p-value uses the t distribution with e(df_r) degrees of freedom.",
          "regress y D i.state i.year, vce(cluster state)\nscalar b_did = _b[D]\nscalar p_cl = 2*ttail(e(df_r), abs(_b[D]/_se[D]))",
        ],
        solution: `${ONE_STATE_SETUP}
regress y D i.state i.year, vce(cluster state)
scalar b_did = _b[D]
scalar p_cl = 2*ttail(e(df_r), abs(_b[D]/_se[D]))`,
        explanation:
          "The estimate, 1.29, is close to the truth of 1.5, and the clustered p-value is 0.00004. The estimate is not the problem. The p-value claims that a change this large would almost never arise by chance, and part b checks that claim against the other nineteen states.",
      },
      {
        id: "b",
        title: "Give the policy to each state in turn",
        prompt:
          "For each state s from 1 to 20, pretend s was the state that changed policy in year 7, estimate the same regression, and store the estimate in row s of pl. Then store in p_ri the share of states whose placebo estimate is at least as large in absolute value as the real one. State 1, the real one, is among the twenty and counts itself.",
        predict: {
          kind: "number",
          prompt:
            "If the policy did nothing, the real state's estimate would be just one of twenty equally likely draws. What share of the twenty states will show a change at least as large as state 1's?",
          expr: "scalar(p_ri)",
          decimals: 2,
          reveal:
            "Five states do, state 1 and four placebo states, so the randomization p-value is 5/20 = 0.25. A change as large as the real one is common among states where nothing happened.",
        },
        checks: [
          {
            id: "filled",
            label: "pl holds twenty placebo estimates",
            kind: "count",
            if: "pl < .",
            equals: 20,
            message:
              "Inside the loop, the placebo dummy is state == `s' & year >= 7, and replace pl = _b[Dp] in `s' fills row s.",
          },
          {
            id: "pri",
            label: "p_ri is the share at least as extreme",
            kind: "value",
            expr: "scalar(p_ri)",
            message:
              "count if abs(pl) >= abs(b_did) & pl < ., then divide by 20.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Why are pl and p_pl generated as double?",
          answers: [
            "So that state 1's stored estimate equals b_did exactly; in float storage it is rounded down slightly and fails the comparison abs(pl) >= abs(b_did), so the real state would not count itself",
            "Because doubles take less memory than floats",
            "Because regress refuses to store results in a float variable",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "A double takes twice the memory of a float. The reason is precision.",
            "replace accepts any numeric type; a float variable would quietly store a rounded estimate, which is the danger.",
          ],
          feedback:
            "Scalars hold double precision, and generate makes float variables by default. Comparing a float copy with the double it came from is a classic way to get a count wrong by one, which here would turn 0.25 into 0.20.",
        },
        hints: [
          "The loop variable is `s', so the placebo dummy is state == `s' & year >= 7.",
          "The real estimate is b_did; compare absolute values for a two-sided test.",
          "quietly generate byte Dp = state == `s' & year >= 7\n...\ncount if abs(pl) >= abs(b_did) & pl < .\nscalar p_ri = r(N)/20",
        ],
        solution: `generate double pl = .
generate double p_pl = .
forvalues s = 1/20 {
    quietly generate byte Dp = state == \`s' & year >= 7
    quietly regress y Dp i.state i.year, vce(cluster state)
    quietly replace pl = _b[Dp] in \`s'
    quietly replace p_pl = 2*ttail(e(df_r), abs(_b[Dp]/_se[Dp])) in \`s'
    drop Dp
}
count if abs(pl) >= abs(b_did) & pl < .
scalar p_ri = r(N)/20`,
        explanation:
          "Four placebo states, 2, 9, 10 and 15, changed by more than state 1 did, with placebo estimates from -2.26 to 1.75. Persistent shocks make a six-year shift in one state's average common even without any policy. The randomization p-value of 0.25 asks the question a reader cares about, whether this state's change stands out from the changes in comparable states, and its answer is no.",
      },
      {
        id: "c",
        title: "How many placebo states look significant",
        prompt:
          "Count the placebo states, rows 2 to 20, whose clustered p-value is below 0.05, and store the count in n_false.",
        predict: {
          kind: "number",
          prompt:
            "None of states 2 to 20 had a policy. With a valid 5 percent test, about 1 of the 19 would reject. How many will the clustered test call significant?",
          expr: "scalar(n_false)",
          decimals: 0,
          tolerance: 2,
          reveal:
            "Eleven of the nineteen. A test that finds a policy effect in more than half of the states that had no policy cannot support the claim in part a.",
        },
        checks: [
          {
            id: "nfalse",
            label: "n_false counts significant placebo states",
            kind: "value",
            expr: "scalar(n_false)",
            message:
              "count if p_pl < 0.05 & inrange(_n, 2, 20) leaves out state 1, the real one.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "How should the evaluation report the result?",
          answers: [
            "Report the estimate of 1.29 with the placebo distribution: four of nineteen untreated states changed by more, so the data cannot distinguish this policy's effect from the usual movement of a state's outcome",
            "Report the clustered p-value, since clustering by state is the standard correction",
            "Drop the inference and report the estimate alone, since one treated state allows no test",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The clustered test rejects in 11 of 19 states where nothing happened. A standard correction that fails its own placebo check is not a correction here.",
            "Randomization inference is a test, and an informative one: it says the change is not unusual. Reporting the estimate alone would leave the reader to guess.",
          ],
          feedback:
            "With one treated unit, the placebo distribution is the most honest summary of uncertainty: a figure of the twenty estimates with the real one marked tells the reader everything. Synthetic control methods build on the same idea and add a better-matched comparison for the treated state, but their inference is also a ranking among placebos.",
        },
        hints: [
          "p_pl holds the clustered p-value from each placebo regression.",
          "Rows 2 to 20 are the states that never had the policy; inrange(_n, 2, 20) keeps them.",
          "count if p_pl < 0.05 & inrange(_n, 2, 20)\nscalar n_false = r(N)",
        ],
        solution: `count if p_pl < 0.05 & inrange(_n, 2, 20)
scalar n_false = r(N)`,
        explanation:
          "Eleven of nineteen placebo states are significant at 5 percent by the clustered test, which is supposed to reject one time in twenty. Serially correlated shocks plus a single treated cluster make the clustered standard error far too small. The smallest randomization p-value possible with twenty states is 1/20 = 0.05, which is a real limit of the design and the honest one.",
      },
    ],
    takeaway:
      "When one or a few units are treated, cluster-robust standard errors are unreliable however the clusters are defined. Assign the policy to each untreated unit in turn, and report where the real estimate falls among the placebo estimates: that ranking is the p-value the design supports.",
  },
  {
    id: "policy-many-outcomes",
    set: "policy",
    title:
      "Eight outcomes from one pilot: false positives, Holm and a summary index",
    level: "Intermediate",
    minutes: 40,
    dataset: "study",
    skills: [
      "multiple hypothesis testing",
      "family-wise error rate",
      "Bonferroni and Holm corrections",
      "standardized summary indices",
      "pre-analysis plans",
    ],
    brief: [
      "A pilot of a family-support program randomized 400 households and measured eight outcomes of child well-being: attendance, reading, behavior reports, sleep and four others, each standardized so that its standard deviation is about 1. The evaluation plan named all eight as the program's primary family of outcomes.",
      "The data are simulated. The program raises every one of the eight by 0.15 standard deviations, a modest effect, and a shared family factor, f, makes the outcomes move together. You will test the outcomes one at a time, correct for testing eight, and then combine them into one index as the plan intended.",
      "The seed is fixed in the starter so that your draws equal the worked solution's. Run your do-file, then check each part.",
    ],
    starter: `* Eight outcomes from one randomized pilot
* Synthetic data. The seed is fixed so your draws match the worked solution.
${OUTCOMES_SETUP}

* Part a: one test per outcome
generate double p = .
forvalues k = 1/8 {
    quietly regress y\`k' treat, vce(robust)
    quietly replace p = 2*ttail(e(df_r), abs(_b[treat]/_se[treat])) in \`k'
}
count if p < ____
scalar n_sig = r(N)

* Part b: Bonferroni and Holm
count if p < 0.05/____
scalar n_bonf = r(N)
sort p
generate byte holm_ok = p < 0.05/(9 - _n) if _n <= 8
generate fails = sum(holm_ok == 0)
count if _n <= 8 & fails == ____
scalar n_holm = r(N)

* Part c: one index for the family
forvalues k = 1/8 {
    quietly summarize y\`k' if treat == ____
    generate z\`k' = (y\`k' - r(mean))/r(sd)
}
egen index = rowmean(z1-z8)
regress index treat, vce(robust)
scalar b_idx = _b[treat]
scalar p_idx = 2*ttail(e(df_r), abs(_b[treat]/_se[treat]))
`,
    parts: [
      {
        id: "a",
        title: "One test per outcome",
        prompt:
          "The loop regresses each outcome on treat and stores its p-value in row k of p. Count the outcomes significant at the 5 percent level and store the count in n_sig.",
        predict: {
          kind: "number",
          prompt:
            "Every outcome truly improves by 0.15 standard deviations, and each test has about 32 percent power at that size. How many of the eight will be significant at 5 percent?",
          expr: "scalar(n_sig)",
          decimals: 0,
          tolerance: 1,
          reveal:
            "Three of the eight, with p-values of 0.005, 0.006 and 0.048. The other five, which improved by just as much, show p-values from 0.06 to 0.94.",
        },
        checks: [
          {
            id: "filled",
            label: "p holds eight p-values",
            kind: "count",
            if: "p < .",
            equals: 8,
            message: "Run the loop as given; it fills rows 1 to 8 of p.",
          },
          {
            id: "nsig",
            label: "n_sig counts the significant outcomes",
            kind: "value",
            expr: "scalar(n_sig)",
            message: "count if p < 0.05, then store r(N) in n_sig.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "Suppose instead the program did nothing, and the eight tests were independent. What is the probability that at least one is significant at 5 percent? Give it to two decimals.",
          expr: "1 - 0.95^8",
          decimals: 2,
          mistakes: [
            {
              value: 0.05,
              message:
                "That is the chance for one test. With eight chances, the probability that at least one rejects is 1 minus the chance that none does.",
            },
            {
              value: 0.4,
              message:
                "0.4 is the expected number of false rejections, 8 × 0.05. The probability of at least one is 1 - 0.95^8.",
            },
          ],
          feedback:
            "1 - 0.95^8 = 0.34. A program that does nothing would show at least one significant outcome in a third of such evaluations, and an evaluation that reports whichever outcomes came out significant reports noise a third of the time. Correlated outcomes lower that figure somewhat, but not to 0.05.",
        },
        hints: [
          "p is filled in rows 1 to 8 and missing elsewhere, so a count of p < 0.05 counts outcomes.",
          "count leaves its count in r(N).",
          "count if p < 0.05\nscalar n_sig = r(N)",
        ],
        solution: `${OUTCOMES_SETUP}
generate double p = .
forvalues k = 1/8 {
    quietly regress y\`k' treat, vce(robust)
    quietly replace p = 2*ttail(e(df_r), abs(_b[treat]/_se[treat])) in \`k'
}
count if p < 0.05
scalar n_sig = r(N)`,
        explanation:
          "Three outcomes pass the 5 percent line and five do not, although all eight improved by the same 0.15. With 32 percent power per test, a pattern like this is what a real, uniform effect looks like; read outcome by outcome, it suggests a program that works for some outcomes and not others, which is a story the data do not support.",
      },
      {
        id: "b",
        title: "Bonferroni and Holm",
        prompt:
          "Bonferroni tests each outcome at 0.05/8. Store the number that pass in n_bonf. Holm sorts the p-values and compares the smallest with 0.05/8, the next with 0.05/7 and so on, stopping at the first failure. The starter marks each comparison and counts failures as it goes; store the number of outcomes before the first failure in n_holm.",
        checks: [
          {
            id: "bonf",
            label: "n_bonf uses 0.05/8",
            kind: "value",
            expr: "scalar(n_bonf)",
            message: "count if p < 0.05/8 and store r(N) in n_bonf.",
          },
          {
            id: "holm",
            label: "n_holm stops at the first failure",
            kind: "value",
            expr: "scalar(n_holm)",
            message:
              "After sort p, fails is the running count of failed comparisons; count the first eight rows where fails == 0.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Holm rejects two outcomes and Bonferroni one. Is Holm cheating?",
          answers: [
            "No: Holm controls the same family-wise error rate at 5 percent and never rejects less than Bonferroni, because after the smallest p-value passes only seven hypotheses remain to protect",
            "Yes: it raises the threshold after each rejection, so its error rate exceeds 5 percent",
            "No, but only because the outcomes are correlated",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Holm's thresholds grow only after a rejection, and the proof that it controls the family-wise error rate needs no assumption beyond Bonferroni's.",
            "Holm needs no assumption about the correlation between tests, just as Bonferroni does not.",
          ],
          feedback:
            "Holm (1979) is uniformly more powerful than Bonferroni with the same guarantee, so there is no reason to prefer Bonferroni except arithmetic convenience. Both protect against any false rejection in the family, which is strict; when an evaluation can tolerate a known share of false discoveries among its rejections, the Benjamini–Hochberg procedure gives more power still.",
        },
        hints: [
          "Bonferroni divides 0.05 by the number of tests in the family.",
          "fails counts the failed comparisons from the smallest p-value up, so fails == 0 marks the rows before the first failure.",
          "count if p < 0.05/8\nscalar n_bonf = r(N)\nsort p\ngenerate byte holm_ok = p < 0.05/(9 - _n) if _n <= 8\ngenerate fails = sum(holm_ok == 0)\ncount if _n <= 8 & fails == 0\nscalar n_holm = r(N)",
        ],
        solution: `count if p < 0.05/8
scalar n_bonf = r(N)
sort p
generate byte holm_ok = p < 0.05/(9 - _n) if _n <= 8
generate fails = sum(holm_ok == 0)
count if _n <= 8 & fails == 0
scalar n_holm = r(N)`,
        explanation:
          "The two smallest p-values are 0.0051 and 0.0065. Bonferroni requires 0.00625 of both, so only the first passes. Holm compares the second with 0.05/7 = 0.0071, so it passes too, and the third, 0.048, fails against 0.05/6. The corrections are honest about the eight chances, and here they leave a modest, real program with one or two significant outcomes out of eight.",
      },
      {
        id: "c",
        title: "One index for the family",
        prompt:
          "Standardize each outcome by the control group's mean and standard deviation, average the eight standardized outcomes into index, and regress index on treat with robust standard errors. Store the coefficient in b_idx and its p-value in p_idx.",
        predict: {
          kind: "choice",
          prompt: "Will the index show a significant effect at 5 percent?",
          answers: [
            "Yes, with a p-value well below 0.05",
            "Only just, with a p-value near 0.05",
            "No, because averaging dilutes the significant outcomes with the insignificant ones",
          ],
          correct: 0,
          reveal:
            "The index rises by 0.136 control standard deviations with a p-value of 0.009, a single test that needs no correction. Averaging eight outcomes averages away much of each one's noise, and the effect, shared by all eight, survives.",
        },
        checks: [
          {
            id: "bidx",
            label: "b_idx is the effect on the index",
            kind: "value",
            expr: "scalar(b_idx)",
            message:
              "Standardize with the control group's mean and sd (summarize if treat == 0), average with egen index = rowmean(z1-z8), and regress index on treat.",
          },
          {
            id: "pidx",
            label: "p_idx is its p-value",
            kind: "value",
            expr: "scalar(p_idx)",
            message:
              "Compute 2*ttail(e(df_r), abs(_b[treat]/_se[treat])) straight after the index regression.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "When is a summary index the right primary test?",
          answers: [
            "When the outcomes form a family that the program should move in the same direction, each is signed so that higher is better, and the index was specified before the data were seen",
            "Whenever there are more than five outcomes, since it always has more power",
            "Only when every component is significant on its own",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "An index of outcomes that the program could push in opposite directions averages a gain against a loss and can hide both. Its power comes from a shared direction.",
            "If every component were significant there would be little need for the index; its value is detecting a shared effect that no single outcome can.",
          ],
          feedback:
            "This is the index of Kling, Liebman and Katz (2007), and the companion of a pre-analysis plan that names the families and their components in advance. Report the index as the primary result and the components, with corrected p-values, as a description of where the effect shows up.",
        },
        hints: [
          "Each z is (y - control mean)/control sd, so the index is in control standard deviations.",
          "The standardization uses treat == 0, the control group.",
          "forvalues k = 1/8 {\n    quietly summarize y`k' if treat == 0\n    generate z`k' = (y`k' - r(mean))/r(sd)\n}\negen index = rowmean(z1-z8)\nregress index treat, vce(robust)\nscalar b_idx = _b[treat]\nscalar p_idx = 2*ttail(e(df_r), abs(_b[treat]/_se[treat]))",
        ],
        solution: `forvalues k = 1/8 {
    quietly summarize y\`k' if treat == 0
    generate z\`k' = (y\`k' - r(mean))/r(sd)
}
egen index = rowmean(z1-z8)
regress index treat, vce(robust)
scalar b_idx = _b[treat]
scalar p_idx = 2*ttail(e(df_r), abs(_b[treat]/_se[treat]))`,
        explanation:
          "The index effect is 0.136 standard deviations with a standard error of 0.052 and a p-value of 0.009, against a true 0.15. Outcome by outcome, the evaluation found a scatter of significant and insignificant results; as a family, it finds one clear effect. The precision gain depends on how far the outcomes' noise is independent: when outcomes move together for reasons unrelated to the program, as f makes them do here, averaging removes less noise.",
      },
    ],
    takeaway:
      "Testing many outcomes multiplies the chances of a false positive, so name the family in advance and correct within it, preferring Holm to Bonferroni. When the outcomes share a direction, a pre-specified standardized index tests the family with one test and more power than any of its parts.",
  },
  {
    id: "policy-cost-per-outcome",
    set: "policy",
    title:
      "From a coefficient to a cost per job: ratios, the delta method and an exact interval",
    level: "Advanced",
    minutes: 35,
    dataset: "study",
    skills: [
      "linear probability models",
      "cost-effectiveness ratios",
      "the delta method and its limits",
      "inverting a confidence interval",
      "percentile bootstrap intervals",
    ],
    brief: [
      "A re-employment program costs $2,000 per participant. A trial randomized 1,200 jobseekers, half to the program, and recorded whether each was employed a year later. A ministry comparing programs wants the cost of each additional job, with an honest interval.",
      "The data are simulated: 40 percent of controls find work, and the program raises that by 8 percentage points, so the true cost per additional job is $2,000/0.08 = $25,000. The cost is known exactly; all the uncertainty is in the effect, and the question is how to carry it into a ratio.",
      "The seed is fixed in the starter so that your draws equal the worked solution's. Run your do-file, then check each part.",
    ],
    starter: `* The cost of an additional job, with an interval
* Synthetic data. The seed is fixed so your draws match the worked solution.
${COST_SETUP}

* Part a: the effect on employment
regress employed treat, vce(robust)
scalar b = _b[treat]
scalar lb = _b[treat] - invttail(e(df_r), 0.025)*_se[treat]
scalar ub = ____

* Part b: the delta method
nlcom ____/_b[treat]
matrix B = r(b)
matrix V = r(V)
scalar cpj = B[1,1]
scalar cpj_lo = B[1,1] - invnormal(0.975)*sqrt(V[1,1])
scalar cpj_hi = B[1,1] + invnormal(0.975)*sqrt(V[1,1])

* Part c: invert the effect's interval, then bootstrap
scalar inv_lo = 2000/____
scalar inv_hi = 2000/lb
bootstrap ratio=(2000/_b[treat]), reps(500) seed(99): regress employed treat
estat bootstrap, percentile
matrix C = e(ci_percentile)
scalar bs_lo = C[1,1]
scalar bs_hi = C[2,1]

* Part d: jobs per $100,000
regress employed treat, vce(robust)
lincom ____*treat
scalar jobs = r(estimate)
`,
    parts: [
      {
        id: "a",
        title: "The effect on employment",
        prompt:
          "Regress employed on treat with robust standard errors, a linear probability model. Store the effect in b and the ends of its 95 percent interval in lb and ub.",
        checks: [
          {
            id: "b",
            label: "b is the effect on employment",
            kind: "value",
            expr: "scalar(b)",
            message:
              "Regress employed on treat with vce(robust) and store _b[treat] in b.",
          },
          {
            id: "ub",
            label: "ub is the upper end of the interval",
            kind: "value",
            expr: "scalar(ub)",
            message:
              "The upper end adds what the lower end subtracts: _b[treat] + invttail(e(df_r), 0.025)*_se[treat].",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What does each additional job cost, by the point estimate? Divide the cost per participant by the effect, to the nearest dollar.",
          expr: "2000/scalar(b)",
          decimals: 0,
          mistakes: [
            {
              expr: "2000*scalar(b)",
              message:
                "Multiplying gives the jobs created per participant times the cost. A cost per job divides the cost by the jobs each participant gains.",
            },
          ],
          feedback:
            "The program raises employment by 7.3 percentage points, so each participant gains 0.073 jobs and each additional job costs $2,000/0.0733 = $27,273. The effect's interval, 1.7 to 12.9 points, is wide, and the next parts carry that width into the cost.",
        },
        hints: [
          "With a binary outcome, the coefficient on treat is the difference in employment rates.",
          "The interval is the estimate plus and minus the t critical value times the standard error.",
          "scalar ub = _b[treat] + invttail(e(df_r), 0.025)*_se[treat]",
        ],
        solution: `${COST_SETUP}
regress employed treat, vce(robust)
scalar b = _b[treat]
scalar lb = _b[treat] - invttail(e(df_r), 0.025)*_se[treat]
scalar ub = _b[treat] + invttail(e(df_r), 0.025)*_se[treat]`,
        explanation:
          "The effect is 0.073, against a true 0.08, with an interval from 0.017 to 0.129. A linear probability model is the natural choice for an experiment with a binary outcome: its coefficient is the difference in rates, which is exactly what a cost per job needs.",
      },
      {
        id: "b",
        title: "The delta method",
        prompt:
          "Use nlcom to estimate the cost per job, 2000/_b[treat], with a delta-method standard error. Store the estimate in cpj and the ends of its normal interval in cpj_lo and cpj_hi.",
        predict: {
          kind: "choice",
          prompt:
            "The delta method linearizes the ratio around the estimate. What shape will its interval have?",
          answers: [
            "Symmetric around $27,273, with a lower end far below any cost the data support",
            "Asymmetric, stretching further above the estimate than below",
            "Symmetric and accurate, because the cost is known exactly",
          ],
          correct: 0,
          reveal:
            "The interval runs from $6,440 to $48,105, symmetric by construction. Its lower end implies an effect of 2000/6440 = 0.31, more than twice the upper end of the effect's own interval.",
        },
        checks: [
          {
            id: "cpj",
            label: "cpj is the cost per job",
            kind: "value",
            expr: "scalar(cpj)",
            message:
              "nlcom 2000/_b[treat] leaves the estimate in r(b); store B[1,1] in cpj.",
          },
          {
            id: "lo",
            label: "cpj_lo is the lower delta-method limit",
            kind: "value",
            expr: "scalar(cpj_lo)",
            message:
              "The lower limit is the estimate minus 1.96 times the square root of V[1,1].",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Why does the delta method fail here?",
          answers: [
            "A ratio with an imprecise denominator is far from linear over the effect's plausible range: small effects make very expensive jobs, so its sampling distribution has a long right tail that a symmetric interval cannot describe",
            "nlcom ignores the robust standard errors",
            "The delta method fails for every ratio",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "nlcom uses the variance the regression stored, robust here. The problem is the curvature of 1/b, not the variance it starts from.",
            "When the denominator is estimated precisely, say a t statistic above 10, the ratio is nearly linear over its plausible range and the delta method works well.",
          ],
          feedback:
            "The delta method is a first-order Taylor approximation. Its accuracy depends on how much the function curves over the region where the estimate could plausibly be, and 1/b curves sharply as b approaches zero. With a t statistic of 2.6, that region reaches close to zero.",
        },
        hints: [
          "nlcom takes an expression in the coefficients, such as 2000/_b[treat].",
          "r(b) and r(V) are matrices; copy them to B and V and read element [1,1].",
          "nlcom 2000/_b[treat]\nmatrix B = r(b)\nmatrix V = r(V)\nscalar cpj = B[1,1]\nscalar cpj_lo = B[1,1] - invnormal(0.975)*sqrt(V[1,1])\nscalar cpj_hi = B[1,1] + invnormal(0.975)*sqrt(V[1,1])",
        ],
        solution: `nlcom 2000/_b[treat]
matrix B = r(b)
matrix V = r(V)
scalar cpj = B[1,1]
scalar cpj_lo = B[1,1] - invnormal(0.975)*sqrt(V[1,1])
scalar cpj_hi = B[1,1] + invnormal(0.975)*sqrt(V[1,1])`,
        explanation:
          "The delta method reports $27,273 with an interval of $6,440 to $48,105. The upper end is far too low as well: an effect of 1.7 points, inside the effect's interval, implies a cost of $116,000 per job. The interval looks like a precise answer and is wrong at both ends.",
      },
      {
        id: "c",
        title: "Invert the effect's interval, then bootstrap",
        prompt:
          "Because the cost is known, the cost per job is a decreasing function of the effect, and every effect in [lb, ub] maps to a cost in [2000/ub, 2000/lb]. Store those ends in inv_lo and inv_hi. Then run the percentile bootstrap the starter sets up and store its interval in bs_lo and bs_hi.",
        predict: {
          kind: "choice",
          prompt:
            "Will the bootstrap percentile interval look more like the delta method's or like the inverted interval?",
          answers: [
            "Like the inverted interval",
            "Like the delta method's",
            "Like neither, since it resamples",
          ],
          correct: 0,
          reveal:
            "The inverted interval runs from $15,455 to $115,875 and the bootstrap from $15,120 to $110,094. Both stretch far above the estimate and only a little below it.",
        },
        checks: [
          {
            id: "invlo",
            label: "inv_lo is 2000/ub",
            kind: "value",
            expr: "scalar(inv_lo)",
            message:
              "The largest effect gives the cheapest job: inv_lo = 2000/ub.",
          },
          {
            id: "bslo",
            label: "bs_lo is the bootstrap's lower limit",
            kind: "value",
            expr: "scalar(bs_lo)",
            message:
              "Run the bootstrap with reps(500) and seed(99), then estat bootstrap, percentile, and read e(ci_percentile).",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Why is inverting the effect's interval exact here?",
          answers: [
            "The cost is known and the ratio is monotone in the effect, so a cost lies in the inverted interval exactly when its effect lies in the effect's interval, and the coverage carries over unchanged",
            "Inversion is always more accurate than the delta method",
            "It uses the t distribution instead of the normal",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Inversion is exact here because one known number is divided by one estimated number. When both parts of a ratio are estimated, a Fieller interval does the analogous job.",
            "Both the effect's interval and the delta method can use t; the difference is the shape, not the critical value.",
          ],
          feedback:
            "Intervals for a monotone transformation of a parameter are the transformation of the parameter's interval: that is exact and needs no linearization. The percentile bootstrap shares this property, which is why it agrees with the inversion. If the effect's interval included zero, the inverted interval would be unbounded, which is the honest answer: the data could not rule out a program that creates no jobs at all.",
        },
        hints: [
          "A larger effect means a cheaper job, so the upper end of the effect gives the lower end of the cost.",
          "The bootstrap's percentile interval is in e(ci_percentile), lower limit in row 1, upper in row 2.",
          "scalar inv_lo = 2000/ub\nscalar inv_hi = 2000/lb\nbootstrap ratio=(2000/_b[treat]), reps(500) seed(99): regress employed treat\nestat bootstrap, percentile\nmatrix C = e(ci_percentile)\nscalar bs_lo = C[1,1]\nscalar bs_hi = C[2,1]",
        ],
        solution: `scalar inv_lo = 2000/ub
scalar inv_hi = 2000/lb
bootstrap ratio=(2000/_b[treat]), reps(500) seed(99): regress employed treat
estat bootstrap, percentile
matrix C = e(ci_percentile)
scalar bs_lo = C[1,1]
scalar bs_hi = C[2,1]`,
        explanation:
          "The honest interval is $15,455 to $115,875, which contains the true $25,000 and says the program might be very expensive per job. The delta method's interval missed most of that upper range and included costs the data rule out. For a ministry ranking programs, that difference can change the ranking.",
      },
      {
        id: "d",
        title: "Jobs per $100,000",
        prompt:
          "A ratio with the effect in the numerator is linear in the coefficient and has none of these problems. $100,000 pays for 50 participants, so the jobs it buys are 50 times the effect. Rerun the regression and use lincom to estimate that quantity; store the estimate in jobs.",
        checks: [
          {
            id: "jobs",
            label: "jobs is 50 times the effect",
            kind: "value",
            expr: "scalar(jobs)",
            message:
              "After regress employed treat, vce(robust), run lincom 50*treat and store r(estimate) in jobs.",
          },
          {
            id: "lincom",
            label: "lincom's interval is in r()",
            kind: "value",
            expr: "r(ub)",
            message:
              "lincom 50*treat leaves the interval's ends in r(lb) and r(ub).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the lower end of the 95 percent interval for jobs per $100,000, to two decimals?",
          expr: "r(lb)",
          decimals: 2,
          mistakes: [
            {
              expr: "r(ub)",
              message:
                "That is the upper end of the interval. The lower end is in r(lb).",
            },
          ],
          feedback:
            "The program buys 3.67 jobs per $100,000, with an interval from 0.86 to 6.47. Because the quantity is linear in the effect, its interval is exact, symmetric and stays finite even when the effect's interval includes zero, which makes jobs per dollar the safer number to put in a table that compares programs.",
        },
        hints: [
          "50 participants cost $100,000, and each gains b jobs.",
          "lincom takes a linear expression in the coefficients, such as 50*treat.",
          "regress employed treat, vce(robust)\nlincom 50*treat\nscalar jobs = r(estimate)",
        ],
        solution: `regress employed treat, vce(robust)
lincom 50*treat
scalar jobs = r(estimate)`,
        explanation:
          "Jobs per $100,000 are 3.67, from 0.86 to 6.47, and the costs per job in part c are 100,000 divided by these numbers. The two reports carry the same information, and the linear one carries it without approximation. Cost-effectiveness tables in policy work often report outcomes per $1,000 or $100,000 for exactly this reason.",
      },
    ],
    takeaway:
      "A cost per outcome divides by an estimated effect, so its sampling distribution is skewed and the delta method's symmetric interval can be wrong at both ends. With a known cost, invert the effect's interval, or report outcomes per dollar, which is linear in the effect and has an exact interval.",
  },
];
