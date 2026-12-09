//
// Text helpers: splitting, stemming, and the two normal forms used to compare reference codes.
// English only. Nothing here knows about any product's pages, terms or data.
//

const SPLIT = /[\n\r\p{Z}\p{P}]+/u;

/** Lower-cased words of a text, split on spaces and punctuation: "SFA04-N02" is "sfa04" and "n02". */
export function words(text: unknown): string[] {
  return String(text ?? '').toLowerCase().split(SPLIT).filter(Boolean);
}

/** Words plus each pair of neighbours where one has a digit run together: "SFA04-N16" is also "sfa04n16", "Form 11" also "form11". */
export function wordsWithJoinedCodes(text: unknown): string[] {
  const list = words(text);
  const out = [...list];
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1]!;
    const b = list[i]!;
    if (/\d/.test(a) || /\d/.test(b)) out.push(a + b);
  }
  return out;
}

/** A light stemmer: "approvals", "approved" and "approve" all become "approv". Codes (anything with a digit) and short words are left alone. */
export function stem(word: string): string {
  if (word.length <= 4 || /\d/.test(word)) return word;
  let w = word;
  if (w.endsWith('ies')) w = w.slice(0, -3) + 'y';
  else if (!w.endsWith('ss')) {
    for (const suffix of ['ing', 'ed', 'es', 's']) {
      if (w.endsWith(suffix) && w.length - suffix.length >= 4) { w = w.slice(0, -suffix.length); break; }
    }
  }
  if (w.length > 4) w = w.replace(/(?:al|e)$/, '');
  return w;
}

/** "SFA04_N02" -> "sfa04 n02": separators and punctuation become single spaces. */
export const normKey = (s: unknown): string => String(s ?? '')
  .toLowerCase().replace(/[_\-–—]/g, ' ').replace(/[^a-z0-9 ]/g, ' ')
  .replace(/\s+/g, ' ').trim();

/** "SFA04-N02" -> "sfa04n02": lets a query typed without separators still match. */
export const normTight = (s: unknown): string => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
