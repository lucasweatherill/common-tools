import { createSearcher } from '@common/search';
import type { SynonymGroups } from '@common/search';

/** One thing the palette can open or run. The host builds these from its own routes and permissions. */
export interface PaletteItem {
  /** Stable id, unique in the list. Recents are stored by id. */
  id: string;
  label: string;
  /** Section heading, e.g. "Pages", "Actions", "Help". */
  group: string;
  /** Small secondary text, e.g. the path. */
  hint?: string;
  /** Other names people use for it. Matched, and shown when they explain the match. */
  aliases?: readonly string[];
  /** Extra searchable words that are not shown. */
  keywords?: readonly string[];
  /** Exact reference codes (ticket numbers, clause numbers) that should rank first. */
  codes?: readonly string[];
  /** Navigation target. The host decides how to navigate (router, location). */
  href?: string;
  /** Alternatively a host-supplied action. */
  run?: () => void;
}

export interface PaletteResult {
  item: PaletteItem;
  /** Alias that explains the match, or null. */
  matchedOn: string | null;
  /** True when listed because it was recently used (empty query only). */
  recent: boolean;
}

export interface PaletteSection { group: string; results: PaletteResult[] }

export interface PaletteIndexOptions {
  synonyms?: SynonymGroups;
  /** Most results shown per group while searching. Default 6. */
  maxPerGroup?: number;
  /** Most recents shown on an empty query. Default 6. */
  maxRecent?: number;
  /** Group order. Groups not listed follow in first-seen order. */
  groupOrder?: readonly string[];
}

export interface PaletteIndex {
  /** Empty query: recents (if any) then nothing else; a typed query: ranked, grouped results. */
  query(text: string, recentIds?: readonly string[]): PaletteSection[];
}

/**
 * Build the index once per item list. The host filters items by permission BEFORE passing them in:
 * the palette never decides who may see a page, and never shows an item it was not given.
 */
export function createPaletteIndex(items: readonly PaletteItem[], options: PaletteIndexOptions = {}): PaletteIndex {
  const { maxPerGroup = 6, maxRecent = 6, groupOrder = [] } = options;
  const byId = new Map(items.map(i => [i.id, i]));
  const searcher = createSearcher<PaletteItem>({
    items,
    fields: { label: i => i.label, aliases: i => i.aliases, keywords: i => i.keywords, hint: i => i.hint },
    boost: { label: 5, aliases: 3, keywords: 1.5, hint: 1 },
    aliases: i => i.aliases,
    label: i => i.label,
    codes: i => [{ value: i.label }, ...(i.codes ?? []).map(value => ({ value })), ...(i.aliases ?? []).map(value => ({ value, alias: true }))],
    synonyms: options.synonyms,
  });
  const rank = (g: string) => { const n = groupOrder.indexOf(g); return n < 0 ? groupOrder.length : n; };

  return {
    query(text, recentIds = []) {
      if (!text.trim()) {
        const results = recentIds.map(id => byId.get(id)).filter((i): i is PaletteItem => !!i).slice(0, maxRecent)
          .map(item => ({ item, matchedOn: null, recent: true }));
        return results.length ? [{ group: 'Recent', results }] : [];
      }
      const sections = new Map<string, PaletteResult[]>();
      for (const h of searcher.search(text)) {
        const list = sections.get(h.item.group) ?? [];
        if (list.length < maxPerGroup) list.push({ item: h.item, matchedOn: h.matchedOn, recent: false });
        sections.set(h.item.group, list);
      }
      return [...sections.entries()]
        .map(([group, results], order) => ({ group, results, order }))
        .sort((a, b) => rank(a.group) - rank(b.group) || a.order - b.order)
        .map(({ group, results }) => ({ group, results }));
    },
  };
}

/** The flat keyboard order of a sectioned result list. */
export const flatten = (sections: readonly PaletteSection[]): PaletteResult[] => sections.flatMap(s => s.results);

/** Move the highlighted position by `delta`, stopping at the ends (no wrap, so Up at the top does not jump away). */
export const moveActive = (current: number, delta: number, count: number): number =>
  count === 0 ? 0 : Math.min(count - 1, Math.max(0, current + delta));
