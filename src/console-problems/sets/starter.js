// Console problems: getting started. See ../schema.js for the shape of a
// problem. This file is also the model for the other sets: every check
// compares the student's session with a fresh run of the worked solution.
export const STARTER_PROBLEMS = [
  {
    id: "study-first-model",
    set: "starter",
    title: "Study hours and exam scores",
    level: "Introductory",
    minutes: 20,
    dataset: "study",
    skills: [
      "describe",
      "summarize",
      "missing values",
      "regress",
      "robust SEs",
    ],
    brief: [
      "A tutor has records for 24 fictional students: weekly study hours, attendance and an exam score. Before saying anything about hours and scores, find out what is in the file and which students can enter a model.",
      "Work in the editor, run your do-file, then check each part. Checks read your session, so run everything up to the part you are checking.",
    ],
    starter: `* Study hours and exam scores
sysuse study, clear

* Part a: what is in memory?
____

* Part b: how many students have all three of hours, attendance and score?
____

* Part c: regress score on hours and attendance
____
`,
    parts: [
      {
        id: "a",
        title: "Describe the data",
        prompt:
          "Load the study data and summarize hours, attendance and score. Read the Obs. column for each.",
        checks: [
          {
            id: "loaded",
            label: "The study data are in memory",
            kind: "observations",
            message:
              "Memory does not hold the 24 study records. Start the do-file with sysuse study, clear.",
          },
          {
            id: "summarized",
            label: "The last summary was of score",
            kind: "value",
            expr: "r(N)",
            message:
              "r(N) should come from summarize hours attendance score, which leaves the score row's count in r(). List score last.",
          },
        ],
        question: {
          kind: "number",
          prompt: "How many students have a recorded exam score?",
          expr: "r(N)",
          decimals: 0,
          mistakes: [
            {
              value: 24,
              message:
                "24 is the number of rows in memory. One student has no recorded score, so the score row of summarize shows fewer observations.",
            },
          ],
          feedback:
            "23 students have a score. Each variable has its own count: a missing value in one column does not remove the row from the others' summaries.",
        },
        hints: [
          "summarize reports Obs., Mean, Std. dev., Min and Max for each variable you list.",
          "Write summarize hours attendance score after sysuse study, clear.",
        ],
        solution: "sysuse study, clear\nsummarize hours attendance score",
        explanation:
          "Hours, attendance and score each have one missing value, in different rows. summarize counts each variable separately, so each shows 23 observations although 24 rows are in memory.",
      },
      {
        id: "b",
        title: "Count the complete cases",
        prompt:
          "Count the students who have hours, attendance and score all recorded. These are the rows a regression of score on hours and attendance can use.",
        checks: [
          {
            id: "complete",
            label: "r(N) holds the number of complete cases",
            kind: "value",
            expr: "r(N)",
            message:
              "Count the rows where none of the three is missing: count if !missing(hours, attendance, score). count leaves its result in r(N).",
          },
        ],
        question: {
          kind: "choice",
          prompt:
            "Each variable is missing for one student. Why are fewer than 23 rows complete?",
          answers: [
            "The missing values are in different students' rows",
            "count drops the first observation",
            "Missing values count as zero",
          ],
          correct: 0,
          answerFeedback: [
            null,
            "count includes every row that meets its condition, wherever it sits in the data.",
            "A missing value is not zero; it makes the condition !missing() false for that row.",
          ],
          feedback:
            "Three students each lack a different variable, so three rows are incomplete and 21 remain.",
        },
        hints: [
          "missing() accepts several variables and is true when any of them is missing.",
          "count if !missing(hours, attendance, score)",
        ],
        solution: "count if !missing(hours, attendance, score)",
        explanation:
          "21 rows have all three values. That number, not 24 or 23, is the sample a model with all three variables will use.",
      },
      {
        id: "c",
        title: "Fit the model with robust standard errors",
        prompt:
          "Regress score on hours and attendance with heteroskedasticity-robust standard errors. Check that the model used the complete cases.",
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
            id: "robust",
            label: "Standard errors are robust",
            kind: "text",
            expr: "e(vcetype)",
            equals: "Robust",
            message:
              "Add the option vce(robust) after a comma: regress score hours attendance, vce(robust).",
          },
          {
            id: "n",
            label: "The model used the 21 complete cases",
            kind: "value",
            expr: "e(N)",
            message:
              "The model should use every row with hours, attendance and score. Do not drop or replace rows before fitting it.",
          },
          {
            id: "slope",
            label: "Coefficients match the specification",
            kind: "value",
            expr: "_b[hours]",
            tol: 1e-6,
            message:
              "The hours coefficient differs from score regressed on hours and attendance. Check the variable list and its order: outcome first.",
          },
        ],
        question: {
          kind: "number",
          prompt:
            "What is the robust standard error of the hours coefficient? Give three decimals.",
          expr: "_se[hours]",
          decimals: 3,
          mistakes: [
            {
              expr: "_b[hours]",
              message:
                "That is the coefficient. The standard error is the next column of the hours row.",
            },
          ],
          feedback:
            "Robust standard errors leave the coefficients unchanged and estimate their sampling variance without assuming constant error variance.",
        },
        hints: [
          "The outcome comes first in regress, then the predictors. Options follow a comma.",
          "regress score hours attendance, vce(robust)",
        ],
        solution: "regress score hours attendance, vce(robust)",
        explanation:
          "Each additional weekly study hour is associated with a higher score, holding attendance fixed, in these fictional data. The robust option changes only the standard errors, t statistics and intervals. With 21 observations the robust estimate is itself imprecise, which is worth saying when reporting it.",
      },
    ],
    takeaway:
      "Count the complete cases before modelling: a model uses only rows with every variable it names, and that number is rarely the row count.",
  },
];
