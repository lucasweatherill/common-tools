# 09 Search (`@common/search`)

Forgiving in-browser search for any product: matches word starts as you type, forgives typos (words of 5+ letters), treats `approve`/`approved`/`approvals` alike, needs every word in any order, ignores filler words, weights fields, widens with synonym groups, and ranks an exact reference code first (`sfa04n02` finds `SFA04-N02`). `matchedOn` says which alias explained a match.

Origin: generalised from the search kit built for Attesta (generic code only, no Attesta data or vocabulary). Thin layer over MiniSearch 7. English only; fine for up to a few thousand items; no network, storage or DOM access.

## Use
```ts
import { createSearcher, COMMON_SYNONYMS } from '@common/search';
const s = createSearcher({
  items, fields: { title: x => x.title, body: x => x.summary }, boost: { title: 5, body: 1 },
  aliases: x => x.aliases, label: x => x.title,
  codes: x => [{ value: x.ref }],
  synonyms: [...COMMON_SYNONYMS, ['invoice', 'bill']],
});
s.search('invoce');   // ranked hits: { item, index, tier, score, matchedOn, terms }
```
Empty query returns `[]`; what "no query" shows is the caller's decision. Visibility rules (roles, tenants) are the caller's: filter items before indexing or filter hits after.

## Install in a product
`"@common/search": "file:<path to>/tools/09-search"` (until the library is published to a private registry), then `npm install --legacy-peer-deps` (npm 10 `edgesOut` bug, not this package). Vite dev server must be allowed to read the folder (`server.fs.allow`). The package exports TypeScript source; the app's bundler compiles it.

## Rules
- Product vocabulary stays in the product. `COMMON_SYNONYMS` is generic; `COMPLIANCE_SYNONYMS` is an opt-in extra for assurance/compliance products.
- Never index data the user may not see; never send queries to a server from this package.
- `npm run typecheck && npm test` must pass before a change is adopted; each product reruns its own search tests after a ranking change.

## Status
8 tests pass; typecheck clean. Migration note for Attesta: its `@attesta/search` can switch to this package by changing the import; the only API difference is that `COMMON_SYNONYMS` is now smaller (the compliance groups moved to `COMPLIANCE_SYNONYMS`).
