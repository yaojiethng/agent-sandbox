// Usage: node tests/reach_cases.mjs <case-id> <fixture-dir>

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { load_manifest_text } from "../src/build/container-interface.mjs";
import { check_file_index_rules } from "../scripts/lint/resolution.mjs";
import { index, repo_index } from "../scripts/lint/index.mjs";
import { check_routes_index } from "../scripts/lint/agreement.mjs";
import { check_model } from "../scripts/lint/model.mjs";
import { context_of_file, placements_of_manifest } from "../src/build/placements.mjs";
import { read_at, walk_at } from "../scripts/lint/git_tree.mjs";
import { document } from "../scripts/lint/markdown.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GATE = join(REPO_ROOT, "scripts/check_reach.sh");
const MANIFEST_REL = "src/build/container-interface.json";
const TAXONOMY_REL = "docs/reference/documentation_taxonomy.md";
const FINDINGS_REL = "tests/model/reach/findings.md";
const MODEL_REL = "tests/model/reach/model.md";
const CATALOG_REL = "tests/mutations/catalog.jsonl";
const SETUP = "workflow/coding-agent/skills/initialize/assets/conventions/";
const ROUTE_DIRS = ["src", "src/libs", "src/build", "docs", "docs/reference", "devlog"];

const MODEL_ROWS = [
  '| `absent-skill` | a token beside "skill" names no provided skill | `tests/test_references.sh`: planted case | `250` |',
  "| `missing-fragment` | the target file carries no such heading | `tests/test_linking.sh`: absent heading | `922` |",
  "| `missing-target` | the target maps to no file | `tests/test_linking.sh`: absent file | `921` |",
  "| `outside-context-root` | the target is outside every root | `tests/test_linking.sh`: outside the root | `920` |",
  "| `route` | the routes and the mounts disagree | `tests/test_check_reach.sh`: route cases | `925` |",
  "| `undeclared-root` | a mention sits under no declared root | `tests/test_references.sh`: planted case | `251` |",
  "| `unseeded-convention` | the convention is not seeded | `tests/test_linking.sh`: unseeded name | `923` |",
  "| `unreachable-span-path` | a code-span path in an instruction file resolves in no base its reader holds | `tests/test_references.sh`: planted case | `926` |",
].join("\n");

const MODEL_CATALOG = [250, 251, 920, 921, 922, 923, 925, 926]
  .map((id) => JSON.stringify({ id, subject: "scripts/lint/reach_gate.mjs", old: "a", new: "b" }))
  .join("\n") + "\n";

function manifest_text(destinations, extra_source) {
  const image = destinations.map((destination) => ({ provider: "pi", source: "src/libs/", destination }));
  if (extra_source) image.push({ provider: "pi", source: extra_source, destination: "/opt/workflow/agent/modules/" });
  return JSON.stringify({ note: "fixture", image, cells: [] }) + "\n";
}

function taxonomy_text(mounts, { folder = "devlog/", setup = "" } = {}) {
  const listed = mounts.map((mount) => "`" + mount + "`, ").join("").replace(/, $/, "");
  const setup_row = setup ? "| the project's own setup | `" + setup + "` | every session |" : "";
  return [
    "# Fixture taxonomy",
    "",
    "## Reach",
    "",
    "| Delivered by | The roots it carries | Reach |",
    "|---|---|---|",
    "| the image, as a module payload | the roots the manifest mounts at " + listed + " | every session |",
    "| nothing | the repository-only folders, `" + folder + "` | a session with the tree |",
    setup_row,
    "## Record lifecycle view",
    "",
    "`/opt/not/a/root/` is outside the section, so the scanner never reads it.",
  ].join("\n") + "\n";
}

const FINDINGS_TABLE = "<!-- BEGIN GENERATED: reach-findings -->\n| Finding | Rule | Fixture | Mutation |\n|---|---|---|---|\n";
const FINDINGS_END = "\n<!-- END GENERATED: reach-findings -->\n";
const findings_text = (rows) => "# Fixture findings\n\n" + FINDINGS_TABLE + rows + FINDINGS_END;
const rendered_block = (rows) => "\n" + FINDINGS_TABLE + rows + FINDINGS_END;

function file_walk_of(entries, dirs = ROUTE_DIRS) {
  return [Object.keys(entries).sort(), dirs];
}

function file_read_of(entries) {
  const files = new Map();
  for (const [path, text] of Object.entries(entries)) {
    if (path.endsWith(".md") && text !== null) files.set(path, text);
  }
  return [
    files,
    Object.prototype.hasOwnProperty.call(entries, MANIFEST_REL) ? load_manifest_text(entries[MANIFEST_REL]) : undefined,
  ];
}

function index_of(files, dirs = ROUTE_DIRS) {
  return index(file_walk_of(files, dirs), file_read_of(files), "/root");
}

function route_index({ destinations = ["/opt/sandbox/lib/"], mounts = ["/opt/sandbox/"], extra_source, folder, setup, dirs = ROUTE_DIRS } = {}) {
  return index_of(
    { [MANIFEST_REL]: manifest_text(destinations, extra_source), [TAXONOMY_REL]: taxonomy_text(mounts, { folder, setup }) },
    dirs,
  );
}

function model_of({ rows = MODEL_ROWS, rendered = MODEL_ROWS, catalog = MODEL_CATALOG } = {}) {
  return check_model({
    findings_text: findings_text(rows),
    catalog_text: catalog,
    taxonomy_text: taxonomy_text(["/opt/sandbox/"]) + rendered_block(rendered),
    labels: { findings: FINDINGS_REL, catalog: CATALOG_REL, taxonomy: TAXONOMY_REL },
  });
}

const details = (findings) => findings.map((finding) => finding.detail).join(" | ");

function assert(ok, message) {
  if (!ok) throw new Error(message);
}

function expect_findings(findings, needle) {
  if (needle === null) assert(findings.length === 0, "expected no finding; got: " + details(findings));
  else assert(findings.some((finding) => finding.detail.includes(needle)), "expected a finding naming " + needle + "; got: " + details(findings));
}

function write_fixture(root, { destinations = ["/opt/sandbox/lib/"], mounts = ["/opt/sandbox/"], extra_source, folder, setup, dirs = ROUTE_DIRS, files = {} } = {}) {
  for (const dir of dirs) mkdirSync(join(root, dir), { recursive: true });
  const all = {
    [MANIFEST_REL]: manifest_text(destinations, extra_source),
    [TAXONOMY_REL]: taxonomy_text(mounts, { folder, setup }) + rendered_block(MODEL_ROWS),
    [FINDINGS_REL]: findings_text(MODEL_ROWS),
    [CATALOG_REL]: MODEL_CATALOG,
    ...files,
  };
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return { root, manifest: join(root, MANIFEST_REL), taxonomy: join(root, TAXONOMY_REL) };
}

function gate(args) {
  try {
    const out = execFileSync(GATE, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { rc: 0, out };
  } catch (error) {
    return { rc: error.status ?? 1, out: String(error.stdout || "") + String(error.stderr || "") };
  }
}

function expect_run(result, rc, needle) {
  assert(result.rc === rc, "expected rc " + rc + ", got " + result.rc + "; output: " + result.out.trim());
  if (needle) assert(result.out.includes(needle), "expected output to name " + needle + "; output: " + result.out.trim());
}

function git_commit(root) {
  const git = (...args) => execFileSync("git", ["-C", root, ...args], { stdio: "ignore" });
  for (const args of [["init", "-q", "-b", "main"], ["config", "user.email", "test@fixture"], ["config", "user.name", "Test Fixture"], ["add", "-A"], ["commit", "-qm", "base"]]) git(...args);
}

const append = (root, rel, text) => writeFileSync(join(root, rel), readFileSync(join(root, rel), "utf8") + text);

// Pure route rows: [id, options, expected finding needle, or null for clean].
const ROUTE_ROWS = [
  ["unmounted_destination", { destinations: ["/opt/sandbox/lib/", "/opt/elsewhere/data/"] }, "/opt/elsewhere/data/"],
  ["empty_mount", { mounts: ["/opt/sandbox/", "/opt/nothing/"] }, "/opt/nothing/"],
  ["shipped_repository_folder", { extra_source: "devlog/" }, "devlog/"],
  ["missing_delivered_folder", { folder: "workflow/absent/", extra_source: "workflow/", dirs: ["workflow"] }, "workflow/absent/"],
  ["setup_route", { dirs: [...ROUTE_DIRS, SETUP.slice(0, -1)] }, SETUP],
  ["stated_setup_route", { setup: SETUP, dirs: [...ROUTE_DIRS, SETUP.slice(0, -1)] }, null],
];

// Pure model rows: [id, rows, rendered rows, expected finding needle, or null for clean].
const MODEL_CASES = [
  ["bound_model", MODEL_ROWS, MODEL_ROWS, null],
  ["model_missing_catalog_row", MODEL_ROWS.replace("`925`", "`999`"), MODEL_ROWS, "names mutation 999"],
  ["model_empty_cell", MODEL_ROWS.replace("`925`", "`none`"), MODEL_ROWS, "names no mutation id"],
  ["model_drifted_render", MODEL_ROWS, MODEL_ROWS.replace("the routes and the mounts disagree", "the routes agree"), "the rendered finding table disagrees with"],
];

const CASES = {};
for (const [id, options, needle] of ROUTE_ROWS) {
  CASES[id] = () => {
    expect_findings(check_routes_index(route_index(options)).findings, needle);
    return needle === null ? "the route table agrees" : "the route finding names " + needle;
  };
}
CASES.fenced_table_row_is_not_a_route = () => {
  const fence = [
    "```",
    "| Delivered by | The roots it carries | Reach |",
    "|---|---|---|",
    "| the image | `/opt/elsewhere/data/` | every session |",
    "```",
    "",
    "## Record lifecycle view",
  ].join("\n");
  const taxonomy = taxonomy_text(["/opt/sandbox/"]).replace("## Record lifecycle view", fence);
  const ix = index_of({ [MANIFEST_REL]: manifest_text(["/opt/sandbox/lib/"]), [TAXONOMY_REL]: taxonomy });
  assert(!details(check_routes_index(ix).findings).includes("/opt/elsewhere/data/"), "a table row inside a fence is not read as a route");
  return "a table row inside a fence is not read as a route";
};
CASES.convention_inside_a_fence_is_not_flagged = () => {
  const manifest = { image: [{ provider: "pi", source: "src/libs/", destination: "/opt/sandbox/lib/" }], provision: [], env: [], mounts: [], session: [], cells: [] };
  const ix = index(
    [["src/libs/notes.md"], [SETUP + "work-log"]],
    [new Map(), manifest],
    "/root",
  );
  const text = "Prose\n\n```md\nSee `.agents/skills/numbering/SKILL.md`.\n```\n";
  const out = check_file_index_rules(ix, "src/libs/notes.md", text).map((finding) => finding.detail).join("\n");
  assert(!out.includes("unseeded-convention"), "a convention named inside a fence is not flagged: " + out);
  return "a convention named inside a fence is not flagged";
};
CASES.heading_inside_a_fence_is_not_an_anchor = () => {
  const text = "# Real\n\n```\n## Fake\n```\n\n[fake](#fake)\n";
  const ix = index_of({ [MANIFEST_REL]: manifest_text(["/opt/sandbox/lib/"]), "src/libs/notes.md": text });
  expect_findings(check_file_index_rules(ix, "src/libs/notes.md", text), "missing-fragment");
  return "a heading inside a fence is not an anchor";
};
CASES.git_tree_carries_dirs = (root) => {
  write_fixture(root, {
    dirs: [...ROUTE_DIRS, SETUP + "work-log"],
    files: { [SETUP + "work-log/SKILL.md"]: "# work-log\n" },
  });
  git_commit(root);
  const w = walk_at(root, "HEAD");
  assert(w[1].includes(SETUP + "work-log"), "a git walk derives its directories from the paths it lists");
  const ix = index(w, read_at(root, "HEAD", w), root);
  assert(ix.has_corpus, "a git-tree index sees the seeded corpus");
  return "a git tree carries its directories";
};

CASES.section_boundary = () => {
  assert(!details(check_routes_index(route_index({})).findings).includes("/opt/not/a/root/"), "a root outside the section is not read");
  return "a root outside the section is not read";
};
for (const [id, rows, rendered, needle] of MODEL_CASES) {
  CASES[id] = () => {
    const model = model_of({ rows, rendered });
    expect_findings(model.findings, needle);
    if (id === "bound_model") assert(model.rowCount === 8, "the model's row count is " + model.rowCount + ", not 8");
    return needle === null ? "a source the taxonomy renders and the catalog carries is clean" : "the model finding names " + needle;
  };
}
CASES.model_malformed_catalog_line = () => {
  const model = model_of({ catalog: MODEL_CATALOG + "not json\n" });
  expect_findings(model.findings, "line 9 does not parse");
  return "a catalog line that does not parse is named with its line";
};
CASES.model_backticked_rule_cell_is_not_drift = () => {
  const backticked = MODEL_ROWS.replace("a token beside \"skill\" names no provided skill", "`a token beside skill names no provided skill`");
  const model = model_of({ rows: backticked, rendered: backticked });
  expect_findings(model.findings, null);
  return "a backticked rule cell renders as it was read";
};

Object.assign(CASES, {
  command_line_rule: (root) => {
    const f = write_fixture(root, {
      setup: SETUP,
      dirs: [...ROUTE_DIRS, SETUP + "numbering"],
      files: { "src/libs/notes.md": "A rule the tree does not hold: `.agents/skills/absent-rule/`\n" },
    });
    expect_run(gate(["--manifest", f.manifest, "--taxonomy", f.taxonomy, "--root", root]), 1, "unseeded-convention");
    return "the command reports the rule the Markdown gate reports";
  },
  fragment_only_link: () => {
    const text = "# Notes\n[x](#absent-heading)\n";
    const ix = index_of({ [MANIFEST_REL]: manifest_text(["/opt/sandbox/lib/"]), "src/libs/notes.md": text });
    expect_findings(check_file_index_rules(ix, "src/libs/notes.md", text), "missing-fragment");
    return "a fragment with no path is checked against the citing file";
  },
  every_file_has_a_context: () => {
    const manifest = manifest_text(["/opt/sandbox/lib/"]);
    const placements = placements_of_manifest(file_read_of({ [MANIFEST_REL]: manifest })[1], "/root/");
    assert(context_of_file(placements, "/root/", "src/libs/notes.md").length > 0, "a file under no delivery placement is still held by the working-tree reader");
    return "a file under no delivery placement is still held by the working-tree reader";
  },
  root_without_a_trailing_slash: () => {
    const manifest = manifest_text(["/opt/sandbox/lib/"]);
    const placements = placements_of_manifest(file_read_of({ [MANIFEST_REL]: manifest })[1], "/root");
    const [context] = context_of_file(placements, "/root", "docs/notes.md");
    assert(context.file === "/root/docs/notes.md", "the context file path joins the root once, with a slash: " + context.file);
    return "a root without a trailing slash maps the same as one with it";
  },
  index_seeded_from_directories: () => {
    const ix = index(
      [[SETUP + "stray-file"], [SETUP + "work-log"]],
      [new Map(), undefined],
      "/root",
    );
    assert([...ix.seeded].join(",") === "work-log", "the index stores seeded from directories only, not a file named like a convention");
    return "the index stores seeded from directories only, not a file named like a convention";
  },
  rules_read_seeded_from_index: () => {
    const manifest = { image: [{ provider: "pi", source: "src/libs/", destination: "/opt/sandbox/lib/" }], provision: [], env: [], mounts: [], session: [], cells: [] };
    const ix = index(
      [["src/libs/notes.md"], [SETUP + "work-log"]],
      [new Map(), manifest],
      "/root",
    );
    const out = check_file_index_rules(ix, "src/libs/notes.md", "Read `.agents/skills/work-log/SKILL.md` and `.agents/skills/numbering/SKILL.md`.\n").map((f) => f.detail).join("\n");
    assert(out.includes("unseeded-convention: .agents/skills/numbering/"), "an unseeded convention is flagged without a passed seeded set");
    assert(!out.includes("unseeded-convention: .agents/skills/work-log/"), "a seeded convention must not be flagged");
    return "an unseeded convention is flagged and a seeded one is not";
  },
  no_borrowed_manifest: (root) => {
    const dir = join(root, "empty-root");
    mkdirSync(dir, { recursive: true });
    assert(repo_index(dir).manifest === undefined, "a root that declares no manifest gets no borrowed repository manifest");
    return "a root that declares no manifest gets no borrowed repository manifest";
  },
  clean: (root) => {
    const f = write_fixture(root);
    expect_run(gate(["--manifest", f.manifest, "--taxonomy", f.taxonomy, "--root", root]), 0, "reach: clean");
    return "the fixture is clean and the clean summary is printed";
  },
  missing_model_override: (root) => {
    const f = write_fixture(root);
    expect_run(gate(["--manifest", f.manifest, "--taxonomy", f.taxonomy, "--root", root, "--model", join(root, "no-such-model")]), 1, "no-such-model");
    return "a model override that does not exist names the missing path";
  },
  missing_catalog_override: (root) => {
    const f = write_fixture(root);
    expect_run(gate(["--manifest", f.manifest, "--taxonomy", f.taxonomy, "--root", root, "--catalog", join(root, "no-such-catalog.jsonl")]), 1, "no-such-catalog.jsonl");
    return "a catalog override that does not exist names the missing path";
  },
  findings_absent: (root) => {
    write_fixture(root);
    rmSync(join(root, FINDINGS_REL));
    expect_run(gate(["--root", root]), 1, "cannot be read, so the finding set is unstated");
    return "a root that carries no findings table reports it";
  },
  findings_empty: (root) => {
    write_fixture(root, { files: { [FINDINGS_REL]: "" } });
    expect_run(gate(["--root", root]), 1, "declares no finding row");
    return "an empty findings file declares no finding row";
  },
  catalog_absent: (root) => {
    write_fixture(root);
    rmSync(join(root, CATALOG_REL));
    expect_run(gate(["--root", root]), 1, "cannot be read, so the mutation ids it carries are unstated");
    return "a root that carries no catalog reports it";
  },
  missing_taxonomy_override: (root) => {
    const f = write_fixture(root);
    expect_run(gate(["--manifest", f.manifest, "--taxonomy", join(root, "no-such-tax.md"), "--root", root]), 1, "no-such-tax.md");
    return "a taxonomy override that does not exist names the supplied path";
  },
  unknown_scope: (root) => {
    const f = write_fixture(root);
    expect_run(gate(["--manifest", f.manifest, "--taxonomy", f.taxonomy, "--root", root, "--scope", "bogus"]), 1, "bogus");
    return "an unknown scope is refused, not read as tree scope";
  },
  manifest_override: (root) => {
    const f = write_fixture(root, { mounts: ["/opt/sandbox/", "/opt/elsewhere/"] });
    const override = join(root, "override-manifest.json");
    writeFileSync(override, manifest_text(["/opt/sandbox/lib/", "/opt/elsewhere/data/"]));
    expect_run(gate(["--manifest", override, "--taxonomy", f.taxonomy, "--root", root]), 0, "3 placement(s)");
    return "a manifest override reaches routes and placements";
  },
  override_taxonomy: (root) => {
    const f = write_fixture(root);
    const override = join(root, "override-tax.md");
    writeFileSync(override, readFileSync(f.taxonomy, "utf8").replace("| the image, as a module payload", "| the image, as a module payload [x](absent-target.md)"));
    expect_run(gate(["--manifest", f.manifest, "--taxonomy", override, "--root", root]), 1, "missing-target");
    return "an override taxonomy's link is checked through the index";
  },
  case_leaves_a_file: (root) => {
    const f = write_fixture(root, { files: { "src/libs/notes.md": "# Notes\n[x](absent.md)\n" } });
    expect_run(gate(["--manifest", f.manifest, "--taxonomy", f.taxonomy, "--root", root]), 1, "missing-target");
    return "a file left behind in the case fails the gate";
  },
  next_case_empty_root: (root) => {
    assert(!existsSync(join(root, "src/libs/notes.md")), "the previous case's file survived into this case");
    const f = write_fixture(root);
    expect_run(gate(["--manifest", f.manifest, "--taxonomy", f.taxonomy, "--root", root]), 0, "reach: clean");
    return "the next case starts with an empty root";
  },
  change_scope_closure: (root) => {
    write_fixture(root, { files: { "devlog/other.md": "# other\n\n[bad](gone.md)\n", "src/libs/notes.md": "# notes\n" } });
    git_commit(root);
    writeFileSync(join(root, "src/libs/notes.md"), "# notes\n\n[bad](nope.md)\n");
    const changed = gate(["--root", root, "--scope", "change", "--base", "HEAD"]);
    expect_run(changed, 1, "nope.md");
    assert(!changed.out.includes("gone.md"), "an untouched file's broken link is outside the closure");
    expect_run(gate(["--root", root]), 1, "gone.md");
    return "change scope reports the closure file's link and not an untouched one";
  },
  change_scope_route: (root) => {
    write_fixture(root, { destinations: ["/opt/sandbox/lib/", "/opt/elsewhere/data/"], files: { "src/libs/notes.md": "# notes\n" } });
    git_commit(root);
    writeFileSync(join(root, "src/libs/notes.md"), "# notes\n\nmore\n");
    const changed = gate(["--root", root, "--scope", "change", "--base", "HEAD"]);
    expect_run(changed, 0);
    assert(!changed.out.includes("/opt/elsewhere/data/"), "the route finding is outside the change");
    expect_run(gate(["--root", root]), 1, "/opt/elsewhere/data/");
    append(root, MANIFEST_REL, "\n");
    expect_run(gate(["--root", root, "--scope", "change", "--base", "HEAD"]), 1, "/opt/elsewhere/data/");
    return "change scope drops the route finding until the manifest or taxonomy changes";
  },
  closed_record_citing_an_active_status_is_exempt: (root) => {
    write_fixture(root, {
      files: {
        "src/build/record-layout.json": JSON.stringify({ recordTrees: ["devlog/handovers/"] }),
        "devlog/handovers/20260101-01-report.md": "---\nstatus: Closed\n---\n\nThe body quoted:\n\nstatus: Active\n\n[gone](nope.md)\n",
      },
    });
    expect_run(gate(["--root", root]), 0);
    return "a closed record whose prose names status: Active is exempt";
  },
  change_scope_model: (root) => {
    write_fixture(root, { files: { "src/libs/notes.md": "# notes\n" } });
    writeFileSync(
      join(root, TAXONOMY_REL),
      readFileSync(join(root, TAXONOMY_REL), "utf8").replace("the routes and the mounts disagree", "the routes agree"),
    );
    git_commit(root);
    writeFileSync(join(root, "src/libs/notes.md"), "# notes\n\nmore\n");
    const changed = gate(["--root", root, "--scope", "change", "--base", "HEAD"]);
    expect_run(changed, 0);
    assert(!changed.out.includes("disagrees with"), "the model finding is outside the change");
    expect_run(gate(["--root", root]), 1, "disagrees with");
    append(root, FINDINGS_REL, "\n");
    expect_run(gate(["--root", root, "--scope", "change", "--base", "HEAD"]), 1, "disagrees with");
    return "change scope drops the model finding until the findings table changes";
  },
});

const SPAN_FILES = {
  "src/build/container-interface.json": "{}\n",
  "devlog/roadmap.md": "# roadmap\n",
  "docs/reference/page.md": "# page\n",
  "src/reasoning/agent/skills/note/references/x.md": "# x\n",
};

const SPAN_MANIFEST =
  JSON.stringify({
    note: "fixture",
    image: [
      { provider: "pi", source: "src/libs/", destination: "/opt/sandbox/lib/" },
      { provider: "pi", source: "src/reasoning/agent/skills/", destination: "/opt/workflow/agent/skills/" },
      { provider: "pi", source: "docs/reference/", destination: "/opt/sandbox/docs/reference/" },
    ],
    cells: [{ sources: ["src/reasoning/agent/skills/"], runtime_path: "/opt/workflow/agent/skills/", loader: "a skill root" }],
  }) + "\n";

const span_index = (file, text) =>
  index_of({
    ...SPAN_FILES,
    [MANIFEST_REL]: SPAN_MANIFEST,
    [file]: text,
  });

const span_findings = (file, text) => details(check_file_index_rules(span_index(file, text), file, text));

CASES.span_path_repo_only = () => {
  const out = span_findings("src/reasoning/agent/skills/note/SKILL.md", "See `src/build/container-interface.json`.\n");
  assert(out.includes("unreachable-span-path: src/build/container-interface.json"), "a repository path in an instruction file is a finding: " + out);
  assert(out.includes("state the rule"), "the finding names the handling: " + out);
  return "a repository path in an instruction file is a finding";
};

CASES.span_path_permitted_forms = () => {
  const file = "src/reasoning/agent/skills/note/SKILL.md";
  const cases = [
    ["sibling", "Read `references/x.md`.\n"],
    ["not a path", "Branch `feat/topic-x`.\n"],
    ["runtime", "Run `/opt/workflow/agent/modules/note/SKILL.md`.\n"],
  ];
  for (const [label, text] of cases) {
    const out = span_findings(file, text);
    assert(!out.includes("unreachable-span-path"), label + " is permitted: " + out);
  }
  const layout = span_findings(file, "Read `devlog/roadmap.md`.\n");
  assert(layout.includes("unreachable-span-path: devlog/roadmap.md"), "a project-folder path is a finding: " + layout);
  return "sibling, runtime and non-path tokens are permitted; a project-folder path is not";
};

CASES.span_path_reference_doc_is_exempt = () => {
  const file = "docs/reference/page.md";
  const out = span_findings(file, "See `src/build/container-interface.json`.\n");
  assert(!out.includes("unreachable-span-path"), "a reference doc may name a repository path: " + out);
  return "a reference doc may name a repository path";
};

CASES.index_field_set = () => {
  const model = readFileSync(join(REPO_ROOT, MODEL_REL), "utf8");
  const row = document(model).rows.find((r) => r.cells[0] === "`Index`");
  assert(row, "the model's loaded-values table names an Index row");
  const fields = [...row.cells[1].matchAll(/`([^`]+)`/g)].map((match) => match[1]).sort();
  const keys = Object.keys(index(file_walk_of({}), file_read_of({}), "/root")).sort();
  assert(
    fields.join(",") === keys.join(","),
    "the model names " + fields.join(", ") + "; index() has " + keys.join(", "),
  );
  return "the Index field list is the closed set";
};

const [id, fixture] = process.argv.slice(2);
const run = CASES[id];
if (!run) {
  console.error("reach_cases: no case " + id);
  process.exit(2);
}
try {
  process.stdout.write(run(fixture ? resolve(fixture) : undefined) + "\n");
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
