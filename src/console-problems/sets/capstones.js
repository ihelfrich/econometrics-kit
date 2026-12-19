// Console problems: investigations. See ../schema.js for the shape of a
// problem and docs/curriculum-path.md for the plan. Each investigation runs
// the whole organising contract on one of the Console's simulated datasets:
// question, estimand, source of variation, model, evidence, uncertainty and
// the claim the evidence licenses. Each opens by committing to the estimand
// and the comparison before any outcome is estimated, keeps a sample account
// as N changes, changes one defensible choice, and ends with a licensed
// claim. Parts may carry a `predict` field (a prediction committed before
// the part is checked; see the problem-builder brief).
export const CAPSTONES_PROBLEMS = [
  {
    id: "capstone-tutoring-lottery",
    set: "capstones",
    title: "A tutoring lottery, from estimand to claim",
    level: "Intermediate",
    minutes: 60,
    dataset: "schools",
    skills: [
      "estimand before estimator",
      "unit of assignment",
      "clustered inference",
      "pretest adjustment",
      "pre-specified subgroups",
      "attrition",
      "licensed claims",
    ],
    brief: [
      "A fictional district ran a lottery over its 24 schools: 12 were offered a tutoring program and 12 were not. Twenty pupils in each school took a test before the program and another after it. The data are simulated, so no real pupils or program are described, and the program was built to raise the later score by 4 points for every pupil. You will not need that number until the end, but it lets you see how each choice moves the answer.",
      "This investigation follows the whole chain: what you are estimating, which comparison identifies it, the estimate, its uncertainty, whether it survives a defensible change, and finally what the evidence lets you say. Commit to the estimand and the comparison before you see a single outcome. Keep an eye on N at every step. It changes more than once, and each time for a reason you should be able to state.",
    ],
    starter: `* A tutoring lottery, from estimand to claim
sysuse schools, clear

* Part a: count the units that were assigned
egen schooltag = ____(school)
count if schooltag == 1 & ____

* Part b: balance on the pretest, one row per school
preserve
collapse (mean) pretest treated, by(____)
regress pretest treated
restore

* Part c: the intent-to-treat effect, then with the pretest
regress posttest treated, vce(cluster ____)
scalar se_raw = _se[treated]
regress posttest treated ____, vce(cluster school)
scalar b_anc = _b[treated]

* Part d: the same model on 24 school means
preserve
collapse (mean) posttest pretest treated, by(school)
regress ____
scalar b_school = _b[treated]
scalar se_school = _se[treated]
restore

* Part e: a subgroup named in advance
regress posttest i.treated##i.____ pretest, vce(cluster school)
lincom ____

* Part f: what attrition would do
summarize posttest if treated == 1, detail
scalar cut = r(____)
generate tested = !(treated == 1 & posttest < scalar(cut))
count if !tested
regress tested treated, vce(cluster school)
regress posttest treated pretest ____, vce(cluster school)

* Part g: the interval behind the claim
sysuse schools, clear
regress posttest treated pretest, vce(cluster school)
scalar lo = ____
scalar hi = ____
`,
    parts: [
      {
        id: "a",
        title: "Commit to the estimand and count the units",
        prompt:
          "Because the lottery drew schools rather than pupils, the first count is of schools. Create schooltag with egen's tag() function so that it marks one row per school, then count the tagged rows of schools that were offered the program. Before running anything else, answer the question below: it fixes what every later number is trying to estimate.",
        checks: [
          {
            id: "tag",
            label: "schooltag marks one row for each of the 24 schools",
            kind: "count",
            if: "schooltag == 1",
            equals: 24,
            message:
              "schooltag should equal 1 on exactly one row per school, 24 rows in all. Create it with egen schooltag = tag(school).",
          },
          {
            id: "offered",
            label: "The last count finds the 12 offered schools",
            kind: "value",
            expr: "r(N)",
            equals: 12,
            message:
              "r(N) should be 12. Count the tagged rows where treated is 1; counting every treated row would count pupils, not schools.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Which quantity is this investigation after?",
          answers: [
            "The average effect on pupils' later scores of their school being offered the program, whether or not a given pupil took part",
            "The effect on a pupil's later score of actually attending tutoring sessions",
            "The rise in scores from the pretest to the posttest among pupils in offered schools",
            "The effect the program would have in any school in the country",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The file records which schools were offered the program, not which pupils went to sessions or how often. The effect of attending would need take-up data and an extra assumption. What the lottery identifies directly is the effect of the offer.",
            "A before-after change in offered schools mixes the program with everything else that happened between the two tests: a year of ordinary teaching, growing up, a different test. The schools that were not offered the program are there to remove all of that.",
            "The lottery makes the comparison credible for these 24 schools. Carrying it to other schools is a separate claim about how alike they are, which no output here can settle.",
          ],
          feedback:
            "The lottery assigned an offer to schools, so the target is the effect of that offer on their pupils: an intent-to-treat effect. Writing it down now keeps the analysis from drifting toward a question the design cannot answer.",
        },
        hints: [
          "egen has a function that marks one row in each group. It takes the grouping variable in parentheses.",
          "Join two conditions with &: the row is a school's tagged row, and the school was treated.",
          "egen schooltag = tag(school)\ncount if schooltag == 1 & treated == 1",
        ],
        solution:
          "sysuse schools, clear\negen schooltag = tag(school)\ncount if schooltag == 1 & treated == 1",
        explanation:
          "There are 480 rows but only 24 assignments, 12 of them to the program. Every pupil in a school shares its treatment status, so the lottery made 24 independent draws, and that number, not 480, will govern the precision of everything that follows. It is also the first line of the sample account: 480 pupils, 24 schools, 12 offered.",
      },
      {
        id: "b",
        title: "Choose the comparison, then check the lottery",
        prompt:
          "Decide what you will compare before any outcome appears, then check the lottery on a variable it could not have affected. Collapse the data to one row per school (the school means of pretest and treated), regress the school-mean pretest on treated, and restore the pupil data. restore brings the 480 rows back; the regression results stay in e().",
        checks: [
          {
            id: "n",
            label: "The balance regression uses 24 school means",
            kind: "value",
            expr: "e(N)",
            equals: 24,
            message:
              "The balance regression should have 24 observations, one per school. Collapse by school before you regress.",
          },
          {
            id: "dep",
            label: "Its outcome is the pretest",
            kind: "text",
            expr: "e(depvar)",
            equals: "pretest",
            message:
              "Regress the school-mean pretest on treated: regress pretest treated, straight after the collapse.",
          },
          {
            id: "gap",
            label: "The coefficient is the gap in school-mean pretests",
            kind: "value",
            expr: "_b[treated]",
            message:
              "The coefficient on treated should be the difference in mean pretest between offered and other schools. Collapse pretest and treated by school, then regress pretest on treated alone.",
          },
          {
            id: "back",
            label: "The 480 pupils are back in memory",
            kind: "observations",
            message:
              "After the regression, restore should bring back all 480 pupils. Check that preserve comes before the collapse and restore after the regression.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Which comparison will you use for the program's effect, and with what standard errors?",
          answers: [
            "Pupils in offered schools against pupils in the other schools, with standard errors that treat each school as one cluster",
            "The same comparison of pupils, with heteroskedasticity-robust standard errors that treat each pupil as independent",
            "Pupils in offered schools, before against after the program",
            "Pupils with high and low attendance within the offered schools",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Robust errors allow unequal variances but still treat 480 pupils as 480 independent draws. Pupils in a school share their assignment and their school's circumstances, so their errors move together; the unit of independent variation is the school.",
            "A before-after comparison has no control group, so anything else that changed between the tests would be credited to the program.",
            "Attendance was not assigned, and pupils who attend more differ in ways that also raise scores (in these data, family background), so this comparison would mix the program with who chooses to show up.",
          ],
          feedback:
            "The lottery made offered and other schools alike in expectation, so the comparison across arms identifies the effect of the offer. Because the lottery drew schools, the school is the unit for uncertainty: cluster by school, or work with school means.",
        },
        hints: [
          "collapse (mean) varlist, by(group) replaces the data with one row per group.",
          "The group is school. After the collapse, regress pretest on treated, then restore.",
          "preserve\ncollapse (mean) pretest treated, by(school)\nregress pretest treated\nrestore",
        ],
        solution:
          "preserve\ncollapse (mean) pretest treated, by(school)\nregress pretest treated\nrestore",
        explanation:
          "Offered schools averaged 0.24 points lower on the pretest, with a standard error of 1.62 on 22 residual degrees of freedom: no sign that the lottery favored either arm. N is 24 here because the unit of assignment is the school. A balance check can catch a broken lottery; it cannot show balance on what was not measured. That job is done by the lottery itself, which is why the comparison you chose leans on how assignment happened rather than on this test.",
      },
      {
        id: "c",
        title: "Estimate the effect, then adjust for the pretest",
        prompt:
          "Regress posttest on treated with standard errors clustered by school, and store the standard error of treated as se_raw. Then add pretest to the model, keep the clustering, and store the coefficient on treated as b_anc.",
        predict: {
          kind: "choice",
          prompt:
            "When the pretest joins the model, what will happen to the clustered standard error on treated?",
          answers: [
            "It will shrink by more than a third",
            "It will change by less than ten percent",
            "It will grow, because the model has one more coefficient to estimate",
          ],
          correct: 0,
          reveal:
            "The standard error falls from 2.12 to 1.18, by about 44 percent. The pretest explains more than half of the variation in later scores, including part of each school's shared shock, so much less noise is left to blur the comparison. One extra coefficient costs almost nothing when it explains this much.",
        },
        checks: [
          {
            id: "cluster",
            label: "Errors are clustered by school",
            kind: "text",
            expr: "e(clustvar)",
            equals: "school",
            message:
              "Add vce(cluster school) to both regressions so that the unit of independent variation is the school.",
          },
          {
            id: "nclust",
            label: "The model has 24 clusters",
            kind: "value",
            expr: "e(N_clust)",
            equals: 24,
            message:
              "e(N_clust) should be 24. If it is 480, the cluster variable is the pupil, not the school.",
          },
          {
            id: "se-raw",
            label: "se_raw holds the clustered SE without the pretest",
            kind: "value",
            expr: "scalar(se_raw)",
            message:
              "se_raw should hold the clustered standard error of treated from the model without the pretest. Store it straight after that regression.",
          },
          {
            id: "adjusted",
            label: "The last model adds the pretest",
            kind: "value",
            expr: "_b[treated]",
            message:
              "The last model should regress posttest on treated and pretest, with errors clustered by school.",
          },
          {
            id: "b-anc",
            label: "b_anc holds the adjusted coefficient",
            kind: "value",
            expr: "scalar(b_anc)",
            message:
              "Store the adjusted coefficient straight after the second regression: scalar b_anc = _b[treated].",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the clustered standard error of treated in the model with the pretest? Give two decimals.",
          expr: "_se[treated]",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(se_raw)",
              message:
                "That is the standard error before the pretest was added. The question asks about the adjusted model, the last one you ran.",
            },
            {
              value: 0.67,
              message:
                "0.67 is the conventional standard error of the adjusted model, which treats every pupil as independent. Keep vce(cluster school).",
            },
            {
              expr: "_se[pretest]",
              message:
                "That is the standard error of the pretest's coefficient. Read the treated row.",
            },
          ],
          feedback:
            "1.18 points, against 2.12 without the pretest. The estimate barely moves, from 3.87 to 4.06, because the lottery already balanced the pretest; what changes is the precision.",
        },
        hints: [
          "Clustering goes after a comma: vce(cluster school).",
          "A scalar copies a result: scalar se_raw = _se[treated], straight after the first model.",
          "regress posttest treated, vce(cluster school)\nscalar se_raw = _se[treated]\nregress posttest treated pretest, vce(cluster school)\nscalar b_anc = _b[treated]",
        ],
        solution:
          "regress posttest treated, vce(cluster school)\nscalar se_raw = _se[treated]\nregress posttest treated pretest, vce(cluster school)\nscalar b_anc = _b[treated]",
        explanation:
          "The unadjusted estimate is 3.87 points, with a clustered standard error of 2.12 and a p-value of 0.08. Adding the pretest gives 4.06 with a standard error of 1.18. Under random assignment both estimate the same intent-to-treat effect; the pretest was measured before the program, so holding it fixed does not change what is being estimated, and it removes outcome variance that had nothing to do with the program. The sample account now has two numbers: 480 pupils in the regression, and 24 clusters behind its standard errors, with 23 degrees of freedom for the t statistic. For inference, the smaller number is the one that matters.",
      },
      {
        id: "d",
        title: "Change one defensible choice: analyze the 24 school means",
        prompt:
          "A defensible alternative to clustering is to analyze the unit of assignment directly. Collapse to the school means of posttest, pretest and treated, regress mean posttest on treated and mean pretest with conventional standard errors, store the coefficient and standard error of treated as b_school and se_school, and restore the pupil data.",
        predict: {
          kind: "choice",
          prompt:
            "With 24 rows instead of 480, how will se_school compare with the clustered standard error of 1.18 from part c?",
          answers: [
            "Much larger, at least half as large again",
            "About the same",
            "Much smaller, less than half as large",
          ],
          correct: 1,
          reveal:
            "The school-level standard error is 1.03, a little smaller than 1.18. The 480 pupils never carried 480 independent pieces of information about the program; they carried 24, and clustering had already said so. With schools of equal size the two analyses target the same quantity, so a large gap between them would have been a warning, not a choice.",
        },
        checks: [
          {
            id: "n",
            label: "The model uses 24 school means",
            kind: "value",
            expr: "e(N)",
            equals: 24,
            message:
              "The school-level model should have 24 observations. Collapse posttest, pretest and treated by school before you regress.",
          },
          {
            id: "b-school",
            label: "b_school holds the school-level coefficient",
            kind: "value",
            expr: "scalar(b_school)",
            message:
              "b_school should be the coefficient on treated from regress posttest treated pretest on the school means. Store it before restore.",
          },
          {
            id: "se-school",
            label: "se_school holds its conventional standard error",
            kind: "value",
            expr: "scalar(se_school)",
            message:
              "se_school should be the conventional standard error of treated from the school-level model, with no vce() option.",
          },
          {
            id: "back",
            label: "The 480 pupils are back in memory",
            kind: "observations",
            message:
              "End the part with restore so that the pupil data return for the next part.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many residual degrees of freedom does the school-level model have?",
          expr: "e(df_r)",
          decimals: 0,
          mistakes: [
            {
              value: 477,
              message:
                "477 would be 480 pupils minus three coefficients. This model was fitted to school means, so count schools.",
            },
            {
              value: 23,
              message:
                "23 is the number of clusters minus one, the degrees of freedom the clustered model in part c used. This model has three coefficients on 24 rows.",
            },
          ],
          feedback:
            "24 school means minus three coefficients leaves 21. Every test and interval from this model rests on 21 degrees of freedom, which is honest about how little independent variation the lottery produced.",
        },
        hints: [
          "Use the preserve, collapse, restore pattern from part b, with posttest added to the list.",
          "After the collapse, regress posttest treated pretest, store the two scalars, then restore.",
          "preserve\ncollapse (mean) posttest pretest treated, by(school)\nregress posttest treated pretest\nscalar b_school = _b[treated]\nscalar se_school = _se[treated]\nrestore",
        ],
        solution:
          "preserve\ncollapse (mean) posttest pretest treated, by(school)\nregress posttest treated pretest\nscalar b_school = _b[treated]\nscalar se_school = _se[treated]\nrestore",
        explanation:
          "The school-level estimate is 4.16 with a standard error of 1.03, against 4.06 and 1.18 from pupils with clustered errors. The point estimates differ slightly because the pupil-level model fits the pretest slope within schools as well as between them, while the school model sees only school averages. That they agree within a fraction of a standard error is the robustness result: the conclusion does not hang on how the dependence within schools is handled. Had they disagreed sharply, the next question would have been which schools drive the gap.",
      },
      {
        id: "e",
        title: "A subgroup named in advance",
        prompt:
          "Suppose the district's analysis plan, written before the data arrived, named one subgroup: girls. Fit the adjusted model with treated, female and their interaction (i.treated##i.female) plus the pretest, clustering by school. Then use lincom to estimate the program's effect for girls, the main effect of treated plus the interaction.",
        predict: {
          kind: "choice",
          prompt:
            "How will the standard error of the interaction compare with the 1.18 standard error of the overall effect in part c?",
          answers: [
            "Smaller, because the model now uses more information",
            "About the same",
            "Larger, because it compares two subgroup effects, each estimated on about half the pupils",
          ],
          correct: 2,
          reveal:
            "The interaction's standard error is 1.69, about 1.4 times the 1.18 of the overall effect. A difference between two subgroup effects inherits the noise of both, and each rests on roughly half the data. A study sized to detect an average effect is rarely sized to detect differences in it, which is why a null interaction here says little.",
        },
        checks: [
          {
            id: "interaction",
            label: "The interaction is estimated with the pretest",
            kind: "value",
            expr: "_b[1.treated#1.female]",
            message:
              "The coefficient on 1.treated#1.female should come from regress posttest i.treated##i.female pretest, vce(cluster school).",
          },
          {
            id: "cluster",
            label: "Errors are clustered by school",
            kind: "text",
            expr: "e(clustvar)",
            equals: "school",
            message:
              "Keep vce(cluster school) on the interaction model; the unit of assignment has not changed.",
          },
          {
            id: "girls",
            label: "lincom gives the effect for girls",
            kind: "value",
            expr: "r(estimate)",
            message:
              "r(estimate) should be the effect for girls, from lincom 1.treated + 1.treated#1.female run straight after the interaction model.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The effect is 4.56 for boys and 3.57 for girls, and the interaction is −0.99 with a 95 percent interval from about −4.5 to 2.5. What do the data say about a difference between girls and boys?",
          answers: [
            "The program works for boys but less reliably for girls, since the boys' effect has the smaller p-value",
            "Because the interaction is not significant, the program has the same effect for girls and boys",
            "The difference is estimated too imprecisely to settle: the interval allows no gap at all and also gaps as large as the average effect itself",
            "The program works better for boys, since 4.56 is larger than 3.57",
          ],
          correct: 2,
          answerFeedback: [
            "A difference in significance is not a significant difference. Whether the girls' effect differs from the boys' is the interaction's question, and the interaction is −0.99 with a standard error of 1.69.",
            "Failing to reject zero is not evidence of zero. The interval runs from about −4.5 to 2.5, which includes differences as large as the program's whole average effect.",
            null,
            "The gap of about one point is smaller than its own standard error. Ranking subgroups by point estimates reads noise as a finding.",
          ],
          feedback:
            "Naming girls in advance protects against searching many subgroups until one looks interesting; it does not create the precision to answer the question. The honest summary is the interval for the difference.",
        },
        hints: [
          "Factor-variable notation i.treated##i.female adds both main effects and their interaction.",
          "lincom adds coefficients by name: the effect for girls is 1.treated + 1.treated#1.female.",
          "regress posttest i.treated##i.female pretest, vce(cluster school)\nlincom 1.treated + 1.treated#1.female",
        ],
        solution:
          "regress posttest i.treated##i.female pretest, vce(cluster school)\nlincom 1.treated + 1.treated#1.female",
        explanation:
          "The boys' effect, the coefficient on 1.treated, is 4.56. The girls' effect is 4.56 − 0.99 = 3.57, with a standard error of 1.65. Both are distinguishable from zero, and their difference is not. In these simulated data the program was built with the same effect for every pupil, so the −0.99 is noise; with real data you would not know that, and the interval is all you have. Had the plan named five subgroups, at least one would look different by chance about one time in five at the 5 percent level, which is why a plan names its subgroups in advance and names few of them.",
      },
      {
        id: "f",
        title: "What attrition would do",
        prompt:
          "The lottery protects the comparison only if outcomes are observed for everyone it assigned. Suppose the offered schools had excused their weakest pupils from the later test: the bottom tenth of the posttest among treated pupils. Find that cutoff with summarize, detail, which leaves r(p10), and store it as cut. Mark the pupils who would still be tested, count the missing ones, regress tested on treated to see the gap in testing rates, and finally refit the adjusted model on the tested pupils only.",
        predict: {
          kind: "number",
          prompt:
            "Predict the adjusted estimate (treated, with the pretest, clustered by school) on the pupils who would still be tested. Part c gave 4.06 on everyone. Give one decimal.",
          expr: "_b[treated]",
          decimals: 1,
          reveal:
            "The estimate rises to 4.87, about 0.8 points or 20 percent above the answer on everyone. Nothing about the program changed; only who was measured did. Without the pretest the rise is larger, from 3.87 to 5.93, because the pretest absorbs part of the selection: the excused pupils tended to have low pretests too.",
        },
        checks: [
          {
            id: "tested",
            label: "tested exists",
            kind: "variable",
            name: "tested",
            message:
              "Create tested, equal to 0 for treated pupils below the cutoff and 1 for everyone else: generate tested = !(treated == 1 & posttest < scalar(cut)).",
          },
          {
            id: "missing",
            label: "Twenty-four treated pupils go untested",
            kind: "count",
            if: "tested == 0",
            equals: 24,
            message:
              "Twenty-four treated pupils, the bottom tenth, should have tested equal to 0. Take cut from r(p10) after summarize posttest if treated == 1, detail.",
          },
          {
            id: "n",
            label: "The last model uses the 456 tested pupils",
            kind: "value",
            expr: "e(N)",
            equals: 456,
            message:
              "The last model should use only the pupils who would still be tested: add if tested before the comma.",
          },
          {
            id: "estimate",
            label: "The last model is the adjusted one",
            kind: "value",
            expr: "_b[treated]",
            message:
              "The last model should regress posttest on treated and pretest, on the tested pupils, clustered by school.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By how many points does the adjusted estimate rise when the weakest tenth of treated pupils go untested? Use b_anc from part c. Give two decimals.",
          expr: "_b[treated] - scalar(b_anc)",
          decimals: 2,
          mistakes: [
            {
              expr: "_b[treated]",
              message:
                "That is the new estimate itself. The question asks for the change: subtract b_anc, the estimate on all 480 pupils.",
            },
          ],
          feedback:
            "About 0.81 points of pure selection. The warning was visible before any outcome was compared: 10 percent of one arm missing and none of the other, which the regression of tested on treated shows directly.",
        },
        hints: [
          "summarize posttest if treated == 1, detail leaves the 10th percentile in r(p10).",
          "The tested pupils are everyone except treated pupils below cut. The last model adds if tested before the comma.",
          "summarize posttest if treated == 1, detail\nscalar cut = r(p10)\ngenerate tested = !(treated == 1 & posttest < scalar(cut))\ncount if !tested\nregress tested treated, vce(cluster school)\nregress posttest treated pretest if tested, vce(cluster school)",
        ],
        solution:
          "summarize posttest if treated == 1, detail\nscalar cut = r(p10)\ngenerate tested = !(treated == 1 & posttest < scalar(cut))\ncount if !tested\nregress tested treated, vce(cluster school)\nregress posttest treated pretest if tested, vce(cluster school)",
        explanation:
          "The sample account tells the story: 480 assigned, 456 tested, all 24 of the missing in one arm. The gap in testing rates is −0.10 with a clustered standard error of 0.02, and that is the warning light to look for whenever outcomes are missing. Missingness that depends on the outcome breaks the lottery's guarantee, because the treated pupils who remain are a selected group. Adjusting for the pretest helps only as far as the pretest predicts who went missing. Remedies, such as bounds that trim the other arm or a follow-up of a random sample of the missing, all start from admitting the problem in the sample account.",
      },
      {
        id: "g",
        title: "The claim the evidence licenses",
        prompt:
          "Reload the full data so that no pupil is excluded, refit the adjusted model with errors clustered by school, and store the 95 percent interval for treated as lo and hi. Use invttail(e(df_r), 0.025) for the critical value, which takes the degrees of freedom from the 24 clusters.",
        checks: [
          {
            id: "reloaded",
            label: "The full data are back, without tested",
            kind: "variable",
            name: "tested",
            exists: false,
            message:
              "tested should be gone. Reload with sysuse schools, clear so that the excused pupils come back.",
          },
          {
            id: "n",
            label: "The model uses all 480 pupils",
            kind: "value",
            expr: "e(N)",
            equals: 480,
            message:
              "Refit regress posttest treated pretest, vce(cluster school) on all 480 pupils, with no if condition.",
          },
          {
            id: "lo",
            label: "lo is the lower end of the interval",
            kind: "value",
            expr: "scalar(lo)",
            message:
              "lo should be _b[treated] - invttail(e(df_r), 0.025) * _se[treated], computed straight after the regression.",
          },
          {
            id: "hi",
            label: "hi is the upper end of the interval",
            kind: "value",
            expr: "scalar(hi)",
            message:
              "hi should be _b[treated] + invttail(e(df_r), 0.025) * _se[treated].",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Your interval runs from about 1.6 to 6.5 points. Which claim does this evidence license?",
          answers: [
            "An association: pupils in offered schools scored higher, which may reflect other differences between the schools",
            "A causal effect of attending tutoring, for the pupils in these schools",
            "An intent-to-treat effect: offering the program to these schools raised their pupils' later scores by about 4 points, with an interval from about 1.6 to 6.5",
            "A local effect for compliers: about 4 points for pupils whose tutoring depended on the offer",
            "None: with only 24 schools, nothing causal can be said",
          ],
          correct: 2,
          answerFeedback: [
            "The lottery is what takes you beyond association: offered and other schools differ only by chance, and the balance check found nothing to suggest otherwise. Calling this an association undersells the design.",
            "The data record the offer, not attendance at sessions. The effect of tutoring itself would need take-up data and the assumption that the offer affects scores only through tutoring.",
            null,
            "A complier effect needs a measure of who took up the program, used with the offer as an instrument. Without take-up data the intent-to-treat effect cannot be scaled to compliers.",
            "Few clusters limit precision, and clustering already accounts for that: the interval is wide but excludes zero. A small number of units widens uncertainty; it does not void the design.",
          ],
          feedback:
            "Random assignment of schools identifies the effect of the offer, clustering by school measures its uncertainty honestly, and the estimate survived a school-level reanalysis. The subgroup and attrition parts mark what the claim does not cover: a difference between girls and boys, and any analysis that loses outcomes selectively.",
        },
        hints: [
          "sysuse schools, clear reloads the original 480 pupils.",
          "After the clustered regression, e(df_r) is 23, and invttail(e(df_r), 0.025) is the t critical value.",
          "sysuse schools, clear\nregress posttest treated pretest, vce(cluster school)\nscalar lo = _b[treated] - invttail(e(df_r), 0.025) * _se[treated]\nscalar hi = _b[treated] + invttail(e(df_r), 0.025) * _se[treated]",
        ],
        solution:
          "sysuse schools, clear\nregress posttest treated pretest, vce(cluster school)\nscalar lo = _b[treated] - invttail(e(df_r), 0.025) * _se[treated]\nscalar hi = _b[treated] + invttail(e(df_r), 0.025) * _se[treated]",
        explanation:
          "The interval runs from 1.61 to 6.51 points on 23 degrees of freedom, and it contains the 4 points the data were built with. The claim concerns the offer, for these schools and pupils, measured by one test after one program year. It does not say what tutoring does for a pupil who attends, whether the effect differs for girls and boys, or what would happen in another district.",
      },
    ],
    takeaway:
      "A lottery over schools licenses an intent-to-treat claim about the offer, with uncertainty measured at the level of the school; adjusting for a pretest buys precision without changing the target. It does not license claims about attending, about subgroup differences the study cannot resolve, or about samples that lost outcomes selectively, and the sample account is where those losses show.",
  },
  {
    id: "capstone-returns-to-schooling",
    set: "capstones",
    title: "What is a year of school worth? OLS, ability and an instrument",
    level: "Advanced",
    minutes: 70,
    dataset: "labor",
    skills: [
      "estimand before estimator",
      "sign of omitted-variable bias",
      "first-stage strength",
      "two-stage least squares",
      "endogeneity tests and power",
      "bias amplification",
      "complier effects",
    ],
    brief: [
      "A survey of 600 fictional workers records hourly wages, years of schooling, experience and whether each worker grew up near a college. The data are simulated, and that is useful here: they were built so that a year of schooling raises the log wage by exactly 0.075, while an unobserved ability raises both schooling and wages. Growing up near a college raises schooling and, by construction, does nothing else to wages. You can therefore hold each estimator against a known answer, which real data never allow.",
      "Work through the whole chain: commit to the target, argue the direction of the OLS bias before you see it, test the instrument's strength, estimate the return by two-stage least squares, ask whether the data can even tell the two estimators apart, change one defensible choice, and end with the claim the instrument licenses. Watch N. Some workers have no wage, and not every regression in this investigation drops them on its own.",
    ],
    starter: `* What is a year of school worth?
sysuse labor, clear

* Part a: the outcome, the controls and who is missing
generate lwage = ____
generate exp2 = experience^2
count if ____

* Part b: ordinary least squares
regress lwage education experience exp2 female, vce(____)
scalar b_ols = _b[education]

* Part c: is the instrument as good as random, and is it strong?
regress female near_college, vce(robust)
scalar bal_female = _b[near_college]
regress education near_college experience exp2 female ____, vce(robust)
test ____

* Part d: two-stage least squares
ivregress 2sls lwage experience exp2 female (____ = ____), vce(robust)

* Part e: can the data tell OLS and 2SLS apart?
estat ____

* Part f: add a family-background control to both estimators
regress lwage education experience exp2 female parent_educ, vce(robust)
scalar b_ols2 = _b[education]
ivregress 2sls lwage experience exp2 female ____ (education = near_college), vce(robust)

* Part g: the interval behind the claim
ivregress 2sls lwage experience exp2 female (education = near_college), vce(robust)
scalar lo = ____
scalar hi = ____
`,
    parts: [
      {
        id: "a",
        title: "Commit to the target and account for the sample",
        prompt:
          "Create lwage, the natural log of the hourly wage, and exp2, experience squared. Then count the workers whose lwage is missing. Answer the question below before estimating anything: it fixes what every later estimate is trying to hit.",
        checks: [
          {
            id: "lwage",
            label: "lwage exists",
            kind: "variable",
            name: "lwage",
            message: "Create the outcome with generate lwage = ln(wage).",
          },
          {
            id: "exp2",
            label: "exp2 exists",
            kind: "variable",
            name: "exp2",
            message:
              "Create the square of experience: generate exp2 = experience^2.",
          },
          {
            id: "missing",
            label: "The last count finds the 14 workers without a wage",
            kind: "value",
            expr: "r(N)",
            equals: 14,
            message:
              "r(N) should come from count if missing(lwage): 14 workers did not report a wage.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Which quantity is this investigation after?",
          answers: [
            "The causal effect of one more year of schooling on a worker's log wage",
            "The difference in average log wages between workers with more and less schooling",
            "The effect of growing up near a college on wages",
            "How well schooling predicts wages",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "That is what a regression of log wage on schooling reports, and it is a comparison, not an effect: workers with more schooling also differ in ability. Naming it as the target would make OLS right by definition and the question uninteresting.",
            "Proximity to a college is the instrument, not the target. Its effect on wages matters only as a step toward the effect of schooling.",
            "Prediction is a fine question, and OLS answers it well. But a decision about funding schooling needs to know what happens to wages when schooling changes, and that is a causal question.",
          ],
          feedback:
            "The target is what an extra year of schooling does to the log wage, a causal quantity. Every estimate below is judged by how close it can get to that target, and under what assumption.",
        },
        hints: [
          "ln() takes the natural log; a missing wage gives a missing log wage.",
          "missing(lwage) is true where lwage has no value.",
          "generate lwage = ln(wage)\ngenerate exp2 = experience^2\ncount if missing(lwage)",
        ],
        solution:
          "sysuse labor, clear\ngenerate lwage = ln(wage)\ngenerate exp2 = experience^2\ncount if missing(lwage)",
        explanation:
          "Fourteen of 600 workers have no wage, so any model with lwage uses at most 586. That number matters again in part c: regress and ivregress drop those rows from wage models on their own, but a regression of schooling on the instrument needs no wage and will use all 600 unless told otherwise.",
      },
      {
        id: "b",
        title: "Ordinary least squares, and the sign of its bias",
        prompt:
          "Regress lwage on education, experience, exp2 and female with robust standard errors, and store the coefficient on education as b_ols. Commit to a prediction first: ability is missing from this model, and it raises both schooling and wages.",
        predict: {
          kind: "choice",
          prompt:
            "Relative to the true return of 0.075, where will the OLS coefficient on education land?",
          answers: [
            "Above 0.075",
            "Close to 0.075, since experience and sex are controlled",
            "Below 0.075",
          ],
          correct: 0,
          reveal:
            "OLS gives 0.103, about 0.028 above the truth, more than a third too high. The omitted-variable formula says the bias is the effect of ability on wages times the slope of ability on schooling, given the controls. Both are positive here, so the bias is positive, and controls unrelated to ability cannot remove it.",
        },
        checks: [
          {
            id: "n",
            label: "The model uses the 586 workers with a wage",
            kind: "value",
            expr: "e(N)",
            equals: 586,
            message:
              "The model should use 586 workers, everyone with a wage. If N differs, check that the outcome is lwage.",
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
            id: "coef",
            label: "The coefficient matches the specification",
            kind: "value",
            expr: "_b[education]",
            message:
              "Regress lwage on education, experience, exp2 and female, with nothing else in the model.",
          },
          {
            id: "b-ols",
            label: "b_ols holds the OLS coefficient",
            kind: "value",
            expr: "scalar(b_ols)",
            message:
              "Store the coefficient straight after the regression: scalar b_ols = _b[education].",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By what exact percent does one more year of schooling raise the hourly wage, according to OLS? Compute 100 × (exp(b) − 1) and give one decimal.",
          expr: "100 * (exp(_b[education]) - 1)",
          decimals: 1,
          mistakes: [
            {
              expr: "100 * _b[education]",
              message:
                "That is 100 times the coefficient, the log-point approximation. For a coefficient near 0.10 it understates the exact percent change by about half a point; the question asks for 100 × (exp(b) − 1).",
            },
            {
              expr: "_b[education]",
              message:
                "That is the coefficient, in log points. Convert it into a percent change in the wage.",
            },
          ],
          feedback:
            "About 10.9 percent per year, if OLS were right. The next parts ask how much of that is ability.",
        },
        hints: [
          "The robust option is vce(robust).",
          "Store the coefficient straight after the regression: scalar b_ols = _b[education].",
          "regress lwage education experience exp2 female, vce(robust)\nscalar b_ols = _b[education]",
        ],
        solution:
          "regress lwage education experience exp2 female, vce(robust)\nscalar b_ols = _b[education]",
        explanation:
          "OLS compares the log wages of workers who differ by a year of schooling but share experience and sex. Those workers also differ in ability, so the comparison gives 0.103: a causal return of 0.075 plus about 0.028 of ability. N is 586 because the 14 workers without a wage drop out. Nothing in the output warns of the bias. The robust standard error of 0.0065 describes sampling noise around a biased number, and a narrow interval around the wrong value is still wrong.",
      },
      {
        id: "c",
        title: "The instrument: as good as random, and strong?",
        prompt:
          "An instrument must shift schooling and be unrelated to everything else that sets wages. The second condition cannot be tested, but a trait fixed before schooling gives a partial check: regress female on near_college with robust errors and store the coefficient as bal_female. Then run the first stage, schooling on near_college and the controls with robust errors, on the same 586 workers who have a wage (add if !missing(lwage)), and test near_college.",
        predict: {
          kind: "choice",
          prompt:
            "How strong will the instrument be, judged by the F statistic on near_college in the first stage?",
          answers: [
            "Weak: F below 10",
            "Adequate: F between 10 and 30",
            "Strong: F above 30",
          ],
          correct: 2,
          reveal:
            "F is 34.2: growing up near a college adds about a year of schooling, with a t statistic of 5.8. A strong first stage limits the bias of 2SLS toward OLS in finite samples. It says nothing about whether proximity reaches wages by some other route.",
        },
        checks: [
          {
            id: "balance",
            label: "bal_female holds the balance coefficient",
            kind: "value",
            expr: "scalar(bal_female)",
            message:
              "bal_female should be the coefficient on near_college from regress female near_college, vce(robust).",
          },
          {
            id: "dep",
            label: "The first stage has education as its outcome",
            kind: "text",
            expr: "e(depvar)",
            equals: "education",
            message:
              "The first stage regresses education on near_college, experience, exp2 and female.",
          },
          {
            id: "n",
            label: "The first stage uses the same 586 workers",
            kind: "value",
            expr: "e(N)",
            equals: 586,
            message:
              "The first stage should use the 586 workers in the wage models. Add if !missing(lwage) before the comma; without it the regression uses all 600.",
          },
          {
            id: "fs",
            label: "The first-stage coefficient matches",
            kind: "value",
            expr: "_b[near_college]",
            message:
              "The coefficient on near_college should come from the first stage with experience, exp2 and female as controls, on the 586 workers with a wage.",
          },
          {
            id: "F",
            label: "r(F) is the test of near_college",
            kind: "value",
            expr: "r(F)",
            message:
              "r(F) should come from test near_college, run straight after the first stage.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the F statistic for near_college in the first stage? Give one decimal.",
          expr: "r(F)",
          decimals: 1,
          mistakes: [
            {
              value: 36.6,
              message:
                "36.6 is the F on all 600 workers. The second stage can use only the 586 with a wage, so the first stage should use the same rows: add if !missing(lwage).",
            },
            {
              expr: "_b[near_college] / _se[near_college]",
              message:
                "That is the t statistic. With one instrument, the F statistic is its square.",
            },
            {
              expr: "_b[near_college]",
              message:
                "That is the first-stage coefficient, the extra years of schooling. The question asks for the F test.",
            },
          ],
          feedback:
            "34.2, comfortably above the usual threshold of 10. On all 600 workers the F would be 36.6. The gap is small here, but a first stage on different rows from the second is a different regression, and in other data the gap can be large.",
        },
        hints: [
          "if !missing(lwage) goes after the variable list and before the comma.",
          "test near_college, run straight after the first stage, leaves the F statistic in r(F).",
          "regress female near_college, vce(robust)\nscalar bal_female = _b[near_college]\nregress education near_college experience exp2 female if !missing(lwage), vce(robust)\ntest near_college",
        ],
        solution:
          "regress female near_college, vce(robust)\nscalar bal_female = _b[near_college]\nregress education near_college experience exp2 female if !missing(lwage), vce(robust)\ntest near_college",
        explanation:
          "Workers who grew up near a college are 10.4 percentage points more likely to be women (robust standard error 0.042, p = 0.014). In these data the instrument was drawn independently of everything, so this is a chance imbalance, the kind a 5 percent test produces about one time in twenty. It is a reason to keep female in both stages, which the model does. The first stage shows about 1.04 extra years of schooling for those near a college, with F = 34.2 on the 586 workers who also have a wage. Relevance is now established; exclusion still rests on an argument about how proximity could otherwise reach wages.",
      },
      {
        id: "d",
        title: "Two-stage least squares",
        prompt:
          "Estimate the return to schooling by two-stage least squares: education instrumented by near_college, with experience, exp2 and female as exogenous controls and robust standard errors.",
        predict: {
          kind: "choice",
          prompt:
            "OLS had a standard error of 0.0065 on education. What will the 2SLS standard error be?",
          answers: [
            "About the same",
            "About twice as large",
            "Four or more times as large",
          ],
          correct: 2,
          reveal:
            "It is 0.028, about 4.4 times the OLS standard error. 2SLS uses only the part of schooling that moves with the instrument, about 6 percent of its variation here, and pays for that in precision. Removing a bias and keeping precision rarely come together.",
        },
        checks: [
          {
            id: "cmd",
            label: "The model is estimated by ivregress",
            kind: "text",
            expr: "e(cmd)",
            equals: "ivregress",
            message:
              "Use ivregress 2sls with education instrumented: (education = near_college).",
          },
          {
            id: "instd",
            label: "Education is the instrumented variable",
            kind: "text",
            expr: "e(instd)",
            equals: "education",
            message:
              "Put education on the left inside the parentheses and near_college on the right.",
          },
          {
            id: "n",
            label: "The model uses 586 workers",
            kind: "value",
            expr: "e(N)",
            equals: 586,
            message:
              "The 2SLS model should use the 586 workers with a wage, as OLS did.",
          },
          {
            id: "coef",
            label: "The 2SLS coefficient matches",
            kind: "value",
            expr: "_b[education]",
            message:
              "Keep experience, exp2 and female as controls outside the parentheses, and no other variables.",
          },
          {
            id: "se",
            label: "Standard errors are robust",
            kind: "value",
            expr: "_se[education]",
            message: "Add vce(robust) after the comma.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the 2SLS estimate of the return to a year of schooling? Give three decimals.",
          expr: "_b[education]",
          decimals: 3,
          mistakes: [
            {
              expr: "scalar(b_ols)",
              message:
                "That is the OLS estimate from part b. Read the education row of the ivregress output.",
            },
            {
              expr: "_se[education]",
              message:
                "That is the standard error. The estimate is in the Coefficient column.",
            },
          ],
          feedback:
            "0.080, close to the 0.075 used to build the data and well below OLS. Its 95 percent interval, from about 0.024 to 0.135, contains both the truth and the OLS estimate.",
        },
        hints: [
          "The endogenous variable and its instrument go in parentheses: (education = near_college).",
          "Exogenous controls sit outside the parentheses, before them.",
          "ivregress 2sls lwage experience exp2 female (education = near_college), vce(robust)",
        ],
        solution:
          "ivregress 2sls lwage experience exp2 female (education = near_college), vce(robust)",
        explanation:
          "With one instrument, 2SLS is the reduced form, the effect of proximity on the log wage (0.083), divided by the first stage (1.04 years): about 0.080. It compares workers who grew up near a college with those who did not and credits the whole wage gap to the extra schooling, which is legitimate only if proximity affects wages through schooling alone. The estimate lands near the truth because the data were built that way, and the price is a standard error four times that of OLS.",
      },
      {
        id: "e",
        title: "Can the data tell the two estimators apart?",
        prompt:
          "You know from the construction that OLS is biased; ask whether the data alone could show it: straight after the 2SLS model, run estat endogenous, which tests whether education can be treated as exogenous. With robust errors it reports a robust score test and a robust regression F test.",
        predict: {
          kind: "choice",
          prompt:
            "OLS is 0.103 and 2SLS is 0.080. Will the endogeneity test reject exogeneity at the 5 percent level?",
          answers: [
            "Yes: a gap of 0.023 is large for a return to schooling",
            "No: the gap is small next to the imprecision of 2SLS",
          ],
          correct: 1,
          reveal:
            "The test gives p = 0.39, far from the 5 percent line. The gap between the estimators is smaller than one standard error of their difference, because 2SLS is so imprecise. The data cannot detect a bias that you know is there.",
        },
        checks: [
          {
            id: "p",
            label: "The endogeneity test has been run",
            kind: "value",
            expr: "r(p_regF)",
            message:
              "Run estat endogenous straight after the 2SLS model of part d; it leaves r(p_regF) when the errors are robust.",
          },
          {
            id: "F",
            label: "Its F statistic matches",
            kind: "value",
            expr: "r(regF)",
            message:
              "The test should follow the 2SLS model with experience, exp2 and female as controls and robust errors.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the p-value of the robust regression F test of exogeneity? Give two decimals.",
          expr: "r(p_regF)",
          decimals: 2,
          mistakes: [
            {
              expr: "r(regF)",
              message:
                "That is the F statistic. The p-value is beside it in parentheses.",
            },
          ],
          feedback:
            "0.39: no evidence against exogeneity, though OLS is too high by more than a third by construction. A failure to reject is a statement about the test's power, not a certificate for OLS.",
        },
        hints: [
          "estat commands run after the estimation they describe.",
          "The command is estat endogenous, straight after ivregress.",
          "estat endogenous",
        ],
        solution: "estat endogenous",
        explanation:
          "The endogeneity test compares OLS with 2SLS. If education is exogenous, both are consistent and OLS is more precise; if it is not, only 2SLS is consistent. The test's power depends on how precisely 2SLS is estimated, and with an instrument that explains about 6 percent of the variation in schooling, it is low. Choosing OLS because this test does not reject would mean taking the biased estimate because the unbiased one is noisy. The decision belongs to the argument about ability, which is why you made it in part b, before any test.",
      },
      {
        id: "f",
        title: "Change one defensible choice: a family-background control",
        prompt:
          "Suppose a referee asks you to control for family background, so you add parent_educ to both models. Rerun OLS with it and store the coefficient on education as b_ols2, then rerun 2SLS with parent_educ as an exogenous control. In these simulated data a parent's schooling shifts the worker's schooling but has no effect of its own on wages and is unrelated to ability.",
        predict: {
          kind: "choice",
          prompt:
            "What will adding parent_educ do to the OLS coefficient on education, 0.103?",
          answers: [
            "Move it toward 0.075, since one more background variable is controlled",
            "Leave it essentially unchanged",
            "Move it further from 0.075",
          ],
          correct: 2,
          reveal:
            "Adding parent_educ pushes OLS up to 0.110, further from the truth. Holding parent_educ fixed removes part of the variation in schooling that had nothing to do with ability, so the variation that remains is more heavily driven by ability. A control that predicts the treatment but not the outcome amplifies the bias it was meant to reduce.",
        },
        checks: [
          {
            id: "b-ols2",
            label: "b_ols2 holds OLS with parent_educ",
            kind: "value",
            expr: "scalar(b_ols2)",
            message:
              "b_ols2 should be the coefficient on education from regress lwage education experience exp2 female parent_educ, vce(robust).",
          },
          {
            id: "cmd",
            label: "The last model is 2SLS",
            kind: "text",
            expr: "e(cmd)",
            equals: "ivregress",
            message:
              "Finish the part with the 2SLS model that includes parent_educ.",
          },
          {
            id: "insts",
            label: "parent_educ is an exogenous control in 2SLS",
            kind: "text",
            expr: "e(insts)",
            contains: "parent_educ",
            message:
              "Put parent_educ among the controls outside the parentheses, so that it enters both stages.",
          },
          {
            id: "coef",
            label: "The 2SLS coefficient matches",
            kind: "value",
            expr: "_b[education]",
            message:
              "The 2SLS model should have experience, exp2, female and parent_educ as controls and (education = near_college).",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "2SLS barely moves (0.080 to 0.077) while OLS moves away from the truth. Why the difference?",
          answers: [
            "parent_educ is collinear with education, which inflates the OLS coefficient",
            "OLS uses all the variation in schooling, including the part driven by ability, and the control shrinks the clean part; 2SLS uses only the variation from proximity, which the control leaves almost untouched",
            "parent_educ is a confounder, so the change in OLS is the bias it removes",
            "2SLS ignores control variables",
          ],
          correct: 1,
          answerFeedback: [
            "Collinearity inflates standard errors, not coefficients, and the OLS standard error barely moved (0.0065 to 0.0070). The coefficient moved because the mix of variation behind it changed.",
            null,
            "A confounder affects both schooling and wages. parent_educ affects only schooling here, so controlling for it removes no bias, and the change took OLS away from 0.075, not toward it.",
            "Controls enter both stages of 2SLS, and they matter little here because proximity is nearly unrelated to parent_educ in these data (a coefficient of −0.38 with p = 0.14), so the instrumented variation is nearly the same with or without it.",
          ],
          feedback:
            "The robustness check did its job: 2SLS is stable to a defensible control, and OLS is not. A control is good or bad according to its place in the causal structure, not according to whether it is significant. parent_educ even gets a significant negative coefficient in OLS (−0.014), because among workers with equal schooling, a better-educated parent signals lower ability.",
        },
        hints: [
          "Add parent_educ to the OLS variable list and store the scalar straight after.",
          "In ivregress, parent_educ goes with the other controls, outside the parentheses.",
          "regress lwage education experience exp2 female parent_educ, vce(robust)\nscalar b_ols2 = _b[education]\nivregress 2sls lwage experience exp2 female parent_educ (education = near_college), vce(robust)",
        ],
        solution:
          "regress lwage education experience exp2 female parent_educ, vce(robust)\nscalar b_ols2 = _b[education]\nivregress 2sls lwage experience exp2 female parent_educ (education = near_college), vce(robust)",
        explanation:
          "OLS moves from 0.103 to 0.110, and 2SLS from 0.080 to 0.077; both models still use 586 workers. Changing one defensible choice tests which conclusions depend on it. Here the instrumental-variables conclusion survives and the OLS one gets worse, for a reason you can name: the control removes good variation in schooling and leaves the bad. In real data you would not know parent_educ's place in the causal structure for certain, which is why the argument for each control has to be made out loud.",
      },
      {
        id: "g",
        title: "The claim the instrument licenses",
        prompt:
          "Refit the main 2SLS model from part d and store its 95 percent interval for education as lo and hi. ivregress reports z statistics, so use invnormal(0.975) for the critical value.",
        checks: [
          {
            id: "cmd",
            label: "The model is the main 2SLS specification",
            kind: "value",
            expr: "_b[education]",
            message:
              "Refit ivregress 2sls lwage experience exp2 female (education = near_college), vce(robust), without parent_educ.",
          },
          {
            id: "lo",
            label: "lo is the lower end of the interval",
            kind: "value",
            expr: "scalar(lo)",
            message:
              "lo should be _b[education] - invnormal(0.975) * _se[education], computed straight after the 2SLS model.",
          },
          {
            id: "hi",
            label: "hi is the upper end of the interval",
            kind: "value",
            expr: "scalar(hi)",
            message:
              "hi should be _b[education] + invnormal(0.975) * _se[education].",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The interval runs from about 0.024 to 0.135. Which claim does the evidence license?",
          answers: [
            "An association between schooling and wages, of about 8 percent a year",
            "The average causal return to schooling for all 600 workers",
            "An intent-to-treat effect of growing up near a college",
            "A causal return for compliers, the workers whose schooling was raised by growing up near a college: about 8 percent a year with a wide interval, provided proximity affects wages only through schooling",
            "None, because the exclusion restriction cannot be tested",
          ],
          correct: 3,
          answerFeedback: [
            "The instrument is what moves the claim beyond association: under the exclusion restriction, the wage gap by proximity is caused by the schooling gap. If you reject that restriction, the 2SLS number has no clear meaning at all, not even as an association.",
            "2SLS weights workers by how much proximity changed their schooling. Workers who would have reached the same schooling anyway contribute nothing. In these data everyone has the same return, so the distinction does not bite; in real data returns differ, and it does.",
            "The effect of proximity on wages is the reduced form, 0.083 in log points. It is a legitimate intent-to-treat effect, but the question was about schooling, and 2SLS rescales the reduced form by the first stage to answer it.",
            null,
            "An assumption that cannot be tested can still be supported. The restriction is argued from what else proximity could do to wages: local labor markets, family wealth, school quality. A claim conditional on a stated and argued assumption is still a claim.",
          ],
          feedback:
            "With a binary instrument that can only raise schooling, 2SLS estimates a weighted average return for the workers whose schooling the instrument moved. The claim is causal, local and conditional, and its interval is wide enough to include the OLS estimate.",
        },
        hints: [
          "invnormal(0.975) is about 1.96.",
          "scalar lo = _b[education] - invnormal(0.975) * _se[education], and hi with a plus.",
          "ivregress 2sls lwage experience exp2 female (education = near_college), vce(robust)\nscalar lo = _b[education] - invnormal(0.975) * _se[education]\nscalar hi = _b[education] + invnormal(0.975) * _se[education]",
        ],
        solution:
          "ivregress 2sls lwage experience exp2 female (education = near_college), vce(robust)\nscalar lo = _b[education] - invnormal(0.975) * _se[education]\nscalar hi = _b[education] + invnormal(0.975) * _se[education]",
        explanation:
          "The interval is 0.024 to 0.135 in log points: a year of schooling raises the wage by somewhere between about 2.5 and 14.5 percent for compliers. That is a weak answer to a policy question, and an honest one. The sample account behind it: 600 workers surveyed, 586 with a wage, and the same 586 in both stages.",
      },
    ],
    takeaway:
      "OLS answers a comparison question; with ability omitted it overstates the return, and nothing in its output, including an endogeneity test, shows that. An instrument licenses a causal claim for compliers, bought with a large loss of precision and resting on an exclusion restriction that is argued, not tested.",
  },
  {
    id: "capstone-firm-policy-trends",
    set: "capstones",
    title: "A support policy for firms: when parallel trends does the work",
    level: "Advanced",
    minutes: 70,
    dataset: "firms",
    skills: [
      "estimand before estimator",
      "pooled and fixed-effects comparisons",
      "difference-in-differences",
      "clustering by firm",
      "pre-trend checks and their power",
      "comparison groups",
      "log points and percent",
    ],
    brief: [
      "Sixty fictional firms are followed from 2012 to 2021, and a support policy reached 20 of them in 2016 and another 20 in 2019; the remaining 20 never received it. The data are simulated: the policy was built to raise log sales by 0.09, firms differ in an unobserved quality that also raises sales, and sales grow over time for everyone. Knowing the answer lets you watch each estimator miss it or find it, and then watch the key assumption fail without the usual check noticing.",
      "Commit to the target and the comparison before estimating anything, then estimate in steps, each removing one source of confounding: a pooled comparison, firm fixed effects, then year effects as well. Check the trends before the policy, change the comparison group, break parallel trends on purpose, and end with the claim. N changes several times; at each step, say which firms and which years are in.",
    ],
    starter: `* A support policy for firms
sysuse firms, clear

* Part a: the outcome, each firm's adoption year, and the cohorts
generate lsales = ln(sales)
bysort firm: egen first = min(cond(policy == 1, year, .))
replace first = ____ if missing(first)
egen tagf = tag(firm)
count if tagf == 1 & first == ____

* Part b: a pooled comparison, then firm fixed effects
regress lsales policy, vce(cluster firm)
scalar b_pooled = _b[policy]
xtset ____ ____
xtreg lsales policy, fe vce(cluster firm)

* Part c: firm and year effects together
xtreg lsales policy ____, fe vce(cluster firm)

* Part d: trends before the policy, 2016 adopters against never-treated firms
generate adopt16 = first == 2016
generate trend16 = (year - 2012) * adopt16
xtreg lsales trend16 i.year if first != 2019 & ____, fe vce(cluster firm)

* Part e: the same design against two comparison groups
xtreg lsales policy i.year if first != 2019, fe vce(cluster firm)
scalar b_never = _b[policy]
xtreg lsales policy i.year if ____, fe vce(cluster firm)

* Part f: break parallel trends on purpose
generate lsales_alt = lsales + ____ * (year - 2012) * adopt16
xtreg lsales_alt policy i.year if first != 2019, fe vce(cluster firm)
scalar b_broken = _b[policy]
xtreg lsales_alt trend16 i.year if first != 2019 & year < 2016, fe vce(cluster firm)

* Part g: the interval behind the claim
xtreg lsales policy i.year, fe vce(cluster firm)
scalar lo = ____
scalar hi = ____
`,
    parts: [
      {
        id: "a",
        title: "Commit to the target, and sort the firms into cohorts",
        prompt:
          "Start by creating lsales, the log of sales. The starter finds each firm's first policy year; firms that never adopt get a missing value, so set it to 0 for them. Tag one row per firm and count the firms that adopted in 2016. Then answer the question below, before any regression.",
        checks: [
          {
            id: "lsales",
            label: "lsales exists",
            kind: "variable",
            name: "lsales",
            message: "Create the outcome with generate lsales = ln(sales).",
          },
          {
            id: "never",
            label: "Never-treated firms are coded 0",
            kind: "count",
            if: "first == 0",
            equals: 200,
            message:
              "The 20 never-treated firms should have first equal to 0 on all 200 of their rows. Replace the missing values of first with 0.",
          },
          {
            id: "cohort",
            label: "The last count finds the 20 firms that adopted in 2016",
            kind: "value",
            expr: "r(N)",
            equals: 20,
            message:
              "r(N) should be 20, the number of firms (not firm-years) that adopted in 2016. Count tagged rows only: count if tagf == 1 & first == 2016.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Which quantity is the target?",
          answers: [
            "The average effect of the policy on log sales for the firms that received it, in the years it was in force",
            "The average effect the policy would have had on all 60 firms, including those that never received it",
            "The difference in average log sales between firm-years with and without the policy",
            "The effect of firm quality on sales",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The never-treated firms never show what the policy does to them. Extending the effect to them means assuming it would be the same, which the design does not support. Difference-in-differences targets the treated firms.",
            "That is a comparison across firms and years, and firms differ in quality and in when they are observed. It is what the pooled regression in part b computes, and why it is not the target.",
            "Firm quality is a nuisance here: it raises sales and differs across firms, and the design is chosen to remove it, not to estimate it.",
          ],
          feedback:
            "The target is the average effect on the treated firm-years. Every estimator below is a different attempt to build their counterfactual: what those firms' sales would have been without the policy.",
        },
        hints: [
          "replace changes values where a condition holds; the condition is already written.",
          "egen's tag() marks one row per firm, so count if tagf == 1 & first == 2016 counts firms.",
          "generate lsales = ln(sales)\nbysort firm: egen first = min(cond(policy == 1, year, .))\nreplace first = 0 if missing(first)\negen tagf = tag(firm)\ncount if tagf == 1 & first == 2016",
        ],
        solution:
          "sysuse firms, clear\ngenerate lsales = ln(sales)\nbysort firm: egen first = min(cond(policy == 1, year, .))\nreplace first = 0 if missing(first)\negen tagf = tag(firm)\ncount if tagf == 1 & first == 2016",
        explanation:
          "There are 600 firm-years: 60 firms observed for 10 years, in three cohorts of 20 (adopting in 2016, adopting in 2019, never). Coding the never-treated as 0 rather than missing matters in part e, where adopters are selected with first != 0: a missing value would pass that test, since Stata treats missing as larger than any number. The tag makes the count 20 firms rather than the 200 rows those firms contribute.",
      },
      {
        id: "b",
        title: "Two comparisons that fail",
        prompt:
          "Regress lsales on policy across all firm-years with errors clustered by firm, and store the coefficient as b_pooled. Then declare the panel with xtset firm year and estimate with firm fixed effects, still clustering by firm.",
        predict: {
          kind: "choice",
          prompt:
            "The policy was built to add 0.09. Where will the firm fixed-effects estimate land?",
          answers: [
            "Close to 0.09, since fixed effects remove quality",
            "Well above 0.09",
            "Below 0.09",
          ],
          correct: 1,
          reveal:
            "The fixed-effects estimate is 0.373, four times the truth. Fixed effects remove the gaps between firms, but the comparison is now each adopter's policy years against its own earlier years, and sales grow every year for everyone. The policy is confounded with time.",
        },
        checks: [
          {
            id: "pooled",
            label: "b_pooled holds the pooled coefficient",
            kind: "value",
            expr: "scalar(b_pooled)",
            message:
              "b_pooled should be the coefficient from regress lsales policy, vce(cluster firm), stored straight after it.",
          },
          {
            id: "cmd",
            label: "The last model is a panel model",
            kind: "text",
            expr: "e(cmd)",
            equals: "xtreg",
            message:
              "Declare the panel with xtset firm year, then run xtreg lsales policy, fe vce(cluster firm).",
          },
          {
            id: "fe",
            label: "The fixed-effects coefficient matches",
            kind: "value",
            expr: "_b[policy]",
            message:
              "The fixed-effects model should have policy as its only regressor, with the fe option and no year effects yet.",
          },
          {
            id: "nclust",
            label: "Errors are clustered on 60 firms",
            kind: "value",
            expr: "e(N_clust)",
            equals: 60,
            message: "Add vce(cluster firm) to the fixed-effects model.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "What still confounds the fixed-effects estimate?",
          answers: [
            "Firm quality, which fixed effects cannot remove",
            "Growth common to all firms: policy years are later years, and later years have higher sales for every firm",
            "Too few firms for fixed effects to work",
            "Clustering by firm, which biases the coefficient",
          ],
          correct: 1,
          answerFeedback: [
            "Quality is constant over time within a firm, so the firm effects absorb it completely. What they cannot absorb is anything that changes over time.",
            null,
            "Sixty firms over ten years is plenty for a within-firm comparison. The problem is not precision but what the within comparison compares.",
            "Clustering changes standard errors, never coefficients, so the coefficient is 0.373 with or without it.",
          ],
          feedback:
            "Within each adopting firm, the policy switches on in later years, when sales were higher anyway. The firm effects removed the confounding across firms and left the confounding across years.",
        },
        hints: [
          "xtset takes the panel identifier and then the time variable.",
          "The fixed-effects estimator is xtreg with the fe option; vce(cluster firm) goes in the same option list.",
          "regress lsales policy, vce(cluster firm)\nscalar b_pooled = _b[policy]\nxtset firm year\nxtreg lsales policy, fe vce(cluster firm)",
        ],
        solution:
          "regress lsales policy, vce(cluster firm)\nscalar b_pooled = _b[policy]\nxtset firm year\nxtreg lsales policy, fe vce(cluster firm)",
        explanation:
          "The pooled estimate, 0.446, compares policy firm-years with all others, mixing the policy with chance differences between the firms in each cohort and with growth over time. Fixed effects remove the first and give 0.373; the second remains. Both use all 600 firm-years and 60 clusters. Neither is close to 0.09, and neither output says so.",
      },
      {
        id: "c",
        title: "Firm and year effects: difference-in-differences",
        prompt:
          "Add year effects (i.year) to the fixed-effects model, clustering by firm. With firm and year effects, the policy coefficient compares the change in adopters' sales after adoption with the change over the same years in firms not yet treated or never treated.",
        predict: {
          kind: "number",
          prompt:
            "Predict the policy coefficient once year effects join the firm effects. Give two decimals.",
          expr: "_b[policy]",
          decimals: 2,
          reveal:
            "With year effects the coefficient is 0.106, within one standard error (0.022) of the 0.09 used to build the data. Year effects absorb the growth common to all firms, leaving the adopters' change relative to the comparison firms' change. That is difference-in-differences, and parallel trends is the assumption that lets the comparison firms' change stand in for the adopters' missing counterfactual.",
        },
        checks: [
          {
            id: "cmd",
            label: "The model is a panel model",
            kind: "text",
            expr: "e(cmd)",
            equals: "xtreg",
            message: "Use xtreg lsales policy i.year, fe vce(cluster firm).",
          },
          {
            id: "coef",
            label: "The policy coefficient includes year effects",
            kind: "value",
            expr: "_b[policy]",
            message:
              "Add i.year to the fixed-effects model so that each year has its own intercept.",
          },
          {
            id: "se",
            label: "Errors are clustered by firm",
            kind: "value",
            expr: "_se[policy]",
            message:
              "Keep vce(cluster firm), so that each firm's ten years are allowed to be correlated.",
          },
          {
            id: "n",
            label: "The model uses all 600 firm-years",
            kind: "value",
            expr: "e(N)",
            equals: 600,
            message:
              "This model uses every firm-year; do not add an if condition.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "Convert the coefficient into an exact percent effect on sales, 100 × (exp(b) − 1). Give one decimal.",
          expr: "100 * (exp(_b[policy]) - 1)",
          decimals: 1,
          mistakes: [
            {
              expr: "100 * _b[policy]",
              message:
                "That is 100 times the coefficient, the log-point approximation. The exact percent change is 100 × (exp(b) − 1), which is larger for a positive coefficient.",
            },
            {
              expr: "_b[policy]",
              message: "That is the coefficient in log points, not a percent.",
            },
          ],
          feedback:
            "The policy raised sales by about 11.2 percent. For a coefficient this small the log-point reading is close, but percent and log points are different units, and reporting one as the other is a common slip.",
        },
        hints: [
          "Year effects enter as factor variables: i.year.",
          "Keep fe and vce(cluster firm) in the options.",
          "xtreg lsales policy i.year, fe vce(cluster firm)",
        ],
        solution: "xtreg lsales policy i.year, fe vce(cluster firm)",
        explanation:
          "The three estimates, 0.446, 0.373 and 0.106, come from the same 600 firm-years; each adds a set of comparisons that removes a confounder. Clustering by firm lets each firm's errors be correlated across its ten years, as they are here, because firm size drifts as a random walk. With staggered adoption this two-way estimator can mislead when effects differ across cohorts or grow over time, since already-treated firms then serve as controls. In these data the effect is the same for every firm in every year, so the estimator is safe, and part e checks it against cleaner comparisons.",
      },
      {
        id: "d",
        title: "Check the trends before the policy",
        prompt:
          "Parallel trends concerns the path without the policy, so look at years when no firm in the comparison had it: compare the 2016 adopters with the never-treated firms over 2012 to 2015, before either had the policy. The starter creates adopt16 and trend16, the years since 2012 for the 2016 adopters and zero for everyone else. Regress lsales on trend16 with firm and year effects, clustering by firm, on the never-treated and 2016 firms before 2016. The coefficient on trend16 is the difference in yearly growth between the two groups before adoption.",
        predict: {
          kind: "choice",
          prompt:
            "Will the test reject equal trends before the policy at the 5 percent level?",
          answers: ["Yes", "No"],
          correct: 1,
          reveal:
            "The test does not reject: the difference in yearly growth is −0.016 with a standard error of 0.022, which is what parallel trends predicts. How much that is worth depends on how large a violation the test could have detected, which part f measures.",
        },
        checks: [
          {
            id: "trend16",
            label: "trend16 exists",
            kind: "variable",
            name: "trend16",
            message:
              "Create trend16 = (year - 2012) * adopt16, as in the starter.",
          },
          {
            id: "n",
            label: "The test uses 160 firm-years",
            kind: "value",
            expr: "e(N)",
            equals: 160,
            message:
              "Keep the never-treated and 2016 firms (first != 2019) in the years before 2016 (year < 2016).",
          },
          {
            id: "nclust",
            label: "It has 40 firm clusters",
            kind: "value",
            expr: "e(N_clust)",
            equals: 40,
            message:
              "The test should cluster on the 40 firms in the comparison: vce(cluster firm).",
          },
          {
            id: "coef",
            label: "The trend difference matches",
            kind: "value",
            expr: "_b[trend16]",
            message:
              "Regress lsales on trend16 and i.year with firm fixed effects on that sample.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many firm-years does the pre-trend test use?",
          expr: "e(N)",
          decimals: 0,
          mistakes: [
            {
              value: 400,
              message:
                "400 is every year of the 40 firms in the comparison. The test uses only the years before 2016.",
            },
            {
              value: 240,
              message:
                "240 is all 60 firms over four years. The 2019 adopters are left out, so that the comparison is between the 2016 adopters and the never-treated firms.",
            },
            {
              value: 600,
              message:
                "600 is the whole panel. The test keeps two cohorts and four years.",
            },
          ],
          feedback:
            "160: 40 firms, 20 adopting in 2016 and 20 never treated, over four years before the policy. Every check of an assumption is run on some sample, and this one is small.",
        },
        hints: [
          "The years before the policy are year < 2016.",
          "Join the two conditions with &: first != 2019 & year < 2016.",
          "xtreg lsales trend16 i.year if first != 2019 & year < 2016, fe vce(cluster firm)",
        ],
        solution:
          "generate adopt16 = first == 2016\ngenerate trend16 = (year - 2012) * adopt16\nxtreg lsales trend16 i.year if first != 2019 & year < 2016, fe vce(cluster firm)",
        explanation:
          "The check compares the growth of log sales for the 2016 adopters with that of the never-treated firms, before any policy. A difference near zero is consistent with parallel trends, but the assumption concerns the years after 2016, which no data can show: the adopters' path without the policy after 2016 is exactly the counterfactual that is missing. A pre-trend test checks a prediction of the assumption, not the assumption itself.",
      },
      {
        id: "e",
        title: "Change one defensible choice: the comparison group",
        prompt:
          "The 2016 adopters can be compared with two different groups. First, against the never-treated firms over all ten years; store the coefficient as b_never. Then against the 2019 adopters, using only the years before 2019, when those firms were not yet treated (firms with first != 0, years before 2019).",
        predict: {
          kind: "choice",
          prompt:
            "Will the two estimates differ by more than one standard error, about 0.035?",
          answers: ["Yes", "No"],
          correct: 1,
          reveal:
            "They are 0.121 against the never-treated firms and 0.090 against the not-yet-treated ones, a difference of 0.031, just under one standard error. Two comparison groups with different reasons to be good counterfactuals give similar answers. That is reassuring, and it is not proof: both rest on a parallel-trends assumption about the same adopters.",
        },
        checks: [
          {
            id: "never",
            label: "b_never holds the estimate against never-treated firms",
            kind: "value",
            expr: "scalar(b_never)",
            message:
              "b_never should be the policy coefficient from xtreg lsales policy i.year if first != 2019, fe vce(cluster firm).",
          },
          {
            id: "n",
            label: "The last model uses 280 firm-years",
            kind: "value",
            expr: "e(N)",
            equals: 280,
            message:
              "The not-yet-treated comparison keeps the 40 adopting firms (first != 0) in the seven years before 2019 (year < 2019).",
          },
          {
            id: "coef",
            label: "The not-yet-treated estimate matches",
            kind: "value",
            expr: "_b[policy]",
            message:
              "Use the same model, xtreg lsales policy i.year with fe and vce(cluster firm), on that sample.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "What do the two comparisons assume?",
          answers: [
            "The never-treated comparison needs parallel trends; the not-yet-treated one does not, since both of its groups adopt",
            "Each needs the 2016 adopters to have followed its comparison group's trend had they not adopted; the not-yet-treated firms may be more alike to them, since they too chose to adopt",
            "Neither needs an assumption, since the policy's timing was set by the government",
            "The not-yet-treated comparison is biased, because its firms are eventually treated",
          ],
          correct: 1,
          answerFeedback: [
            "Both are difference-in-differences comparisons and both need parallel trends. The 2019 adopters are untreated in the years used, so they play exactly the role the never-treated firms play in the other comparison.",
            null,
            "Timing set from outside helps the argument, but the comparison firms' change must still stand in for the adopters' counterfactual change.",
            "Not-yet-treated firms are valid controls in the years before they adopt. The trouble comes when already-treated firms serve as controls, which two-way fixed effects can do under staggered adoption.",
          ],
          feedback:
            "Agreement between comparison groups that are plausible for different reasons is evidence that neither is badly off. It cannot rule out a violation that both share.",
        },
        hints: [
          "Adopters only means first != 0; before 2019 means year < 2019.",
          "Store b_never straight after the first model.",
          "xtreg lsales policy i.year if first != 2019, fe vce(cluster firm)\nscalar b_never = _b[policy]\nxtreg lsales policy i.year if first != 0 & year < 2019, fe vce(cluster firm)",
        ],
        solution:
          "xtreg lsales policy i.year if first != 2019, fe vce(cluster firm)\nscalar b_never = _b[policy]\nxtreg lsales policy i.year if first != 0 & year < 2019, fe vce(cluster firm)",
        explanation:
          "The two comparisons rest on different samples: 400 firm-years (40 firms over ten years) against the never-treated, 280 (40 firms over seven years) against the not-yet-treated. Each estimate is near the 0.09 used to build the data, and their difference is within sampling noise.",
      },
      {
        id: "f",
        title: "Break parallel trends on purpose",
        prompt:
          "Create lsales_alt, which adds 0.03 for every year since 2012 to the log sales of the 2016 adopters only. The policy's effect is untouched: you have only put the adopters on a steeper path they would have followed anyway. Rerun the never-treated difference-in-differences on lsales_alt and store its coefficient as b_broken, then rerun the pre-trend test of part d on lsales_alt.",
        predict: {
          kind: "number",
          prompt:
            "Predict b_broken, the difference-in-differences estimate on lsales_alt. Part e gave 0.121 on the real data. Give two decimals.",
          expr: "scalar(b_broken)",
          decimals: 2,
          reveal:
            "The estimate on the altered outcome is 0.271, more than double the 0.121 on the real data. The extra 0.03 a year accumulates: the adopters' average policy year is five years later than their average year before the policy, so the estimate absorbs 0.15 of trend. Nothing about the policy changed.",
        },
        checks: [
          {
            id: "alt",
            label: "lsales_alt exists",
            kind: "variable",
            name: "lsales_alt",
            message:
              "Create lsales_alt = lsales + 0.03 * (year - 2012) * adopt16.",
          },
          {
            id: "broken",
            label: "b_broken holds the estimate on lsales_alt",
            kind: "value",
            expr: "scalar(b_broken)",
            message:
              "b_broken should be the policy coefficient from xtreg lsales_alt policy i.year if first != 2019, fe vce(cluster firm). Check that lsales_alt adds 0.03 per year.",
          },
          {
            id: "pre",
            label: "The pre-trend test is rerun on lsales_alt",
            kind: "value",
            expr: "_b[trend16]",
            message:
              "Finish with the part d test on the altered outcome: xtreg lsales_alt trend16 i.year if first != 2019 & year < 2016, fe vce(cluster firm).",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "On lsales_alt the pre-trend coefficient is 0.014 with a standard error of 0.022. What does this show?",
          answers: [
            "The violation was too small to matter",
            "The pre-trend test missed a violation that more than doubled the estimate: with 40 firms and four years before the policy it has little power against a trend of this size",
            "The test is broken, since it should detect any change in trends",
            "Parallel trends holds for lsales_alt, because the test does not reject",
          ],
          correct: 1,
          answerFeedback: [
            "It added 0.15 to an effect of 0.09, an error larger than the effect itself.",
            null,
            "The coefficient moved by exactly the 0.03 you added, so the test works as designed. But 0.03 a year is under one and a half standard errors from zero, and the real pre-trend happened to sit at −0.016, which partly masked it.",
            "You built lsales_alt to violate parallel trends, so this is a case where a non-rejection is simply wrong. A test that does not reject cannot certify its null.",
          ],
          feedback:
            "This is what it means for parallel trends to do the work: the estimate is exactly as good as an assumption the data can only partly check. A pre-trend test that passes is weak evidence when plausible violations are smaller than what it can detect.",
        },
        hints: [
          "The blank in the generate line is the yearly slope you are adding.",
          "The two models are those of parts e and d, with lsales_alt as the outcome.",
          "generate lsales_alt = lsales + 0.03 * (year - 2012) * adopt16\nxtreg lsales_alt policy i.year if first != 2019, fe vce(cluster firm)\nscalar b_broken = _b[policy]\nxtreg lsales_alt trend16 i.year if first != 2019 & year < 2016, fe vce(cluster firm)",
        ],
        solution:
          "generate lsales_alt = lsales + 0.03 * (year - 2012) * adopt16\nxtreg lsales_alt policy i.year if first != 2019, fe vce(cluster firm)\nscalar b_broken = _b[policy]\nxtreg lsales_alt trend16 i.year if first != 2019 & year < 2016, fe vce(cluster firm)",
        explanation:
          "A steady differential trend of 0.03 a year moved the estimate by 0.15 and the pre-trend coefficient by 0.03. The real pre-trend was −0.016, so the altered one is 0.014, nowhere near significant. With real data you would see only the second number. There are responses, such as adding group-specific linear trends or bounding the effect under a limited violation, but each replaces one assumption with another, and each has to be stated.",
      },
      {
        id: "g",
        title: "The claim the evidence licenses",
        prompt:
          "Refit the two-way fixed-effects model of part c on the real lsales with all 60 firms, clustering by firm, and store its 95 percent interval as lo and hi with invttail(e(df_r), 0.025).",
        checks: [
          {
            id: "dep",
            label: "The outcome is the real log sales",
            kind: "text",
            expr: "e(depvar)",
            equals: "lsales",
            message:
              "Refit the model on lsales, not lsales_alt: xtreg lsales policy i.year, fe vce(cluster firm).",
          },
          {
            id: "n",
            label: "The model uses all 600 firm-years",
            kind: "value",
            expr: "e(N)",
            equals: 600,
            message: "Use every firm-year: no if condition.",
          },
          {
            id: "lo",
            label: "lo is the lower end of the interval",
            kind: "value",
            expr: "scalar(lo)",
            message:
              "lo should be _b[policy] - invttail(e(df_r), 0.025) * _se[policy], computed straight after the model.",
          },
          {
            id: "hi",
            label: "hi is the upper end of the interval",
            kind: "value",
            expr: "scalar(hi)",
            message:
              "hi should be _b[policy] + invttail(e(df_r), 0.025) * _se[policy].",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The interval runs from about 0.063 to 0.149 in log points. Which claim does the evidence license?",
          answers: [
            "An association between the policy and sales, nothing more",
            "A causal effect for the firms that received the policy: sales about 11 percent higher in the years it was in force, if their sales would otherwise have followed the comparison firms' path",
            "An intent-to-treat effect of announcing the policy",
            "A local effect for compliers",
            "None, because the pre-trend test cannot prove parallel trends",
          ],
          correct: 1,
          answerFeedback: [
            "Firm and year effects plus parallel trends turn the comparison into an estimate of what the policy did to the adopters. Calling it an association throws the design away; the right move is to state the assumption that carries it.",
            null,
            "Eligibility and receipt did not differ here: the policy was either in force for a firm or not. An intent-to-treat effect belongs to designs where an offer and its take-up can differ.",
            "A complier effect needs an instrument that moves some units into treatment. This design compares the same firms over time against other firms, with no instrument.",
            "The assumption cannot be proven, and part f showed how much it matters. But a causal claim conditional on a stated assumption, with the evidence for and against it laid out, is exactly what this design licenses.",
          ],
          feedback:
            "The claim is an average effect on the treated firms, conditional on parallel trends, with an interval of roughly 6.5 to 16 percent. Part f is the reason to say the 'if' out loud.",
        },
        hints: [
          "The model is the one from part c.",
          "After xtreg with clustering, e(df_r) is the number of firms minus one.",
          "xtreg lsales policy i.year, fe vce(cluster firm)\nscalar lo = _b[policy] - invttail(e(df_r), 0.025) * _se[policy]\nscalar hi = _b[policy] + invttail(e(df_r), 0.025) * _se[policy]",
        ],
        solution:
          "xtreg lsales policy i.year, fe vce(cluster firm)\nscalar lo = _b[policy] - invttail(e(df_r), 0.025) * _se[policy]\nscalar hi = _b[policy] + invttail(e(df_r), 0.025) * _se[policy]",
        explanation:
          "Sixty firms, 600 firm-years and 59 degrees of freedom for the clustered interval, which runs from 0.063 to 0.149 and contains the 0.09 the data were built with. The estimate describes the 40 adopting firms in their policy years. It says nothing directly about firms that never adopted, and its credibility rests on the comparison firms' path standing in for the adopters'.",
      },
    ],
    takeaway:
      "Firm effects remove what is fixed and year effects remove what is common; what is left identifies the policy's effect on adopters only under parallel trends. A pre-trend test that passes is evidence, not proof, and it can miss a violation large enough to double the estimate.",
  },
  {
    id: "capstone-records-against-trial",
    set: "capstones",
    title:
      "Prescribing records against a trial: what adjustment can and cannot do",
    level: "Intermediate",
    minutes: 60,
    dataset: "health",
    skills: [
      "estimand before estimator",
      "selection on observables",
      "confounding by indication",
      "overlap and common support",
      "experimental benchmarks",
      "sample accounting",
      "licensed claims",
    ],
    brief: [
      "Most questions about treatments are answered from records, not trials: patients whose doctors chose to prescribe, compared with patients whose doctors did not. This investigation builds such a record from a simulated blood-pressure trial, so that the observational answer can be held against the randomized one. The 360 patients are fictional, and the drug was built to lower systolic pressure at 12 weeks by 8 mmHg.",
      "The records follow a guideline: never prescribe below an entry pressure of 145, always prescribe above 160, and leave the decision to the doctor in between. You will keep the trial patients whose assignment the guideline would allow, which is the file a records analyst would see. In the 145 to 160 band the doctor's decision was in fact the trial's coin flip. The analyst would not know that; they would have to assume that, given what the records show, doctors' choices were unrelated to how patients would have fared. That assumption, selection on observables, is the subject of the investigation.",
    ],
    starter: `* Prescribing records against a trial
sysuse health, clear

* Part a: build the records file and account for it
keep if (treated == 1 & bp_before >= ____) | (treated == 0 & bp_before <= ____)
count if missing(bp_after)

* Part b: where the two groups overlap
summarize bp_before if treated == 1
summarize bp_before if treated == 0
count if inrange(bp_before, ____, ____)

* Part c: the naive comparison, then adjustment without entry pressure
regress bp_after treated, vce(robust)
scalar b_naive = _b[treated]
regress bp_after treated ____, vce(robust)
scalar b_partial = _b[treated]

* Part d: adjust for entry pressure as well
regress bp_after treated ____, vce(robust)

* Part e: the trial benchmark
preserve
sysuse health, clear
regress ____
scalar bench = _b[treated]
restore

* Part f: estimate only where the groups overlap
regress bp_after treated bp_before age female smoker ____, vce(robust)

* Part g: the interval behind the claim
scalar lo = ____
scalar hi = ____
`,
    parts: [
      {
        id: "a",
        title: "Build the records and commit to a target",
        prompt:
          "Keep the patients the guideline allows: treated patients with an entry pressure (bp_before) of at least 145, and untreated patients with an entry pressure of at most 160. Then count those with no 12-week reading. Answer the question below before estimating anything.",
        checks: [
          {
            id: "records",
            label: "The records file holds 264 patients",
            kind: "observations",
            equals: 264,
            message:
              "The records file should hold 264 patients. Keep treated patients with bp_before >= 145 and untreated patients with bp_before <= 160.",
          },
          {
            id: "missing",
            label: "The last count finds 14 patients without a 12-week reading",
            kind: "value",
            expr: "r(N)",
            equals: 14,
            message:
              "r(N) should come from count if missing(bp_after), run on the records file after the keep.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Which quantity are you after?",
          answers: [
            "The average effect of the drug on 12-week pressure for the patients in these records",
            "The difference in average 12-week pressure between prescribed and unprescribed patients",
            "The drop in pressure from entry to 12 weeks among prescribed patients",
            "The effect of the guideline on prescribing",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "That is what the records show directly, and it compares patients who differ in why they were prescribed. Naming it as the target would make the naive comparison right by definition.",
            "Pressure falls without the drug too: by about 4 mmHg in these data, and through regression toward the mean in any data where patients are selected for high readings. A before-after change among the treated has no comparison group.",
            "The guideline is how prescribing was decided, which matters for the design. It is not the outcome you care about.",
          ],
          feedback:
            "The target is the drug's average effect on pressure for these patients, a causal quantity. Part f will show that the records support only part of that target without leaning on a model.",
        },
        hints: [
          "Each side of the | is one group: treated with a high enough entry pressure, or untreated with a low enough one.",
          "The thresholds are 145 for prescribed patients and 160 for unprescribed ones.",
          "keep if (treated == 1 & bp_before >= 145) | (treated == 0 & bp_before <= 160)\ncount if missing(bp_after)",
        ],
        solution:
          "sysuse health, clear\nkeep if (treated == 1 & bp_before >= 145) | (treated == 0 & bp_before <= 160)\ncount if missing(bp_after)",
        explanation:
          "Of 360 trial patients, 264 enter the records; the other 96 were assigned against what the guideline allows, treated below 145 or untreated above 160. Fourteen of the 264 left before the 12-week reading, so models of the outcome will use 250. Write both numbers down: a coefficient is not read until its N is known.",
      },
      {
        id: "b",
        title: "Choose the comparison, and see where it is possible",
        prompt:
          "Summarize entry pressure separately for prescribed and unprescribed patients, then count the patients whose entry pressure lies between 145 and 160, the band where both groups occur.",
        checks: [
          {
            id: "band",
            label: "The last count finds the 170 patients in the overlap band",
            kind: "value",
            expr: "r(N)",
            equals: 170,
            message:
              "r(N) should come from count if inrange(bp_before, 145, 160), the patients whose entry pressure lies in the band where both groups occur.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Prescribed patients have entry pressures from 145 up; unprescribed ones up to 160. Which comparison will you use?",
          answers: [
            "All prescribed against all unprescribed patients",
            "Prescribed against unprescribed patients with the same entry pressure, age, sex and smoking, since the guideline says prescribing depended on entry pressure",
            "Prescribed patients above 160 against unprescribed patients below 145",
            "Each prescribed patient's pressure before and after",
          ],
          correct: 1,
          answerFeedback: [
            "Prescribed patients started with higher pressure, and that carries into the 12-week reading. The simple comparison would set the drug's effect against that head start.",
            null,
            "These are the patients with the least in common: their entry pressures do not overlap at all. Any difference between them mixes the drug with a gap of 15 mmHg or more in where they started.",
            "Pressure changes over 12 weeks without the drug, so a before-after change credits that drift to the drug.",
          ],
          feedback:
            "The guideline tells you what drove prescribing, so compare like with like on entry pressure and the other recorded traits. The counts show where that comparison has patients on both sides.",
        },
        hints: [
          "summarize with an if condition describes one group at a time; read Min and Max.",
          "inrange(x, a, b) is true when x lies between a and b, inclusive.",
          "summarize bp_before if treated == 1\nsummarize bp_before if treated == 0\ncount if inrange(bp_before, 145, 160)",
        ],
        solution:
          "summarize bp_before if treated == 1\nsummarize bp_before if treated == 0\ncount if inrange(bp_before, 145, 160)",
        explanation:
          "Prescribed patients averaged 154.9 at entry and unprescribed ones 145.3, a head start of almost 10 mmHg. Prescribed patients' entry pressure starts at 145 and unprescribed patients' stops at 160, so 170 patients sit in the band where both occur, and 94 sit where only one group exists. Below 145 there is no prescribed patient to compare with, and above 160 no unprescribed one; any estimate for those patients comes from a model's extrapolation rather than from a comparison.",
      },
      {
        id: "c",
        title:
          "The naive comparison, and adjustment that misses the key variable",
        prompt:
          "Regress bp_after on treated with robust errors and store the coefficient as b_naive. Then add age, female and smoker, the recorded traits other than entry pressure, and store the new coefficient as b_partial.",
        predict: {
          kind: "choice",
          prompt:
            "The drug lowers pressure by 8 mmHg. What sign will the naive difference (prescribed minus unprescribed) have?",
          answers: [
            "Clearly negative, near −8",
            "Negative but smaller than 8 in size",
            "Positive",
          ],
          correct: 2,
          reveal:
            "The naive difference is +1.98: prescribed patients end the 12 weeks with higher pressure than the others. They started almost 10 mmHg higher, and the drug's 8-point effect does not overcome that head start. A records analysis without adjustment would conclude that the drug does nothing, or harm.",
        },
        checks: [
          {
            id: "naive",
            label: "b_naive holds the simple difference",
            kind: "value",
            expr: "scalar(b_naive)",
            message:
              "b_naive should be the coefficient from regress bp_after treated, vce(robust), stored straight after it.",
          },
          {
            id: "partial",
            label:
              "b_partial holds the estimate adjusted for age, sex and smoking",
            kind: "value",
            expr: "scalar(b_partial)",
            message:
              "b_partial should come from regress bp_after treated age female smoker, vce(robust). Leave bp_before out of this model.",
          },
          {
            id: "n",
            label: "The model uses the 250 patients with a 12-week reading",
            kind: "value",
            expr: "e(N)",
            equals: 250,
            message:
              "The model should use 250 patients. If it uses more or fewer, check that you are working on the records file from part a.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Adjusting for age, sex and smoking moves the estimate only from +1.98 to +1.57. Why so little?",
          answers: [
            "Age, sex and smoking are unrelated to 12-week pressure",
            "They are only weakly related to entry pressure, so holding them fixed removes only a small part of the gap in entry pressure that drove prescribing",
            "The drug has no effect in these patients",
            "Robust standard errors absorb the adjustment",
          ],
          correct: 1,
          answerFeedback: [
            "Age and smoking both raise pressure in these data. The issue is that they explain little of the variation in entry pressure, the variable prescribing was based on: in the records, age and entry pressure have a correlation of only 0.16.",
            null,
            "You know from the trial's construction that the drug lowers pressure by 8 mmHg. The estimate is near zero because of who was prescribed, not because of the drug.",
            "Standard errors do not change coefficients; the coefficient moved little because the controls carry little of the confounding.",
          ],
          feedback:
            "This is the case selection on observables cannot rule out, seen from the inside. Had the records lacked entry pressure, adjustment for its correlates would have left most of the bias in place, and nothing in the output would have said so.",
        },
        hints: [
          "Store each coefficient straight after its regression.",
          "The second model adds age, female and smoker after treated.",
          "regress bp_after treated, vce(robust)\nscalar b_naive = _b[treated]\nregress bp_after treated age female smoker, vce(robust)\nscalar b_partial = _b[treated]",
        ],
        solution:
          "regress bp_after treated, vce(robust)\nscalar b_naive = _b[treated]\nregress bp_after treated age female smoker, vce(robust)\nscalar b_partial = _b[treated]",
        explanation:
          "Both models use 250 patients: the 264 in the records minus the 14 without a 12-week reading. The estimates are +1.98 and +1.57, with standard errors near 1.6. Adjustment did what adjustment can do, removing the part of the confounding that runs through the variables included. Age is correlated with entry pressure, so the estimate moved a little in the right direction, and a little is all.",
      },
      {
        id: "d",
        title: "Adjust for entry pressure",
        prompt:
          "Add bp_before to the adjusted model: regress bp_after on treated, bp_before, age, female and smoker with robust errors.",
        predict: {
          kind: "number",
          prompt:
            "Predict the coefficient on treated once entry pressure is held fixed. Give one decimal.",
          expr: "_b[treated]",
          decimals: 1,
          reveal:
            "Holding entry pressure fixed gives −7.66. Entry pressure was the confounder, and holding it fixed recovers an estimate close to the 8 mmHg the drug was built to deliver. That worked because prescribing depended on a variable the records contain, and because 12-week pressure depends almost linearly on entry pressure, so the model can bridge patients without an exact match.",
        },
        checks: [
          {
            id: "coef",
            label: "The coefficient on treated holds entry pressure fixed",
            kind: "value",
            expr: "_b[treated]",
            message:
              "Regress bp_after on treated, bp_before, age, female and smoker, with vce(robust).",
          },
          {
            id: "bp",
            label: "Entry pressure is in the model",
            kind: "value",
            expr: "_b[bp_before]",
            message: "Add bp_before to the list of controls.",
          },
          {
            id: "n",
            label: "The model uses 250 patients",
            kind: "value",
            expr: "e(N)",
            equals: 250,
            message:
              "The model should use the 250 patients in the records with a 12-week reading; do not add an if condition yet.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the adjusted coefficient on treated? Give two decimals.",
          expr: "_b[treated]",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(b_naive)",
              message:
                "That is the naive difference from part c. Read the treated row of the model with bp_before.",
            },
            {
              expr: "scalar(b_partial)",
              message:
                "That is the estimate adjusted for age, sex and smoking only. This model also holds entry pressure fixed.",
            },
            {
              expr: "_b[bp_before]",
              message:
                "That is the coefficient on entry pressure. The question asks about treated.",
            },
          ],
          feedback:
            "Holding entry pressure fixed gives −7.66 mmHg: adjusting for the variable that drove prescribing reverses the sign of the naive estimate.",
        },
        hints: [
          "bp_before joins the variables after treated.",
          "Keep vce(robust).",
          "regress bp_after treated bp_before age female smoker, vce(robust)",
        ],
        solution:
          "regress bp_after treated bp_before age female smoker, vce(robust)",
        explanation:
          "Each mmHg of entry pressure adds about 0.98 mmHg at 12 weeks, so the prescribed patients' head start carried almost entirely into the outcome. Holding entry pressure fixed compares patients who started in the same place. The estimate rests on two things the output cannot verify: that no unrecorded factor influenced both prescribing and 12-week pressure, and that the linear model is right where the groups do not overlap.",
      },
      {
        id: "e",
        title: "Check against the trial",
        prompt:
          "A records analyst never gets this check, but you can. Preserve the records, load the full trial, regress bp_after on treated with robust errors, store the coefficient as bench, and restore the records.",
        predict: {
          kind: "choice",
          prompt:
            "Will the trial's estimate lie within one standard error (about 1.4 mmHg) of your adjusted records estimate of −7.66?",
          answers: ["Yes", "No"],
          correct: 0,
          reveal:
            "The trial gives −8.88, 1.22 mmHg from the records estimate and inside one standard error. In these data, adjustment recovered the randomized answer to within noise. That agreement is a property of how the records were built, and part c showed that a records analyst cannot see it from the inside.",
        },
        checks: [
          {
            id: "bench",
            label: "bench holds the trial's estimate",
            kind: "value",
            expr: "scalar(bench)",
            message:
              "bench should be the coefficient on treated from regress bp_after treated, vce(robust), run on the full trial after sysuse health, clear.",
          },
          {
            id: "n",
            label: "The benchmark uses the 342 trial patients with a reading",
            kind: "value",
            expr: "e(N)",
            equals: 342,
            message:
              "The benchmark regression should run on the full trial, where 342 of 360 patients have a 12-week reading. Load the trial between preserve and restore.",
          },
          {
            id: "restored",
            label: "The 264 records are back in memory",
            kind: "observations",
            equals: 264,
            message:
              "End the part with restore, so that the records file returns for the next part.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Your adjusted records estimate is −7.66 and the trial gives −8.88. What should a records analyst take from exercises like this one?",
          answers: [
            "Adjusted records estimates match trials, so trials are unnecessary",
            "Adjustment can recover a causal effect when everything that drove treatment is recorded, and whether it is recorded is an assumption the records cannot test",
            "Records estimates are always biased, so they should never be used",
            "The gap of 1.22 shows that the records estimate is biased",
          ],
          correct: 1,
          answerFeedback: [
            "It matched here because prescribing depended only on a recorded variable, by construction. Part c showed what happens when the key variable is missing: the output looks just as tidy and the answer is wrong.",
            null,
            "Part d shows that adjustment can work: with the right variables, adjustment came within sampling noise of the trial. The difficulty is knowing whether you have the right variables, not that adjustment never works.",
            "The two estimates differ by less than one standard error of either. Sampling noise alone produces gaps of that size routinely.",
          ],
          feedback:
            "A benchmark against an experiment, where one exists, is the strongest evidence for an observational design. Without one, the case rests on knowing how treatment was decided, here the guideline, and on arguing that nothing unrecorded entered the decision.",
        },
        hints: [
          "preserve keeps a copy of the records; restore brings it back after you have looked at the trial.",
          "The benchmark is the simple difference in the trial: regress bp_after treated, vce(robust).",
          "preserve\nsysuse health, clear\nregress bp_after treated, vce(robust)\nscalar bench = _b[treated]\nrestore",
        ],
        solution:
          "preserve\nsysuse health, clear\nregress bp_after treated, vce(robust)\nscalar bench = _b[treated]\nrestore",
        explanation:
          "The trial estimate uses 342 patients, the 360 less 18 without a 12-week reading, and needs no adjustment, because a coin rather than a doctor decided treatment. The records estimate uses 250 patients and needs entry pressure. preserve and restore let you visit the full trial without losing the records: 264 rows come back, and the benchmark stays in e() and in bench.",
      },
      {
        id: "f",
        title:
          "Change one defensible choice: estimate only where the groups overlap",
        prompt:
          "The adjusted model compares patients across the whole range of entry pressure, but below 145 and above 160 one group is absent and the linear model fills in. Refit it only for patients whose entry pressure lies between 145 and 160.",
        predict: {
          kind: "choice",
          prompt:
            "How will the standard error on treated compare with that of the full records model, 1.40?",
          answers: [
            "Smaller, because the comparison is cleaner",
            "Larger, because fewer patients remain",
          ],
          correct: 1,
          reveal:
            "It rises to 1.49 as the sample falls from 250 to 160, and the estimate moves to −6.97. Dropping the patients with no counterpart costs a little precision and removes the dependence on extrapolation. It also changes the target, from all patients in the records to patients in the band.",
        },
        checks: [
          {
            id: "n",
            label: "The model uses the 160 patients in the band with a reading",
            kind: "value",
            expr: "e(N)",
            equals: 160,
            message:
              "Add if inrange(bp_before, 145, 160) before the comma, keeping the same controls.",
          },
          {
            id: "coef",
            label: "The overlap estimate matches",
            kind: "value",
            expr: "_b[treated]",
            message:
              "The model should be regress bp_after treated bp_before age female smoker if inrange(bp_before, 145, 160), vce(robust).",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many patients does the overlap model use?",
          expr: "e(N)",
          decimals: 0,
          mistakes: [
            {
              value: 170,
              message:
                "170 patients have an entry pressure in the band, but 10 of them have no 12-week reading. Outcome models use only patients with the outcome.",
            },
            {
              value: 250,
              message:
                "250 is the full records model. The overlap model keeps only patients between 145 and 160.",
            },
          ],
          feedback:
            "160: the 170 in the band, less the 10 without a 12-week reading. The estimate now describes patients with an entry pressure from 145 to 160.",
        },
        hints: [
          "inrange(bp_before, 145, 160) selects the band.",
          "The if condition goes after the variable list and before the comma.",
          "regress bp_after treated bp_before age female smoker if inrange(bp_before, 145, 160), vce(robust)",
        ],
        solution:
          "regress bp_after treated bp_before age female smoker if inrange(bp_before, 145, 160), vce(robust)",
        explanation:
          "The overlap estimate is −6.97 (standard error 1.49) on 160 patients, against −7.66 (1.40) on 250. They agree within noise, so the linear model's reach into the tails did no harm here, as it should not, since 12-week pressure was built to depend linearly on entry pressure. In data where that relation curves, the two could differ sharply, and only the overlap estimate would be backed by comparisons. Changing the sample changed the estimand: the overlap estimate is an average for patients whose doctors could have gone either way.",
      },
      {
        id: "g",
        title: "The claim the evidence licenses",
        prompt:
          "Straight after the overlap model, store its 95 percent interval for treated as lo and hi, using invttail(e(df_r), 0.025) for the critical value.",
        checks: [
          {
            id: "lo",
            label: "lo is the lower end of the interval",
            kind: "value",
            expr: "scalar(lo)",
            message:
              "lo should be _b[treated] - invttail(e(df_r), 0.025) * _se[treated], computed straight after the overlap model.",
          },
          {
            id: "hi",
            label: "hi is the upper end of the interval",
            kind: "value",
            expr: "scalar(hi)",
            message:
              "hi should be _b[treated] + invttail(e(df_r), 0.025) * _se[treated].",
          },
          {
            id: "n",
            label: "The interval comes from the overlap model",
            kind: "value",
            expr: "e(N)",
            equals: 160,
            message:
              "The interval should come from the overlap model of part f, which uses 160 patients.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The interval runs from about −9.9 to −4.0 mmHg. Which claim does the evidence license?",
          answers: [
            "An association only: observational records cannot support causal claims",
            "A causal effect for patients with an entry pressure between 145 and 160: the drug lowers 12-week pressure by about 7 mmHg, provided prescribing in that band depended on nothing unrecorded that also affects pressure",
            "An intent-to-treat effect of the guideline",
            "A local effect for patients who complied with the guideline",
            "A causal effect of about 7 mmHg for every patient in the records, including those above 160 and below 145",
          ],
          correct: 1,
          answerFeedback: [
            "That answer errs in the other direction: with a documented rule for who was prescribed and the variable it used in hand, adjustment can support a causal claim; the claim has to state the assumption it rests on.",
            null,
            "No one was assigned the guideline at random, and the estimate concerns the drug, not the guideline.",
            "A complier effect needs an instrument, and there is none here: following a guideline is not the same as an instrument that shifts treatment for some patients and is otherwise irrelevant to pressure.",
            "Below 145 and above 160 only one group appears in the records, so effects there come from the model, not from comparisons. The overlap estimate makes the narrower claim the data can support.",
          ],
          feedback:
            "The claim is causal, local to the overlap band and conditional on selection on observables. The trial says the assumption held here; in records without a trial behind them, it is the sentence a reader should challenge first.",
        },
        hints: [
          "The overlap model from part f must be the last estimation you ran.",
          "scalar lo = _b[treated] - invttail(e(df_r), 0.025) * _se[treated], and hi with a plus.",
          "scalar lo = _b[treated] - invttail(e(df_r), 0.025) * _se[treated]\nscalar hi = _b[treated] + invttail(e(df_r), 0.025) * _se[treated]",
        ],
        solution:
          "scalar lo = _b[treated] - invttail(e(df_r), 0.025) * _se[treated]\nscalar hi = _b[treated] + invttail(e(df_r), 0.025) * _se[treated]",
        explanation:
          "The interval is −9.92 to −4.02 on 154 degrees of freedom (160 patients, six coefficients), and it contains both the 8 mmHg the drug was built with and the trial's −8.88. The sample account from start to finish: 360 in the trial, 264 in the records, 250 with an outcome, 170 in the overlap band, 160 in the final model.",
      },
    ],
    takeaway:
      "Adjustment for observed confounders licenses a causal claim only where treated and untreated patients overlap, and only if nothing unrecorded drove treatment. The second condition cannot be checked from the records, and a missing confounder leaves output that looks just as clean.",
  },
];
