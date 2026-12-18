const FENCE = /^[ \t]*(```|~~~)/;
const SPAN = /`([^`\n]+)`/g;
const COMMENT = /<!--[^>]*-->/g;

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

export function fenced_blocks(text) {
  const out = [];
  let open = -1;
  text.split("\n").forEach((line, index) => {
    if (!FENCE.test(line)) return;
    if (open === -1) {
      open = index;
      return;
    }
    out.push({ start: open, end: index });
    open = -1;
  });
  return out;
}

export function code_spans(line) {
  return [...line.matchAll(SPAN)].map((match) => match[1]);
}

export function prose_line(line) {
  return line.replace(COMMENT, "").replace(SPAN, "");
}

export function table_rows(text) {
  const out = [];
  for (const { line, number } of lines_outside_fences(text)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|") || /^\|[\s|:-]+\|$/.test(trimmed)) continue;
    out.push({ line: number, cells: trimmed.replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim()) });
  }
  return out;
}
