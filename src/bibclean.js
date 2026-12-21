// BibTeX Formatter, Deduplicator & Unused Entry Cleaner (power-user wave 19).
// Pure source readers and edit builders for the project's .bib files:
//   - scanBibItems(src): every top-level @item with its span (entries keep duplicate keys, which
//     parseBib's Map drops), @string / @preamble / @comment kept as they are
//   - formatBib(src): 2-space indentation, canonical field order, consistent {...} braces (bare
//     numbers and single macros stay bare), no trailing whitespace or trailing commas
//   - sortBib(src, by, dir): reorder entries by citation key, first author surname, or year
//   - analyzeBib(files, texSources): stats, duplicate keys, near-duplicates, unused entries
//   - removeItemsEdits(src, items): edits that take entries out, with the blank lines around them

import { parseBib, parseNames, texToPlain } from './bib.js';

const SPECIAL = new Set(['comment', 'preamble', 'string']);

function skipGroup(src, i, open, close) {
  // i at the opening bracket; returns the index after its match, or -1
  let depth = 0, inQuotes = false;
  for (; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') { i++; continue; }
    if (open === '{') {
      if (c === '{') depth++;
      else if (c === '}') { depth--; if (depth === 0) return i + 1; }
    } else {
      if (c === '"') inQuotes = !inQuotes;
      else if (!inQuotes && c === '(') depth++;
      else if (!inQuotes && c === ')') { depth--; if (depth === 0) return i + 1; }
    }
  }
  return -1;
}

// [{ kind: 'entry'|'string'|'preamble'|'comment', type, key, s, e }] in file order
export function scanBibItems(src) {
  const out = [];
  if (typeof src !== 'string') return out;
  const n = src.length;
  let i = 0;
  while (i < n) {
    const at = src.indexOf('@', i);
    if (at < 0) break;
    const m = /^@([A-Za-z]+)\s*([{(])/.exec(src.slice(at, at + 60));
    if (!m) { i = at + 1; continue; }
    const type = m[1].toLowerCase();
    const open = m[2], close = open === '{' ? '}' : ')';
    const gs = at + m[0].length - 1;
    if (type === 'comment') {
      // @comment{...}: its own brackets only
      let depth = 1, k = gs + 1;
      for (; k < n && depth > 0; k++) { if (src[k] === '\\') { k++; continue; } if (src[k] === open) depth++; else if (src[k] === close) depth--; }
      out.push({ kind: 'comment', type, key: '', s: at, e: k });
      i = k;
      continue;
    }
    const ge = skipGroup(src, gs, open, close);
    if (ge < 0) { i = at + 1; continue; }
    if (type === 'string' || type === 'preamble') {
      out.push({ kind: type, type, key: '', s: at, e: ge });
    } else {
      const km = /^\s*([^,\s]+)\s*,?/.exec(src.slice(gs + 1, ge - 1));
      out.push({ kind: 'entry', type, key: km ? km[1] : '', s: at, e: ge });
    }
    i = ge;
  }
  return out;
}

// The fields of an entry as written: [{ name, raw (the value as written), inner (inside braces/quotes) }]
function entryFields(src, item) {
  const parsed = parseBib(src.slice(item.s, item.e));
  const fields = [];
  const body = src.slice(item.s, item.e);
  // walk the body for field = value, keeping the raw value text
  let i = body.indexOf(body[body.indexOf('{') >= 0 && (body.indexOf('(') < 0 || body.indexOf('{') < body.indexOf('(')) ? '{' : '(']) + 1;
  const end = body.length - 1;
  const ws = () => { while (i < end && /\s/.test(body[i])) i++; };
  const km = /^\s*[^,\s]+\s*,?/.exec(body.slice(i));
  if (km) i += km[0].length;
  for (let guard = 0; i < end && guard < 500; guard++) {
    ws();
    if (body[i] === ',') { i++; continue; }
    const fm = /^([A-Za-z0-9_:+.-]+)\s*=\s*/.exec(body.slice(i, i + 120));
    if (!fm) { while (i < end && body[i] !== ',') i++; continue; }
    i += fm[0].length;
    const vs = i;
    let parts = 0;
    for (;;) {
      ws();
      const c = body[i];
      if (c === '{') { const e = skipGroup(body, i, '{', '}'); if (e < 0) { i = end; break; } i = e; }
      else if (c === '"') {
        let d = 0, k = i + 1;
        for (; k < end; k++) { if (body[k] === '\\') { k++; continue; } if (body[k] === '{') d++; else if (body[k] === '}') d--; else if (body[k] === '"' && d === 0) break; }
        i = Math.min(end, k + 1);
      } else {
        const m = /^[^\s,#})]+/.exec(body.slice(i));
        if (!m) break;
        i += m[0].length;
      }
      parts++;
      const save = i; ws();
      if (body[i] === '#') { i++; continue; }
      i = save; break;
    }
    if (!parts) { i++; continue; }
    fields.push({ name: fm[1], raw: body.slice(vs, i).trim() });
  }
  const first = parsed.values().next().value;
  return { fields, parsed: first || null };
}

const ORDER = ['author', 'title', 'journal', 'booktitle', 'year', 'volume', 'number', 'pages', 'publisher', 'doi', 'url'];

function formatValue(raw) {
  const v = raw.trim();
  if (/^\d+$/.test(v)) return v;                       // bare number stays bare
  if (/^\\?[A-Za-z][A-Za-z0-9_:-]*$/.test(v) && !v.includes('#')) return v; // a single @string macro stays bare
  if (v.includes('#') && !/^[{"']/.test(v)) return v;
  if (v[0] === '{') {
    const e = skipGroup(v, 0, '{', '}');
    if (e === v.length) return v;
  }
  if (v[0] === '"' && v[v.length - 1] === '"') {
    // "..." -> {...}, unless the quotes hold an unbalanced brace
    const inner = v.slice(1, -1);
    let d = 0, ok = true;
    for (let k = 0; k < inner.length; k++) { if (inner[k] === '\\') { k++; continue; } if (inner[k] === '{') d++; else if (inner[k] === '}') { d--; if (d < 0) ok = false; } }
    if (ok && d === 0) return '{' + inner + '}';
    return v;
  }
  return '{' + v + '}';
}

export function formatEntryText(src, item, eol = '\n') {
  const { fields } = entryFields(src, item);
  const head = '@' + item.type + '{' + item.key + ',';
  if (!fields.length) return '@' + item.type + '{' + item.key + '}';
  const ranked = fields.map((f, k) => {
    const r = ORDER.indexOf(f.name.toLowerCase());
    return { ...f, k, r: r < 0 ? ORDER.length : r };
  }).sort((a, b) => a.r - b.r || a.k - b.k);
  const lines = ranked.map((f, k) => '  ' + f.name.toLowerCase() + ' = ' + formatValue(f.raw) + (k < ranked.length - 1 ? ',' : ''));
  return [head, ...lines, '}'].join(eol);
}

const rtrimLines = (t) => t.replace(/[ \t]+(?=\r?$)/gm, '');
const eolOf = (src) => (/\r\n/.test(src) ? '\r\n' : '\n');

// Pieces: each top-level item with the text between the previous item and it (its comments and
// blank lines), which travels with it when entries are sorted; lead and tail around them.
function piecesOf(src) {
  const items = scanBibItems(src);
  const pieces = [];
  let prev = 0;
  for (const it of items) {
    pieces.push({ item: it, gap: src.slice(prev, it.s), text: src.slice(it.s, it.e) });
    prev = it.e;
  }
  return { pieces, tail: items.length ? src.slice(prev) : src };
}

// A gap's own lines, trimmed, without leading or trailing blank lines.
function gapText(gap, eol) {
  const lines = rtrimLines(gap).split(/\r?\n/).map((l) => l.trimEnd());
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return lines.join(eol);
}

export function formatBib(src) {
  const eol = eolOf(src);
  const { pieces, tail } = piecesOf(src);
  if (!pieces.length) return rtrimLines(src);
  const out = [];
  for (const pc of pieces) {
    const g = gapText(pc.gap, eol);
    if (g) out.push(g);
    out.push(pc.item.kind === 'entry' ? formatEntryText(src, pc.item, eol) : rtrimLines(pc.text));
  }
  let text = out.join(eol + eol);
  const tl = gapText(tail, eol);
  if (tl) text += eol + eol + tl;
  return text + eol;
}

function surnameOf(src, item) {
  const p = parseBib(src.slice(item.s, item.e)).values().next().value;
  if (!p) return '';
  const names = parseNames(p.fields.author || p.fields.editor || '');
  return names.length ? names[0].last.toLowerCase() : '';
}
function yearOf(src, item) {
  const p = parseBib(src.slice(item.s, item.e)).values().next().value;
  const y = p ? (p.fields.year || (p.fields.date || '').slice(0, 4) || '') : '';
  const m = /-?\d+/.exec(String(y));
  return m ? parseInt(m[0], 10) : null;
}

// by: 'key' | 'author' | 'year'; dir: 'asc' | 'desc'. Non-entry items (@string...) stay in place.
export function sortBib(src, by = 'key', dir = 'asc') {
  const { pieces, tail } = piecesOf(src);
  const slots = pieces.map((b, k) => (b.item.kind === 'entry' ? k : -1)).filter((k) => k >= 0);
  const keyed = slots.map((k) => {
    const it = pieces[k].item;
    return { k, key: it.key.toLowerCase(), author: by === 'author' ? surnameOf(src, it) : '', year: by === 'year' ? yearOf(src, it) : null };
  });
  const cmp = (a, b) => {
    let r = 0;
    if (by === 'author') {
      if (!a.author !== !b.author) return a.author ? -1 : 1;
      r = a.author.localeCompare(b.author);
    } else if (by === 'year') {
      if ((a.year == null) !== (b.year == null)) return a.year == null ? 1 : -1;
      r = (a.year ?? 0) - (b.year ?? 0);
    }
    if (!r) r = a.key.localeCompare(b.key);
    return dir === 'desc' ? -r : r;
  };
  const sorted = [...keyed].sort((a, b) => cmp(a, b) || a.k - b.k).map((x) => x.k);
  const next = pieces.map((b) => b);
  slots.forEach((slot, j) => { next[slot] = pieces[sorted[j]]; });
  return next.map((pc) => pc.gap + pc.text).join('') + tail;
}

// Edits that remove items together with the comment lines directly above them and the blank
// lines after them, so no double blank line is left behind.
export function removeItemsEdits(src, items) {
  const drop = new Set(items.map((x) => x.s));
  const { pieces } = piecesOf(src);
  const spans = [];
  pieces.forEach((pc, k) => {
    if (!drop.has(pc.item.s)) return;
    let s = pc.item.s - pc.gap.length;
    // the gap's trailing blank lines stay with what comes before; its comment lines go
    const gl = pc.gap;
    const m = /(?:\r?\n[ \t]*)+$/.exec(gl.replace(/[^\s\S]/, ''));
    void m;
    const gm = /^([\s\S]*?)((?:\r?\n[ \t]*)*)$/.exec(gl);
    const body = gm[1], trail = gm[2];
    if (body.trim()) {
      // comments above: start at the first of them (after the blank lines before them)
      const lead = /^[ \t]*(?:\r?\n[ \t]*)*/.exec(body)[0];
      s = pc.item.s - gl.length + lead.length;
      if (s > 0 && src[s - 1] === '\n' && /\n[ \t]*$/.test(src.slice(0, s))) { /* keep one break before */ }
    } else {
      s = pc.item.s - trail.length + (trail.startsWith('\r') ? 1 : trail.startsWith('\n') ? 1 : 0);
      if (!trail) s = pc.item.s;
    }
    let e = pc.item.e;
    if (src[e] === '\r') e++;
    if (src[e] === '\n') e++;
    // keep one blank line between neighbours: drop following blank lines only if preceded by one
    spans.push({ s, e, k });
  });
  return spans.map((x) => ({ s: x.s, e: x.e, t: '' }));
}

// ---- citations ---------------------------------------------------------------------------------
const CITE_RE = /\\(?:[A-Za-z]*cite[A-Za-z]*|nocite)\*?(?![A-Za-z@])\s*(?:\[[^\]]*\]\s*){0,2}\{([^{}]*)\}/g;

export function citedKeysIn(texSources) {
  const keys = new Set();
  let all = false;
  for (const src of texSources) {
    if (typeof src !== 'string') continue;
    const masked = src.replace(/(^|[^\\])((?:\\\\)*)%[^\n]*/g, (m, a, b) => a + b);
    for (const m of masked.matchAll(CITE_RE)) {
      for (const k of m[1].split(',')) {
        const t = k.trim();
        if (t === '*') all = true;
        else if (t) keys.add(t.toLowerCase());
      }
    }
  }
  return { keys, all };
}

const normDoi = (d) => String(d || '').trim().toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '').replace(/^doi:\s*/, '').replace(/[{}\s]/g, '');
const normTitle = (t) => texToPlain(String(t || '')).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// files: [{ name, src }] bib files; texSources: texts of the project's .tex files
export function analyzeBib(files, texSources) {
  const entries = [];
  for (const f of files) {
    for (const it of scanBibItems(f.src)) {
      if (it.kind !== 'entry') continue;
      const p = parseBib(f.src.slice(it.s, it.e)).values().next().value;
      const fields = p ? p.fields : {};
      entries.push({
        file: f.name, s: it.s, e: it.e, type: it.type, key: it.key,
        doi: normDoi(fields.doi), title: normTitle(fields.title), year: String(fields.year || (fields.date || '').slice(0, 4) || '').trim(),
        line: f.src.slice(0, it.s).split('\n').length,
      });
    }
  }
  const byKey = new Map();
  for (const e of entries) {
    const k = e.key.toLowerCase();
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(e);
  }
  const dupKeys = [...byKey.values()].filter((g) => g.length > 1);
  const dupSet = new Set(dupKeys.flat());
  const near = [];
  const groups = new Map();
  for (const e of entries) {
    const ids = [];
    if (e.doi) ids.push('doi:' + e.doi);
    if (e.title && e.year) ids.push('ty:' + e.title + '|' + e.year);
    for (const id of ids) { if (!groups.has(id)) groups.set(id, []); groups.get(id).push(e); }
  }
  const seenPairs = new Set();
  for (const [id, g] of groups) {
    if (g.length < 2) continue;
    // (a group whose members all share one key is a duplicate key, not a near-duplicate)
    if (new Set(g.map((e) => e.key.toLowerCase())).size < 2) continue;
    const sig = g.map((e) => e.file + ':' + e.s).join('|');
    if (seenPairs.has(sig)) continue;
    seenPairs.add(sig);
    near.push({ why: id.startsWith('doi:') ? 'same DOI' : 'same title and year', entries: g });
  }
  void dupSet;
  const { keys, all } = citedKeysIn(texSources);
  const unused = all ? [] : entries.filter((e) => !keys.has(e.key.toLowerCase()));
  return { entries, dupKeys, near, unused, nociteAll: all, total: entries.length };
}
