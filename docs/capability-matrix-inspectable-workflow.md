# Inspectable workflow capability matrix (candidate release)

This matrix describes the candidate Console workflow built from the December 2026 source branch. It does not assign a percentage of compatibility with another application. A command can be implemented without its full option space being verified. The eventual release receipt must pin the source commit, `site-package.json` hash, site commit, and public browser result before any row is called live.

**Fit-time regression diagnostic (candidate):** A `regress` model card retains
fitted values and residuals for up to 100,000 distinct source observations when
the values are finite. The interactive residuals-versus-fitted plot shows at
most 500 observations, spread through fit order with the 20 largest absolute
residuals included; its axes use every fitted observation. Selecting a point
reports its fit observation and resolves its source identity against the current
dataset, which may have been sorted, edited, or reduced. An SVG export contains
the displayed points. Frequency weights still show one point per distinct
source observation, and dot size does not encode weight. The plot is not a
complete diagnostic for other estimators, is not a replacement for the existing
`rvfplot` command, and does not make an old fit live again after a project ZIP
is reopened. A clean rerun reconstructs the plot. Unit and browser checks cover
the initial implementation; full device-class performance remains unmeasured.

**Conditional OLS design variation (candidate):** Each estimated `regress`
slope retains its fitted-sample raw RMS, RMS after projection on the other
estimated predictors, and the remaining share of its weighted sum of squares.
The calculation centers predictors when the fit includes a constant and uses
sums of squares about zero under `nocons`. Omitted terms are excluded; a
nonpositive or numerically invalid design quantity is shown as unavailable.
These values belong to the saved fit, survive later edits and project ZIP
export, and are labeled separately from the existing conditional within-panel
variation for fixed effects. Independent weighted R projections agree within
`1e-10` for analytic, probability, and frequency weight fixtures, including
an uncentered `nocons` fit. Desktop and phone checks cover the Models drawer,
accessibility, and narrow layouts. The measure describes separation among
included predictors. It does not establish exogeneity, causal identification,
estimator precision, or the validity of an inference method; it is not yet
available for non-OLS estimators.

Selecting a diagnostic point now marks its fitted and residual coordinates
with guide lines and shows the observed outcome retained at fit beside the
fitted value and residual. The equation in words explains that the residual is
the observed outcome minus the fitted value; displayed numbers are rounded.
The fit-time outcome does not change when the current dataset is edited. The
chart uses a narrower SVG coordinate system on phones so axis text remains
legible, and its downloaded SVG includes the selected point in the description.

**Panel observation diagnostics (candidate):** New `xtreg, fe`, `re`, and `be`
fits retain conditional fitted values (`xbu`) and observation residuals (`e`)
for up to 100,000 distinct fitted source rows when both are finite. The same
plot and source-row inspection show those fit-time values without recomputing
them from a later dataset. For between effects, the estimator fits panel
means; its diagnostic dots represent source observations after an estimated
panel effect and are not the residuals of the panel-mean regression. The
Models drawer states that distinction. A weighted fixed-effects fixture and
unbalanced random- and between-effects fixtures compare every retained
conditional fitted value and observation residual with Stata 17. These checks
do not validate other `xtreg` options or establish that a residual plot alone
diagnoses identification, clustering, or model adequacy.

**Fit-time term construction (candidate):** For supported regression, panel,
logit, probit, and Poisson fits, the Models drawer describes each retained
continuous term, expanded factor level, interaction product, and constant
using the model's recorded term structure and source variable names. It labels
reference and omitted terms separately from estimated terms. The descriptions
stay with a stored result after a variable is renamed or the current data are
edited. A searchable view shows up to 40 matching terms at a time. Terms whose
source metadata or expansion cannot be read safely are counted as unavailable
instead of being guessed. This explains the model-matrix construction; it does
not reconstruct earlier `generate`, `replace`, import, or cleaning commands,
nor does it prove that a factor term supplies causal identifying variation.
Focused runtime and desktop/phone browser checks cover factor levels,
interactions, reference terms, a later rename, keyboard search, accessibility,
and mobile width.

**Fit-time preparation trail (candidate):** Each new fit snapshots the most
recent 60 selected, successfully completed data-preparation commands, in execution order,
including import, generation, replacement, recoding, merging, reshaping, and
sample-changing commands. The Models drawer makes that snapshot searchable;
the saved model audit in a project ZIP retains it. The count says how many
earlier preparation commands fell outside the 60-command window. Commands are
macro-expanded as they ran and long commands are visibly shortened at 1,000
characters. A failed command is not added, though it may have changed data
before failing. This is a record of commands preceding the fit, not a verified
dependency graph or complete execution history for each variable; it may include operations on an earlier
dataset, and unlisted command types and files imported before the fit must be inspected separately.
Tests cover successive fits, captured failures, and the bounded view.

**Model inspection navigation (candidate):** A fitted-model card now offers
direct Sample, Terms, Preparation, and Plot actions when those sections exist.
Each action opens the relevant section, moves keyboard focus to its native
summary, and scrolls it into view. The actions use the Kit's yellow, cyan,
neutral, and vermilion roles with text labels, so color is never the only cue.
Desktop and phone browser checks cover the four actions, focus, accessibility,
and horizontal overflow. This improves navigation within a result; it does not
replace the result-specific numerical checks described above.

| Capability                      | Implemented behavior in this workflow                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Verification status and limit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Delimited data import           | `import delimited ..., clear asdouble` retains the hosted Medicaid panel's decimal mortality values in double precision.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | **Independently verified for this file:** the Console and R read the same SHA-256-pinned CSV. The default float import gives a different result at about the sixth decimal; this lesson requests `asdouble`. Other import options are outside this check.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Cleaning and transformation     | `keep if` selects 2013 and the chosen post year; `generate` constructs treatment-by-post, baseline interactions, and their three-way product.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | **Independently verified for the exemplar:** the resulting two-year sample has 4,400 county-year rows, and the constructed design reproduces R's formula expansion. This does not cover merge, reshape, or aggregation in the exemplar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Linear estimation               | `regress` fits pooled, saturated subgroup, and high-baseline models. `vce(cluster state_fips)` uses state clusters.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | **Independently verified for these three specifications:** coefficients and clustered HC1 standard errors agree with `lm` plus `sandwich::vcovCL` to relative tolerance `1e-9` with unit scale near zero. The samples have 39 or 36 clusters; few-cluster inference is not established by this fixture. Browser `regress` currently expands frequency weights and refuses fits above 500,000 expanded observations before allocation. An isolated local 500,000-row, two-regressor probe ended at about 73 MB of JavaScript heap, 60 MB above its starting level. Its peak and other device classes were not measured.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Stored results                  | `estimates store` retains the three fitted models and fit-time observation identities.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | **Implemented and tested locally:** runtime tests cover sorting, later data edits, and separate datasets. Reopening a portable project with its stored results is **planned**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Model inspection and comparison | The Models drawer shows reported N, outcome, covariance choice, weight type and fitted expression, the executed estimator command, fit-time coefficients and standard errors, and pairwise sample overlap. It flags differences in weight expressions separately from sample changes and distinguishes omitted from estimated terms. For weighted `regress` fits it also retains the input weight values of used source rows, reports their fit-time range, and counts changed values on observations shared by two models. For `regress`, it also shows R², root MSE, cluster count, reference degrees of freedom, and a fit-time route through command selection, complete cases, nonmissing clusters, and usable weights. It names model variables with missing values and marks overlapping reasons. Each exclusion stage now opens a bounded list of fit-time observation numbers, with a link to the current row when that observation still exists. For supported `regress` fits, the table reports fit-time 95% t intervals using each model's stored covariance and reference degrees of freedom; filtering to one term draws a shared interval plot when at least two models have the same outcome. The plot can be downloaded as a self-contained SVG with an inference note and any sample warning in the description. When a failed estimate changes the active `e(sample)` marker while leaving the preceding fit in place, the drawer warns that commands using `e(sample)` need a refit or restored estimates. | **Implemented and focused-test verified.** Runtime fixtures and desktop and mobile browser checks cover differing weight expressions on identical rows, executed commands, accessibility, interval plotting, sample changes, and the active sample warning. Reference fixtures compare ordinary and clustered 95% interval bounds with R `lm` and `sandwich::vcovCL`; focused fixtures verify every exclusion stage, fit-time row identities after sort and drop, missing-variable counts including overlap, realized input-weight differences after a data edit, preservation after later data edits, and the distinction between frequency-weighted N and distinct source rows. The route begins with rows already in memory when the model was fit; earlier cleaning is not reconstructed. Matching recorded choices do not prove that underlying outcome or predictor values match. Realized input-weight comparisons cover supported `regress` fits only; they do not describe estimator scaling or uncertainty validity. The drawer shows the 20 most recent stored models plus the active model when needed; a filter searches coefficient terms, and the table renders the first 40 matches. FE slopes show conditional within-panel design variation, which does not establish causal identification. Other estimators lack this coefficient-level diagnostic, and convergence information is unavailable where relevant. |
| Figures and export              | The lesson shows four observed group paths and offers a CSV, script, worksheet, and worked key. The Console exports a project ZIP with original do-files, entered commands, every added file, a format manifest, an application version, and the visible Results history when present; its Open project action restores scripts and files. An ordered action trail records runs, script snapshots, file names and SHA-256 fingerprints, and return codes when available. The trail is viewable in the Console and survives a second export. Export refuses archives beyond the 60 MB or 100-entry reopen limits with an explanation; each added file can be downloaded individually from Data.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | **Verified locally for this exemplar:** the ZIP reopens with the same CSV SHA-256 and do-file, and a clean rerun reproduces the model audit. Desktop and mobile browser tests exercise ZIP export, reopen, and rerun with a smaller CSV; a mixed run checks the ordered trail and reopen/export preservation. Stored fit objects and live memory are not serialized. The trail is an audit record, not an executable replay: it fingerprints earlier file versions but may not contain their bytes. The current trail begins after the last Clear; clearing discards unexported actions. Reopening requires a rerun. The visual readouts and handoff agree at the default year, and the PDFs were inspected.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Script persistence              | The editor keeps do-file text in this browser and shows whether its latest write to browser storage succeeded. If that write fails, a persistent warning directs the user to download a project ZIP.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | **Browser-verified locally** on desktop and mobile: a simulated storage-full error leaves the warning visible through execution, the ZIP contains the edited script, and a later successful write clears the warning. A successful browser write is not a backup; storage can later be cleared, and live data and fitted objects still require a reproducible rerun.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Causal interpretation           | The three-way coefficient is the observed high-minus-low DiD contrast.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | **Descriptive only:** neither the regression nor state clustering establishes conditional parallel trends, absence of mean reversion, or random expansion decisions. The lesson and key state these limits.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

## Weight comparison workload probe

For supported `regress`, `areg`, and `xtreg` fits, the audit retains the outcome values used
for each distinct fitted source observation. It reports their fit-time range
and the exact count of changed outcome values on shared observations, even
when both commands name the same outcome variable. The fit-time copy survives
later edits, sorting, and dropped rows. Frequency-weight expansion does not
multiply these stored rows. Realized input weights are retained before the
estimator rescales them. The audit does not offer an exact predictor-value
comparison or fit-time outcome comparisons for other estimators. The stored outcome
values are transferred to the UI only as a range and comparison counts.

The `areg` model card uses its fitted residual degrees of freedom for a
two-sided t reference and 95% coefficient intervals, and displays its fit
measures. `xtreg` retains its existing fixed- or random-effects reference
choice. A mixed `areg`/`xtreg` comparison can now identify changed outcome
and input-weight values on shared rows. Its predictor-design comparison
remains unavailable, and the drawer does not assert that the two estimators
use identical covariance calculations.

Supported `regress` fits also retain a compact two-word fingerprint of each distinct source
row's realized predictor design. It includes active design columns, including
interactions and columns later omitted for collinearity, in a stable name
order. A changed fingerprint proves that at least one included design value
changed on that source row. Matching fingerprints are a screening result,
not proof of identical values: the noncryptographic hashes can collide.
Comparisons require the same design column names; duplicate names or
unsupported nonfinite inputs leave the fingerprint unavailable. The UI
receives only the number of columns and the count of changed fingerprints,
not the per-row hashes. It does not identify which predictor changed or
provide coefficient-level identifying variation.

The pairwise comparison distinguishes covariance choice and weight type from
the reference distribution and its degrees of freedom. It compares realized
input weight values only on shared source observations; matching expressions
alone do not establish matching weights. The summary does not claim that other
model-variable values are identical.

A local Node 24 probe on the current Mac used 160,000 observations, 20 stored
weighted `regress` fits, and all 190 pairwise comparisons. Refreshing the model
audit after `display 1` took 596 ms and reported 394.5 MB of process heap used.
The otherwise similar unweighted probe took 539 ms and reported 266.2 MB.
These are single-run measurements of this candidate, not browser memory limits
or a guarantee for a particular device. The UI still bounds the visible model
list at 20; a practitioner with many large weighted fits should export work
regularly and expect model comparison to take noticeable time.

A separate single-run Node 24 probe after outcome capture used 160,000 rows,
20 weighted fits, and 190 pairwise comparisons. Refreshing the audit took
727 ms on this Mac. The 20 outcome value arrays contain 25.6 MB of values;
weighted fits reuse their already retained row-index arrays. The reported
process heap after the probe was 231.9 MB, but a single heap reading does not
measure peak memory or the typed-array backing store. These results do not
establish performance on a phone or a lower-memory laptop.

With two predictors, a further single-run Node 24 probe on this Mac used
160,000 rows, 20 weighted fits, and 190 comparisons. It took 2.47 seconds
to fit and store the models, and 726 ms to refresh the audit. At the end,
process RSS was 629 MB, heap used was 243 MB, and typed-array backing stores
reported 217 MB. The fingerprint arrays themselves hold 25.6 MB across the
20 fits. These are one-point measurements, not peak or device-class limits;
this workload may be unsuitable for memory-constrained devices.

The audit now reuses fit-time sample and pairwise input comparisons while the
same stored model objects remain in view. It still reads display choices and
the active `e(sample)` marker on every refresh. A new fit, changed fit-time
source, or dropped estimate changes the relevant cache keys; later data edits
do not rewrite a stored comparison. In one local Node 24 probe with 160,000
rows, 20 weighted two-predictor fits, and 190 model pairs, three repeated
`display 1` runs took 880, 795, and 726 ms before this cache. The same probe
after the change took 3.5, 2.9, and 2.9 ms. These are single-run development
measurements, not a browser or device guarantee; the first audit after fitting
a new model still computes its new pairwise comparisons.

## Panel clustering (draft candidate)

`xtreg, fe` and `xtreg, re` now accept `vce(cluster clustvar)` when every panel lies within one cluster. A missing cluster value removes that observation from the fit. The covariance sums scores at the requested cluster level, uses the number of those clusters in its small-sample factor, and records the variable and count with the result. Fixed-effects coefficient inference uses `t(C − 1)`; random-effects coefficients use the normal reference, as in the corresponding Stata tables. The Models drawer retains that choice, its 95% intervals, and a warning when there are fewer than ten independent clusters. The warning is a prompt to examine inference sensitivity, not a rule that ten clusters suffice. One cluster yields no usable cluster-robust uncertainty, so this runtime refuses the fit while preserving the previous result. Crossed panels fail with `panels are not nested within clusters`. The drawer records a fit-time sample route for supported fixed-, random-, and between-effects fits: command selection, nonmissing panel ID, nonmissing time for fixed effects, nonmissing requested cluster, usable weight, and complete model variables. Counts at each stage use distinct source rows; frequency-weighted reported N can be larger. Variable-specific missing counts are conditional on earlier exclusions and may overlap. The route starts with rows already in memory. For each exclusion stage, the drawer loads fit-time observation numbers in pages of 50 on demand. A surviving observation can open in the Data browser at its current position; its current values may have changed. Dropped observations remain in the fit-time list without a current-row link. Multiway clustering, wild-cluster bootstrap inference, and clustered `xtreg, be` remain unsupported.

The panel covariance matrix matches 24 recorded Stata 17 reference commands, including higher-level clusters after fixed and random effects, fixed-effects analytic, sampling, and frequency weights, and a two-cluster rank-deficient model. With two clusters and two slopes, coefficient uncertainty remains visible but the joint model test is missing. A separate missing-cluster fixture checks fit N, panel count, cluster count, and covariance. A 20-observation, panel-constant analytic-weight fixture compares fixed-effects coefficients and `xb`, `u`, `e`, and `xbu` predictions with Stata 17; the maximum observed prediction difference is 1.6 × 10⁻⁷, and the test tolerance is 2 × 10⁻⁷ relative to values of magnitude at least one. Separate 66-row unbalanced random- and between-effects fixtures each include six missing outcomes and compare the slope, intercept, missing-value pattern, and `xb`, `u`, `e`, `ue`, `xbu`, and `stdp` predictions; the random-effects fixture also compares variance components. The largest observed prediction differences are 3.8 × 10⁻⁷ for random effects and 3.9 × 10⁻⁷ for between effects. Both tests use a tolerance of 5 × 10⁻⁷ relative to values of magnitude at least one. The between-effects fixture also checks that `stdf`, `residuals`, and `score` are refused with return code 198, as in the Stata reference, without changing the fitted model. The browser test checks both model cards, the reference distributions, the few-cluster warning, and accessibility on desktop and mobile. These fixtures establish the tested behaviors; they do not validate every panel design or make conventional cluster inference reliable with few clusters.

The numerical reference for the Medicaid exemplar lives with the hosted dataset in `scripts/causal-practice/check-medicaid-heterogeneity.R`. The executable cross-runtime check is `scripts/causal-practice/check-medicaid-console-numerics.mjs` in the site repository. The candidate branch's browser checks exercise the actual Models drawer. Unit and browser passes establish these supported behaviors; they do not establish classroom effectiveness or general usability.

## Absorbed-regression sample route (draft candidate)

For supported `areg` fits, the Models drawer now records how many source
observations passed command selection, complete model variables, the absorbed
ID, the requested cluster variable, and the weight filter. It shows the
missing outcome and predictor counts within the command-selected rows; those
variable counts may overlap. Each excluded stage can page through fit-time
observation numbers. A surviving row can open at its current location in the
Data browser, while a dropped row remains in the fit-time list without a
current-row link. The route follows the estimator's actual filtering order
and does not reconstruct rows removed before they entered memory. Failed
fits leave the preceding valid model and its route in place.

## Panel fit summaries (draft candidate)

For `xtreg, fe`, `re`, and `be`, the Models drawer now keeps the estimator
mode, panel count, and within, between, and overall R² with each fitted
result. It shows an unavailable R² as unavailable rather than filling it
from another estimate or the current dataset. The panel summaries agree
with the engine's `e(r2_w)`, `e(r2_b)`, `e(r2_o)`, and `e(N_g)` at the time
of fitting. They remain attached to stored estimates after the user changes
or sorts the data. These measures describe different variation and should
be compared only with like measures and samples; none by itself supports a
causal claim. Unit and desktop/mobile browser checks cover the result
binding and display. Existing Stata reference fixtures verify the engine's
reported panel calculations for selected designs, not every possible panel.

## Conditional within variation (draft candidate)

For a supported `xtreg, fe` fit, the Models drawer reports how much of each
estimated slope's weighted within-panel variation remains after projecting
out the other estimated slopes. For within-transformed predictor x, it shows
the ratio of conditional to raw weighted sums of squares, plus raw and
conditional root mean squares in x's units. The conditional sum of squares
uses the Frisch–Waugh–Lovell identity, the reciprocal of the matching diagonal
of the inverse within-design Gram matrix. The result is saved with the fit;
later data edits do not recalculate it. Omitted terms and the constant are
excluded. Nonfinite or inconsistent numerical values are labeled unavailable.

This is a description of the variation available to estimate a coefficient
conditional on the included slopes. A small retained share signals that the
other slopes explain much of this predictor's within-panel movement. It does
not show which variation is exogenous, validate fixed-effects assumptions, or
establish a causal effect. The weighted root mean squares use the estimator's
normalized analytic or sampling weights, so multiplying every input weight
by the same constant leaves the displayed values unchanged. The independent
R weighted-projection reference for the 24-row test gives retained shares
0.3424154428 for each of two slopes; the Console result agrees within 1e-7,
allowing for its Stata-style float variable storage. The result is specific
to this fixed-effects fit; random- and between-effects fits do not display a
borrowed within-design measure.

## Near-collinear panel solve (draft candidate)

The panel least-squares routine now checks whether an estimated slope has
less than one ten-millionth of its raw weighted design variation after the
other slopes. For such a design, it solves the same weighted least-squares
problem with two-pass, reorthogonalized QR and derives the covariance bread
from that factorization. For clustered fixed effects, it also forms cluster
scores in the orthogonal coordinates before mapping them to coefficient
uncertainty; multiplying the raw score matrix by an ill-conditioned inverse
on both sides lost precision in the reference case. If the columns cannot
be resolved reliably, the fit fails with a collinearity message and leaves
the preceding valid result in place. A fixed-effects fit also keeps a
warning when a slope retains less than one-millionth of its raw within-panel
variation. The Models drawer
shows tiny positive retained percentages in scientific notation so that
they do not appear to be exactly zero.

The independent R script at
`tests/fixtures/panel-near-collinear-reference.R` fits a 240-row weighted
within regression with two nearly identical predictors. R's double-precision
QR coefficients are -255.8948107531 and 256.0871997240; the candidate
agrees within 1e-6 in absolute units. The conventional standard errors are
7112.0935 and 7112.0943, and the cluster-robust standard errors are 2299.5241
and 2299.5256 under the stated finite-sample correction; both pairs agree
within 1e-6 in absolute units. Its conditional within shares agree within
1e-14. The fixture uses double variables in both runtimes. These
tolerances check this design and do not establish stability for every
ill-conditioned model, weight pattern, or device. A small retained share
describes weak separation of the fitted slopes, not weak causal
identification in the instrumental-variable sense.

A single Node 24 development probe on this Mac ran a 160,000-row,
20,000-cluster weighted FE fit with two nearly collinear slopes through the
QR path in 0.44 seconds from the start of data creation through estimation.
Process RSS afterward was 312 MB. This probe is neither a peak-memory measurement
nor a browser or mobile-device limit; the probe uses two slopes and does not
establish behavior for a large fixed-effects design matrix.

## Portable Console replay (draft candidate)

A Console project ZIP can include `session/replay.json` and the bytes of earlier file versions in `session/replay-data.bin`. The manifest records file changes and runs in order, with input and output SHA-256 fingerprints, return codes, result counts, and the final model audit. It also hashes a deterministic DTA export and session summary. Opening a ZIP with a replay adds its files and scripts without loading a dataset into memory. **Verify clean rerun** executes the recorded steps in a separate worker. It checks every file fingerprint before execution, then compares the recorded outcomes and final data. A mismatch or cancellation leaves the user's current session in place. Once verification passes, **Use verified session** makes the recreated data and models available in the Console. The browser's file shelf changes with the adopted session in one transaction; if that write fails, adoption stops before replacing the current session. **Return to previous session** restores the earlier in-memory state and file shelf within that browser tab. The ZIP keeps its analysis trail even when a stopped run, incomplete outcome, or size limit prevents a clean replay from being included.

The replay feature remains in a draft branch while its state and browser behavior are verified. Verification leaves the active workspace alone until the user chooses the recreated session. It compares displayed result records, the model audit, the final dataset, and the visible session summary. It does not compare every intermediate dataset, macro, internal setting, or generated graph byte. The earlier session's in-memory undo lasts only while that browser tab remains open. If files change after adoption, Return asks before replacing them and directs the user to download a copy first. Exporting a project again captures the current Console session, so keep the original ZIP for its earlier replay. Engine versions, random draws, browser behavior, and source data can still affect reruns across releases.

## Nonlinear model inspection (draft candidate)

The Models drawer now reads stored `logit`, `probit`, and `poisson` fits on
their native coefficient scales: log odds, probit index, and log mean. It shows
the fit-time convergence status, iteration count, log likelihood, pseudo R²,
and number of complete-case rows removed by perfect prediction. A converged
fit receives a 95% interval computed from its stored covariance matrix and
the standard-normal reference. An intentionally stopped, unconverged fit
retains its provisional coefficients and standard errors, but the drawer
suppresses intervals and gives an explicit warning. The interval plot appears
only when the plotted fits share an outcome and coefficient scale; the
pairwise comparison names estimator and scale changes even when the term
names and sample overlap match. A `logistic` result is inspected on the
underlying log-odds coefficient scale, regardless of its exponentiated
printed table.

The focused fixture checks a one-row perfect-prediction exclusion, an
`iterate(1)` fit, normal-reference interval arithmetic to 1e-12, and
preservation after a later data edit. Desktop and mobile browser tests check
the visible warning, scale boundary, and accessibility. Existing runtime
fixtures compare supported estimator output with recorded reference results;
this audit fixture verifies presentation of those stored results, not every
nonlinear estimator, option, boundary case, or numerical path.

Supported `logit`, `probit`, and `poisson` fits now also retain outcome-scale
predictions and raw response residuals for up to 100,000 distinct fitted
source rows when every value is finite. The binary plots put fitted
probability on the horizontal axis and observed 0/1 minus that probability
on the vertical axis. The Poisson plot uses conditional mean count and
observed count minus that mean. These are neither Pearson nor deviance
residuals. The values remain attached to the fitted model after later data
edits, sorts, and drops; selected points resolve to a surviving current row
without using its current values to redraw the fit. Frequency weights retain
one point per distinct source row, without weight-sized dots. An
unconverged fit can show provisional predictions with a visible warning.
The 500-point display rule, 20 extreme residuals, full-data axes, and SVG
export follow the linear diagnostic path. A focused fixture compares three
predictions per estimator with independent R 4.6 `glm` results within 1e-7;
desktop and phone browser checks cover the visible labels and accessibility.
These plots show individual errors, not calibration, causal validity, or a
general diagnostic for every nonlinear model.

Their fit-time sample route now counts command selection, missing or zero
weights, missing cluster values, missing outcome or predictor values, and
perfect-prediction exclusions in the order the estimator applies them. Each
stage can page through original observation numbers, with a link to the
current row only if it still exists. A binary fit retains the recoded 0/1
outcome actually used; Poisson retains the count. Realized input weights are
stored before any estimator scaling. Pairwise comparisons can therefore
identify changed fitted outcomes and input weights on shared source rows.
Reported N can exceed the distinct source-row count under frequency weights.
The fixture covers all five exclusion stages, logit, probit, Poisson,
frequency weights, later sorting and edits, and a dropped source row.
The browser check exercises the visible route and observation drilldown on
desktop and mobile. A converged optimizer still does not prove the model
or covariance assumptions are appropriate. The route begins with rows
already in memory at fit; it does not reconstruct earlier cleaning.

## Frequency-weighted nonlinear inference (draft candidate)

The robust covariance for `logit`, `probit`, and `poisson` uses the sum of
frequency weights in its finite-sample correction. The meat counts each
source row's score once per represented observation without allocating an
expanded dataset. A new reference fixture compares coefficients and robust
standard errors against independently expanded R likelihood fits with an
observed-information sandwich. It also compares every covariance element
against an expanded fit in the Console runtime. All three cases agree within
the fixture's stated tolerance; an additional 60-billion-observation count
probe checks the algebraic covariance scaling without expanding those rows.
The R calculation and input data are reproducible with
`Rscript tests/reference/nonlinear-fweight.R` (`numDeriv` required). Its
numerical Hessian sets the reference tolerance; this check does not establish
all weighting designs, clustered inference, or convergence at extreme weights.

## Fit-time sample overlap view (draft candidate)

The Models comparison uses the stored source-row identities from each fit to
show rows unique to the first model, rows shared by both, and rows unique to
the second. The proportional bar and its exact numeric legend count distinct
source rows in the union. They do not represent reported N when frequency
weights are used, or the magnitude of any model weight. The patterned
categories remain distinguishable without color. Choosing either unique-row
category opens the corresponding fit-time observations and exclusion reasons;
the shared category makes no row-drilldown claim. The view follows the selected
pair when models are switched and does not borrow the current dataset. When
fit-time identities are unavailable or counts are invalid, it shows an
explicit limitation instead of a zero-overlap bar. Browser checks cover
partial overlap, zero shared rows, pair switching, row drill-down, phone
layout, and an accessibility scan. These checks do not establish that a
sample difference caused a coefficient difference.

When at least two fits are available, a direct button at the top of Models
opens the pairwise comparison and moves keyboard focus to its heading. The
sample-overlap chart and changed-assumption summary appear before the detailed
specification cards, so a phone user sees the sample evidence before scrolling
through both models. A text badge distinguishes different fitted rows, the
same fitted rows, and unavailable overlap; color is supplementary.

## Focused model comparison (draft candidate)

A practitioner with several stored fits can choose any two in the Console's
Models drawer. The selected view brings each fit's command, source-row count,
reported N, covariance, reference distribution, weights, and available fit
measures beside the pair's sample overlap and changed-assumption summary.
When more than three fits are visible, the table and interval plot initially
focus on the latest two. The user can return to all models, inspect every
specification, or open the full pairwise record. The JSON download keeps the
selected models' fit-time coefficients, sample routes, diagnostics, and pair
comparison after later data edits. It is a summary; the project ZIP remains
the way to carry data, scripts, and software version for a clean rerun.

The pair view now leads with a five-part change map: sample, outcome, design,
weights, and inference. Each part names a detected difference, a recorded
match, or missing evidence, with text as well as color. The full exclusion
and assumption narrative remains available under “Full comparison record.”
The map reads the same fit-time pair and model records as the narrative and
JSON; it does not recompute an estimator or infer a causal effect from a
matched label. A matching predictor fingerprint can collide, and individual
coefficient intervals are not intervals for the difference between fits.
With one fit, the coefficient table now precedes its detailed card so the
default model's three terms remain in the first phone inspection view.
The browser checks cover partial and zero overlap, pair switching, the
expanded narrative, phone layout, and accessibility. The regression lab's
small descriptive labels now use the shared muted text role with sufficient
contrast. The presentation is a draft candidate, not a demonstrated
improvement from user observation.

When the two fits use different source rows, the pairwise summary now reads
the other fit's recorded exclusion mask for each row used only by the first.
It separates command restrictions, missing panel or absorbed IDs, missing
cluster values, unusable weights, incomplete model variables, and perfect
prediction where the estimator records those stages. A row from a separate
dataset is labeled as absent from the other fit's source data, rather than
assigned a missing-value reason. Counts refer to fit-time observation
identities, so later sorting, editing, and dropping do not rewrite them. The
selected-pair JSON contains the same breakdown. Focused regression and panel
fixtures, plus desktop and phone Console checks, verify the displayed and
exported reasons. The counts describe the first recorded exclusion stage.
They cannot explain why a variable is missing or establish causal
identification. If a fit has no valid recorded route, the summary reports
that its reasons are unavailable.

The selected pair also offers an observation drill-down for rows used by only
one fit. It pages through those rows in the first fit's original order and
shows the other fit's recorded exclusion stage. The fit observation number
and reason remain fixed after sorting or dropping data; a current row number
appears only if that source observation still exists in memory. Opening it
shows current values, which may differ from fit-time values. The drill-down
keeps source identities inside the worker and transfers at most 50 rows per
request. It does not export row-level identities in the comparison summary.

In one Node 24 local probe of this reason path, 20 regressions on 160,000
source rows produced 190 comparisons with 8,000 rows unique to each fit.
Fitting and building the first audit together took 8.4 seconds; a cached
refresh took 4.9 ms. Process RSS at the end was 662 MB, with 168 MB reported
as array buffers. These are one-point measurements on this Mac, not peak
memory, browser latency, or a guarantee for smaller devices.

The audit gives an unstored current fit a distinct display name when a stored
fit is named `Current`. This prevents the comparison controls and exported
record from silently treating two different fits as one. The interface has a
bounded visible model history, and fingerprint agreement cannot establish
identical predictor values because hashes can collide. Individual 95%
intervals do not give an interval for a difference between estimates. The
browser check exercises four fits, pair selection, all-model access, JSON
content, a later data edit, phone layout, and accessibility; the naming
regression check runs against the Console session. Numerical estimator
verification remains in the estimator-specific reference fixtures.

## Portable fit-time model audit (draft candidate)

Project ZIPs include `session/model-audit.json` when at least one fit is
available. The record carries the fit-time coefficients, sample route,
covariance and weighting choices, warnings, and pair comparisons shown in the
Models drawer. It omits `sampleMarkerChanged`, which describes the dataset at
export time rather than the fit. Opening a ZIP shows the saved record in a
read-only panel; it does not install saved fits in the interpreter. A verified
clean rerun is still required to recreate live estimates. Older ZIPs without
this optional file reopen normally. The export/reopen unit check and
desktop/mobile browser workflow cover the snapshot and its distinct state.
