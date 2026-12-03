import assert from "node:assert/strict";
import test from "node:test";
import { suggestCarolSong } from "./song-recommendation.mjs";

const songs = [
  { slug: "one", title: "One" },
  { slug: "two", title: "Two" },
  { slug: "three", title: "Three" },
];

test("suggestions exclude the active song and recent picks", () => {
  const suggestion = suggestCarolSong(songs, "one", ["two"], () => 0);

  assert.equal(suggestion?.slug, "three");
});

test("suggestions reuse eligible songs after every alternative was recently picked", () => {
  const suggestion = suggestCarolSong(
    songs,
    "one",
    ["two", "three"],
    () => 0,
  );

  assert.equal(suggestion?.slug, "three");
});

test("suggestions return null when no song other than the active one exists", () => {
  assert.equal(suggestCarolSong([songs[0]], "one", []), null);
  assert.equal(suggestCarolSong([], null, []), null);
});
