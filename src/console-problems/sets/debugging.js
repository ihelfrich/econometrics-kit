// Console problems: repairing an analysis (stages 0 and 2 of the Path, see
// docs/curriculum-path.md). Each starter rebuilds a colleague's do-file that
// runs without an error but carries one planted fault: a missing-value code,
// numbers stored as text, a merge on a key that is not unique, nested models
// fitted to different samples, and standard errors clustered on the row. The
// fault is written into visible lines of the starter, so every run of the
// do-file damages the data in the same way. The student finds the fault,
// repairs it and measures what the repair changed.
export const DEBUGGING_PROBLEMS = [
  {
    id: "repair-missing-code",
    set: "debugging",
    title: "A schooling code of 99 read as 99 years",
    level: "Introductory",
    minutes: 25,
    dataset: "labor",
    skills: [
      "tabulate before modeling",
      "missing-value codes",
      "mvdecode",
      "leverage",
      "sample accounting",
    ],
    brief: [
      "A colleague is drafting a note on schooling and pay from the labor survey, 600 fictional workers. Their do-file runs from top to bottom without a single error and reports that a year of schooling goes with about six cents more an hour, with a p-value of 0.012. Nothing in the output says anything is wrong. A slope that small for schooling should still send you back to the data before it goes into a note.",
      "The starter rebuilds the file as the survey office exported it. One line writes the office's code for a 'don't know' answer into the schooling variable, so that every run damages the data in the same way. Find the code with ordinary descriptive commands, repair it, and measure what it did to the mean and to the slope. The data are simulated; no real workers are described.",
    ],
    starter: `* A missing-value code in the labor survey
sysuse labor, clear
* The file as the survey office exported it (leave this line as it is)
replace education = 99 if mod(id, 40) == 0

* The colleague's analysis
summarize education
scalar mean_raw = ____
regress wage education
scalar b_raw = ____

* Part a: look at the values before reading the model
tabulate ____
count if education == ____
scalar n_code = r(N)

* Part b: turn the code into a missing value and check the repair
mvdecode ____, mv(____)
count if education == 99
summarize education
scalar mean_fix = r(mean)

* Part c: refit the colleague's regression
regress wage ____
scalar b_fix = _b[education]

* Part d: who carried the code?
generate byte educ_dk = missing(____)
regress wage educ_dk
`,
    parts: [
      {
        id: "a",
        title: "Look at the values before the model",
        prompt:
          "Complete the colleague's block so that mean_raw holds the mean of education and b_raw the slope on education, exactly as their do-file computed them. Then tabulate education, count the rows holding the suspicious value, and store that count in n_code.",
        checks: [
          {
            id: "mean-raw",
            label: "mean_raw holds the colleague's mean of education",
            kind: "value",
            expr: "scalar(mean_raw)",
            message:
              "Store the mean straight after summarize education with scalar mean_raw = r(mean), before any repair.",
          },
          {
            id: "b-raw",
            label: "b_raw holds the colleague's slope on education",
            kind: "value",
            expr: "scalar(b_raw)",
            message:
              "Store the slope straight after the colleague's regression with scalar b_raw = _b[education].",
          },
          {
            id: "n-code",
            label: "n_code counts the 15 rows coded 99",
            kind: "value",
            expr: "scalar(n_code)",
            equals: 15,
            message:
              "Count the rows where education is 99 and copy r(N) into n_code. The tabulation shows where that value sits.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The tabulation runs from 8 to 19 years, then shows 15 workers at 99. What is 99?",
          answers: [
            "A code, not a quantity: nothing lies between 19 and 99, and no worker has 99 years of schooling",
            "A real value for 15 highly educated workers, which the regression should keep because dropping data loses information",
            "A typing slip for 9 years, so the right repair is to replace 99 with 9",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Years of schooling cannot reach 99, and a gap of 80 empty values between the largest real value and the next is the signature of a code. Keeping it keeps a number that measures nothing.",
            "Nothing in the file says the intended value was 9, and 15 identical slips would be a strange accident. Survey offices use 99 or 98 for 'don't know' and 'refused'; check the codebook, and without one treat the value as unknown, not as a guess.",
          ],
          feedback:
            "A value far outside the plausible range, all at one round number, with nothing between it and the real data, is a missing-value code. Here it marks a 'don't know' answer.",
        },
        hints: [
          "summarize leaves its mean in r(mean), and a regression leaves its slope in _b[education]. Store each straight after the command that made it.",
          "tabulate education lists every value with its count. Look at the bottom of the table.",
          "scalar mean_raw = r(mean); scalar b_raw = _b[education]; tabulate education; count if education == 99",
        ],
        solution:
          "sysuse labor, clear\nreplace education = 99 if mod(id, 40) == 0\nsummarize education\nscalar mean_raw = r(mean)\nregress wage education\nscalar b_raw = _b[education]\ntabulate education\ncount if education == 99\nscalar n_code = r(N)",
        explanation:
          "The colleague's summary already held the clue: a maximum of 99 and a standard deviation of 13.6 years for a variable whose real values span 8 to 19. summarize reports those numbers but cannot know that 99 is a label rather than a measurement, and neither can regress. A one-line tabulation, read before any model, shows 15 workers at a value nobody can have. Keeping mean_raw and b_raw lets you say later exactly what the code did, which is the difference between fixing a bug and documenting one.",
      },
      {
        id: "b",
        title: "Repair the code",
        prompt:
          "Use mvdecode to turn 99 in education into Stata's missing value. Confirm that no 99 remains and that education now has exactly 15 missing values, then summarize education and store the new mean in mean_fix.",
        predict: {
          kind: "number",
          prompt:
            "The colleague's mean was 15.25 years across 600 rows. Fifteen of those rows hold 99. Predict the mean of the other 585 to one decimal before you run the repair.",
          expr: "scalar(mean_fix)",
          decimals: 1,
          reveal:
            "The total was 15.245 × 600 = 9,147 years; the codes contribute 15 × 99 = 1,485 of it. The remaining 7,662 years over 585 workers give 13.10. A code is just another number to the arithmetic, so you can undo it by hand, and doing so is a good check on the repair.",
        },
        checks: [
          {
            id: "no-code",
            label: "No row still holds 99",
            kind: "count",
            if: "education == 99",
            equals: 0,
            message:
              "Every 99 should now be missing. Run mvdecode education, mv(99).",
          },
          {
            id: "missing",
            label: "Education is missing on exactly 15 rows",
            kind: "count",
            if: "missing(education)",
            equals: 15,
            message:
              "mvdecode should create 15 missing values and no others. If the count is different, check that you decoded 99 in education and nothing else.",
          },
          {
            id: "mean-fix",
            label: "mean_fix holds the repaired mean",
            kind: "value",
            expr: "scalar(mean_fix)",
            message:
              "Summarize education after the repair and store r(mean) in mean_fix.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the mean of education after the repair? Give two decimals.",
          expr: "scalar(mean_fix)",
          decimals: 2,
          mistakes: [
            {
              expr: "scalar(mean_raw)",
              message:
                "That is the colleague's mean, with the 15 codes counted as 99 years. Summarize education again after mvdecode.",
            },
          ],
          feedback:
            "Mean schooling is 13.10 years, not 15.25. Fifteen codes in 600 rows moved the mean by more than two years.",
        },
        hints: [
          "mvdecode takes a variable list and the codes to treat as missing in mv().",
          "After the repair, count if education == 99 should report 0 and count if missing(education) should report 15.",
          "mvdecode education, mv(99)",
        ],
        solution:
          "mvdecode education, mv(99)\ncount if education == 99\ncount if missing(education)\nsummarize education\nscalar mean_fix = r(mean)",
        explanation:
          "mvdecode replaces each listed code with a missing value, and Stata leaves missing values out of every summary and every model. The two counts are the repair's receipt: no code remains, and exactly as many values went missing as there were codes, so nothing else was touched. In a do-file you would follow the repair with assert education <= 25 | missing(education), which stops the file if a code ever returns in a later export.",
      },
      {
        id: "c",
        title: "Refit the regression",
        prompt:
          "Rerun the colleague's regression of wage on education on the repaired data, and store the slope in b_fix. Note the number of observations.",
        predict: {
          kind: "choice",
          prompt:
            "The colleague's slope was 0.062 dollars an hour per year of schooling. Once the 15 codes are missing, will the slope be much steeper, about the same, or flatter?",
          answers: ["Much steeper", "About the same", "Flatter"],
          correct: 0,
          reveal:
            "The slope rises from 0.062 to 1.90, about thirty times larger. The 15 coded rows sat at 99 on the x axis with ordinary wages, far to the right of everyone else, so least squares tilted the line almost flat to pass near them. Points far from the mean of x have high leverage, and a code is about as far from the mean as a value can be.",
        },
        checks: [
          {
            id: "n",
            label: "The model uses 571 workers",
            kind: "value",
            expr: "e(N)",
            equals: 571,
            message:
              "After the repair the regression should use 571 workers: 600 rows, less 15 with unknown schooling and 14 without a wage.",
          },
          {
            id: "slope",
            label: "The slope comes from wage on education alone",
            kind: "value",
            expr: "_b[education]",
            message:
              "Regress wage on education with nothing else, after the mvdecode line, so the slope can be compared with the colleague's.",
          },
          {
            id: "b-fix",
            label: "b_fix holds the repaired slope",
            kind: "value",
            expr: "scalar(b_fix)",
            message:
              "Store the slope with scalar b_fix = _b[education] straight after the regression.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the slope on education after the repair? Give three decimals.",
          expr: "scalar(b_fix)",
          decimals: 3,
          mistakes: [
            {
              expr: "scalar(b_raw)",
              message:
                "That is the colleague's slope, estimated with the codes in place. Read the coefficient from the regression after mvdecode.",
            },
            {
              expr: "_se[education]",
              message:
                "That is the standard error. The slope is in the Coefficient column.",
            },
          ],
          feedback:
            "Each extra year of schooling goes with about $1.90 more an hour among the 571 workers with both a wage and a schooling answer.",
        },
        hints: [
          "The command is the colleague's own: regress wage education. The data, not the command, have changed.",
          "Look at Number of obs: it should be 571, not 586.",
          "regress wage education\nscalar b_fix = _b[education]",
        ],
        solution: "regress wage education\nscalar b_fix = _b[education]",
        explanation:
          "The slope is 1.899 with a standard error of 0.141, against the colleague's 0.062 and 0.024. The colleague's p-value of 0.012 was real arithmetic on wrong data: a fault of this kind does not announce itself with an error or an implausible t statistic, and it can leave a 'significant' result that is wrong by a factor of thirty. The sample fell from 586 to 571, and that change is part of the repair, not a loss: the 15 rows never held a measurement of schooling.",
      },
      {
        id: "d",
        title: "Ask who carried the code",
        prompt:
          "Create educ_dk, equal to 1 where education is now missing, and regress wage on it. The coefficient compares the wages of the 15 workers who did not know their schooling with everyone else's.",
        checks: [
          {
            id: "flag",
            label: "educ_dk exists",
            kind: "variable",
            name: "educ_dk",
            message:
              "Create the flag with generate byte educ_dk = missing(education), after the repair.",
          },
          {
            id: "flag-count",
            label: "educ_dk marks the 15 repaired rows",
            kind: "count",
            if: "educ_dk == 1",
            equals: 15,
            message:
              "educ_dk should be 1 on exactly the 15 rows whose schooling is missing. Build it after mvdecode, from missing(education).",
          },
          {
            id: "gap",
            label: "The wage gap of the 15 is estimated",
            kind: "value",
            expr: "_b[educ_dk]",
            message:
              "Regress wage on educ_dk alone; the coefficient is the difference in mean wages between the two groups.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The 15 workers earn $1.57 an hour more than the rest, with a standard error of 2.14. What does the repaired regression license?",
          answers: [
            "Among the 571 workers with a wage and a schooling answer, a year of schooling goes with about $1.90 more an hour; it describes the other 15 only if their missing answers are unrelated to wages, which these data cannot reject but cannot prove",
            "Schooling causes wages to rise by $1.90 an hour per year, now that the data are clean",
            "The 15 workers are a distinct, better-paid group, so excluding them biases the slope and the colleague's estimate should be kept",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Cleaning the data repairs measurement, not identification. The survey's own documentation notes that an unobserved ability raises both schooling and wages, so this is an association.",
            "A gap of 1.57 with a standard error of 2.14 is well within chance for 15 workers. And the colleague's estimate did not include these workers in any meaningful way: it treated their 'don't know' as 99 years.",
          ],
          feedback:
            "Repairing the code makes the slope a description of the workers who answered. Whether it describes the rest depends on why they did not answer, a question about the survey that no regression on these rows settles.",
        },
        hints: [
          "missing(education) is 1 where education is missing and 0 elsewhere.",
          "A regression on a single 0/1 variable is a comparison of two means.",
          "generate byte educ_dk = missing(education)\nregress wage educ_dk",
        ],
        solution:
          "generate byte educ_dk = missing(education)\nregress wage educ_dk",
        explanation:
          "Turning a code into a missing value restricts the analysis to complete records, and complete-case estimates describe the population only if missingness is unrelated to the outcome given the regressors. Here the codes were written by a rule on the worker ID, so by construction they are unrelated to anything, and the wage comparison agrees: a difference of $1.57 with a standard error of $2.14. In a real survey the people who do not know their schooling may differ systematically, and this comparison, along with a look at their other characteristics, belongs in the note beside the estimate.",
      },
    ],
    takeaway:
      "A missing-value code is a number to every command that has not been told otherwise, and with high leverage it can flatten a strong relationship without a single error. Tabulate before you model; once the code is missing, the repaired slope licenses an association among the 571 complete records, not a statement about the 15 who did not answer.",
  },
  {
    id: "repair-string-numbers",
    set: "debugging",
    title: "Weekly pay stored as text, and the rows destring threw away",
    level: "Introductory",
    minutes: 25,
    dataset: "wages",
    skills: [
      "string and numeric storage",
      "destring with ignore()",
      "force and silent missing values",
      "assert",
      "selection on the outcome",
    ],
    brief: [
      "A payroll office sent weekly pay for the 30 fictional workers in the wages file, but its spreadsheet exported the figures as text, the way they look on screen: thousands separators, 'n/a' where a worker's pay was not on record, and an asterisk on two figures the office estimated. The starter builds that file from the hourly wage and then drops the wage, so the text column is all you have, as it would be in practice.",
      "A colleague converted the column with destring, force, and the do-file runs: the regression reports a sensible-looking slope, and a third of the workers have quietly vanished. Find which ones, convert the column without losing a figure, and show what the lost rows did to the mean and the slope. The data are simulated.",
    ],
    starter: `* Weekly pay exported as text
sysuse wages, clear
* The payroll export (leave these lines as they are)
generate str10 pay = string(round(wage * 40), "%9.0fc")
replace pay = "n/a" if inlist(id, 12, 25)
replace pay = pay + "*" if inlist(id, 8, 29)
drop wage

* The colleague's analysis
destring pay, generate(pay_num) force
summarize pay_num
scalar mean_force = ____
regress pay_num education
scalar b_force = ____
scalar n_force = e(N)

* Part a: which figures did force throw away?
list id pay if missing(pay_num)
count if missing(pay_num) & pay != ____
scalar n_lost = r(N)

* Part b: keep the estimate flag, blank the n/a, convert and check
generate byte estimated = strpos(pay, ____) > 0
replace pay = "" if pay == "n/a"
destring pay, generate(pay_fix) ignore(____)
assert missing(pay_fix) == (pay == "")

* Part c: the summary and the regression on every figure
summarize pay_fix
scalar mean_fix = r(mean)
regress pay_fix ____
scalar b_fix = _b[education]

* Part d: do the office's estimates drive the result?
regress pay_fix education if ____
`,
    parts: [
      {
        id: "a",
        title: "Count what force threw away",
        prompt:
          "Complete the colleague's block so that mean_force and b_force hold their mean and slope. Then list the rows where pay_num is missing and count those that held a pay figure, leaving out the two genuine 'n/a' entries. Store that count in n_lost.",
        predict: {
          kind: "number",
          prompt:
            "There are 30 workers and two of them have 'n/a'. Before you look at the regression output: how many workers will the colleague's regression use?",
          expr: "scalar(n_force)",
          decimals: 0,
          reveal:
            "The regression uses only 19 workers, because destring with force turns anything that is not already a plain number into a missing value, so every figure of 1,000 or more (it carries a comma) and every figure with an asterisk went, along with the two 'n/a'. The output says '11 missing values generated' in one line that is easy to scroll past.",
        },
        checks: [
          {
            id: "mean-force",
            label: "mean_force holds the colleague's mean",
            kind: "value",
            expr: "scalar(mean_force)",
            message:
              "Store the mean straight after summarize pay_num with scalar mean_force = r(mean).",
          },
          {
            id: "b-force",
            label: "b_force holds the colleague's slope",
            kind: "value",
            expr: "scalar(b_force)",
            message:
              "Store the slope straight after the colleague's regression with scalar b_force = _b[education].",
          },
          {
            id: "n-lost",
            label: "n_lost counts the 9 figures force turned into missing",
            kind: "value",
            expr: "scalar(n_lost)",
            equals: 9,
            message:
              'Count rows where pay_num is missing but pay is not "n/a". Strings are compared in double quotes: pay != "n/a".',
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Look at the list of rows force made missing. What do the nine lost figures have in common?",
          answers: [
            "Each contains a character that is not part of a plain number, a comma or an asterisk, and the commas mark every figure of $1,000 or more",
            "They are random typing errors, so losing them only costs precision",
            "They are the workers with the least schooling",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The lost figures are not random, because every weekly pay figure of 1,000 or more has a thousands separator, so force removed the whole top of the distribution. That is selection on the outcome, which biases more than it costs precision.",
            "Schooling played no part in which rows went. The rule was about characters in the pay text, and the comma tracks the size of the pay figure.",
          ],
          feedback:
            "The option did exactly what its name says, and the rows it removed are defined by formatting, which here tracks the size of the number.",
        },
        hints: [
          "summarize leaves its mean in r(mean); regress leaves the slope in _b[education].",
          'Compare a string with a string literal in double quotes: pay != "n/a".',
          'count if missing(pay_num) & pay != "n/a"\nscalar n_lost = r(N)',
        ],
        solution:
          'sysuse wages, clear\ngenerate str10 pay = string(round(wage * 40), "%9.0fc")\nreplace pay = "n/a" if inlist(id, 12, 25)\nreplace pay = pay + "*" if inlist(id, 8, 29)\ndrop wage\ndestring pay, generate(pay_num) force\nsummarize pay_num\nscalar mean_force = r(mean)\nregress pay_num education\nscalar b_force = _b[education]\nscalar n_force = e(N)\nlist id pay if missing(pay_num)\ncount if missing(pay_num) & pay != "n/a"\nscalar n_lost = r(N)',
        explanation:
          "Two of the eleven missing values are real: the office had no figure. The other nine are artifacts of the conversion: seven figures over $1,000, one over $1,000 with an asterisk, and one under $1,000 with an asterisk. The useful habit is to count missing values before and after any conversion and to account for every one that appeared. force is a promise that you have already checked that nothing of value will be lost, and the colleague had not.",
      },
      {
        id: "b",
        title: "Convert without losing a figure",
        prompt:
          "Before converting, record which figures were estimates in a 0/1 variable estimated. Replace 'n/a' with an empty string, then destring pay into pay_fix, telling destring to ignore the comma and the asterisk. End with the assert line, which stops the do-file if any figure became missing.",
        checks: [
          {
            id: "estimated",
            label: "estimated marks the two asterisked figures",
            kind: "count",
            if: "estimated == 1",
            equals: 2,
            message:
              'estimated should be 1 on the two rows whose pay contains an asterisk. Build it before the conversion, with strpos(pay, "*") > 0.',
          },
          {
            id: "pay-fix",
            label: "pay_fix exists",
            kind: "variable",
            name: "pay_fix",
            message:
              'Create the numeric column with destring pay, generate(pay_fix) ignore(",*").',
          },
          {
            id: "missing",
            label: "pay_fix is missing only for the two n/a rows",
            kind: "count",
            if: "missing(pay_fix)",
            equals: 2,
            message:
              "Only the two 'n/a' rows should be missing. If more are, a character other than the comma and the asterisk is still blocking the conversion.",
          },
          {
            id: "large",
            label: "The eight figures of $1,000 or more survive",
            kind: "count",
            if: "pay_fix >= 1000 & !missing(pay_fix)",
            equals: 8,
            message:
              "pay_fix should be numeric and keep the eight figures with a thousands separator. Put the comma inside ignore().",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Which repair turns '1,050' into 1050 and '588*' into 588 without losing any figure?",
          answers: [
            "Blank the 'n/a' entries, then destring with ignore(\",*\"), and assert that only the blank rows are missing",
            "destring pay, replace force, as the colleague did, but on a copy of the data",
            "encode pay, generate(pay_code), which turns the text into numbers",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "force on a copy loses the same nine figures. The fault is the option, not where it runs.",
            "encode assigns 1, 2, 3, … to the distinct strings in alphabetical order, so '1,002' becomes 1 and '982' becomes the largest code. The result is a set of labels, not pay.",
          ],
          feedback:
            "ignore() removes exactly the characters you name, so any other surprise still blocks the conversion and destring says so. The assert turns 'I checked' into a line that fails loudly if a later export changes.",
        },
        hints: [
          'strpos(pay, "*") is the position of the first asterisk, and 0 when there is none.',
          "destring's ignore() takes a string of characters to strip, here the comma and the asterisk together.",
          'generate byte estimated = strpos(pay, "*") > 0\nreplace pay = "" if pay == "n/a"\ndestring pay, generate(pay_fix) ignore(",*")',
        ],
        solution:
          'generate byte estimated = strpos(pay, "*") > 0\nreplace pay = "" if pay == "n/a"\ndestring pay, generate(pay_fix) ignore(",*")\nassert missing(pay_fix) == (pay == "")',
        explanation:
          "destring now reports that it removed commas and asterisks and generated two missing values, which matches the two blank entries. The asterisk carried information, that the office estimated the figure, so it is saved in its own variable before ignore() strips it. Had you left 'n/a' in place, destring would have refused to convert and said why, which is the behavior you want from a conversion: a refusal you can read is better than a silent loss.",
      },
      {
        id: "c",
        title: "Measure what the lost rows did",
        prompt:
          "Summarize pay_fix and store its mean in mean_fix, then regress pay_fix on education and store the slope in b_fix. Compare both with the colleague's numbers.",
        predict: {
          kind: "choice",
          prompt:
            "The colleague's slope was $31.9 a week per year of schooling, estimated on the 19 workers paid under $1,000. With every figure restored, will the slope be steeper, about the same, or flatter?",
          answers: ["Steeper", "About the same", "Flatter"],
          correct: 0,
          reveal:
            "The slope rises to $35.5, because cutting off the sample at a value of the outcome removes the high earners among the well schooled, so the line through the survivors is pulled flat. Truncation on y biases a slope toward zero even when the rows lost look like 'just a formatting problem'.",
        },
        checks: [
          {
            id: "n",
            label: "The model uses 28 workers",
            kind: "value",
            expr: "e(N)",
            equals: 28,
            message:
              "The regression should use 28 workers: 30 less the two with no figure. If it uses 19, you regressed pay_num instead of pay_fix.",
          },
          {
            id: "slope",
            label: "The slope is from pay_fix on education alone",
            kind: "value",
            expr: "_b[education]",
            message:
              "Regress pay_fix on education with nothing else, so the slope can be compared with the colleague's.",
          },
          {
            id: "mean-fix",
            label: "mean_fix holds the mean of pay_fix",
            kind: "value",
            expr: "scalar(mean_fix)",
            message:
              "Summarize pay_fix and store r(mean) in mean_fix before running the regression.",
          },
          {
            id: "b-fix",
            label: "b_fix holds the repaired slope",
            kind: "value",
            expr: "scalar(b_fix)",
            message:
              "Store the slope with scalar b_fix = _b[education] straight after the regression.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By how many dollars a week did force understate mean pay? Compute mean_fix − mean_force and give one decimal.",
          expr: "scalar(mean_fix) - scalar(mean_force)",
          decimals: 1,
          mistakes: [
            {
              expr: "scalar(mean_fix)",
              message:
                "That is the repaired mean itself. The question asks for the difference from the colleague's mean.",
            },
            {
              expr: "scalar(b_fix) - scalar(b_force)",
              message:
                "That is the change in the slope. The question asks about the mean of pay.",
            },
          ],
          feedback:
            "The colleague's mean was $79 a week too low, about 9 percent, because the conversion removed the top of the distribution.",
        },
        hints: [
          "The commands are the colleague's, applied to pay_fix instead of pay_num.",
          "display scalar(mean_fix) - scalar(mean_force) gives the difference.",
          "summarize pay_fix\nscalar mean_fix = r(mean)\nregress pay_fix education\nscalar b_fix = _b[education]",
        ],
        solution:
          "summarize pay_fix\nscalar mean_fix = r(mean)\nregress pay_fix education\nscalar b_fix = _b[education]",
        explanation:
          "Mean weekly pay is $861.5 on 28 workers against the colleague's $782.4 on 19, and the slope is $35.5 (standard error 10.4) against $31.9. The slope moved less than the mean did, and the colleague's interval happened to contain the repaired value, but that is luck of this sample: the conversion removed rows by a rule on the outcome, and such a rule biases both the level and, in general, the slope. Counting the sample, 28 rather than 19, is how a reader of the note would have caught it.",
      },
      {
        id: "d",
        title: "Check the office's estimates",
        prompt:
          "Refit the regression without the two figures the office estimated, using the estimated flag from part b, and compare the slope with part c.",
        checks: [
          {
            id: "n",
            label: "The model uses the 26 reported figures",
            kind: "value",
            expr: "e(N)",
            equals: 26,
            message:
              "Restrict the regression to rows where estimated is 0: if !estimated, or if estimated == 0.",
          },
          {
            id: "slope",
            label: "The slope is from pay_fix on education",
            kind: "value",
            expr: "_b[education]",
            message:
              "Keep the same model, regress pay_fix education, and change only the if condition.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "What do the repaired estimates license?",
          answers: [
            "In this payroll extract of 28 workers, each extra year of schooling goes with about $35 more a week (standard error about 10); leaving out the two estimated figures gives about $34, so the estimates do not drive the result",
            "The colleague's $31.9 was close enough, so the conversion error did not matter",
            "Each year of schooling causes weekly pay to rise by $35",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The slopes are close by luck of this sample; the mean was off by $79 and a third of the workers were missing. A conversion that removes rows by the value of the outcome cannot be trusted to be harmless in general.",
            "The file records schooling and pay, not an intervention on schooling. The slope is an association among these 28 workers.",
          ],
          feedback:
            "The repair restores the sample the question is about, and the sensitivity check shows the two estimated figures are not what the slope rests on.",
        },
        hints: [
          "An if condition can use a 0/1 variable directly: if !estimated keeps the rows where it is 0.",
          "The slope should move by less than its standard error.",
          "regress pay_fix education if !estimated",
        ],
        solution: "regress pay_fix education if !estimated",
        explanation:
          "Without the two estimated figures the slope is $33.8 with a standard error of $10.5, a change of $1.6 against a standard error of about $10, so the office's estimates do not drive the result. Keeping the flag made the check one line long. Had the asterisk simply been stripped, the information that two figures were estimated would have gone with it.",
      },
    ],
    takeaway:
      "destring with force converts what it can and discards the rest with a one-line note, and here the rest was every figure of $1,000 or more. Name the characters to strip with ignore(), assert that only genuinely empty entries became missing, and then the repaired slope of about $35 a week licenses an association among these 28 workers.",
  },
  {
    id: "repair-duplicate-merge-key",
    set: "debugging",
    title: "A results file with two sittings, and a merge that ran anyway",
    level: "Intermediate",
    minutes: 35,
    dataset: "schools",
    skills: [
      "isid and duplicates",
      "merge 1:1, 1:m and m:1",
      "_merge and row counts",
      "choosing which duplicate to keep",
      "sample accounting",
    ],
    brief: [
      "A fictional district gave a tutoring program to 12 of its 24 schools by lottery and asks whether it raised the later test score. Pupils in program schools were offered a resit, and the results file keeps both sittings for the 24 pupils who took it. The trial's protocol names the first sitting as the outcome. The starter builds that results file from the schools data, so that it is the same on every run; in the simulation a resit scores six points above the first sitting.",
      "A colleague tried merge 1:1, got an error, switched to merge 1:m, and the do-file ran. Their estimate is 4.4 points with p = 0.049. Count the rows, find the key that is not unique, repair the merge, and show what the duplicates did to the estimate. The data are simulated.",
    ],
    starter: `* A merge on a key that is not unique
* The district's results file (leave these lines as they are)
sysuse schools, clear
keep pupil treated posttest
expand 2 if treated == 1 & mod(pupil, 8) == 0
bysort pupil: generate sitting = _n
replace posttest = posttest + 6 if sitting == 2
rename posttest score
drop treated
tempfile results
save \`results'

* The colleague's analysis: merge 1:1 stopped with an error, so they used 1:m
sysuse schools, clear
drop posttest
merge 1:m pupil using \`results'
regress score treated, vce(cluster school)
scalar b_dup = ____

* Part a: count rows against pupils
count
scalar n_rows = ____
capture noisily isid ____

* Part b: find the repeated key in the results file
use \`results', clear
duplicates report ____
duplicates tag pupil, generate(____)
count if dup > 0

* Part c: keep the first sitting, then merge 1:1
keep if ____
isid pupil
tempfile first
save \`first'
sysuse schools, clear
drop posttest
merge ____ pupil using \`first'
tabulate _merge
count

* Part d: the estimate on one row per pupil
regress score treated, vce(cluster school)
scalar b_fix = ____
display scalar(b_dup) - scalar(b_fix)
`,
    parts: [
      {
        id: "a",
        title: "Count rows against pupils",
        prompt:
          "Store the colleague's coefficient on treated in b_dup. Then count the rows in the merged file, store the count in n_rows, and ask isid whether pupil still identifies a row. Use capture noisily so the do-file reports the answer without stopping.",
        predict: {
          kind: "choice",
          prompt:
            "The schools file has 480 pupils, one row each. After the colleague's merge, will the analysis file have fewer than 480 rows, exactly 480, or more?",
          answers: ["Fewer than 480", "Exactly 480", "More than 480"],
          correct: 2,
          reveal:
            "The merged file has 504 rows, because merge 1:m lets the using file repeat the key, so each pupil with two sittings was matched twice and their row in the schools file was copied. Every row has _merge equal to 3, so the merge table looks perfect; only the row count gives it away.",
        },
        checks: [
          {
            id: "b-dup",
            label: "b_dup holds the colleague's coefficient",
            kind: "value",
            expr: "scalar(b_dup)",
            message:
              "Store the coefficient straight after the colleague's regression with scalar b_dup = _b[treated].",
          },
          {
            id: "n-rows",
            label: "n_rows holds the merged row count",
            kind: "value",
            expr: "scalar(n_rows)",
            equals: 504,
            message:
              "Run count on the merged file and copy r(N) into n_rows. The count is of rows, not of pupils.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many rows does the merged file have?",
          expr: "scalar(n_rows)",
          decimals: 0,
          mistakes: [
            {
              value: 480,
              message:
                "480 is the number of pupils. Count the rows of the merged file: the merge copied some pupils.",
            },
          ],
          feedback:
            "504 rows for 480 pupils: 24 pupils appear twice. isid pupil fails, which is the fact the colleague's error message was reporting.",
        },
        hints: [
          "count with no condition reports the number of rows and leaves it in r(N).",
          "isid stops the do-file when the variable does not identify rows; capture noisily shows the message and carries on.",
          "scalar b_dup = _b[treated]\ncount\nscalar n_rows = r(N)\ncapture noisily isid pupil",
        ],
        solution:
          "sysuse schools, clear\nkeep pupil treated posttest\nexpand 2 if treated == 1 & mod(pupil, 8) == 0\nbysort pupil: generate sitting = _n\nreplace posttest = posttest + 6 if sitting == 2\nrename posttest score\ndrop treated\ntempfile results\nsave `results'\nsysuse schools, clear\ndrop posttest\nmerge 1:m pupil using `results'\nregress score treated, vce(cluster school)\nscalar b_dup = _b[treated]\ncount\nscalar n_rows = r(N)\ncapture noisily isid pupil",
        explanation:
          "A merge should change the number of columns, not the number of units. Predicting the row count before a merge, and comparing it afterward, is the cheapest check there is, and here it catches the fault at once: 504 rows for 480 pupils. The _merge table cannot catch it, because every row did match; it matched twice. The error the colleague worked around was the correct answer.",
      },
      {
        id: "b",
        title: "Find the repeated key",
        prompt:
          "Load the results file, report duplicates on pupil, and create dup with duplicates tag so that it counts each row's other copies. Count the rows involved.",
        checks: [
          {
            id: "rows",
            label: "The results file is in memory, 504 rows",
            kind: "observations",
            equals: 504,
            message:
              "Load the results file with use `results', clear. It holds 504 rows: 480 first sittings and 24 resits.",
          },
          {
            id: "dup",
            label: "dup exists",
            kind: "variable",
            name: "dup",
            message: "Create the tag with duplicates tag pupil, generate(dup).",
          },
          {
            id: "dup-count",
            label: "48 rows belong to pupils with two sittings",
            kind: "count",
            if: "dup > 0",
            equals: 48,
            message:
              "dup should be positive on both rows of each of the 24 repeated pupils, 48 rows. Tag on pupil alone.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Why did merge 1:1 stop while merge 1:m ran?",
          answers: [
            "1:1 requires pupil to be unique in both files; 1:m allows the using file to repeat it, so each resitting pupil's row was copied once per sitting",
            "1:m is the right type here because a pupil can have several results, so the error from 1:1 was a false alarm",
            "1:1 failed because some pupils in the schools file have no result",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The protocol defines one outcome per pupil, the first sitting. A merge type should describe the relationship you intend, and 1:m describes one you do not.",
            "Every pupil has a result; the report shows 456 pupils with one row and 24 with two, 480 in all. The error was about uniqueness, not about unmatched rows.",
          ],
          feedback:
            "The merge type is an assertion about the keys. 1:1 asserted something false and said so; 1:m asserted something true of the file but wrong for the analysis.",
        },
        hints: [
          "The results file was saved under the local name results: use `results', clear.",
          "duplicates report pupil shows how many pupils appear once and twice; duplicates tag adds a variable with the count of other copies.",
          "use `results', clear\nduplicates report pupil\nduplicates tag pupil, generate(dup)\ncount if dup > 0",
        ],
        solution:
          "use `results', clear\nduplicates report pupil\nduplicates tag pupil, generate(dup)\ncount if dup > 0",
        explanation:
          "Twenty-four pupils have two rows, distinguished by sitting, and the rows are not identical copies, so duplicates drop would not remove them and should not: the rows hold different scores, and which to keep is a substantive decision that the protocol, not the software, makes. In a real file you would also ask whether the repeats are confined to one group, and here they are: all 24 are in program schools, which is why they can move the treatment estimate.",
      },
      {
        id: "c",
        title: "Keep one sitting and merge 1:1",
        prompt:
          "Keep the first sitting, confirm with isid that pupil now identifies rows, save the result, reload the schools data and merge it 1:1 on pupil. Tabulate _merge and count the rows.",
        checks: [
          {
            id: "rows",
            label: "The merged file has 480 rows",
            kind: "observations",
            equals: 480,
            message:
              "After a 1:1 merge on pupil the file should have one row per pupil, 480. Keep sitting == 1 before saving the results.",
          },
          {
            id: "first",
            label: "Every row holds a first sitting",
            kind: "count",
            if: "sitting == 1",
            equals: 480,
            message:
              "Every row should come from the first sitting. Use keep if sitting == 1 on the results file before saving it.",
          },
          {
            id: "scores",
            label: "Every pupil has a score",
            kind: "count",
            if: "!missing(score)",
            equals: 480,
            message:
              "Every pupil should match a score. Merge the schools data, as master, 1:1 on pupil with the saved first-sitting file.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "A second district file has one row per school, 24 rows. Which merge attaches it to these 480 pupils, and what should you check afterward?",
          answers: [
            "merge m:1 school: school repeats in the pupil file and is unique in the school file; afterward _merge should be 3 on all rows and there should still be 480 rows",
            "merge 1:m school, because one school has many pupils",
            "merge m:m school, since both files can have several rows per school",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The first side of the type refers to the master. With pupils in memory, school repeats in the master, so 1:m would stop with the same error as before. m:1 says many master rows to one using row.",
            "m:m pairs rows by their order within each key, which is almost never what anyone means. A file with one row per school is unique on school, and m:1 asserts exactly that.",
          ],
          feedback:
            "m:1 is right when the key repeats in memory and is unique in the using file. It adds columns, never rows, so the count before and after should agree.",
        },
        hints: [
          "keep if sitting == 1, then isid pupil should run silently.",
          "Save to a new tempfile, reload the schools data, drop its posttest, and merge 1:1 pupil.",
          "keep if sitting == 1\nisid pupil\ntempfile first\nsave `first'\nsysuse schools, clear\ndrop posttest\nmerge 1:1 pupil using `first'",
        ],
        solution:
          "keep if sitting == 1\nisid pupil\ntempfile first\nsave `first'\nsysuse schools, clear\ndrop posttest\nmerge 1:1 pupil using `first'\ntabulate _merge\ncount",
        explanation:
          "With one row per pupil in each file, 1:1 is the true relationship and the merge runs: 480 rows, all matched. isid before the save turns the decision into an assertion the do-file enforces. Adding assert _merge == 3 after the merge, or the assert(match) option, would make the do-file stop if a pupil ever lacked a result, instead of carrying a row with a missing score into the regression.",
      },
      {
        id: "d",
        title: "Show what the duplicates did",
        prompt:
          "Rerun the colleague's regression on the repaired file, store the coefficient in b_fix, and compare it with b_dup.",
        predict: {
          kind: "choice",
          prompt:
            "Will the program effect rise, fall or stay about the same once each pupil appears once?",
          answers: ["Rise", "Fall", "Stay about the same"],
          correct: 1,
          reveal:
            "The estimate falls from 4.41 to 3.87, and the p-value rises from 0.049 to 0.081. Every duplicated row was a resit in a program school, scored six points higher, so the duplicates added high scores to the treated group only. A duplicated key is not neutral noise when the duplication is related to treatment.",
        },
        checks: [
          {
            id: "n",
            label: "The model uses 480 pupils",
            kind: "value",
            expr: "e(N)",
            equals: 480,
            message:
              "The regression should use one row per pupil, 480. If it uses 504, it ran on the colleague's merged file.",
          },
          {
            id: "effect",
            label: "The coefficient on treated is from the repaired file",
            kind: "value",
            expr: "_b[treated]",
            message:
              "Regress score on treated with vce(cluster school), after the 1:1 merge.",
          },
          {
            id: "b-fix",
            label: "b_fix holds the repaired coefficient",
            kind: "value",
            expr: "scalar(b_fix)",
            message:
              "Store the coefficient with scalar b_fix = _b[treated] straight after the regression.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "By how many points did the duplicates inflate the estimate? Compute b_dup − b_fix and give three decimals.",
          expr: "scalar(b_dup) - scalar(b_fix)",
          decimals: 3,
          mistakes: [
            {
              expr: "scalar(b_fix)",
              message:
                "That is the repaired estimate itself. The question asks for the difference from the colleague's.",
            },
            {
              expr: "scalar(b_dup)",
              message:
                "That is the colleague's estimate. Subtract the repaired estimate from it.",
            },
          ],
          feedback:
            "The duplicates added about half a point, an eighth of the estimate, and were enough to move the p-value across 0.05.",
        },
        hints: [
          "The command is the colleague's own; only the data changed.",
          "display scalar(b_dup) - scalar(b_fix) gives the difference.",
          "regress score treated, vce(cluster school)\nscalar b_fix = _b[treated]",
        ],
        solution:
          "regress score treated, vce(cluster school)\nscalar b_fix = _b[treated]\ndisplay scalar(b_dup) - scalar(b_fix)",
        explanation:
          "The estimate is 3.87 points with a clustered standard error of 2.12 and 24 clusters, against 4.41 on the duplicated file. The standard error barely changed, because the 24 clusters, not the rows, carry the information; so the duplicates did their damage through the point estimate. Under the lottery, 3.87 estimates the effect of offering the program on the first-sitting score, and with p = 0.081 the data do not rule out zero at the 5 percent level. The resits answer a different question, the effect on the best of two attempts, and that one needs its own definition and its own analysis.",
      },
    ],
    takeaway:
      "A merge that runs is not a merge that is right: check that the key is unique where the merge type says it is, and count rows before and after. On one row per pupil, the lottery licenses an estimated effect of 3.9 points on the first sitting, which the data cannot distinguish from zero at the 5 percent level.",
  },
  {
    id: "repair-nested-samples",
    set: "debugging",
    title: "Two nested models fitted to different workers",
    level: "Intermediate",
    minutes: 35,
    dataset: "labor",
    skills: [
      "e(N) and e(sample)",
      "complete-case markers",
      "common-sample comparisons",
      "decomposing a coefficient change",
      "bias amplification",
    ],
    brief: [
      "A colleague's table reports a log-wage regression on schooling and then adds a parent's years of schooling as a control. The coefficient on education moves from 0.0986 to 0.0971, and the draft says that family background 'explains almost none of the return to schooling'. The do-file runs, and both models are correctly specified commands.",
      "The fault is in what the table does not show: the two models use different workers. The survey had a long form with family-background questions and a short form without them, and workers with fewer than eight years of experience got the short form, so their parent_educ is blank; the starter writes that rule in a visible line. Account for the sample of each model, put them on a common sample, and split the colleague's change into the part due to the sample and the part due to the control. The labor data are simulated; the dataset's documentation says that schooling raises the log wage by 0.075 a year and that an unobserved ability raises both schooling and wages.",
    ],
    starter: `* Nested models on different samples
sysuse labor, clear
generate lwage = ln(wage)
* The short form had no family-background questions (leave this line as it is)
replace parent_educ = . if experience < 8

* Part a: the colleague's table, with the N of each model
regress lwage education
scalar b1 = _b[education]
scalar n1 = ____
regress lwage education parent_educ
scalar b2 = _b[education]
scalar n2 = ____

* Part b: mark the rows that both models can use
generate byte common = !missing(____, ____, ____)
count if common

* Part c: model 1 on the common sample
regress lwage education if ____
scalar b1c = _b[education]

* Part d: split the change into sample and control
scalar d_sample = ____
scalar d_control = ____
display "sample: " d_sample "   control: " d_control
`,
    parts: [
      {
        id: "a",
        title: "Read the table with its N",
        prompt:
          "Complete the colleague's block so that n1 and n2 hold the number of workers each model used. A coefficient is not read until its N, and the rule that produced it, are known.",
        checks: [
          {
            id: "n1",
            label: "n1 holds model 1's sample size",
            kind: "value",
            expr: "scalar(n1)",
            equals: 586,
            message:
              "Store e(N) straight after the first regression: scalar n1 = e(N).",
          },
          {
            id: "n2",
            label: "n2 holds model 2's sample size",
            kind: "value",
            expr: "scalar(n2)",
            equals: 436,
            message:
              "Store e(N) straight after the second regression: scalar n2 = e(N).",
          },
          {
            id: "b2",
            label: "b2 holds model 2's coefficient on education",
            kind: "value",
            expr: "scalar(b2)",
            message:
              "The second model regresses lwage on education and parent_educ; keep the colleague's line and the scalar after it.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many workers does model 2 lose relative to model 1?",
          expr: "scalar(n1) - scalar(n2)",
          decimals: 0,
          mistakes: [
            {
              value: 164,
              message:
                "164 counts from the 600 rows in the file. Model 1 had already left out the 14 workers without a wage; compare the two models' e(N).",
            },
          ],
          feedback:
            "Model 2 loses 150 workers, so a change in a coefficient between the two columns mixes a new control with a new sample.",
        },
        hints: [
          "Every estimation command leaves the number of observations it used in e(N).",
          "Store e(N) before running the next model, which replaces it.",
          "scalar n1 = e(N) after the first regress; scalar n2 = e(N) after the second.",
        ],
        solution:
          "sysuse labor, clear\ngenerate lwage = ln(wage)\nreplace parent_educ = . if experience < 8\nregress lwage education\nscalar b1 = _b[education]\nscalar n1 = e(N)\nregress lwage education parent_educ\nscalar b2 = _b[education]\nscalar n2 = e(N)",
        explanation:
          "Model 1 uses 586 workers, the 600 less 14 with no wage. Model 2 uses 436. Stata drops any row with a missing value in any variable of the model, without a warning, so adding a regressor can also remove rows. The colleague's table, like many published tables, reports both coefficients without saying that they describe different people.",
      },
      {
        id: "b",
        title: "Build the common sample",
        prompt:
          "Create common, equal to 1 where lwage, education and parent_educ are all present. Count it and check that it matches model 2's N.",
        checks: [
          {
            id: "common",
            label: "common exists",
            kind: "variable",
            name: "common",
            message:
              "Create the marker with generate byte common = !missing(lwage, education, parent_educ).",
          },
          {
            id: "count",
            label: "common marks the 436 workers model 2 used",
            kind: "count",
            if: "common == 1",
            equals: 436,
            message:
              "common should be 1 on exactly the 436 rows with all three variables present. List every variable of the larger model inside !missing().",
          },
          {
            id: "rule",
            label: "No worker with under eight years of experience is in it",
            kind: "count",
            if: "common == 1 & experience < 8",
            equals: 0,
            message:
              "The marker should exclude the short-form workers, whose parent_educ is missing. Include parent_educ in the !missing() list.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "Which workers leave the sample when parent_educ enters?",
          answers: [
            "The 150 workers with fewer than eight years of experience and a recorded wage: the newest entrants, not a random draw",
            "A random set of 150 workers, so the change of sample cannot move the coefficient",
            "The 14 workers without a wage",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The rule is visible in the starter: parent_educ is missing exactly when experience is under eight. The rows lost are a defined group, and nothing guarantees that the wage–schooling relationship is the same in it.",
            "Those 14 were already out of model 1. The 150 lost between the models are the short-form workers.",
          ],
          feedback:
            "The 150 are the newest workers, with a mean of 3.6 years of experience against 21.1 in the common sample.",
        },
        hints: [
          "missing() accepts several variables and is 1 if any of them is missing; !missing() is 1 when all are present.",
          "generate byte common = e(sample) straight after model 2 gives the same marker; the explicit version does not depend on which model ran last.",
          "generate byte common = !missing(lwage, education, parent_educ)\ncount if common",
        ],
        solution:
          "generate byte common = !missing(lwage, education, parent_educ)\ncount if common",
        explanation:
          "The marker names the sample explicitly, and its count matches model 2's N, which is the check that it is the right one. e(sample) after model 2 would give the same rows, but it depends on which model ran last, and a later edit can change that silently. A complete-case marker built from the largest model's variables is a line a reader can audit.",
      },
      {
        id: "c",
        title: "Refit model 1 on the common sample",
        prompt:
          "Rerun model 1, lwage on education alone, on the common sample and store the coefficient in b1c.",
        predict: {
          kind: "choice",
          prompt:
            "Model 1 gave 0.0986 on all 586 workers. Refitted on the 436 in the common sample, will the coefficient on education be higher, about the same, or lower?",
          answers: ["Higher", "About the same", "Lower"],
          correct: 2,
          reveal:
            "The coefficient falls to 0.0915, because in this sample the 150 newest workers show a steeper wage–schooling gradient (0.138 among them alone), so removing them lowers the slope. No variable was added: the whole change is who is being compared.",
        },
        checks: [
          {
            id: "n",
            label: "The model uses the 436 common-sample workers",
            kind: "value",
            expr: "e(N)",
            equals: 436,
            message:
              "Restrict model 1 with if common so that it uses the same 436 workers as model 2.",
          },
          {
            id: "b",
            label: "The coefficient is from lwage on education alone",
            kind: "value",
            expr: "_b[education]",
            message:
              "Model 1 has education as its only regressor. Add if common, not parent_educ.",
          },
          {
            id: "b1c",
            label: "b1c holds the common-sample coefficient",
            kind: "value",
            expr: "scalar(b1c)",
            message:
              "Store the coefficient with scalar b1c = _b[education] straight after the regression.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How much of the colleague's change is due to the sample alone? Give b1c − b1 to four decimals.",
          expr: "scalar(b1c) - scalar(b1)",
          decimals: 4,
          mistakes: [
            {
              expr: "scalar(b2) - scalar(b1)",
              message:
                "That is the colleague's whole change, sample and control together. Compare model 1 on the common sample with model 1 on the full sample.",
            },
            {
              expr: "scalar(b2) - scalar(b1c)",
              message:
                "That is the part due to the control, with the sample held fixed. The question asks for the part due to the sample.",
            },
          ],
          feedback:
            "The sample alone lowers the coefficient by 0.0070, more than four times the colleague's whole change of −0.0015.",
        },
        hints: [
          "if common keeps the rows where the marker is 1.",
          "The model is the colleague's model 1; only the sample changes.",
          "regress lwage education if common\nscalar b1c = _b[education]",
        ],
        solution:
          "regress lwage education if common\nscalar b1c = _b[education]",
        explanation:
          "On the 436 common-sample workers the return is 0.0915, against 0.0986 on all 586. Nothing was held constant that was not held constant before; only the set of workers changed. Whether the newest entrants truly have a steeper gradient or this is sampling variation, it is a difference between people, and the colleague's table attributed it to a variable.",
      },
      {
        id: "d",
        title: "Split the change into sample and control",
        prompt:
          "Store d_sample = b1c − b1, the change due to the sample, and d_control = b2 − b1c, the change due to adding parent_educ on a fixed sample. The two add up to the colleague's b2 − b1.",
        predict: {
          kind: "choice",
          prompt:
            "On the common sample, will adding parent_educ raise or lower the coefficient on education?",
          answers: ["Raise it", "Leave it unchanged", "Lower it"],
          correct: 0,
          reveal:
            "Adding parent_educ raises the coefficient from 0.0915 to 0.0971, by 0.0056. The colleague's fall of 0.0015 was the sum of a fall of 0.0070 from the sample and a rise of 0.0056 from the control, two effects of opposite sign that nearly canceled.",
        },
        checks: [
          {
            id: "sample",
            label: "d_sample holds b1c − b1",
            kind: "value",
            expr: "scalar(d_sample)",
            message:
              "d_sample is the common-sample model 1 minus the full-sample model 1: scalar d_sample = b1c - b1.",
          },
          {
            id: "control",
            label: "d_control holds b2 − b1c",
            kind: "value",
            expr: "scalar(d_control)",
            message:
              "d_control compares models 2 and 1 on the same rows: scalar d_control = b2 - b1c.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "What does the common-sample comparison license?",
          answers: [
            "On the 436 workers with a recorded parent's schooling, holding it constant raises the estimated return from 0.092 to 0.097; the colleague's small fall mixed that with a change of sample, and neither coefficient is the causal return, since ability is unobserved",
            "Parental schooling barely matters, since the return falls only from 0.099 to 0.097 when it is added",
            "The full-sample model is the right one, and model 2 should be dropped because it loses 150 workers",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The colleague read the table this way, but on a fixed sample adding parent_educ moves the coefficient by 0.0056 in the other direction; the small net change hid two larger ones.",
            "Dropping model 2 avoids the comparison rather than making it. If the question needs the control, the comparison must be made on rows that have it, and the report should say which workers those are.",
          ],
          feedback:
            "A nested comparison means something only on a common sample. Here it reverses the sign of the colleague's conclusion.",
        },
        hints: [
          "Scalars can be combined in expressions: scalar d = b1c - b1.",
          "d_sample + d_control should equal b2 - b1, the colleague's whole change.",
          "scalar d_sample = b1c - b1\nscalar d_control = b2 - b1c",
        ],
        solution:
          'scalar d_sample = b1c - b1\nscalar d_control = b2 - b1c\ndisplay "sample: " d_sample "   control: " d_control',
        explanation:
          "The colleague's change of −0.0015 is −0.0070 from the sample plus +0.0056 from the control. That the control raises the estimate is itself worth a sentence. In this simulation a parent's schooling shifts a worker's schooling but not wages directly, so holding it constant removes variation in schooling that has nothing to do with ability. What remains is more ability-driven, and the estimate moves further from the true 0.075. A control that predicts the regressor but not the outcome can amplify omitted-variable bias, so 'adding controls' is not automatically an improvement. The licensed claim is about the 436 workers, with the sample named; extending it to the newest entrants needs their data.",
      },
    ],
    takeaway:
      "When a coefficient changes between nested models, first ask whether the N changed. On a common sample the colleague's 'no change' becomes a sample effect of −0.007 and a control effect of +0.006, and neither estimate is a causal return to schooling.",
  },
  {
    id: "repair-cluster-unit",
    set: "debugging",
    title: "Standard errors clustered on the row",
    level: "Intermediate",
    minutes: 30,
    dataset: "schools",
    skills: [
      "e(N_clust) and e(clustvar)",
      "the unit of assignment",
      "clustered against robust standard errors",
      "aggregating to cluster means",
      "licensed claims",
    ],
    brief: [
      "A fictional district gave a tutoring program to 12 of its 24 schools by lottery. A colleague's draft reports that the program raised later test scores by 3.8 points, controlling for family background, with t = 4.4 and 'standard errors clustered'. The output does say that the standard errors are adjusted for clusters. The fault is in which clusters.",
      "Find what the colleague clustered on, find the unit at which treatment was assigned, repair the standard errors, and check the repair by an independent route: a regression on the 24 school means. The data are simulated; the dataset's documentation says that pupils in the same school share a common shock.",
    ],
    starter: `* Which unit are the standard errors about?
sysuse schools, clear

* The colleague's model
regress posttest treated ses, vce(cluster pupil)

* Part a: what did the colleague cluster on?
scalar se_row = ____
scalar n_clust_row = ____
regress posttest treated ses, vce(____)

* Part b: find the unit of assignment
bysort school: egen sd_treated = sd(____)
summarize sd_treated
egen school_tag = tag(____)
count if school_tag & treated

* Part c: cluster on the unit of assignment
regress posttest treated ses, vce(cluster ____)
display _se[treated] / scalar(se_row)

* Part d: the same comparison on 24 school means
collapse (mean) posttest ses treated, by(____)
regress posttest treated ses
`,
    parts: [
      {
        id: "a",
        title: "Read what was clustered",
        prompt:
          "Store the colleague's standard error on treated in se_row and their number of clusters, e(N_clust), in n_clust_row. Then refit the model with heteroskedasticity-robust standard errors, vce(robust), and compare.",
        predict: {
          kind: "choice",
          prompt:
            "Will the robust standard error on treated be larger than the colleague's 'clustered' one, smaller, or the same?",
          answers: ["Larger", "Smaller", "The same"],
          correct: 2,
          reveal:
            "The two standard errors are identical, 0.873, because each pupil is its own cluster, so the cluster-robust formula allows no correlation between any two rows, which is exactly the heteroskedasticity-robust (HC1) formula. The word 'clustered' in the output promised something the option did not deliver.",
        },
        checks: [
          {
            id: "se-row",
            label: "se_row holds the colleague's standard error",
            kind: "value",
            expr: "scalar(se_row)",
            message:
              "Store the standard error straight after the colleague's regression with scalar se_row = _se[treated].",
          },
          {
            id: "n-clust",
            label: "n_clust_row records 480 clusters",
            kind: "value",
            expr: "scalar(n_clust_row)",
            equals: 480,
            message:
              "Store e(N_clust) from the colleague's model in n_clust_row, before refitting.",
          },
          {
            id: "robust",
            label: "The last model uses robust standard errors",
            kind: "text",
            expr: "e(vcetype)",
            equals: "Robust",
            message:
              "Refit with vce(robust): regress posttest treated ses, vce(robust).",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The colleague's model reports 480 clusters in pupil. What does that standard error allow for?",
          answers: [
            "Unequal error variances across pupils, but no correlation between any two pupils, even in the same school",
            "Correlation among pupils in the same school, since the errors are clustered",
            "Correlation among all 480 pupils, since every pupil is a cluster",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Clustering allows correlation within a cluster, and each cluster here holds one pupil. Two pupils in the same school are in different clusters, so their errors are treated as independent.",
            "With one row per cluster, the formula allows correlation only within a row, which means no correlation at all between rows.",
          ],
          feedback:
            "Clustering on the row is robust standard errors under another name. e(N_clust) equal to e(N) is the sign.",
        },
        hints: [
          "The colleague's model leaves _se[treated] and e(N_clust); store both before running anything else.",
          "vce(robust) is the heteroskedasticity-robust option.",
          "scalar se_row = _se[treated]\nscalar n_clust_row = e(N_clust)\nregress posttest treated ses, vce(robust)",
        ],
        solution:
          "sysuse schools, clear\nregress posttest treated ses, vce(cluster pupil)\nscalar se_row = _se[treated]\nscalar n_clust_row = e(N_clust)\nregress posttest treated ses, vce(robust)",
        explanation:
          "When every cluster holds one row, the cluster-robust variance reduces to the HC1 robust variance: the finite-sample factors coincide, so the numbers match to the last digit. The colleague's standard errors allow pupils' errors to have different variances but treat every pupil as independent of every other. Reading e(N_clust) beside e(N) takes a second and catches this.",
      },
      {
        id: "b",
        title: "Find the unit of assignment",
        prompt:
          "Check whether treated varies within a school: compute its standard deviation within each school with egen, and summarize it. Then tag one row per school and count the treated schools.",
        checks: [
          {
            id: "sd",
            label: "sd_treated exists",
            kind: "variable",
            name: "sd_treated",
            message:
              "Create it with bysort school: egen sd_treated = sd(treated).",
          },
          {
            id: "constant",
            label: "treated never varies within a school",
            kind: "count",
            if: "sd_treated > 0 & !missing(sd_treated)",
            equals: 0,
            message:
              "sd_treated should be 0 in every school. Compute it within school, with bysort school:, from treated.",
          },
          {
            id: "tag",
            label: "school_tag marks one row in each of 24 schools",
            kind: "count",
            if: "school_tag == 1",
            equals: 24,
            message:
              "Create the tag with egen school_tag = tag(school); it is 1 on the first row of each school.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "At what level was the program assigned?",
          answers: [
            "The school: treated is constant within every school, and 12 of 24 schools have it",
            "The pupil: every pupil has a value of treated",
            "The class: class size differs between pupils",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "Every pupil has a value, but within a school all values are the same. The lottery made 24 decisions, not 480.",
            "Class size is a characteristic, not the unit of the lottery. The variable to examine is treated, and it varies only between schools.",
          ],
          feedback:
            "The lottery made 24 decisions, and those decisions, not the 480 pupils, are the independent variation in treatment.",
        },
        hints: [
          "bysort school: egen ... computes a statistic within each school and copies it to every row of that school.",
          "If treated is the same for every pupil in a school, its within-school standard deviation is 0.",
          "bysort school: egen sd_treated = sd(treated)\nsummarize sd_treated\negen school_tag = tag(school)\ncount if school_tag & treated",
        ],
        solution:
          "bysort school: egen sd_treated = sd(treated)\nsummarize sd_treated\negen school_tag = tag(school)\ncount if school_tag & treated",
        explanation:
          "The within-school standard deviation of treated is 0 everywhere: treatment was assigned to schools. Pupils in a school share their treatment and, as the documentation says, a common shock, so their outcomes are correlated. The unit of assignment sets the unit of independence, and that is the level at which to cluster.",
      },
      {
        id: "c",
        title: "Cluster on the school",
        prompt:
          "Refit the model with standard errors clustered by school, and compute the ratio of the new standard error on treated to se_row.",
        predict: {
          kind: "choice",
          prompt:
            "Clustering by school instead of by pupil: will the standard error on treated grow, stay about the same, or shrink?",
          answers: ["Grow", "Stay about the same", "Shrink"],
          correct: 0,
          reveal:
            "The standard error more than doubles, from 0.87 to 1.91, because within a school pupils' errors move together, so 20 pupils carry far less independent information than 20 unrelated observations would. The coefficient does not change at all; what changes is how much it should be believed.",
        },
        checks: [
          {
            id: "clustvar",
            label: "Errors are clustered by school",
            kind: "text",
            expr: "e(clustvar)",
            equals: "school",
            message:
              "Use vce(cluster school), the unit at which the lottery assigned the program.",
          },
          {
            id: "nclust",
            label: "The model has 24 clusters",
            kind: "value",
            expr: "e(N_clust)",
            equals: 24,
            message:
              "e(N_clust) should be 24. If it is 480, the cluster variable is still the pupil.",
          },
          {
            id: "se",
            label: "The standard error is the school-clustered one",
            kind: "value",
            expr: "_se[treated]",
            message:
              "Keep the colleague's model, posttest on treated and ses, and change only the vce() option.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the ratio of the school-clustered standard error to se_row? Give two decimals.",
          expr: "_se[treated] / scalar(se_row)",
          decimals: 2,
          mistakes: [
            {
              expr: "(_se[treated] / scalar(se_row))^2",
              message:
                "That is the ratio of variances, the design effect. The question asks for the ratio of standard errors.",
            },
            {
              expr: "scalar(se_row) / _se[treated]",
              message:
                "That ratio is upside down: divide the clustered standard error by se_row.",
            },
          ],
          feedback:
            "The standard error is 2.19 times as large, a variance ratio of about 4.8. The t statistic falls from 4.40 to 2.01 and the p-value rises from below 0.001 to 0.056.",
        },
        hints: [
          "vce(cluster school) goes after the comma.",
          "The ratio uses the scalar you stored in part a: _se[treated] / scalar(se_row).",
          "regress posttest treated ses, vce(cluster school)\ndisplay _se[treated] / scalar(se_row)",
        ],
        solution:
          "regress posttest treated ses, vce(cluster school)\ndisplay _se[treated] / scalar(se_row)",
        explanation:
          "The coefficient is 3.84 in both models; the standard error is 0.87 clustered by pupil and 1.91 clustered by school. Stata uses a t distribution with 23 degrees of freedom, one fewer than the number of clusters, so the interval now runs from −0.11 to 7.79. Twenty-four clusters is few for cluster-robust inference, and a real study would add a randomization-inference or wild-bootstrap p-value as a check.",
      },
      {
        id: "d",
        title: "Check the repair on school means",
        prompt:
          "Collapse the data to school means of posttest, ses and treated, and regress mean posttest on treated and mean ses. With one row per unit of assignment, conventional standard errors are a fair comparison.",
        predict: {
          kind: "choice",
          prompt:
            "Will the standard error on treated from the 24 school means be close to the pupil-clustered 0.87 or the school-clustered 1.91?",
          answers: [
            "Close to 0.87, since the same 480 pupils are behind the means",
            "Close to 1.91",
            "Far from both, since 24 rows give much less precision than either",
          ],
          correct: 1,
          reveal:
            "The standard error from the means is 1.97, close to the school-clustered 1.91, because averaging within schools turns each school into one observation, so the regression sees 24 independent units, which is what the lottery provided. Two routes that agree on the unit of independence give similar answers.",
        },
        checks: [
          {
            id: "rows",
            label: "The data hold one row per school",
            kind: "observations",
            equals: 24,
            message:
              "Collapse by school: collapse (mean) posttest ses treated, by(school).",
          },
          {
            id: "n",
            label: "The regression uses the 24 school means",
            kind: "value",
            expr: "e(N)",
            equals: 24,
            message:
              "Regress the school-mean posttest on treated and ses after the collapse.",
          },
          {
            id: "se",
            label: "The standard error is from the school-level model",
            kind: "value",
            expr: "_se[treated]",
            message:
              "Use conventional standard errors on the collapsed data: regress posttest treated ses with no vce() option.",
          },
        ],
        question: {
          kind: "choice",
          prompt: "What does the repaired analysis license?",
          answers: [
            "The lottery licenses reading about 3.8 points as the effect of offering the program, but with 24 schools the 95 percent interval runs from about −0.1 to 7.8, so the data do not rule out no effect at the 5 percent level",
            "The program raised scores by 3.8 points, significant at the 0.1 percent level, as the colleague reported",
            "The program had no effect, because the clustered p-value is above 0.05",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "That claim rests on standard errors that treat 480 pupils as 480 independent assignments. The lottery made 24.",
            "A p-value of 0.056 means the data are consistent with zero, not that the effect is zero. The same interval is consistent with effects up to about 7.8 points.",
          ],
          feedback:
            "The point estimate survives the repair; the colleague's certainty does not. Precision is set by the number of schools.",
        },
        hints: [
          "collapse (mean) varlist, by(school) replaces the data with one row per school.",
          "After the collapse the variables keep their names, so the regression reads the same.",
          "collapse (mean) posttest ses treated, by(school)\nregress posttest treated ses",
        ],
        solution:
          "collapse (mean) posttest ses treated, by(school)\nregress posttest treated ses",
        explanation:
          "On the 24 school means the coefficient is 3.82 with a standard error of 1.97, close to the school-clustered 3.84 and 1.91. The two need not agree exactly: the means regression weights schools equally and uses the school-level relationship with ses, while the clustered regression uses pupils. Their agreement is the independent check that the repair targets the right unit. The colleague's t of 4.4 came from treating pupils as independent draws when the design drew schools.",
      },
    ],
    takeaway:
      "Cluster at the level at which treatment was assigned, and read e(N_clust) beside e(N): clustering on the row is robust standard errors with a misleading label. The lottery licenses 3.8 points as the effect of offering the program, with a 95 percent interval from about −0.1 to 7.8 that 24 schools cannot narrow.",
  },
];
