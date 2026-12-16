import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("moderation example computes the contrast and labels the grid honestly", async () => {
  const source = await readFile(
    new URL("../CodeLibrary/scripts/05_moderation_mastery.do", import.meta.url),
    "utf8",
  );
  assert.match(source, /lincom `comp_delta'\*c\.firm_size_c#c\.comp_c/);
  assert.match(
    source,
    /Different significance at two levels is not itself a difference test/,
  );
  assert.match(
    source,
    /intervals are pointwise, not a simultaneous confidence band/,
  );
  assert.match(
    source,
    /grid does not calculate exact Johnson-Neyman boundaries/,
  );
  assert.doesNotMatch(
    source,
    /EXACT range of .*significant|ALWAYS center|interaction coefficient != interaction effect/i,
  );
});
