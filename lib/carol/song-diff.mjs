/**
 * @typedef {"same" | "added" | "removed"} DiffKind
 * @typedef {{ kind: DiffKind, text: string }} DiffLine
 */

const maxMatrixCells = 20000;

/**
 * @param {string} originalText
 * @param {string} proposedText
 * @returns {DiffLine[]}
 */
export function diffLines(originalText, proposedText) {
  const original = originalText.split("\n");
  const proposed = proposedText.split("\n");
  const matrixCells = original.length * proposed.length;

  if (matrixCells > maxMatrixCells) {
    return diffLargeTexts(original, proposed);
  }

  const lengths = Array.from(
    { length: original.length + 1 },
    () => new Uint32Array(proposed.length + 1),
  );

  for (let originalIndex = original.length - 1; originalIndex >= 0; originalIndex -= 1) {
    for (let proposedIndex = proposed.length - 1; proposedIndex >= 0; proposedIndex -= 1) {
      lengths[originalIndex][proposedIndex] =
        original[originalIndex] === proposed[proposedIndex]
          ? lengths[originalIndex + 1][proposedIndex + 1] + 1
          : Math.max(
              lengths[originalIndex + 1][proposedIndex],
              lengths[originalIndex][proposedIndex + 1],
            );
    }
  }

  const changes = [];
  let originalIndex = 0;
  let proposedIndex = 0;

  while (originalIndex < original.length || proposedIndex < proposed.length) {
    if (
      originalIndex < original.length &&
      proposedIndex < proposed.length &&
      original[originalIndex] === proposed[proposedIndex]
    ) {
      changes.push({ kind: "same", text: original[originalIndex] });
      originalIndex += 1;
      proposedIndex += 1;
    } else if (
      originalIndex < original.length &&
      (proposedIndex === proposed.length ||
        lengths[originalIndex + 1][proposedIndex] >=
          lengths[originalIndex][proposedIndex + 1])
    ) {
      changes.push({ kind: "removed", text: original[originalIndex] });
      originalIndex += 1;
    } else {
      changes.push({ kind: "added", text: proposed[proposedIndex] });
      proposedIndex += 1;
    }
  }

  return changes;
}

/**
 * @param {string[]} original
 * @param {string[]} proposed
 * @returns {DiffLine[]}
 */
function diffLargeTexts(original, proposed) {
  let prefixLength = 0;
  while (
    prefixLength < original.length &&
    prefixLength < proposed.length &&
    original[prefixLength] === proposed[prefixLength]
  ) {
    prefixLength += 1;
  }

  let suffixLength = 0;
  while (
    suffixLength < original.length - prefixLength &&
    suffixLength < proposed.length - prefixLength &&
    original[original.length - suffixLength - 1] ===
      proposed[proposed.length - suffixLength - 1]
  ) {
    suffixLength += 1;
  }

  return [
    ...original
      .slice(0, prefixLength)
      .map((text) => ({ kind: "same", text })),
    ...original
      .slice(prefixLength, original.length - suffixLength)
      .map((text) => ({ kind: "removed", text })),
    ...proposed
      .slice(prefixLength, proposed.length - suffixLength)
      .map((text) => ({ kind: "added", text })),
    ...original
      .slice(original.length - suffixLength)
      .map((text) => ({ kind: "same", text })),
  ];
}
