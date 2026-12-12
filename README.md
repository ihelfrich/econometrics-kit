# Econometrics Kit

An interactive econometrics learning space for students at different levels. Start with a guided lesson, bring a research question, or open a dataset and see how each command changes the evidence. The Kit pairs a focused command workspace with practice lessons, visual labs, and reusable analysis scripts.

## Learning paths

- **Practice (`Learn/`)**: 19 lessons and 86 checked exercises across a beginner path, data/do-files, model specification and independent practice. Two-stage hints, numerical responses, specific feedback and deliberately flawed drafts support work beyond copying an example. Group preparation connects attached means, contributing observations, common samples and changes in observational unit. Open practice includes three synthetic datasets and local CSV/TSV imports with a typed preview, editable names, explicit missing-value decisions and retained original source.
- **Analysis-script builder (`ScriptLibrary/builder.html`)**: five stages connect project paths, data import, ordered preparation, analysis, and output. Beginner, intermediate, and advanced views expose eight analysis families and nine preparation operations. Generated code stays visible and editable; macOS and Windows path guidance, downloadable scripts, and workspace backups are included. Complete exports support a full desktop setup, including commands beyond the workspace.
- **Analysis labs (`Labs/`)**: the landing page lists the five labs with what each takes as input, how long it takes and what to do first. Regression and adjustment (`Labs/Regression/`, moved from `Labs/`) connects a seeded population to raw/partial-regression plots, an exact omitted-variable decomposition, influence diagnostics and one-observation sensitivity. The inference lab (`Labs/Inference/`) compares conventional, HC1 and one-way clustered intervals, runs up to 2,000 repeated samples in a cancelable background worker, reports Monte Carlo uncertainty, and links individual intervals to their underlying samples. Export exact observations, completed repetition results and installed reference runtime analysis/simulation do-files. The data lab (`Labs/Data/`) traces rows and cells through merges and reshapes, with key audits, sample-retention rules, conflicting-value decisions, source tracing and exact project exports. Three guided investigations add 17 tasks with configuration, source-inspection and interpretation checks.
- **Instrumental variables (`Labs/IV/`)**: linked first-stage, reduced-form, and structural plots; conventional and HC1 2SLS covariance; weak and invalid instruments; analytic Anderson–Rubin confidence sets, including disconnected and unbounded sets; and three saved investigations with 16 tasks and exact-data exports. The lab runs locally and supports offline use after the app is cached. It does not add `ivregress` to the Practice workspace.
- **Panel project (`Labs/Project/`)**: twelve guided steps take a merged firm-year file to a table of five models: lags under `xtset`, one clearly defined sample, winsorizing by hand, clustered regression, firm fixed effects with `areg`, Poisson with zero outcomes, `estimates table`, logit, and `margins`. Each step has a scaffold, three graded hints, a worked version, and checks that read the session—missing patterns, samples, estimators, and options—instead of comparing numbers. It runs in the Console workspace with a fixed-seed simulated panel or a locally read `.dta` or `.csv` file, then exports the commands and the exact CSV that the lab used. A file without `fiscal_ye` or `datadate` gets the robustness step without its date screen. `regexm()` follows the documented version setting for patterns.
- **Applied lessons (`ZeroToHero/`)**: longer worked examples, constructed business datasets, and two downloadable analysis projects.
- **Method comparison (`MethodLab/`)**: compare outcome models, proposed research designs, and inference assumptions across 200 setups. Linear probability, logit, count, fraction, survival, panel, IV, and simple DID specifications retain their conditions and limits. Choices travel in the page address, and text exports preserve qualifications. Printable guides share the same source. Templates require a full desktop setup and do not fit a model in the workspace.
- **Worked examples (`CodeLibrary/`)**: read seven analysis scripts by section, find commands, and bookmark source lines before downloading. The panel sequence adds eight interpretation checks and matching reference estimates, with explicit within/between, covariance, and dynamic-panel conditions. Previously opened files remain readable offline. Run the complete programs in a full desktop setup.
- **Reference**: concepts, short command templates, and desktop comparison simulations. Advanced materials remain accessible.
- **Saved work (`Workspace/`)**: local progress, notes, script plans, and command-history backups. No account or server is required. Backups move work between browsers, including lab investigation completion; no automatic synchronization occurs.

The command workspace implements a documented **subset** of the full desktop environment. It supports data inspection, transformations, missing-value conditions, temporary samples with preserve/restore, frequency tables, graphs, OLS, and HC1 robust inference. Regression accepts `i.` and `c.`, `#` and `##`, reference categories, and grouped terms; interactions and polynomial terms can also use explicitly generated columns. Unsupported commands stop with an explanation. Local macros, foreach lists, integer forvalues ranges, and nested if/else blocks run in the workspace. Use a full desktop setup for global macros, user-defined programs, arbitrary files, time-series operators, panel estimators, and other advanced analysis. Merge and reshape run in the separate synthetic-data lab; they are not commands in the Practice workspace. See [the numerical contract](docs/numerical-contract.md).

Imports stay in the browser. UTF-8 CSV, TSV and semicolon-delimited files are bounded at 1 MB, 5,000 observations, 50 columns and 100,000 cells; the library retains up to three sources totaling 1.5 MB. Leading-zero identifiers remain text by default. Invalid numeric conversions block import. Project exports include the used original sources, decisions, normalized starting CSVs, commands and current data; unrelated imported sources are excluded. Workspace backups include the entire local library. Internal storage schema v3 migrates existing v2 work under the same storage key.

Transformations enforce text-growth limits as well as row and column limits. Oversized values fail without changing the data. Undo and displayed results use bounded retention; long changed-value previews are identified as shortened. Older saved work that cannot replay under the current bounds remains preserved for backup. The [numerical contract](docs/numerical-contract.md) specifies these limits.

Open practice supports group and row statistics with `egen`, and changes in observational unit with `collapse`. Results show each statistic's nonmissing sample and let students inspect source observations recorded when the command ran. `preserve`, `restore` and Undo recover individual-level data; grouping, casewise deletion and missing-total decisions are explicit. Command help lists the supported grammar. Twenty-five native cases in `tools/check-grouped-native.mjs` check values and missingness; browser cases cover inspection, snapshots, reload, restore, keyboard access and exports.

The programming lesson teaches six connected tasks with actual substitutions visible in Results. Local scopes last for one Run action; run definitions and uses together. Cursor execution selects an entire enclosing block. Errors retain source positions and prior successful changes. Project ZIPs preserve the original editor program as `editor-draft.do`, while `analysis.do` contains the expanded execution history, including captured failures needed to reproduce `_rc`. Fourteen constructed programming cases agree with the installed native executable; one empty-sample behavior is retained as an explicit boundary, not adopted as a specification. See [browser runtime development](docs/browser-runtime-plan.md).

`capture` (`cap`), `quietly` (`qui`) and `noisily` (`noi`) work on individual commands and brace blocks. `_rc`, `confirm variable`, `confirm numeric variable`, `confirm string variable` and `confirm new variable` support checks before a step runs. `error` raises a return code; `exit` ends the current Run while retaining data. History records suppressed output and captured failures. A prefixed block is saved and undone as one action. Thirty-nine installed-native cases check return codes, data, visible output and saved replay. Browser limits, Stop and malformed structural input still end execution.

The command editor supports Command+/ on Mac and Ctrl+/ on Windows/Linux to comment or uncomment the current line or selected lines. Each comment action has its own text-undo step. The adjacent keyboard reference covers running a selection or the full editor, find/replace, indentation, moving/duplicating lines and leaving the editor with Tab. Shortcuts apply only while the editor has focus. Text undo is separate from the workspace's data Undo button. The capability notes distinguish browser graphs and local macros from unsupported global macros, machine-learning commands, native `.dta` files and stored estimation sets.

## Local development

Use a current Node installation; this candidate was checked with Node 24.20.0.

```sh
npm ci
npm run build
npm run dev
```

Open `http://127.0.0.1:4173/`. Use an HTTP server: opening HTML through `file://` does not support fetched lessons or offline registration.

Author JavaScript in `src/`; `npm run build` creates the checked-in bundles, generates the method-reference do-files and copies local vendor assets. Teaching content remains in the section `content/` directories. After changing titles or lesson metadata, refresh the search index with `uv run --no-project python tools/build_site_index.py` (standard library only).

## Verification

```sh
npm test                 # engine, numerical references and persistence
npm run test:browser     # desktop and mobile workflows
npm run test:deployment  # project paths, cache isolation and screenshots
npm run check:links
npm run format:check
npm audit
```

Browser checks use installed Google Chrome through Playwright. The deployment check accepts `BROWSER_CHANNEL` for a different installed Chromium channel. `npm run check` builds and runs the engine, link, browser and deployment checks.

Independent numerical fixtures come from R `lm`/`sandwich` and a separately installed desktop reference environment. See `tools/reference.R` and the reference scripts in `tools/`. The regression lab adds `tools/prepare-lab-reference.mjs`, `tools/lab-reference.R` and `tools/check-lab-native.mjs`; the native lab check explicitly substitutes double-precision input for Java-dependent CSV import. Library checks run scripts in disposable folders, record return codes, and keep license-bearing logs outside the repository. The runners never install packages or change global configuration.

`tools/check-curriculum-native.mjs` checks every canonical lesson, its numerical answers and final data in installed reference runtime. `tools/check-preserve-native.mjs` checks preservation errors, restoration options and recovery of order/labels. Browser Run actions retain a persistent interactive preservation scope; the native scope distinction and export behavior are documented in the workspace.

`tools/csv-reference.py` creates 30 synthetic delimited-text fixtures using Python's independent standard-library CSV writer and reader. Import checks cover malformed records, quoted newlines, byte-preserving source export, conversion decisions, bounded storage, keyboard controls and browser recovery. Native `import delimited` remains unverified because of the installed Java limitation.

`tools/inference-reference.R` independently checks five inference samples using R `lm` and `sandwich`, including few groups and nondefault confidence levels. `tools/check-inference-native.mjs` checks all three covariance methods in installed reference runtime and runs three native simulation workflows directly. Sample-import checks substitute native input; the self-generating simulation do-files need no such substitution. Simulations retain double-precision output and specify statistical software's `mt64` generator; their draws differ from the browser stream.

`tools/check-data-native.mjs` executes 32 merge/reshape cases against the installed desktop reference environment, comparing rows, missingness, and failure codes. Only CSV import is substituted with explicit data setup. The cases include missing, composite, and string keys, empty retained samples, overlap rules, and both reshape directions. Browser checks cover source tracing, keyboard navigation, invalid-to-valid recovery, exports, hidden controls, contrast, and mobile overflow. Investigation targets reuse these reference fixtures; numeric answers are checked against verified source or result tables. The workspace preserves existing student progress and versioned backups.

[The red-team report](docs/red-team-review.md) records reproduced defects, corrections and limits. [Verification receipts](docs/verification/) include native execution, dependency audit, deployment checks and screenshots. Passing these checks does not establish full statistical software equivalence or replace classroom testing.

`tools/check-method-native.mjs` executes generated method templates and every printable reference topic in installed reference runtime. Its 78 cases check supported syntax, populated estimates, finite covariance and preservation of existing data by the reference guides. They do not validate identifying assumptions or empirical suitability. [Method comparison maintenance](docs/method-comparison.md) describes the canonical source and the separation between model, design and inference.

## Static hosting

The integrated destination is `https://ihelfrich.github.io/learn/econometrics-kit/`. `npm run package:site` produces the static student-facing package that the main website builds from a pinned commit. Local development supports the repository root. Earlier project-page addresses forward to matching destinations while retaining queries, fragments, and saved student work. See [website integration](docs/site-integration.md) for navigation, storage compatibility, performance measurements and the remaining publication checks. The canonical website route was published on 5 November 2026 UTC. Public browser checks are recorded in `docs/verification/public-site.json`; the broader overhaul continues.

Vendor notices are retained under `assets/vendor/`. The application contains no telemetry or remote execution service. New practice data are explicitly synthetic; the older business datasets are constructed teaching examples, not verified business records.

Practice runs and saved-history restoration use a cancelable browser worker. If a worker cannot start or load, the same interpreter runs on the page and yields between commands. Stop discards the pending run; an individual command cannot be interrupted midway in the fallback. Both modes retain the existing data until a completed run is accepted.
