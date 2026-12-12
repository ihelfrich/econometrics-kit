# Independent weighted within regression for the near-collinear Console case.
# Run: Rscript tests/fixtures/panel-near-collinear-reference.R
n <- 240
i <- seq_len(n)
id <- ceiling(i / 6)
t <- (i - 1) %% 6 + 1
x <- t + sin(i)
z <- x + 1e-5 * cos(2 * i)
y <- 1 + 0.5 * x - 0.3 * z + id / 5 + sin(3 * i)
w <- 1 + id %% 3
within <- function(v) v - ave(v, id, FUN = mean)
X <- cbind(within(x), within(z))
fit <- lm.wfit(X, within(y), w)
rss <- sum(w * fit$residuals^2)
se <- sqrt(diag(chol2inv(qr.R(fit$qr)) * rss / (n - length(unique(id)) - 2)))
cat(sprintf("x=%.17g z=%.17g rss=%.17g\n",
            fit$coefficients[1], fit$coefficients[2],
            rss))
cat(sprintf("se_x=%.17g se_z=%.17g\n", se[1], se[2]))
Q <- qr.Q(fit$qr)
inverseR <- backsolve(qr.R(fit$qr), diag(2))
scoreQ <- rowsum(Q * (sqrt(w) * fit$residuals), id)
influence <- t(inverseR %*% t(scoreQ))
clusters <- length(unique(id))
cluster_scale <- clusters / (clusters - 1) * (n - 1) / (n - 3)
cluster_se <- sqrt(diag(cluster_scale * crossprod(influence)))
cat(sprintf("cluster_se_x=%.17g cluster_se_z=%.17g\n",
            cluster_se[1], cluster_se[2]))
for (j in 1:2) {
  other <- 3 - j
  raw <- sum(w * X[, j]^2)
  conditional <- sum(w * lm.wfit(matrix(X[, other], ncol = 1), X[, j], w)$residuals^2)
  cat(sprintf("term%d rawRms=%.17g conditionalRms=%.17g share=%.17g\n",
              j, sqrt(raw / sum(w)), sqrt(conditional / sum(w)),
              conditional / raw))
}
