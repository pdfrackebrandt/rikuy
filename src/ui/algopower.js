// Power-user UI/UX wave 41: Algorithm & Pseudocode Ergonomics (Tell Me only).
//   - Insert Algorithm Block Template (algorithmic / algpseudocode, or algorithm2e style)
//   - Toggle Line Numbers on the enclosing algorithmic / algpseudocode / algorithm2e block
//   - Audit Algorithm Captions, Labels & References

import { maskComments, scanEnvironments } from '../mathdelims.js';
import { addPackagesEdit, loadedPackages } from './econpower.js';

function eolOf(src) { return src.includes('\r\n') ? '\r\n' : '\n'; }

function preambleOf(src) {
  const masked = maskComments(src);
  const bd = /\\begin\s*\{document\}/.exec(masked);
  return masked.slice(0, bd ? bd.index : masked.length);
}

// algorithm2e style when \usepackage[...]{algorithm2e} is loaded (and algorithmic is not preferred).
export function usesAlgorithm2e(src) {
  const pkgs = loadedPackages(src);
  return pkgs.has('algorithm2e');
}

const PSEUDO_ENVS = new Set(['algorithmic', 'algorithmic*', 'algpseudocode', 'algpseudocode*']);
const ALG_FLOAT_ENVS = new Set(['algorithm', 'algorithm*']);

function lineIndent(src, pos) {
  const ls = src.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
  return (src.slice(ls, pos).match(/^[ \t]*/) || [''])[0];
}

// Place a block at the caret on its own lines, keeping the caret line's indentation.
function placeBlock(src, a, b, lines) {
  const eol = eolOf(src);
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const ls = src.lastIndexOf('\n', Math.max(0, lo - 1)) + 1;
  let le = src.indexOf('\n', hi);
  if (le < 0) le = src.length;
  const indent = (src.slice(ls, lo).match(/^[ \t]*/) || [''])[0];
  const block = lines.map((l) => (l ? indent + l : '')).join(eol);
  const beforeEmpty = /^[ \t]*$/.test(src.slice(ls, lo));
  const afterEmpty = /^[ \t\r]*$/.test(src.slice(hi, le));
  let s = lo, e = hi, t = block;
  if (lo === hi && beforeEmpty && afterEmpty) { s = ls; e = le; }
  else if (beforeEmpty) t = block + eol;
  else if (afterEmpty) t = eol + block;
  else t = eol + block + eol;
  return { s, e, t };
}

function allLabels(masked) {
  const out = [];
  const re = /\\label\s*\{([^{}]*)\}/g;
  for (let m; (m = re.exec(masked));) out.push(m[1].trim());
  return out;
}

export function uniqueLabel(masked, base) {
  const have = new Set(allLabels(masked));
  if (!have.has(base)) return base;
  let n = 2;
  while (have.has(base + '-' + n)) n++;
  return base + '-' + n;
}

// ---- Insert Algorithm Block Template -----------------------------------------------------------

export function insertAlgorithmTemplateEdit(src, a, b) {
  const masked = maskComments(src);
  const label = uniqueLabel(masked, 'alg:name');
  const cap = 'Algorithm caption';
  const twoe = usesAlgorithm2e(src);
  let lines, needs;
  if (twoe) {
    lines = [
      '\\begin{algorithm}[htbp]',
      '\\caption{' + cap + '}',
      '\\label{' + label + '}',
      '\\KwIn{Input data $x$}',
      '\\KwOut{Result $y$}',
      '\\For{$i \\leftarrow 1$ \\KwTo $n$}{',
      '  \\eIf{$x_i > 0$}{',
      '    $y \\leftarrow y + x_i$\\;',
      '  }{',
      '    $y \\leftarrow y - x_i$\\;',
      '  }',
      '}',
      '\\Return{$y$}\\;',
      '\\end{algorithm}',
    ];
    needs = ['algorithm2e'];
  } else {
    lines = [
      '\\begin{algorithm}[htbp]',
      '\\caption{' + cap + '}',
      '\\label{' + label + '}',
      '\\begin{algorithmic}[1]',
      '\\Require{Input data $x$}',
      '\\Ensure{Result $y$}',
      '\\For{$i = 1$ \\textbf{to} $n$}',
      '  \\If{$x_i > 0$}',
      '    \\State $y \\gets y + x_i$',
      '  \\Else',
      '    \\State $y \\gets y - x_i$',
      '  \\EndIf',
      '\\EndFor',
      '\\State \\Return{$y$}',
      '\\end{algorithmic}',
      '\\end{algorithm}',
    ];
    const pkgs = loadedPackages(src);
    needs = ['algorithm'];
    if (!pkgs.has('algpseudocode') && !pkgs.has('algorithmic')) needs.push('algpseudocode');
  }
  const ed = placeBlock(src, a, b, lines);
  const edits = [ed];
  const pk = addPackagesEdit(src, needs);
  if (pk && !(pk.s >= ed.s && pk.s <= ed.e && ed.s !== ed.e)) edits.push(pk);
  let caret = ed.s + ed.t.indexOf(cap);
  if (pk && pk.s <= ed.s) caret += pk.t.length;
  const sel = { a: caret, b: caret + cap.length };
  return { edits, sel, caret, label, style: twoe ? 'algorithm2e' : 'algorithmic', added: pk ? pk.missing : [] };
}

// ---- Toggle Algorithm Line Numbers -------------------------------------------------------------

function innermost(envs, pos, names) {
  let best = null;
  for (const e of envs) {
    if (!names.has(e.name)) continue;
    if (e.beginStart <= pos && pos <= e.endEnd && (!best || e.beginStart > best.beginStart)) best = e;
  }
  return best;
}

// Read an optional [..] argument right after position p (spaces allowed).
function optArg(masked, p) {
  let j = p;
  while (j < masked.length && /[ \t]/.test(masked[j])) j++;
  if (masked[j] !== '[') return null;
  let depth = 0;
  for (let k = j; k < masked.length; k++) {
    if (masked[k] === '\\') { k++; continue; }
    if (masked[k] === '[') depth++;
    else if (masked[k] === ']') { depth--; if (depth === 0) return { s: p, open: j, e: k + 1, body: masked.slice(j + 1, k) }; }
    else if (masked[k] === '\n') return null;
  }
  return null;
}

export function toggleAlgorithmLineNumbersEdit(src, pos) {
  const masked = maskComments(src);
  const envs = scanEnvironments(src);
  const pseudo = innermost(envs, pos, PSEUDO_ENVS);
  if (pseudo) {
    const opt = optArg(masked, pseudo.beginRawEnd);
    if (opt) {
      const body = opt.body.trim();
      const n = parseInt(body, 10);
      if (/^\d+$/.test(body) && n > 0) {
        return { edits: [{ s: opt.s, e: opt.e, t: '' }], on: false, env: pseudo.name };
      }
      if (/^\d+$/.test(body)) {
        return { edits: [{ s: opt.open, e: opt.e, t: '[1]' }], on: true, env: pseudo.name };
      }
      // non-numeric option list: prepend 1
      return { edits: [{ s: opt.open + 1, e: opt.open + 1, t: '1,' }], on: true, env: pseudo.name };
    }
    return { edits: [{ s: pseudo.beginRawEnd, e: pseudo.beginRawEnd, t: '[1]' }], on: true, env: pseudo.name };
  }
  const alg = innermost(envs, pos, ALG_FLOAT_ENVS);
  if (alg && usesAlgorithm2e(src)) {
    // algorithm2e: \LinesNumbered / \LinesNotNumbered inside the algorithm
    const inner = masked.slice(alg.beginEnd, alg.endStart);
    const m = /\\Lines(Not)?Numbered(?![a-zA-Z])/.exec(inner);
    if (m) {
      const s = alg.beginEnd + m.index;
      if (m[1]) return { edits: [{ s, e: s + m[0].length, t: '\\LinesNumbered' }], on: true, env: 'algorithm2e' };
      // remove \LinesNumbered (and a following line break if it sits alone on its line)
      let e = s + m[0].length;
      const ls = src.lastIndexOf('\n', s - 1) + 1;
      let le = src.indexOf('\n', e);
      if (le < 0) le = src.length;
      if (/^[ \t]*$/.test(src.slice(ls, s)) && /^[ \t\r]*$/.test(src.slice(e, le))) return { edits: [{ s: ls, e: Math.min(src.length, le + 1), t: '' }], on: false, env: 'algorithm2e' };
      return { edits: [{ s, e, t: '' }], on: false, env: 'algorithm2e' };
    }
    const indent = lineIndent(src, alg.beginStart) + '  ';
    const at = alg.beginEnd;
    return { edits: [{ s: at, e: at, t: eolOf(src) + indent + '\\LinesNumbered' }], on: true, env: 'algorithm2e' };
  }
  if (alg) return { error: 'The algorithm around the caret has no algorithmic or algpseudocode block to number.' };
  return { error: 'Not inside an algorithm block (algorithmic, algpseudocode or algorithm2e).' };
}

// ---- Audit Algorithm Labels & References -------------------------------------------------------

function referencedLabels(masked) {
  const out = new Set();
  const re = /\\(?:ref|cref|Cref|crefrange|Crefrange|autoref|eqref|pageref|nameref|vref|Vref|cpageref|labelcref|Ref|autopageref)\*?\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/g;
  for (let m; (m = re.exec(masked));) for (const k of m[1].split(',')) if (k.trim()) out.add(k.trim());
  return out;
}

export function auditAlgorithms(src) {
  const masked = maskComments(src);
  const envs = scanEnvironments(src).filter((e) => ALG_FLOAT_ENVS.has(e.name)).sort((x, y) => x.beginStart - y.beginStart);
  const counts = new Map();
  for (const l of allLabels(masked)) counts.set(l, (counts.get(l) || 0) + 1);
  const refs = referencedLabels(masked);
  const items = [];
  envs.forEach((e, i) => {
    const body = masked.slice(e.beginStart, e.endEnd);
    const cap = /\\caption\s*(?:\[[^\]]*\])?\s*\{/.exec(body);
    const labels = [];
    const lre = /\\label\s*\{([^{}]*)\}/g;
    for (let m; (m = lre.exec(body));) labels.push(m[1].trim());
    const issues = [];
    if (!cap) issues.push('missing \\caption');
    if (!labels.length) issues.push('missing \\label');
    for (const l of labels) {
      if ((counts.get(l) || 0) > 1) issues.push('duplicate label ' + l);
      if (/^alg:/.test(l) && !refs.has(l)) issues.push('unreferenced ' + l);
    }
    items.push({ index: i + 1, pos: e.beginStart, labels, issues });
  });
  return { total: envs.length, items, problems: items.filter((x) => x.issues.length) };
}

export function auditAlgorithmsSummary(src) {
  const a = auditAlgorithms(src);
  if (!a.total) return 'No algorithm environments found in this file.';
  if (!a.problems.length) return 'Algorithms: ' + a.total + ' checked, all have a caption and a referenced, unique label.';
  const parts = a.problems.map((p) => '#' + p.index + ' ' + p.issues.join(', '));
  return 'Algorithms: ' + a.total + ' checked, ' + a.problems.length + ' with issues: ' + parts.join('; ') + '.';
}
