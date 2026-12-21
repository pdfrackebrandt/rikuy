// Power-user UI/UX wave 38: Regression & Econometrics Tables (Tell Me only).
//   - Insert Regression Table Template (models x variables, optional threeparttable notes) modal
//   - Toggle Significance Stars on the number / \num{...} at the caret
//       (in math / tables: plain -> ^{*} -> ^{**} -> ^{***} -> plain; in prose: plain * / ** / ***)
//   - Wrap / Unwrap Parentheses around the numeric token (or \num{...}) at the caret (standard errors)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { mk } from './dom.js';

// ---- shared scanners ---------------------------------------------------------------------------

function preambleEnd(masked) {
  const bd = /\\begin\s*\{document\}/.exec(masked);
  return bd ? bd.index : -1;
}

// Packages loaded in the preamble (or by an AMS document class).
export function loadedPackages(src) {
  const masked = maskIgnoredExtended(src);
  const pe = preambleEnd(masked);
  const pre = masked.slice(0, pe < 0 ? masked.length : pe);
  const out = new Set();
  const re = /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g;
  for (let m; (m = re.exec(pre));) for (const p of m[1].split(',')) if (p.trim()) out.add(p.trim());
  const dc = /\\documentclass\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/.exec(pre);
  if (dc && /^ams(?:art|book|proc)$/.test(dc[1].trim())) { out.add('amsmath'); out.add('amsfonts'); }
  if (out.has('mathtools')) out.add('amsmath');
  return out;
}

// One edit adding \usepackage lines for the missing packages, right after \documentclass
// (null when nothing is missing, or when the file is a fragment without a preamble).
export function addPackagesEdit(src, pkgs) {
  const masked = maskIgnoredExtended(src);
  const pe = preambleEnd(masked);
  const have = loadedPackages(src);
  const missing = pkgs.filter((p) => !have.has(p));
  if (!missing.length) return null;
  const dc = /\\documentclass\s*(?:\[[^\]]*\])?\s*\{[^{}]*\}/.exec(masked);
  if (!dc) {
    if (pe < 0) return null; // fragment / included file: its preamble lives elsewhere
    return { s: 0, e: 0, t: missing.map((p) => '\\usepackage{' + p + '}\n').join('') };
  }
  let at = dc.index + dc[0].length;
  // stay on the \documentclass line's end
  const nl = masked.indexOf('\n', at);
  if (nl >= 0 && /^[ \t]*(?:%.*)?$/.test(masked.slice(at, nl))) at = nl + 1;
  const lead = at > 0 && src[at - 1] !== '\n' ? '\n' : '';
  return { s: at, e: at, t: lead + missing.map((p) => '\\usepackage{' + p + '}\n').join(''), missing };
}

const MATH_ENVS = new Set([
  'equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*',
  'eqnarray', 'eqnarray*', 'displaymath', 'math', 'flalign', 'flalign*', 'alignat', 'alignat*',
  'pmatrix', 'bmatrix', 'vmatrix', 'Bmatrix', 'Vmatrix', 'matrix', 'smallmatrix', 'cases', 'dcases',
  'aligned', 'gathered', 'split', 'array',
]);

export function inMathAt(src, pos, maskedIn) {
  const masked = maskedIn || maskIgnoredExtended(src);
  const re = /\\(begin|end)\s*\{([^{}]+)\}/g;
  const stack = [];
  for (let m; (m = re.exec(masked));) {
    if (m.index >= pos) break;
    const env = m[2].trim();
    if (m[1] === 'begin') stack.push(env);
    else for (let k = stack.length - 1; k >= 0; k--) if (stack[k] === env) { stack.splice(k, 1); break; }
  }
  if (stack.some((e) => MATH_ENVS.has(e))) return true;
  const bd = /\\begin\s*\{document\}/.exec(masked);
  let i = bd ? bd.index + bd[0].length : 0;
  let dollar = false, dd = false, paren = false, brack = false;
  while (i < pos && i < masked.length) {
    if (masked[i] === '\\') {
      const n = masked[i + 1];
      if (n === '(') paren = true;
      else if (n === ')') paren = false;
      else if (n === '[') brack = true;
      else if (n === ']') brack = false;
      i += 2;
      continue;
    }
    if (masked[i] === '$') {
      if (masked[i + 1] === '$') { dd = !dd; i += 2; continue; }
      if (!dd) dollar = !dollar;
      i++;
      continue;
    }
    i++;
  }
  return dollar || dd || paren || brack;
}

const TABLE_ENVS = /^(?:tabular|tabular\*|tabularx|tabulary|longtable|array|NiceTabular|NiceTabularX|tblr|longtblr|talltblr)$/;

export function inTableAt(src, pos, maskedIn) {
  const masked = maskedIn || maskIgnoredExtended(src);
  const re = /\\(begin|end)\s*\{([^{}]+)\}/g;
  let depth = 0;
  for (let m; (m = re.exec(masked));) {
    if (m.index >= pos) break;
    if (!TABLE_ENVS.test(m[2].trim())) continue;
    if (m[1] === 'begin') depth++;
    else depth = Math.max(0, depth - 1);
  }
  return depth > 0;
}

function isEscaped(s, idx) {
  let bs = 0;
  for (let k = idx - 1; k >= 0 && s[k] === '\\'; k--) bs++;
  return (bs & 1) === 1;
}

// ---- numeric tokens ----------------------------------------------------------------------------

const NUM_RE = /(?:\d{1,3}(?:,\d{3})+|\d+)?(?:\.\d+)?/y;
const NUM_CMD_RE = /\\(num|qty|SI|si)(?![A-Za-z])/y;

function skipOptArg(masked, i) {
  let k = i;
  while (masked[k] === ' ' || masked[k] === '\t') k++;
  if (masked[k] !== '[') return i;
  let depth = 0;
  for (let p = k; p < masked.length; p++) {
    if (masked[p] === '\\') { p++; continue; }
    if (masked[p] === '[') depth++;
    else if (masked[p] === ']') { depth--; if (depth === 0) return p + 1; }
  }
  return i;
}

function braceEnd(masked, open) {
  let depth = 0;
  for (let i = open; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i; }
  }
  return -1;
}

// All numeric tokens: bare numbers and \num{...} / \num[..]{...} (also \qty, \SI).
export function numericTokens(src) {
  const masked = maskIgnoredExtended(src);
  const out = [];
  const covered = [];
  const cmdRe = /\\(?:num|qty|SI|si)(?![A-Za-z])/g;
  for (let m; (m = cmdRe.exec(masked));) {
    let k = skipOptArg(masked, m.index + m[0].length);
    while (masked[k] === ' ' || masked[k] === '\t') k++;
    if (masked[k] !== '{') continue;
    let close = braceEnd(masked, k);
    if (close < 0) continue;
    let end = close + 1;
    // \qty{1.2}{kg}: include the unit argument
    if (m[0] !== '\\num' && m[0] !== '\\si') {
      let q = end;
      while (masked[q] === ' ') q++;
      if (masked[q] === '{') { const c2 = braceEnd(masked, q); if (c2 > 0) end = c2 + 1; }
    }
    out.push({ s: m.index, e: end, kind: 'num' });
    covered.push([m.index, end]);
  }
  for (let i = 0; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') {
      // skip a control word / symbol so \frac12 digits are fine but \v2 names are not digits anyway
      if (/[A-Za-z@]/.test(masked[i + 1] || '')) { i++; while (i + 1 < masked.length && /[A-Za-z@]/.test(masked[i + 1])) i++; }
      else i++;
      continue;
    }
    if (!/\d/.test(c) && !(c === '.' && /\d/.test(masked[i + 1] || ''))) continue;
    if (covered.some(([a, b]) => i >= a && i < b)) { continue; }
    const prev = i > 0 ? masked[i - 1] : '';
    if (/[A-Za-z@._]/.test(prev)) { while (i + 1 < masked.length && /[\d.]/.test(masked[i + 1])) i++; continue; }
    NUM_RE.lastIndex = i;
    const m = NUM_RE.exec(masked);
    if (!m || !m[0] || !/\d/.test(m[0])) continue;
    let e = i + m[0].length;
    if (masked[e - 1] === ',') e--; // trailing comma is punctuation
    // a leading minus sign directly attached (not a binary minus after a number/letter)
    let s = i;
    if ((masked[s - 1] === '-' || masked[s - 1] === '\u2212') && !/[\dA-Za-z)}\]]/.test(masked[s - 2] || ' ') && !(masked[s - 1] === '-' && masked[s - 2] === '-')) s--;
    out.push({ s, e, kind: 'bare' });
    i = e - 1;
  }
  out.sort((a, b) => a.s - b.s);
  return out;
}

// Significance stars right after a token: ^{***}, $^{*}$ / $^{**}$ / $^{***}$, or plain *** in text.
function starsAfter(src, masked, e) {
  let rest = masked.slice(e, e + 16);
  let m = /^\$\s*\^\s*\{(\*{1,3})\}\s*\$/.exec(rest) || /^\$\s*\^\s*(\*{1,3})\s*\$/.exec(rest);
  if (m) return { n: m[1].length, end: e + m[0].length, style: 'textsuper' };
  m = /^\s*\^\s*\{(\*{1,3})\}/.exec(rest) || /^\s*\^\s*(\*{1,3})(?!\*)/.exec(rest);
  if (m) return { n: m[1].length, end: e + m[0].length, style: 'super' };
  m = /^(\*{1,3})(?!\*)/.exec(rest);
  if (m && !isEscaped(masked, e)) return { n: m[1].length, end: e + m[0].length, style: 'plain' };
  return { n: 0, end: e, style: null };
}

// The numeric token at the caret (inside it, or touching either edge; or on its stars / parens).
export function numericTokenAt(src, a, b = a) {
  const masked = maskIgnoredExtended(src);
  const toks = numericTokens(src);
  let best = null;
  for (const t of toks) {
    const st = starsAfter(src, masked, t.e);
    let s = t.s, e = st.end;
    // surrounding parentheses hugging the token (+stars) or the token alone
    let ps = s, pe = e;
    if (masked[s - 1] === '(' && masked[e] === ')') { ps = s - 1; pe = e + 1; }
    else if (masked[s - 1] === '(' && masked[t.e] === ')') { ps = s - 1; pe = Math.max(e, t.e + 1); }
    const hit = (a >= ps && a <= pe) || (b > a && a >= ps && b <= pe);
    if (!hit) continue;
    const span = pe - ps;
    if (!best || span < best.span) best = { ...t, stars: st, span, ps, pe };
  }
  return best;
}

function starsText(n, style) {
  if (!n) return '';
  const st = '*'.repeat(n);
  if (style === 'plain') return st;
  if (style === 'textsuper') return '$^{' + st + '}$';
  return '^{' + st + '}';
}

export function toggleSignificanceStarsEdit(src, a, b = a) {
  const tok = numericTokenAt(src, a, Math.max(a, b));
  if (!tok) return { error: 'Place the caret on a number or \\num{...} to cycle its significance stars.' };
  const masked = maskIgnoredExtended(src);
  const cur = tok.stars.n;
  const next = (cur + 1) % 4;
  const inMath = inMathAt(src, tok.s, masked);
  const inTable = inTableAt(src, tok.s, masked);
  let style = tok.stars.style;
  if (!style) style = inMath ? 'super' : (inTable ? 'textsuper' : 'plain');
  // a superscript written in text outside math needs $...$
  if (style === 'super' && !inMath) style = 'textsuper';
  const s = tok.e, e = tok.stars.end;
  const t = starsText(next, style);
  const caret = s + t.length;
  return { edits: [{ s, e, t }], caret, from: cur, to: next, style };
}

export function wrapStandardErrorParensEdit(src, a, b = a) {
  const tok = numericTokenAt(src, a, Math.max(a, b));
  if (!tok) return { error: 'Place the caret on a number or \\num{...} to wrap it in parentheses.' };
  const masked = maskIgnoredExtended(src);
  const s = tok.s, e = tok.e;
  if (masked[s - 1] === '(' && masked[e] === ')') {
    return { edits: [{ s: s - 1, e: s, t: '' }, { s: e, e: e + 1, t: '' }], caret: Math.max(s - 1, Math.min(a, b) - 1), wrapped: false };
  }
  // stars inside the parentheses: (0.042***) -- treat as wrapped
  if (masked[s - 1] === '(' && masked[tok.stars.end] === ')') {
    return { edits: [{ s: s - 1, e: s, t: '' }, { s: tok.stars.end, e: tok.stars.end + 1, t: '' }], caret: Math.max(s - 1, Math.min(a, b) - 1), wrapped: false };
  }
  return { edits: [{ s, e, t: '(' + src.slice(s, e) + ')' }], caret: Math.min(a, b) + 1, wrapped: true };
}

// ---- regression table template -------------------------------------------------------------------

function clampInt(v, lo, hi, dflt) {
  const n = parseInt(String(v), 10);
  if (!Number.isFinite(n)) return dflt;
  return Math.max(lo, Math.min(hi, n));
}

export function regressionTableText(models, vars, notes) {
  const m = clampInt(models, 1, 12, 3);
  const v = clampInt(vars, 1, 30, 3);
  const cells = (txt) => Array(m).fill(txt).join(' & ');
  const ind = notes ? '    ' : '  ';
  const L = [];
  L.push('\\begin{table}[htbp]');
  L.push('  \\centering');
  L.push('  \\caption{Regression results}');
  L.push('  \\label{tab:regression}');
  if (notes) L.push('  \\begin{threeparttable}');
  L.push(ind + '\\begin{tabular}{l' + 'c'.repeat(m) + '}');
  L.push(ind + '  \\toprule');
  L.push(ind + '  ' + ' & ' + Array.from({ length: m }, (_, i) => '(' + (i + 1) + ')').join(' & ') + ' \\\\');
  L.push(ind + '  \\midrule');
  for (let i = 0; i < v; i++) {
    L.push(ind + '  Variable ' + (i + 1) + ' & ' + cells('') + ' \\\\');
    L.push(ind + '   & ' + cells('(  )') + ' \\\\');
  }
  L.push(ind + '  \\midrule');
  L.push(ind + '  Observations & ' + cells('') + ' \\\\');
  L.push(ind + '  $R^2$ & ' + cells('') + ' \\\\');
  L.push(ind + '  \\bottomrule');
  L.push(ind + '\\end{tabular}');
  if (notes) {
    L.push('  \\begin{tablenotes}[flushleft]');
    L.push('    \\small');
    L.push('    \\item Notes: Standard errors in parentheses. *** p<0.01, ** p<0.05, * p<0.1');
    L.push('  \\end{tablenotes}');
    L.push('  \\end{threeparttable}');
  } else {
    L.push('  \\\\[2pt]');
    L.push('  {\\footnotesize Notes: Standard errors in parentheses. *** p<0.01, ** p<0.05, * p<0.1}');
  }
  L.push('\\end{table}');
  return L.join('\n');
}

function lineIndentAt(src, pos) {
  const ls = src.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
  return (/^[ \t]*/.exec(src.slice(ls, pos)) || [''])[0];
}

export function insertRegressionTableEdit(src, a, b, opts = {}) {
  const models = clampInt(opts.models, 1, 12, 3);
  const vars = clampInt(opts.vars, 1, 30, 3);
  const notes = opts.notes !== false;
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const masked = maskIgnoredExtended(src);
  const bd = /\\begin\s*\{document\}/.exec(masked);
  if (bd && lo < bd.index + bd[0].length) return { error: 'Place the caret in the document body to insert a regression table.' };
  if (inMathAt(src, lo, masked)) return { error: 'Place the caret outside math to insert a regression table.' };
  let s = lo, e = hi;
  const ls = src.lastIndexOf('\n', lo - 1) + 1;
  const onBlankLine = lo === hi && !src.slice(ls, lo).trim() && (src[lo] === '\n' || lo === src.length || !src.slice(lo, src.indexOf('\n', lo) < 0 ? src.length : src.indexOf('\n', lo)).trim());
  let text = regressionTableText(models, vars, notes);
  if (onBlankLine) {
    s = ls;
    const le = src.indexOf('\n', lo);
    e = le < 0 ? src.length : le;
  } else {
    const before = lo > 0 && src[lo - 1] !== '\n' ? '\n' : '';
    const after = hi < src.length && src[hi] !== '\n' ? '\n' : '';
    text = before + text + after;
  }
  const ind = onBlankLine ? lineIndentAt(src, lo) : '';
  if (ind) text = text.split('\n').map((l) => ind + l).join('\n');
  const edits = [{ s, e, t: text }];
  const pkgs = addPackagesEdit(src, notes ? ['booktabs', 'threeparttable'] : ['booktabs']);
  const added = [];
  if (pkgs && pkgs.s <= s) { edits.push(pkgs); added.push(...(pkgs.missing || [])); }
  const shift = pkgs && pkgs.s <= s ? pkgs.t.length : 0;
  const capIdx = text.indexOf('\\caption{') + '\\caption{'.length;
  return { edits, caret: s + shift + capIdx, models, vars, notes, added };
}

// ---- modal ----------------------------------------------------------------------------------------

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: Math.min(c.a, c.b), selB: Math.max(c.a, c.b) };
}

export function openRegressionTableModal(app, cur, onInsert) {
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-dlg pop-regression-template', 'Insert Regression Table Template');
  if (!p) return false;
  const W = Math.min(460, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 64, bottom: 64, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const form = mk('div', 'reg-tpl-form');
  form.style.display = 'grid';
  form.style.gridTemplateColumns = 'auto 1fr';
  form.style.gap = '8px 12px';
  form.style.alignItems = 'center';
  form.style.padding = '8px 4px';
  const mkNum = (id, label, val, max) => {
    const l = mk('label', '', label);
    l.htmlFor = id;
    const inp = mk('input');
    inp.type = 'number';
    inp.id = id;
    inp.min = '1';
    inp.max = String(max);
    inp.value = String(val);
    inp.setAttribute('aria-label', label);
    form.append(l, inp);
    return inp;
  };
  const modelsIn = mkNum('reg-tpl-models', 'Models (columns)', 3, 12);
  const varsIn = mkNum('reg-tpl-vars', 'Variables (rows)', 3, 30);
  const notesLab = mk('label', '', 'threeparttable notes');
  notesLab.htmlFor = 'reg-tpl-notes';
  const notesIn = mk('input');
  notesIn.type = 'checkbox';
  notesIn.id = 'reg-tpl-notes';
  notesIn.checked = true;
  notesIn.setAttribute('aria-label', 'Include threeparttable notes');
  notesIn.style.justifySelf = 'start';
  form.append(notesLab, notesIn);
  p.append(form);

  const preview = mk('pre', 'reg-tpl-preview');
  preview.id = 'reg-tpl-preview';
  preview.style.margin = '4px';
  preview.style.whiteSpace = 'pre';
  preview.style.overflowX = 'auto';
  preview.style.maxHeight = '320px';
  preview.style.fontSize = '12px';
  const refresh = () => { preview.textContent = regressionTableText(modelsIn.value, varsIn.value, notesIn.checked); };
  for (const el of [modelsIn, varsIn]) el.addEventListener('input', refresh);
  notesIn.addEventListener('change', refresh);
  refresh();
  p.append(preview);

  const foot = mk('div', 'dlg-foot');
  foot.style.display = 'flex';
  foot.style.justifyContent = 'flex-end';
  foot.style.gap = '8px';
  const cancel = mk('button', 'btn ghost sm', 'Cancel');
  cancel.type = 'button';
  const ok = mk('button', 'btn primary sm', 'Insert');
  ok.type = 'button';
  ok.id = 'reg-tpl-insert';
  const doInsert = () => {
    const opts = { models: modelsIn.value, vars: varsIn.value, notes: notesIn.checked };
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    onInsert(cur, opts);
  };
  cancel.addEventListener('click', () => app.closePop());
  ok.addEventListener('click', doInsert);
  p.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target !== cancel && e.target.tagName !== 'BUTTON') { e.preventDefault(); doInsert(); }
  });
  foot.append(cancel, ok);
  p.append(foot);
  app.positionPop();
  requestAnimationFrame(() => { modelsIn.focus({ preventScroll: true }); modelsIn.select(); });
  return true;
}
