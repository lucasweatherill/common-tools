# 07 Common coding structures

The preferred stack and layout for every project: **.NET 10 / C#, React 19, Tailwind CSS 4, Vite, TypeScript**, plus the shared-component plan. Generic guidance only; nothing here is copied from one project's data or details into another.

## Baseline (measured across the repos on 2026-12-09)
| Area | Standard | Where projects stand today |
|---|---|---|
| .NET | `net10.0`, SDK pinned in `global.json` (`rollForward: latestPatch`) | All six .NET projects already on net10.0 |
| C# | `Nullable` enable, `ImplicitUsings` enable, `TreatWarningsAsErrors` true, `AnalysisLevel` latest, central package versions | AiGovernance has it all; GoalPlanning/Ballast/InsuranceMapping set only the framework, several GoalPlanning test projects turn nullable off |
| React | 19.x | Attesta, InsuranceMapping, Manhwa on 19; **Ballast on 18** |
| Tailwind | 4.x via `@tailwindcss/vite`, tokens in `@theme` | Attesta, InsuranceMapping, Manhwa on 4; **Ballast on 3 (postcss)**; GoalPlanning prototype uses the Tailwind CDN script/vendored build |
| Language | TypeScript (`strict`, `noUncheckedIndexedAccess`) for new code | Manhwa, InsuranceMapping, search kit TS; Attesta frontend is JS (leave it, new files TS) |
| Build/test | Vite 8, Vitest 5 | Attesta and the kits on both |

Migration order (cheap first): Ballast to React 19 + Tailwind 4; add the shared .NET props to GoalPlanning, Ballast, InsuranceMapping; raise nullable/warnings-as-errors per project when its warning count allows (do not flip it blind on a 4,700-line single-file simulator; agree an exception in that repo's instructions).

## .NET conventions
1. Use `templates/Directory.Build.props`, `Directory.Packages.props` (central versions, one place to bump) and `global.json` at the solution root.
2. Layers: `Domain` (no dependencies) → `Application` (ports/interfaces) → `Infrastructure` (implements ports) → `Api` (thin). Enforce with an architecture test (reference check on project references) so the rule cannot rot.
3. Environment variables read in one settings class only. Wall clock only through `IClock`. Errors through one `ApiError` shape. Dates formatted with an explicit culture.
4. Anything security-relevant (lockout, sessions, rate limits) lives in shared storage, never per-process state.
5. Secrets: environment or a git-ignored local file. Never committed, never printed.
6. Tests: xunit; a test that touches storage uses a disposable database whose connection string comes from an environment variable and is skipped loudly (not passed) when absent.

## Front-end conventions
1. One `src/index.css`: `@import "tailwindcss"; @import "./tokens.css";` then `@theme { … }` mapping Tailwind colours to token variables (`templates/theme.css`). Brand values live in one `tokens.json` per product; shared components read CSS variables only, so they re-theme without forks.
2. Components import from the shared package (`@common/ui`), not local copies. Product-local components are for product-specific screens only. No second palette, no second button.
3. Pages load lazily (`React.lazy`) except the sign-in path. Large pages split by tab into a folder with a context, not a long prop list.
4. Failed reads are surfaced (banner/toast) and an "all clear" message is shown only after a successful load.
5. Accessibility baseline: every control has a visible label tied by `for`/`id`, focus is visible, dialogs trap and restore focus, status messages use roles (`status`, `alert`), touch targets at least 44px on touch screens.
6. Search is `@common/search` (09); navigation is the command palette (10).
7. Lint clean (oxlint or eslint with `no-undef`), `tsc --noEmit` clean, Vitest for logic, one Playwright journey per critical flow (see the CI/tests tools, 03 and 04).
8. Tailwind templates: `templates/vite.config.ts`, `templates/tsconfig.base.json`.

## Proposed shared components (`@common/ui`, to be created)
The Attesta suite UI package already contains a working, product-neutral set (Button, Input/Select/Textarea/Field, Card, Modal with focus management, Badge, Table/TableContainer, DateInput, Navigation, Menu, Toast/Notice/Loading/ErrorNotice/Empty, PageTitle, ask-dialog). Proposal, in priority order:

| # | Component | Source | Work needed |
|---|---|---|---|
| 1 | Tokens + Tailwind theme + Inter font | Attesta suite UI | Rename variable prefix from product name to `--ui-*`, keep tokens as input per product |
| 2 | Button, Input, Select, Textarea, Field | Attesta | Convert to TypeScript, drop legacy inline-style helpers |
| 3 | Modal, Menu, Toast, Notice, Loading, ErrorNotice, Empty | Attesta | Same; add a11y tests |
| 4 | Table, TableContainer, DateInput, Navigation | Attesta | Same |
| 5 | Command palette (10) and Search (09) | done in this folder | Browser test in first adopter |
| 6 | Voice/speech input, OCR upload (tools 05, 06) | other threads | Consume `@common/ui` Field and Notice |

Rules for the package: no product names, routes, roles or data; peer-depends on React 19; versioned and distributed through a private registry (or git tag) so a product pins a reviewed version; changing a component means running the consuming products' tests. Do not copy source into products.

## ISO 27001 notes
- The library holds code and guidance only. No customer data, tenant data, secrets, or product-specific regulatory content.
- A product adopts a pinned version; updates are reviewed (changelog, tests) before the pin moves. Each product's own checks decide whether to take an update.
- No component phones home; no analytics or logging of user input in shared code.
