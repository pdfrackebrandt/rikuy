// Power-user UI/UX wave 43: Citation & Bibliography Ergonomics (Tell Me only).
//   - Cycle Natbib Citation Command (\cite -> \citep -> \citet -> \citeauthor -> \citeyear -> \citealp -> \cite)
//   - Merge Adjacent Citations at the Selection / Caret (deduplicated keys, order kept)
//   - Split Multi-Key Citation into individual citations
// Comments and verbatim are never read as citations (maskIgnoredExtended).

import { maskIgnoredExtended } from './mathclean.js';

export const CITE_CYCLE = ['cite', 'citep', 'citet', 'citeauthor', 'citeyear', 'citealp'];
const CITE_NAMES = new Set([...CITE_CYCLE, 'citealt', 'citeyearpar', 'Citep', 'Citet', 'Citealt', 'Citeauthor', 'Citealp',
  'Cite', 'parencite', 'textcite', 'autocite', 'footcite', 'smartcite', 'cites', 'citestyle', 'citation']);
const CYCLE_SET = new Set(CITE_CYCLE);

// balanced group starting at s[i] (which must be open); returns index after the close, or -1
export function groupEnd(s, i, open = '{', close = '}') {
  if (s[i] !== open) return -1;
  let depth = 0;
  for (let k = i; k < s.length; k++) {
    const ch = s[k];
    if (ch === '\\') { k++; continue; }
    if (ch === '\n' && open === '[' && s[k + 1] === '\n') return -1;
    if (ch === open) depth++;
    else if (ch === close) { depth--; if (depth === 0) return k + 1; }
  }
  return -1;
}

const isSpace = (ch) => ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';

// Every citation-like command: { name, start, end, star, opts: [{s,e,text}], keyOpen, keyClose, keys }
export function scanCitations(src, maskedIn) {
  const masked = maskedIn || maskIgnoredExtended(src);
  const out = [];
  const re = /\\([A-Za-z]+)\*?/g;
  for (let m; (m = re.exec(masked));) {
    const name = m[1];
    if (!CITE_NAMES.has(name) || name === 'citation' || name === 'citestyle') continue;
    let i = m.index + m[0].length;
    const star = src[i - 1] === '*';
    const opts = [];
    for (let guard = 0; guard < 3; guard++) {
      let j = i;
      while (j < src.length && isSpace(src[j])) j++;
      if (masked[j] !== '[') break;
      const e = groupEnd(src, j, '[', ']');
      if (e < 0) break;
      opts.push({ s: j, e, text: src.slice(j, e) });
      i = e;
    }
    let j = i;
    while (j < src.length && isSpace(src[j])) j++;
    if (masked[j] !== '{') continue;
    const e = groupEnd(src, j);
    if (e < 0) continue;
    out.push({ name, start: m.index, end: e, star, opts, keyOpen: j, keyClose: e - 1, keys: src.slice(j + 1, e - 1) });
    re.lastIndex = m.index + 1;
  }
  return out.sort((a, b) => a.start - b.start);
}

export function splitKeys(text) {
  return String(text || '').split(',').map((k) => k.trim()).filter(Boolean);
}

// The citation at/containing pos (within [start, end]); else the nearest one starting at pos.
function citationAt(cites, pos) {
  const inside = cites.filter((c) => c.start <= pos && pos <= c.end);
  if (!inside.length) return null;
  // innermost (nested cites are rare, but prefer the smallest span)
  inside.sort((a, b) => (a.end - a.start) - (b.end - b.start));
  return inside[0];
}

const NO_CITE = 'Place the caret on a citation command (\\cite, \\citep, \\citet, ...) first.';

// ---- Cycle Natbib Citation Command -------------------------------------------------------------

export function cycleNatbibCiteEdit(src, pos) {
  const cites = scanCitations(src);
  const c = citationAt(cites, pos);
  if (!c) return { error: NO_CITE };
  if (!CYCLE_SET.has(c.name)) return { error: '\\' + c.name + ' is not a natbib citation command (\\cite, \\citep, \\citet, \\citeauthor, \\citeyear, \\citealp).' };
  const idx = CITE_CYCLE.indexOf(c.name);
  const next = CITE_CYCLE[(idx + 1) % CITE_CYCLE.length];
  const s = c.start + 1, e = s + c.name.length;
  const caret = pos >= e ? pos + next.length - c.name.length : pos;
  return { edits: [{ s, e, t: next }], caret, from: c.name, to: next };
}

// ---- Merge Adjacent Citations ------------------------------------------------------------------

// Text between two citations that still counts as "adjacent": spaces, one line break, commas,
// semicolons, ~ and the words "and" / "&".
const GAP_RE = /^[ \t]*(?:\r?\n[ \t]*)?(?:[,;]|~|and|&)?[ \t]*(?:\r?\n[ \t]*)?$/;
function adjacent(src, a, b) {
  if (b.start < a.end) return false;
  const gap = src.slice(a.end, b.start);
  if (gap.includes('\n\n') || /\r?\n[ \t]*\r?\n/.test(gap)) return false;
  return GAP_RE.test(gap);
}

function runsOf(src, cites) {
  const runs = [];
  let cur = [];
  for (const c of cites) {
    if (cur.length && adjacent(src, cur[cur.length - 1], c)) cur.push(c);
    else { if (cur.length) runs.push(cur); cur = [c]; }
  }
  if (cur.length) runs.push(cur);
  return runs;
}

export function mergeAdjacentCitationsEdit(src, a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const cites = scanCitations(src);
  const runs = runsOf(src, cites).filter((r) => r.length >= 2);
  let run = null;
  if (lo !== hi) {
    const inSel = runs.filter((r) => r[0].start < hi && r[r.length - 1].end > lo);
    if (inSel.length) run = inSel[0];
  } else {
    run = runs.find((r) => r[0].start <= lo && lo <= r[r.length - 1].end) || null;
  }
  if (!run) {
    const single = citationAt(cites, lo);
    return { error: single ? 'No adjacent citation to merge with \\' + single.name + '{...} here.' : 'No adjacent citations to merge here.' };
  }
  const first = run[0], last = run[run.length - 1];
  const seen = new Set();
  const keys = [];
  for (const c of run) for (const k of splitKeys(c.keys)) { if (!seen.has(k)) { seen.add(k); keys.push(k); } }
  if (!keys.length) return { error: 'The adjacent citations have no keys to merge.' };
  // optional notes: a pre-note from the first citation, a post-note from the last one
  const preOf = (c) => (c.opts.length >= 2 ? c.opts[0].text : '');
  const postOf = (c) => (c.opts.length === 1 ? c.opts[0].text : c.opts.length >= 2 ? c.opts[1].text : '');
  const withPre = run.find((c) => c.opts.length >= 2);
  const withPost = [...run].reverse().find((c) => c.opts.length >= 1);
  const pre = withPre ? preOf(withPre) : '';
  const post = withPost ? postOf(withPost) : '';
  const name = first.name;
  const t = '\\' + name + (first.star ? '*' : '') + pre + post + '{' + keys.join(', ') + '}';
  const s = first.start, e = last.end;
  return { edits: [{ s, e, t }], caret: s + t.length, count: run.length, keys, name, dropped: run.reduce((n, c) => n + splitKeys(c.keys).length, 0) - keys.length };
}

// ---- Split Multi-Key Citation ------------------------------------------------------------------

export function splitMultiKeyCitationEdit(src, pos) {
  const cites = scanCitations(src);
  const c = citationAt(cites, pos);
  if (!c) return { error: NO_CITE };
  const keys = splitKeys(c.keys);
  if (keys.length < 2) return { error: '\\' + c.name + '{' + (keys[0] || '') + '} has only one key: nothing to split.' };
  const pre = c.opts.length >= 2 ? c.opts[0].text : '';
  const post = c.opts.length === 1 ? c.opts[0].text : c.opts.length >= 2 ? c.opts[1].text : '';
  const head = '\\' + c.name + (c.star ? '*' : '');
  const parts = keys.map((k, i) => head + (i === 0 ? pre : '') + (i === keys.length - 1 ? post : '') + '{' + k + '}');
  const t = parts.join(', ');
  return { edits: [{ s: c.start, e: c.end, t }], caret: c.start + t.length, count: keys.length, name: c.name };
}
