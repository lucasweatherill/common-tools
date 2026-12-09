import { stem } from './text';

/** Each group is one idea: any word in it also finds the others. Single words, and only words that are truly interchangeable. */
export type SynonymGroups = readonly (readonly string[])[];

/** Words that mean the same in any product. Add your own on top: `[...COMMON_SYNONYMS, ...mine]`. */
export const COMMON_SYNONYMS: SynonymGroups = [
  ['approve', 'approval', 'approvals', 'authorise', 'authorize', 'signoff'],
  ['password', 'login', 'signin'],
  ['setting', 'settings', 'preferences', 'options', 'config', 'configuration'],
  ['delete', 'remove', 'erase'],
  ['user', 'users', 'member', 'members', 'account'],
  ['help', 'support', 'guide', 'docs'],
];

/** Optional extra for compliance/assurance products. Not included by default. */
export const COMPLIANCE_SYNONYMS: SynonymGroups = [
  ['employee', 'employees', 'staff', 'personnel'],
  ['evidence', 'proof', 'attachment', 'upload'],
  ['policy', 'policies', 'manual', 'procedure'],
  ['audit', 'inspection', 'review'],
  ['incident', 'breach', 'breaches', 'violation'],
  ['vendor', 'supplier', 'provider'],
];

export function buildSynonymMap(groups: SynonymGroups): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const group of groups) {
    for (const word of group) {
      const set = map.get(word) ?? new Set<string>();
      for (const other of group) if (other !== word) set.add(other);
      map.set(word, set);
      map.set(stem(word), set);
    }
  }
  return map;
}
