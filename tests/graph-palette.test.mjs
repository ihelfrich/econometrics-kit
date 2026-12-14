import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GRAPH_SERIES } from "../src/runtime/graph-palette.js";

test("exported graph colors match the interface series roles", async () => {
  const css = await readFile(
    new URL("../assets/css/design-tokens.css", import.meta.url),
    "utf8",
  );
  const roles = Array.from({ length: GRAPH_SERIES.length }, (_, index) => {
    const name = `--series-${index + 1}`;
    const color = css.match(
      new RegExp(`${name}:\\s*(#[0-9a-f]{6});`, "i"),
    )?.[1];
    assert.ok(color, `${name} has a color`);
    return color.toLowerCase();
  });
  assert.deepEqual(GRAPH_SERIES, roles);
});
