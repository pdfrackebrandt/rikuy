// How Track Changes marks a formula and a table row. Pure: the page (src/review.js) and
// test/review.test.mjs both use it. A change inside the formula's TeX underlines the terms it
// touches. A change of a delimiter, or of the whole formula, stays an outline of the formula.
// A change that covers a whole row is a row mark; a change of one cell stays on the words.

// A term is a control word, a control symbol, a run of letters or digits, or one sign.
// Braces are not terms: underlining one brace would leave the TeX unbalanced.
const TERM = /\\[A-Za-z@]+|\\.|[A-Za-z0-9]+|[+\-*=<>]/g;

export function mathTerms(tex) {
  const out = [];
  TERM.lastIndex = 0;
  let m;
  const s = String(tex || '');
  while ((m = TERM.exec(s))) out.push([m.index, m.index + m[0].length]);
  return out;
}

// ranges are [start, end) indexes into tex. Returns the TeX with those terms underlined, or
// null when no term is touched.
export function underlineTerms(tex, ranges) {
  const hit = mathTerms(tex).filter(([a, b]) => ranges.some(([s, e]) => s < b && e > a));
  if (!hit.length) return null;
  const merged = [];
  for (const t of hit) {
    const last = merged[merged.length - 1];
    if (last && t[0] <= last[1]) last[1] = Math.max(last[1], t[1]);
    else merged.push([t[0], t[1]]);
  }
  let out = String(tex);
  for (let i = merged.length - 1; i >= 0; i--) {
    const [a, b] = merged[i];
    out = out.slice(0, a) + '\\underline{' + out.slice(a, b) + '}' + out.slice(b);
  }
  return out;
}

// 'inner' when every range that meets the formula sits in the TeX, not on a delimiter.
// 'outline' when a delimiter or the whole formula changed. 'none' otherwise.
export function mathMarkMode(atom, ranges) {
  const hit = (ranges || []).filter(([a, b]) => a < atom.e && b > atom.s);
  if (!hit.length) return 'none';
  if (atom.is == null || atom.ie == null) return 'outline';
  if (hit.every(([a, b]) => a >= atom.is && b <= atom.ie)) return 'inner';
  return 'outline';
}

// A row whose source [s, e) is covered by an insertion is an inserted row. The span starts
// at the newline that separates the row from the one above. A diff often gives that newline
// to the previous row, so the insertion starts a character later (76 against a row at 75)
// and still holds every letter of the row. A deletion of a row (its text holds \\) that
// lands at this row's start marks the row after the deletion.
export function rowFlags(rowS, rowE, ins, dels) {
  let insert = false, afterDelete = false;
  if (rowS == null || rowE == null || rowE <= rowS) return { insert, afterDelete };
  // (the leading newline is at most a few characters: a change of one cell, which starts
  // further in and does not reach the row's end, stays on the words)
  for (const x of ins || []) if (x.e >= rowE && x.s <= rowS + 3) insert = true;
  for (const d of dels || []) {
    if (/\\\\/.test(d.text || '') && d.p != null && d.p <= rowS && rowS - d.p < 4) afterDelete = true;
  }
  return { insert, afterDelete };
}
