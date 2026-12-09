# 10 Command palette (`@common/command-palette`)

One navigation model and one accessible React component so every tool is navigated the same way: **Ctrl/Cmd+K**, type, Up/Down, Enter, Esc. Built on `@common/search` (09).

## What is common
- `createPaletteIndex(items, options)`: ranked, grouped results; empty query shows recents only; per-group limits; host-chosen group order.
- `createRecents(storage, identity)`: recent ids, newest first, per signed-in identity, local to the browser.
- `<CommandPalette />`: combobox + listbox ARIA, `aria-activedescendant`, status for screen readers, IME-safe Enter, no-wrap arrow keys, "alias “x” · hint" explanation of matches.
- `useCommandPaletteShortcut(toggle)`: the Ctrl/Cmd+K binding.

## What stays in the product
Routes, labels, permissions, and navigation. The host builds `PaletteItem[]` from its own route table **after** filtering by what the signed-in person may see; the palette never decides access and cannot show an item it was not given. `onSelect` navigates (React Router, `location`, or a callback) and records the recent.

```tsx
const index = useMemo(() => createPaletteIndex(visibleItems, { groupOrder: ['Actions', 'Pages', 'Help'] }), [visibleItems]);
const recents = useMemo(() => createRecents(localStorage, user.id), [user.id]);
<CommandPalette open={open} onClose={close} index={index} recentIds={recents.list()}
  onSelect={item => { recents.record(item.id); item.href ? navigate(item.href) : item.run?.(); }} />
```

## Conventions for all products
1. Groups, in this order where they exist: **Actions, Pages, Records, Help**. Use these names so the palette reads the same everywhere.
2. Every page reachable from the main navigation is a palette item; labels match the navigation labels exactly; common alternative names go in `aliases`.
3. Records (clients, projects, plans) are searched only after 2+ characters and only from data the person already may read; never fetch on every keystroke without debounce.
4. Theming via CSS variables `--cp-surface --cp-ink --cp-muted --cp-line --cp-accent-soft`, mapped from each product's brand tokens (see 07). No product-local palette component.
5. No analytics or query logging by default. If a product learns from misses (Attesta does), that is product code and must not log the query text of other tenants.

## Status
Model and recents are unit-tested (7 tests, typecheck clean). The React component is typechecked but not yet browser-tested: adopt it first in one product and add a Playwright check there before relying on it. Attesta's existing palette (`CommandPalette.jsx`, ~320 lines with Attesta-specific sources) is the reference; migrating it means replacing its list/keyboard/render code with this component and keeping its sources as `PaletteItem` builders.
