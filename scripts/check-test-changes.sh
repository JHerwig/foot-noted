#!/usr/bin/env bash
# Fails if existing test files were modified, renamed or deleted since the given base.
# Works on file level: adding a case to an existing test file is flagged too.
set -euo pipefail

base="${1:?usage: check-test-changes.sh <base-ref>}"
pattern='(^|/)(tests?|__tests__|e2e)/|\.(test|spec)\.[^/]+$'

changed="$(git diff --name-only --no-renames --diff-filter=MD "$base...HEAD")"
flagged="$(grep -E "$pattern" <<<"$changed" || true)"

if [[ -z "$flagged" ]]; then
  echo "No existing test files changed."
  exit 0
fi

echo "Existing test files were changed. This needs an approved issue and the label 'test-change-approved':"
echo "$flagged"
exit 1
