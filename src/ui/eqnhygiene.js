// Power-user UI/UX wave 42: Math Environments & Equation Hygiene (Tell Me only).
//   - Convert $...$ / $$...$$ to \(...\) / \[...\] (selection, or the document body)
//   - Cycle Display Math Environment (\[...\] -> equation -> equation* -> align -> align* -> \[...\])
//   - Audit Math Delimiters & Equation Labels

import { maskIgnoredExtended } from './mathclean.js';

function eolOf(src) { return src.includes('\r\n') ? '\r\n' : '\n'; }

function isEscaped(s, idx) {
  let bs = 0;
  for (let k = idx - 1; k >= 0 && s[k] === '\\'; k--) bs++;
  return (bs & 1) === 1;
}

function bodyBounds(masked) {
  const bd = /\\begin\s*\{document\}/.exec(masked);
  const ed = /\\end\s*\{document\}/.exec(masked);
  return { start: bd ? bd.index + bd[0].length : 0, end: ed ? ed.index : masked.length };
}

function blankLineAhead(masked, j) {
  let k = j + 1;
  while (k < masked.length && (masked[k] === ' ' || masked[k] === '\t' || masked[k] === '\r')) k++;
  return masked[k] === '\n';
}

// ---- Convert $ / $$ to \( \) / \[ \] -----------------------------------------------------------

// Returns { spans, unmatched } for dollar math in [lo, hi) of the masked source.
function scanDollarMath(masked, lo, hi) {
  const spans = [];
  const unmatched = [];
  let i = lo;
  while (i < hi) {
    if (masked[i] === '\\') { i += 2; continue; }
    if (masked[i] !== '$') { i++; continue; }
    if (masked[i + 1] === '$') {
      let j = i + 2, close = -1;
      while (j < hi) {
        if (masked[j] === '\\') { j += 2; continue; }
        if (masked[j] === '$' && masked[j + 1] === '$') { close = j; break; }
        j++;
      }
      if (close >= 0 && close + 2 <= hi) { spans.push({ kind: 'display', openS: i, openE: i + 2, closeS: close, closeE: close + 2 }); i = close + 2; }
      else { unmatched.push(i); i = j; }
      continue;
    }
    let j = i + 1, close = -1;
    while (j < hi) {
      if (masked[j] === '\\') { j += 2; continue; }
      if (masked[j] === '\n' && blankLineAhead(masked, j)) break;
      if (masked[j] === '$') { if (masked[j + 1] === '$') break; close = j; break; }
      j++;
    }
    if (close > i && close < hi) { spans.push({ kind: 'inline', openS: i, openE: i + 1, closeS: close, closeE: close + 1 }); i = close + 1; }
    else { unmatched.push(i); i = Math.max(j, i + 1); }
  }
  return { spans, unmatched };
}

export function convertDollarMathEdit(src, a, b) {
  const masked = maskIgnoredExtended(src);
  const hasSel = a !== b;
  let lo, hi;
  if (hasSel) { lo = Math.min(a, b); hi = Math.max(a, b); }
  else { const bb = bodyBounds(masked); lo = bb.start; hi = bb.end; }
  const { spans } = scanDollarMath(masked, lo, hi);
  const edits = [];
  let inline = 0, display = 0;
  for (const sp of spans) {
    if (sp.kind === 'display') {
      edits.push({ s: sp.openS, e: sp.openE, t: '\\[' }, { s: sp.closeS, e: sp.closeE, t: '\\]' });
      display++;
    } else {
      edits.push({ s: sp.openS, e: sp.openE, t: '\\(' }, { s: sp.closeS, e: sp.closeE, t: '\\)' });
      inline++;
    }
  }
  // caret / selection after conversion
  let delta = 0;
  const map = (p) => {
    let d = 0;
    for (const ed of edits) { if (ed.e <= p) d += ed.t.length - (ed.e - ed.s); }
    return p + d;
  };
  delta = map;
  const sel = hasSel ? { a: map(lo), b: map(hi) } : null;
  return { edits, count: spans.length, inline, display, scope: hasSel ? 'selection' : 'body', sel, caret: hasSel ? null : map(a) };
}

// ---- Cycle Display Math Environment ------------------------------------------------------------

export const DISPLAY_CYCLE = ['bracket', 'equation', 'equation*', 'align', 'align*'];
const DISPLAY_ENVS = new Set(['equation', 'equation*', 'align', 'align*', 'displaymath']);

function findBracketDisplay(masked, pos) {
  const re = /\\\[|\\\]/g;
  let open = -1;
  for (let m; (m = re.exec(masked));) {
    if (isEscaped(masked, m.index)) continue;
    if (m[0] === '\\[') { if (open < 0) open = m.index; }
    else if (open >= 0) {
      if (open <= pos && pos <= m.index + 2) return { kind: 'bracket', openS: open, openE: open + 2, closeS: m.index, closeE: m.index + 2 };
      open = -1;
    }
  }
  return null;
}

function findDoubleDollarDisplay(masked, pos) {
  let i = 0, open = -1;
  while (i < masked.length) {
    if (masked[i] === '\\') { i += 2; continue; }
    if (masked[i] === '$' && masked[i + 1] === '$') {
      if (open < 0) open = i;
      else {
        if (open <= pos && pos <= i + 2) return { kind: 'dd', openS: open, openE: open + 2, closeS: i, closeE: i + 2 };
        open = -1;
      }
      i += 2;
      continue;
    }
    i++;
  }
  return null;
}

export function findEnclosingDisplayMath(src, pos) {
  const masked = maskIgnoredExtended(src);
  const re = /\\(begin|end)\s*\{([A-Za-z]+\*?)\}/g;
  const stack = [];
  let best = null;
  for (let m; (m = re.exec(masked));) {
    const name = m[2];
    if (m[1] === 'begin') stack.push({ name, beginStart: m.index, beginRawEnd: m.index + m[0].length });
    else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === name) {
          const open = stack.splice(k, 1)[0];
          const endEnd = m.index + m[0].length;
          if (DISPLAY_ENVS.has(name) && open.beginStart <= pos && pos <= endEnd) {
            const span = endEnd - open.beginStart;
            if (!best || span < best.span) best = { kind: name, openS: open.beginStart, openE: open.beginRawEnd, closeS: m.index, closeE: endEnd, span };
          }
          break;
        }
      }
    }
  }
  const br = findBracketDisplay(masked, pos);
  if (br && (!best || (br.closeE - br.openS) < best.span)) best = { ...br, span: br.closeE - br.openS };
  const dd = findDoubleDollarDisplay(masked, pos);
  if (dd && (!best || (dd.closeE - dd.openS) < best.span)) best = { ...dd, span: dd.closeE - dd.openS };
  return best;
}

function displayName(kind) {
  if (kind === 'bracket' || kind === 'dd' || kind === 'displaymath') return 'bracket';
  return kind;
}

export function displayLabel(kind) {
  const n = displayName(kind);
  return n === 'bracket' ? '\\[...\\]' : n;
}

export function cycleDisplayMathEdit(src, pos) {
  const dm = findEnclosingDisplayMath(src, pos);
  if (!dm) return { error: 'Place the caret inside display math (\\[...\\], equation, equation*, align or align*) to cycle it.' };
  const cur = displayName(dm.kind);
  const next = DISPLAY_CYCLE[(DISPLAY_CYCLE.indexOf(cur) + 1) % DISPLAY_CYCLE.length];
  const openT = next === 'bracket' ? '\\[' : '\\begin{' + next + '}';
  const closeT = next === 'bracket' ? '\\]' : '\\end{' + next + '}';
  return {
    edits: [{ s: dm.openS, e: dm.openE, t: openT }, { s: dm.closeS, e: dm.closeE, t: closeT }],
    from: dm.kind,
    to: next,
  };
}

// ---- Audit Math Delimiters & Equation Labels ---------------------------------------------------

const NUMBERED_EQ_ENVS = new Set(['equation', 'align', 'gather', 'multline', 'eqnarray', 'flalign', 'alignat']);

export function auditMath(src) {
  const masked = maskIgnoredExtended(src);
  const { start, end } = bodyBounds(masked);
  const issues = [];
  // $ / $$ balance
  const d = scanDollarMath(masked, start, end);
  for (const p of d.unmatched) issues.push('unmatched $ at offset ' + p);
  // \( \) and \[ \]
  const stack = [];
  let i = start;
  while (i < end - 1) {
    if (masked[i] === '\\' && !isEscaped(masked, i)) {
      const c = masked[i + 1];
      if (c === '(') { stack.push({ k: 'paren', p: i }); i += 2; continue; }
      if (c === '[') { stack.push({ k: 'brack', p: i }); i += 2; continue; }
      if (c === ')' || c === ']') {
        const want = c === ')' ? 'paren' : 'brack';
        const top = stack[stack.length - 1];
        if (!top) issues.push('closing \\' + c + ' without opening');
        else if (top.k !== want) { issues.push('mismatched \\' + c + ' (opened with ' + (top.k === 'paren' ? '\\(' : '\\[') + ')'); stack.pop(); }
        else stack.pop();
        i += 2;
        continue;
      }
      i += 2;
      continue;
    }
    i++;
  }
  for (const s of stack) issues.push('unclosed ' + (s.k === 'paren' ? '\\(' : '\\[') + ' at offset ' + s.p);

  // \left / \right
  let lr = 0, lrBad = 0;
  const lre = /\\(left|right)(?![a-zA-Z])/g;
  lre.lastIndex = start;
  for (let m; (m = lre.exec(masked)) && m.index < end;) {
    if (m[1] === 'left') lr++;
    else { lr--; if (lr < 0) { lrBad++; lr = 0; } }
  }
  if (lr > 0) lrBad += lr;
  if (lrBad) issues.push(lrBad + ' unmatched \\left/\\right');

  // math environments balance
  const envStack = [];
  const ere = /\\(begin|end)\s*\{([A-Za-z]+\*?)\}/g;
  ere.lastIndex = start;
  let envBad = 0;
  const MATHY = /^(?:equation|align|gather|multline|eqnarray|flalign|alignat|displaymath|math)\*?$|^(?:eqnarray)$/;
  for (let m; (m = ere.exec(masked)) && m.index < end;) {
    if (!MATHY.test(m[2])) continue;
    if (m[1] === 'begin') envStack.push(m[2]);
    else if (envStack[envStack.length - 1] === m[2]) envStack.pop();
    else envBad++;
  }
  envBad += envStack.length;
  if (envBad) issues.push(envBad + ' unclosed/mismatched math environment' + (envBad === 1 ? '' : 's'));

  // labels
  const labels = [];
  const lre2 = /\\label\s*\{([^{}]*)\}/g;
  lre2.lastIndex = start;
  for (let m; (m = lre2.exec(masked)) && m.index < end;) labels.push({ name: m[1].trim(), pos: m.index });
  const counts = new Map();
  for (const l of labels) if (l.name.startsWith('eq:')) counts.set(l.name, (counts.get(l.name) || 0) + 1);
  const dups = [...counts].filter(([, n]) => n > 1).map(([l]) => l);

  const refs = new Set();
  const rre = /\\(?:eqref|ref|cref|Cref|autoref|Autoref|pageref|vref|Vref|nameref)\*?\s*\{([^{}]*)\}/g;
  for (let m; (m = rre.exec(masked));) for (const k of m[1].split(',')) if (k.trim()) refs.add(k.trim());

  // numbered: label inside a numbered math env, or in \[...\] / $$...$$ followed by nothing starred.
  const envs = [];
  const st = [];
  const ere2 = /\\(begin|end)\s*\{([A-Za-z]+\*?)\}/g;
  for (let m; (m = ere2.exec(masked));) {
    if (m[1] === 'begin') st.push({ name: m[2], s: m.index });
    else for (let k = st.length - 1; k >= 0; k--) if (st[k].name === m[2]) { const o = st.splice(k, 1)[0]; envs.push({ name: o.name, s: o.s, e: m.index + m[0].length }); break; }
  }
  const unref = [];
  for (const name of counts.keys()) {
    if (refs.has(name)) continue;
    const occ = labels.filter((l) => l.name === name);
    const numbered = occ.some((l) => {
      const inside = envs.filter((e) => e.s <= l.pos && l.pos <= e.e && /^(?:equation|align|gather|multline|eqnarray|flalign|alignat|displaymath|math)\*?$/.test(e.name));
      if (!inside.length) return false; // \[...\] / $$...$$ are unnumbered
      inside.sort((x, y) => (x.e - x.s) - (y.e - y.s));
      return NUMBERED_EQ_ENVS.has(inside[0].name);
    });
    if (numbered) unref.push(name);
  }
  return { issues, dups, unref, eqLabels: counts.size };
}

export function auditMathSummary(src) {
  const a = auditMath(src);
  if (!a.issues.length && !a.dups.length && !a.unref.length) {
    return 'Math audit: delimiters balanced, no duplicate eq: labels, no unreferenced numbered eq: labels' + (a.eqLabels ? ' (' + a.eqLabels + ' eq: label' + (a.eqLabels === 1 ? '' : 's') + ').' : '.');
  }
  const parts = [];
  parts.push(a.issues.length ? a.issues.length + ' delimiter problem' + (a.issues.length === 1 ? '' : 's') + ' (' + a.issues.slice(0, 3).join('; ') + (a.issues.length > 3 ? '; …' : '') + ')' : 'delimiters balanced');
  parts.push(a.dups.length + ' duplicate eq: label' + (a.dups.length === 1 ? '' : 's') + (a.dups.length ? ' (' + a.dups.join(', ') + ')' : ''));
  parts.push(a.unref.length + ' unreferenced numbered eq: label' + (a.unref.length === 1 ? '' : 's') + (a.unref.length ? ' (' + a.unref.join(', ') + ')' : ''));
  return 'Math audit: ' + parts.join('; ') + '.';
}
