#!/usr/bin/env bash
# Applies the repository settings that a GitHub template does not copy.
# Safe to run repeatedly: every setting is set to the state below, nothing accumulates.
# Run it only once the CI workflow is on main. Before that the required checks never report
# and no pull request can be merged.
# Requires an authenticated gh. Branch protection on private repos needs a paid GitHub plan.
set -euo pipefail

repo="$(gh repo view --json nameWithOwner -q .nameWithOwner)"

gh repo edit "$repo" \
  --enable-rebase-merge \
  --enable-squash-merge=false \
  --enable-merge-commit=false \
  --delete-branch-on-merge

gh label create test-change-approved --repo "$repo" --force \
  --color 0E8A16 --description "User approved changes to existing test cases"

# Names of the jobs in .github/workflows/ci.yml and test-change-guard.yml.
# A skipped guard (label test-change-approved) counts as passed.
required_checks='["Format", "Lint", "Typecheck", "Tests", "Build", "E2E", "guard"]'

gh api --method PUT "repos/$repo/branches/main/protection" --input - <<JSON
{
  "required_status_checks": { "strict": false, "contexts": $required_checks },
  "enforce_admins": true,
  "required_pull_request_reviews": { "required_approving_review_count": 0 },
  "restrictions": null,
  "required_linear_history": true,
  "allow_force_pushes": false,
  "allow_deletions": false
}
JSON

echo "Done: merge settings, label and branch protection for $repo"
