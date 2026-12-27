// The references one Markdown text carries, extracted once for the link,
// mention and closure rules: the links, the inline code-span first tokens, and
// the skill invocations.

import { posix } from "node:path";

import { document } from "./markdown.mjs";

const EXTERNAL = /^(https?:|mailto:|tel:|data:)/;
const MENTION_INVOCATION = /`([a-z0-9][a-z0-9-]{2,})`\s+skill\b|skill\s+`([a-z0-9][a-z0-9-]{2,})`/g;
const TRAILING = /[.,;:!?)\]}'"]+$/;

function links_of(doc) {
  const links = [];
  for (const { line, number } of doc.lines) {
    for (const match of line.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = match[1].replace(/^</, "").replace(/>$/, "");
      if (EXTERNAL.test(target)) continue;
      const hashAt = target.indexOf("#");
      links.push({
        line: number,
        target,
        path: hashAt === -1 ? target : target.slice(0, hashAt),
        fragment: hashAt === -1 ? "" : target.slice(hashAt + 1),
      });
    }
  }
  return links;
}

function invocations_of(doc) {
  const out = [];
  for (const { line, number } of doc.lines) {
    for (const match of line.matchAll(MENTION_INVOCATION)) {
      out.push({ line: number, name: match[1] || match[2] });
    }
  }
  return out;
}

function tokens_of(doc) {
  const out = [];
  for (const { text: span, line } of doc.spans) {
    const token = span.trim().split(/\s+/)[0];
    if (token) out.push({ line, text: token });
  }
  return out;
}

// A word is a path-shaped token when it carries a slash and no placeholder or
// glob: `scripts/lint.sh`, `src/build/`, `../docs/x.md`.
const PATH_WORD = /^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)+\/?$/;

function span_paths_of(doc) {
  const out = [];
  for (const { text: span, line } of doc.spans) {
    for (const word of span.trim().split(/\s+/)) {
      const token = path_token(word);
      if (PATH_WORD.test(token)) out.push({ line, text: token });
    }
  }
  return out;
}

// `references_of(text)` returns `{ links, tokens, spanPaths, invocations }`:
//   links        [{ line, target, path, fragment }]  an inline link outside a code block, less its external target
//   tokens       [{ line, text }]                    the first whitespace-token of each inline code span
//   spanPaths    [{ line, text }]                    every path-shaped word of each inline code span
//   invocations  [{ line, name }]                    a code-span name beside the word "skill"
export function references_of(text) {
  const doc = document(text);
  return { links: links_of(doc), tokens: tokens_of(doc), spanPaths: span_paths_of(doc), invocations: invocations_of(doc) };
}

export function normalize_ref(raw, base) {
  const path = raw.split("#")[0];
  const joined = base === undefined ? path : posix.join(base, path);
  return posix.normalize(joined).replace(/^\.\//, "");
}

// The token a repository path read of a code span may carry: an external URL is
// not a path, and punctuation beside the token is not part of it.
export function path_token(token) {
  if (EXTERNAL.test(token)) return "";
  return token.replace(TRAILING, "");
}
