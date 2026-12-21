// Power-user UI/UX wave 42: Figures & Subfigures Power Tools (Tell Me only).
//   - Insert Subfigure Grid Template (2-panel side-by-side subfigures, captions, unique fig: labels)
//   - Cycle Float Placement Specifier on the enclosing figure/table
//   - Audit Figures & Graphics (captions, labels, duplicates, unreferenced fig: labels, unsized graphics)

import { maskIgnoredExtended } from './mathclean.js';
import { addPackagesEdit } from './econpower.js';
import { uniqueLabel } from './algopower.js';

function eolOf(src) { return src.includes('\r\n') ? '\r\n' : '\n'; }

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

// Position just after a balanced {...} group opening at masked[open], or -1.
function groupEnd(masked, open, oc = '{', cc = '}') {
  let depth = 0;
  for (let i = open; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') { i++; continue; }
    if (c === oc) depth++;
    else if (c === cc) { depth--; if (depth === 0) return i + 1; }
  }
  return -1;
}

// ---- Insert Subfigure Grid Template ------------------------------------------------------------

export function insertSubfigureGridEdit(src, a, b) {
  const masked = maskIgnoredExtended(src);
  const used = new Set();
  const nextLabel = (base) => {
    const l = uniqueLabel(masked + [...used].map((x) => '\n\\label{' + x + '}').join(''), base);
    used.add(l);
    return l;
  };
  const l1 = nextLabel('fig:panel-a');
  const l2 = nextLabel('fig:panel-b');
  const lmain = nextLabel('fig:grid');
  const cap = 'Figure caption';
  const lines = [
    '\\begin{figure}[htbp]',
    '\\centering',
    '\\begin{subfigure}[b]{0.48\\textwidth}',
    '\\centering',
    '\\includegraphics[width=\\textwidth]{example-image-a}',
    '\\caption{Panel (a)}',
    '\\label{' + l1 + '}',
    '\\end{subfigure}\\hfill',
    '\\begin{subfigure}[b]{0.48\\textwidth}',
    '\\centering',
    '\\includegraphics[width=\\textwidth]{example-image-b}',
    '\\caption{Panel (b)}',
    '\\label{' + l2 + '}',
    '\\end{subfigure}',
    '\\caption{' + cap + '}',
    '\\label{' + lmain + '}',
    '\\end{figure}',
  ];
  const ed = placeBlock(src, a, b, lines);
  const edits = [ed];
  const added = [];
  const pk = addPackagesEdit(src, ['graphicx', 'subcaption']);
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); added.push(...(pk.missing || [])); }
  // main caption placeholder: find it in the inserted text (the last \caption before \end{figure})
  const rel = ed.t.lastIndexOf('\\caption{' + cap + '}');
  let c = ed.s + rel + '\\caption{'.length;
  if (pk && pk.s <= ed.s) c += pk.t.length;
  return { edits, caret: c, sel: { a: c, b: c + cap.length }, labels: [l1, l2, lmain], added };
}

// ---- Cycle Float Placement Specifier -----------------------------------------------------------

export const PLACEMENT_CYCLE = ['htbp', 't!', 'H', 'p', 'b!'];
const FLOAT_ENVS = new Set(['figure', 'figure*', 'table', 'table*']);

export function findEnclosingFloat(src, pos) {
  const masked = maskIgnoredExtended(src);
  const re = /\\(begin|end)\s*\{(figure\*?|table\*?)\}/g;
  const stack = [];
  let best = null;
  for (let m; (m = re.exec(masked));) {
    const name = m[2];
    if (!FLOAT_ENVS.has(name)) continue;
    if (m[1] === 'begin') stack.push({ name, beginStart: m.index, beginRawEnd: m.index + m[0].length });
    else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === name) {
          const open = stack.splice(k, 1)[0];
          const endEnd = m.index + m[0].length;
          if (open.beginStart <= pos && pos <= endEnd) {
            const span = endEnd - open.beginStart;
            if (!best || span < best.span) best = { ...open, endEnd, span };
          }
          break;
        }
      }
    }
  }
  return best ? { ...best, masked } : null;
}

export function cycleFigurePlacementEdit(src, pos) {
  const fl = findEnclosingFloat(src, pos);
  if (!fl) return { error: 'Place the caret inside a figure or table environment to cycle its placement.' };
  const masked = fl.masked;
  let i = fl.beginRawEnd;
  while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
  let cur = null, optS = -1, optE = -1;
  if (masked[i] === '[') {
    const end = groupEnd(masked, i, '[', ']');
    if (end > 0) { optS = i; optE = end; cur = src.slice(i + 1, end - 1).trim(); }
  }
  let next;
  if (cur == null) next = 'htbp';
  else {
    const idx = PLACEMENT_CYCLE.indexOf(cur.replace(/\s+/g, ''));
    next = idx < 0 ? 'htbp' : PLACEMENT_CYCLE[(idx + 1) % PLACEMENT_CYCLE.length];
  }
  const edits = [];
  if (optS >= 0) edits.push({ s: optS, e: optE, t: '[' + next + ']' });
  else edits.push({ s: fl.beginRawEnd, e: fl.beginRawEnd, t: '[htbp]' });
  const added = [];
  if (next === 'H') {
    const pk = addPackagesEdit(src, ['float']);
    if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); added.push(...(pk.missing || [])); }
  }
  return { edits, env: fl.name, from: cur, to: next, added: next === 'H', addedPkgs: added };
}

// ---- Audit Figures & Graphics ------------------------------------------------------------------

function topLevelOnly(masked, start, end) {
  // blank nested subfigure / minipage bodies so only the float's own caption/label count
  const chars = [...masked.slice(start, end)];
  const sub = masked.slice(start, end);
  const re = /\\begin\s*\{(subfigure|minipage|subtable)\}/g;
  for (let m; (m = re.exec(sub));) {
    const name = m[1];
    const close = new RegExp('\\\\end\\s*\\{' + name + '\\}').exec(sub.slice(m.index));
    const stop = close ? m.index + close.index + close[0].length : sub.length;
    for (let k = m.index; k < stop; k++) if (chars[k] !== '\n') chars[k] = ' ';
    re.lastIndex = stop;
  }
  return chars.join('');
}

function refsIn(masked) {
  const out = new Set();
  const re = /\\(?:[a-zA-Z]*ref|autoref|Autoref|nameref|hyperref)\*?\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/g;
  for (let m; (m = re.exec(masked));) for (const k of m[1].split(',')) if (k.trim()) out.add(k.trim());
  return out;
}

export function auditFigures(src) {
  const masked = maskIgnoredExtended(src);
  const bd = /\\begin\s*\{document\}/.exec(masked);
  const bodyStart = bd ? bd.index + bd[0].length : 0;
  const floats = [];
  const re = /\\begin\s*\{(figure\*?)\}/g;
  for (let m; (m = re.exec(masked));) {
    if (m.index < bodyStart) continue;
    const name = m[1];
    const close = new RegExp('\\\\end\\s*\\{' + name.replace('*', '\\*') + '\\}', 'g');
    close.lastIndex = m.index;
    const e = close.exec(masked);
    floats.push({ name, start: m.index, end: e ? e.index + e[0].length : masked.length, closed: !!e });
    if (e) re.lastIndex = e.index;
  }
  let noCaption = 0, noLabel = 0;
  for (const f of floats) {
    const top = topLevelOnly(masked, f.start, f.end);
    if (!/\\caption\s*(?:\[[^\]]*\])?\s*\{/.test(top)) noCaption++;
    if (!/\\label\s*\{/.test(top)) noLabel++;
  }
  const labels = [];
  const lre = /\\label\s*\{([^{}]*)\}/g;
  for (let m; (m = lre.exec(masked));) if (m.index >= bodyStart) labels.push(m[1].trim());
  const counts = new Map();
  for (const l of labels) if (l.startsWith('fig:')) counts.set(l, (counts.get(l) || 0) + 1);
  const dups = [...counts].filter(([, n]) => n > 1).map(([l]) => l);
  const refs = refsIn(masked);
  const unref = [...counts.keys()].filter((l) => !refs.has(l));
  let graphics = 0, unsized = 0;
  const gre = /\\includegraphics\s*\*?\s*(\[[^\]]*\])?\s*\{/g;
  for (let m; (m = gre.exec(masked));) {
    if (m.index < bodyStart) continue;
    graphics++;
    const opt = m[1] || '';
    if (!/\b(?:width|height|totalheight|scale)\s*=/.test(opt)) unsized++;
  }
  return { figures: floats.length, noCaption, noLabel, dups, unref, graphics, unsized };
}

export function auditFiguresSummary(src) {
  const a = auditFigures(src);
  if (!a.figures && !a.graphics) return 'Figure audit: no figure environments or \\includegraphics calls found.';
  const parts = [
    a.figures + ' figure' + (a.figures === 1 ? '' : 's'),
    a.noCaption + ' missing caption',
    a.noLabel + ' missing label',
    a.dups.length + ' duplicate fig: label' + (a.dups.length === 1 ? '' : 's') + (a.dups.length ? ' (' + a.dups.join(', ') + ')' : ''),
    a.unref.length + ' unreferenced fig: label' + (a.unref.length === 1 ? '' : 's') + (a.unref.length ? ' (' + a.unref.join(', ') + ')' : ''),
    a.graphics + ' \\includegraphics, ' + a.unsized + ' without width/height/scale',
  ];
  const clean = !a.noCaption && !a.noLabel && !a.dups.length && !a.unref.length && !a.unsized;
  return 'Figure audit: ' + parts.join('; ') + '.' + (clean ? ' All good.' : '');
}
