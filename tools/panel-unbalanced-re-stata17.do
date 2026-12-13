* Run from the repository root with Stata MP under version 17.
* Regenerates tests/fixtures/panel-unbalanced-re-stata17.csv.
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
quietly xtreg y x, re
predict double xbhat, xb
predict double uhat, u
predict double ehat, e
predict double uehat, ue
predict double xbuhat, xbu
predict double stdphat, stdp
display "REFERENCE_B " %20.15g _b[x]
display "REFERENCE_CONS " %20.15g _b[_cons]
display "REFERENCE_SIGMA_U " %20.15g e(sigma_u)
display "REFERENCE_SIGMA_E " %20.15g e(sigma_e)
display "REFERENCE_N " e(N)
export delimited id t x y xbhat uhat ehat uehat xbuhat stdphat using "tests/fixtures/panel-unbalanced-re-stata17.csv", replace
