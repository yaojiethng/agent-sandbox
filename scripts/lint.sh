#!/usr/bin/env bash
# scripts/lint.sh
# Per-file gate. Runs the rules that hold one file to a rule by itself, with a
# shared exemption source (the manifest or the record layout) as config, and
# calls the repository-level gate (scripts/check_repo.sh) for the rules whose
# verdict needs world granularity: the whole tree, the manifest, the record
# layout, another document or git history.
#
# Runs the ShellCheck gate (check_shell.sh), the sourced-library contract gate
# (check_lib_contract.sh), the Markdown gate (check_markdown.sh), the
# instruction-document gate (check_document_shape.sh), the
# principle-frontmatter gate (check_principle_frontmatter.sh), the legacy wrap
# gate (check_doc_wrap_legacy.sh) and the numbering gate (check_numbering.sh).
# BLOCKING: exits 1 when any gate reports findings or cannot run.
#
# All gates always run, so a failure in one never hides the others. The gates
# run concurrently (background jobs), which cuts the wall time; each gate's
# output is captured to a temp file and printed on completion, so the report is
# deterministic despite the concurrency. The exit code is a verdict, not a
# count: 0 = all clean, 1 = at least one failed (see
# pattern p-14).

set -uo pipefail

SECONDS=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

GATES=(
  check_doc_wrap_legacy.sh
  check_document_shape.sh
  check_lib_contract.sh
  check_markdown.sh
  check_numbering.sh
  check_principle_frontmatter.sh
  check_shell.sh
)

OUT_DIR=$(mktemp -d "${TMPDIR:-/tmp}/lint.XXXXXX") || exit 1
trap 'rm -rf "$OUT_DIR"' EXIT

pids=()
idx=0
for gate in "${GATES[@]}"; do
  bash "$REPO_ROOT/scripts/$gate" > "$OUT_DIR/g.$idx" 2>&1 &
  pids+=("$!")
  idx=$((idx + 1))
done
bash "$REPO_ROOT/scripts/check_repo.sh" > "$OUT_DIR/repo" 2>&1 &
repo_pid=$!

rc=0
for (( j = 0; j < ${#pids[@]}; j++ )); do
  if ! wait "${pids[$j]}"; then
    rc=1
  fi
  cat "$OUT_DIR/g.$j"
done
if ! wait "$repo_pid"; then
  rc=1
fi
cat "$OUT_DIR/repo"

# Each gate reports its own wall time in a bracket; the umbrella adds a total
# so a whole-lint run shows one number alongside the per-gate numbers.
if (( rc == 0 )); then
  echo "Lint: clean in ${SECONDS}s across ${#GATES[@]} per-file gates and the repository gates"
else
  echo "Lint: one or more gates failed after ${SECONDS}s." >&2
fi
exit "$rc"
