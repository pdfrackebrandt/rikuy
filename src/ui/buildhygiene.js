// Power-user UI/UX wave 45: Package Load Order & Preamble Setup (Tell Me only).
//   - Audit Package Load Order (read-only)
//   - Insert / Remove TikZ Externalization in Preamble (toggle)
//   - Insert / Remove siunitx Setup in Preamble (toggle)

import { preambleEnd, packages, stripComments, eolOf, usePackages, docClass } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

// Every package load in the preamble in order: [{ name, s, line, p }]
function loads(src, end) {
  const out = [];
  for (const p of packages(src, end)) for (const n of p.names) out.push({ name: n.name, s: n.s, line: lineOf(src, p.s), p });
  return out;
}

// Classes that load hyperref themselves (or fix its position)
const HYPER_CLASSES = /^(beamer|acmart|elsarticle|llncs|IEEEtran|revtex4-?[12]?|achemso)$/;

export function auditPackageOrder(src) {
  const end = preambleEnd(src);
  if (end < 0) return { error: 'no-preamble', issues: [] };
  const ls = loads(src, end);
  const issues = [];
  const first = (n) => ls.find((x) => x.name === n) || null;
  const hyper = first('hyperref');
  const clever = first('cleveref');
  // hyperref should come after most packages: flag packages that follow it (cleveref is the exception:
  // it must come after hyperref)
  if (hyper) {
    for (const n of ['cleveref', 'amsthm', 'geometry', 'natbib', 'xcolor', 'algorithm']) {
      const q = first(n);
      if (!q) continue;
      if (n === 'cleveref') {
        if (q.s < hyper.s) issues.push({ pos: q.s, line: q.line, title: 'cleveref loaded before hyperref', detail: 'cleveref (line ' + q.line + ') must come after hyperref (line ' + hyper.line + ')' });
      } else if (q.s > hyper.s) {
        issues.push({ pos: q.s, line: q.line, title: 'hyperref loaded before ' + n, detail: n + ' (line ' + q.line + ') should be loaded before hyperref (line ' + hyper.line + ')' });
      }
    }
  }
  const cs = first('csquotes'), babel = first('babel');
  if (cs && babel && cs.s < babel.s) issues.push({ pos: cs.s, line: cs.line, title: 'csquotes loaded before babel', detail: 'csquotes (line ' + cs.line + ') should come after babel (line ' + babel.line + ')' });
  const seen = new Map();
  for (const x of ls) {
    if (!seen.has(x.name)) { seen.set(x.name, x); continue; }
    issues.push({ pos: x.s, line: x.line, title: 'Duplicate \\usepackage{' + x.name + '}', detail: x.name + ' is loaded again on line ' + x.line + ' (first on line ' + seen.get(x.name).line + ')' });
  }
  issues.sort((a, b) => a.pos - b.pos);
  const cls = docClass(src);
  return { issues, count: ls.length, hyperByClass: !hyper && cls && HYPER_CLASSES.test(cls.name) ? cls.name : '' };
}

export function openPackageOrderAudit(app) {
  if (!app || !app.files || !app.files.size) return false;
  const f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditPackageOrder(src);
  if (r.error === 'no-preamble') { app.toast('This file has no preamble (no \\begin{document}) to audit.'); return false; }
  const summary = 'Package load order: ' + r.issues.length + (r.issues.length === 1 ? ' issue' : ' issues') + ' in ' + r.count + ' package loads';
  const rows = r.issues.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-pkgorder-audit45', 'Package Load Order', summary, rows, r.count ? 'Preamble package order looks clean.' : 'No \\usepackage lines in the preamble.');
}

// ---- preamble helpers -------------------------------------------------------------------------

function preambleMasked(src, end) { return stripComments(src.slice(0, end)); }

// Remove the whole line(s) of [s, e) when nothing else but spaces is on them, else just [s, e).
function lineSpan(src, s, e) {
  const ls = src.lastIndexOf('\n', s - 1) + 1;
  let le = src.indexOf('\n', e);
  const lineEnd = le < 0 ? src.length : le;
  if (!src.slice(ls, s).trim() && !src.slice(e, lineEnd).trim()) return [ls, le < 0 ? src.length : le + 1];
  return [s, e];
}

function insertBeforeDoc(src, end, text) {
  const at = src.lastIndexOf('\n', end - 1) + 1;
  return { s: at, e: at, t: text };
}

// Apply edits to a copy (for chaining package insertion with placement)
export function applyAll(src, edits) {
  let out = src;
  for (const e of [...edits].sort((x, y) => y.s - x.s)) out = out.slice(0, e.s) + e.t + out.slice(e.e);
  return out;
}

// Map a position in `work` (src with pk applied) back to src; an insertion at the mapped spot goes after pk's text.
function unmap(pos, pk) {
  let delta = 0;
  for (const e of [...pk].sort((x, y) => x.s - y.s)) {
    const ws = e.s + delta;
    const we = ws + e.t.length;
    if (pos >= we) delta += e.t.length - (e.e - e.s);
    else if (pos > ws) return e.s + (e.e - e.s);
    else break;
  }
  return pos - delta;
}

// ---- 2. TikZ externalization --------------------------------------------------------------------

export function tikzExternalizeEdits(src) {
  const end = preambleEnd(src);
  if (end < 0) return { error: 'no-preamble' };
  const pre = preambleMasked(src, end);
  const eol = eolOf(src);
  const ext = /\\tikzexternalize(?![A-Za-z@])(\s*\[[^\]]*\])?/.exec(pre);
  const libs = [];
  for (const m of pre.matchAll(/\\usetikzlibrary\s*\{([^{}]*)\}/g)) libs.push({ s: m.index, e: m.index + m[0].length, listS: m.index + m[0].indexOf('{') + 1, names: m[1] });
  const libExt = libs.find((l) => l.names.split(',').some((x) => x.trim() === 'external'));
  if (ext || libExt) {
    const edits = [];
    if (ext) { const [a, b] = lineSpan(src, ext.index, ext.index + ext[0].length); edits.push({ s: a, e: b, t: '' }); }
    if (libExt) {
      const names = libExt.names.split(',').map((x) => x.trim()).filter(Boolean);
      if (names.length === 1) { const [a, b] = lineSpan(src, libExt.s, libExt.e); edits.push({ s: a, e: b, t: '' }); }
      else edits.push({ s: libExt.s, e: libExt.e, t: '\\usetikzlibrary{' + names.filter((x) => x !== 'external').join(',') + '}' });
    }
    return { edits, action: 'removed' };
  }
  const names = new Set(loads(src, end).map((x) => x.name));
  const edits = [];
  let work = src, wend = end;
  const notes = [];
  const hasTikz = names.has('tikz') || libs.length > 0 || /\\documentclass\s*(\[[^\]]*\])?\s*\{beamer\}/.test(pre);
  if (!hasTikz) {
    const pk = usePackages(src, ['tikz']);
    edits.push(...pk);
    if (pk.length) notes.push('added \\usepackage{tikz}');
    work = applyAll(src, pk);
    wend = preambleEnd(work);
  }
  const block = '\\usetikzlibrary{external}' + eol + '\\tikzexternalize[prefix=tikz-cache/]' + eol;
  // after the tikz package line when it stands alone on its line, else before \begin{document}
  const tl = packages(work, wend).filter((p) => p.names.some((n) => n.name === 'tikz')).pop();
  let ins;
  if (tl && tl.line[1] <= wend && work[tl.line[1] - 1] === '\n') ins = { s: tl.line[1], e: tl.line[1], t: block };
  else ins = insertBeforeDoc(work, wend, block);
  const at = unmap(ins.s, edits);
  const same = edits.find((x) => x.s === at && x.e === at);
  // (a package line inserted at the same spot goes first, so the block follows it)
  if (same) same.t = same.t + ins.t;
  else edits.push({ s: at, e: at, t: ins.t });
  return { edits, action: 'inserted', notes };
}

// ---- 3. siunitx setup ---------------------------------------------------------------------------

export const SIUNITX_SETUP = '\\sisetup{detect-all, group-separator={,}, group-minimum-digits=4, table-align-text-post=false}';

export function siunitxSetupEdits(src) {
  const end = preambleEnd(src);
  if (end < 0) return { error: 'no-preamble' };
  const pre = preambleMasked(src, end);
  const eol = eolOf(src);
  const m = /\\sisetup(?![A-Za-z@])\s*\{/.exec(pre);
  if (m) {
    // remove the existing \sisetup{...}
    let d = 0, i = m.index + m[0].length - 1, e = -1;
    for (; i < pre.length; i++) {
      if (pre[i] === '\\') { i++; continue; }
      if (pre[i] === '{') d++;
      else if (pre[i] === '}' && --d === 0) { e = i + 1; break; }
    }
    if (e < 0) e = m.index + m[0].length;
    const [a, b] = lineSpan(src, m.index, e);
    return { edits: [{ s: a, e: b, t: '' }], action: 'removed' };
  }
  const names = new Set(loads(src, end).map((x) => x.name));
  const edits = [], notes = [];
  let work = src, wend = end;
  if (!names.has('siunitx')) {
    const pk = usePackages(src, ['siunitx']);
    edits.push(...pk);
    if (pk.length) notes.push('added \\usepackage{siunitx}');
    work = applyAll(src, pk);
    wend = preambleEnd(work);
  }
  const sl = packages(work, wend).filter((p) => p.names.some((n) => n.name === 'siunitx')).pop();
  let ins;
  if (sl && sl.line[1] <= wend && work[sl.line[1] - 1] === '\n') ins = { s: sl.line[1], e: sl.line[1], t: SIUNITX_SETUP + eol };
  else ins = insertBeforeDoc(work, wend, SIUNITX_SETUP + eol);
  const at = unmap(ins.s, edits);
  const same = edits.find((x) => x.s === at && x.e === at);
  // (a package line inserted at the same spot goes first, so the block follows it)
  if (same) same.t = same.t + ins.t;
  else edits.push({ s: at, e: at, t: ins.t });
  return { edits, action: 'inserted', notes };
}
