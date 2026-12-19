// Do-files offered in the Console's Example menu, in the groups the menu
// shows. Each runs as written on this site's own data or on data it
// simulates; tests run every one. The first examples were also run in
// installed Stata. Examples marked checked: "console" were checked in this
// interpreter only and have not been run in Stata.
export const EXAMPLES = [
  {
    id: "first",
    group: "Start here",
    title: "A first do-file",
    text: `* A first do-file. Change anything and run it again.
sysuse study, clear
describe
summarize hours score

* Scores by tutorial group
bysort group: summarize score

* A new variable, then a regression
generate passed = score >= 60 if score < .
tabulate group passed
regress score hours attendance
test hours = attendance

* A picture
twoway (scatter score hours) (lfit score hours)
`,
  },
  {
    id: "macros",
    group: "Start here",
    title: "Macros and loops",
    text: `* A macro holds text; a loop repeats commands with it.
sysuse study, clear
local outcomes score attendance hours
foreach v of local outcomes {
    quietly summarize \`v'
    display "\`v': mean " %6.2f r(mean) ", sd " %6.2f r(sd)
}

* The same regression, one tutorial group at a time
levelsof group, local(groups)
foreach g of local groups {
    display _newline "Group \`g'"
    regress score hours if group == "\`g'"
}
`,
  },
  {
    id: "cleaning",
    group: "Start here",
    title: "Cleaning a messy file",
    text: `* The clinic data have problems. Find them before analysing.
sysuse clinic, clear
list
codebook age wait
duplicates report id

* Impossible ages become missing; the reason stays on record
generate byte age_flag = age < 0 | age > 110 if age < .
replace age = . if age_flag == 1
summarize age wait
tabulate clinic, missing
`,
  },
  {
    id: "groups",
    group: "Start here",
    title: "Describing groups before modelling",
    text: `* Who earns what? Describe before you model.
sysuse labor, clear
describe
summarize wage, detail

* One variable at a time, then two together
tabulate region
tabulate union female, row
tabstat wage hours, by(region) statistics(n mean sd p50)

* Group means with a test of whether they differ
bysort female: summarize wage
ttest wage, by(female)
oneway wage region, tabulate

* The shape of wages, and of their log
histogram wage
generate lwage = ln(wage)
kdensity lwage
`,
  },
  {
    id: "reshape",
    group: "Start here",
    title: "Collapse, reshape and merge",
    text: `* Changing the shape of data: collapse, reshape and merge.
sysuse firms, clear

* From firm-years to one row for each sector and year
collapse (mean) sales employees (sum) rd (count) firms = firm, by(sector year)
list in 1/6

* Long to wide: one row for each sector, a column for each year
keep sector year sales
reshape wide sales, i(sector) j(year)
list sector sales2012 sales2016 sales2021

* And back again
reshape long sales, i(sector) j(year)

* Keep sector totals in a file, then attach them to every firm
sysuse firms, clear
collapse (sum) sector_sales = sales, by(sector year)
save sectors, replace

sysuse firms, clear
merge m:1 sector year using sectors
tabulate _merge
generate share = 100 * sales / sector_sales
summarize share
`,
  },
  {
    id: "margins",
    group: "Models",
    title: "Predictions from a model, drawn",
    text: `* Wages, schooling and experience, with a curve in experience.
sysuse wages, clear
generate lwage = ln(wage)
regress lwage education c.experience##c.experience

* What the model predicts at each level of schooling
margins, at(education=(10(2)18))
marginsplot

* The effect of one more year of experience, early and late
margins, dydx(experience) at(experience=(2 10 20))
`,
  },
  {
    id: "logit",
    group: "Models",
    title: "A yes-or-no outcome: logit",
    text: `* Who belongs to a union? A model for a yes-or-no outcome.
sysuse labor, clear
tabulate union

logit union experience education i.female
* Coefficients are in log-odds. Odds ratios read more easily:
logit union experience education i.female, or

* What the model means in probabilities
margins, dydx(*)
margins, at(experience=(0(10)40))
marginsplot

* How well does it sort people?
estat classification
`,
  },
  {
    id: "ordered",
    group: "Models",
    title: "An ordered outcome: ologit",
    text: `* Job satisfaction is ordered, 1 to 5, but the steps are not equal.
sysuse labor, clear
tabulate satisfaction
generate lwage = ln(wage)

ologit satisfaction lwage hours female

* One probability for each answer, for every worker
predict p1 p2 p3 p4 p5
summarize p1-p5

* The chance of the top answer at low and high pay
margins, predict(outcome(5)) at(lwage=(2 2.5 3 3.5))
`,
  },
  {
    id: "counts",
    group: "Models",
    title: "Counts: Poisson and negative binomial",
    text: `* Clinic visits are counts: 0, 1, 2, ... Does the drug reduce them?
sysuse health, clear
tabulate visits
summarize visits, detail

* Poisson assumes the variance equals the mean. Here it does not.
poisson visits i.treated age i.smoker
estat gof

* The negative binomial model adds a parameter for the extra spread.
nbreg visits i.treated age i.smoker
* Its test of alpha = 0 is the test of Poisson against it.

* Ratios of expected visits read more easily than coefficients
nbreg visits i.treated age i.smoker, irr
margins treated
`,
  },
  {
    id: "series",
    group: "Models",
    title: "A time series: lags and Newey-West",
    text: `* Quarterly figures for an invented economy, 1995 to 2024.
sysuse macro, clear
format date %tq
tsset date
tsline growth inflation

* How strongly does each quarter resemble the last?
corrgram growth, lags(8)
dfuller growth, lags(2)

* Lags are made with L., differences with D.
generate growth_1 = L.growth
generate rate_1 = L.rate
generate d_unemp = D.unemployment

* Growth on its own past and on last quarter's interest rate
regress growth growth_1 rate_1

* Errors in a time series are correlated; Newey-West allows for that
newey growth growth_1 rate_1, lag(4)

* Okun's law: unemployment falls when growth is high
regress d_unemp growth
`,
  },
  {
    id: "experiment",
    group: "Causal designs",
    title: "An experiment assigned by school",
    text: `* A tutoring programme was given to whole schools, 12 of 24.
* The true effect on the later test is 4 points.
sysuse schools, clear
tabulate school treated if pupil <= 60

* Did randomisation balance the groups beforehand?
ttest pretest, by(treated)

* The naive comparison treats 480 pupils as 480 independent draws
regress posttest treated

* Pupils in a school share a shock, so the school is the unit that varies
regress posttest treated, vce(cluster school)

* The earlier score soaks up noise and tightens the estimate
regress posttest treated pretest ses, vce(cluster school)

* The same question asked of school averages: 24 observations
collapse (mean) posttest pretest treated, by(school)
regress posttest treated pretest
`,
  },
  {
    id: "trial",
    group: "Causal designs",
    title: "A randomised trial, three ways",
    text: `* A randomised trial of a blood-pressure drug. True effect: -8 mmHg.
sysuse health, clear
tabulate treated
tabstat age bp_before smoker female, by(treated) statistics(mean sd)

* Some patients left before the second reading. Was that related to the drug?
generate left = missing(bp_after)
tabulate left treated, chi2

* Three ways to the same answer, each more precise than the last
ttest bp_after, by(treated)
generate change = bp_after - bp_before
ttest change, by(treated)
regress bp_after i.treated bp_before age i.smoker

* Does the drug work differently for smokers?
regress bp_after i.treated##i.smoker bp_before
margins smoker, dydx(treated)

* A yes-or-no version of the outcome
prtest improved, by(treated)
`,
  },
  {
    id: "iv",
    group: "Causal designs",
    title: "An instrument at work",
    text: `* x is correlated with the error u, so regress is biased.
* z moves x and has nothing to do with u. The true slope is 0.5.
clear
set seed 7
set obs 500
generate z = rnormal()
generate u = rnormal()
generate x = 0.8*z + 0.6*u + rnormal()
generate y = 1 + 0.5*x + u

regress y x
ivregress 2sls y (x = z)
estat firststage
estat endogenous
`,
  },
  {
    id: "ivlabor",
    group: "Causal designs",
    title: "The return to schooling with an instrument",
    text: `* The return to a year of schooling, when ability is not observed.
* In these simulated data the true return is 0.075.
sysuse labor, clear
generate lwage = ln(wage)

* regress credits schooling with what ability earns
regress lwage education experience female, vce(robust)

* Growing up near a college raises schooling. Does it predict it well?
regress education near_college experience female, vce(robust)
test near_college

* Use only the schooling that the instrument moves
ivregress 2sls lwage experience female (education = near_college), vce(robust)
estat firststage

* A second instrument allows a test of the two against each other
ivregress 2sls lwage experience female (education = near_college parent_educ)
estat overid
estat endogenous
`,
  },
  {
    id: "panel",
    group: "Causal designs",
    title: "A policy in a panel: fixed effects",
    text: `* A support policy reached some firms in 2016, others in 2019, some never.
* The true effect on sales is about 9 percent.
sysuse firms, clear
generate lsales = ln(sales)
xtset firm year
xtsum lsales policy
tabulate year policy

* Firms that got the policy differ from those that did not
regress lsales policy, vce(cluster firm)

* Firm effects remove what is fixed about a firm; year effects, common shocks
xtreg lsales policy i.year, fe vce(cluster firm)

* The same coefficients with firm indicators absorbed (default standard errors)
areg lsales policy i.year, absorb(firm)

* Would random effects do? Hausman compares the two.
quietly xtreg lsales policy employees, fe
estimates store fixed
quietly xtreg lsales policy employees, re
estimates store random
hausman fixed random
`,
  },
  {
    id: "gravity",
    group: "Causal designs",
    title: "Gravity: trade, distance and zeros",
    text: `* Trade between country pairs: bigger economies trade more, distant ones less.
* The data were built with a distance elasticity of -1.
sysuse trade, clear
summarize trade distance gdp_o gdp_d
count if trade == 0

generate ltrade = ln(trade)
generate ldist = ln(distance)
generate lgdp_o = ln(gdp_o)
generate lgdp_d = ln(gdp_d)

* In logs, the pairs that trade nothing drop out
regress ltrade lgdp_o lgdp_d ldist contig comlang fta, vce(robust)

* Poisson on the level of trade keeps them, and needs only the mean to be right
poisson trade lgdp_o lgdp_d ldist contig comlang fta, vce(robust)

* A trade agreement multiplies trade by exp(b)
display "Trade with an agreement, relative to without: " %5.2f exp(_b[fta])
test ldist = -1

twoway (scatter ltrade ldist) (lfit ltrade ldist)
`,
  },
  {
    id: "simulation",
    group: "Simulation and resampling",
    title: "A simulation: does a 95% interval cover?",
    text: `* Draw 30 observations with mean 5, build a 95% interval, and
* record whether it contains 5. Then do that 500 times.
clear
set seed 2026
program define onesample, rclass
    drop _all
    set obs 30
    generate x = rnormal(5, 2)
    quietly ci means x
    return scalar covered = r(lb) < 5 & r(ub) > 5
end

simulate covered = r(covered), reps(500): onesample
summarize covered
histogram covered, discrete
`,
  },
  {
    id: "power",
    group: "Simulation and resampling",
    title: "The power of a study, by simulation",
    text: `* How often would a study of this size detect a real effect?
* Simulate the study many times and count.
clear
set seed 31
program define onestudy, rclass
    drop _all
    set obs 80
    generate treated = _n > 40
    generate y = 0.5 * treated + rnormal()
    quietly ttest y, by(treated)
    return scalar p = r(p)
end

simulate p = r(p), reps(400): onestudy
generate significant = p < 0.05
summarize significant

* With 40 in each arm and an effect of half a standard deviation,
* the mean of significant is the power of the test.
histogram p, width(0.05)
`,
  },
  {
    id: "bootstrap",
    group: "Simulation and resampling",
    title: "Bootstrap standard errors",
    text: `* A standard error for a statistic that has no simple formula.
sysuse labor, clear
set seed 11

* The median wage, with its sampling variation found by resampling
summarize wage, detail
bootstrap median = r(p50), reps(200): summarize wage, detail

* The gap between the 90th and 10th percentiles
bootstrap gap = (r(p90) - r(p10)), reps(200): summarize wage, detail

* Bootstrap standard errors for a regression, next to the usual ones
generate lwage = ln(wage)
regress lwage education experience
bootstrap, reps(100): regress lwage education experience
`,
  },
  {
    id: "panelvar",
    group: "Panel data",
    title: "Within and between variation: fixed against random effects",
    checked: "console",
    text: `* Where does the variation in a panel come from: differences between firms,
* or changes within them? The answer decides what each estimator can use.
sysuse firms, clear
generate lsales = ln(sales)
generate lemp = ln(employees)
xtset firm year
xtsum lsales lemp

* Overall variation splits into a between part (firm averages) and a within
* part (a firm's deviation from its own average). Look at lemp: firms differ
* a great deal in size, and any one firm changes slowly. Little of the
* variation in employment is within.

* The between estimator compares firms with each other, the within estimator
* compares each firm with itself, and random effects mixes the two. Year
* indicators absorb the trend that sales and employment share.
xtreg lsales lemp i.year, be
xtreg lsales lemp i.year, fe
xtreg lsales lemp i.year, re
display "Random effects puts weight " %5.3f e(theta) " on the within part."

* Unobserved quality raises both a firm's size and its sales, so it sits in
* the between estimator's error and in the random-effects error. The data
* were built with an elasticity of 0.95. Only the within estimator is near it.
* The Hausman test asks whether the firm effect is correlated with lemp:
quietly xtreg lsales lemp i.year, fe
estimates store fixed
quietly xtreg lsales lemp i.year, re
estimates store random
hausman fixed random

* The test rejects at 5 percent, but only just (p is about 0.05), so read it
* together with the estimates: the random-effects elasticity is a third larger
* than the within one, and the size of that gap is what matters. Rejection does
* not make the within estimate causal. Anything that moves sales and
* employment together inside a firm, a demand shock for instance, is still in it.
`,
  },
  {
    id: "firstdiff",
    group: "Panel data",
    title: "First differences against the within estimator",
    checked: "console",
    text: `* First differences and the within transformation both remove a firm's fixed
* effect, but they weight the data differently.
sysuse firms, clear
generate lsales = ln(sales)
xtset firm year

* The policy switches on once for a firm, so its first difference is 1 in
* the year of adoption and 0 in every other year.
generate dpolicy = D.policy
generate dlsales = D.lsales
tabulate dpolicy

* In differences, the coefficient compares the change in sales for firms
* adopting this year with the change for everyone else, about 0.11 here. The
* constant, 0.05, is the average growth of firms that are not adopting.
regress dlsales dpolicy, vce(cluster firm)

* Year indicators allow for shocks that hit every firm in a given year
regress dlsales dpolicy i.year, vce(cluster firm)
xtreg lsales policy i.year, fe vce(cluster firm)

* Without year effects the within estimator is far larger (try it). Adopters
* are observed late in the sample, and sales grow over time everywhere, so the
* policy picks up the trend. Differencing removed the trend through its
* constant; the within estimator needs the year indicators to do the same.
xtreg lsales policy, fe vce(cluster firm)

* If the effect builds over several years, a difference sees only the first.
* A lagged change shows whether anything is left for the second year.
generate lpolicy = L.policy
regress dlsales dpolicy lpolicy i.year, vce(cluster firm)

* The two estimators agree in expectation when errors are not serially
* correlated. With T = 2 they are identical. Neither handles shocks that
* arrive with the policy; that needs a comparison group, as in a DiD.
`,
  },
  {
    id: "did",
    group: "Causal designs",
    title: "Difference in differences with an event study",
    checked: "console",
    text: `* Difference in differences: firms reached by the policy in 2016 against firms
* never reached. The 2019 group is set aside, because it is untreated until
* 2019 and would contaminate the comparison group after that date.
sysuse firms, clear
generate lsales = ln(sales)
generate group = mod(firm, 3)
tabulate group policy
drop if group == 1
generate adopter = group == 0
generate post = year >= 2016

* The 2x2 table of mean log sales, by group and period. The double difference
* is (4.764 - 4.384) - (4.338 - 4.080) = 0.121.
tabstat lsales if post == 0, by(adopter) statistics(mean)
tabstat lsales if post == 1, by(adopter) statistics(mean)

* The interaction coefficient is that double difference, with a standard error
* clustered by firm. The effect built into the data is about 0.09.
regress lsales i.adopter##i.post, vce(cluster firm)

* Identification needs parallel trends before 2016. An event study estimates a
* separate gap for every year relative to 2015. Look at the 2012 to 2014
* coefficients: they should be close to zero.
regress lsales i.adopter##ib2015.year, vce(cluster firm)
test 1.adopter#2012.year 1.adopter#2013.year 1.adopter#2014.year

* Two-way fixed effects returns the same double difference when every treated
* firm is treated at the same date, as it is here
xtset firm year
xtreg lsales policy i.year, fe vce(cluster firm)

* The pre-period coefficients are small and the joint test does not reject, so
* there is no sign of diverging trends, with the caveat that three pre-period
* years give a test with little power. After 2016 the gap rises by about 0.13
* and stays there until 2020. Estimates for 2021 are noisy. A design like this
* shows that adopters changed relative to non-adopters; it does not show why.
`,
  },
  {
    id: "clusterdesign",
    group: "Causal designs",
    title: "A cluster trial: intraclass correlation and design effect",
    checked: "console",
    text: `* Why a school-randomised trial has fewer observations than pupils.
sysuse schools, clear

* How much of the variation in test scores is between schools? The intraclass
* correlation is the share of the variance that belongs to the school.
xtset school pupil
xtreg posttest, re
display "ICC for posttest: " %5.3f e(rho)
xtreg pretest, re
display "ICC for pretest: " %5.3f e(rho)

* With 20 pupils per school, the design effect is 1 + (m - 1)*rho. It says how
* much the variance of a mean grows relative to a simple random sample.
quietly xtreg posttest, re
display "Design effect: " %5.2f (1 + 19 * e(rho))
display "Effective number of pupils: " %5.0f (_N / (1 + 19 * e(rho)))

* The standard error of the treatment effect responds in the same way. The
* coefficient is unchanged; the standard error roughly doubles, and the
* 480-pupil t statistic of 3.7 becomes 1.8.
regress posttest treated
regress posttest treated, vce(cluster school)

* ANCOVA: the pretest explains part of the school effect, so adjusting for it
* shrinks the variance that is common within a school. The standard error
* falls by almost half and the intraclass correlation drops from 0.19 to 0.08.
regress posttest treated pretest, vce(cluster school)
quietly xtreg posttest treated pretest, re
display "ICC after adjusting for the pretest: " %5.3f e(rho)

* With 24 clusters the test uses t with 23 degrees of freedom, but the
* cluster-robust variance still has a small-sample bias, so treat a p-value
* near 0.05 with caution.
display "Critical value, t(23): " %5.3f invttail(23, 0.025)

* The effect is identified from the 24 school-level assignments. The pupil
* count buys precision only through the pretest and the other covariates.
`,
  },
  {
    id: "wald",
    group: "Causal designs",
    title: "The instrumental-variables estimate as a ratio, by hand",
    checked: "console",
    text: `* With one binary instrument and no covariates, two-stage least squares is a
* ratio of two differences in means. Check it by hand.
sysuse labor, clear
drop if missing(wage)
generate lwage = ln(wage)

* The two differences: how much the instrument moves schooling (first stage)
* and how much it moves wages (reduced form)
bysort near_college: summarize education lwage

regress education near_college
scalar first = _b[near_college]
regress lwage near_college
scalar reduced = _b[near_college]

* Wald estimator: the wage change per extra year of schooling that the
* instrument induces
display "First stage:  " %6.3f first
display "Reduced form: " %6.3f reduced
display "Wald ratio:   " %6.3f reduced / first

* The same number from ivregress, with its own standard error
ivregress 2sls lwage (education = near_college)

* It rests on three conditions. Relevance is visible: the first-stage F
* statistic here is 37. Independence and the exclusion restriction are
* assumptions: the instrument must be unrelated to ability and must act on
* wages only through schooling. With one instrument nothing in this output
* tests them.
estat firststage

* Ordinary regress for comparison
regress lwage education

* The simulated return is 0.075. Ordinary regression overstates it (0.099)
* because ability raises both schooling and wages; the Wald ratio is close to
* 0.075, but its standard error is 0.03, so the interval is wide. With a
* heterogeneous return the ratio is the return for the people whose schooling
* the instrument moves, not for everyone.
`,
  },
  {
    id: "attrition",
    group: "Causal designs",
    title: "Attrition in a trial: weights and bounds",
    checked: "console",
    text: `* Attrition in a trial: who dropped out, and does it matter?
sysuse health, clear
generate left = missing(bp_after)
tabulate left treated, row

* Compare the people who left with those who stayed, on what was measured
* at entry. Nothing predicts leaving, and the drug does not: the joint test
* has p = 0.52. Eighteen patients left, nine in each arm.
regress left treated age i.smoker bp_before, vce(robust)
test age 1.smoker bp_before

* The estimate on the people who remain
regress bp_after i.treated bp_before age i.smoker, vce(robust)

* If attrition depends on measured characteristics, weight the stayers by the
* inverse of their probability of staying. Here the weights are all between
* 1.02 and 1.13, so they can change little.
logit left i.treated age i.smoker bp_before
predict pleft, pr
generate w = 1 / (1 - pleft) if left == 0
summarize w, detail

regress bp_after i.treated bp_before age i.smoker [pweight = w], vce(robust)

* A bound that needs no model about who left. For the lower bound, give every
* missing treated patient the lowest observed reading and every missing control
* the highest; for the upper bound, the reverse.
summarize bp_after
local lo = r(min)
local hi = r(max)
generate low = bp_after
replace low = \`hi' if missing(bp_after) & treated == 0
replace low = \`lo' if missing(bp_after) & treated == 1
generate high = bp_after
replace high = \`lo' if missing(bp_after) & treated == 0
replace high = \`hi' if missing(bp_after) & treated == 1
quietly regress low treated
display "Lower bound on the effect: " %6.2f _b[treated]
quietly regress high treated
display "Upper bound on the effect: " %6.2f _b[treated]

* Weighting repairs only what the entry variables explain, and here it moves
* the estimate from -8.46 to -8.49. The bounds, about -12.4 to -4.4, assume the
* worst about 18 patients and still exclude zero, so the conclusion that the
* drug lowers pressure survives. Their width shows how much each missing
* patient could matter.
`,
  },
  {
    id: "lpm",
    group: "Binary and count outcomes",
    title: "Linear probability, logit and probit compared",
    checked: "console",
    text: `* A yes-or-no outcome three ways: linear probability, logit and probit.
* First outcome: did the drug lower systolic pressure by 10 mmHg or more?
sysuse health, clear
tabulate improved treated, column

regress improved i.treated age i.smoker, vce(robust)
logit improved i.treated age i.smoker
probit improved i.treated age i.smoker

* The coefficients sit on different scales (logit's are about 1.6 times
* probit's) and cannot be compared. The average marginal effects can.
quietly regress improved i.treated age i.smoker, vce(robust)
margins, dydx(*)
quietly logit improved i.treated age i.smoker
margins, dydx(*)
quietly probit improved i.treated age i.smoker
margins, dydx(*)

* The three agree to two decimals. When most predicted probabilities lie
* between 0.2 and 0.8 the S-shaped curve is close to a straight line, and the
* choice of model hardly matters.

* Second outcome: a fall of 25 mmHg or more, which is rare. Here it matters.
generate big = bp_after <= bp_before - 25 if bp_after < .
tabulate big treated, column

quietly regress big i.treated age i.smoker bp_before, vce(robust)
predict plin
summarize plin
count if plin < 0

* The linear model predicts negative probabilities for some patients and
* applies one effect to everyone. The logit effect shrinks as the baseline
* probability falls: the same drug adds more when the starting pressure is low.
quietly logit big i.treated age i.smoker bp_before
margins treated, at(bp_before=(130 150 170))
marginsplot

* Compare the linear model's single number with the range in the logit table
margins, dydx(treated)

* The linear model is easy to read and extends to fixed effects; the logit
* respects the bounds. Which to prefer depends on the question. These are
* simulated patients, so the sizes of the effects say nothing about any drug.
`,
  },
  {
    id: "gravityfe",
    group: "Binary and count outcomes",
    title: "Gravity with exporter and importer effects",
    checked: "console",
    text: `* Gravity with country effects: what a trade agreement does once each
* exporter's and importer's overall level is held fixed.
sysuse trade, clear
generate ldist = ln(distance)
encode exporter, generate(ex)
encode importer, generate(im)

* Without them, the size of each economy enters through GDP
poisson trade ldist contig comlang fta, vce(robust)

* Exporter and importer indicators absorb everything about a country that
* does not vary by partner: size, prices, openness. GDP can no longer be
* separately estimated, and need not be.
poisson trade i.ex i.im ldist contig comlang fta, vce(robust)
display "Agreement multiplies trade by " %5.3f exp(_b[fta])
display "A 10 percent longer distance changes trade by " %5.1f 100 * (1.1^_b[ldist] - 1) " percent"

* Pairs are observed in both directions. Cluster on the unordered pair so that
* the flows from A to B and from B to A can share a shock.
generate lo = min(ex, im)
generate hi = max(ex, im)
egen route = group(lo hi)
poisson trade i.ex i.im ldist contig comlang fta, vce(cluster route)

* The data were built with a distance elasticity of -1 and an agreement
* effect of exp(0.4) = 1.49. The distance estimate is close. The agreement
* estimate is much larger, and its standard error is probably too small:
* the agreement covers only six countries, so 30 of 240 pairs identify it.
tabulate ex fta
poisson trade i.ex i.im ldist contig comlang fta, vce(cluster ex)

* Poisson keeps the pairs that trade nothing, which a log-linear model drops
count if trade == 0
`,
  },
  {
    id: "overdispersion",
    group: "Binary and count outcomes",
    title: "Do the fitted counts look like the data?",
    checked: "console",
    text: `* Do the predicted counts look like the observed ones?
sysuse health, clear
summarize visits
display "Variance / mean = " %5.2f r(Var) / r(mean)

poisson visits i.treated age i.smoker
estat gof
estimates store pois

* A Poisson model with the same mean but a variance estimated from the data
poisson visits i.treated age i.smoker, vce(robust)

nbreg visits i.treated age i.smoker
estimates store negbin

* Compare the fitted probability of each count with the share observed
quietly poisson visits i.treated age i.smoker
predict p0, pr(0)
predict p6, pr(6)
generate zero = visits == 0
generate six = visits == 6
summarize zero p0 six p6

quietly nbreg visits i.treated age i.smoker
predict q0, pr(0)
predict q6, pr(6)
summarize zero q0 six q6

* Poisson predicts too few zeros and too few high counts together. That is
* what extra spread does. The negative binomial puts the right mass on both.
* The robust Poisson standard errors correct the inference without changing
* the mean, which is why many applied papers keep Poisson and report them.
estimates table pois negbin, b se stats(N ll aic)
`,
  },
  {
    id: "autocorr",
    group: "Time series",
    title: "Autocorrelated errors: diagnose and correct",
    checked: "console",
    text: `* Regression errors in a time series are rarely independent from one quarter
* to the next. Detect the problem, then handle it three ways.
sysuse macro, clear
format date %tq
tsset date

* Unemployment depends on its own past, so a static model leaves that in the
* error
regress unemployment growth
predict e, residuals
tsline e

* The residual correlogram and a regression of e on its own lag
corrgram e, lags(8)
generate e_1 = L.e
regress e e_1
display "Residual autocorrelation: " %5.3f _b[e_1]

* Remedy 1: keep the coefficients, correct the standard errors (Newey-West)
newey unemployment growth, lag(4)

* Remedy 2: model the dependence directly with a lagged outcome
regress unemployment L.unemployment growth
predict e2, residuals
corrgram e2, lags(4)

* Remedy 3: assume AR(1) errors and use Prais-Winsten
prais unemployment growth

* The three tables answer different questions. Newey-West leaves the static
* slope at -0.187 and widens its standard error from 0.028 to 0.041. The
* lagged-outcome model changes what the coefficient on growth means: -0.097 is
* the effect within the quarter, holding last quarter's unemployment fixed, and
* its long-run effect is that coefficient divided by one minus the lag
* coefficient. Prais-Winsten gives -0.062, far from the static estimate, which
* is a warning that the static model is sensitive to how its dynamics are
* handled.
quietly regress unemployment L.unemployment growth
display "Long-run effect of growth: " %6.3f _b[growth] / (1 - _b[L.unemployment])

* The residuals of the lagged model show no leftover autocorrelation here. That
* is evidence the specification is adequate, not that the effect is causal.
`,
  },
  {
    id: "var",
    group: "Time series",
    title: "A small vector autoregression and Granger tests",
    checked: "console",
    text: `* A small vector autoregression: do past interest rates help to predict
* inflation, and past inflation to predict the rate?
sysuse macro, clear
format date %tq
tsset date
tsline growth inflation rate

* How many lags? Compare the information criteria
varsoc growth inflation rate, maxlag(4)

* Fit the VAR with one lag: each variable on the past of all three
var growth inflation rate, lags(1)

* Granger causality tests whether the lags of one variable add to the
* prediction of another, given its own lags
vargranger

* Stability: all eigenvalues of the companion matrix inside the unit circle
varstable

* Granger's test with one lag is the t test on that lag, squared. The Wald
* test of inflation in the rate equation reproduces the vargranger row:
test [rate]L.inflation = 0

* Does a VAR with one lag leave autocorrelated residuals? The Lagrange
* multiplier test says so if it rejects.
varlmar, mlag(4)

* Reading the output: the rate responds to last quarter's inflation, as the
* data were built to do, and inflation and growth do not respond reliably to
* the rate at the 5 percent level. Granger causality is about predictive
* content, not a causal effect, and with three variables and 119 quarters the
* tests have limited power. A VAR also describes only dynamics; it says nothing
* about which shocks the economy actually experienced.
`,
  },
  {
    id: "serrors",
    group: "Inference",
    title: "Default, robust and clustered standard errors",
    checked: "console",
    text: `* Three standard errors for one coefficient: default, robust and clustered.
* The policy and firm size explain sales, but sales are correlated within a
* firm over the years.
sysuse firms, clear
generate lsales = ln(sales)
generate lemp = ln(employees)

regress lsales lemp i.exporter policy
estimates store plain
regress lsales lemp i.exporter policy, vce(robust)
estimates store robust
regress lsales lemp i.exporter policy, vce(cluster firm)
estimates store cluster

* The coefficients are identical; only the standard errors change
estimates table plain robust cluster, b(%7.4f) se(%7.4f) keep(lemp policy)

* Robust standard errors move little. Clustered ones are more than
* twice as large for lemp and exporter. A firm's residuals are correlated over time, so
* ten years of data from one firm carry much less than ten times the
* information of one year. The correlation between a residual and its lag
* is large:
quietly regress lsales lemp i.exporter policy
predict res, residuals
xtset firm year
generate res_1 = L.res
correlate res res_1

* The exporter indicator barely changes within a firm, so its standard error
* grows most: 0.019 becomes 0.051. The policy coefficient, which does vary
* within firms, grows least.

* With 60 clusters the clustered estimate is reasonable. With five or six it
* would not be. Robust standard errors correct for unequal variances, not for
* correlation across rows, so they are the wrong correction here even though
* they look more careful.
`,
  },
  {
    id: "ovb",
    group: "Simulation and resampling",
    title: "Omitted-variable bias by Monte Carlo",
    checked: "console",
    text: `* A Monte Carlo experiment: what happens to a regression when a relevant
* variable is left out? Repeat the experiment 200 times and look at the spread.
clear
set seed 2718
program define omitted, rclass
    drop _all
    set obs 200
    generate z = rnormal()
    generate x = 0.5 * z + rnormal()
    generate y = 1 + 1 * x + 1 * z + rnormal()
    quietly regress y x z
    return scalar b_full = _b[x]
    quietly regress y x
    return scalar b_short = _b[x]
end

* One draw first, to see what the program does
omitted
display "Full model: " %6.3f r(b_full) "   Short model: " %6.3f r(b_short)

simulate full = r(b_full) short = r(b_short), reps(200): omitted
summarize full short

* The true coefficient on x is 1. The mean of the full-model estimates should
* be close to 1. The short-model mean is not: the omitted-variable formula
* says 1 + 1 * cov(x,z)/var(x) = 1 + 0.5/1.25 = 1.4.
generate bias = short - 1
summarize bias
ttest short == 1.4

* The bias does not shrink with more data. Rerun with set obs 2000 and the
* distribution tightens around 1.4, not around 1. Look at the two histograms.
twoway (histogram full, width(0.04)) (histogram short, width(0.04))
`,
  },
  {
    id: "clusterboot",
    group: "Simulation and resampling",
    title: "A cluster bootstrap",
    checked: "console",
    text: `* A cluster bootstrap for the school-level experiment: resample whole schools,
* not pupils, because the schools are the independent draws.
sysuse schools, clear
set seed 4001

regress posttest treated pretest, vce(cluster school)
display "Analytic cluster-robust SE: " %6.3f _se[treated]

* Resampling pupils ignores the clustering, so the standard error is too small
bootstrap b = _b[treated], reps(200): regress posttest treated pretest

* Resampling schools draws every pupil in each chosen school together
bootstrap b = _b[treated], reps(200) cluster(school): regress posttest treated pretest

* With 24 schools, a bootstrap sample can contain more treated than control
* schools, or the reverse, so the draws of b are not tightly normal. A
* percentile interval does not assume they are:
estat bootstrap, percentile

* The analytic and cluster-bootstrap standard errors are close (1.18 and 1.17
* with this seed), and the percentile interval is close to the normal-based
* one, so nothing here points to a problem. The pupil bootstrap, at 0.69, is
* far smaller: that gap is the cost of treating 480 pupils as independent when
* randomisation was done on 24 schools. Percentile intervals from 200
* replications are rough; use 1,000 or more for a reported interval.
`,
  },
  {
    id: "roundtrip",
    group: "Data work",
    title: "A reshape and merge round trip, checked",
    checked: "console",
    text: `* A reshape and merge round trip, with checks that nothing was lost.
* Each check stops the do-file with an error if it fails.
sysuse firms, clear
isid firm year
count
assert _N == 600
assert sales > 0 & employees > 0

* Keep a copy of the key variables on disk
preserve
keep firm year sales employees
sort firm year
save original, replace
restore

* Long to wide and back. Reshape wide needs the identifying pair to be
* unique, which isid has just confirmed.
keep firm year sales
reshape wide sales, i(firm) j(year)
describe, short
assert _N == 60

reshape long sales, i(firm) j(year)
isid firm year
assert _N == 600

* Did the round trip return the same numbers? Merge on the key and compare.
rename sales sales_back
merge 1:1 firm year using original, assert(match) nogenerate
count if abs(sales - sales_back) > 1e-9
assert r(N) == 0

* A merge that should not match completely: drop a firm-year and see
drop if firm == 7 & year == 2015
merge 1:1 firm year using original
tabulate _merge
list firm year sales if _merge == 2

* _merge == 2 marks rows only in the using file. The assert option would have
* stopped the do-file here, which is the right behaviour in a pipeline.
* A merge is a claim about the data, so state the claim and check it.
`,
  },
  {
    id: "tidy",
    group: "Data work",
    title: "Building an analysis sample with assertions",
    checked: "console",
    text: `* Building an analysis sample, with the checks written into the do-file.
sysuse labor, clear
describe
count

* Missing wages, and who they are. Look at whether the share missing differs
* by region and at the means for the two groups. There are only 14 cases, so
* a difference in the means is weak evidence in either direction.
generate missing_wage = missing(wage)
tabulate region missing_wage, row
tabstat education experience female, by(missing_wage) statistics(mean)

* Drop them, and say how many were dropped
count if missing(wage)
drop if missing(wage)
display "Observations after dropping missing wages: " _N

* Variables for the analysis, each with a label
generate lwage = ln(wage)
label variable lwage "Log hourly wage"
generate exp2 = experience^2 / 100
label variable exp2 "Experience squared / 100"
label define sexlab 0 "Male" 1 "Female"
label values female sexlab

* Checks: stop if the sample is not what the analysis assumes
assert wage > 0
assert inrange(education, 8, 20)
assert inrange(experience, 0, 40)
assert !missing(lwage, education, experience, female)
isid id

* A summary table of the analysis variables
summarize lwage education experience female union hours

* The estimate on the clean sample
regress lwage education experience exp2 i.female, vce(robust)

* The assertions say nothing while they pass. Their value is that a change in
* the data, a new extract or a mistaken recode, stops the run before a wrong
* table is written. Report the dropped observations in the paper, and whether
* they differ from the ones that stayed. The schooling coefficient here, 0.103,
* is above the 0.075 built into the data because ability is not in the model.
compress
save labor_clean, replace
`,
  },
  {
    id: "residuals",
    group: "Graphs",
    title: "Reading residual plots",
    checked: "console",
    text: `* Reading residual plots: what a misspecified wage equation looks like, and
* how the picture changes once the specification is fixed.
sysuse labor, clear
drop if missing(wage)
generate lwage = ln(wage)

* Wages rise with experience at a decreasing rate. Leave that out first.
regress lwage education experience i.female
predict resid1, residuals
predict fitted1, xb
estat ovtest

* If the model were right, residuals would scatter evenly around zero at every
* fitted value. A smooth curve through them should be flat.
twoway (scatter resid1 fitted1, msize(small)) (lowess resid1 fitted1), yline(0)

* Plot them against the variable suspected of the problem
twoway (scatter resid1 experience, msize(small)) (lowess resid1 experience), yline(0)

* The curve rises and then falls, as it does when a concave relationship
* is fitted with a straight line. Add the square and look again.
generate exp2 = experience^2
regress lwage education experience exp2 i.female
predict resid2, residuals
twoway (scatter resid2 experience, msize(small)) (lowess resid2 experience), yline(0)

* A formal version of the same idea. Ramsey's RESET test does not reject for
* either model (p = 0.25 above, 0.66 here). It has little power against
* curvature of this kind, and the plot and the t test on exp2 are more
* informative.
estat ovtest

* Are the errors close to normal? A straight line on a normal quantile plot
* says yes; heavy tails bend away from it. With 586 observations, inference
* about the slopes does not need normality.
qnorm resid2

* Which observations pull the fit? Cook's distance combines leverage and size
predict cooksd, cooksd
summarize cooksd, detail
list id wage education experience cooksd if cooksd > 0.015 & cooksd < .

* A residual plot is a check for the departures you thought to look for. A
* clean picture does not show that the model is causal or that omitted
* variables, such as the unobserved ability built into these data, are absent.
`,
  },
  {
    id: "parallel",
    group: "Graphs",
    title: "Parallel trends, drawn before the DiD",
    checked: "console",
    text: `* Draw the difference-in-differences picture before running it.
sysuse firms, clear
generate lsales = ln(sales)
generate group = mod(firm, 3)
drop if group == 1
generate adopter = group == 0

* Average log sales each year, for firms reached by the policy in 2016 and for
* firms never reached
preserve
collapse (mean) lsales, by(adopter year)
reshape wide lsales, i(year) j(adopter)
rename lsales0 never
rename lsales1 adopters
list

* Two lines and the date the policy began. Before 2016 the lines should move
* together; the gap is allowed to differ in level, not in slope.
twoway (line never year) (line adopters year), xline(2015.5) legend(order(1 "Never reached" 2 "Reached in 2016"))

* The gap itself is easier to read than two rising lines
generate gap = adopters - never
twoway (connected gap year), xline(2015.5) yline(0)
restore

* A formal version: the gap in each year, relative to 2015, from a regression
quietly regress lsales i.adopter##ib2015.year, vce(cluster firm)
margins adopter, at(year=(2012(1)2021))
marginsplot

* Parallel pre-trends make the DiD design plausible; they do not prove it. The
* gap in mean log sales is between 0.27 and 0.34 in the four years before 2016
* and about 0.43 in 2016, which is the picture the design needs, though four
* points are not many. A policy aimed at firms that were about to grow would
* break the assumption without leaving a trace in the pre-period graph.
`,
  },
  {
    id: "interaction",
    group: "Graphs",
    title: "An interaction, drawn with margins",
    checked: "console",
    text: `* Reading an interaction: does schooling pay the same for women and men?
sysuse labor, clear
drop if missing(wage)
generate lwage = ln(wage)

* Two lines, one for each group, with separate intercepts and slopes
regress lwage c.education##i.female experience, vce(robust)

* The coefficient on the interaction is the difference in slopes. The
* coefficient on 1.female alone is the gap at education = 0, which is outside
* the data (the minimum is 8 years) and has no practical meaning.
summarize education

* Centring makes the main effects interpretable
generate educ_c = education - 13
regress lwage c.educ_c##i.female experience, vce(robust)

* Predicted log wage for each group at each level of schooling
margins female, at(educ_c=(-5(2)6)) 
marginsplot

* The gap by schooling level, with its confidence interval
margins, dydx(female) at(educ_c=(-5(2)6))
marginsplot

* The data were built with a common slope of 0.075 for both sexes and a
* constant gap of -0.11. If the interaction is small and imprecise, the lines
* are close to parallel, and the gap does not change with schooling.
test 1.female#c.educ_c = 0
`,
  },
];
