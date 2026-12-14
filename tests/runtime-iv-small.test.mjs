import test from "node:test";
import assert from "node:assert/strict";
import { createConsoleSession } from "../src/console-session.js";
import { ivCSV, ivSample } from "../src/labs/iv-model.js";

const close = (a, b, tolerance = 1e-9) =>
  assert.ok(
    Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(a), Math.abs(b)),
    `${a} differs from ${b}`,
  );

// Reference standard errors came from installed Stata 19 on ivSample()'s
// exported CSV, imported with asdouble. The conventional, HC1, and one-way
// cluster commands all used ivregress 2sls, small.

function session() {
  const sample = ivSample();
  const value = createConsoleSession();
  value.addFile("iv-sample.csv", ivCSV(sample));
  assert.equal(
    value.run('import delimited using "iv-sample.csv", clear asdouble').rc,
    0,
  );
  return value;
}

function slope(result) {
  const iv = result.memory.modelAudit.models.find(
    (model) => model.command === "ivregress",
  );
  return iv.coefficients.find((term) => term.term === "x");
}

test("ivregress small scales conventional and robust VCEs and uses t/F inference", () => {
  for (const vce of ["", " vce(robust)"]) {
    const value = session();
    const command = `ivregress 2sls y (x = z),${vce}`;
    const large = value.run(command);
    assert.equal(large.rc, 0);
    const small = value.run(`${command} small`);
    assert.equal(small.rc, 0);
    close(slope(small).estimate, slope(large).estimate);
    close(
      slope(small).standardError ** 2 / slope(large).standardError ** 2,
      300 / 298,
    );
    close(
      slope(small).standardError,
      vce ? 0.0572932385833461 : 0.060822244011063,
      1e-11,
    );
    assert.match(small.output[0].lines.join("\n"), /F\(1, 298\)/);
    assert.match(small.output[0].lines.join("\n"), /P>\|t\|/);
    const post = value.run("lincom x\ntest x");
    assert.equal(post.rc, 0);
    assert.match(post.output[0].lines.join("\n"), /P>\|t\|/);
    assert.match(post.output[1].lines.join("\n"), /F\(\s*1,\s*298\)/);
  }
});

test("ivregress small applies the one-way cluster correction and cluster reference df", () => {
  const value = session();
  assert.equal(value.run("generate int group = ceil(id / 10)").rc, 0);
  const command = "ivregress 2sls y (x = z), vce(cluster group)";
  const large = value.run(command);
  assert.equal(large.rc, 0);
  const small = value.run(`${command} small`);
  assert.equal(small.rc, 0);
  close(
    slope(small).standardError ** 2 / slope(large).standardError ** 2,
    (299 * 30) / (298 * 29),
  );
  close(slope(small).standardError, 0.0602199843412566, 1e-11);
  assert.match(small.output[0].lines.join("\n"), /F\(1, 29\)/);
  assert.match(small.output[0].lines.join("\n"), /P>\|t\|/);
});

test("unsupported small combinations fail without replacing a valid IV result", () => {
  const value = session();
  assert.equal(value.run("ivregress 2sls y (x = z), small").rc, 0);
  for (const command of [
    "ivregress liml y (x = z), small",
    "ivregress gmm y (x = z), small",
    "ivregress 2sls y (x = z) [aweight=id], small",
  ]) {
    const failed = value.run(command);
    assert.equal(failed.rc, 198, command);
    assert.match(failed.output[0].lines.join("\n"), /small.*not available yet/);
    const post = value.run("lincom x");
    assert.equal(post.rc, 0);
    assert.match(post.output[0].lines.join("\n"), /P>\|t\|/);
  }
});
