// Power-user UI/UX wave 63: Custom macros, \newcommand hygiene & preamble operator ergonomics (Tell Me only).
//   - Extract Selection to \newcommand Macro
//   - Insert \DeclareMathOperator in Preamble
//   - Audit Custom Macros & Unused Definitions (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { braceArg } from './urlergo60.js';
import { inMath } from './eqalign60.js';

function skipSpaces(src, i) {
  while (i < src.length && (src[i] === ' ' || src[i] === '\t')) i++;
  return i;
}

export function beginDocumentPos(src) {
  const m = /\\begin\s*\{document\}/.exec(maskIgnoredExtended(src));
  return m ? m.index : -1;
}

// Where a preamble definition goes: start of the line holding \begin{document} (or end of file).
function preambleInsertPos(src) {
  const b = beginDocumentPos(src);
  if (b < 0) return src.length;
  return src.lastIndexOf('\n', b - 1) + 1;
}

// All macro definitions in [0, limit): [{ name, kind, start, body }]
export function findDefinitions(src, limit) {
  const masked = maskIgnoredExtended(src);
  if (limit == null || limit < 0) limit = masked.length;
  const out = [];
  const re = /\\(newcommand|renewcommand|providecommand|DeclareMathOperator|DeclareRobustCommand|def|gdef|edef|xdef)(?![A-Za-z@])\s*\*?\s*/g;
  for (let m; (m = re.exec(masked));) {
    if (m.index >= limit) break;
    let i = skipSpaces(src, m.index + m[0].length);
    let name = null;
    if (src[i] === '{') {
      const g = braceArg(src, i);
      if (!g) continue;
      const inner = src.slice(g.open + 1, g.close - 1).trim();
      const nm = /^\\([A-Za-z@]+)$/.exec(inner);
      if (nm) name = nm[1];
      i = g.close;
    } else if (src[i] === '\\') {
      const nm = /^\\([A-Za-z@]+)/.exec(src.slice(i));
      if (nm) { name = nm[1]; i += nm[0].length; }
    }
    if (!name) continue;
    out.push({ name, kind: m[1], start: m.index });
    re.lastIndex = Math.max(re.lastIndex, i);
  }
  return out;
}

function definedNames(mainSrc, src) {
  const names = new Set();
  for (const s of new Set([mainSrc, src])) {
    for (const d of findDefinitions(String(s || ''))) names.add(d.name);
  }
  return names;
}

// ---- 1. Extract Selection to \newcommand Macro --------------------------------------------------

export function extractToNewcommandEdits(mainSrc, src, selA, selB, sameFile) {
  mainSrc = String(mainSrc || '');
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const sel = src.slice(a, b).trim();
  if (!sel) return { error: 'nosel' };
  const names = definedNames(mainSrc, src);
  let name = 'customMacro';
  if (names.has(name)) {
    let k = 2;
    while (names.has('customMacro' + toRoman(k))) k++;
    name = 'customMacro' + toRoman(k);
  }
  const target = sameFile ? src : mainSrc;
  const eol = eolOf(target);
  const at = preambleInsertPos(target);
  const def = '\\newcommand{\\' + name + '}{' + sel + '}' + eol;
  const edits = [{ s: at, e: at, t: def, main: !sameFile }, { s: a, e: b, t: '\\' + name }];
  // keep leading/trailing whitespace of the selection
  const raw = src.slice(a, b);
  const lead = raw.length - raw.trimStart().length;
  return { edits, sel: { a: a + lead + name.length + 1, b: a + lead + name.length + 1 }, name };
}

function toRoman(n) {
  const vals = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = '';
  for (const [v, r] of vals) while (n >= v) { s += r; n -= v; }
  return s;
}

// ---- 2. Insert \DeclareMathOperator in Preamble -------------------------------------------------

export function insertDeclareOperatorEdits(mainSrc, src, selA, selB, sameFile) {
  mainSrc = String(mainSrc || '');
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const word = src.slice(a, b).trim().replace(/^\\/, '');
  const useWord = /^[A-Za-z]+$/.test(word);
  const op = useWord ? word : 'op';
  const target = sameFile ? src : mainSrc;
  const eol = eolOf(target);
  const at = preambleInsertPos(target);
  const names = definedNames(mainSrc, src);
  const already = names.has(op);
  const edits = [];
  if (!already) edits.push({ s: at, e: at, t: '\\DeclareMathOperator{\\' + op + '}{' + op + '}' + eol, main: !sameFile });
  let replace = false;
  if (useWord && inMath(src, a) && inMath(src, b)) {
    const lead = src.slice(a, b).length - src.slice(a, b).trimStart().length;
    const s0 = a + lead;
    edits.push({ s: s0, e: s0 + word.length, t: '\\' + op });
    replace = true;
  }
  if (!edits.length) return { error: 'exists', op };
  return { edits, op, replace, already, sel: useWord && !replace ? null : null };
}

// ---- 3. Audit Custom Macros & Unused Definitions (read-only) ------------------------------------

export function auditCustomMacros(mainSrc, src) {
  mainSrc = String(mainSrc || '');
  src = String(src || '');
  const rows = [];
  const add = (kind, title, detail, pos) => rows.push({ kind, title, detail, pos, line: lineOf(src, pos) });
  const begin = beginDocumentPos(src);
  const defs = findDefinitions(src, begin >= 0 ? begin : undefined);
  const masked = maskIgnoredExtended(src);
  const bodyStart = begin >= 0 ? begin : 0;

  for (const d of defs) {
    if (d.kind === 'def' || d.kind === 'gdef' || d.kind === 'edef' || d.kind === 'xdef') {
      add('raw-def', 'Raw \\' + d.kind + ' definition: \\' + d.name, 'Line ' + lineOf(src, d.start) + ': prefer \\newcommand{\\' + d.name + '}{...}, which warns on accidental redefinition.', d.start);
    }
  }
  const seen = new Map();
  for (const d of defs) {
    if (d.kind === 'renewcommand') { seen.set(d.name, d); continue; }
    if (seen.has(d.name)) add('duplicate', 'Duplicate macro definition: \\' + d.name, 'Line ' + lineOf(src, d.start) + ': \\' + d.name + ' was already defined on line ' + lineOf(src, seen.get(d.name).start) + '.', d.start);
    else seen.set(d.name, d);
  }
  const body = masked.slice(bodyStart);
  for (const d of defs) {
    if (d.kind === 'renewcommand') continue;
    const re = new RegExp('\\\\' + d.name.replace(/[^A-Za-z@]/g, '') + '(?![A-Za-z@])', 'g');
    let used = re.test(body);
    if (!used) {
      // used by another preamble definition after this one
      const pre = masked.slice(d.start, bodyStart);
      const uses = [...pre.matchAll(re)].length;
      used = uses > 1 || new RegExp('\\\\(begin|end)\\s*\\{' + d.name + '\\}').test(body);
    }
    if (!used) add('unused', 'Unused macro: \\' + d.name, 'Line ' + lineOf(src, d.start) + ': \\' + d.name + ' is defined in the preamble but never used in the document body.', d.start);
  }
  rows.sort((x, y) => x.pos - y.pos || x.kind.localeCompare(y.kind));
  return { rows, defs: defs.length };
}

export function openCustomMacrosAudit(app, f, mainSrc, src) {
  const res = auditCustomMacros(mainSrc, src);
  const n = res.rows.length;
  const summary = n + ' custom macro ' + (n === 1 ? 'issue' : 'issues');
  return openAuditPop(app, f, 'pop-macros63', 'Custom Macros & Unused Definitions Audit', summary, res.rows, 'Custom macros look clean in ' + f + '.');
}
