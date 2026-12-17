/** Compress a sorted list of numbers into readable ranges, e.g. [1,2,3,7,8] → "1–3, 7–8". */
export function summariseRanges(sorted: number[], maxParts = 6): string {
  if (sorted.length === 0) return "";
  const parts: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i <= sorted.length; i++) {
    const n = sorted[i];
    if (n === prev + 1) {
      prev = n;
      continue;
    }
    parts.push(start === prev ? `${start}` : `${start}–${prev}`);
    start = n;
    prev = n;
  }
  if (parts.length > maxParts) {
    return `${parts.slice(0, maxParts).join(", ")} +${parts.length - maxParts} more`;
  }
  return parts.join(", ");
}
