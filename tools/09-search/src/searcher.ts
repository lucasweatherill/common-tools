import MiniSearch from 'minisearch';
import { normKey, normTight, stem, words, wordsWithJoinedCodes } from './text';
import { buildSynonymMap, type SynonymGroups } from './synonyms';

const DEFAULT_STOPWORDS = ['a', 'an', 'the', 'of', 'to', 'for', 'in', 'on', 'and', 'or', 'is', 'are', 'my', 'me', 'i', 'how', 'do', 'does', 'can', 'what', 'where', 'with', 'from', 'about', 'it'];

/** A name or code an item can be looked up by. `alias` ones are shown to explain a match ("alias “PAD” · …"). */
export interface CodeValue {
  value: string;
  alias?: boolean;
}

export interface SearcherConfig<T> {
  items: readonly T[];
  /** What each field is made of. Several strings are joined. A field listed in `boost` is searched; so are all the others. */
  fields: Record<string, (item: T) => string | readonly string[] | null | undefined>;
  /** Field weights, e.g. { title: 5, body: 1 }. A field left out counts 1. */
  boost?: Record<string, number>;
  /** Alternative names, used to say why an item matched when its own label did not. */
  aliases?: (item: T) => readonly string[] | undefined;
  /** The item's own name: a match in it needs no alias to explain it. */
  label?: (item: T) => string;
  /**
   * Names and reference codes that deserve an exact-match boost: an item whose code equals the query ranks first
   * (tier 3), then one that starts with it (tier 2), however the words around it score. Matching ignores case,
   * punctuation and spaces, so "sfa04n02" finds "SFA04-N02".
   */
  codes?: (item: T) => readonly CodeValue[] | undefined;
  /** Groups of words that mean the same. Default none; start from COMMON_SYNONYMS and add the product's own. */
  synonyms?: SynonymGroups;
  /** Words ignored in queries and text. Default: a short English list. */
  stopwords?: Iterable<string>;
  /** Breaks ties between equally scored items. Default keeps the order of `items`. */
  tieBreak?: (a: T, b: T) => number;
  /** Shortest word that matches as a prefix, and shortest that tolerates a typo. Defaults 3 and 5. */
  prefixFrom?: number;
  fuzzyFrom?: number;
}

export interface Hit<T> {
  item: T;
  /** Position of the item in `items`. */
  index: number;
  /** 3 exact code, 2 code starts with the query, 0 otherwise. */
  tier: number;
  score: number;
  /** The alias that explains the match; null when the label itself matched, or the item has no aliases. */
  matchedOn: string | null;
  /** The index words that matched. */
  terms: string[];
}

export interface Searcher<T> {
  /** Ranked hits, best first. An empty query returns []; the caller decides what "no query" shows. */
  search(query: string): Hit<T>[];
}

function asText(value: string | readonly string[] | null | undefined): string {
  if (value == null) return '';
  return typeof value === 'string' ? value : value.join(' ; ');
}

/**
 * Build a searcher over a list of items. Matches the start of a word as you type, forgives a typo, treats "approve" and
 * "approvals" alike, needs every word of the query in any order, ranks by field weight, widens words with synonyms,
 * and puts an exact reference code first. Cheap enough to rebuild when the list changes (hundreds of items).
 */
export function createSearcher<T>(config: SearcherConfig<T>): Searcher<T> {
  const { items, fields, boost = {}, aliases, label, codes, tieBreak } = config;
  const prefixFrom = config.prefixFrom ?? 3;
  const fuzzyFrom = config.fuzzyFrom ?? 5;
  const stop = new Set(config.stopwords ?? DEFAULT_STOPWORDS);
  const synonyms = buildSynonymMap(config.synonyms ?? []);
  const names = Object.keys(fields);

  const mini = new MiniSearch<Record<string, unknown>>({
    fields: names,
    idField: 'id',
    tokenize: wordsWithJoinedCodes,
    // Index the word as written (so a half-typed word matches by prefix) and its stem (so inflections match).
    processTerm: (t) => { const w = t.toLowerCase(); return stop.has(w) ? null : [w, stem(w)]; },
    searchOptions: { boost },
  });
  mini.addAll(items.map((item, id) => {
    const doc: Record<string, unknown> = { id };
    for (const name of names) doc[name] = asText(fields[name]!(item));
    return doc;
  }));

  function variants(word: string): string[] {
    const out = new Set([word, stem(word)]);
    for (const key of [word, stem(word)]) for (const s of synonyms.get(key) ?? []) { out.add(s); out.add(stem(s)); }
    return [...out];
  }

  function codeMatch(item: T, qk: string, qt: string): { tier: number; matchedOn: string | null } {
    let best = 0;
    let matchedOn: string | null = null;
    for (const c of codes?.(item) ?? []) {
      if (!c.value) continue;
      const vk = normKey(c.value);
      const vt = normTight(c.value);
      let s = 0;
      if (vk === qk || vt === qt) s = 3;
      else if (vk.startsWith(qk) || vt.startsWith(qt)) s = 2;
      if (s > best) { best = s; matchedOn = c.alias ? c.value : null; }
    }
    return { tier: best, matchedOn };
  }

  function explain(item: T, terms: string[]): string | null {
    const list = aliases?.(item);
    if (!list?.length || !terms.length) return null;
    const covers = (text: string, term: string) => words(text).some(t => t.startsWith(term) || stem(t) === term);
    const own = label?.(item) ?? '';
    if (terms.some(t => covers(own, t))) return null;
    let best: string | null = null;
    let bestCount = 0;
    for (const alias of list) {
      const count = terms.filter(t => covers(alias, t)).length;
      if (count > bestCount) { best = alias; bestCount = count; }
    }
    return best;
  }

  return {
    search(query) {
      let list = words(query);
      const meaningful = list.filter(w => !stop.has(w));
      if (meaningful.length) list = meaningful;
      if (!list.length) return [];

      const found = new Map<number, { score: number; terms: string[] }>();
      const results = mini.search(
        { combineWith: 'AND', queries: list.map(w => ({ combineWith: 'OR', queries: variants(w) })) },
        {
          tokenize: (t) => [t],   // already split above
          processTerm: (t) => t,
          prefix: (t) => t.length >= prefixFrom,
          fuzzy: (t) => (t.length >= fuzzyFrom ? 0.2 : false),
        },
      );
      for (const r of results) found.set(r.id as number, { score: r.score, terms: Object.keys(r.match) });

      const qk = normKey(query);
      const qt = normTight(query);
      const hits: Hit<T>[] = [];
      items.forEach((item, index) => {
        const code = qk && qt && codes ? codeMatch(item, qk, qt) : { tier: 0, matchedOn: null };
        const m = found.get(index);
        if (!m && !code.tier) return;
        const terms = m?.terms ?? [];
        hits.push({ item, index, tier: code.tier, score: m?.score ?? 0, terms, matchedOn: code.tier ? code.matchedOn : explain(item, terms) });
      });

      return hits.sort((a, b) =>
        b.tier - a.tier
        || b.score - a.score
        || (tieBreak ? tieBreak(a.item, b.item) : 0)
        || a.index - b.index);
    },
  };
}
