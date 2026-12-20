# The Path: a teaching structure for the Kit

This plan joins the Kit's lessons, labs, Console problems and reference pages into one sequence. A learner who has finished an introductory statistics course should be able to follow it to first-year graduate econometrics. It also lets someone at any level enter where their difficulty is. It was written in December 2026 from four sources: the difficulties seen across a year of one-to-one econometrics teaching (anonymised here), the author's own notes and handbook drafts, an audit of what the Kit already teaches, and the interactive figures of the textbook *View from Somewhere*.

## What the evidence says learners need

Students in tutoring were rarely stopped by arithmetic. They were stopped by choosing the tool, and by keeping track of what a number means once a few lines of work separate it from the question. The same difficulties recurred across courses and levels:

- standard deviation against standard error, and z against t;
- a paired against an independent comparison, and the degrees of freedom that follow;
- an intercept read as a finding when zero lies outside the data;
- a log outcome against a level outcome, and percent against percentage points;
- odds against probability after a logit, and why a marginal effect depends on where it is evaluated;
- the reference category of a set of dummies;
- endogeneity, multicollinearity and reverse causality treated as interchangeable words;
- the sign of an omitted-variable bias, argued from algebra the student could not connect to the data;
- writing a difference-in-differences or discontinuity design as a regression before interpreting it;
- fixed against random effects;
- broken scripts: a wrong path, a merge on a duplicated key, a missing-value code read as a number.

Three habits helped. Students did better when asked to predict before seeing output. They did better with contrast sets, where similar items needed different tools. And they did better when they did a second problem alone straight after a worked one.

## The organising contract

Every unit, problem and figure answers the same seven questions, in this order: the question, the estimand, the source of variation, the model, the evidence, the uncertainty, and the claim the evidence licenses. A problem ends with a licensed claim, not with a number. Sample accounting comes with every estimate: a coefficient is not read until its N, and the rule that produced it, are known.

## Stages

Each stage has the same five kinds of material:

- a short orientation that states the contract for the stage;
- one or more interactive figures, each opening on a fixed seeded draw so the prose can quote its numbers, with a prediction asked before anything moves;
- drills: randomized items in contrast sets, scored at once, and interleaved across stages on request;
- Console problems, where checks run against the learner's own session and parts ask for a prediction before the run;
- a capstone investigation that ends in a written, licensed claim.

| Stage | Title | Core ideas |
| --- | --- | --- |
| 0 | Questions and records | prediction, description and intervention; two explanations that leave the same records; measurement and missing codes; sample accounting |
| 1 | Variation and uncertainty | sampling distributions; standard deviation and standard error; confidence intervals; z and t; paired and independent tests; power; design effects and detectable effects in clustered trials; many outcomes: Bonferroni, Holm and summary indices |
| 2 | Regression as a comparison | least squares; reading output; the useful range of a line; leverage and influence; holding constant as Frisch–Waugh–Lovell |
| 3 | Specification and interpretation | logs and levels; dummies and reference categories; interactions; percent and percentage points; odds, probabilities and marginal effects |
| 4 | What holding constant cannot do | omitted-variable bias and its sign; endogeneity, multicollinearity and reverse causality; measurement error and attenuation; the unit of dependence: robust, clustered and bootstrap errors; good and bad controls: confounders, mediators and colliders; sampling weights and survey design |
| 5 | Research designs | randomized experiments; matching and weighting; difference-in-differences and event studies; regression discontinuity; instruments and weak instruments; panel fixed and random effects; attrition and bounds; staggered adoption; inference with few treated units; costs per outcome |
| 6 | Time and dependence | stationarity; autocorrelation; unit roots and spurious regression; forecasting under a chronological split |
| 7 | Theory by simulation | consistency and the central limit theorem; the delta method; maximum likelihood; the bootstrap and its resampling unit; coverage |

Stages 0 to 4 serve an undergraduate or a policy master's student. The policy-evaluation problem set and the drills on clustered power, many tests, controls and weights are placed in stages 1, 4 and 5 for that reader. Stages 5 and 6 serve applied master's work. Stage 7 and the graduate questions in each stage serve first-year PhD and qualifier preparation. The three levels sit on one path, not in three separate courses.

## Interactive figures

The figures borrow the textbook's interaction patterns:

- sliders with a live readout and a verdict sentence;
- draggable points mirrored by keys;
- numbers in a worked formula that can be scrubbed;
- a fixed seeded draw beside a new draw;
- long simulations run in chunks, with a running Monte Carlo error;
- captions bound to the figure's state.

One pattern is new to the Kit, predict-then-reveal: the learner commits to a guess before the figure moves or the Console runs.

| Figure | Stage | What the learner does |
| --- | --- | --- |
| `sampling-se` | 1 | draws samples, watches the spread of the mean shrink with n, and separates the SD of the data from the SE of the mean |
| `ci-coverage` | 1, 4, 7 | runs thousands of intervals in chunks; coverage with the right and the wrong unit of dependence |
| `scrub-t` | 1 | scrubs the estimate, SE, n and level in a worked t statistic and interval |
| `leverage-drag` | 2 | drags a point; slope, leverage and Cook's distance update; a faint line shows the fit without it |
| `fwl-panels` | 2, 4 | three linked panels showing that the multiple-regression slope is the residual-on-residual slope |
| `ovb-sliders` | 4 | sets the confounder's effect and its correlation with x; predicts the sign of the bias, then sees it |
| `attenuation` | 4 | adds measurement noise to x and watches the slope shrink toward zero |
| `logit-curve` | 3 | moves along a logit curve; odds, probability and the marginal effect at that point |
| `did-rd-pictures` | 5 | the regression behind difference-in-differences and a discontinuity, drawn and toggled |
| `weak-iv` | 5 | sets first-stage strength; a chunked Monte Carlo of 2SLS shows bias toward OLS and heavy tails |

## Drills

Drills are generated items, so a learner can repeat one without memorising it. A drill set is a list of generators, each producing a prompt, an answer and feedback for common wrong answers from a seeded random stream. Contrast sets put look-alike items next to each other: SD or SE; z or t; paired or independent; log or level; odds or probability; which threat is this, endogeneity, multicollinearity or reverse causality; which design fits this setting. An interleaved mode mixes stages the learner has opened.

## Console problems

The problem format gains a prediction step. Before running a part, the learner commits to a direction or a value. After the checks pass, the panel shows the prediction beside what the data say. New sets target the difficulties above:

- foundations (sampling and tests in the Console);
- interpretation;
- identification under known truth (simulated data, where the true parameter is set by the learner's own `generate` lines);
- debugging (starter do-files with a planted fault);
- simulation-based theory;
- capstones that end in a licensed claim.

## What the runtime limits

Checks compare the learner's session with a fresh run of the worked solution in the same interpreter. A problem can use only what the runtime supports. A runtime bug would pass both sides silently, so problems avoid commands known to be wrong. They lean on simulation with `set seed`, `set obs`, `rnormal()`, `simulate` and `bootstrap`, which the runtime supports.
