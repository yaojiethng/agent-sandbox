#!/usr/bin/env bash
# BLOCKING: exits 1 when any gate reports findings or cannot run.

set -uo pipefail

SECONDS=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$REPO_ROOT/src/libs/gate.sh"

GATES=(
  check_doc_wrap_legacy.sh
  check_document_shape.sh
  check_lib_contract.sh
  check_markdown.sh
  check_numbering.sh
  check_principle_frontmatter.sh
  check_shell.sh
)

if run_gates "$REPO_ROOT/scripts" "${GATES[@]}" check_repo.sh; then
  echo "Lint: clean in ${SECONDS}s across ${#GATES[@]} per-file gates and the repository gates"
else
  echo "Lint: one or more gates failed after ${SECONDS}s." >&2
  exit 1
fi
