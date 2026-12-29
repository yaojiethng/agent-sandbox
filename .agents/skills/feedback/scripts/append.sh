#!/usr/bin/env bash
# Append one fixed-format [A] entry to devlog/AGENT_FEEDBACK.md.
#
# Usage:
#   append.sh --title TITLE --scoped SCOPED --mitigation MITIGATION \
#             [--legacy LEGACY] < body
#
# The body is read from standard input. The script writes the date, heading,
# fenced fields and body as one entry, and refuses without touching the file
# on invalid input.

set -euo pipefail

usage() {
  printf '%s\n' "usage: append.sh --title TITLE --scoped SCOPED --mitigation MITIGATION [--legacy LEGACY]" >&2
  printf '%s\n' "the body is read from standard input" >&2
}

die() {
  printf 'feedback append: %s\n' "$1" >&2
  exit 1
}

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
RECORD="$REPO_ROOT/devlog/AGENT_FEEDBACK.md"

title=""
scoped=""
mitigation=""
legacy="none"

while (( $# > 0 )); do
  case "$1" in
    --title|--scoped|--mitigation|--legacy)
      if (( $# < 2 )); then
        usage
        exit 2
      fi
      case "$1" in
        --title) title="$2" ;;
        --scoped) scoped="$2" ;;
        --mitigation) mitigation="$2" ;;
        --legacy) legacy="$2" ;;
      esac
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      printf 'feedback append: unknown argument: %s\n' "$1" >&2
      usage
      exit 2
      ;;
  esac
done

[[ -n "$title" ]] || die "title is required"
[[ -n "$scoped" ]] || die "scoped is required"
[[ -n "$mitigation" ]] || die "mitigation is required"
[[ -n "$legacy" ]] || die "legacy must not be empty; omit it for none"

for field in title scoped mitigation legacy; do
  value="${!field}"
  if [[ "$value" == *$'\n'* || "$value" == *$'\r'* ]]; then
    die "$field must be one line"
  fi
done

body="$(cat)"
if [[ -z "${body//[[:space:]]/}" ]]; then
  die "body is required on standard input"
fi

[[ -f "$RECORD" ]] || die "feedback record not found at $RECORD"

separator=""
if [[ -s "$RECORD" ]]; then
  tail_hex="$(tail -c 2 "$RECORD" | od -An -tx1 | tr -d ' \n')"
  case "$tail_hex" in
    *0a0a) separator="" ;;
    *0a) separator=$'\n' ;;
    *) separator=$'\n\n' ;;
  esac
fi

{
  printf '%s' "$separator"
  printf '## [A] %s  --  %s\n\n' "$(date +%F)" "$title"
  printf '```text\n'
  printf 'state: open\n'
  printf 'scoped: %s\n' "$scoped"
  printf 'legacy: %s\n' "$legacy"
  printf 'mitigation: %s\n' "$mitigation"
  printf '```\n\n'
  printf '%s\n' "$body"
} >> "$RECORD"
