// Console problems: data. See ../schema.js for the shape of a problem.
export const DATA_PROBLEMS = [
  {
    id: "audit-clinic-file",
    set: "data",
    title: "Auditing a clinic visit file",
    level: "Intermediate",
    minutes: 30,
    dataset: "clinic",
    skills: [
      "duplicates report, tag and drop",
      "flagging implausible values",
      "misstable",
      "egen rowmiss",
      "mark and markout",
    ],
    brief: [
      "A clinic administrator has exported twelve visit records, with a visit id, the patient's age, the minutes the patient waited and the clinic site. The records are synthetic and the clinic is fictional. The administrator wants to know whether age is related to waiting time, which is a one-line regression. Before anyone runs it, the file has to be audited, because it holds a repeated record, an age that cannot be right and gaps in two columns.",
      "Each part makes one repair and leaves a trail: a flag, a count or a scalar that records what changed. The last part asks what the regression can actually use, which is not the number of rows in the file.",
    ],
    starter: `* Auditing the clinic visit file
sysuse clinic, clear
list

* Part a: is id an identifier? Compare the report on id with the report on every column
duplicates report ____
duplicates report
duplicates tag ____, generate(____)

* Part b: drop the repeated visit and keep a record of how many rows went
scalar n_before = _N
duplicates drop ____, force
scalar n_dropped = ____
isid id
summarize wait

* Part c: flag impossible ages first, then set them to missing
generate byte age_flag = ____ if age < .
replace age = . if ____
summarize age

* Part d: how is missingness spread across rows?
misstable summarize
misstable patterns
egen nmiss = rowmiss(____)
tabulate nmiss

* Part e: the analysis sample
mark ok
markout ok ____
regress wait age
`,
    parts: [
      {
        id: "a",
        title: "Find the repeated visit",
        prompt:
          "An identifier should appear once. Run duplicates report on id alone and then on every column, and create a variable dup that counts the other copies of each row's id (duplicates tag). Compare the two reports before deciding what a repeated id means in this file.",
        checks: [
          {
            id: "dup",
            label: "A variable dup tags repeated ids",
            kind: "variable",
            name: "dup",
            message:
              "Create the tag with duplicates tag id, generate(dup). It holds the number of other rows that share each row's id.",
          },
          {
            id: "tagged",
            label: "Two rows carry a repeated id",
            kind: "count",
            if: "dup > 0 & dup < .",
            message:
              "dup should be positive for exactly the rows whose id appears more than once. Tag on id with duplicates tag id, generate(dup).",
          },
          {
            id: "unique",
            label: "Ten rows have a unique id",
            kind: "count",
            if: "dup == 0",
            message:
              "Rows with an id that appears once should have dup equal to zero. Tag on the variable id only, not on a list of columns.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The report on id and the report on all four columns agree: ten rows appear once and two appear as a pair. What does that agreement establish?",
          answers: [
            "The two rows with the repeated id match on age, wait and clinic as well, so they are one visit entered twice",
            "The file has no duplicates, because the two reports give the same table",
            "Dropping on id alone is always safe in any file",
            "Both rows are wrong and should be deleted",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "The reports find one pair. They agree because the pair is identical in every column, not because nothing is repeated.",
            "It is safe here because the pair matches on every column, which the second report shows. Had the reports differed, a drop on id alone would have discarded a row that disagrees with its twin.",
            "Nothing indicates either row is wrong. Their agreement points to one visit that was entered twice, so one copy should remain.",
          ],
          feedback:
            "If the id pair differed in any column, the second report would show two single rows where the first shows a pair, and the question of which record to keep would need a decision from whoever holds the source. Here the answer is mechanical.",
        },
        hints: [
          "duplicates report takes an optional variable list. With no list it uses every column.",
          "duplicates report id compares ids; duplicates report with no variables compares whole rows.",
          "duplicates tag id, generate(dup)",
        ],
        solution:
          "sysuse clinic, clear\nduplicates report id\nduplicates report\nduplicates tag id, generate(dup)",
        explanation:
          "Twelve rows hold eleven distinct ids: id 5 appears twice, with the same age, wait and clinic in both rows. duplicates tag records the number of other copies, so dup is 1 on both rows of the pair and 0 elsewhere. Reading the report on id next to the report on all columns is the audit step that matters. Only when they agree is it safe to treat the repeat as one visit entered twice.",
      },
      {
        id: "b",
        title: "Drop the copy and keep a record of it",
        prompt:
          "Drop the repeated row, deleting by all four columns so that only a true copy can go. Before dropping, store the row count in the scalar n_before, and afterwards store the number of rows removed in n_dropped. Confirm that id now identifies rows with isid, then summarize wait.",
        checks: [
          {
            id: "rows",
            label: "Eleven rows remain",
            kind: "observations",
            message:
              "One row should be gone. Use duplicates drop id age wait clinic, force, which removes later copies of identical rows.",
          },
          {
            id: "dropped",
            label: "n_dropped records how many rows were deleted",
            kind: "value",
            expr: "scalar(n_dropped)",
            message:
              "Store n_before = _N before the drop and n_dropped = n_before - _N after it, so the record is computed and not typed in.",
          },
          {
            id: "kept",
            label: "One copy of the repeated visit is kept",
            kind: "count",
            if: "id == 5",
            message:
              "Exactly one row with id 5 should remain. Drop duplicates with force, and do not drop every row with that id.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the mean waiting time in minutes after the repeated row has been dropped? Give two decimals.",
          expr: "r(mean)",
          decimals: 2,
          mistakes: [
            {
              value: 17.545454,
              message:
                "That mean still counts the repeated visit twice. Run summarize wait after the drop, not before it.",
            },
          ],
          feedback:
            "The repeated visit waited nine minutes, a short wait, so counting it twice pulled the mean down from 18.40 to 17.55. A repeated record does not shift an average at random: it weights one patient twice.",
        },
        hints: [
          "Store the row count in a scalar before the drop: scalar n_before = _N.",
          "duplicates drop takes a variable list and needs force when you give one.",
          "duplicates drop id age wait clinic, force, then scalar n_dropped = n_before - _N, then isid id.",
        ],
        solution:
          "scalar n_before = _N\nduplicates drop id age wait clinic, force\nscalar n_dropped = n_before - _N\nisid id\nsummarize wait",
        explanation:
          "Listing every column makes the drop conservative: duplicates drop removes a row only when the whole row matches an earlier one. The scalar is a record you can print in a log, and isid ends the do-file with an error if id is ever not unique, which turns a silent assumption into a stopping condition. After the drop the mean wait moves from 17.55 to 18.40 minutes.",
      },
      {
        id: "c",
        title: "Flag the impossible age, then set it missing",
        prompt:
          "One age is not plausible for a patient. Create the byte variable age_flag, equal to 1 when age is below 0 or above 110 and 0 otherwise, but left missing when age itself is missing. Then set the flagged ages to missing and summarize age.",
        checks: [
          {
            id: "flag",
            label: "age_flag exists and marks one record",
            kind: "count",
            if: "age_flag == 1",
            equals: 1,
            message:
              "Exactly one record has an impossible age. Define age_flag as age < 0 | age > 110, restricted with if age < . so a missing age is not flagged.",
          },
          {
            id: "flagmissing",
            label: "age_flag stays missing where age was missing",
            kind: "count",
            if: "age_flag >= .",
            message:
              "Add if age < . to the generate command. An unknown age is not an impossible age, so the flag should be missing for it.",
          },
          {
            id: "clean",
            label: "No age above 110 remains",
            kind: "count",
            if: "age > 110 & age < .",
            equals: 0,
            message:
              "Replace the flagged ages with missing: replace age = . if age_flag == 1. The condition age > 110 alone would also catch missing values.",
          },
          {
            id: "missing",
            label: "Two ages are now missing",
            kind: "count",
            if: "missing(age)",
            message:
              "Two ages should be missing: the one that was already blank and the one you set missing. Do not drop the row.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the mean age in years after the impossible value is set to missing? Give two decimals.",
          expr: "r(mean)",
          decimals: 2,
          mistakes: [
            {
              value: 57.4,
              message:
                "That mean includes the age of 210. Set it to missing before summarizing.",
            },
          ],
          feedback:
            "A single impossible value moved the mean from 40.44 to 57.40 years. Flagging before replacing keeps age_flag as a permanent note of which record was changed and why.",
        },
        hints: [
          "In Stata a missing value is larger than every number, so age > 110 is true for a missing age. That is why the flag needs a condition that excludes missing.",
          "generate byte age_flag = age < 0 | age > 110 if age < .",
          "Then replace age = . if age_flag == 1.",
        ],
        solution:
          "generate byte age_flag = age < 0 | age > 110 if age < .\nreplace age = . if age_flag == 1\nsummarize age",
        explanation:
          "The flag comes first so that the repair can be audited: any reader can count age_flag and see what was set to missing. The condition if age < . matters because Stata orders missing values above every number. Without it, age > 110 would be true for the blank age as well, and a missing age would be recorded as impossible. Setting a value to missing is a judgement about this one record. It is not a claim about what the true age was.",
      },
      {
        id: "d",
        title: "Read the pattern of missing values",
        prompt:
          "Tabulate missing values with misstable summarize and misstable patterns. Then build nmiss, the number of missing values among age and wait in each row (egen rowmiss), and tabulate it.",
        checks: [
          {
            id: "nmiss",
            label: "nmiss counts missing values in age and wait",
            kind: "variable",
            name: "nmiss",
            message:
              "Create nmiss with egen nmiss = rowmiss(age wait). It should count missing values in those two variables only.",
          },
          {
            id: "complete",
            label: "Eight rows are complete on age and wait",
            kind: "count",
            if: "nmiss == 0",
            message:
              "Eight rows have both age and wait. Check that nmiss lists age and wait and that the repairs in parts b and c were made first.",
          },
          {
            id: "one",
            label: "Three rows are missing exactly one of them",
            kind: "count",
            if: "nmiss == 1",
            message:
              "Three rows lack exactly one of age and wait. If nmiss shows other counts, check the variable list in rowmiss.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "misstable summarize lists age_flag as having one missing value, although you never recorded a missing flag by hand. Why?",
          answers: [
            "The flag was built with if age < ., so it is missing for the row whose age was already blank",
            "The flag is missing for the row whose age was set to missing in part c",
            "misstable counts the zeros in a 0/1 variable as missing",
            "The duplicate drop in part b left a gap in age_flag",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "That row received the flag value 1, because its age was present when the flag was built. Only the row with an originally blank age has a missing flag.",
            "misstable counts only true missing values. A zero is a value.",
            "duplicates drop removes rows. It does not leave missing values in the rows that remain.",
          ],
          feedback:
            "Missing values propagate into derived variables, and a flag that is itself missing is information: it says the test could not be run for that row. Counting missing values in age and wait alone, as nmiss does, keeps derived variables from inflating the picture.",
        },
        hints: [
          "egen rowmiss() takes a variable list and counts, row by row, how many of those variables are missing.",
          "Pass only the variables the regression will use: age and wait.",
          "egen nmiss = rowmiss(age wait)",
        ],
        solution:
          "misstable summarize\nmisstable patterns\negen nmiss = rowmiss(age wait)\ntabulate nmiss",
        explanation:
          "misstable patterns shows that the gaps are in different rows: one row lacks wait, and two lack age. No row lacks both, so the three affected rows each cost the regression one observation. A row can be missing several variables, and a table of missing values per variable cannot tell you how many rows that costs. nmiss answers it directly: eight rows have both age and wait.",
      },
      {
        id: "e",
        title: "Mark the analysis sample and fit the model",
        prompt:
          "Create a 0/1 variable ok that marks rows with both age and wait recorded (mark and markout), then regress wait on age.",
        checks: [
          {
            id: "ok",
            label: "ok marks the complete cases",
            kind: "count",
            if: "ok == 1",
            message:
              "Create the marker with mark ok, then markout ok age wait. markout sets ok to 0 for rows missing any listed variable.",
          },
          {
            id: "cmd",
            label: "The last model is a regression",
            kind: "text",
            expr: "e(cmd)",
            equals: "regress",
            message: "The most recent estimation command should be regress.",
          },
          {
            id: "n",
            label: "The regression used the marked rows",
            kind: "value",
            expr: "e(N)",
            message:
              "The regression should use exactly the rows with both variables, the same number ok marks. Fit it after repairing the file, not on the raw data.",
          },
          {
            id: "slope",
            label: "The age coefficient matches the cleaned file",
            kind: "value",
            expr: "_b[age]",
            message:
              "The age coefficient differs from a regression of wait on age after the duplicate, the impossible age and the missing values were handled.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many visits did the regression use?",
          expr: "e(N)",
          decimals: 0,
          mistakes: [
            {
              expr: "_N",
              message:
                "That is the number of rows in memory. Rows missing age or wait cannot enter the regression.",
            },
            {
              value: 12,
              message:
                "Twelve is the number of rows in the exported file. The repeated row was dropped and three more rows lack age or wait.",
            },
          ],
          feedback:
            "Eight of twelve exported records are usable: one was a copy, and three more lacked age or wait once the impossible age was set to missing. A sample this small supports no claim about waiting times, but the accounting is the point.",
        },
        hints: [
          "mark creates the indicator; markout then zeroes it for rows with missing values in the variables you list.",
          "markout ok age wait, then regress wait age. e(N) should equal the count of ok == 1.",
        ],
        solution:
          "mark ok\nmarkout ok age wait\nregress wait age\nassert e(N) == 8",
        explanation:
          "The marker and the estimation sample are two independent routes to the same set of rows, so their agreement is a check on the cleaning. The fitted model uses 8 of the original 12 records. Each repair has a reason that can be stated: one row was a copy, one age was impossible and two rows were missing a value. A report that lists these steps lets a reader see why 12 became 8.",
      },
    ],
    takeaway:
      "Audit in the order of the data's failures: repeated records first, impossible values next, then missing values, and record each step with a flag or a count so that the final sample size can be explained row by row.",
  },
  {
    id: "labor-analysis-variables",
    set: "data",
    title: "Building and verifying analysis variables",
    level: "Intermediate",
    minutes: 40,
    dataset: "labor",
    skills: [
      "generate with ln and powers",
      "recode and egen cut",
      "value labels",
      "bysort and egen means",
      "assert and capture",
    ],
    brief: [
      "A research assistant is preparing the labor survey, 600 fictional workers, for a wage regression. A mistake in building a variable rarely stops a do-file. It changes a sample, shifts a category boundary or fills a cell with a group value nobody intended, and the regression runs anyway.",
      "Each part builds one kind of variable and then checks it by an independent route. The checks are the point: a variable you have not tested against its definition is a claim you have not verified.",
    ],
    starter: `* Analysis variables for the labor survey
sysuse labor, clear

* Part a: log wage and experience squared, with an eye on missing wages
generate lwage = ____(wage)
generate exper2 = ____
assert wage > 0 if ____
count if missing(____)

* Part b: schooling categories with value labels, then a second construction
recode education (min/11 = 1 "Less than high school") (12 = 2 ____) (____ = 3 "Some college") (____), generate(edcat)
egen edcut = cut(education), at(8 12 13 16 21) icodes
tabulate edcat edcut
egen edtry = cut(education), at(8 12 13 16 ____)
count if missing(edtry)

* Part c: group means
bysort region: egen mean_wage = ____(wage)
egen mean_lwage = mean(lwage), by(____)
generate lwage_dm = ____

* Part d: a colleague's categories, tested against yours
recode education (min/11 = 1) (12 = 2) (13/16 = 3) (17/max = 4), generate(edcat_old)
count if ____
scalar n_diff = ____
capture assert ____
scalar rc_assert = ____

* Part e: the wage equation
regress lwage ____
display ____
`,
    parts: [
      {
        id: "a",
        title: "Log wage and experience squared",
        prompt:
          "Generate lwage as the natural log of wage and exper2 as experience squared. Before taking the log, assert that every recorded wage is positive. Then count the workers who have no log wage.",
        checks: [
          {
            id: "lwage",
            label: "lwage holds the natural log of wage",
            kind: "value",
            expr: "lwage[2]",
            message:
              "lwage should be ln(wage), the natural log, which is Stata's ln() or log(). The log base 10 and the raw wage give different numbers.",
          },
          {
            id: "exper2",
            label: "exper2 holds experience squared",
            kind: "value",
            expr: "exper2[2]",
            message:
              "Generate exper2 as experience^2, or experience*experience, so that it is the square of years of experience.",
          },
          {
            id: "nomiss",
            label: "Fourteen workers have no log wage",
            kind: "count",
            if: "missing(lwage)",
            message:
              "Fourteen workers reported no wage, so fourteen log wages should be missing. If more are missing, a wage of zero or below was logged.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Suppose two workers had a recorded wage of exactly 0 instead of a missing wage. What would generate lwage = ln(wage) do for them?",
          answers: [
            "Stop with an error, so you would notice",
            "Store a very large negative number",
            "Set lwage to missing, which looks the same as non-response, so the count of missing log wages would exceed the count of unreported wages",
            "Set lwage to zero",
          ],
          correct: 2,
          answerFeedback: [
            "generate reports how many missing values it made and carries on. It does not stop, which is why a separate assert is worth writing.",
            "Stata does not store minus infinity. The log of zero or of a negative number is a missing value.",
            null,
            "ln(1) is zero. The log of zero is undefined, and Stata returns a missing value for it.",
          ],
          feedback:
            "The log turns an invalid wage into a missing value that looks exactly like non-response, so the count of missing log wages stops matching the count of missing wages. assert wage > 0 if wage < . makes the gap impossible to miss.",
        },
        hints: [
          "ln() is the natural log. A caret raises to a power: experience^2.",
          "assert wage > 0 if wage < . checks only the wages that were reported.",
          "generate lwage = ln(wage); generate exper2 = experience^2; count if missing(lwage)",
        ],
        solution:
          "sysuse labor, clear\ngenerate lwage = ln(wage)\ngenerate exper2 = experience^2\nassert wage > 0 if wage < .\ncount if missing(lwage)",
        explanation:
          "Both new variables are deterministic functions of the originals, so the only way to go wrong is in the sample: log wage is missing exactly where wage is missing, 14 of 600 workers here. Putting the assert next to the generate command documents the assumption that every reported wage is positive. If it ever fails, the do-file stops at the cause, not at a regression with a mysteriously smaller sample.",
      },
      {
        id: "b",
        title: "Education categories with value labels",
        prompt:
          "Recode education into four labelled groups with the new variable edcat: 1, Less than high school (up to 11 years); 2, High school (12); 3, Some college (13 to 15); 4, Degree (16 or more). Use exactly those label texts. Then build the same grouping a second way with egen edcut and its at() breaks and icodes. Finally try the breaks 8 12 13 16 19 in a variable edtry and count its missing values.",
        checks: [
          {
            id: "edcat",
            label: "edcat exists",
            kind: "variable",
            name: "edcat",
            message:
              "Create edcat with recode education (...), generate(edcat), so that education itself is unchanged.",
          },
          {
            id: "label2",
            label: "Category 2 is labelled High school",
            kind: "text",
            expr: ": label (edcat) 2",
            equals: "High school",
            message:
              'Put the label in quotes after the code in the recode rule: (12 = 2 "High school"). The label text must match exactly.',
          },
          {
            id: "label4",
            label: "Category 4 is labelled Degree",
            kind: "text",
            expr: ": label (edcat) 4",
            equals: "Degree",
            message:
              'The last rule should be (16/max = 4 "Degree"), which gives the top category its label.',
          },
          {
            id: "college",
            label: "301 workers are in Some college",
            kind: "count",
            if: "edcat == 3",
            message:
              "Category 3 should cover 13 to 15 years of schooling. Check the range in the third recode rule.",
          },
          {
            id: "edcut",
            label: "edcut agrees with edcat",
            kind: "count",
            if: "edcut + 1 == edcat",
            message:
              "Build edcut with egen edcut = cut(education), at(8 12 13 16 21) icodes. With icodes the groups are numbered from 0, so edcut + 1 matches edcat.",
          },
          {
            id: "edtry",
            label: "edtry counts the workers left out by a last break of 19",
            kind: "count",
            if: "missing(edtry)",
            message:
              "Create edtry with egen edtry = cut(education), at(8 12 13 16 19) and count its missing values. The last break is where the groups stop.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many workers have a missing edtry, because the last break of at() is 19?",
          expr: "r(N)",
          decimals: 0,
          mistakes: [
            {
              value: 0,
              message:
                "Zero would be right if the groups included their upper break. egen cut makes each group closed on the left and open on the right, so a worker whose schooling equals the last break falls outside every group.",
            },
          ],
          feedback:
            "Two workers have exactly 19 years and are left without a group: the last break is the upper limit of the last group and is not included in it. That is why the earlier break list ends at 21, one past the maximum. cut does not warn you; it produces missing values and the dataset looks fine.",
        },
        hints: [
          'recode rules take the form (old range = new code "label"). Use min and max for the open ends, and generate() to keep the original variable.',
          "egen cut(x), at(...) makes groups that include their lower break but not their upper one. icodes numbers them 0, 1, 2 and so on.",
          'recode education (min/11 = 1 "Less than high school") (12 = 2 "High school") (13/15 = 3 "Some college") (16/max = 4 "Degree"), generate(edcat)',
        ],
        solution:
          'recode education (min/11 = 1 "Less than high school") (12 = 2 "High school") (13/15 = 3 "Some college") (16/max = 4 "Degree"), generate(edcat)\ntabulate edcat\negen edcut = cut(education), at(8 12 13 16 21) icodes\ntabulate edcat edcut\negen edtry = cut(education), at(8 12 13 16 19)\ncount if missing(edtry)',
        explanation:
          "The two constructions put every worker in the same group, which the cross-tabulation shows as a diagonal with no off-diagonal cells. Agreement between two independent routes is stronger evidence than eyeballing one. The edtry experiment shows the boundary rule of egen cut: a group includes its lower break but not its upper one, so a break list that stops at the maximum value silently drops the workers who sit at the maximum. recode has no such failure, but only because min and max name the open ends.",
      },
      {
        id: "c",
        title: "Group means with egen",
        prompt:
          "Within each region, compute the mean wage as mean_wage using bysort and egen. Compute the mean log wage within each education category as mean_lwage (egen with by()), and then lwage_dm, the worker's log wage minus the mean of their category.",
        checks: [
          {
            id: "mean_wage",
            label: "mean_wage is the regional mean wage",
            kind: "count",
            if: 'region == "North" & abs(mean_wage - 20.74197) < 0.0001',
            message:
              "Every worker in the North should carry the same mean_wage, 20.742. Compute it with bysort region: egen mean_wage = mean(wage).",
          },
          {
            id: "missing_wage",
            label: "Workers without a wage still carry their region's mean",
            kind: "count",
            if: "missing(wage) & !missing(mean_wage)",
            message:
              "egen mean() ignores missing wages in the average and still gives every row in the group the result. Do not restrict the command with if !missing(wage).",
          },
          {
            id: "mean_lwage",
            label: "mean_lwage varies by education category",
            kind: "variable",
            name: "mean_lwage",
            message:
              "Create mean_lwage with egen mean_lwage = mean(lwage), by(edcat), so that every row holds its category's mean.",
          },
          {
            id: "dm",
            label: "lwage_dm is log wage less the category mean",
            kind: "count",
            if: "abs(lwage_dm) > 0.5 & lwage_dm < .",
            message:
              "Define lwage_dm = lwage - mean_lwage. In the worked answer 119 workers sit more than 0.5 log points from their group mean.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "A worker's wage is missing. What value does mean_wage take on that worker's row?",
          answers: [
            "Missing, because the row has no wage",
            "The mean of the region, computed from the workers who reported a wage",
            "Zero",
            "The command stops with an error",
          ],
          correct: 1,
          answerFeedback: [
            "egen mean() builds the group average from the non-missing values and writes it on every row in the group. The row's own missing wage does not make the group average missing.",
            null,
            "A zero would pull every group average down if egen counted a missing wage as zero. It does not: missing values are left out of the sum and the count.",
            "bysort and egen run without complaint when some rows have missing values in the variable.",
          ],
          feedback:
            "A group statistic belongs to the group, so it is attached to every row, including those that did not contribute a value. That is useful for deviations from group means, and it is also why mean_wage must not be mistaken for a record of the worker's own wage.",
        },
        hints: [
          "bysort region: egen name = mean(var) and egen name = mean(var), by(region) give the same variable. The first sorts the data; the second does not need to.",
          "Group by edcat for the log wage means, then subtract: generate lwage_dm = lwage - mean_lwage.",
          "bysort region: egen mean_wage = mean(wage)",
        ],
        solution:
          "bysort region: egen mean_wage = mean(wage)\negen mean_lwage = mean(lwage), by(edcat)\ngenerate lwage_dm = lwage - mean_lwage\nsummarize lwage_dm",
        explanation:
          "egen computes a group statistic once and writes it on every row of the group, rows with missing values included. The deviation lwage_dm is missing for the 14 workers with no wage and averages to zero over the rest, because it subtracts each category's own mean. The bysort prefix reorders the data, which can matter for commands that depend on row order. The by() option does not.",
      },
      {
        id: "d",
        title: "Test a colleague's categories",
        prompt:
          "A colleague's do-file made edcat_old, which is already in the starter. Count the workers whose edcat_old differs from your edcat and store the number in n_diff. Then test the claim that the two agree with capture assert, and store the return code in rc_assert. Also assert that exper2 equals experience squared.",
        checks: [
          {
            id: "ndiff",
            label: "n_diff holds the number of disagreements",
            kind: "value",
            expr: "scalar(n_diff)",
            message:
              "Run count if edcat != edcat_old, then scalar n_diff = r(N) straight away, before another command changes r().",
          },
          {
            id: "rc",
            label: "The assertion failed with return code 9",
            kind: "value",
            expr: "scalar(rc_assert)",
            equals: 9,
            message:
              "Use capture assert edcat == edcat_old and then scalar rc_assert = _rc on the very next line. A failed assertion returns code 9.",
          },
          {
            id: "old",
            label: "edcat_old exists",
            kind: "variable",
            name: "edcat_old",
            message:
              "The colleague's recode creates edcat_old. Keep that line in the do-file so there is something to test.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many workers does the colleague's coding misclassify?",
          expr: "scalar(n_diff)",
          decimals: 0,
          mistakes: [
            {
              value: 79,
              message:
                "That is every worker in the Degree category. Only workers with exactly 16 years differ: the old rule put 16 in Some college, and everyone above 16 agrees.",
            },
          ],
          feedback:
            "The disagreements are the 44 workers with exactly 16 years of schooling. The old rule put them in Some college and the new rule puts them in Degree. An off-by-one boundary affects only the workers on the boundary, and these are not rare.",
        },
        hints: [
          "count if edcat != edcat_old leaves its answer in r(N). Copy it into a scalar before running anything else.",
          "capture runs a command and absorbs its error. _rc holds the return code, which is 0 for success and 9 for a failed assertion.",
          "count if edcat != edcat_old; scalar n_diff = r(N); capture assert edcat == edcat_old; scalar rc_assert = _rc",
        ],
        solution:
          "recode education (min/11 = 1) (12 = 2) (13/16 = 3) (17/max = 4), generate(edcat_old)\ncount if edcat != edcat_old\nscalar n_diff = r(N)\ncapture assert edcat == edcat_old\nscalar rc_assert = _rc\ntabulate education if edcat != edcat_old\nassert exper2 == experience^2",
        explanation:
          "A bare assert would stop the do-file at the disagreement, which is what you want in a production script. capture assert turns the same test into a number you can look at, which is how you diagnose a problem. Tabulating education among the disagreeing workers shows that all of them have 16 years. A boundary mistake produces exactly this signature: a single value of the original variable accounts for every difference. The last assert is the quiet kind that costs nothing and passes: exper2 really is the square.",
      },
      {
        id: "e",
        title: "Use the variables in a wage equation",
        prompt:
          "Regress lwage on education, experience, exper2, female and union. Then compute the number of years of experience at which the fitted log wage stops rising and begins to fall, from the experience and exper2 coefficients.",
        checks: [
          {
            id: "cmd",
            label: "The last model is a linear regression",
            kind: "text",
            expr: "e(cmd)",
            equals: "regress",
            message: "The most recent estimation command should be regress.",
          },
          {
            id: "n",
            label: "The model used the 586 workers with a wage",
            kind: "value",
            expr: "e(N)",
            message:
              "e(N) should be 586, the 600 workers less the 14 with no wage. Do not replace missing wages with a number.",
          },
          {
            id: "quad",
            label: "The experience terms match the specification",
            kind: "value",
            expr: "_b[exper2]",
            message:
              "The coefficient on exper2 differs from regress lwage education experience exper2 female union. Check that you used the generated exper2 and the right variable list.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "At how many years of experience does the fitted log wage peak? Give one decimal.",
          expr: "-_b[experience] / (2 * _b[exper2])",
          decimals: 1,
          mistakes: [
            {
              expr: "-_b[experience] / _b[exper2]",
              message:
                "That omits the factor of 2. The derivative of b1 x + b2 x squared is b1 + 2 b2 x, so the peak is at minus b1 over 2 b2.",
            },
          ],
          feedback:
            "Setting the derivative b1 + 2 b2 x to zero gives a peak near 25 years of experience in these simulated data. The number describes the fitted curve in this sample; it is not an estimate of a feature of real labor markets.",
        },
        hints: [
          "The outcome comes first in regress. List education, experience, exper2, female and union after it.",
          "For wage = b0 + b1 x + b2 x^2 the turning point solves b1 + 2 b2 x = 0.",
          "display -_b[experience] / (2 * _b[exper2])",
        ],
        solution:
          "regress lwage education experience exper2 female union\ndisplay -_b[experience] / (2 * _b[exper2])",
        explanation:
          "The regression uses 586 workers: 600 less the 14 with no wage, so the missing log wages from part a decide the sample. The quadratic in experience has a positive linear term and a negative squared term, so the fitted profile rises and then falls, and the turning point is where its slope is zero. The coefficient on education here should not be read as a return to schooling, because the data are built so that unobserved ability raises both schooling and wages.",
      },
    ],
    takeaway:
      "Build each variable, then test it by a second route: a cross-tabulation against an independent coding, an assert on its definition, or a count of its missing values. Group statistics from egen sit on every row, including rows that contributed nothing.",
  },
  {
    id: "firms-collapse-merge-reshape",
    set: "data",
    title: "Collapsing, merging and reshaping a firm panel",
    level: "Advanced",
    minutes: 45,
    dataset: "firms",
    skills: [
      "collapse",
      "tempfile and save",
      "merge m:1 and _merge",
      "preserve and restore",
      "reshape wide and long",
    ],
    brief: [
      "The firms file follows sixty fictional firms for ten years, so it has 600 rows. An analyst needs firm-level summaries beside the yearly rows, a variable that exists for only some firms, and a wide version of the panel for a spreadsheet collaborator. Each of these operations can silently change the number of rows, and each has a key that decides whether it did what you meant.",
      "Every part ends with a row count you can predict before you run it. Predict it first. Where the count is not what you expected, the key or the merge type is the cause.",
    ],
    starter: `* Firm summaries, merges and reshapes
sysuse firms, clear

* Part a: one row per firm, saved in a tempfile
collapse (mean) avg_sales = sales (sum) tot_rd = rd (max) ever_policy = ____ (first) sector, by(____)
tempfile firmsum
save \`____'
count if ever_policy == 1

* Part b: put the firm summary back on the firm-year rows
sysuse firms, clear
merge ____ firm using \`firmsum'
tabulate _merge
assert ____
drop _merge
generate rel_sales = sales / ____

* Part c: a variable that exists for only some firms
preserve
keep if sector == "Manufacturing"
collapse (mean) mfg_rd = rd, by(firm)
tempfile mfg
save \`mfg'
restore
merge m:1 firm using \`mfg', generate(____)
tabulate m_mfg
count if ____

* Part d: reshape an unbalanced panel to wide
sysuse firms, clear
drop if firm == 7 & year == 2015
keep firm year sector sales employees
quietly summarize sales
scalar sales_total = r(sum)
scalar sales_n = r(N)
reshape wide ____, i(firm) j(____)

* Part e: back to long, and prove nothing was lost
reshape long sales employees, i(firm) j(year)
scalar n_long = ____
count if missing(sales)
drop if ____
quietly summarize sales
assert r(N) == sales_n
assert reldif(r(sum), sales_total) < 1e-9
`,
    parts: [
      {
        id: "a",
        title: "Collapse to one row per firm",
        prompt:
          "Collapse the panel to one row per firm with avg_sales (mean of sales), tot_rd (sum of rd), ever_policy (the maximum of policy over the years) and sector, then save the summary in a tempfile called firmsum. Count the firms with ever_policy equal to 1.",
        checks: [
          {
            id: "rows",
            label: "One row per firm",
            kind: "observations",
            message:
              "Collapse by firm so that sixty rows remain: collapse (...), by(firm).",
          },
          {
            id: "avg",
            label: "avg_sales is the firm's mean sales",
            kind: "value",
            expr: "avg_sales[1]",
            message:
              "avg_sales should be the mean of sales over the firm's ten years: (mean) avg_sales = sales. Firm 1 comes first once the data are collapsed by firm.",
          },
          {
            id: "rd",
            label: "tot_rd is the firm's total research spending",
            kind: "value",
            expr: "tot_rd[1]",
            message:
              "tot_rd should be the sum of rd over the years: (sum) tot_rd = rd. A mean gives a tenth of it.",
          },
          {
            id: "ever",
            label: "ever_policy is 1 for forty firms",
            kind: "count",
            if: "ever_policy == 1",
            message:
              "A firm treated in any year should have ever_policy equal to 1: (max) ever_policy = policy. A mean gives a fraction for firms treated late.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many firms are ever treated by the policy?",
          expr: "r(N)",
          decimals: 0,
          mistakes: [
            {
              value: 60,
              message:
                "That is every firm. Only some firms receive the policy; the ever-treated indicator is the maximum of a 0/1 variable over the years.",
            },
          ],
          feedback:
            "Forty firms receive the policy at some point, 2016 or 2019, and twenty never do. Collapsing a 0/1 indicator with (max) gives ever-treated, with (min) always-treated and with (mean) the share of years treated.",
        },
        hints: [
          "Each statistic in collapse is a group in parentheses followed by newname = oldname. Variables you do not name are dropped.",
          "A firm identifier goes in by(). tempfile creates a name that you save to with save `name'.",
          "collapse (mean) avg_sales = sales (sum) tot_rd = rd (max) ever_policy = policy (first) sector, by(firm)",
        ],
        solution:
          "sysuse firms, clear\ncollapse (mean) avg_sales = sales (sum) tot_rd = rd (max) ever_policy = policy (first) sector, by(firm)\ntempfile firmsum\nsave `firmsum'\ncount if ever_policy == 1",
        explanation:
          "collapse replaces the data in memory, so only the variables you name survive: year, employees and the other columns are gone, which is why the summary is saved to a tempfile before you return to the panel. The choice of statistic carries the meaning. A maximum turns a yearly 0/1 treatment into ever-treated, and a sum of rd is a total, not a rate. The tempfile exists only for the duration of the do-file run and vanishes afterwards, so nothing is left on disk.",
      },
      {
        id: "b",
        title: "Merge the summary back and read _merge",
        prompt:
          "Reload the panel and merge the firm summary onto it. Choose the merge type from the structure of the keys: look at which side has the key once and which side repeats it. Tabulate _merge, assert that every row matched, drop _merge, and create rel_sales, each year's sales divided by the firm's average.",
        checks: [
          {
            id: "rows",
            label: "The panel keeps its 600 rows",
            kind: "observations",
            message:
              "A merge of firm-level summaries onto the panel should add columns, not rows. Reload the panel with sysuse firms, clear first and merge m:1 on firm.",
          },
          {
            id: "avg",
            label: "avg_sales is on every firm-year",
            kind: "variable",
            name: "avg_sales",
            message:
              "After merge m:1 firm using `firmsum' the summary's variables, avg_sales among them, should sit on every row of the panel.",
          },
          {
            id: "merge",
            label: "_merge has been dropped",
            kind: "variable",
            name: "_merge",
            exists: false,
            message:
              "Drop _merge once you have read it: drop _merge. Left in memory it will stop the next merge.",
          },
          {
            id: "rel",
            label: "rel_sales is sales over the firm's average",
            kind: "count",
            if: "rel_sales > 1 & rel_sales < .",
            message:
              "Define rel_sales = sales / avg_sales. Rows with sales above the firm's average should give a value above 1.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The panel has many rows per firm and the summary has one. Which merge type matches?",
          answers: ["1:1 on firm", "m:1 on firm", "1:m on firm", "m:m on firm"],
          correct: 1,
          answerFeedback: [
            "1:1 requires firm to identify rows in both files. In the panel it repeats ten times, and Stata stops with error 459 for that reason.",
            null,
            "1:m says the master file has the key once and the using file repeats it. Here it is the master, the panel, that repeats it.",
            "m:m pairs rows by their position within the key and does not produce a join. It is almost never what an analyst means, and the documentation says so.",
          ],
          feedback:
            "The master panel has many rows per firm and the using summary has one, so the merge is many-to-one. Naming the type matters: Stata checks the claim, and an error from a wrong claim is the protection.",
        },
        hints: [
          "The merge type is written master:using. The panel is the master and its key repeats.",
          "assert _merge == 3 stops the do-file if any row failed to match.",
          "merge m:1 firm using `firmsum', then generate rel_sales = sales / avg_sales.",
        ],
        solution:
          "sysuse firms, clear\nmerge m:1 firm using `firmsum'\ntabulate _merge\nassert _merge == 3\ndrop _merge\ngenerate rel_sales = sales / avg_sales",
        explanation:
          "All 600 rows matched, which is what a complete summary built from the same panel should give. The assert encodes that expectation: if a later change to the summary file ever leaves a firm unmatched, the do-file stops. The variable sector is in both files, and a merge keeps the master's copy without a warning. Here the two agree, but that is something to verify and not to assume.",
      },
      {
        id: "c",
        title: "A summary that covers only some firms",
        prompt:
          "Research spending is also summarized for manufacturers only: mfg_rd is each manufacturing firm's mean rd. Build that file inside preserve and restore, so the panel in memory is untouched, and merge it onto the panel with generate(m_mfg). Count the rows that did not match.",
        checks: [
          {
            id: "rows",
            label: "The panel keeps its 600 rows",
            kind: "observations",
            message:
              "restore must bring the full panel back before the merge. Use preserve before keep if and restore after saving the tempfile.",
          },
          {
            id: "matched",
            label: "Rows matched to a manufacturer",
            kind: "count",
            if: "m_mfg == 3",
            message:
              "Name the merge variable with generate(m_mfg). Two hundred rows, twenty firms of ten years, should match.",
          },
          {
            id: "unmatched",
            label: "Rows with no manufacturing summary",
            kind: "count",
            if: "m_mfg == 1",
            message:
              "The rows of non-manufacturing firms are in the master only. They should have m_mfg equal to 1.",
          },
          {
            id: "mfg",
            label: "mfg_rd is missing outside manufacturing",
            kind: "count",
            if: "missing(mfg_rd)",
            message:
              "mfg_rd should exist only for the manufacturing rows and be missing for the rest. Merge with no keep() option so unmatched master rows stay in the data.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many rows of the panel have no manufacturing summary (_merge equal to 1)?",
          expr: "r(N)",
          decimals: 0,
          mistakes: [
            {
              value: 200,
              message:
                "That is the number of matched rows. The question asks for rows found only in the master, which are the firms outside manufacturing.",
            },
            {
              value: 40,
              message:
                "That is the number of firms outside manufacturing. _merge is recorded for each row of the panel, and each firm has ten rows.",
            },
          ],
          feedback:
            "Forty firms outside manufacturing, ten years each, give 400 unmatched rows, and the 20 manufacturers give 200 matched rows. The panel is still 600 rows long, and mfg_rd is missing for two thirds of it. By default merge keeps unmatched master rows, so the row count did not change.",
        },
        hints: [
          "preserve stores the data; restore returns to it. Everything between them, including collapse, is temporary.",
          "Save the manufacturing summary in a tempfile before restore, because the data in memory come back from the preserve.",
          "merge m:1 firm using `mfg', generate(m_mfg), then count if m_mfg == 1.",
        ],
        solution:
          "preserve\nkeep if sector == \"Manufacturing\"\ncollapse (mean) mfg_rd = rd, by(firm)\ntempfile mfg\nsave `mfg'\nrestore\nmerge m:1 firm using `mfg', generate(m_mfg)\ntabulate m_mfg\ncount if m_mfg == 1",
        explanation:
          "An unmatched merge is not an error, and the count of unmatched rows is data you need to read. Here a third of the panel carries mfg_rd and two thirds carries a missing value, and any regression using mfg_rd would silently restrict itself to manufacturers. Naming the merge indicator with generate() lets you keep it, while the default _merge would collide with the next merge. If you intend only the matched rows, say so with keep(match), which makes the intention visible.",
      },
      {
        id: "d",
        title: "Reshape an unbalanced panel to wide",
        prompt:
          "Return to the raw panel, drop firm 7's record for 2015 (an administrative gap), and keep only firm, year, sector, sales and employees. Record the total and the number of non-missing sales in the scalars sales_total and sales_n, then reshape wide on sales and employees, with firm as the identifier and year as the index. Wide data should have one row per firm.",
        checks: [
          {
            id: "rows",
            label: "One row per firm",
            kind: "observations",
            message:
              "After reshape wide, i(firm) should give sixty rows. Check i(firm) and j(year), and that the starter lines before the reshape ran.",
          },
          {
            id: "cols",
            label: "The wide file has 22 variables",
            kind: "value",
            expr: "c(k)",
            message:
              "Expect firm, sector and ten years each of sales and employees: 22 variables. Name both sales and employees as stubs and keep only the five columns.",
          },
          {
            id: "gap",
            label: "Firm 7's missing year becomes a missing cell",
            kind: "count",
            if: "missing(sales2015)",
            message:
              "Firm 7 has no 2015 record, so sales2015 should be missing for exactly that firm after the reshape.",
          },
          {
            id: "total",
            label: "sales_total records the total before reshaping",
            kind: "value",
            expr: "scalar(sales_total)",
            message:
              "Record the total with quietly summarize sales and scalar sales_total = r(sum) before reshaping, after dropping firm 7's record.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Suppose you had also kept policy, which switches on in different years, and reshaped only sales and employees. Stata stops with 'variable policy not constant within firm'. What fixes this?",
          answers: [
            "Name policy as another stub, so it becomes policy2012 to policy2021, or drop it before reshaping",
            "Add the option force to ignore the problem",
            "Sort the data by firm first",
            "Convert policy to a string",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "reshape has no such option. The stop is the safeguard: a variable that differs across years cannot sit in a single wide column without discarding values.",
            "The data are already sorted by firm. Order is not the problem, and the variable genuinely takes different values within a firm.",
            "The type of the variable does not change the fact that it varies within a firm.",
          ],
          feedback:
            "A variable that varies within the identifier cannot be a single wide column, so it is either a stub, which becomes one column per year, or something to drop. reshape refuses to choose for you, which is what keeps the wide file from holding a wrong value without warning.",
        },
        hints: [
          "reshape wide takes the stubs to widen, then the identifier in i() and the index in j().",
          "Variables not named as stubs must be constant within the identifier, which is why sector can stay and policy cannot.",
          "reshape wide sales employees, i(firm) j(year)",
        ],
        solution:
          "sysuse firms, clear\ndrop if firm == 7 & year == 2015\nkeep firm year sector sales employees\nquietly summarize sales\nscalar sales_total = r(sum)\nscalar sales_n = r(N)\nreshape wide sales employees, i(firm) j(year)",
        explanation:
          "Wide data have one row per firm, 22 variables and a gap where firm 7's 2015 record was. The reshape does not fail on the unbalanced panel: it records the missing cell as a missing value. The scalars taken before the reshape are a checksum for part e. The wide layout is convenient for a spreadsheet and poor for most estimation commands, which want the long layout and a time index.",
      },
      {
        id: "e",
        title: "Back to long, and prove nothing was lost",
        prompt:
          "Reshape back to long and store the row count in n_long immediately. Count the missing sales values, drop those rows and use the scalars from part d to assert that the number of non-missing sales and their total are what they were before the round trip.",
        checks: [
          {
            id: "rows",
            label: "599 rows remain, as before the round trip",
            kind: "observations",
            message:
              "After reshape long the panel has a row for every firm and year, including the gap. Drop the row whose sales are missing so the original 599 remain.",
          },
          {
            id: "nlong",
            label: "n_long records the row count right after reshape long",
            kind: "value",
            expr: "scalar(n_long)",
            message:
              "Set scalar n_long = _N on the line right after reshape long and before dropping anything.",
          },
          {
            id: "nomissing",
            label: "No missing sales remain",
            kind: "count",
            if: "missing(sales)",
            equals: 0,
            message:
              "Remove the rows that reshape long recreated for the gap: drop if missing(sales).",
          },
          {
            id: "year",
            label: "year has been restored as a variable",
            kind: "variable",
            name: "year",
            message:
              "reshape long should create year from the j() option. Check that you reshaped with i(firm) j(year).",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many rows does the panel have immediately after reshape long, before any rows are dropped?",
          expr: "scalar(n_long)",
          decimals: 0,
          mistakes: [
            {
              value: 599,
              message:
                "599 is the number of rows before the wide reshape. reshape long recreates a row for every firm and year, and firm 7's missing 2015 value comes back as a row of its own.",
            },
          ],
          feedback:
            "The long file has 600 rows: sixty firms times ten years. reshape long makes a rectangle and cannot tell a missing record from a missing value, so the gap returns as a row with sales missing. drop if missing(sales) returns the panel to its true 599 rows.",
        },
        hints: [
          "reshape long names the same stubs and the same i() and j(), now describing the long layout.",
          "Check the round trip with the scalars you stored: r(N) and r(sum) after summarize sales.",
          "reshape long sales employees, i(firm) j(year); scalar n_long = _N; drop if missing(sales)",
        ],
        solution:
          "reshape long sales employees, i(firm) j(year)\nscalar n_long = _N\ncount if missing(sales)\ndrop if missing(sales)\nquietly summarize sales\nassert r(N) == sales_n\nassert reldif(r(sum), sales_total) < 1e-9",
        explanation:
          "The round trip changes the panel in one place, and it does so quietly: an unbalanced panel becomes balanced, with a row of missing values for each gap. The scalars show that no sales value was lost or altered, while the row count shows the added row. Whether to drop it depends on the analysis. A regression drops it on its own, but a count of firm-years or a lag would not. Predicting the 600 before running the command is the habit that catches this.",
      },
    ],
    takeaway:
      "Predict the row count before each collapse, merge or reshape, and test the prediction with a scalar or an assert. A merge type is a claim about the keys, and reshape long builds a rectangle even from an unbalanced panel.",
  },
  {
    id: "health-sample-accounting",
    set: "data",
    title: "Sample accounting for a trial model",
    level: "Advanced",
    minutes: 40,
    dataset: "health",
    skills: [
      "misstable and missingness by arm",
      "e(sample)",
      "missing values in if-conditions",
      "preserve and restore",
      "mark and markout",
    ],
    brief: [
      "The health file is a fictional randomised trial of 360 patients in six clinics. About one patient in twenty left before the 12-week blood-pressure reading. A statistician has asked a reproducible question: how many patients enter each model, and which patients are they?",
      "The answer has several versions: rows in memory, rows the model used, rows an if-condition keeps and rows a drop deletes. They differ because of missing values, and a table in a paper that reports the wrong one is a data error that no regression diagnostic will reveal. Work out each count, and reconcile them.",
    ],
    starter: `* Sample accounting for the blood-pressure trial
sysuse health, clear

* Part a: who is missing the 12-week reading?
misstable summarize
misstable patterns
generate byte lost = ____(bp_after)
tabulate treated lost, row
summarize lost if ____

* Part b: what did the model use?
regress bp_after treated age smoker bp_before
generate byte insample = ____
scalar n_model = ____

* Part c: a missing value in an if-condition
count if bp_after > 150
scalar naive = r(N)
count if bp_after > 150 & ____
scalar proper = r(N)

* Part d: what does drop if keep? Look without losing the data
preserve
drop if bp_after > 150
scalar kept = ____
____

* Part e: one sample for two models
mark common
markout common ____
logit improved treated age smoker bp_before if ____
assert common == insample
`,
    parts: [
      {
        id: "a",
        title: "Who leaves, and from which arm?",
        prompt:
          "Look at the missing values with misstable summarize and misstable patterns. Create lost, equal to 1 when bp_after is missing, and tabulate it against the treatment arm with row percentages. Then summarize lost among the control group (treated equal to 0).",
        checks: [
          {
            id: "lost",
            label: "lost marks the 18 patients with no 12-week reading",
            kind: "count",
            if: "lost == 1",
            message:
              "Create lost as 1 for missing bp_after and 0 otherwise: generate byte lost = missing(bp_after).",
          },
          {
            id: "kept",
            label: "lost is 0 for the others, with no missing values",
            kind: "count",
            if: "lost == 0",
            message:
              "lost should be 0 for patients with a reading, never missing. missing() returns 0 or 1 and does not itself produce missing values.",
          },
          {
            id: "treated",
            label: "Nine of the lost patients were treated",
            kind: "count",
            if: "lost == 1 & treated == 1",
            message:
              "Cross lost with treated. Nine treated patients lack a 12-week reading, so check that lost is built from bp_after.",
          },
          {
            id: "control",
            label: "The last summary was of lost in the control arm",
            kind: "value",
            expr: "r(N)",
            message:
              "Finish with summarize lost if treated == 0, so that r(N) counts the control arm and r(mean) is the share lost.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What percentage of the control arm is missing the 12-week reading? Give two decimals.",
          expr: "100 * r(mean)",
          decimals: 2,
          mistakes: [
            {
              value: 5.1724,
              message:
                "That is the percentage in the treated arm. The question asks for the control group, where treated equals 0.",
            },
            {
              value: 5,
              message:
                "Five percent is the share of all 360 patients. Restrict the summary to the control arm with if treated == 0.",
            },
          ],
          feedback:
            "Nine of 186 control patients, 4.84 percent, and nine of 174 treated patients, 5.17 percent, have no reading. The losses are close in the two arms, which is what you would hope for if leaving is unrelated to treatment. It does not show that the leavers resemble the stayers.",
        },
        hints: [
          "missing(x) is 1 when x is missing and 0 otherwise. tabulate with the row option gives percentages within each row.",
          "summarize on a 0/1 variable gives its mean, which is the proportion equal to 1.",
          "generate byte lost = missing(bp_after); tabulate treated lost, row; summarize lost if treated == 0",
        ],
        solution:
          "sysuse health, clear\nmisstable summarize\nmisstable patterns\ngenerate byte lost = missing(bp_after)\ntabulate treated lost, row\nsummarize lost if treated == 0",
        explanation:
          "misstable patterns shows that bp_after and improved are missing together, in 18 rows, and nowhere else: they are the same patients, because the outcome indicator is built from the 12-week reading. Comparing leaving rates by arm is the first check on whether attrition could differ between the groups. Equal rates do not rule out selective attrition, but a gap would be a reason to stop. The 0/1 indicator makes the share a mean and the count a sum.",
      },
      {
        id: "b",
        title: "What did the regression use?",
        prompt:
          "Regress bp_after on treated, age, smoker and bp_before. Create insample from e(sample), and store the number of observations the model used in n_model.",
        checks: [
          {
            id: "cmd",
            label: "The last model is a linear regression",
            kind: "text",
            expr: "e(cmd)",
            equals: "regress",
            message: "The most recent estimation command should be regress.",
          },
          {
            id: "insample",
            label: "insample marks the 342 rows the model used",
            kind: "count",
            if: "insample == 1",
            message:
              "Create insample with generate byte insample = e(sample) straight after the regression. e(sample) is 1 for the rows the model used.",
          },
          {
            id: "lostout",
            label: "No lost patient is in the sample",
            kind: "count",
            if: "insample == 1 & lost == 1",
            equals: 0,
            message:
              "Patients with no 12-week reading cannot be in the regression. Generate insample right after the regression, before any other estimation command overwrites e(sample).",
          },
          {
            id: "nmodel",
            label: "n_model records e(N)",
            kind: "value",
            expr: "scalar(n_model)",
            message:
              "Store the model's observation count with scalar n_model = e(N), immediately after the regression.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many patients does the regression use?",
          expr: "e(N)",
          decimals: 0,
          mistakes: [
            {
              expr: "_N",
              message:
                "That is the number of rows in memory. The regression leaves out the rows whose outcome is missing.",
            },
          ],
          feedback:
            "342 patients: 360 less the 18 with no 12-week reading. The 18 are still in memory, and a later command that works on the data in memory, such as a summary of age, will count them. Only e(sample) tells you which rows a model used.",
        },
        hints: [
          "e(sample) is 1 for rows used in the last estimation and 0 for the others. It is overwritten by the next estimation command.",
          "generate byte insample = e(sample), then scalar n_model = e(N).",
        ],
        solution:
          "regress bp_after treated age smoker bp_before\ngenerate byte insample = e(sample)\nscalar n_model = e(N)",
        explanation:
          "A regression uses the rows with every variable in the equation recorded. Here that means the 342 patients with a 12-week reading, since age, treated, smoker and bp_before are complete. Saving e(sample) as a variable freezes the answer: it can be used in later conditions, tabulated against other variables or compared with a second model. Stata stores only the last model's sample, so the variable has to be made before the next command.",
      },
      {
        id: "c",
        title: "Missing values inside an if-condition",
        prompt:
          "Count the patients with bp_after above 150 in two ways: naively, with count if bp_after > 150, and properly, adding a condition that excludes missing values. Store the two counts in the scalars naive and proper.",
        checks: [
          {
            id: "naive",
            label: "naive is the count with no missing-value condition",
            kind: "value",
            expr: "scalar(naive)",
            message:
              "naive is the result of count if bp_after > 150 as it stands, stored with scalar naive = r(N) immediately afterwards.",
          },
          {
            id: "proper",
            label: "proper counts recorded readings above 150",
            kind: "value",
            expr: "scalar(proper)",
            message:
              "proper should exclude missing values: count if bp_after > 150 & !missing(bp_after), or bp_after < . in place of the second term.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "How many of the patients counted by count if bp_after > 150 have no 12-week reading at all?",
          expr: "scalar(naive) - scalar(proper)",
          decimals: 0,
          mistakes: [
            {
              expr: "scalar(proper)",
              message:
                "That is the number of recorded readings above 150. The question asks how many of the counted rows had no reading, which is the difference between the two counts.",
            },
          ],
          feedback:
            "All 18 patients with a missing reading are counted as above 150, because Stata treats a missing value as larger than every number. The naive count is the sum of a real group and the dropouts.",
        },
        hints: [
          "Stata sorts missing values above every number, so bp_after > 150 is true when bp_after is missing.",
          "Add & !missing(bp_after) or & bp_after < . to the condition.",
          "count if bp_after > 150 & !missing(bp_after)",
        ],
        solution:
          "count if bp_after > 150\nscalar naive = r(N)\ncount if bp_after > 150 & !missing(bp_after)\nscalar proper = r(N)",
        explanation:
          "The naive count includes every patient with a missing reading, so it overstates the number with a high pressure by the number of dropouts. The same trap sits inside every if-condition with a greater-than comparison: summarize, regress, tabulate and drop all evaluate it. A less-than comparison, bp_after < 150, does not have the problem, because a missing value is never below a number. The asymmetry is why careless conditions give wrong answers in one direction only.",
      },
      {
        id: "d",
        title: "What would drop if delete?",
        prompt:
          "A colleague proposes drop if bp_after > 150 as a way to remove extreme readings. See what it would do without losing the data: preserve, run the drop, store the remaining row count in the scalar kept, and restore.",
        checks: [
          {
            id: "restored",
            label: "All 360 patients are back in memory",
            kind: "observations",
            message:
              "Run restore after storing the count, which returns all 360 rows. A drop inside preserve is undone only by restore.",
          },
          {
            id: "kept",
            label: "kept records the rows left after the drop",
            kind: "value",
            expr: "scalar(kept)",
            message:
              "Set scalar kept = _N after drop if bp_after > 150 and before restore, because restore brings the original data back.",
          },
          {
            id: "insample",
            label: "The variables from earlier parts survived the restore",
            kind: "variable",
            name: "insample",
            message:
              "Part b created insample. preserve and restore should leave it in memory, so run both after creating it.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many patients remain after drop if bp_after > 150?",
          expr: "scalar(kept)",
          decimals: 0,
          mistakes: [
            {
              expr: "360 - scalar(proper)",
              message:
                "That assumes the 18 patients with no reading survive the drop. They do not, because a missing reading is greater than 150 and the condition deletes them with the others.",
            },
          ],
          feedback:
            "240 patients remain: 360 less the 120 counted naively. The drop deletes the 102 patients with a high recorded reading and the 18 with none. If you meant to remove only high readings, the condition needs & bp_after < . as well.",
        },
        hints: [
          "preserve takes a snapshot of the data, and restore returns to it. Everything in between is temporary.",
          "Store _N before restore: the count belongs to the dropped data.",
          "preserve; drop if bp_after > 150; scalar kept = _N; restore",
        ],
        solution: "preserve\ndrop if bp_after > 150\nscalar kept = _N\nrestore",
        explanation:
          "preserve and restore turn a destructive command into an experiment, and scalars are the only thing that survives the restore, so the answer has to be saved first. The result, 240, is not what a reader who forgot about missing values would expect: drop if bp_after > 150 removed the 18 dropouts along with the 102 high readings. Putting the high readings and the dropouts in the same bin can change an analysis without any message.",
      },
      {
        id: "e",
        title: "One sample for two models",
        prompt:
          "Build common with mark and markout, equal to 1 when every variable in both models is recorded: bp_after, improved, treated, age, smoker and bp_before. Fit a logit of improved on treated, age, smoker and bp_before restricted to if common, and assert that common equals the insample from part b.",
        checks: [
          {
            id: "common",
            label: "common marks the 342 complete rows",
            kind: "count",
            if: "common == 1",
            message:
              "Create the marker with mark common and then markout common bp_after improved treated age smoker bp_before.",
          },
          {
            id: "same",
            label: "common and insample mark the same rows",
            kind: "count",
            if: "common != insample",
            equals: 0,
            message:
              "common should match the regression's sample row for row. If they differ, check the variable list in markout against the regression.",
          },
          {
            id: "cmd",
            label: "The last model is a logit",
            kind: "text",
            expr: "e(cmd)",
            equals: "logit",
            message:
              "The last estimation should be logit improved treated age smoker bp_before if common.",
          },
          {
            id: "n",
            label: "The logit used the common sample",
            kind: "value",
            expr: "e(N)",
            message:
              "The logit should use the same 342 patients as the regression. Restrict it with if common.",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "The logit would also have used 342 patients without if common. Why is the restriction still worth writing?",
          answers: [
            "improved is missing exactly where bp_after is in this file, which is a fact about the file that if common turns into an enforced condition",
            "logit uses every row in memory unless it is told otherwise",
            "if common makes the standard errors robust",
            "Without it the logit would use the 18 dropouts as controls",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "logit drops rows with a missing outcome or covariate on its own, as regress does. It does not use every row in memory.",
            "A sample restriction changes which rows are used, not how the standard errors are computed.",
            "Dropouts have a missing outcome, so logit leaves them out whether or not the condition is written.",
          ],
          feedback:
            "The two outcomes share their missing rows because of how the file was built, and the file could change. Writing the shared sample explicitly, then asserting it equals the regression's e(sample), makes the comparison between the models a property of the code and not a coincidence of the data.",
        },
        hints: [
          "markout takes the indicator and then every variable whose missing values should switch it to 0.",
          "Include both outcomes, bp_after and improved, so that common is the intersection of the two models' samples.",
          "mark common; markout common bp_after improved treated age smoker bp_before; logit improved treated age smoker bp_before if common",
        ],
        solution:
          "mark common\nmarkout common bp_after improved treated age smoker bp_before\nlogit improved treated age smoker bp_before if common\nassert common == insample\nassert e(N) == n_model",
        explanation:
          "A common sample matters when you compare models. If two models differ in specification and in sample, a change in a coefficient could be either, and you cannot tell which. Here the samples coincide at 342, and the assert says so; had improved carried its own missing values, the assert would have failed and common would have been the smaller intersection. The accounting is now complete: 360 enrolled, 18 with no 12-week reading, and 342 in both models.",
      },
    ],
    takeaway:
      "A sample has several sizes: rows in memory, rows a model used, rows an if-condition keeps and rows a drop deletes. Missing values are larger than any number, so a greater-than condition includes them. Reconcile the sizes with scalars and asserts before reporting any.",
  },
];
