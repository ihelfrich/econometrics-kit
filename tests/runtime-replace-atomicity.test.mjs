import assert from "node:assert/strict";
import test from "node:test";
import { Session } from "../src/runtime/session.js";
import { createConsoleSession } from "../src/console-session.js";

const setup =
  'clear\nset obs 3\ngenerate str20 pattern=cond(_n==1,"a",cond(_n==2,"a++","a"))\ngenerate byte x=0';

test("a later-row expression error leaves the entire replace column intact", () => {
  const session = new Session();
  assert.equal(session.run(setup).rc, 0);
  const before = session.data.snapshot({ marks: true });
  const failure = session.run('replace x=regexm("a",pattern)');
  assert.equal(failure.rc, 198);
  assert.deepEqual(session.data.snapshot({ marks: true }), before);
  assert.deepEqual(Array.from(session.data.get("x").data), [0, 0, 0]);

  // A successful replace still observes each preceding row's new value.
  assert.equal(session.run("replace x=_n in 1").rc, 0);
  assert.equal(session.run("replace x=x[_n-1]+1 in 2/3").rc, 0);
  assert.deepEqual(Array.from(session.data.get("x").data), [1, 2, 3]);
});

test("the Console shows the failed command and retains its prior data", () => {
  const consoleSession = createConsoleSession();
  assert.equal(consoleSession.run(setup).rc, 0);
  const failure = consoleSession.run('replace x=regexm("a",pattern)');
  assert.equal(failure.rc, 198);
  assert.match(failure.output.at(-1).lines.join(" "), /possessive quantifier/);
  const result = consoleSession.run("list x, noobs clean");
  assert.equal(result.rc, 0);
  assert.match(result.output.at(-1).lines.join(" "), /0\s+0\s+0/);
});
