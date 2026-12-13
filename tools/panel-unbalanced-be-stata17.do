version 17
clear all
set more off
set obs 72
generate id = ceil(_n/6)
generate t = mod(_n-1, 6) + 1
generate double x = .4*t + sin(_n/3) + id/10
generate double y = 1 + .8*x + .5*id + .5*cos(2*_n)
drop if (id == 3 & t >= 4) | (id == 8 & t == 2) | (id == 11 & t <= 2)
replace y = . if mod(_n, 11) == 0
xtset id t
quietly xtreg y x, be
display "REFERENCE_B " %20.15g _b[x]
display "REFERENCE_CONS " %20.15g _b[_cons]
display "REFERENCE_N " e(N)
capture noisily predict double xbhat, xb
display "RC_XB " _rc
capture noisily predict double uhat, u
display "RC_U " _rc
capture noisily predict double ehat, e
display "RC_E " _rc
capture noisily predict double uehat, ue
display "RC_UE " _rc
capture noisily predict double xbuhat, xbu
display "RC_XBU " _rc
capture noisily predict double stdphat, stdp
display "RC_STDP " _rc
capture noisily predict double stdfhat, stdf
display "RC_STDF " _rc
capture noisily predict double residualhat, residuals
display "RC_RESIDUALS " _rc
capture noisily predict double scorehat, score
display "RC_SCORE " _rc
export delimited using "tests/fixtures/panel-unbalanced-be-stata17.csv", replace
