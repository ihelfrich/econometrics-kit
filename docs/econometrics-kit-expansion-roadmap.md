# Econometrics Kit: teaching and engine roadmap

## Next release: one inspectable empirical workflow

Use the existing public Medicaid county panel as the reference workflow. Its
role is a demanding application of the Console, not a claim that an estimated
policy coefficient is causal. Begin with the hosted source and its provenance;
import, inspect, clean, construct the panel variables, estimate a transparent
baseline and alternatives, examine sample and covariance choices, plot the
comparisons, and export a project that can be reopened and rerun. Keep the
unpublished baseline-heterogeneity exercise local until the application
supports and verifies this path. The following gates have equal standing:

| Gate                 | User benefit and concrete deliverable                                                                                                                                                          | Acceptance evidence                                                                                                                                                                            |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Numerical engine     | The panel script runs with documented estimator, option, weight, and covariance behavior. Unsupported requests fail clearly without corrupting earlier valid work.                             | Independent reference coefficients and uncertainty, edge cases for missingness, collinearity, few clusters, and failure recovery; exact source and built revision recorded.                    |
| Inspectable analysis | Each saved model exposes its fit-time sample, outcome, terms, inference choice, and command. A comparison identifies shared and changed observations before interpreting changed coefficients. | Runtime fixtures with sorting, restriction changes, data replacement, and separate imports; browser check of the visible comparison. No current-data value may masquerade as a fit-time value. |
| Everyday experience  | A user can import, edit, run, stop, inspect results, compare models, and export without losing the script or confusing browser storage with a portable project.                                | Browser workflow, keyboard and screen-reader audit, small-screen check, stop/recovery check, and export/reopen test. State exactly what persists.                                              |
| Visual reasoning     | The same model state drives a sample-flow view, coefficient comparison, and a chart whose units, scales, and uncertainty are explicit.                                                         | Cross-check graph values against the engine and a reference calculation, then inspect reduced-motion and accessible alternatives.                                                              |
| Teaching             | One existing lesson at each level is revised around this workflow, with prediction, diagnostics, sensitivity, worksheet, and separate key.                                                     | Its data, commands, graph, equations, answers, and PDFs agree at the pinned build. Review claims against the source and design limitations.                                                    |
| Publication          | The package and site are built from pinned commits, and the public destination serves the tested artifact.                                                                                     | Package tests, site integration, deployment receipt, and a production browser run. A merged branch alone is not a live release.                                                                |

The Models drawer now keeps fit-time sample identities, coefficients,
intervals, covariance choices, panel fit measures, input weights, outcome
values, and a compact predictor-design fingerprint. For fixed-effects
models, it also shows conditional within-panel variation for each estimated
slope. Its pairwise comparison now plots the distinct source rows used only
by either fit or shared by both, with exact counts and direct links to the
rows unique to a fit. A five-part change map brings sample, outcome, design,
weights, and inference evidence together before the full comparison record.
Its matches are recorded observations, not proof that estimates or causal
interpretations are equivalent. A regression card now plots its fit-time residuals
against fitted values and lets users inspect a source observation even after
sorting or editing the current data. Logit and probit add outcome-scale
probabilities and response residuals; Poisson adds mean counts and response
residuals. The plot is bounded and its axes retain the full fitted range.
The Models drawer also spells out each retained continuous, categorical,
interaction, and constant term from fit-time structure, marking reference
and omitted terms. Each fit now retains a bounded, searchable trail of
completed data-preparation commands. The trail exposes formulas and cleaning
steps as executed but is not yet a verified variable-dependency graph, and
failed commands may still have changed data. These measures make the fitted design easier to
inspect, but none establishes exogeneity. The next slice should connect
fit-time transformations and other estimators' diagnostics to the same
comparison and graph state. The capability matrix distinguishes
implemented, partial, independently verified, and planned behavior by
estimator and option. A successful command or build does not fill a matrix
cell by itself.

## Purpose

Econometrics Kit should help a student follow an empirical argument from the question that matters to the claim the evidence can support. They should be able to change a design choice, inspect the resulting data and graph, run the supplied analysis, and see why the answer moves. A worksheet should give them room to think first; a separate worked key should then show the mathematics, the evidence, and the limits of the conclusion.

The long-term ambition is a broad, dependable econometric workspace that students can use for serious applied work. We will reach it through tested capabilities and reusable research lessons. Each release will say exactly what it computes, which assumptions it uses, and where a student should turn when a requested procedure is not available.

## Four connected parts

### 1. A curriculum with several ways in

The short practice sets form a sequence, and each set can also stand on its own. The shared route is:

**Question → estimand → source of variation → model → evidence → inference → claim.**

Students meet the same research problem at three levels. Undergraduates draw the comparison, calculate the contrast, and explain the coefficient in the units of the problem. Graduate students derive the estimating equation, connect it to the estimand, and examine the sampling and covariance structure. Doctoral students audit identification and inference, probe the design with counterexamples or sensitivity analysis, and defend the scope of the claim. Each level should add real reasoning while keeping the central question recognizable.

### 2. A research case library

The library brings together known-truth simulations, source-led adaptations, paper replications, and original analyses. It identifies each category honestly. A close coefficient is useful evidence about an implementation; it does not validate every identifying assumption. An adaptation can teach a paper's central design without claiming to reproduce every table.

The present 26-set sequence covers omitted-variable bias, randomized assignment and noncompliance, difference-in-differences, regression discontinuity, reverse causality, bad controls, measurement error, attrition, staggered adoption, policy comparisons, design-specific inference, synthetic controls, matching, instrumental variables, sensitivity analysis, and applied panel investigations. Add future sets when they fill a named instructional gap and pass the same data and design review.

### 3. A live analysis workspace

The website connects each exercise to the corresponding rows and analysis script. Students can load the current sample, run the supplied commands, inspect results, and change the data or specification. The interactive and the downloadable script must use the same observations and model choices. Windows and macOS shortcuts should be visible wherever a keyboard action is taught.

The workspace grows through an explicit capability catalog. Each entry records the command family, accepted syntax, implemented estimators, covariance choices, post-estimation results, data limits, examples, and tests. The interface reports unsupported procedures plainly and never silently changes a student's requested model.

### 4. A reproducible public data shelf

Every hosted dataset travels with a source citation, population and unit definitions, a codebook, transformation steps, reuse terms, a stable version, and a checksum. Where practical, the shelf also includes extraction code, a CSV, a DTA file, and the exact analysis script used in the set. Restricted source files remain at their authorized location; the website can instead link to them or provide code that students can run after access is granted.

## Method sequence

The catalog should let instructors teach a method strand or follow a threat across methods.

1. **Regression and confounding:** OLS interpretation, omitted variables, functional form, bad controls, selection, measurement error, and leverage.
2. **Experiments and treatment receipt:** random assignment, intention-to-treat, incomplete take-up, instrumental-variable ratios, attrition, clustering, and multiple testing.
3. **Difference-in-differences:** two-period contrasts, parallel-trend reasoning, event studies, staggered adoption, inference, comparison-group choice, and sensitivity to trend departures.
4. **Threshold designs:** sharp and fuzzy discontinuities, local estimands, bandwidth and polynomial choices, sorting, continuity, and inference near the cutoff.
5. **Instrumental variables and simultaneity:** relevance, exclusion, weak identification, reverse causality, LATE, overidentification, and sensitivity to instrument choice.
6. **Other counterfactual designs:** synthetic controls, matching, panel fixed effects, encouragement designs, and transparent limits on extrapolation.
7. **Inference and model criticism:** heteroskedasticity, cluster dependence, few clusters, randomization inference, bootstrap methods, specification searches, and uncertainty after selection.

No course path should teach a method as a button. Students should be able to say what variation identifies the target, which population the estimate describes, and what observation or design change would make the interpretation fail.

## A complete practice-set contract

Each set should include:

- A short research question, named estimand, units, population, treatment, outcome, and timing.
- A causal graph or design diagram, an estimating equation, the identifying assumptions, and a plain-language interpretation.
- A graph or animation that responds to a meaningful change in the data or design.
- Undergraduate, graduate, and PhD prompts, with one student worksheet and a separate worked key.
- Hosted data and a machine-readable manifest, with source, reuse terms, transformation, checksums, and known limits.
- A matching analysis script that runs in the Econometrics Kit workspace, plus an exact Console handoff from the interactive.
- Independent numerical checks, keyboard and screen-reader access, mobile layout, and a build and release check.

The lesson should make the reasoning visible. A student changes one defensible assumption or parameter, predicts what will move, then compares that prediction with the coefficient, graph, or interval the workspace recomputes.

The firm-year panel project has both a portable Console project ZIP and a direct Open in Console action in its draft. Each carries the actual bundled DTA or the student's own opened file, plus a do-file with its loading and preparation commands and the successful lab timeline. Edited step text that differs from the last successful run travels in a separate `lab-editor-drafts.do`, labeled for review; the verified analysis does not run those edits. The direct action opens a new tab through a one-time, same-origin browser transfer; the lab stays open. Console uses its existing project-opening path, adds the data and scripts, and does not run the transferred do-file. An arrival panel makes that state visible and offers review, data inspection, and a deliberate run. For a ZIP with recorded replay, it instead offers clean verification and keeps saved results labeled as a read-only snapshot. The bundled twelve-step script is checked by a clean runtime rerun; browser checks cover the ZIP for bundled and user-supplied data and the direct transfer on desktop and phone. Neither handoff moves live estimation results. The ZIP remains necessary for a durable, portable copy.

The Regression Lab handoff carries the currently displayed synthetic observations, a runnable analysis script, and the generator settings. Its import uses double precision so Console reproduces the lab's coefficients and standard errors. The lab remains open while the student reviews and runs the script in Console; a project ZIP offers a portable copy. Acceptance requires numerical agreement across the default, confounded, modified-observation, and robust-inference cases, successful execution of the full script, desktop and phone browser handoff, an accessible model comparison, and a working download. This handoff does not claim that Console regenerates the sample from the seed or transfers an already calculated result: the actual CSV is the data authority, and execution remains a deliberate action.

The IV Lab's Console handoff extends that pattern to a selected instrument scenario and Anderson–Rubin candidate. It carries the exact generated observations, parameters, optional investigation state, and a runnable 2SLS script. Console now supports the lab's unweighted `ivregress 2sls, small` covariance and t/F inference for conventional, HC1, and one-way clustered cases; weighted `small` and LIML/GMM `small` remain explicit refusals. Acceptance requires agreement with the lab and independent R fixtures, a full script run, desktop and phone handoff, accessible and responsive presentation, a portable ZIP, and offline download from the cached lab. The lab's analytic weak-robust confidence-set inversion remains in the lab; the script labels it as a separate calculation.

## Growing the computation engine

The current engine is a modular JavaScript implementation with a worker-based execution path, a data editor, DTA import and export, graphics, and a growing command and estimator catalog. Existing guided lessons also rely on an earlier engine and saved command histories. That installed base matters: changes to command meaning can affect old lessons and saved student work.

The expansion should therefore proceed in measured steps:

1. **Take a current inventory.** Generate a capability catalog from the code, document the syntax and boundaries students encounter, and compare it with the lessons, scripts, and hosted practice sets.
2. **Set a correctness bar.** Keep small independent numerical references, edge-case fixtures, and browser checks for every capability. Refuse unsupported options explicitly. Preserve a fixture whenever a real application reveals a new edge case.
3. **Expand by research workflow.** Prioritize data cleaning and panel setup, regression and post-estimation, causal designs, inference, graphics, tables, and file exchange according to the course roadmap and students' actual scripts.
4. **Measure before choosing a language rewrite.** Profile representative data sizes and the slowest real workflows. Optimize the existing modules when that solves the observed problem. Consider Rust compiled to WebAssembly for a bounded numerical or parsing component only when benchmarks show a material gain and a stable interface can isolate it.
5. **Keep one source of truth for results.** A new module must match the agreed numerical contract, work in the worker and fallback paths, respect memory limits, preserve saved work, and pass the same independent fixtures before it replaces an existing implementation.
6. **Release capability in slices.** Publish a new method when its syntax, estimates, uncertainty, plots, documentation, and tests are ready together. Maintain a visible list of what runs, what is partial, and what remains unavailable.

The long-term aim is breadth. A succession of verified, understandable additions will get students there without putting two diverging engines in charge of the same lesson.

## Data and research standards

Real data should add context, reproduce a documented result, or answer an original question worth asking. Each project states which of those jobs it does. Before release, check the data source, the target population, the definition of every analysis variable, the design's identifying variation, the inference procedure, reuse rights, and whether the workspace can run the intended analysis. For original research, preserve the research question and specification before examining the final comparison, and report sensitivity and limits alongside the headline estimate.

Do not redistribute data whose terms do not permit it. Do not describe a synthetic sample as real, an adaptation as a replication, or a fitted association as a causal effect. When the source does not specify a license, say so and avoid an open-license claim.

## Product name and public copy

Econometrics Kit is the working product name. Public pages should describe the exercises, data, and analysis capabilities in direct language, without presenting the workspace as another company's product. Existing links to retired routes may remain as quiet redirects so saved bookmarks continue to reach the current page. DTA compatibility can be named where it helps students choose or move a file.

Before a public release, check page titles, navigation, search text, PDFs, download names, metadata, generated assets, and old-route behavior. A new name is a practical way to reduce source confusion; it is not a legal clearance opinion. Search similar names, common-law uses, and relevant domains before treating a product name as cleared.

## Release gates

The initiative moves through four gates:

1. **Identity and route:** one working name, one canonical route, clear metadata, Windows and macOS shortcuts, and redirects for old bookmarks.
2. **Teaching and evidence:** the practice sequence, three-level prompts, accessible interactives, student worksheets, separate keys, and source-qualified papers.
3. **Data and computation:** rights-reviewed data, reproducible manifests, a tested handoff, and independently checked results for every claim the lesson makes.
4. **Engineering and publication:** measured performance, saved-work compatibility, site-wide copy and route audits, successful builds, and a release that can be rolled back.

The public curriculum roadmap records the numbered practice sets and their evidence. This document owns the relationship between that curriculum and the computation engine; it does not maintain a second copy of every set's results.
