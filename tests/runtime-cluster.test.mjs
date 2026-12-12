// Robust and clustered standard errors against installed Stata, recorded by
// tools/check-cluster-native.mjs. A request the runtime does not act on has
// to stop: it once printed the conventional standard errors instead.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { Session } from "../src/runtime/session.js";
import { Dataset } from "../src/runtime/store.js";
import { isMissing } from "../src/runtime/values.js";
import { clusterData } from "../tools/check-cluster-native.mjs";

const { cases } = JSON.parse(
    fs.readFileSync(
      new URL("./fixtures/stata-runtime-cluster.json", import.meta.url),
    ),
  ),
  KEEP = /adjusted for|^\s+(x1|x2|_cons) \|/;

function session() {
  const s = new Session();
  s.data = Dataset.fromRows(clusterData());
  s.run("xtset firm year");
  return s;
}

test("clustered and robust standard errors match Stata", () => {
  assert.ok(cases.length >= 24);
  for (const recorded of cases) {
    const s = session(),
      run = s.run(recorded.command),
      // Likelihood estimators agree to the tolerance of the contract.
      tolerance = /^(logit|probit|poisson)/.test(recorded.command)
        ? 1e-5
        : 1e-9;
    assert.equal(run.rc, 0, recorded.command);
    recorded.V.forEach((row, i) =>
      row.forEach((value, j) => {
        const mine = s.estimates.V[i][j];
        assert.ok(
          Math.abs(mine - value) <= tolerance * Math.abs(value),
          `${recorded.command}: V[${i},${j}] ${mine} for ${value}`,
        );
      }),
    );
    const printed = run.output[0].lines.filter((line) => KEEP.test(line));
    if (tolerance === 1e-9)
      assert.deepEqual(printed, recorded.lines, recorded.command);
    else {
      // Printed digits of a likelihood fit may differ in the seventh.
      assert.equal(printed.length, recorded.lines.length, recorded.command);
      printed.forEach((line, k) => {
        const mine = line.split(/\s+/),
          theirs = recorded.lines[k].split(/\s+/);
        assert.equal(mine.length, theirs.length, line);
        mine.forEach((word, w) => {
          const a = Number(word),
            b = Number(theirs[w]);
          if (Number.isNaN(a) || Number.isNaN(b)) assert.equal(word, theirs[w]);
          else
            assert.ok(Math.abs(a - b) <= 2e-6 * Math.abs(b) + 1e-9, `${line}`);
        });
      });
    }
    assert.equal(s.results.e.vce, recorded.vce, recorded.command);
    assert.equal(s.results.e.N_clust ?? null, recorded.clusters);
  }
});

test("a clustered fit differs from the conventional one", () => {
  const se = (command) => {
    const s = session();
    s.run(command);
    return Math.sqrt(s.estimates.V[0][0]);
  };
  for (const command of [
    "logit yb x1 x2",
    "probit yb x1 x2",
    "poisson cnt x1 x2",
    "ivregress 2sls y x2 (x1 = z)",
  ])
    assert.notEqual(se(`${command}, vce(cluster cl)`), se(command), command);
});

test("a variance the runtime does not compute is refused", () => {
  // What is no variance at all is refused as Stata refuses it (recorded
  // from Stata 19).
  for (const [command, message] of [
    ["logit yb x1 x2, vce(hc3)", "vcetype hc3 not allowed"],
    ["poisson cnt x1 x2, vce(nonsense)", "vcetype nonsense not allowed"],
  ]) {
    const run = session().run(command);
    assert.equal(run.rc, 198, command);
    assert.equal(run.output[0].lines[0], message, command);
  }
  for (const command of [
    "logit yb x1 x2, vce(bootstrap)",
    "probit yb x1 x2, vce(jackknife)",
    "ivregress 2sls y x2 (x1 = z), vce(hac nwest)",
    "ivregress gmm y x2 (x1 = z), vce(cluster cl)",
    "ivregress liml y x2 (x1 = z), vce(cluster cl)",
  ]) {
    const run = session().run(command);
    assert.equal(run.rc, 198, command);
    assert.match(run.output[0].lines.join("\n"), /not available yet/, command);
  }
});

test("xtreg marks out missing higher-level clusters and requires panel nesting", () => {
  const s = session();
  s.run("replace reg = . if firm == 1");
  assert.equal(s.run("xtreg y x1 x2, fe vce(cluster reg)").rc, 0);
  assert.equal(s.results.e.N, 44);
  assert.equal(s.results.e.N_g, 11);
  assert.equal(s.results.e.N_clust, 4);
  assert.ok(Math.abs(s.estimates.V[0][0] - 0.01855522491132075) < 1e-10);
  const preceding = s.estimates;
  const crossed = s.run("xtreg y x1 x2, fe vce(cluster year)");
  assert.equal(crossed.rc, 498);
  assert.match(crossed.output[0].lines.join("\n"), /panels are not nested/);
  assert.equal(s.estimates, preceding);
});

test("one cluster is refused rather than reported with unusable uncertainty", () => {
  const s = session();
  assert.equal(s.run("xtreg y x1 x2, fe vce(cluster reg)").rc, 0);
  const preceding = s.estimates;
  s.run("generate byte one = 1");
  const result = s.run("xtreg y x1 x2, fe vce(cluster one)");
  assert.equal(result.rc, 2001);
  assert.match(
    result.output[0].lines.join("\n"),
    /at least two independent clusters/,
  );
  assert.equal(s.estimates, preceding);
});

test("two clusters keep coefficient uncertainty but not an unidentified joint test", () => {
  const s = session();
  const within = s.run("xtreg y x1 x2, fe vce(cluster c2)");
  assert.equal(within.rc, 0);
  assert.match(within.output[0].lines.join("\n"), /F\(1, 1\).*=/);
  assert.equal(s.results.e.df_m, 0);
  assert.ok(isMissing(s.results.e.F));
  assert.match(s.estimates.warnings[0], /Only 2 independent clusters/);
  const random = s.run("xtreg y x1 x2, re vce(cluster c2)");
  assert.equal(random.rc, 0);
  assert.match(random.output[0].lines.join("\n"), /Wald chi2\(1\).*=/);
  assert.equal(s.results.e.df_m, 1);
  assert.ok(isMissing(s.results.e.chi2));
});

test("the conventional variance can still be named", () => {
  for (const command of [
    "logit yb x1 x2, vce(oim)",
    "ivregress 2sls y x2 (x1 = z), vce(unadjusted)",
    "xtreg y x1 x2, fe vce(conventional)",
  ])
    assert.equal(session().run(command).rc, 0, command);
});

test("observations with no cluster are left out", () => {
  const s = session();
  s.run('replace cl = . in 1/4\nreplace cls = "" in 1/4');
  s.run("logit yb x1 x2, vce(cluster cl)");
  assert.equal(s.results.e.N, 44);
  s.run("regress y x1 x2, vce(cluster cls)");
  assert.equal(s.results.e.N, 44);
});
