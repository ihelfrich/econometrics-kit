# Econometrics Kit visual system

The interface uses a high-contrast grayscale foundation with a limited color
overlay. The design takes a cue from [Stamen Toner's black-and-white map](https://stamen.com/work/maps-stamen-com/)
structure, where a color overlay becomes easy to see. It does not use Stamen
tiles, artwork, or branding. Dark navigation, clear rules, and restrained
surfaces organize dense empirical work. Vermilion identifies actions;
yellow marks progress, active navigation, and brief points of emphasis.
Deep cyan identifies model analysis and sample information without making the
whole interface blue. A small halftone field and print-offset edge on the home preview
add energy without competing with axes, labels, or results. Color should carry
a specific change in meaning or clearly frame a working surface.

Vermilion and cyan sit on opposing sides of the hue circle, so an action and
an analytical result remain distinct in a dense workspace. Yellow has much
higher apparent brightness and marks the current location or a brief cue.
The neutral base carries most of the screen; spreading all three accents
evenly would turn the interface into noise. Color is paired with words,
position, or shape when it signals state.

The shared UI tokens live in `assets/css/design-tokens.css`, imported by the
tool stylesheet (`learn.css`) and content-library stylesheet (`site.css`). The
mounted website mirrors the core values as `--p-kit-*` in its `src/styles/tokens.css`.

| Role                 | Token             | Color     | Use                                         |
| -------------------- | ----------------- | --------- | ------------------------------------------- |
| Main text and chrome | `--ink`           | `#192328` | Results, headings, navigation               |
| Secondary text       | `--muted`         | `#445258` | Descriptions and metadata                   |
| Work surface         | `--paper`         | `#e2e6e6` | Shared cool-neutral page background         |
| Quiet surface        | `--surface-muted` | `#d9e0e2` | Sidebars and supporting controls            |
| Primary action       | `--accent`        | `#b73720` | Links, selected controls, principal buttons |
| Strong action        | `--accent-dark`   | `#92270f` | Hover and pressed controls                  |
| Quiet action         | `--accent-soft`   | `#f8ded6` | Selected rows and restrained emphasis       |
| Brief highlight      | `--flash`         | `#f4d146` | Active navigation and the home headline     |
| Model analysis       | `--analysis`      | `#006f84` | Model state and sample records, with labels |
| Bright analysis edge | `--signal-cyan`   | `#00b4dc` | Small borders and markers only              |
| Boundary             | `--line`          | `#a5b1b4` | Dividers and input borders                  |
| Warning              | `--warning`       | `#80520b` | Actual cautions                             |
| Error                | `--red`           | `#a32927` | Failed operations and invalid input         |

At normal text size, white on vermilion has a contrast ratio of 5.86:1, white
on deep cyan 5.82:1, ink on yellow 10.71:1, and muted ink on paper 6.44:1.
The black-and-white base makes a small
amount of color more salient through simultaneous contrast. Keep all selection,
exclusion, warning, and comparison states identifiable with text, shape, or
position as well. The Night Results choice now uses a charcoal scheme with
yellow commands and light numeric text, and a
saved `classic` Results preference still opens as Night Results.

The Method Comparison page uses the same ink shell and four visible decision
roles. Its design board records an outcome, observation structure, proposed
design, and dependence choice as the user works. Yellow, deep cyan, vermilion,
and bright cyan separate those roles, while text names every selection. On
phones the board opens on request so the first input stays near the top of the
screen; its progress count remains visible. The board describes proposed
choices, and the comparison retains unresolved assumptions. It does not fit a
model or certify a causal design.

Console and lab headings share a charcoal, yellow, and vermilion rule with a
quiet observation-dot field, a white reading surface, and a hard yellow edge.
The Console route cards mark data in yellow, model evidence in cyan, and
project export in vermilion. The Home preview shows the change from 24 rows
in memory to 23 per variable in summaries or 22 complete plotted and fitted
observations. The count never treats a fitted association as an intervention.
On phones, separate 44 px buttons reveal earlier and later routes. Their
accessible labels stay fixed, while disabled states show when the row reaches
either end. Swiping and keyboard scrolling remain available.

The Console's first-run Results guide sits in the result surface, disappears
as soon as output arrives, and remains readable on a narrow screen. In the
panel project, a dark completed step, vermilion current-step ring, and yellow
data-source rule separate progress from selection. The top-right project
action exports the same portable ZIP as the lab's lower handoff section.
When a project opens in Console, a charcoal arrival panel names the imported
do-file and makes the next step explicit. A project without recorded replay
offers review, data inspection when data are in memory, and a deliberate run.
A project with recorded replay offers clean verification and treats saved
results as a read-only snapshot. On phones the panel moves into view after
data import, so the next action is not stranded above Results.

In Console Map, each card has an Inspect action. On a wide screen, its command,
path, and result-specific evidence appear beside the graph. On a phone, Inspect
opens the same evidence in a scrollable step sheet; Close or Escape returns to
the graph without changing its pan or zoom. Parent and child controls move
between steps inside the sheet. The fit panel shows the sample route, inference,
coefficient intervals, and a comparison when those records exist. Show in
do-file moves focus to the command generated by that step. Editing an
upstream step retires downstream fit evidence until the Map runs again. The
selected route marks its ancestor cards and connecting lines; unrelated branches
remain available for comparison. The desktop inspector scrolls within the Map
height, while the phone sheet retains its own scroll. A model opens with the
sample count and inference visible before its detail sections. The analytical
cyan sample meter measures rows used at fit; the exclusion audit opens on request
and contains the fit-time row-survival trace, so the same exclusion list is not
shown twice. The established ink, paper, vermilion, analytical cyan, and yellow
roles also govern this workspace. This follows the site's Toner-like grayscale
base: accents identify actions, analytical evidence, and the selected path.
The compact overview above the graph reproduces the actual branching layout,
shows the current viewport, and keeps the selected and running step visible as
the user pans or zooms. Its step buttons work by keyboard or touch; clicking
the empty overview pans the graph. The text summary states completed and failed
step counts. The larger Map and inspector remain the working surfaces. This
borrows STONKS's overview-to-detail navigation, Rill and Weave's close coupling
of current position and inspection, and Flubber's immediate response to a
manipulated control without importing their visual skins.

After a run, a data card reports its resulting row count when it loads data
or changes the count relative to its parent. A model card reports distinct
rows used at fit from that model's validated sample audit, with a small cyan
proportion bar. The overview button's accessible name carries the same count.
These are separate quantities: a model may use fewer rows than remain in
memory. Editing a step retires its count and downstream fit counts; reopening
requires a rerun. Guard commands do not replace the card's row count.
When a Map project ZIP is reopened, each completed model step can show its
fit-time summary from the export as a read-only snapshot. The warm highlight
and source version distinguish it from a result calculated in the current
session. A snapshot preserves the validated sample route, inference, warnings,
and up to 64 coefficient rows and 20 warnings, tied to the step's exact command. It does not
restore live estimates, exact row overlap, or observation diagnostics. Editing
the step or its ancestors removes the affected snapshot; running the Map
replaces snapshots with new results. Browser-only Map storage still keeps
steps, not these imported summaries. The project ZIP remains the durable copy.

The comparison shows exact shared and fit-specific source rows when fit-time
identities exist. For two unstored Map fits with supported sample routes, it
also lists up to 12 changed observations on each side and the other fit's
recorded reason for excluding each row. The list uses fit-time positions rather
than current browser row numbers,
and a row absent from the other fit's source data is labeled as such. These
details last for the current Map run; the session holds no more than 24 Map
sample snapshots, each of at most 100,000 source rows and 400,000 rows in
total. Counts can remain available when row detail is not.

The comparison panel puts each fit's estimator,
covariance, reference, weights, and shared fit measures beside paired
coefficient estimates and their reported intervals. Each term has its own
horizontal scale, including zero, so positions must not be compared across
terms. Circles mark the selected fit, diamonds mark the other fit, and the
numeric estimates and bounds remain in text. Choosing the other fit outlines
its Map card and names it in the overview, linking the comparison to its
source step. Exact row identity distinguishes
same-sample from changed-sample comparisons after a live run. Reopened ZIP
summaries show counts and coefficient intervals, but say explicitly that equal
counts do not establish the same observations.

For supported regression, panel, logit, probit, and Poisson fits, a Map fit
also keeps its own observation-level fitted values and residuals during that
run. Inspect opens a bounded plot whose axes use every fitted source row;
the plotted points are spread through fit order and include extreme residuals.
Touch or click a point, or use the left and right arrow keys, to read the
fit-time observed, fitted, and residual values. A changed observation in the
sample comparison can open its fit's plot directly, even if it was not in the
ordinary plotted subset. View current row resolves its identity against the
data now in memory and says when the row is gone; current values may differ.
The SVG can be downloaded. Map diagnostics share the same session limits as
the sample snapshots and are not included in the portable project ZIP. When
downloaded from Map, the ZIP now includes its linked steps and layout beside
the generated do-files. Opening the ZIP leaves the current browser Map alone;
Open saved Map loads those steps and keeps the previous Map available from More.
The reopened Map has no live results until it runs. A rerun recreates its
diagnostics; editing an upstream step retires them. The plotted
residual is an observation-level outcome difference, not a test of model
validity or causal identification.

The Project card states separately whether Map steps are saved in this browser.
When browser storage fails, it directs the user to download a Map project ZIP;
a previous Map kept only in the tab is described as available for this visit.
The ZIP preserves the Map definition and generated scripts but does not claim
to preserve live fit objects or point-level diagnostics. If a clean rerun plan
is included, it must be verified after opening.

For estimators with a fit-time exclusion mask, Map also draws a row-survival
trace. Each stage shows the number removed and the number remaining. Selecting
a stage lists up to the first 12 excluded observation numbers in fit-time
order. The worker checks those numbers against the fit's exclusion counts
before the next Map command runs, so a later model or sort does not relabel an
earlier fit. The trace contains observation numbers, not row values or current
data-browser locations. It lasts for the current Map run; reopening the page
requires a rerun to recover it. When a fit has no supported route or the row
snapshot fails, Map keeps the validated count route and says row numbers are
unavailable.

On phones the Kit brand and yellow section chooser share one compact header row.
The chooser opens a two-column overlay of direct destinations and carries any
page-level help or examples action, with dialog focus returning to that action.
At 360 px and below the mark remains visible while the full wordmark remains
the link's accessible name. The mounted website's host breadcrumb uses one
white row above it; it retains the direct Teaching link and puts the broader
site destinations in its own menu. This gives more of the first screen to the
editor, lesson, or lab without hiding navigation.

## Data graphics and observation inspection

Categorical statistical charts use six series colors: deep cyan (`#006f84`),
vermilion (`#b73720`), ink (`#192328`), ochre (`#8a5a1e`), vivid blue
(`#3d5fbe`), and coral rose (`#b44e67`). They are separate from the shell's action
color because a six-group graph cannot use one interface accent. The runtime
palette in `src/runtime/graph-palette.js` matches the `--series-*` tokens.
Explicit graph color names and options retain their established meanings.
Series require labels, legends, or accessible descriptions; hue alone cannot
carry statistical meaning.

The landing scatterplot intentionally uses dark marks and a vermilion selected
mark, like a color overlay on a monochrome base. A reader can select a
fictional observation by pointer, Enter, or Space. One Tab stop enters the
plot, and arrow keys move between observations. A live text line reports the
selected values. Transparent hit areas support touch; when areas overlap, the
pointer selects the nearest visible mark.

The Foundations entry uses the same ink-and-yellow shell as Home and Console.
Its first screen offers a guided lesson and a direct Console route. A white
workflow card shows the actual opening `study` commands, then places the
identification question beside the model step. The cyan question panel marks
analysis and uncertainty; vermilion remains the action color. Three route
cards lead to guided modules, the command workspace, and an applied project.
At narrow widths the cards stack, while the two primary actions remain visible
without using the section chooser.

The Script Builder follows the same roles. The active step uses yellow, the
code pane has an ink frame and cyan label, and errors use vermilion. Its
desktop path guidance is collapsed until requested; a direct Console jump
and a sticky phone switch make the working route easier to find. The Console
handoff carries the chosen data file and a separate script containing the
supported preparation and analysis commands. It removes desktop paths, logs,
and output commands and leaves the original desktop do-file in the Builder.
An edited script requires review and regeneration before handoff. These
differences are shown at the point of transfer rather than inferred from
color. The file chooser does not persist the selected file in the Builder
plan; a downloaded Console project is the portable copy.

Graphics in the Console keep honest scales, uncertainty, legends, and exported
colors. A later chart pass should evaluate line styles, symbol shapes, and
accessible descriptions for analyses with many groups. The visual shell alone
does not establish that every chart is distinguishable for every viewer.

Render Home, Practice, Console, and a lab at desktop and phone widths. Check
keyboard focus, reduced motion, horizontal overflow, and WCAG AA contrast in
the actual browser states. The stated ratios do not replace rendered checks.
