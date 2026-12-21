// Power-user UI/UX wave 44: Hyperlinks, Cross-References & PDF Metadata (Tell Me only).
//   - Insert / Update \hypersetup PDF Metadata (pdftitle / pdfauthor from \title / \author)
//   - Audit External URLs & Links (read-only modal)
//   - Convert Bare URLs to \url{...} (selection or document body)

import { mk } from './dom.js';
import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, packages, lastCall, stripComments, eolOf, groupEnd, usePackages } from '../preamble.js';
import { lineOf } from './tikzergo.js';

// ---- shared ------------------------------------------------------------------------------------

function loadedPackages(src) {
  const end = preambleEnd(src);
  const names = new Set();
  if (end < 0) return { end, names };
  for (const p of packages(src, end)) for (const n of p.names) names.add(n.name);
  return { end, names };
}

const HYPER_CLASSES = /\\documentclass\s*(\[[^\]]*\])?\s*\{(beamer|acmart|elsarticle|llncs|IEEEtran|revtex4-?[12]?|achemso|aomart|amsart|amsbook|amsproc|scrartcl|scrbook|scrreprt|moderncv|tufte-handout|tufte-book)\}/;

function bodyRange(src, masked) {
  const end = preambleEnd(src);
  let s = 0;
  if (end >= 0) {
    const m = /\\begin\{document\}/.exec(masked.slice(end));
    s = m ? end + m.index + m[0].length : end;
  }
  const e = masked.indexOf('\\end{document}', s);
  return [s, e >= 0 ? e : src.length];
}

function groupAfter(masked, i) {
  while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
  return masked[i] === '{' ? groupEnd(masked, i) : -1;
}

// Every \url{...}, \href[..]{url}{text}, \nolinkurl, \path in [from, to): { cmd, s, e, urlS, urlE }
function linkCommands(masked, from, to) {
  const out = [];
  const re = /\\(url|href|nolinkurl|path|hyperref)(?![A-Za-z@])/g;
  re.lastIndex = from;
  let m;
  while ((m = re.exec(masked)) && m.index < to) {
    let i = m.index + m[0].length;
    while (i < to && /\s/.test(masked[i])) i++;
    if (masked[i] === '[') { const n = groupEnd(masked, i); if (n > 0) { i = n; while (i < to && /\s/.test(masked[i])) i++; } }
    if (masked[i] !== '{') continue;
    const n = groupEnd(masked, i);
    if (n < 0) continue;
    let e = n;
    const cmd = m[1];
    if (cmd === 'href') { const n2 = groupAfter(masked, n); if (n2 > 0) e = n2; }
    out.push({ cmd, s: m.index, e, urlS: i + 1, urlE: n - 1 });
    re.lastIndex = n;
  }
  return out;
}

function trimUrlTrailing(raw) {
  let t = raw;
  for (;;) {
    const before = t;
    t = t.replace(/[.,;:!?]+$/, '');
    if (t.endsWith(')') && (t.match(/\(/g) || []).length < (t.match(/\)/g) || []).length) t = t.slice(0, -1);
    if (t === before) break;
  }
  return t;
}

// Bare http(s) URLs in the masked body, outside \url/\href/...: [{ s, e, url }]
function bareUrls(src, masked, from, to) {
  const chars = masked.slice(0, to).split('');
  for (const l of linkCommands(masked, from, to)) for (let i = l.s; i < l.e; i++) if (chars[i] !== '\n') chars[i] = ' ';
  // \includegraphics{http...}, \url without braces? leave commands' brace args of includegraphics alone
  const scan = chars.join('');
  const out = [];
  const re = /https?:\/\/[^\s<>"{}|\\^`]+/g;
  re.lastIndex = from;
  let m;
  while ((m = re.exec(scan)) && m.index < to) {
    const t = trimUrlTrailing(m[0]);
    if (!/^https?:\/\/[^/\s]/.test(t) && !/^https?:\/\/\S/.test(t)) continue;
    out.push({ s: m.index, e: m.index + t.length, url: t });
  }
  return out;
}

// ---- 1. \hypersetup PDF metadata ---------------------------------------------------------------

function metaText(s) {
  return String(s || '')
    .replace(/\\thanks\s*\{(?:[^{}]|\{[^{}]*\})*\}/g, '')
    .replace(/\\\\(\[[^\]]*\])?/g, ', ')
    .replace(/\\and(?![A-Za-z])/g, ', ')
    .replace(/\s+/g, ' ').replace(/\s+,/g, ',')
    .replace(/^[\s,]+|[\s,]+$/g, '');
}

function preambleCall(src, cmd, end) {
  const pre = stripComments(src.slice(0, end));
  const re = new RegExp('\\\\' + cmd + '(?![A-Za-z@])', 'g');
  let m;
  while ((m = re.exec(pre))) {
    let i = m.index + m[0].length;
    while (i < pre.length && /\s/.test(pre[i])) i++;
    if (pre[i] === '[') { const n = groupEnd(pre, i); if (n > 0) { i = n; while (i < pre.length && /\s/.test(pre[i])) i++; } }
    if (pre[i] !== '{') continue;
    const n = groupEnd(pre, i);
    if (n < 0) continue;
    return src.slice(i + 1, n - 1);
  }
  return null;
}

const META_KEYS = ['pdftitle', 'pdfauthor', 'colorlinks', 'linkcolor', 'citecolor', 'urlcolor'];

export function hypersetupMetadataEdits(src, mainSrc) {
  const end = preambleEnd(mainSrc);
  if (end < 0) return { error: 'no-preamble' };
  void src;
  const eol = eolOf(mainSrc);
  const edits = [];
  const notes = [];
  const { names } = loadedPackages(mainSrc);
  const cls = HYPER_CLASSES.exec(stripComments(mainSrc.slice(0, end)));
  if (!names.has('hyperref') && !cls) {
    const pk = usePackages(mainSrc, ['hyperref']).map((e) => ({ ...e }));
    edits.push(...pk);
    if (pk.length) notes.push('added \\usepackage{hyperref}');
  }
  // title/author: from the main preamble, else from this file's preamble
  let title = preambleCall(mainSrc, 'title', end);
  let author = preambleCall(mainSrc, 'author', end);
  const hs = lastCall(mainSrc, 'hypersetup', end);
  if (hs) {
    const existing = parseKVSafe(mainSrc, hs.arg[0], hs.arg[1]);
    const have = new Map(existing.map((x) => [x.key, x]));
    const want = {};
    if (!have.has('pdftitle')) want.pdftitle = '{' + metaText(title) + '}';
    if (!have.has('pdfauthor')) want.pdfauthor = '{' + metaText(author) + '}';
    for (const [k, v] of [['colorlinks', 'true'], ['linkcolor', 'blue'], ['citecolor', 'blue'], ['urlcolor', 'blue']]) if (!have.has(k)) want[k] = v;
    const keys = Object.keys(want);
    if (!keys.length) return { error: 'uptodate' };
    const argText = mainSrc.slice(hs.arg[0], hs.arg[1]);
    const trail = /\s*$/.exec(argText)[0];
    const core = argText.slice(0, argText.length - trail.length);
    const sep = core.trim() ? (core.trimEnd().endsWith(',') ? ' ' : ', ') : '';
    const add = keys.map((k) => k + '=' + want[k]).join(', ');
    edits.push({ s: hs.arg[1] - trail.length, e: hs.arg[1] - trail.length, t: sep + add });
    return { edits, action: 'updated', added: keys, notes, title: metaText(title), author: metaText(author) };
  }
  const block = '\\hypersetup{pdftitle={' + metaText(title) + '}, pdfauthor={' + metaText(author) + '}, colorlinks=true, linkcolor=blue, citecolor=blue, urlcolor=blue}';
  // after hyperref's line if it is on its own line, else just before \begin{document}
  let at = mainSrc.lastIndexOf('\n', end - 1) + 1;
  let text = block + eol;
  const line = packages(mainSrc, end).filter((p) => p.names.some((n) => n.name === 'hyperref')).pop();
  if (line && !edits.length) {
    const after = line.line[1];
    if (after <= end && (after === 0 || mainSrc[after - 1] === '\n')) { at = after; }
  }
  if (edits.length) {
    // hyperref is being added: place the block after the inserted package line when it shares the spot
    const ins = edits.find((e) => e.s === e.e);
    if (ins && ins.s <= at) {
      ins.t = ins.t.replace(/\n$/, '') + eol + block + eol;
      return { edits, action: 'inserted', notes, title: metaText(title), author: metaText(author), block };
    }
  }
  edits.push({ s: at, e: at, t: text });
  return { edits, action: 'inserted', notes, title: metaText(title), author: metaText(author), block };
}

function parseKVSafe(src, s, e) {
  const plain = stripComments(src.slice(0, e));
  const out = [];
  // split top-level commas
  let depth = 0, start = s;
  for (let i = s; i <= e; i++) {
    const c = plain[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}') depth--;
    if (i === e || (c === ',' && depth === 0)) {
      const item = plain.slice(start, i).trim();
      if (item) { const q = item.indexOf('='); out.push({ key: (q < 0 ? item : item.slice(0, q)).trim() }); }
      start = i + 1;
    }
  }
  return out;
}

// ---- 2. Audit -----------------------------------------------------------------------------------

export function auditUrls(src) {
  const masked = maskIgnoredExtended(src);
  const [bs, be] = bodyRange(src, masked);
  const links = linkCommands(masked, bs, be).filter((l) => l.cmd === 'url' || l.cmd === 'href' || l.cmd === 'nolinkurl');
  const issues = [];
  for (const l of links) {
    if (l.cmd !== 'href') continue;
    const u = src.slice(l.urlS, l.urlE);
    const bad = [];
    for (let i = 0; i < u.length; i++) {
      if ((u[i] === '%' || u[i] === '#') && (i === 0 || u[i - 1] !== '\\')) bad.push(u[i]);
    }
    if (bad.length) issues.push({ kind: 'unescaped', pos: l.s, line: lineOf(src, l.s), title: 'Unescaped ' + [...new Set(bad)].join(' and ') + ' inside \\href', detail: u.trim().slice(0, 120) });
  }
  const bare = bareUrls(src, masked, bs, be);
  for (const b of bare) issues.push({ kind: 'bare', pos: b.s, line: lineOf(src, b.s), title: 'Bare URL not wrapped in \\url or \\href', detail: b.url.slice(0, 120) });
  // duplicates: normalized URL text across \url/\href/\nolinkurl and bare URLs
  const seen = new Map();
  const norm = (u) => u.trim().replace(/\\([%#&_$])/g, '$1').replace(/\/+$/, '');
  const all = [...links.map((l) => ({ url: src.slice(l.urlS, l.urlE), pos: l.s })), ...bare.map((b) => ({ url: b.url, pos: b.s }))].sort((x, y) => x.pos - y.pos);
  for (const x of all) {
    const k = norm(x.url);
    if (!k) continue;
    if (!seen.has(k)) seen.set(k, []);
    seen.get(k).push(x.pos);
  }
  let dups = 0;
  for (const [k, ps] of seen) {
    if (ps.length > 1) {
      dups++;
      issues.push({ kind: 'duplicate', pos: ps[1], line: lineOf(src, ps[1]), title: 'Duplicate URL (' + ps.length + '×)', detail: k.slice(0, 120) + ' · lines ' + ps.map((p) => lineOf(src, p)).join(', ') });
    }
  }
  issues.sort((x, y) => x.pos - y.pos);
  return {
    issues,
    total: all.length,
    unescaped: issues.filter((i) => i.kind === 'unescaped').length,
    bare: bare.length,
    duplicates: dups,
  };
}

export function auditSummary(r) {
  const pl = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  return 'URL audit: ' + pl(r.total, 'link', 'links') + ' · ' + r.unescaped + ' unescaped %/# in \\href · ' + pl(r.bare, 'bare URL', 'bare URLs') + ' · ' + pl(r.duplicates, 'duplicate', 'duplicates');
}

// ---- audit modal (read-only) -------------------------------------------------------------------

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b };
}

async function jumpTo(app, kept, f, p) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  if (app.pop) app.closePop();
  if (app.root) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
}

export function openUrlAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditUrls(src);
  const summary = auditSummary(r);
  if (!r.issues.length) { app.toast(r.total ? summary + ' · all clean.' : 'No URLs or links found in ' + f + '.'); return true; }
  app.toast(summary + '.');
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-url-audit44', 'External URLs & Links');
  if (!p) return false;
  const W = Math.min(580, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;
  const sum = mk('div', 'chk-summary', summary + ' in ' + f);
  sum.setAttribute('aria-live', 'polite');
  p.append(sum);
  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'External URLs & Links');
  p.append(list);
  const rows = [];
  let selIdx = 0;
  for (const it of r.issues) {
    const row = mk('div', 'chk-row');
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.append(mk('div', 'chk-title', it.title), mk('div', 'chk-detail', 'line ' + it.line + ' · ' + it.detail));
    row.append(main);
    const go = () => jumpTo(app, kept, f, it.pos);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to line ' + it.line);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    rows.push({ el: row, go });
  }
  const syncSel = () => rows.forEach((x, i) => {
    x.el.classList.toggle('on', i === selIdx);
    x.el.setAttribute('aria-selected', i === selIdx ? 'true' : 'false');
    x.el.tabIndex = i === selIdx ? 0 : -1;
  });
  p.addEventListener('keydown', (e) => {
    if (!rows.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
      syncSel();
      rows[selIdx].el.focus({ preventScroll: true });
      rows[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && !(e.target && e.target.tagName === 'BUTTON' && !e.target.classList.contains('chk-jump'))) {
      e.preventDefault();
      rows[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (rows.length) rows[0].el.focus({ preventScroll: true }); });
  return true;
}

// ---- 3. Convert bare URLs ----------------------------------------------------------------------

// sel: [a, b] or null for the whole body
export function convertBareUrlsEdits(src, sel, mainSrc) {
  const masked = maskIgnoredExtended(src);
  const [bs, be] = bodyRange(src, masked);
  let from = bs, to = be;
  const inSel = !!(sel && sel[1] > sel[0]);
  if (inSel) { from = Math.max(sel[0], 0); to = Math.min(sel[1], src.length); }
  const found = bareUrls(src, masked, from, to).filter((b) => b.s >= from && b.e <= to);
  if (!found.length) return { edits: [], count: 0, inSel };
  const edits = found.map((b) => ({ s: b.s, e: b.e, t: '\\url{' + b.url + '}' }));
  const notes = [];
  const { names, end } = loadedPackages(mainSrc);
  if (end >= 0 && !names.has('hyperref') && !names.has('url') && !HYPER_CLASSES.exec(stripComments(mainSrc.slice(0, end)))) {
    const pk = usePackages(mainSrc, ['hyperref']);
    if (pk.length) { edits.push(...pk.map((e) => ({ ...e, main: true }))); notes.push('added \\usepackage{hyperref}'); }
  }
  return { edits, count: found.length, inSel, notes };
}
