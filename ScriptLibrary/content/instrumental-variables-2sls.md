## Overview
Estimate a 2SLS model and assess instrument strength.

## When to use
Use when a relevant instrument plausibly satisfies conditional exogeneity and exclusion. The example uses competitor_price only for illustration; it may affect sales directly and is not automatically a valid instrument.

## Inputs
Outcome, endogenous variable, instrument, controls.

## Outputs
2SLS estimates and diagnostic tests.

## Options
- Use ivregress 2sls in Stata.
- Inspect first-stage diagnostics; weak-instrument thresholds depend on the model and covariance estimator.
- Overidentification tests require more excluded instruments than endogenous regressors; they do not prove validity.

## Script
```do
* Instrumental variables (2SLS)

* y = outcome, x = endogenous, z = instrument
ivregress 2sls sales (price = competitor_price) foot_traffic labor_hours

* First-stage diagnostics
estat firststage

* Overidentification test (requires extra instruments)
* estat overid
```

## Related concepts
- ols-robust-diagnostics
- difference-in-differences
