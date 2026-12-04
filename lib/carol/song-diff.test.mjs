import assert from "node:assert/strict";
import test from "node:test";
import { diffLines } from "./song-diff.mjs";

test("highlights a changed lyric line", () => {
  assert.deepEqual(diffLines("first\nold line\nlast", "first\nnew line\nlast"), [
    { kind: "same", text: "first" },
    { kind: "removed", text: "old line" },
    { kind: "added", text: "new line" },
    { kind: "same", text: "last" },
  ]);
});

test("keeps unchanged lines and marks inserted lines", () => {
  assert.deepEqual(diffLines("one\nthree", "one\ntwo\nthree"), [
    { kind: "same", text: "one" },
    { kind: "added", text: "two" },
    { kind: "same", text: "three" },
  ]);
});

test("bounds comparison work for very long lyrics", () => {
  const original = Array.from({ length: 250 }, (_, index) => `line ${index}`);
  const proposed = [...original];
  proposed[120] = "corrected line";

  const changes = diffLines(original.join("\n"), proposed.join("\n"));

  assert.equal(changes.filter((line) => line.kind === "removed").length, 1);
  assert.equal(changes.filter((line) => line.kind === "added").length, 1);
});
