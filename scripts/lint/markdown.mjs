// The markdown facts every gate reads, taken from markdown-it: the tokenizer
// the Markdown gate's custom rules run over.

import { existsSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

function load_markdownit() {
  const dirs = [...(process.env.PATH || "").split(":"), join(process.env.HOME || "", ".local", "bin")];
  for (const dir of dirs) {
    const bin = join(dir, "markdownlint-cli2");
    if (!existsSync(bin)) continue;
    let at = dirname(realpathSync(bin));
    for (let hop = 0; hop < 8; hop++) {
      if (existsSync(join(at, "node_modules", "markdown-it", "package.json"))) {
        return createRequire(join(at, "noop.js"))("markdown-it");
      }
      at = dirname(at);
    }
  }
  throw new Error("markdown: markdown-it was not found; install markdownlint-cli2.");
}

const MarkdownIt = load_markdownit();
const md = new MarkdownIt({ html: true });

// markdown-it tokens carry no source offset; the inline tokenizer's position
// when it pushes a token is where the token starts in the inline content.
const inline = md.inline.State.prototype;
const push = inline.push;
inline.push = function (type, tag, nesting) {
  const token = push.call(this, type, tag, nesting);
  token.offset = this.pos;
  return token;
};

function prose_of(children) {
  let out = "";
  for (const child of children || []) {
    if (child.type === "text") out += child.content;
    else if (child.type === "softbreak" || child.type === "hardbreak") out += "\n";
    else if (child.type === "html_inline") out += child.content.startsWith("<!--") ? "" : child.content;
    else if (child.type !== "code_inline") out += child.content || "";
  }
  return out;
}

function code_of(tokens) {
  const lines = new Set();
  const fences = [];
  for (const token of tokens) {
    if (token.type !== "fence" && token.type !== "code_block") continue;
    for (let i = token.map[0]; i < token.map[1]; i++) lines.add(i + 1);
    if (token.type === "fence") {
      const body = token.content === "" ? 0 : token.content.split("\n").length - 1;
      fences.push({ start: token.map[0], end: token.map[0] + 1 + body });
    }
  }
  return { lines, fences };
}

function rows_of(tokens) {
  const rows = [];
  let row = null;
  let cell = null;
  for (const token of tokens) {
    if (token.type === "tr_open") row = { line: token.map[0] + 1, cells: [], prose: [] };
    else if (token.type === "tr_close") {
      rows.push(row);
      row = null;
    } else if (token.type === "th_open" || token.type === "td_open") cell = null;
    else if (token.type === "inline" && row) cell = { raw: token.content, prose: prose_of(token.children) };
    else if ((token.type === "th_close" || token.type === "td_close") && row) {
      row.cells.push(cell === null ? "" : cell.raw.trim());
      row.prose.push(cell === null ? "" : cell.prose.trim());
    }
  }
  return rows;
}

function spans_of(tokens) {
  const spans = [];
  let row_line = 0;
  for (const token of tokens) {
    if (token.type === "tr_open") row_line = token.map[0] + 1;
    if (token.type !== "inline") continue;
    for (const child of token.children || []) {
      if (child.type !== "code_inline") continue;
      const line = token.map
        ? token.map[0] + 1 + token.content.slice(0, child.offset).split("\n").length - 1
        : row_line;
      spans.push({ text: child.content, line });
    }
  }
  return spans;
}

function prose_lines(tokens, raw) {
  const prose = raw.slice();
  for (const token of tokens) {
    if (token.type === "inline" && token.map) {
      prose_of(token.children)
        .split("\n")
        .forEach((part, i) => {
          if (token.map[0] + i < prose.length) prose[token.map[0] + i] = part;
        });
    }
    if (token.type === "html_block" && token.content.startsWith("<!--")) {
      for (let i = token.map[0]; i < token.map[1]; i++) prose[i] = "";
    }
  }
  return prose;
}

// `document(text)` returns the record every markdown gate reads:
//   lines  [{ line, prose, number }]  physical lines outside a code block, and
//                                     each with inline code and HTML comments removed
//   spans  [{ text, line }]           inline code spans, `text` without the backticks
//   rows   [{ line, cells }]          table rows, cell text trimmed, backticks kept
//   fences [{ start, end }]           fenced code blocks, 0-based line indexes, body
//                                     is lines.slice(start + 1, end)
const memo = new Map();

export function document(text) {
  const held = memo.get(text);
  if (held) return held;
  const raw = text.split("\n");
  const tokens = md.parse(text, {});
  const code = code_of(tokens);
  const rows = rows_of(tokens);
  const prose = prose_lines(tokens, raw);
  for (const row of rows) prose[row.line - 1] = row.prose.join(" | ");
  const lines = [];
  raw.forEach((line, i) => {
    if (!code.lines.has(i + 1)) lines.push({ line, prose: prose[i], number: i + 1 });
  });
  const out = { lines, spans: spans_of(tokens), rows: rows.map(({ line, cells }) => ({ line, cells })), fences: code.fences };
  memo.set(text, out);
  return out;
}
