# Run with Rscript tests/reference/nonlinear-fweight.R. This is an independent
# reference for runtime-nonlinear-fweight-reference.test.mjs; npm test does not
# require R. The rows are deliberately expanded so each frequency has its own
# likelihood score. The Hessian is numerical, using numDeriv's Richardson rule.
suppressPackageStartupMessages(library(numDeriv))

i <- seq_len(24)
source <- data.frame(
  x = (i - 12) / 6,
  y = as.integer((i * 7 + floor(i / 3)) %% 5 < 2),
  c = (i * 3 + floor(i / 4)) %% 5,
  w = 1 + i %% 4
)
data <- source[rep(seq_len(nrow(source)), source$w), , drop = FALSE]
X <- cbind(data$x, 1)

for (kind in c("logit", "probit", "poisson")) {
  fit <- if (kind == "poisson") {
    glm(c ~ x, data = data, family = poisson())
  } else {
    glm(
      y ~ x,
      data = data,
      family = binomial(link = kind),
      control = glm.control(epsilon = 1e-13, maxit = 100)
    )
  }
  b <- rev(coef(fit))
  negative_log_likelihood <- switch(
    kind,
    logit = function(q) {
      eta <- drop(X %*% q)
      -sum(data$y * plogis(eta, log.p = TRUE) +
        (1 - data$y) * plogis(-eta, log.p = TRUE))
    },
    probit = function(q) {
      eta <- drop(X %*% q)
      -sum(ifelse(
        data$y == 1,
        pnorm(eta, log.p = TRUE),
        pnorm(eta, lower.tail = FALSE, log.p = TRUE)
      ))
    },
    poisson = function(q) {
      eta <- drop(X %*% q)
      -sum(dpois(data$c, exp(eta), log = TRUE))
    }
  )
  b <- nlminb(
    b,
    negative_log_likelihood,
    control = list(eval.max = 1000, iter.max = 1000, rel.tol = 1e-14, x.tol = 1e-14)
  )$par
  eta <- drop(X %*% b)
  score <- switch(
    kind,
    logit = data$y - plogis(eta),
    probit = {
      p <- pnorm(eta)
      dnorm(eta) * (data$y - p) / (p * (1 - p))
    },
    poisson = data$c - exp(eta)
  )
  H <- hessian(negative_log_likelihood, b)
  meat <- crossprod(X * score)
  V <- solve(H) %*% meat %*% solve(H) * nrow(data) / (nrow(data) - 1)
  cat(kind, "N", nrow(data), "b", format(b, digits = 17),
      "se", format(sqrt(diag(V)), digits = 17), "\n")
}
