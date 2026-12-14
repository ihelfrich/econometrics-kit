# Data and Inference lab Console handoffs

The Data and Inference labs each have a direct **Open in Console** action and a portable **Download Console project** action. The new tab receives a project through a short-lived, same-origin browser transfer. Console opens the data and script for review; running the script is the learner's choice. The lab remains open with its controls intact. The ZIP uses Console's native project format and can be reopened later.

## Data lab

Transfer is available only after a successful merge or reshape. The project contains the exact source CSVs, the displayed result CSV, the selected operation and settings, the executable `analysis.do`, and the current investigation record when present. A failed operation disables both actions and keeps its source tables for correction. Console runs the same import, merge or reshape, and result export. The generated `native-result.csv` may order rows differently and shows `_merge` value labels where the lab's result CSV stores numeric codes; compare rows by source keys and underlying values. The project does not transfer an in-memory result object or claim that a matching key proves real-world identity.

## Inference lab

Transfer contains the exact selected synthetic sample as double-precision CSV, generator settings, sample number, and an executable script. The script imports that sample and fits conventional OLS, HC1 robust, and one-way CR1 clustered covariance, with the selected confidence level and null comparison. The repeated-sample simulation and any stored repetition records remain in the visual lab's separate **Export experiment** ZIP. The browser and a separate runtime can generate different samples from the same numeric seed; the transferred CSV, rather than the seed, fixes the observations analyzed in Console. Robust and clustered covariance do not correct confounding, and CR1 with few clusters can have poor coverage.

## Availability and checks

Both labs load their project builders only when a transfer or download is requested. The service worker caches those modules after their first online use; the initial offline visit can use the lab's visual controls but cannot yet create a Console project. A project made while online remains downloadable from that cached lab in later offline visits. Console itself is part of the existing offline application package.

`tests/lab-console-bridge.test.mjs` reopens the project ZIPs, runs the scripts in Console, compares every successful Data reference case's exported rows with the displayed result, and checks all three Inference covariance estimates against the visual lab's formulas. `tests/browser/data-inference-console-handoff.spec.js` checks the handoff, script execution, state preservation, failure gating, and WCAG automated scan on desktop and phone. These checks establish numerical and interface agreement for supported cases, not classroom effectiveness.
