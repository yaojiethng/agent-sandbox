const FENCE = /^[ \t]*(```|~~~)/;
const SPAN = /`([^`\n]+)`/g;

export function lines_outside_fences(text) {
  const out = [];
  let inFence = false;
  text.split("\n").forEach((line, index) => {
    if (FENCE.test(line)) {
      inFence = !inFence;
      return;
    }
    if (inFence) return;
    out.push({ line, number: index + 1 });
  });
  return out;
}

export function code_spans(line) {
  return [...line.matchAll(SPAN)].map((match) => match[1]);
}
