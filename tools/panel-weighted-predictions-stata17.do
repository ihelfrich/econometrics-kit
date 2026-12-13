* Run from the repository root with Stata MP under version 17.
* Regenerates tests/fixtures/panel-weighted-predictions-stata17.csv.
version 17
clear all
set more off
set obs 20
generate id = ceil(_n/5)
generate t = mod(_n-1, 5) + 1
generate double x = t + sin(_n/3)
generate double y = 1 + 0.7*x + id/4 + cos(2*_n)
generate double w = 1 + mod(id, 3)
xtset id t
quietly xtreg y x [aw=w], fe
predict double xbhat, xb
predict double uhat, u
predict double ehat, e
predict double xbuhat, xbu
display "REFERENCE_B " %20.15g _b[x]
display "REFERENCE_CONS " %20.15g _b[_cons]
display "REFERENCE_N " e(N)
export delimited id t x y w xbhat uhat ehat xbuhat using "tests/fixtures/panel-weighted-predictions-stata17.csv", replace
