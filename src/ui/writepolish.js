// Power-user UI/UX wave 28: Academic Writing Polish (Tell Me only).
//   - Toggle Footnote at Caret (Inline ↔ \footnote{...})
//   - Extract Selection to Custom Preamble Macro (compact modal)
//   - Copy Document Section Outline as Markdown

import { mk } from './dom.js';
import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, defines, eolOf } from '../preamble.js';

function groupEnd(s, i) {
  if (s[i] !== '{') return -1;
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === '{') d++;
    else if (s[k] === '}' && --d === 0) return k + 1;
  }
  return -1;
}

// ---- 1. Footnote toggle ------------------------------------------------------------------------

function footnoteSpans(src) {
  const m = maskIgnoredExtended(src);
  const out = [];
  const re = /\\footnote(?![A-Za-z@])/g;
  for (let x; (x = re.exec(m));) {
    let i = x.index + x[0].length;
    while (i < m.length && (m[i] === ' ' || m[i] === '\t')) i++;
    if (m[i] === '[') {
      let d = 0;
      let k = i;
      for (; k < m.length; k++) { if (m[k] === '[') d++; else if (m[k] === ']' && --d === 0) { k++; break; } }
      i = k;
      while (i < m.length && (m[i] === ' ' || m[i] === '\t')) i++;
    }
    if (m[i] !== '{') continue;
    const e = groupEnd(m, i);
    if (e < 0) continue;
    out.push({ s: x.index, e, argS: i + 1, argE: e - 1 });
  }
  return out;
}

function enclosingParen(src, a, b) {
  const m = maskIgnoredExtended(src);
  // find '(' before a (same paragraph) whose matching ')' is at/after b
  let depth = 0;
  let open = -1;
  for (let i = a - 1; i >= 0; i--) {
    const ch = m[i];
    if (ch === '\n' && m[i - 1] === '\n') break;
    if (ch === ')' && m[i - 1] !== '\\') depth++;
    else if (ch === '(' && m[i - 1] !== '\\') {
      if (depth === 0) { open = i; break; }
      depth--;
    }
  }
  if (open < 0) return null;
  depth = 0;
  for (let i = open + 1; i < m.length; i++) {
    const ch = m[i];
    if (ch === '\n' && m[i - 1] === '\n') return null;
    if (ch === '(' && m[i - 1] !== '\\') depth++;
    else if (ch === ')' && m[i - 1] !== '\\') {
      if (depth === 0) return i >= b ? { s: open, e: i + 1 } : null;
      depth--;
    }
  }
  return null;
}

export function toggleFootnoteInlineEdit(src, a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const spans = footnoteSpans(src);
  const inside = spans.filter((f) => lo >= f.s && hi <= f.e).sort((x, y) => (x.e - x.s) - (y.e - y.s))[0];
  if (inside) {
    const text = src.slice(inside.argS, inside.argE).trim();
    let s = inside.s;
    const prev = s > 0 ? src[s - 1] : '';
    const lead = !prev || /\s/.test(prev) ? '' : ' ';
    let e = inside.e;
    // if the footnote is followed by nothing special, keep as is
    return { edit: { s, e, t: lead + '(' + text + ')' }, action: 'unwrap', caret: s + lead.length + text.length + 2 };
  }
  // inside a footnote's command name but selection spans outside? fallthrough
  let s;
  let e;
  let inner;
  if (hi > lo) {
    s = lo; e = hi;
    inner = src.slice(s, e).trim();
    const parenSel = inner.length >= 2 && inner.startsWith('(') && inner.endsWith(')');
    if (parenSel) inner = inner.slice(1, -1).trim();
    if (parenSel && s > 1 && (src[s - 1] === ' ' || src[s - 1] === '\t') && !/\s/.test(src[s - 2])) s = s - 1;
  } else {
    const par = enclosingParen(src, lo, hi);
    if (!par) return { error: 'nothing' };
    s = par.s; e = par.e;
    inner = src.slice(s + 1, e - 1).trim();
    // drop a single leading space before the parenthetical: "word (note)" -> "word\footnote{note}"
    if (s > 0 && (src[s - 1] === ' ' || src[s - 1] === '\t') && s > 1 && !/\s/.test(src[s - 2])) s = s - 1;
  }
  if (!inner) return { error: 'nothing' };
  const t = '\\footnote{' + inner + '}';
  return { edit: { s, e, t }, action: 'wrap', caret: s + t.length };
}

// ---- 2. Extract selection to macro -------------------------------------------------------------

export function validateMacroName(raw) {
  let v = String(raw || '').trim();
  while (v.startsWith('\\')) v = v.slice(1).trim();
  if (!v) return { ok: false, value: '', error: 'Type a macro name (letters only).' };
  if (!/^[A-Za-z]+$/.test(v)) return { ok: false, value: v, error: 'Macro names may use letters A–Z only.' };
  return { ok: true, value: v };
}

function findOccurrences(src, needle, bodyStart) {
  const m = maskIgnoredExtended(src);
  const out = [];
  if (!needle) return out;
  let i = Math.max(0, bodyStart);
  while (i <= src.length - needle.length) {
    const k = src.indexOf(needle, i);
    if (k < 0) break;
    // must be visible in masked source (not in comment / verbatim)
    let visible = true;
    for (let j = k; j < k + needle.length; j++) {
      if (m[j] !== src[j]) { visible = false; break; }
    }
    // don't start in the middle of a command name
    if (visible && /[A-Za-z]/.test(needle[0]) && k > 0 && /[A-Za-z\\]/.test(src[k - 1])) visible = false;
    if (visible && /[A-Za-z]/.test(needle[needle.length - 1]) && /[A-Za-z]/.test(src[k + needle.length] || '')) visible = false;
    if (visible && needle[0] === '\\' && k > 0 && src[k - 1] === '\\') visible = false;
    if (visible) out.push({ s: k, e: k + needle.length });
    i = k + Math.max(1, needle.length);
  }
  return out;
}

export function extractMacroEdits(src, a, b, name, replaceAll) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const sel = src.slice(lo, hi);
  if (!sel.trim()) return { error: 'empty' };
  const end = preambleEnd(src);
  if (end < 0) return { error: 'no-preamble' };
  if (lo < end) return { error: 'in-preamble' };
  if (defines(src, name, 'command', end)) return { error: 'defined', name };
  const bodyStart = src.indexOf('}', end) + 1; // after \begin{document}
  const needle = sel.trim();
  const trimL = sel.length - sel.trimStart().length;
  const trimR = sel.length - sel.trimEnd().length;
  let occ = replaceAll ? findOccurrences(src, needle, bodyStart) : [];
  if (!occ.some((o) => o.s === lo + trimL)) occ.push({ s: lo + trimL, e: hi - trimR });
  // drop overlaps
  occ.sort((x, y) => x.s - y.s);
  const kept = [];
  for (const o of occ) if (!kept.length || o.s >= kept[kept.length - 1].e) kept.push(o);

  const edits = [];
  for (const o of kept) {
    const nextCh = src[o.e] || '';
    const prevCh = o.s > 0 ? src[o.s - 1] : '';
    const useBraces = /[A-Za-z]/.test(nextCh) || /[A-Za-z]/.test(prevCh) && prevCh !== '\\' && false;
    edits.push({ s: o.s, e: o.e, t: '\\' + name + (useBraces ? '{}' : '') });
  }
  const nl = eolOf(src);
  const at = src.lastIndexOf('\n', end - 1) + 1;
  const pre = at < end && /\S/.test(src.slice(at, end)) ? nl : '';
  const insAt = pre ? end : at;
  const def = '\\newcommand{\\' + name + '}{' + needle + '}';
  edits.push({ s: insAt, e: insAt, t: pre + def + nl });
  edits.sort((x, y) => x.s - y.s);
  return { edits, count: kept.length, name, def };
}

export function openExtractMacroModal(app, cur, commit) {
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  if (cur.b <= cur.a || !src.slice(cur.a, cur.b).trim()) {
    app.toast('Select the text to extract into a macro first.');
    return false;
  }
  const end = preambleEnd(src);
  if (end < 0) { app.toast('This file has no \\begin{document}, so there is no preamble for the macro.'); return false; }
  if (cur.a < end) { app.toast('Select text in the document body, not the preamble.'); return false; }

  const p = app.makePop(null, 'pop-envren', 'Extract Selection to Custom Preamble Macro');
  if (!p) return false;
  const vw = typeof innerWidth !== 'undefined' ? innerWidth : 1024;
  const w = Math.min(440, vw - 24);
  const l = Math.max(12, Math.round((vw - w) / 2));
  if (app.pop && app.pop.el === p) {
    app.pop.rect = { left: l, top: 72, right: l + w, bottom: 92 };
    app.pop.returnCaret = cur.fromSource ? null : { f: cur.f, selA: cur.a, selB: cur.b };
  }

  const selText = src.slice(cur.a, cur.b).trim();
  const head = mk('div', 'ren-head');
  head.append(mk('span', 'ren-kind', 'Macro'));
  const preview = mk('span', 'ren-old mono', selText.length > 40 ? selText.slice(0, 40) + '…' : selText);
  head.append(preview);
  p.append(head);

  const row = mk('div', 'ren-row');
  row.append(mk('span', 'ren-prefix mono', '\\'));
  const inp = mk('input', 'code ren-inp');
  inp.type = 'text';
  inp.id = 'pux28-macro-inp';
  inp.placeholder = 'macroname';
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'Macro name');
  const btn = mk('button', 'btn-pri ren-btn', 'Extract');
  btn.type = 'button';
  row.append(inp, btn);
  p.append(row);

  const ckLab = mk('label', 'tio-ck');
  const ck = mk('input');
  ck.type = 'checkbox';
  ck.id = 'pux28-macro-all';
  ck.checked = true;
  ckLab.append(ck, document.createTextNode(' Replace all identical occurrences in document body'));
  p.append(ckLab);

  const status = mk('div', 'ren-status');
  status.id = 'pux28-macro-status';
  status.setAttribute('role', 'status');
  p.append(status);
  p.append(mk('div', 'ren-foot', 'Enter adds \\newcommand to the preamble and replaces the text · Esc cancels'));

  const sync = () => {
    const v = validateMacroName(inp.value);
    status.className = 'ren-status';
    if (!v.ok) { status.textContent = v.error; status.classList.add('err'); btn.disabled = true; }
    else if (defines(src, v.value, 'command', end)) { status.textContent = '\\' + v.value + ' is already defined in the preamble.'; status.classList.add('err'); btn.disabled = true; }
    else { status.textContent = 'Will define \\newcommand{\\' + v.value + '}{…} in the preamble.'; btn.disabled = false; }
    return v;
  };

  const apply = () => {
    const v = sync();
    if (!v.ok || btn.disabled) return;
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    commit(v.value, ck.checked);
  };

  inp.addEventListener('input', sync);
  btn.addEventListener('click', apply);
  p.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); apply(); }
  });
  sync();
  app.positionPop();
  requestAnimationFrame(() => inp.focus());
  return true;
}

// ---- 3. Section outline ------------------------------------------------------------------------

const LEVELS = { part: 0, chapter: 1, section: 2, subsection: 3, subsubsection: 4 };

export function sectionOutlineMarkdown(src) {
  const m = maskIgnoredExtended(src);
  const docEnd = preambleEnd(src);
  const heads = [];
  const re = /\\(part|chapter|section|subsection|subsubsection)(\*?)(?![A-Za-z@])/g;
  for (let x; (x = re.exec(m));) {
    if (docEnd >= 0 && x.index < docEnd) continue;
    let i = x.index + x[0].length;
    while (i < m.length && /\s/.test(m[i])) i++;
    if (m[i] === '[') {
      let d = 0;
      for (; i < m.length; i++) { if (m[i] === '[') d++; else if (m[i] === ']' && --d === 0) { i++; break; } }
      while (i < m.length && /\s/.test(m[i])) i++;
    }
    if (m[i] !== '{') continue;
    const e = groupEnd(m, i);
    if (e < 0) continue;
    let title = src.slice(i + 1, e - 1).replace(/(^|[^\\])%.*$/gm, '$1').replace(/\s+/g, ' ').trim();
    heads.push({ level: LEVELS[x[1]], starred: x[2] === '*', title: title || '(Untitled)' });
  }
  if (!heads.length) return { md: '', count: 0 };
  const hasChapters = heads.some((h) => h.level === 1);
  const counters = [0, 0, 0, 0, 0];
  const minLevel = Math.min(...heads.map((h) => h.level));
  const lines = heads.map((h) => {
    let num = '';
    if (!h.starred) {
      counters[h.level]++;
      for (let k = h.level + 1; k < counters.length; k++) counters[k] = 0;
      const top = h.level === 0 ? 0 : (hasChapters ? 1 : 2);
      const parts = [];
      for (let k = Math.min(top, h.level); k <= h.level; k++) if (counters[k] || k === h.level) parts.push(counters[k]);
      num = parts.join('.') + ' ';
    }
    return '  '.repeat(h.level - minLevel) + '- ' + num + h.title;
  });
  return { md: lines.join('\n'), count: heads.length };
}

export function writeClipboard(text, onDone) {
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } catch { /* ignore */ }
    if (onDone) onDone();
  };
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => { if (onDone) onDone(); }, fallback);
  } else {
    fallback();
  }
}
