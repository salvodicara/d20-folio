#!/usr/bin/env bash
# The CI gate's verdict: pass only when every CI job it needs ended "success".
#
# A docs-only pull request skips STEPS inside jobs (scripts/ci/change-scope.ts), and a
# job whose skipped steps were skipped on purpose still ends "success", so it passes.
# A JOB that is skipped, cancelled or failed fails the gate: no job in ci.yml is ever
# skipped as a whole, so a skipped job means something did not run. An empty list
# fails too (fail closed).
#
# Usage: scripts/ci/gate.sh <result> [<result> ...]   (GitHub's needs.*.result values)
set -u
[ "$#" -gt 0 ] || { echo "✗ no job results to judge"; exit 1; }
echo "job results: $*"
for result in "$@"; do
  [ "$result" = success ] || { echo "✗ a CI job ended '$result'"; exit 1; }
done
echo "✓ every CI job succeeded"
