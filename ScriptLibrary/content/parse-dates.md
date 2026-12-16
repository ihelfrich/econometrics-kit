## Overview
Convert date strings to Stata date values and apply display formats.

## When to use
Prepare time variables for panel or time-series models.

## Inputs
String date variables.

## Outputs
Numeric Stata date variables with display formats.

## Options
- Use date() for YMD strings.
- Use daily() for custom formats.
- Use monthly() or quarterly() for period dates.

## Script
```do
* Parse dates

* Example: YYYY-MM-DD
* gen date_s = date(date_string, "YMD")
* format date_s %td

* Example: MM/DD/YYYY
* gen date_mdy = daily(date_string, "MDY")
* format date_mdy %td

* Example: monthly periods
* gen month = monthly(month_string, "YM")
* format month %tm
```

## Related concepts
- panel-setup
- reshape-wide-long
