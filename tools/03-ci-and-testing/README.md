# Common CI and testing approach

Library items 3 (common CI) and 4 (local-first testing) share this folder because the two are one mechanism. Copy `templates/local/*` to a project root (hooks into `.githooks/`) and `templates/github/*` into its `.github/`.

Status: v1 (2026-12-09). Owner: whoever maintains the common tools library. Applies to every project; each project keeps its own copy of the templates and its own data. Nothing in this folder refers to any specific project, and nothing should be copied *between* projects, only from this library into them (ISO 27001: segregation of project data).

## Principles

1. **Local first, GitHub second.** Developers' machines run the full relevant test set before code leaves them. GitHub Actions runs a small, independent confirmation, not the whole suite. Local runs cost no Actions minutes.
2. **Proof travels with the commit.** A local run writes a receipt naming the exact commit SHA. The pre-push hook refuses to push `main` (and optionally any branch) without a passing receipt for that SHA.
3. **GitHub verifies independently.** Because a local receipt can be forged or stale, GitHub still does a clean build, a smoke subset, dependency audit and secret scan on every PR and on `main`. This is the control that does not depend on the developer's machine.
4. **Tiered tests.** Every project defines tiers (below) and says which run where.
5. **Fail closed.** A missing tool, unreadable config or scanner error is a failure, never a pass.
6. **No secrets in CI config.** Use environment-scoped GitHub secrets, `persist-credentials: false`, least-privilege `permissions`, and pin third-party actions to full commit SHAs.
7. **Don't rerun what already passed.** If no file or dependency changed since a passing run, reuse the result. After a failure, rerun only the failing tests until fixed, then one final broader run.

## Test tiers

| Tier | What | Runs locally | Runs on GitHub |
|---|---|---|---|
| T0 Static | format, lint, type check, build, secret scan | pre-commit (fast parts) and pre-push | yes (clean build + lint) |
| T1 Unit / pure | no I/O, seconds | pre-push | only if cheap |
| T2 Journey / integration | real database or fake server, a few critical end-to-end workflows asserting persisted outcomes, permissions, audit and failure recovery | pre-push on the affected set; full set before merging to `main` | **smoke subset only** (a short, named list) |
| T3 Full suite | everything, including slow/browser/diagnostic suites | on demand, and before release | no (or weekly schedule) |
| T4 Security and dependency | vulnerability audit, secret scan, SAST/container scan | weekly or before release, locally if tools exist | yes: every PR, `main`, and a weekly schedule |

Test-writing policy: prefer one complete workflow assertion over many tiny tests; extend an existing journey before adding one; don't test reversible low-impact UI details. For code that signs, encodes bytes or makes money/safety decisions, add a test per change and break the code once to prove the test fails.

## Local-first mechanism

Files in `templates/local/`:

- `ci-profile.example.json` – the project's declared commands per tier and which paths trigger which tier.
- `local-verify.mjs` – reads `ci-profile.json`, runs the chosen tier, and writes `tmp/local-verify/receipt.json` containing commit SHA, tier, commands, exit codes and timestamps. Refuses to record a pass on a dirty tree.
- `hooks/pre-commit` – runs T0 fast checks on staged files only.
- `hooks/pre-push` – for pushes to protected refs, requires a passing receipt for the exact pushed SHA; otherwise runs `local-verify` (or tells the developer to).
- `install-hooks.sh` – installs the hooks for a clone (`git config core.hooksPath .githooks`; hooks are committed so they are reviewed).

Rules: the hook never bypasses itself with `--no-verify` in routine work. If a hook must be skipped (e.g. docs-only change), say so in the commit message and let GitHub's smoke run be the check. Receipts live in an ignored `tmp/` and are never committed.

## GitHub Actions approach

Templates in `templates/github/workflows/`:

- `ci-dotnet.yml` – clean restore, NuGet vulnerability audit, Release build with warnings as errors, smoke-tier tests with an optional PostgreSQL service.
- `ci-node.yml` – `npm ci`, `npm audit`, lint, build, unit tests.
- `security.yml` – full-history secret scan (gitleaks, pinned), dependency review on PRs, weekly schedule.
- `../dependabot.yml` – weekly updates for actions, NuGet, npm.

Common rules baked in: `permissions: contents: read`; concurrency group that cancels superseded PR runs; path filters so docs-only changes skip builds; job `timeout-minutes`; dependency caching; artifacts retained 14 days; no deploy from PR events. Replace every `uses:` `@v*` with the full commit SHA when you adopt a template (look it up; do not trust a tag) and keep a trailing `# vN` comment. The templates ship with tags so they stay readable; the adoption checklist makes pinning a required step.

Reducing minutes: smoke subset only; `paths-ignore` for docs; `cancel-in-progress` on PRs; no matrix unless needed; one reusable build reused by release jobs; schedule heavy checks weekly, not per push.

## Branch protection (per repository, set in GitHub settings)

Require the CI and security checks on `main`, require a PR, disallow force-push and deletion, require review for changes under `.github/` and `.githooks/` and for any security-exception file.

## Adoption checklist for a project

1. Copy `templates/` pieces you need into the project (not the other way round).
2. Write `ci-profile.json`: commands per tier, smoke list (names of the few critical journeys).
3. Run `sh .githooks/install-hooks.sh` once per clone.
4. Pin action SHAs; set branch protection; enable Dependabot and secret scanning.
5. Record in the project's own docs which journeys are the smoke list and why. Keep that in the project; do not copy it back here.
6. Review quarterly: Actions minutes used, flaky tests, skipped hooks. Update this library if a better pattern emerges.

## ISO 27001 mapping (guidance only, not a certification claim)

Change management and separation of environments (A.8.31–8.32) via PR gates and protected `main`; secure development and testing (A.8.25, 8.29) via tiers and independent GitHub verification; secrets and configuration (A.8.24, 8.9) via no-secrets rules and pinned actions; vulnerability management (A.8.8) via audits and scheduled scans; logging of build evidence via receipts and retained reports. Control numbers follow ISO/IEC 27001:2022 Annex A; confirm against the current standard when citing.
