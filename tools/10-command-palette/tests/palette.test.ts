import { describe, it, expect } from 'vitest';
import { createPaletteIndex, createRecents, flatten, moveActive, type PaletteItem } from '../src';

const items: PaletteItem[] = [
  { id: 'home', label: 'Dashboard', group: 'Pages', hint: '/' },
  { id: 'users', label: 'Team members', group: 'Pages', hint: '/users', aliases: ['people'] },
  { id: 'new-user', label: 'Invite a team member', group: 'Actions' },
  { id: 'help-sso', label: 'Setting up single sign-on', group: 'Help' },
];
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };

describe('palette index', () => {
  const idx = createPaletteIndex(items, { groupOrder: ['Actions', 'Pages', 'Help'] });
  it('shows only recents on an empty query, and skips ids it was not given', () => {
    expect(idx.query('', [])).toEqual([]);
    const s = idx.query('  ', ['users', 'gone']);
    expect(s).toHaveLength(1);
    expect(s[0]!.results.map(r => r.item.id)).toEqual(['users']);
  });
  it('groups results in the host order and explains alias matches', () => {
    const s = idx.query('team');
    expect(s.map(x => x.group)).toEqual(['Actions', 'Pages']);
    const p = idx.query('people')[0]!.results[0]!;
    expect(p.item.id).toBe('users');
    expect(p.matchedOn).toBe('people');
  });
  it('limits results per group', () => {
    const many = Array.from({ length: 20 }, (_, n) => ({ id: 'x' + n, label: 'Report ' + n, group: 'Pages' }));
    expect(createPaletteIndex(many, { maxPerGroup: 3 }).query('report')[0]!.results).toHaveLength(3);
  });
  it('never returns an item it was not given', () => {
    expect(flatten(createPaletteIndex(items.filter(i => i.id !== 'users')).query('team')).map(r => r.item.id)).toEqual(['new-user']);
  });
});

describe('moveActive', () => {
  it('stops at the ends and copes with no results', () => {
    expect(moveActive(0, -1, 3)).toBe(0);
    expect(moveActive(2, 1, 3)).toBe(2);
    expect(moveActive(0, 1, 0)).toBe(0);
  });
});

describe('recents', () => {
  it('keeps newest first, without duplicates, up to max, per identity', () => {
    const st = mem();
    const a = createRecents(st, 'alice', { max: 2 });
    a.record('x'); a.record('y'); a.record('x'); a.record('z');
    expect(a.list()).toEqual(['z', 'x']);
    expect(createRecents(st, 'bob').list()).toEqual([]);
    a.clear();
    expect(a.list()).toEqual([]);
  });
  it('survives corrupt storage', () => {
    const st = mem(); st.setItem('palette_recent:a', '{oops');
    expect(createRecents(st, 'a').list()).toEqual([]);
  });
});
