// Power-user UI/UX wave 37: BibTeX Hygiene (Tell Me only).
//   - Audit Unused BibTeX Entries (.bib entries and \bibitem keys never cited; modal with Jump)
//   - Sort BibTeX Entries Alphabetically by Key (leading comments / @preamble / @string kept)
//   - Format BibTeX Entry Fields (2-space indent, aligned '=')
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { mk } from './dom.js';

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos && i < src.length; i++) if (src[i] === '\n') n++;
  return n;
}

export function projectBibFiles(app) {
  return [...app.files.keys()].filter((f) => /\.bib$/i.test(f) && typeof app.src(f) === 'string').sort();
}

export function projectTexFiles(app) {
  return [...app.files.keys()].filter((f) => /\.(tex|ltx|sty|cls)$/i.test(f) && typeof app.src(f) === 'string').sort();
}

// ---- BibTeX block scanner ------------------------------------------------------------------------
// Top-level blocks: { kind: 'entry'|'special'|'junk', type, start, end, key }
// "special" = @comment, @preamble, @string. Text outside blocks (comments between entries) is junk.
export function scanBibBlocks(text) {
  const out = [];
  let i = 0;
  let junkStart = 0;
  while (i < text.length) {
    if (text[i] !== '@') { i++; continue; }
    const m = /^@([A-Za-z]+)\s*([{(])/.exec(text.slice(i, i + 80));
    if (!m) { i++; continue; }
    const type = m[1].toLowerCase();
    const open = m[2], close = open === '{' ? '}' : ')';
    let depth = 1, inQ = false, j = i + m[0].length;
    for (; j < text.length && depth > 0; j++) {
      const ch = text[j];
      if (ch === '\\') { j++; continue; }
      if (open === '{' && ch === '"') { inQ = !inQ; continue; }
      if (inQ) continue;
      if (ch === open) depth++;
      else if (ch === close) depth--;
    }
    const end = j;
    const special = type === 'comment' || type === 'preamble' || type === 'string';
    let key = '';
    if (!special) {
      const km = /^\s*([^,\s]+?)\s*(?:,|$)/.exec(text.slice(i + m[0].length, end));
      key = km ? km[1] : '';
    }
    if (i > junkStart) out.push({ kind: 'junk', start: junkStart, end: i });
    out.push({ kind: special ? 'special' : 'entry', type, start: i, end, key, bodyStart: i + m[0].length, open });
    junkStart = end;
    i = end;
  }
  if (junkStart < text.length) out.push({ kind: 'junk', start: junkStart, end: text.length });
  return out;
}

export function bibEntries(text, file) {
  return scanBibBlocks(text).filter((b) => b.kind === 'entry' && b.key).map((b) => ({
    key: b.key, type: b.type, file, s: b.start, e: b.end, line: lineOf(text, b.start),
  }));
}

// ---- citations -----------------------------------------------------------------------------------

const CITE_RE = /\\((?:[A-Za-z]*[Cc]ite[A-Za-z]*|nocite|bibentry|footcite[a-z]*))\*?\s*/g;

function readGroup(masked, i, openCh, closeCh) {
  if (masked[i] !== openCh) return null;
  let depth = 0;
  for (let p = i; p < masked.length; p++) {
    const c = masked[p];
    if (c === '\\') { p++; continue; }
    if (c === openCh) depth++;
    else if (c === closeCh) { depth--; if (depth === 0) return { inner: masked.slice(i + 1, p), end: p + 1 }; }
  }
  return null;
}

// Cited keys in a .tex source: Map key -> count; star=true when \nocite{*} appears.
export function citedKeysIn(src) {
  const masked = maskIgnoredExtended(src);
  const keys = new Map();
  let star = false;
  for (let m; (m = CITE_RE.exec(masked));) {
    const name = m[1];
    let k = m.index + m[0].length;
    for (let n = 0; n < 2; n++) {
      while (k < masked.length && /[ \t\n]/.test(masked[k])) k++;
      const g = readGroup(masked, k, '[', ']');
      if (!g) break;
      k = g.end;
    }
    while (k < masked.length && /[ \t\n]/.test(masked[k])) k++;
    const g = readGroup(masked, k, '{', '}');
    if (!g) continue;
    if (name === 'nocite' && g.inner.trim() === '*') { star = true; continue; }
    for (const part of g.inner.split(',')) {
      const key = part.replace(/\s+/g, '');
      if (!key) continue;
      keys.set(key, (keys.get(key) || 0) + 1);
    }
    // multicite: \cites{a}{b} — read further brace groups
    if (/s$/.test(name)) {
      let q = g.end;
      for (;;) {
        while (q < masked.length && /[ \t\n]/.test(masked[q])) q++;
        if (masked[q] === '[') { const o = readGroup(masked, q, '[', ']'); if (!o) break; q = o.end; continue; }
        const gg = readGroup(masked, q, '{', '}');
        if (!gg) break;
        for (const part of gg.inner.split(',')) {
          const key = part.replace(/\s+/g, '');
          if (key) keys.set(key, (keys.get(key) || 0) + 1);
        }
        q = gg.end;
      }
    }
  }
  // \bibentry{key}
  return { keys, star };
}

export function bibitemsIn(src, file) {
  const masked = maskIgnoredExtended(src);
  const out = [];
  const re = /\\bibitem\s*/g;
  for (let m; (m = re.exec(masked));) {
    let k = m.index + m[0].length;
    while (k < masked.length && /[ \t\n]/.test(masked[k])) k++;
    const o = readGroup(masked, k, '[', ']');
    if (o) { k = o.end; while (k < masked.length && /[ \t\n]/.test(masked[k])) k++; }
    const g = readGroup(masked, k, '{', '}');
    if (!g) continue;
    const key = g.inner.replace(/\s+/g, '');
    if (key) out.push({ key, file, s: m.index, line: lineOf(src, m.index) });
  }
  return out;
}

export function auditUnusedBibEntries(app) {
  const bibFiles = projectBibFiles(app);
  const texFiles = projectTexFiles(app);
  const defined = [];
  for (const f of bibFiles) defined.push(...bibEntries(app.src(f), f));
  for (const f of texFiles) defined.push(...bibitemsIn(app.src(f), f));
  const cited = new Map();
  let star = false;
  for (const f of texFiles) {
    const r = citedKeysIn(app.src(f));
    if (r.star) star = true;
    for (const [k, n] of r.keys) cited.set(k, (cited.get(k) || 0) + n);
  }
  // crossref / xref fields keep an entry alive
  const alive = new Set(cited.keys());
  for (const d of defined) {
    if (!alive.has(d.key) || !/\.bib$/i.test(d.file)) continue;
    const body = app.src(d.file).slice(d.s, d.e);
    const re = /\b(?:crossref|xref)\s*=\s*[{"]\s*([^,}"]+?)\s*[}"]/gi;
    for (let m; (m = re.exec(body));) alive.add(m[1]);
  }
  const unused = star ? [] : defined.filter((d) => !alive.has(d.key));
  return { defined, unused, bibFiles, texFiles, star, citedCount: cited.size };
}

// ---- sorting -------------------------------------------------------------------------------------

export function sortBibEntriesEdit(text) {
  const blocks = scanBibBlocks(text);
  const firstEntry = blocks.findIndex((b) => b.kind === 'entry');
  if (firstEntry < 0) return { error: 'No BibTeX entries found in this file.' };
  const header = text.slice(0, blocks[firstEntry].start);
  // chunks: an entry plus the junk (blank lines / comments) that follows it, up to the next block
  const chunks = [];
  for (let i = firstEntry; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.kind !== 'entry') continue;
    let end = b.end;
    let j = i + 1;
    while (j < blocks.length && blocks[j].kind === 'junk') { end = blocks[j].end; j++; }
    // trailing special blocks (@string after entries) stay attached to the preceding entry
    while (j < blocks.length && blocks[j].kind === 'special') {
      end = blocks[j].end; j++;
      while (j < blocks.length && blocks[j].kind === 'junk') { end = blocks[j].end; j++; }
    }
    chunks.push({ key: b.key, text: text.slice(b.start, end), order: chunks.length });
    i = j - 1;
  }
  if (chunks.length < 2) return { error: 'Only one BibTeX entry in this file; nothing to sort.' };
  const sorted = [...chunks].sort((x, y) => {
    const a = x.key.toLowerCase(), b = y.key.toLowerCase();
    if (a < b) return -1;
    if (a > b) return 1;
    if (x.key < y.key) return -1;
    if (x.key > y.key) return 1;
    return x.order - y.order;
  });
  // normalize the separator: each chunk keeps its own trailing whitespace, but the last chunk's
  // trailing whitespace becomes the file's original ending.
  const pieces = sorted.map((c) => c.text.replace(/\s+$/, ''));
  const tailWs = /\s*$/.exec(text)[0];
  const sep = /\n[ \t]*\n\s*$/.test(chunks.map((c) => c.text).join('')) || /\n\s*\n/.test(text.slice(blocks[firstEntry].start)) ? '\n\n' : '\n';
  const body = pieces.join(sep) + (tailWs.includes('\n') || !tailWs ? (tailWs || '\n') : '\n');
  const next = header + body;
  if (next === text) return { error: 'BibTeX entries are already sorted by key.', already: true, count: chunks.length };
  return { edits: [{ s: 0, e: text.length, t: next }], count: chunks.length };
}

// ---- formatting ----------------------------------------------------------------------------------

// Parse the inside of an entry: key and fields [{name, value}] (values kept verbatim, trimmed).
function parseEntryInner(inner) {
  let i = 0;
  while (i < inner.length && /\s/.test(inner[i])) i++;
  let k = i;
  while (k < inner.length && inner[k] !== ',' && !/\s/.test(inner[k])) k++;
  const key = inner.slice(i, k);
  i = k;
  while (i < inner.length && /\s/.test(inner[i])) i++;
  if (inner[i] === ',') i++;
  const fields = [];
  let trailing = '';
  while (i < inner.length) {
    while (i < inner.length && /[\s,]/.test(inner[i])) i++;
    if (i >= inner.length) break;
    const ns = i;
    while (i < inner.length && inner[i] !== '=' && !/[\s,]/.test(inner[i])) i++;
    const name = inner.slice(ns, i);
    while (i < inner.length && /\s/.test(inner[i])) i++;
    if (inner[i] !== '=') { trailing = name; break; } // malformed: leave as-is marker
    i++;
    while (i < inner.length && /\s/.test(inner[i])) i++;
    const vs = i;
    // value: concatenation of {...}, "...", and bare tokens joined by #
    for (;;) {
      if (inner[i] === '{') {
        let depth = 0;
        for (; i < inner.length; i++) {
          if (inner[i] === '\\') { i++; continue; }
          if (inner[i] === '{') depth++;
          else if (inner[i] === '}') { depth--; if (depth === 0) { i++; break; } }
        }
      } else if (inner[i] === '"') {
        i++;
        let depth = 0;
        for (; i < inner.length; i++) {
          if (inner[i] === '\\') { i++; continue; }
          if (inner[i] === '{') depth++;
          else if (inner[i] === '}') depth = Math.max(0, depth - 1);
          else if (inner[i] === '"' && depth === 0) { i++; break; }
        }
      } else {
        while (i < inner.length && inner[i] !== ',' && inner[i] !== '#' && !/\s/.test(inner[i])) i++;
      }
      let q = i;
      while (q < inner.length && /\s/.test(inner[q])) q++;
      if (inner[q] === '#') { i = q + 1; while (i < inner.length && /\s/.test(inner[i])) i++; continue; }
      break;
    }
    fields.push({ name, value: inner.slice(vs, i).trim() });
    while (i < inner.length && /\s/.test(inner[i])) i++;
    if (inner[i] === ',') i++;
  }
  return { key, fields, trailing };
}

export function formatBibEntryText(entryText) {
  const m = /^@([A-Za-z]+)\s*([{(])/.exec(entryText);
  if (!m) return null;
  const open = m[2], close = open === '{' ? '}' : ')';
  const innerEnd = entryText.lastIndexOf(close);
  if (innerEnd < m[0].length) return null;
  const inner = entryText.slice(m[0].length, innerEnd);
  const { key, fields, trailing } = parseEntryInner(inner);
  if (!key || trailing) return null;
  if (!fields.length) return '@' + m[1] + open + key + ',' + close;
  const w = Math.max(...fields.map((f) => f.name.length));
  const lines = ['@' + m[1] + open + key + ','];
  for (const f of fields) lines.push('  ' + f.name + ' '.repeat(w - f.name.length) + ' = ' + f.value + ',');
  lines.push(close);
  return lines.join('\n');
}

// Format the enclosing entry, or all entries when the caret is outside every entry.
export function formatBibEntriesEdit(text, caret) {
  const blocks = scanBibBlocks(text).filter((b) => b.kind === 'entry');
  if (!blocks.length) return { error: 'No BibTeX entries found in this file.' };
  const hit = blocks.find((b) => b.start <= caret && caret <= b.end);
  const targets = hit ? [hit] : blocks;
  const edits = [];
  let skipped = 0;
  for (const b of targets) {
    const orig = text.slice(b.start, b.end);
    const fmt = formatBibEntryText(orig);
    if (fmt == null) { skipped++; continue; }
    if (fmt !== orig) edits.push({ s: b.start, e: b.end, t: fmt });
  }
  if (!edits.length) {
    if (skipped && skipped === targets.length) return { error: 'Could not parse the BibTeX entry to format it.' };
    return { error: hit ? 'This BibTeX entry is already formatted.' : 'All BibTeX entries are already formatted.', already: true };
  }
  return { edits, scope: hit ? 'entry' : 'all', count: edits.length, key: hit ? hit.key : null };
}

// ---- modal ---------------------------------------------------------------------------------------

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.p, bias: 1 } : { f: c.f, selA: Math.min(c.a, c.b), selB: Math.max(c.a, c.b) };
}

function jumpToSpot(app, spot, kept) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  app.closePop();
  const f = spot.file;
  if (/\.bib$/i.test(f) && app.reveal) {
    app.reveal(f, spot.s, true);
  } else if (f !== app.main && app.reveal && !(app.renderer && app.renderer.blocks && app.renderer.blocks.some((B) => B.f === f && B.e > B.s))) {
    app.reveal(f, spot.s, true);
  } else {
    if (app.root) app.root.focus({ preventScroll: true });
    app.restoreCaret({ f, p: spot.s, bias: 1 }, true);
  }
  if (app.scrollToCaret) app.scrollToCaret();
}

export function openUnusedBibAuditModal(app) {
  if (!app || !app.files || !app.files.size) return false;
  const r = auditUnusedBibEntries(app);
  if (!r.defined.length) {
    toast(app, r.bibFiles.length ? 'No BibTeX entries or \\bibitem keys found in the project.' : 'No .bib files or \\bibitem keys found in the project.');
    return true;
  }
  if (!r.unused.length) {
    toast(app, r.star
      ? 'All bibliography entries count as cited (\\nocite{*} is used).'
      : 'All ' + r.defined.length + ' bibliography entr' + (r.defined.length === 1 ? 'y is' : 'ies are') + ' cited.');
    return true;
  }
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-unused-bib', 'Audit Unused BibTeX Entries');
  if (!p) return false;
  const W = Math.min(620, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summary = mk('div', 'chk-summary', r.unused.length + ' unused of ' + r.defined.length + ' bibliography entr' + (r.defined.length === 1 ? 'y' : 'ies'));
  summary.id = 'pux37-unused-bib-summary';
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);

  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Unused bibliography entries');
  p.append(list);
  const ui = [];
  let selIdx = 0;
  for (const it of r.unused) {
    const row = mk('div', 'chk-row unused-bib-row');
    row.dataset.key = it.key;
    row.dataset.file = it.file;
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.append(
      mk('div', 'chk-title', it.key),
      mk('div', 'chk-detail', it.file + ':' + it.line + (/\.bib$/i.test(it.file) ? ' \u00b7 @' + it.type : ' \u00b7 \\bibitem'))
    );
    row.append(main);
    const go = () => jumpToSpot(app, it, kept);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to ' + it.key + ' in ' + it.file);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    ui.push({ el: row, go });
  }
  const syncSel = () => ui.forEach((x, i) => {
    x.el.classList.toggle('on', i === selIdx);
    x.el.setAttribute('aria-selected', i === selIdx ? 'true' : 'false');
    x.el.tabIndex = i === selIdx ? 0 : -1;
  });
  p.append(mk('div', 'chk-foot', 'Up/Down to select \u00b7 Enter to jump \u00b7 Esc to close'));
  p.addEventListener('keydown', (e) => {
    if (!ui.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : ui.length - 1)) % ui.length;
      syncSel();
      ui[selIdx].el.focus({ preventScroll: true });
      ui[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      ui[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (ui.length) ui[0].el.focus({ preventScroll: true }); });
  return true;
}
