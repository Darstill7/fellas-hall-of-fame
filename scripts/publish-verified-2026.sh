#!/usr/bin/env bash
# Run after staging and checking the provider data in a disposable checkout.
set -euo pipefail
mode=${1:?roster or postseason}
case "$mode" in
  roster|postseason) ;;
  *) exit 2 ;;
esac
state=$(node scripts/verified-release.mjs "$mode")
if [[ $state == UNCHANGED ]]; then
  echo "No new transactions or roster changes. Last published observation is under one day old." >> "$GITHUB_STEP_SUMMARY"
  exit 0
fi
[[ $state == VERIFIED ]]
node scripts/test-verified-release.mjs
node scripts/test-season-boundary.mjs
node scripts/verify-source-status-page.mjs
node scripts/build-roster-budget-2026.mjs --check
node scripts/build-2026-shitter-bowl.mjs --check
node scripts/verify-2026-season-close.mjs
node scripts/check-hub.mjs
node scripts/build-commissioner-health.mjs
node scripts/test-hub-draft.mjs
git diff --cached --stat >> "$GITHUB_STEP_SUMMARY"
if [[ ${2:-} == --rehearse ]]; then
  echo "Read-only rehearsal passed" >> "$GITHUB_STEP_SUMMARY"
  exit 0
fi
[[ $# == 1 && $GITHUB_REPOSITORY == Darstill7/fellas-hall-of-fame ]]
[[ $GITHUB_REF == refs/heads/main && $GITHUB_EVENT_NAME =~ ^(schedule|workflow_dispatch)$ ]]
[[ $(git rev-parse HEAD) == "$GITHUB_SHA" ]]
[[ $(git ls-remote origin refs/heads/main | cut -f1) == "$GITHUB_SHA" ]]
[[ $(node scripts/verified-release.mjs "$mode") == VERIFIED ]]
# Check the Pages source before writing. Respect branch rules and reject concurrent pushes.
source_branch=$(gh api "repos/$GITHUB_REPOSITORY/pages" --jq '.source.branch')
[[ $source_branch == main ]]
git -c user.name=github-actions[bot] -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit -m "Publish verified 2026 $mode data"
PAGES_DEPLOY_SHA=$(git rev-parse HEAD)
export PAGES_DEPLOY_SHA
git push origin HEAD:refs/heads/main
echo "Committed $mode update $PAGES_DEPLOY_SHA. Checking publication." >> "$GITHUB_STEP_SUMMARY"
# A workflow-token push may not start a Pages build.
gh api --method POST "repos/$GITHUB_REPOSITORY/pages/builds" --silent
node scripts/verify-pages-release-parity.mjs
[[ $(git ls-remote origin refs/heads/main | cut -f1) == "$PAGES_DEPLOY_SHA" ]]
echo "Published and verified $mode update $PAGES_DEPLOY_SHA" >> "$GITHUB_STEP_SUMMARY"
