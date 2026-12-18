#!/usr/bin/env node
// scripts/report_code_quality.mjs
// The code-quality report: what the source tree costs a reader, measured per
// file and per scope. It is a report, not a gate: it refuses nothing and sets
// no threshold, so a structural decision is judged by comparing two runs over
// the same scope.
//
// Usage:
//   node scripts/report_code_quality.mjs [path ...] [--json]
//
// With no path it walks the working directory. A path may be a file or a
// directory; directories walk recursively over JavaScript (.mjs, .js) and shell
// (.sh) files and skip .git, node_modules, .scratchpad and .pi.
//
// Metrics:
//   lines       physical lines: code, comment and blank split
//   functions   every function declaration, method and arrow, and shell
//               functions; nested functions count as functions of their own
//   exports     exported declarations; params is the total parameter count of
//               the exported functions
//   cc          cyclomatic complexity: 1 + branch tokens (if, for, while, case,
//               catch, &&, ||, ??, ternary ?) in the function body, with nested
//               function bodies excluded
//   boundary    a JavaScript file is pure when it imports no ambient-state
//               module (node:fs, node:child_process, node:net, node:http,
//               node:https, node:dns, node:readline) and uses no ambient
//               accessor (process.env, process.argv, fetch, new Date,
//               Math.random); shell is not classified
//   duplication a 5-line window of normalised code lines that appears twice

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const SKIP_DIRS = new Set([".git", "node_modules", ".scratchpad", ".pi"]);
const JS_EXT = /\.m?js$/;
const SH_EXT = /\.sh$/;
const AMBIENT_MODULES = new Set([
  "node:fs", "node:fs/promises", "node:child_process", "node:net",
  "node:http", "node:https", "node:dns", "node:readline",
]);
const AMBIENT_CALL = /\bprocess\.(env|argv|cwd|stdout|stderr|exit)\b|\bfetch\s*\(|\bnew Date\b|\bMath\.random\b/;
const WINDOW = 5;

const REGEX_AFTER_CHAR = new Set(["", "(", ",", "=", ":", "[", "!", "&", "|", "?", "{", "}", ";", "+", "-", "*", "%", "<", ">", "~", "^"]);
const REGEX_AFTER_WORD = new Set(["return", "typeof", "case", "in", "of", "delete", "void", "yield", "await", "else", "do", "new", "instanceof", "throw"]);
const CC_TOKEN = /\b(if|for|while|case|catch)\b|&&|\|\||\?\?|\?(?!\.|\?)/g;
const NOT_METHOD = new Set(["if", "for", "while", "switch", "catch", "function", "with", "return"]);

function line_of(text, at) {
  let line = 1;
  for (let i = 0; i < at; i++) if (text[i] === "\n") line++;
  return line;
}

function match_pair(code, at, open, close) {
  let depth = 0;
  for (let i = at; i < code.length; i++) {
    if (code[i] === open) depth++;
    else if (code[i] === close) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return code.length - 1;
}

// blank REPLACES comments, string contents and regex contents with spaces,
// so token scans read code only and positions stay put.
function blank(text) {
  const out = [];
  const n = text.length;
  let i = 0;
  let prev = "";
  let prev_word = "";
  const keep = (c) => out.push(c);
  const hide = (c) => out.push(c === "\n" ? "\n" : " ");
  while (i < n) {
    const c = text[i];
    const d = text[i + 1];
    if (c === "/" && d === "/") {
      while (i < n && text[i] !== "\n") {
        hide(text[i]);
        i++;
      }
      continue;
    }
    if (c === "/" && d === "*") {
      hide(text[i]);
      hide(text[i + 1]);
      i += 2;
      while (i < n && !(text[i] === "*" && text[i + 1] === "/")) {
        hide(text[i]);
        i++;
      }
      if (i < n) {
        hide(text[i]);
        hide(text[i + 1]);
        i += 2;
      }
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      const quote = c;
      keep(c);
      i++;
      while (i < n && text[i] !== quote) {
        if (text[i] === "\\") {
          hide(" ");
          hide(" ");
          i += 2;
          continue;
        }
        hide(text[i]);
        i++;
      }
      if (i < n) {
        keep(quote);
        i++;
      }
      prev = quote;
      prev_word = "";
      continue;
    }
    if (c === "/" && (REGEX_AFTER_CHAR.has(prev) || REGEX_AFTER_WORD.has(prev_word))) {
      keep("/");
      i++;
      let in_class = false;
      while (i < n && text[i] !== "\n") {
        const ch = text[i];
        if (ch === "\\") {
          hide(" ");
          hide(" ");
          i += 2;
          continue;
        }
        if (in_class) {
          if (ch === "]") in_class = false;
          hide(" ");
          i++;
          continue;
        }
        if (ch === "[") {
          in_class = true;
          hide(" ");
          i++;
          continue;
        }
        if (ch === "/") break;
        hide(" ");
        i++;
      }
      if (i < n && text[i] === "/") {
        keep("/");
        i++;
      }
      prev = "/";
      prev_word = "";
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_$]/.test(text[j])) {
        keep(text[j]);
        j++;
      }
      prev_word = text.slice(i, j);
      prev = "w";
      i = j;
      continue;
    }
    if (/\s/.test(c)) {
      keep(c);
      i++;
      continue;
    }
    prev = c;
    prev_word = "";
    keep(c);
    i++;
  }
  return out.join("");
}

function count_lines(raw, code_lines) {
  let blank = 0;
  let comment = 0;
  let code = 0;
  raw.forEach((line, i) => {
    if (line.trim() === "") blank++;
    else if (code_lines[i].trim() === "") comment++;
    else code++;
  });
  return { lines: raw.length, code, comment, blank };
}

function js_functions(code) {
  const spans = [];
  for (const m of code.matchAll(/\bfunction\b\s*\*?\s*/g)) {
    const after = m.index + m[0].length;
    let i = after;
    while (i < code.length && /[\w$\s]/.test(code[i]) && code[i] !== "(") i++;
    if (code[i] !== "(") continue;
    const close = match_pair(code, i, "(", ")");
    const open = code.indexOf("{", close);
    if (open < 0) continue;
    const end = match_pair(code, open, "{", "}");
    spans.push({ name: code.slice(after, i).trim() || "(anonymous)", line: line_of(code, m.index), start: m.index, end: end + 1, body: [open, end + 1] });
  }
  for (const m of code.matchAll(/=>/g)) {
    let p = m.index - 1;
    while (p >= 0 && /\s/.test(code[p])) p--;
    if (code[p] === ")") {
      let depth = 0;
      for (; p >= 0; p--) {
        if (code[p] === ")") depth++;
        else if (code[p] === "(") {
          depth--;
          if (depth === 0) break;
        }
      }
    } else {
      while (p >= 0 && /[\w$]/.test(code[p])) p--;
    }
    const head_end = code[p] === "(" ? p : p + 1;
    const named = /([A-Za-z_$][\w$]*)\s*(?:=|:)\s*$/.exec(code.slice(Math.max(0, head_end - 80), head_end));
    const name = named ? named[1] : "(arrow)";
    let k = m.index + 2;
    while (k < code.length && /\s/.test(code[k])) k++;
    if (code[k] === "{") {
      const end = match_pair(code, k, "{", "}");
      spans.push({ name, line: line_of(code, m.index), start: m.index, end: end + 1, body: [k, end + 1] });
      continue;
    }
    let i = k;
    let depth = 0;
    for (; i < code.length; i++) {
      const ch = code[i];
      if ("([{".includes(ch)) depth++;
      else if (")]}".includes(ch)) {
        if (depth === 0) break;
        depth--;
      } else if ((ch === ";" || ch === ",") && depth === 0) break;
      else if (ch === "\n" && depth === 0) {
        const next = code.slice(i + 1).trimStart()[0] ?? "";
        const last = code.slice(k, i).trimEnd().slice(-1);
        if (".?:+-*/%&|^<>=!,".includes(next) || ".?:+-*/%&|^<>=!,".includes(last)) continue;
        break;
      }
    }
    spans.push({ name, line: line_of(code, m.index), start: m.index, end: i, body: [k, i] });
  }
  for (const m of code.matchAll(/(?:^|[\s,{])(?:async\s+)?([A-Za-z_$][\w$]*)\s*\(/g)) {
    const name = m[1];
    if (NOT_METHOD.has(name)) continue;
    const name_at = m.index + m[0].indexOf(name);
    if (/\bfunction\s*\*?\s*$/.test(code.slice(Math.max(0, name_at - 12), name_at))) continue;
    const close = match_pair(code, m.index + m[0].length - 1, "(", ")");
    const brace = code.slice(close + 1).match(/^\s*\{/);
    if (!brace) continue;
    const open = close + brace[0].length;
    const end = match_pair(code, open, "{", "}");
    spans.push({ name, line: line_of(code, name_at), start: name_at, end: end + 1, body: [open, end + 1] });
  }
  spans.sort((a, b) => a.start - b.start || b.end - a.end);
  return spans.filter((s, i) => i === 0 || s.start !== spans[i - 1].start || s.end !== spans[i - 1].end);
}

function cc_of(code, fn, all) {
  const off = fn.body[0];
  const nested = all.filter((s) => s !== fn && s.start >= fn.body[0] && s.end <= fn.body[1]).map((s) => [s.start - off, s.end - off]);
  let cc = 1;
  for (const m of code.slice(fn.body[0], fn.body[1]).matchAll(CC_TOKEN)) {
    if (nested.some(([s, e]) => m.index >= s && m.index < e)) continue;
    cc++;
  }
  return cc;
}

function measure_js(file, rel) {
  const text = readFileSync(file, "utf8");
  const raw = text.split("\n");
  const code = blank(text);
  const code_lines = code.split("\n");
  const spans = js_functions(code);
  const functions = spans.map((fn) => ({ name: fn.name, line: fn.line, cc: cc_of(code, fn, spans) }));
  const imports = [...text.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1])
    .concat([...text.matchAll(/^import\s+["']([^"']+)["']/gm)].map((m) => m[1]));
  const params = [...text.matchAll(/export\s+(?:async\s+)?function\s+[A-Za-z_$][\w$]*\s*\(([^)]*)\)/g)]
    .reduce((sum, m) => sum + (m[1].trim() === "" ? 0 : m[1].split(",").length), 0);
  return {
    file: rel,
    lang: "js",
    ...count_lines(raw, code_lines),
    functions,
    exports: (text.match(/^export\s/gm) || []).length,
    params,
    io: [...new Set(imports.filter((name) => AMBIENT_MODULES.has(name)))],
    ambient: AMBIENT_CALL.test(code),
    normalised: code_lines.map((line) => line.trim().replace(/\s+/g, " ")).filter((line) => line !== ""),
  };
}

function sh_functions(code) {
  const out = [];
  const opens = /^[ \t]*(?:function[ \t]+)?([A-Za-z_][\w-]*)[ \t]*\([ \t]*\)[ \t]*\{|^[ \t]*function[ \t]+([A-Za-z_][\w-]*)[ \t]*\{/gm;
  for (const m of code.matchAll(opens)) {
    const name = m[1] || m[2];
    let depth = 0;
    let end = code.length;
    for (let i = m.index; i < code.length; i++) {
      if (code[i] === "{") depth++;
      else if (code[i] === "}") {
        depth--;
        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }
    const body = code.slice(m.index, end);
    const cc = 1 + (body.match(/\b(if|elif|for|while|until|case)\b|&&|\|\|/g) || []).length;
    out.push({ name, line: line_of(code, m.index), cc });
  }
  return out;
}

function measure_sh(file, rel) {
  const text = readFileSync(file, "utf8");
  const raw = text.split("\n");
  const kept = raw.map((line) => (/^\s*#(?!\!)/.test(line) ? "" : line));
  const code = kept.join("\n");
  return {
    file: rel,
    lang: "sh",
    ...count_lines(raw, kept),
    functions: sh_functions(code),
    exports: 0,
    params: 0,
    io: [],
    ambient: false,
    normalised: code.split("\n").map((line) => line.trim().replace(/\s+/g, " ")).filter((line) => line !== ""),
  };
}

function walk(path) {
  if (statSync(path).isFile()) return [path];
  const out = [];
  for (const entry of readdirSync(path, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) out.push(...walk(join(path, entry.name)));
    } else if (JS_EXT.test(entry.name) || SH_EXT.test(entry.name)) {
      out.push(join(path, entry.name));
    }
  }
  return out;
}

function duplicates_of(files) {
  const seen = new Map();
  for (const f of files) {
    for (let i = 0; i + WINDOW <= f.normalised.length; i++) {
      const key = f.normalised.slice(i, i + WINDOW).join("\n");
      if (!/\w/.test(key)) continue;
      if (!seen.has(key)) seen.set(key, []);
      seen.get(key).push(`${f.file}:${i + 1}`);
    }
  }
  return [...seen].filter(([, where]) => where.length > 1).map(([text, where]) => ({ text, where }));
}

function summarise(files) {
  const js = files.filter((f) => f.lang === "js");
  const edges = js.filter((f) => f.io.length > 0 || f.ambient);
  const all_functions = files.flatMap((f) => f.functions.map((fn) => ({ file: f.file, ...fn })));
  const cc_sum = all_functions.reduce((sum, fn) => sum + fn.cc, 0);
  const cc_top = all_functions.filter((fn) => fn.cc >= 10).sort((a, b) => b.cc - a.cc);
  const sum = (key) => files.reduce((total, f) => total + f[key], 0);
  return {
    files: files.length,
    js_files: js.length,
    sh_files: files.length - js.length,
    lines: sum("lines"),
    code: sum("code"),
    comment: sum("comment"),
    blank: sum("blank"),
    functions: all_functions.length,
    exports: sum("exports"),
    params: sum("params"),
    js_code: js.reduce((total, f) => total + f.code, 0),
    cc_sum,
    cc_avg: all_functions.length ? cc_sum / all_functions.length : 0,
    cc_top,
    pure_js: js.length - edges.length,
    edge_js: edges.map((f) => ({ file: f.file, io: [...f.io, ...(f.ambient ? ["ambient"] : [])] })),
    duplicates: duplicates_of(files),
  };
}

function pad(value, width) {
  return String(value).padStart(width);
}

function print_text(label, files, s) {
  const w = Math.max(44, ...files.map((f) => f.file.length));
  const rows = files.map((f) => {
    const cc = f.functions.map((fn) => fn.cc);
    const avg = cc.length ? (cc.reduce((a, b) => a + b, 0) / cc.length).toFixed(1) : "-";
    const max = cc.length ? Math.max(...cc) : "-";
    const boundary = f.lang === "sh" ? "sh" : f.io.length || f.ambient ? [...f.io, ...(f.ambient ? ["ambient"] : [])].join(" ") : "pure";
    return "  " + f.file.padEnd(w) + pad(f.lines, 6) + pad(f.code, 6) + pad(f.comment, 6) + pad(f.blank, 6) +
      pad(f.functions.length, 5) + pad(f.exports, 5) + pad(f.params, 5) + pad(avg, 7) + pad(max, 7) + "  " + boundary;
  });
  console.log(`code quality report -- ${label}`);
  console.log(`  ${s.files} files (${s.js_files} js, ${s.sh_files} sh)`);
  console.log("");
  console.log("  " + "file".padEnd(w) + pad("lines", 6) + pad("code", 6) + pad("cmt", 6) + pad("blank", 6) + pad("fn", 5) + pad("exp", 5) + pad("par", 5) + pad("avgCC", 7) + pad("maxCC", 7) + "  boundary");
  for (const row of rows) console.log(row);
  console.log("  " + "TOTAL".padEnd(w) + pad(s.lines, 6) + pad(s.code, 6) + pad(s.comment, 6) + pad(s.blank, 6) +
    pad(s.functions, 5) + pad(s.exports, 5) + pad(s.params, 5) + pad(s.cc_avg.toFixed(1), 7) +
    pad(s.cc_top[0]?.cc ?? "-", 7) + `  ${s.edge_js.length} edge / ${s.pure_js} pure`);
  console.log("");
  console.log(`comment weight   ${s.lines ? ((100 * s.comment) / s.lines).toFixed(1) : 0}% comment lines; ${s.comment} of ${s.lines}`);
  console.log(`interface        ${s.exports} exports, ${s.params} params over ${s.js_files} js files; ` +
    `${s.exports ? (s.js_code / s.exports).toFixed(1) : 0} code lines an export`);
  console.log(`boundary         ${s.pure_js} of ${s.js_files} js files pure; ${s.edge_js.length} edge (named in the boundary column)`);
  console.log(`complexity       ${s.functions} functions; average ${s.cc_avg.toFixed(1)}; ${s.cc_top.length} at 10 or above`);
  for (const fn of s.cc_top.slice(0, 10)) console.log(`  ${pad(fn.cc, 3)}  ${fn.file}:${fn.line}  ${fn.name}`);
  console.log(`duplication      ${s.duplicates.length} repeated ${WINDOW}-line windows`);
  for (const d of s.duplicates.slice(0, 5)) console.log(`  x${d.where.length}  ${d.where.slice(0, 4).join("  ")}  | ${d.text.split("\n")[0].slice(0, 60)}`);
}

function main(argv) {
  const json = argv.includes("--json");
  const paths = argv.filter((arg) => arg !== "--json");
  const root = process.cwd();
  const targets = paths.length > 0 ? paths.map((p) => resolve(root, p)) : [root];
  const label = paths.length > 0 ? paths.join(" ") : ".";
  for (const t of targets) {
    try {
      statSync(t);
    } catch {
      console.error(`report_code_quality: no such path: ${t}`);
      process.exit(2);
    }
  }
  const files = targets.flatMap(walk).sort().map((p) => {
    const rel = relative(root, p).replace(/\\/g, "/");
    return SH_EXT.test(p) ? measure_sh(p, rel) : measure_js(p, rel);
  });
  const summary = summarise(files);
  if (json) {
    console.log(JSON.stringify({ scope: label, files, summary }, null, 2));
    return;
  }
  print_text(label, files, summary);
}

if (process.argv[1]?.endsWith("report_code_quality.mjs")) main(process.argv.slice(2));
