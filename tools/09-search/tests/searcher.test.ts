import { describe, it, expect } from 'vitest';
import { createSearcher, COMMON_SYNONYMS, COMPLIANCE_SYNONYMS, stem } from '../src';

interface Doc { id: string; title: string; body: string; aliases: string[]; code?: string }

const docs: Doc[] = [
  { id: 'pad', title: 'Personal account dealing', body: 'Staff trades need approval', aliases: ['PAD', 'staff dealing'] },
  { id: 'gifts', title: 'Gifts register', body: 'Record hospitality', aliases: [] },
  { id: 'n02', title: 'Notice on money laundering', body: 'Customer due diligence', aliases: ['AML notice'], code: 'SFA04-N02' },
  { id: 'n16', title: 'Notice on dealing', body: 'Best execution', aliases: [], code: 'SFA04-N16' },
];

const make = (extra = {}) => createSearcher<Doc>({
  items: docs,
  fields: { title: d => d.title, body: d => d.body, aliases: d => d.aliases, code: d => d.code },
  boost: { title: 5, aliases: 3, code: 3, body: 1 },
  aliases: d => d.aliases,
  label: d => d.title,
  codes: d => [{ value: d.title }, ...(d.code ? [{ value: d.code }] : []), ...d.aliases.map(value => ({ value, alias: true }))],
  synonyms: [...COMMON_SYNONYMS, ...COMPLIANCE_SYNONYMS],
  ...extra,
});
const ids = (s: ReturnType<typeof make>, q: string) => s.search(q).map(h => h.item.id);

describe('createSearcher', () => {
  const s = make();

  it('matches a prefix, a typo, an inflection and any word order', () => {
    expect(ids(s, 'persona')).toEqual(['pad']);
    expect(ids(s, 'regsiter')).toEqual(['gifts']);
    expect(ids(s, 'approving')).toEqual(['pad']);
    expect(ids(s, 'dealing personal')).toEqual(['pad']);
  });
  it('needs every word, ignores filler words, and returns nothing for an empty query', () => {
    expect(ids(s, 'personal gifts')).toEqual([]);
    expect(ids(s, 'how do I the gifts')).toEqual(['gifts']);
    expect(ids(s, '   ')).toEqual([]);
    expect(ids(s, 'the of')).toEqual([]);
  });
  it('uses the synonyms it is given, and none by default', () => {
    expect(ids(make({ synonyms: [['hospitality', 'entertainment']] }), 'entertainment')).toEqual(['gifts']);
    expect(ids(make({ synonyms: undefined }), 'authorise')).toEqual([]);
    expect(ids(s, 'authorise')).toEqual(['pad']);
  });
  it('puts an exact code first, with or without punctuation, and starts-with next', () => {
    expect(ids(s, 'SFA04-N02')[0]).toBe('n02');
    expect(ids(s, 'sfa04n16')[0]).toBe('n16');
    expect(s.search('pad')[0]!.tier).toBe(3);
    expect(s.search('personal')[0]!.tier).toBe(2);
  });
  it('says which alias explains a match, and nothing when the label matched', () => {
    expect(s.search('staff dealing')[0]!.matchedOn).toBe('staff dealing');
    expect(s.search('PAD')[0]!.matchedOn).toBe('PAD');
    expect(s.search('gifts')[0]!.matchedOn).toBeNull();
  });
  it('ranks a title match above a body match and breaks ties with tieBreak', () => {
    expect(ids(s, 'dealing')[0]).toBe('pad');
    const reversed = make({ tieBreak: (a: Doc, b: Doc) => b.id.localeCompare(a.id) });
    expect(ids(make(), 'sfa04')).toEqual(['n02', 'n16']);
    expect(ids(reversed, 'sfa04')).toEqual(['n16', 'n02']);
  });
  it('handles an empty list', () => {
    expect(createSearcher({ items: [] as Doc[], fields: { title: d => d.title } }).search('x')).toEqual([]);
  });
});

describe('stem', () => {
  it('joins inflections and leaves codes and short words alone', () => {
    expect(stem('approvals')).toBe(stem('approve'));
    expect(stem('sfa04')).toBe('sfa04');
    expect(stem('pad')).toBe('pad');
  });
});
