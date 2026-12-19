// Console problems: causal. See ../schema.js for the shape of a problem.
// Four research designs, each on a simulated dataset whose assignment
// mechanism is documented in console-datasets.js: a cluster-randomized
// programme, an individually randomized trial, an instrumental-variables
// design and a difference-in-differences design.
export const CAUSAL_PROBLEMS = [
  {
    id: "tutoring-cluster-trial",
    set: "causal",
    title: "A tutoring programme assigned to whole schools",
    level: "Intermediate",
    minutes: 35,
    dataset: "schools",
    skills: [
      "cluster randomization",
      "balance checks",
      "intention to treat",
      "clustered standard errors",
      "ANCOVA",
    ],
    brief: [
      "A fictional school district offered a tutoring programme to 12 of its 24 schools and says it chose them by lottery. Twenty pupils in every school took a test before the programme and another after it. The data are simulated: no real pupils, schools or programme are described, and what you estimate here says nothing about tutoring in the world.",
      "The question is what a lottery over schools lets you conclude about the programme's effect on the later score, and how much precision 480 pupils really buy when only 24 units were assigned. Work through the parts in order and run your do-file up to the part you are checking.",
    ],
    starter: `* A tutoring programme assigned to whole schools
sysuse schools, clear

* Part a: one row per school, and how many schools got the programme
egen schooltag = ____(school)
count if ____

* Part b: baseline balance, errors clustered by school
regress pretest treated, vce(cluster ____)
regress ____ treated, vce(cluster school)

* Part c: the difference in later scores, conventional standard errors
regress ____ treated
scalar se_naive = ____

* Part d: the same difference, errors clustered by school
regress posttest treated, ____
display (_se[treated] / scalar(se_naive))^2

* Part e: add the pretest as a covariate
regress posttest treated ____, vce(cluster school)
`,
    parts: [
      {
        id: "a",
        title: "Find the unit of assignment",
        prompt:
          "Treatment was given to schools, so the number of independent assignments is the number of schools, not pupils. Create schooltag with egen's tag() function so that it marks one row per school, then count the schools that received the programme.",
        checks: [
          {
            id: "tag",
            label: "schooltag marks exactly one row for each of the 24 schools",
            kind: "count",
            if: "schooltag == 1",
            equals: 24,
            message:
              "schooltag should equal 1 on one row per school and 0 elsewhere, so 24 rows in all. Create it with egen schooltag = tag(school).",
          },
          {
            id: "treated-schools",
            label: "Twelve tagged rows belong to treated schools",
            kind: "count",
            if: "schooltag == 1 & treated == 1",
            equals: 12,
            message:
              "Count the tagged rows where treated is 1. Counting every treated row would count pupils, not schools.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many schools received the programme?",
          expr: "r(N)",
          decimals: 0,
          mistakes: [
            {
              value: 240,
              message:
                "240 is the number of treated pupils. Every pupil in a treated school is treated, so pupils are not separate assignments. Count one row per school.",
            },
          ],
          feedback:
            "Twelve of 24 schools were treated. Those 24 decisions are the whole of the independent variation in treatment.",
        },
        hints: [
          "egen has a function that marks the first row of each group. It takes the grouping variable in parentheses.",
          "count accepts an if condition, and you can join two conditions with &.",
          "egen schooltag = tag(school), then count if schooltag == 1 & treated == 1.",
        ],
        solution:
          "sysuse schools, clear\negen schooltag = tag(school)\ncount if schooltag == 1 & treated == 1",
        explanation:
          "Treatment is constant within a school, so the 480 pupils carry only 24 assignments. That is the fact the rest of the problem turns on. A lottery over schools makes treated independent of every school and pupil characteristic in expectation, which is what lets a simple comparison of means be read as the effect of being offered the programme. It is an intention-to-treat effect: the file records assignment, not how many pupils attended sessions or how much tutoring they got.",
      },
      {
        id: "b",
        title: "Check baseline balance",
        prompt:
          "Randomization promises balance in expectation, and a check on pre-programme variables can catch a broken lottery. Regress pretest on treated, then ses on treated, each with standard errors clustered by school. Leave the ses regression as your last model.",
        checks: [
          {
            id: "dep",
            label: "The last model has ses as its outcome",
            kind: "text",
            expr: "e(depvar)",
            equals: "ses",
            message:
              "Run the ses regression last: regress ses treated, vce(cluster school).",
          },
          {
            id: "cluster",
            label: "Errors are clustered by school",
            kind: "text",
            expr: "e(clustvar)",
            equals: "school",
            message:
              "Add vce(cluster school) so that pupils in a school are treated as one cluster.",
          },
          {
            id: "nclust",
            label: "The model has 24 clusters",
            kind: "value",
            expr: "e(N_clust)",
            equals: 24,
            message:
              "e(N_clust) should be 24, one cluster per school. Cluster on school, not on pupil.",
          },
          {
            id: "gap",
            label: "The ses difference matches the specification",
            kind: "value",
            expr: "_b[treated]",
            message:
              "The coefficient on treated should be the difference in mean ses between treated and control pupils. Regress ses on treated and nothing else.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "In the ses regression, what is the p-value for the coefficient on treated? Give three decimals.",
          expr: "2 * ttail(e(df_r), abs(_b[treated] / _se[treated]))",
          decimals: 3,
          mistakes: [
            {
              value: 0.879,
              message:
                "0.879 is the p-value from the pretest regression. The question asks about the ses regression, the last one you ran.",
            },
          ],
          feedback:
            "Neither baseline difference is distinguishable from chance. Treated and control schools look alike on prior achievement and family background, as a lottery would make them.",
        },
        hints: [
          "Each regression needs the outcome first, then treated, then the vce option after a comma.",
          "Clustering by school means vce(cluster school) for both regressions.",
          "regress pretest treated, vce(cluster school)\nregress ses treated, vce(cluster school)",
        ],
        solution:
          "regress pretest treated, vce(cluster school)\nregress ses treated, vce(cluster school)",
        explanation:
          "The balance regression is a placebo version of the effect regression: a pre-treatment variable cannot have been caused by treatment, so under a valid lottery its coefficient on treated is zero in expectation. With 24 schools the test has little power, so a small difference is weak evidence of balance and a single large one among many tested variables is weak evidence of failure, since about one test in twenty rejects at 5 percent by chance. Balance tests show that the comparison is credible on what you can see. They do not show balance on what you cannot see, which is why the argument rests on the lottery itself and on being able to describe how it was run.",
      },
      {
        id: "c",
        title: "Estimate the programme effect",
        prompt:
          "Regress posttest on treated with conventional standard errors, and store the standard error of treated in a scalar called se_naive. You will compare it with a clustered one in the next part.",
        checks: [
          {
            id: "dep",
            label: "The model has posttest as its outcome",
            kind: "text",
            expr: "e(depvar)",
            equals: "posttest",
            message:
              "The outcome is the later score: regress posttest treated.",
          },
          {
            id: "effect",
            label: "The treated coefficient is the difference in mean scores",
            kind: "value",
            expr: "_b[treated]",
            message:
              "The coefficient on treated should be the difference in mean posttest scores. Use no covariates in this part.",
          },
          {
            id: "se",
            label: "The standard error is the conventional one",
            kind: "value",
            expr: "_se[treated]",
            message:
              "Do not add vce() in this part. The conventional standard error is the baseline for the comparison in part d.",
          },
          {
            id: "scalar",
            label: "se_naive holds that standard error",
            kind: "value",
            expr: "scalar(se_naive)",
            message:
              "Store the standard error with scalar se_naive = _se[treated], straight after the regression.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The conventional output shows a t statistic of 3.75 for treated. What does the conventional standard error assume that this design contradicts?",
          answers: [
            "Pupils' errors are independent of one another, though all pupils in a school share one treatment and one set of school circumstances",
            "Errors have the same variance for every pupil, though pupils differ in prior achievement",
            "Treated is binary, so a t distribution does not apply",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Unequal variances matter, but robust standard errors alone would not fix this design. The problem is correlation among pupils in the same school, which no pupil-level robust formula removes.",
            "A binary regressor is no obstacle: a regression on a dummy is a difference in means, and its t statistic is ordinary.",
          ],
          feedback:
            "Pupils in one school share their treatment and their school's circumstances, so their errors are correlated. The conventional formula behaves as if 480 independent units had been assigned.",
        },
        hints: [
          "The outcome is posttest and the regressor is treated; no options are needed.",
          "A scalar copies a number out of the results table: scalar name = _se[treated].",
          "regress posttest treated\nscalar se_naive = _se[treated]",
        ],
        solution: "regress posttest treated\nscalar se_naive = _se[treated]",
        explanation:
          "Treated pupils scored about 3.9 points higher, with a conventional standard error of about 1.03 and so a p-value near 0.0002. If assignment had been made pupil by pupil that would be a reasonable analysis. It was made school by school, so it is not. Randomization identifies the effect of assignment because treated is unrelated to everything else in expectation; it does not make the 480 errors independent. The next part measures how much that matters.",
      },
      {
        id: "d",
        title: "Cluster at the level of assignment",
        prompt:
          "Repeat the regression with standard errors clustered by school. Compute the ratio of the clustered variance to the conventional variance, the design effect, and see how the inference changes.",
        checks: [
          {
            id: "cluster",
            label: "Errors are clustered by school",
            kind: "text",
            expr: "e(clustvar)",
            equals: "school",
            message:
              "Use vce(cluster school) so that the unit of independent variation is the school.",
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
            id: "effect",
            label: "The coefficient is unchanged",
            kind: "value",
            expr: "_b[treated]",
            message:
              "Clustering changes the standard error, not the coefficient. Keep the same regression of posttest on treated.",
          },
          {
            id: "se",
            label: "The standard error is the clustered one",
            kind: "value",
            expr: "_se[treated]",
            message:
              "The clustered standard error of treated should be about twice the conventional one. Check the vce(cluster school) option.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "Compute (clustered se / conventional se)^2, the design effect. Give one decimal.",
          expr: "(_se[treated] / scalar(se_naive))^2",
          decimals: 1,
          mistakes: [
            {
              expr: "_se[treated] / scalar(se_naive)",
              message:
                "That is the ratio of standard errors. The design effect compares variances, so square it.",
            },
          ],
          feedback:
            "The clustered variance is about 4.2 times the conventional one. The 480 pupils carry roughly the information of 480 divided by 4.2, or about 114 independent pupils.",
        },
        predict: {
          kind: "number",
          prompt:
            "Before you cluster: the conventional standard error treats the 480 pupils as independent. Guess how many times larger the standard error clustered by school will be (1 means no change).",
          expr: "_se[treated] / scalar(se_naive)",
          decimals: 1,
          tolerance: 0.3,
          unit: "times",
          reveal:
            "The clustered standard error is about twice the conventional one, because twenty pupils in one school share their teachers, their neighbourhood and here their treatment, and so carry less independent information than twenty pupils from twenty schools would. The ratio of the variances, about 4.2, makes the 480 pupils worth about 114 independent ones. A small guess is the common one, because the number of rows looks like the sample size; the number of schools that were assigned is the better guide.",
        },
        hints: [
          "vce(cluster school) goes after the comma. The coefficient does not change, only its standard error.",
          "display (_se[treated] / scalar(se_naive))^2 uses the scalar from part c.",
          "regress posttest treated, vce(cluster school)",
        ],
        solution: "regress posttest treated, vce(cluster school)",
        explanation:
          "The standard error roughly doubles, from 1.03 to 2.12, and the p-value moves from 0.0002 to about 0.08 on 23 degrees of freedom. The estimate is the same; what changed is how much it is believed. A design effect of 4.2 with 20 pupils per school implies that 1 + 19ρ is about 4.2, an intraclass correlation near 0.17, which is a typical order of magnitude for test scores within schools. Cluster-robust standard errors rest on the number of clusters being large, and 24 is on the small side, so the 23-degree-of-freedom t distribution Stata uses for inference matters, and a randomization-based or wild-bootstrap p-value would be a sensible check in a real study. The unit of independent assignment, not the unit of observation, sets the precision.",
      },
      {
        id: "e",
        title: "Gain precision with the pretest",
        prompt:
          "Add pretest as a covariate in the posttest regression, keeping school-clustered standard errors. Compare the coefficient and standard error on treated with part d.",
        checks: [
          {
            id: "cluster",
            label: "Errors are clustered by school",
            kind: "text",
            expr: "e(clustvar)",
            equals: "school",
            message:
              "Keep vce(cluster school). The covariate does not make the errors independent across pupils.",
          },
          {
            id: "effect",
            label: "The treated coefficient matches the specification",
            kind: "value",
            expr: "_b[treated]",
            message:
              "Regress posttest on treated and pretest, with no other covariates, so the coefficient matches the reference.",
          },
          {
            id: "se",
            label: "The standard error matches the specification",
            kind: "value",
            expr: "_se[treated]",
            message:
              "The standard error should come from the model with pretest and vce(cluster school).",
          },
          {
            id: "slope",
            label: "The pretest coefficient is estimated",
            kind: "value",
            expr: "_b[pretest]",
            message:
              "The model should contain pretest as a regressor next to treated.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The coefficient on treated moved little and its standard error fell from 2.12 to 1.18. Why did precision improve without the estimate meaning something different?",
          answers: [
            "The pretest explains much of the variation in posttest, including a school-level component, and the lottery keeps treated unrelated to the pretest, so the estimand stays the same",
            "Adding the pretest removes the bias that arose because treated schools had better pupils to begin with",
            "Once the pretest is included the errors are independent across pupils, so clustering is no longer needed",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Part b found no baseline difference, so there was little bias to remove. The coefficient moves by a fraction of a point, which is what chance imbalance in a few schools would produce.",
            "The pretest soaks up some of the shared school component, but not all of it. The residuals remain correlated within a school, which is why clustering stays.",
          ],
          feedback:
            "Randomization makes treated independent of the pretest, so controlling for it leaves what is estimated unchanged and removes outcome variance that was noise to the treatment comparison.",
        },
        hints: [
          "Put pretest after treated in the variable list. Keep the vce option.",
          "The coefficient on treated should stay near 4; the standard error should fall noticeably.",
          "regress posttest treated pretest, vce(cluster school)",
        ],
        solution: "regress posttest treated pretest, vce(cluster school)",
        explanation:
          "The effect estimate is 4.06 with a standard error of 1.18, against 3.87 and 2.12 without the pretest. The pretest coefficient is about 0.78 and R-squared rises from 0.03 to 0.58. Because assignment was random, the pretest is balanced across arms and adjusting for it changes the target of estimation by nothing; it removes variation in the outcome that has nothing to do with treatment, including much of the variation shared within a school. The simulation behind these data builds in a four-point effect, so the estimates are consistent with it, but a real analysis has no such benchmark and the case rests on the design. Covariate adjustment of this kind should be specified before looking at outcomes, since choosing the covariates that give the smallest standard error would be a way to manufacture significance.",
      },
    ],
    takeaway:
      "When treatment is assigned to groups, the number of groups sets the precision, so cluster at the level of assignment. Baseline covariates recover precision without changing what a randomized comparison estimates.",
  },
  {
    id: "blood-pressure-trial",
    set: "causal",
    title: "A blood-pressure trial in six clinics",
    level: "Intermediate",
    minutes: 35,
    dataset: "health",
    skills: [
      "randomized trials",
      "attrition",
      "change scores vs ANCOVA",
      "fixed effects",
      "linear probability model",
    ],
    brief: [
      "A fictional trial gave a blood-pressure drug to a random half of 360 patients across six clinics. Systolic pressure was measured at entry and again at 12 weeks. The data are simulated, so no real drug or patient is described; the exercise is about what each estimator identifies and how precisely.",
      "About one patient in twenty did not return for the second reading, so the analysis sample is smaller than the trial. You will check the randomization and the dropout, compare three ways of using the baseline measurement, and then turn the outcome into a yes-or-no one.",
    ],
    starter: `* A blood-pressure trial in six clinics
sysuse health, clear

* Part a: balance at entry, and who is missing at 12 weeks
generate dropped = ____(bp_after)
regress bp_before treated, vce(robust)
regress ____ treated, vce(robust)

* Part b: post-only and change-score estimates
regress bp_after treated, vce(robust)
scalar se_post = ____
generate change = ____
regress change treated, vce(robust)

* Part c: control for the baseline reading
regress bp_after treated ____, vce(robust)
test ____ = 1

* Part d: clinic fixed effects
regress bp_after treated bp_before i.____, vce(robust)
testparm i.clinic

* Part e: the share who improved, as a linear probability model
regress ____ treated, vce(robust)
`,
    parts: [
      {
        id: "a",
        title: "Balance at entry and attrition",
        prompt:
          "Create dropped, equal to 1 when bp_after is missing. Check that baseline pressure does not differ by arm, then regress dropped on treated with robust standard errors. Leave the dropped regression as your last model.",
        checks: [
          {
            id: "dropped",
            label: "dropped flags the 18 patients with no 12-week reading",
            kind: "count",
            if: "dropped == 1",
            equals: 18,
            message:
              "dropped should be 1 exactly when bp_after is missing, which is 18 patients. Use generate dropped = missing(bp_after).",
          },
          {
            id: "dep",
            label: "The last model has dropped as its outcome",
            kind: "text",
            expr: "e(depvar)",
            equals: "dropped",
            message:
              "Run the dropout regression last: regress dropped treated, vce(robust).",
          },
          {
            id: "n",
            label: "The model uses all 360 randomized patients",
            kind: "value",
            expr: "e(N)",
            equals: 360,
            message:
              "A dropout regression should use everyone randomized, since dropped is defined for all of them. Do not restrict the sample.",
          },
          {
            id: "gap",
            label: "The dropout difference matches the specification",
            kind: "value",
            expr: "_b[treated]",
            message:
              "The coefficient on treated should be the difference in dropout rates between arms. Use no covariates.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Dropout rates are almost identical in the two arms. Does that show that the 342 patients with a 12-week reading give an unbiased estimate of the drug's effect?",
          answers: [
            "No. Equal rates are compatible with different kinds of patients leaving in each arm; what is needed is that leaving is unrelated to potential outcomes within each arm",
            "Yes. Randomization at entry guarantees that the completers are comparable whatever the dropout pattern",
            "Yes. If the rates match, the completers are a random subsample of each arm",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Randomization balances the arms at entry, not among the patients who stay. Dropout after randomization can reintroduce selection, in either direction.",
            "Matching rates do not make the leavers a random subsample. The drug could cause the least responsive patients to leave in one arm and the most responsive in the other, with the same count leaving.",
          ],
          feedback:
            "Randomization protects the comparison only for the patients it covered. Once some leave, the estimate rests on an extra assumption about who leaves, which equal rates support but cannot establish.",
        },
        hints: [
          "missing() returns 1 when a value is missing and 0 otherwise.",
          "The two balance regressions have different outcomes but the same regressor, treated.",
          "generate dropped = missing(bp_after)\nregress bp_before treated, vce(robust)\nregress dropped treated, vce(robust)",
        ],
        solution:
          "sysuse health, clear\ngenerate dropped = missing(bp_after)\nregress bp_before treated, vce(robust)\nregress dropped treated, vce(robust)",
        explanation:
          "Entry pressure is about the same in the two arms, as a coin flip would make it, and the dropout rate differs by a third of a percentage point with a standard error of two. That is reassuring about the mechanism but not conclusive. The estimate in the rest of the problem is for the patients who returned. It equals the effect on everyone only if leaving is unrelated to what a patient's 12-week pressure would have been under either arm, given the arm and anything you control for. A trial report would show this table, say how patients were followed up, and bound the effect under less comfortable assumptions about the 18 missing readings.",
      },
      {
        id: "b",
        title: "Post-only against change score",
        prompt:
          "Estimate the drug effect on the 12-week pressure in two ways. First regress bp_after on treated and keep its standard error in a scalar called se_post. Then generate change as bp_after minus bp_before, and regress it on treated, with robust standard errors. Leave the change-score regression as your last model.",
        checks: [
          {
            id: "variable",
            label: "change exists",
            kind: "variable",
            name: "change",
            message:
              "Create change with generate change = bp_after - bp_before.",
          },
          {
            id: "dep",
            label: "The last model has change as its outcome",
            kind: "text",
            expr: "e(depvar)",
            equals: "change",
            message: "Run regress change treated, vce(robust) last.",
          },
          {
            id: "effect",
            label: "The treated coefficient matches the change-score model",
            kind: "value",
            expr: "_b[treated]",
            message:
              "The coefficient should come from regressing change on treated with robust errors and no covariates.",
          },
          {
            id: "n",
            label: "The model uses the 342 patients with both readings",
            kind: "value",
            expr: "e(N)",
            equals: 342,
            message:
              "Only 342 patients have a 12-week reading, so change is defined for 342. The regression should use exactly those.",
          },
          {
            id: "se-post",
            label: "se_post holds the post-only standard error",
            kind: "value",
            expr: "scalar(se_post)",
            message:
              "Save the standard error from the post-only regression with scalar se_post = _se[treated], straight after it.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the robust standard error of treated in the change-score regression? Give three decimals.",
          expr: "_se[treated]",
          decimals: 3,
          mistakes: [
            {
              expr: "scalar(se_post)",
              message:
                "That is the standard error from the post-only regression. The question asks about the change-score regression, which you ran last.",
            },
          ],
          feedback:
            "Differencing out each patient's own starting pressure cuts the standard error from about 1.61 to about 0.98.",
        },
        hints: [
          "The post-only regression has bp_after on the left. Save its standard error before running the next model.",
          "generate change = bp_after - bp_before leaves change missing when either reading is missing.",
          "regress bp_after treated, vce(robust)\nscalar se_post = _se[treated]\ngenerate change = bp_after - bp_before\nregress change treated, vce(robust)",
        ],
        solution:
          "regress bp_after treated, vce(robust)\nscalar se_post = _se[treated]\ngenerate change = bp_after - bp_before\nregress change treated, vce(robust)",
        explanation:
          "Both estimators are unbiased for the effect among completers, because the lottery makes treated independent of baseline pressure: the post-only estimate is -8.9 and the change score -8.4. They differ in precision, not in what they target. People's pressures are very persistent, so subtracting each patient's own baseline removes most of the between-patient variation from the outcome. The standard error falls from 1.61 to 0.98, which is the precision that about 2.7 times as many patients would give a post-only comparison. In an observational comparison this choice would carry a substantive assumption, since differencing and conditioning on the baseline answer different questions when arms differ at the start. In a randomized trial the choice is about efficiency.",
      },
      {
        id: "c",
        title: "Control for the baseline with ANCOVA",
        prompt:
          "Regress bp_after on treated and bp_before with robust standard errors. The change score is this model with the coefficient on bp_before forced to equal 1, so test whether the data agree with that restriction.",
        checks: [
          {
            id: "dep",
            label: "The model has bp_after as its outcome",
            kind: "text",
            expr: "e(depvar)",
            equals: "bp_after",
            message:
              "The outcome is the 12-week pressure: regress bp_after ...",
          },
          {
            id: "effect",
            label: "The treated coefficient matches the ANCOVA model",
            kind: "value",
            expr: "_b[treated]",
            message:
              "Regress bp_after on treated and bp_before only, with vce(robust).",
          },
          {
            id: "slope",
            label: "The baseline coefficient matches",
            kind: "value",
            expr: "_b[bp_before]",
            message:
              "bp_before should be a regressor, so that its coefficient is estimated and not forced to equal 1.",
          },
          {
            id: "test",
            label: "The last test is of bp_before = 1",
            kind: "value",
            expr: "r(p)",
            message:
              "After the regression, run test bp_before = 1. Its p-value is left in r(p).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the p-value for the test that the coefficient on bp_before equals 1? Give three decimals.",
          expr: "r(p)",
          decimals: 3,
          mistakes: [
            {
              value: 0.0,
              message:
                "The p-value on the baseline coefficient in the regression table tests that it equals zero. The question tests that it equals one, which test bp_before = 1 does.",
            },
          ],
          feedback:
            "The data do not reject a coefficient of 1, so the change score loses nothing here in expectation. ANCOVA lets the data choose the coefficient and so is never worse in large samples.",
        },
        hints: [
          "The model is bp_after on treated and bp_before. test can check a coefficient against a number.",
          "test bp_before = 1 reports an F test with its p-value in r(p).",
          "regress bp_after treated bp_before, vce(robust)\ntest bp_before = 1",
        ],
        solution:
          "regress bp_after treated bp_before, vce(robust)\ntest bp_before = 1",
        explanation:
          "The ANCOVA estimate is -8.43 with a standard error of 0.98, almost the same as the change score, because the estimated coefficient on baseline pressure is 1.03 and the restriction that it equals 1 is not rejected. If the coefficient had been 0.5, the change score would still be unbiased in this randomized trial but would carry noise that ANCOVA removes. With randomization, then, ANCOVA is the safer default: it nests the post-only estimate (coefficient 0) and the change score (coefficient 1), and the lottery keeps treated unrelated to bp_before so the covariate does not alter what is estimated. The same is not true once assignment depends on the baseline, which is a point for the difference-in-differences problem.",
      },
      {
        id: "d",
        title: "Clinic fixed effects",
        prompt:
          "Patients were randomized individually, but within each clinic the arms are not exactly equal in size. Add clinic fixed effects to the ANCOVA with i.clinic, then test the clinic dummies jointly with testparm i.clinic.",
        checks: [
          {
            id: "df",
            label:
              "The model has seven regressors: treated, bp_before, five clinic dummies",
            kind: "value",
            expr: "e(df_m)",
            equals: 7,
            message:
              "Expect treated, bp_before and five clinic dummies, so e(df_m) is 7. Use i.clinic, which drops one clinic as the base.",
          },
          {
            id: "effect",
            label: "The treated coefficient matches the specification",
            kind: "value",
            expr: "_b[treated]",
            message:
              "Regress bp_after on treated, bp_before and i.clinic with no other covariates.",
          },
          {
            id: "se",
            label: "The standard error is robust",
            kind: "value",
            expr: "_se[treated]",
            message: "Keep vce(robust) on the regression.",
          },
          {
            id: "joint",
            label: "The last test is the joint test of the clinic dummies",
            kind: "value",
            expr: "r(p)",
            message:
              "Run testparm i.clinic after the regression. Its p-value is left in r(p).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the p-value from the joint test that all clinic coefficients are zero? Give three decimals.",
          expr: "r(p)",
          decimals: 3,
          mistakes: [
            {
              expr: "r(F)",
              message:
                "That is the F statistic. The question asks for the p-value, the Prob > F line of the test output.",
            },
          ],
          feedback:
            "The clinic dummies are not jointly significant at 5 percent, and adding them barely moves the treatment estimate.",
        },
        hints: [
          "i.clinic creates a dummy for each clinic and omits the first as the base level.",
          "testparm takes the same factor-variable term you put in the model.",
          "regress bp_after treated bp_before i.clinic, vce(robust)\ntestparm i.clinic",
        ],
        solution:
          "regress bp_after treated bp_before i.clinic, vce(robust)\ntestparm i.clinic",
        explanation:
          "The treatment coefficient moves from -8.43 to -8.29 and its standard error barely changes. Because assignment was a coin flip for each patient, treated is unrelated to clinic in expectation, and the fixed effects are an efficiency device. They matter for validity when randomization was stratified, meaning each clinic had its own lottery with its own treated fraction, because then clinics with a higher treated share would also carry any clinic-level difference in outcomes. Here the shares range from 43 to 58 percent across clinics, by chance, and including the dummies protects against that imbalance. A fixed effect also uses only within-clinic comparisons, so it weights clinics by the variance of treatment within them, not by size.",
      },
      {
        id: "e",
        title: "A binary outcome as a linear probability model",
        prompt:
          "improved equals 1 when pressure fell by at least 10 mmHg. Regress it on treated with robust standard errors: with one binary regressor, the coefficient is the difference in the proportion who improved.",
        checks: [
          {
            id: "dep",
            label: "The model has improved as its outcome",
            kind: "text",
            expr: "e(depvar)",
            equals: "improved",
            message: "The outcome is improved: regress improved treated, ...",
          },
          {
            id: "robust",
            label: "Standard errors are robust",
            kind: "text",
            expr: "e(vcetype)",
            equals: "Robust",
            message:
              "A linear probability model is heteroskedastic by construction. Add vce(robust).",
          },
          {
            id: "n",
            label: "The model uses the 342 patients with an outcome",
            kind: "value",
            expr: "e(N)",
            equals: 342,
            message:
              "improved is missing for the 18 patients without a 12-week reading, so the model should use 342 observations.",
          },
          {
            id: "effect",
            label: "The risk difference matches",
            kind: "value",
            expr: "_b[treated]",
            message:
              "Regress improved on treated alone. The coefficient is the treated-minus-control difference in the proportion improved.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What share of the control group improved, from the constant? Give three decimals.",
          expr: "_b[_cons]",
          decimals: 3,
          mistakes: [
            {
              expr: "_b[_cons] + _b[treated]",
              message:
                "That is the share who improved among treated patients, the constant plus the treated coefficient. The question asks for the control group.",
            },
          ],
          feedback:
            "About 23 percent of control patients improved by 10 mmHg or more with no drug, and about 62 percent of treated patients did.",
        },
        hints: [
          "The outcome is improved. Treated is the only regressor.",
          "With a single binary regressor the constant is the control mean.",
          "regress improved treated, vce(robust)",
        ],
        solution: "regress improved treated, vce(robust)",
        explanation:
          "The drug raises the probability of improving by about 39 percentage points, with a standard error of about 5 points. With one binary regressor the linear probability model is exactly the two sample proportions, so its fitted values are inside [0, 1] and the usual objections to the model, that it can predict impossible probabilities, do not arise. They begin when continuous covariates enter. The variance of a binary outcome depends on its mean, which differs by arm, so the errors are heteroskedastic and the robust option is not a luxury. Note also that improved is a threshold applied to a continuous change. The cut-off was fixed in advance, which is what makes it a legitimate outcome, but the dichotomy discards information and the estimate depends on where the line is drawn, so it is a complement to the pressure estimates and not a replacement. The same sample caveat as before applies: it describes the 342 completers.",
      },
    ],
    takeaway:
      "In a randomized trial, baseline controls improve precision without changing the target, but dropout after randomization needs its own assumption. A binary outcome with one binary regressor makes the linear probability model a difference in proportions.",
  },
  {
    id: "returns-to-schooling-iv",
    set: "causal",
    title: "Returns to schooling with an instrument",
    level: "Advanced",
    minutes: 40,
    dataset: "labor",
    skills: [
      "instrumental variables",
      "first stage and F statistic",
      "reduced form",
      "Wald estimator",
      "exclusion restriction",
      "overidentification",
    ],
    brief: [
      "A fictional survey records the wage, years of schooling and a few characteristics for 600 workers, and whether each grew up near a college. Workers with more ability may both stay in school longer and earn more, so a regression of wages on schooling mixes the return to schooling with the return to ability. The simulation behind these data builds in exactly that problem, along with an instrument. No real worker is described.",
      "Fourteen workers did not report a wage, so every wage model uses the same 586 workers. You will build the instrumental-variables estimate in pieces, from the first stage and the reduced form, before asking Stata for it in one command and asking what the design requires.",
    ],
    starter: `* Returns to schooling with an instrument
sysuse labor, clear

* Part a: ordinary least squares
generate lwage = ____(wage)
regress lwage ____, vce(robust)
scalar b_ols = _b[education]

* Part b: first stage, on the same workers
regress education ____ if e(sample), vce(robust)
scalar fs = _b[near_college]
test ____

* Part c: reduced form, then the Wald ratio by hand
regress lwage near_college, vce(robust)
scalar rf = ____
scalar wald = ____
display scalar(wald)

* Part d: two-stage least squares in one command
ivregress ____ lwage (education = near_college), vce(robust)

* Part e: a second instrument and a test of overidentifying restrictions
ivregress 2sls lwage (education = near_college ____), vce(robust)
estat ____
`,
    parts: [
      {
        id: "a",
        title: "Start with ordinary least squares",
        prompt:
          "Generate lwage as the natural log of wage and regress it on education with robust standard errors. Store the coefficient in a scalar called b_ols.",
        checks: [
          {
            id: "variable",
            label: "lwage exists",
            kind: "variable",
            name: "lwage",
            message: "Create lwage with generate lwage = ln(wage).",
          },
          {
            id: "n",
            label: "The model uses the 586 workers with a wage",
            kind: "value",
            expr: "e(N)",
            equals: 586,
            message:
              "Fourteen wages are missing, so ln(wage) is missing for them and the regression should use 586 workers.",
          },
          {
            id: "coef",
            label: "The education coefficient matches",
            kind: "value",
            expr: "_b[education]",
            message:
              "Regress lwage on education alone, with no controls, so the coefficient matches the reference.",
          },
          {
            id: "scalar",
            label: "b_ols holds the OLS return",
            kind: "value",
            expr: "scalar(b_ols)",
            message:
              "Store it with scalar b_ols = _b[education] straight after the regression.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Unobserved ability raises both schooling and wages. If the true return to a year of schooling were 0.075, what would you expect from the OLS coefficient?",
          answers: [
            "Above 0.075, because the coefficient also picks up the wage gain that comes with higher ability",
            "Below 0.075, because ability and schooling are positively related",
            "Equal to 0.075 in a sample this large, since more data remove omitted-variable bias",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The sign of the omitted-variable bias is the product of the ability's effect on wages and its relation to schooling. Both are positive here, so the bias is upward.",
            "Sample size shrinks the standard error but not the bias. An omitted variable that is correlated with the regressor biases OLS in any sample size.",
          ],
          feedback:
            "The bias is upward. The OLS coefficient of 0.099 is a mixture of the return to schooling and the return to the ability that goes with it.",
        },
        hints: [
          "ln() is the natural log. Wages that are missing give a missing log.",
          "The outcome is lwage and the one regressor is education.",
          "generate lwage = ln(wage)\nregress lwage education, vce(robust)\nscalar b_ols = _b[education]",
        ],
        solution:
          "sysuse labor, clear\ngenerate lwage = ln(wage)\nregress lwage education, vce(robust)\nscalar b_ols = _b[education]",
        explanation:
          "OLS gives about 0.099, so a year of schooling goes with roughly 10 percent higher wages. That is a descriptive association and, in this simulation, an overstatement of the causal return, since ability enters both equations. The bias would have the same sign in real data if more able people stay in school longer, but nothing in the regression tells you its size, because ability is not in the file. That is the case for an instrument: a source of variation in schooling that does not run through ability.",
      },
      {
        id: "b",
        title: "The first stage and its F statistic",
        prompt:
          "Regress education on near_college, robust, on the workers in the wage regression (if e(sample) refers back to part a). Store the coefficient in scalar fs and test near_college = 0 to get the first-stage F statistic.",
        checks: [
          {
            id: "n",
            label: "The first stage uses the same 586 workers",
            kind: "value",
            expr: "e(N)",
            equals: 586,
            message:
              "Restrict the first stage to the workers in the wage regression with if e(sample), straight after part a, or if !missing(lwage).",
          },
          {
            id: "coef",
            label: "The coefficient on near_college matches",
            kind: "value",
            expr: "_b[near_college]",
            message:
              "Regress education on near_college only, on the 586 workers, with vce(robust).",
          },
          {
            id: "scalar",
            label: "fs holds the first-stage coefficient",
            kind: "value",
            expr: "scalar(fs)",
            message:
              "Store it with scalar fs = _b[near_college] after the first-stage regression.",
          },
          {
            id: "f",
            label: "The F statistic is from test near_college",
            kind: "value",
            expr: "r(F)",
            message:
              "Run test near_college after the regression. With one instrument, its F is the square of the t statistic.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the first-stage F statistic for near_college? Give two decimals.",
          expr: "r(F)",
          decimals: 2,
          mistakes: [
            {
              value: 38.94,
              message:
                "38.94 is the F from the first stage on all 600 workers. The IV regression uses only the 586 with a wage, so the first stage should too.",
            },
          ],
          feedback:
            "The F is about 36, comfortably above the usual rule-of-thumb threshold of 10 for a strong instrument.",
        },
        hints: [
          "if e(sample) keeps the rows used by the last regression, which is the one from part a.",
          "With one instrument, test near_college tests that its coefficient is zero. With one instrument the F is the square of the t statistic, and it is left in r(F).",
          "regress education near_college if e(sample), vce(robust)\nscalar fs = _b[near_college]\ntest near_college",
        ],
        solution:
          "regress education near_college if e(sample), vce(robust)\nscalar fs = _b[near_college]\ntest near_college",
        explanation:
          "Growing up near a college is associated with 1.06 more years of schooling, with an F statistic of 36. Relevance is the one requirement of an instrument that the data can test, and this one passes. A weak first stage would make the IV estimate biased toward OLS and its standard errors unreliable, which is why the F is reported and why it is computed on the estimation sample: the 14 workers with no wage contribute nothing to the second stage, so including them would describe a first stage that the estimator does not use. A first-stage F below about 10 is the conventional warning sign of a weak instrument, though the threshold is a rule of thumb and not a theorem.",
      },
      {
        id: "c",
        title: "The reduced form and the Wald ratio",
        prompt:
          "Regress lwage on near_college (the reduced form), robust, and store its coefficient in scalar rf. Then set scalar wald to the reduced form divided by the first stage and display it.",
        checks: [
          {
            id: "dep",
            label: "The last model has lwage as its outcome",
            kind: "text",
            expr: "e(depvar)",
            equals: "lwage",
            message:
              "The reduced form regresses the wage on the instrument: regress lwage near_college.",
          },
          {
            id: "rf",
            label: "rf holds the reduced-form coefficient",
            kind: "value",
            expr: "scalar(rf)",
            message:
              "Store it with scalar rf = _b[near_college] straight after the reduced-form regression.",
          },
          {
            id: "wald",
            label: "wald is the reduced form divided by the first stage",
            kind: "value",
            expr: "scalar(wald)",
            message:
              "Compute scalar wald = scalar(rf) / scalar(fs), using the two scalars from this and the previous part.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the Wald estimate of the return to a year of schooling, rf / fs? Give four decimals.",
          expr: "scalar(wald)",
          decimals: 4,
          mistakes: [
            {
              expr: "scalar(rf)",
              message:
                "That is the reduced form, the effect of near_college on log wages. Divide it by the first stage to turn it into an effect per year of schooling.",
            },
            {
              expr: "scalar(b_ols)",
              message:
                "That is the OLS coefficient from part a. The Wald estimate divides the reduced form by the first stage.",
            },
          ],
          feedback:
            "Growing up near a college raises the log wage by 0.074 and raises schooling by 1.06 years, so each induced year goes with about 0.070 more log wage.",
        },
        predict: {
          kind: "choice",
          prompt:
            "The simulation behind these data has workers with more ability staying in school longer and earning more. Will the Wald estimate of the return to schooling come out below or above the OLS slope you saved as b_ols?",
          answers: ["Below the OLS slope", "Above the OLS slope"],
          correct: 0,
          expr: "cond(scalar(wald) < scalar(b_ols), 0, 1)",
          reveal:
            "If ability raises both schooling and wages, OLS credits schooling with part of ability's return and is biased upward, so an instrument unrelated to ability should give a smaller number, as it does here. In many real studies of schooling the IV estimate comes out above OLS instead, which is usually read as measurement error in schooling or as larger returns for the workers the instrument moves. The comparison tells you something only once you know which of those stories fits the setting.",
        },
        hints: [
          "The reduced form is a regression of the outcome on the instrument.",
          "Divide one scalar by the other. Wrap each name in scalar().",
          "regress lwage near_college, vce(robust)\nscalar rf = _b[near_college]\nscalar wald = scalar(rf) / scalar(fs)\ndisplay scalar(wald)",
        ],
        solution:
          "regress lwage near_college, vce(robust)\nscalar rf = _b[near_college]\nscalar wald = scalar(rf) / scalar(fs)\ndisplay scalar(wald)",
        explanation:
          "The reduced form says that workers who grew up near a college earn about 7 percent more. Schooling is the only route by which that can happen, if the instrument is valid, so dividing the wage gap by the schooling gap, 0.0744 over 1.0593, gives the wage gain per year of schooling that proximity induced. This is the Wald estimator, and with one binary instrument, one endogenous regressor, no controls and the same sample, it equals two-stage least squares exactly. With heterogeneous returns it is a local average treatment effect: the average return for workers whose schooling moved because of proximity, which need not be the return for everyone. The 0.070 is below the OLS 0.099, consistent with an upward bias in OLS, though the two are not very precisely distinguished, as the next part shows.",
      },
      {
        id: "d",
        title: "Two-stage least squares and the exclusion restriction",
        prompt:
          "Estimate the same model with ivregress 2sls, robust, using near_college as the instrument for education. Compare the coefficient with your Wald ratio and its standard error with the OLS standard error.",
        checks: [
          {
            id: "cmd",
            label: "The last model is ivregress",
            kind: "text",
            expr: "e(cmd)",
            equals: "ivregress",
            message:
              "Use ivregress 2sls lwage (education = near_college), vce(robust).",
          },
          {
            id: "n",
            label: "The model uses 586 workers",
            kind: "value",
            expr: "e(N)",
            equals: 586,
            message:
              "The IV regression should use the 586 workers with a wage, as OLS did.",
          },
          {
            id: "coef",
            label: "The education coefficient is the 2SLS estimate",
            kind: "value",
            expr: "_b[education]",
            message:
              "The coefficient on education should equal your Wald ratio. Instrument education with near_college and no other regressors.",
          },
          {
            id: "se",
            label: "The standard error is robust",
            kind: "value",
            expr: "_se[education]",
            message: "Add vce(robust) to ivregress.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Which statement is what the exclusion restriction requires of near_college?",
          answers: [
            "Growing up near a college affects wages only through schooling, so it is unrelated to ability and has no direct effect on wages",
            "Near_college has a large F statistic in the first stage",
            "Near_college is uncorrelated with education",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The F statistic checks relevance, the first requirement. Exclusion is a separate claim about the instrument's other routes to wages, and the data cannot test it with one instrument.",
            "The opposite: a valid instrument must be correlated with education. That relevance is what the first stage measures.",
          ],
          feedback:
            "Exclusion has two parts, no direct effect on wages and no correlation with the unobserved determinants of wages such as ability. It is an assumption you defend with knowledge of the setting.",
        },
        hints: [
          "ivregress takes the estimator first, then the outcome, then (endogenous = instruments).",
          "Add vce(robust) after the comma.",
          "ivregress 2sls lwage (education = near_college), vce(robust)",
        ],
        solution:
          "ivregress 2sls lwage (education = near_college), vce(robust)",
        explanation:
          "The 2SLS coefficient is 0.0702, identical to the Wald ratio to the digits shown, with a standard error of 0.0305 against 0.0069 for OLS. Instrumenting costs precision because the estimator uses only the part of schooling variation that proximity moves, and proximity explains about 6 percent of it. The estimate is credible only if growing up near a college affects wages through schooling alone. In real data that is the point of contention: families who live near colleges may differ in income, local labour markets or the kind of jobs available, which would make the exclusion restriction fail, and the argument would be conditioned on region or similar controls. In this simulation proximity was built to satisfy exclusion, so a failure cannot occur, which a real study cannot assume.",
      },
      {
        id: "e",
        title: "A second instrument and the overidentification test",
        prompt:
          "Add parent_educ as a second instrument for education, with robust standard errors, then run estat overid. With two instruments for one endogenous variable the model is overidentified by one restriction.",
        checks: [
          {
            id: "cmd",
            label: "The model is an ivregress with two instruments",
            kind: "text",
            expr: "e(insts)",
            contains: "parent_educ",
            message:
              "List both instruments in the parentheses: (education = near_college parent_educ).",
          },
          {
            id: "coef",
            label: "The education coefficient matches the two-instrument model",
            kind: "value",
            expr: "_b[education]",
            message:
              "Use both near_college and parent_educ as instruments and no other regressors, with vce(robust).",
          },
          {
            id: "p",
            label: "estat overid has been run",
            kind: "value",
            expr: "r(p_score)",
            message:
              "Run estat overid straight after ivregress. With robust errors it reports a score test, whose p-value is left in r(p_score).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the p-value of the overidentification (score) test? Give three decimals.",
          expr: "r(p_score)",
          decimals: 3,
          mistakes: [
            {
              expr: "r(score)",
              message:
                "That is the test statistic. The question asks for its p-value, the probability under the null that the instruments agree.",
            },
          ],
          feedback:
            "The test does not reject, with a p-value of about 0.52. The two instruments imply returns that agree within sampling error.",
        },
        hints: [
          "Put both instruments after the equals sign, separated by a space.",
          "estat overid is a postestimation command: run it right after ivregress.",
          "ivregress 2sls lwage (education = near_college parent_educ), vce(robust)\nestat overid",
        ],
        solution:
          "ivregress 2sls lwage (education = near_college parent_educ), vce(robust)\nestat overid",
        explanation:
          "With two instruments, the overidentification test asks whether each would give the same return by itself. They do not differ detectably: near_college alone gives 0.070 and parent_educ alone gives 0.046, and with both the estimate is 0.054 (standard error 0.017), below the single-instrument estimates because the second instrument is strong. The test rejects only when valid instruments disagree, and it has nothing to say if both fail in the same way. A parent's schooling is a much harder instrument to defend than proximity to a college, since educated parents may pass on ability, networks or resources that raise wages directly, in which case exclusion fails for it and the test, with only its own comparison to go on, cannot tell which of the two is wrong. A failure to reject therefore does not validate an instrument. It removes one way for the design to be visibly inconsistent, and the case for exclusion still comes from the setting.",
      },
    ],
    takeaway:
      "With one binary instrument, 2SLS is the reduced form divided by the first stage. The first stage can be tested; the exclusion restriction can only be argued from what is known about how the instrument could reach the outcome.",
  },
  {
    id: "firm-policy-did",
    set: "causal",
    title: "A firm support policy and difference-in-differences",
    level: "Advanced",
    minutes: 45,
    dataset: "firms",
    skills: [
      "difference-in-differences",
      "interaction regression",
      "two-way fixed effects",
      "clustered standard errors",
      "event study and pre-trends",
    ],
    brief: [
      "A fictional support policy reached a third of 60 firms in 2016, another third in 2019 and the rest never. Each firm is observed from 2012 to 2021. The data are simulated, so nothing here describes real firms or a real policy; the aim is to see what a difference-in-differences design estimates and which assumption carries it.",
      "To keep the design plain you will compare the firms that adopted in 2016 with those that never adopted, over 2012 to 2018, and set the 2019 adopters aside. You will compute the estimate from four means, reproduce it with an interaction regression and with two-way fixed effects, and look for evidence about the parallel-trends assumption in the years before the policy.",
    ],
    starter: `* A firm support policy and sales
sysuse firms, clear
generate lsales = ln(sales)

* Part a: each firm's adoption year, and the 2x2 sample
bysort firm: egen adopt = min(cond(policy == 1, year, .))
keep if ____
generate byte treat = ____
generate byte post = ____

* Part b: the four means and the difference in differences by hand
foreach t in 0 1 {
    foreach p in 0 1 {
        quietly summarize lsales if treat == \`t' & post == \`p'
        scalar m\`t'\`p' = r(mean)
    }
}
scalar did = ____

* Part c: the interaction regression, first without and then with clustering
regress lsales i.treat##i.post
scalar se_conv = ____
regress lsales i.treat##i.post, ____

* Part d: two-way fixed effects
xtset firm year
xtreg lsales policy i.year, ____

* Part e: leads and lags, with 2015 as the reference year
regress lsales i.treat##ib2015.year, vce(cluster firm)
testparm ____
`,
    parts: [
      {
        id: "a",
        title: "Build the two-group, two-period sample",
        prompt:
          "adopt is already the first year a firm has the policy, and missing for firms that never get it. Keep firms that adopted in 2016 or never, and the years 2012 to 2018. Generate treat as 1 for the 2016 adopters and post as 1 for years from 2016 on.",
        checks: [
          {
            id: "n",
            label: "The sample has 40 firms for seven years",
            kind: "observations",
            equals: 280,
            message:
              "Expect 40 firms observed 2012 to 2018, which is 280 rows. Keep adopt == 2016 or missing(adopt), and year <= 2018.",
          },
          {
            id: "treat",
            label: "treat marks the 20 firms that adopted in 2016",
            kind: "count",
            if: "treat == 1",
            equals: 140,
            message:
              "treat should be 1 for every row of a 2016 adopter, which is 20 firms times seven years, 140 rows. Define it from adopt, not from policy.",
          },
          {
            id: "post",
            label: "post marks 2016 to 2018",
            kind: "count",
            if: "post == 1",
            equals: 120,
            message:
              "post should be 1 for 2016, 2017 and 2018 in every firm: 40 firms times three years, 120 rows.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Why is treat built from adopt, a fixed trait of the firm, and not taken to be policy?",
          answers: [
            "policy is 0 for treated firms before 2016, so it would put them in the comparison group before the policy; treat identifies the group in every period",
            "policy has missing values and treat does not",
            "adopt is a better measure of how much of the policy a firm received",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "policy has no missing values. The difficulty is that it changes over time within a firm, which is a different thing from the group a firm belongs to.",
            "Neither variable measures how much of the policy a firm got; both are binary. The distinction is time-invariant group against time-varying exposure.",
          ],
          feedback:
            "Difference-in-differences needs the group fixed across periods so that pre-period differences between groups can be separated from the policy. policy equals treat times post, the interaction itself.",
        },
        hints: [
          "adopt is 2016 for the first group and missing for firms that never adopt. missing(adopt) picks out the second.",
          "Combine the two conditions in one keep: keep if (adopt == 2016 | missing(adopt)) & year <= 2018.",
          "keep if (adopt == 2016 | missing(adopt)) & year <= 2018\ngenerate byte treat = adopt == 2016\ngenerate byte post = year >= 2016",
        ],
        solution:
          "sysuse firms, clear\ngenerate lsales = ln(sales)\nbysort firm: egen adopt = min(cond(policy == 1, year, .))\nkeep if (adopt == 2016 | missing(adopt)) & year <= 2018\ngenerate byte treat = adopt == 2016\ngenerate byte post = year >= 2016",
        explanation:
          "The treated group is the firms that will adopt in 2016, and the comparison group is the firms that never do. The 2019 adopters could serve as not-yet-treated comparisons through 2018, but setting them aside keeps the comparison clean. In this file the adoption group lines up exactly with sector: Manufacturing adopts in 2016, Services in 2019, and Retail never. So the comparison is of Manufacturing with Retail, and the parallel-trends assumption is a claim that sales in the two sectors would have moved together without the policy, which a sector-wide shock in 2016 would violate.",
      },
      {
        id: "b",
        title: "The estimate from four means",
        prompt:
          "For each combination of treat and post, compute the mean of lsales and store it in a scalar named m00, m01, m10 or m11, with treat first. Then set did to the change among treated firms minus the change among comparison firms.",
        checks: [
          {
            id: "m00",
            label: "m00 is the comparison-group mean before the policy",
            kind: "value",
            expr: "scalar(m00)",
            message:
              "m00 should be the mean of lsales where treat == 0 and post == 0.",
          },
          {
            id: "m11",
            label: "m11 is the treated-group mean after the policy",
            kind: "value",
            expr: "scalar(m11)",
            message:
              "m11 should be the mean of lsales where treat == 1 and post == 1.",
          },
          {
            id: "did",
            label: "did is the difference in differences",
            kind: "value",
            expr: "scalar(did)",
            message:
              "Compute scalar did = (m11 - m10) - (m01 - m00): the treated group's change minus the comparison group's change.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the difference-in-differences estimate of the effect on log sales? Give three decimals.",
          expr: "scalar(did)",
          decimals: 3,
          mistakes: [
            {
              expr: "scalar(m11) - scalar(m10)",
              message:
                "That is the change in sales among treated firms alone. It includes growth that comparison firms experienced too, which the second difference removes.",
            },
          ],
          feedback:
            "Treated firms' log sales rose by about 0.30 and comparison firms' by about 0.18, so the difference in differences is about 0.122 log points.",
        },
        hints: [
          "Each mean comes from summarize ... if treat == a & post == b, and r(mean) holds it.",
          "The two differences are (m11 - m10) for treated firms and (m01 - m00) for comparison firms.",
          "scalar did = (m11 - m10) - (m01 - m00)",
        ],
        solution:
          "foreach t in 0 1 {\n    foreach p in 0 1 {\n        quietly summarize lsales if treat == `t' & post == `p'\n        scalar m`t'`p' = r(mean)\n    }\n}\nscalar did = (m11 - m10) - (m01 - m00)",
        explanation:
          "Treated firms are larger than comparison firms before the policy, with a mean log sales of 4.38 against 4.08, which the design allows: levels may differ. What it assumes is that, without the policy, treated firms' log sales would have risen by as much as comparison firms' did, 0.18. They rose 0.30, so 0.12 is attributed to the policy. The first difference removes the permanent gap between firms, the second removes growth common to both groups, and the estimate stands on parallel trends in the absence of treatment, which cannot be tested directly because the untreated outcome of treated firms after 2016 is never observed.",
      },
      {
        id: "c",
        title: "The interaction regression",
        prompt:
          "Regress lsales on i.treat##i.post. First run it without any vce option and store the standard error of the interaction in scalar se_conv, then run it again with standard errors clustered by firm, leaving that as your last model.",
        checks: [
          {
            id: "coef",
            label:
              "The interaction coefficient equals the difference in differences",
            kind: "value",
            expr: "_b[1.treat#1.post]",
            message:
              "The coefficient on 1.treat#1.post should equal did. Regress lsales on i.treat##i.post, which includes both main effects.",
          },
          {
            id: "cluster",
            label: "Errors are clustered by firm",
            kind: "text",
            expr: "e(clustvar)",
            equals: "firm",
            message:
              "Add vce(cluster firm). The same firm appears in several years, so its errors are correlated.",
          },
          {
            id: "se",
            label: "The clustered standard error matches",
            kind: "value",
            expr: "_se[1.treat#1.post]",
            message:
              "The standard error of the interaction should be the clustered one.",
          },
          {
            id: "conv",
            label: "se_conv holds the conventional standard error",
            kind: "value",
            expr: "scalar(se_conv)",
            message:
              "Store it with scalar se_conv = _se[1.treat#1.post] after the regression without vce().",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The conventional standard error of the interaction is 0.210 and the clustered one 0.032. Clustering raised the standard error in the school problem. Why does it lower it here?",
          answers: [
            "The comparison differences out each firm's own level, and firm levels are far more persistent than the year-to-year noise, so the conventional formula, which treats them as independent noise, overstates the uncertainty",
            "Clustering always lowers standard errors when there are many time periods",
            "The conventional formula ignores the interaction term and so misses most of the variation",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Clustering raises or lowers the standard error depending on how the error correlation interacts with the regressor. In the school problem the regressor was constant within a cluster; here the interaction varies within a firm over time.",
            "The conventional formula uses every term in the model. What it ignores is that a firm's errors are strongly correlated across years.",
          ],
          feedback:
            "The interaction compares each firm with itself across time, so a persistent firm effect cancels in the contrast. Independence would count it as noise; clustering recognizes it is shared.",
        },
        hints: [
          "i.treat##i.post includes treat, post and their interaction as separate terms.",
          "The coefficient to read is the one named 1.treat#1.post.",
          "regress lsales i.treat##i.post\nscalar se_conv = _se[1.treat#1.post]\nregress lsales i.treat##i.post, vce(cluster firm)",
        ],
        solution:
          "regress lsales i.treat##i.post\nscalar se_conv = _se[1.treat#1.post]\nregress lsales i.treat##i.post, vce(cluster firm)",
        explanation:
          "The interaction coefficient is the difference in differences, 0.122, as it must be in a saturated two-by-two model, and clustering by firm is what delivers a defensible standard error of 0.032. Firm-level log sales are highly persistent across years, because the unobserved quality that raises sales does not change, so a firm's errors are strongly correlated over time. The conventional formula treats every firm-year as an independent draw and so counts that persistent level as noise in the comparison. The difference in differences compares each firm with itself before and after, and the persistent level cancels in that contrast, which is why the conventional standard error is more than six times too large here. With a regressor that is constant within clusters, as in the school problem, the same correlation works the other way and the conventional standard error is too small. The correction follows from how the regressor varies within the cluster, so it has no fixed direction. Forty clusters is a modest number, which is worth bearing in mind.",
      },
      {
        id: "d",
        title: "Two-way fixed effects",
        prompt:
          "Declare the panel with xtset firm year, then fit xtreg lsales policy i.year, fe with standard errors clustered by firm. Here policy is the interaction of treat and post, so compare the coefficient with the 2x2 estimate.",
        checks: [
          {
            id: "cmd",
            label: "The last model is xtreg",
            kind: "text",
            expr: "e(cmd)",
            equals: "xtreg",
            message: "Use xtreg with the fe option after xtset firm year.",
          },
          {
            id: "coef",
            label: "The policy coefficient matches the specification",
            kind: "value",
            expr: "_b[policy]",
            message:
              "Include firm fixed effects (fe) and year dummies (i.year). The coefficient on policy should equal your difference in differences.",
          },
          {
            id: "cluster",
            label: "Errors are clustered by firm",
            kind: "text",
            expr: "e(clustvar)",
            equals: "firm",
            message: "Add vce(cluster firm) to xtreg.",
          },
          {
            id: "se",
            label: "The standard error matches",
            kind: "value",
            expr: "_se[policy]",
            message:
              "Keep the specification as xtreg lsales policy i.year, fe vce(cluster firm), with no further covariates.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The two-way fixed-effects coefficient is identical to the 2x2 difference in differences. In which setting would it stop being a clean difference in differences?",
          answers: [
            "When firms adopt at different times and the effect differs across firms or over time, since already-treated firms then serve as comparisons for later adopters",
            "When the panel has more than two years",
            "When the errors are serially correlated, since that biases the coefficient",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "More periods are harmless when every treated firm adopts at the same time and the panel is balanced, as this one is. That is why the estimate matches the 2x2 here.",
            "Serial correlation affects the standard error, which is why we cluster, but it leaves the coefficient where it is.",
          ],
          feedback:
            "With staggered adoption, two-way fixed effects average many comparisons, some of which use already-treated firms as the control group, and with changing effects those comparisons can enter with negative weights.",
        },
        hints: [
          "xtset tells Stata which variables identify the firm and the year.",
          "fe adds a firm effect; i.year adds a dummy for each year. Add the vce option after a comma.",
          "xtset firm year\nxtreg lsales policy i.year, fe vce(cluster firm)",
        ],
        solution:
          "xtset firm year\nxtreg lsales policy i.year, fe vce(cluster firm)",
        explanation:
          "The coefficient is 0.1225, the same as the four-means calculation, because in this sample every treated firm adopts in the same year and every firm is observed in every year. Firm effects absorb permanent differences between firms and year effects absorb what is common to all firms in each year, which is what the first and second differences did by hand. The standard error is 0.032, close to the clustered interaction, and the model uses seven years instead of two periods without changing the point estimate. That equivalence breaks once adoption is staggered. In the full file, with some firms adopting in 2016 and others in 2019, two-way fixed effects would also compare late adopters with firms already treated, so it would estimate a weighted average of effects that need not be interpretable if effects change with time since adoption. This is why the sample was restricted to one adoption cohort and the never-treated.",
      },
      {
        id: "e",
        title: "Look for pre-trends with leads and lags",
        prompt:
          "Interact treat with every year, taking 2015, the last year before the policy, as the reference: regress lsales i.treat##ib2015.year with standard errors clustered by firm. Then test the three pre-policy interactions (2012, 2013 and 2014) jointly with testparm.",
        checks: [
          {
            id: "cluster",
            label: "The event-study regression clusters by firm",
            kind: "value",
            expr: "e(N_clust)",
            equals: 40,
            message:
              "The regression should be clustered by firm, giving 40 clusters. Add vce(cluster firm).",
          },
          {
            id: "lead",
            label: "The 2012 interaction matches",
            kind: "value",
            expr: "_b[1.treat#2012.year]",
            message:
              "Use i.treat##ib2015.year so that 2015 is the reference year and each other year has its own treated-by-year coefficient.",
          },
          {
            id: "lag",
            label: "The 2016 interaction matches",
            kind: "value",
            expr: "_b[1.treat#2016.year]",
            message:
              "Check the specification: the 2016 coefficient is the difference in differences relative to 2015.",
          },
          {
            id: "test",
            label: "The last test is the joint test of the three leads",
            kind: "value",
            expr: "r(p)",
            message:
              "Run testparm i.treat#2012.year i.treat#2013.year i.treat#2014.year right after the regression.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the p-value of the joint test that the interactions for 2012, 2013 and 2014 are zero? Give three decimals.",
          expr: "r(p)",
          decimals: 3,
          mistakes: [
            {
              value: 0.005,
              message:
                "That tests every treated-by-year interaction, including 2016 to 2018, which should be nonzero if the policy works. Test only the three years before the policy.",
            },
          ],
          feedback:
            "The test does not reject, with a p-value near 0.57. Treated and comparison firms moved together before the policy, to the extent this test can tell.",
        },
        hints: [
          "ib2015.year makes 2015 the base level, so each interaction is measured against 2015.",
          "testparm accepts a list of terms; name the three years before the policy.",
          "regress lsales i.treat##ib2015.year, vce(cluster firm)\ntestparm i.treat#2012.year i.treat#2013.year i.treat#2014.year",
        ],
        solution:
          "regress lsales i.treat##ib2015.year, vce(cluster firm)\ntestparm i.treat#2012.year i.treat#2013.year i.treat#2014.year",
        explanation:
          "The 2012, 2013 and 2014 coefficients are 0.04, 0.00 and -0.03, each with a standard error of 0.05 to 0.07, and they are jointly insignificant, while the 2016, 2017 and 2018 coefficients sit near 0.13 and stay there. That is the picture a level shift at the policy date would produce, with no sign of a diverging trend beforehand. It supports parallel trends without proving it. The pre-period has four years and 20 firms per group, so the test has modest power; trends could diverge after 2015 for reasons unrelated to the policy, such as a Manufacturing-specific shock in 2016, and the sector-cohort overlap noted in part a means the data cannot separate those. The assumption has to be defended with knowledge of the sectors and the policy, and the leads are a check on it. Finally, the dynamic coefficients show that the effect arrives in 2016 and persists to 2018, which says more than a single pooled number.",
      },
    ],
    takeaway:
      "Difference-in-differences identifies the effect if the treated group would have followed the comparison group's trend without the policy, an assumption that pre-period leads can check but not prove. Cluster by firm, and be careful with two-way fixed effects once adoption is staggered.",
  },
];
