#!/usr/bin/env bash
# TEST_DEADLINE: 180
# The tg-bridge module's harnesses, discovered by the suite runner.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
bash "$ROOT/workflow/tg-bridge/tests/run.sh"
