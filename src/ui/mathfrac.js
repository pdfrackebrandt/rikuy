// Power-user UI/UX wave 35: Math Formatting & Symbolic Ergonomics (Tell Me only).
//   - Cycle Fraction Style at Caret (\frac -> \dfrac -> \tfrac -> \frac)
//   - Convert a/b Fraction in Selection to \frac{a}{b}
//   - Wrap Selection in aligned / Cycle aligned <-> gathered

import { maskIgnored } from './refinspector.js';

export const FRAC_CYCLE = ['frac', 'dfrac', 'tfrac'];

function matchBrace(src, open) {
  if (src[open] !== '{') return -1;
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i; }
  }
  return -1;
}

function skipSpaces(src, i) {
  while (i < src.length && /[ \t\r\n]/.test(src[i])) i++;
  return i;
}

// Scan all \frac, \dfrac, \tfrac commands with two brace arguments.
export function scanFractions(src) {
  const masked = maskIgnored(src);
  const re = /\\(frac|dfrac|tfrac)(?![a-zA-Z])/g;
  const out = [];
  for (let m; (m = re.exec(masked));) {
    const cmdStart = m.index;
    const name = m[1];
    const nameEnd = cmdStart + 1 + name.length;
    const numOpen = skipSpaces(masked, nameEnd);
    if (masked[numOpen] !== '{') continue;
    const numClose = matchBrace(masked, numOpen);
    if (numClose < 0) continue;
    const denOpen = skipSpaces(masked, numClose + 1);
    if (masked[denOpen] !== '{') continue;
    const denClose = matchBrace(masked, denOpen);
    if (denClose < 0) continue;
    out.push({
      cmdStart,
      nameEnd,
      cmdEnd: denClose + 1,
      name,
      numOpen,
      numClose,
      denOpen,
      denClose,
    });
  }
  return out;
}

// 1. Cycle Fraction Style at Caret (\frac -> \dfrac -> \tfrac -> \frac)
export function toggleFracStyleEdit(src, a, b) {
  const fracs = scanFractions(src);
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);

  // Innermost enclosing fraction
  let best = null;
  for (const f of fracs) {
    if (f.cmdStart <= lo && hi <= f.cmdEnd) {
      if (!best || (f.cmdEnd - f.cmdStart) < (best.cmdEnd - best.cmdStart)) best = f;
    }
  }
  // Fallback: overlapping selection or immediately adjacent caret
  if (!best && hi > lo) {
    for (const f of fracs) {
      if (f.cmdStart < hi && f.cmdEnd > lo) {
        if (!best || (f.cmdEnd - f.cmdStart) < (best.cmdEnd - best.cmdStart)) best = f;
      }
    }
  }
  if (!best) {
    for (const f of fracs) {
      if (Math.abs(lo - f.cmdStart) <= 1 || Math.abs(lo - f.cmdEnd) <= 1) {
        best = f;
        break;
      }
    }
  }
  if (!best) {
    return { error: 'Place the caret inside or next to a \\frac, \\dfrac, or \\tfrac command first.' };
  }
  const idx = FRAC_CYCLE.indexOf(best.name);
  const nextName = FRAC_CYCLE[(idx + 1) % FRAC_CYCLE.length];
  return {
    edits: [{ s: best.cmdStart + 1, e: best.nameEnd, t: nextName }],
    oldName: best.name,
    nextName,
    caret: best.cmdStart + 1 + nextName.length,
  };
}

function stripOuterParens(expr) {
  const s = expr.trim();
  if (s.length < 2) return s;
  // Handle \left( ... \right)
  if (s.startsWith('\\left(') && s.endsWith('\\right)')) {
    const inner = s.slice(6, -7);
    let depth = 0;
    let balanced = true;
    for (let i = 0; i < inner.length; i++) {
      if (inner.startsWith('\\left(', i)) { depth++; i += 5; continue; }
      if (inner.startsWith('\\right)', i)) { depth--; if (depth < 0) { balanced = false; break; } i += 6; continue; }
      if (inner[i] === '\\') { i++; continue; }
      if (inner[i] === '(') depth++;
      else if (inner[i] === ')') { depth--; if (depth < 0) { balanced = false; break; } }
    }
    if (balanced && depth === 0) return inner.trim();
  }
  // Handle plain ( ... )
  if (s[0] === '(' && s[s.length - 1] === ')') {
    let depth = 0;
    let wrapsWhole = true;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '\\') { i++; continue; }
      if (c === '(') depth++;
      else if (c === ')') {
        depth--;
        if (depth === 0 && i < s.length - 1) { wrapsWhole = false; break; }
      }
    }
    if (wrapsWhole && depth === 0) return s.slice(1, -1).trim();
  }
  return s;
}

// 2. Convert a/b Fraction in Selection to \frac{a}{b}
export function convertSlashesToFracEdit(src, a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi <= lo) {
    return { error: 'Select a simple a/b fraction expression first.' };
  }
  const raw = src.slice(lo, hi);
  const lead = (raw.match(/^\s*/) || [''])[0];
  const trail = (raw.match(/\s*$/) || [''])[0];
  const body = raw.slice(lead.length, raw.length - trail.length);
  if (!body) {
    return { error: 'Select a simple a/b fraction expression first.' };
  }

  let pDepth = 0;
  let bDepth = 0;
  let kDepth = 0;
  const slashes = [];
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === '\\') { i++; continue; }
    if (c === '(') pDepth++;
    else if (c === ')') pDepth = Math.max(0, pDepth - 1);
    else if (c === '{') bDepth++;
    else if (c === '}') bDepth = Math.max(0, bDepth - 1);
    else if (c === '[') kDepth++;
    else if (c === ']') kDepth = Math.max(0, kDepth - 1);
    else if (c === '/' && pDepth === 0 && bDepth === 0 && kDepth === 0) {
      slashes.push(i);
    }
  }

  if (slashes.length === 0) {
    return { error: 'No top-level "/" found in the selection.' };
  }
  if (slashes.length > 1) {
    return { error: 'Selection has multiple top-level "/" operators; select a single a/b fraction.' };
  }

  const slashIdx = slashes[0];
  const num = stripOuterParens(body.slice(0, slashIdx));
  const den = stripOuterParens(body.slice(slashIdx + 1));
  if (!num || !den) {
    return { error: 'Both numerator and denominator around "/" must be non-empty.' };
  }

  const frac = '\\frac{' + num + '}{' + den + '}';
  const replacement = lead + frac + trail;
  return {
    edits: [{ s: lo, e: hi, t: replacement }],
    num,
    den,
    caret: lo + lead.length + frac.length,
  };
}

// Scan matched \begin{aligned|gathered}...\end{aligned|gathered} pairs.
function scanAlignedBlocks(src) {
  const masked = maskIgnored(src);
  const re = /\\(begin|end)\s*\{(aligned|gathered)\}/g;
  const stack = [];
  const pairs = [];
  for (let m; (m = re.exec(masked));) {
    const kind = m[1];
    const env = m[2];
    const nameStart = m.index + m[0].lastIndexOf(env);
    const nameEnd = nameStart + env.length;
    if (kind === 'begin') {
      stack.push({ env, start: m.index, beginNameStart: nameStart, beginNameEnd: nameEnd });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].env === env) {
          const open = stack.splice(i, 1)[0];
          pairs.push({
            env,
            start: open.start,
            end: m.index + m[0].length,
            beginNameStart: open.beginNameStart,
            beginNameEnd: open.beginNameEnd,
            endNameStart: nameStart,
            endNameEnd: nameEnd,
          });
          break;
        }
      }
    }
  }
  return pairs;
}

// 3. Wrap Selection in aligned / Cycle aligned <-> gathered
export function wrapMathAlignedBlockEdit(src, a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);

  // If collapsed caret, cycle innermost enclosing aligned <-> gathered
  if (hi <= lo) {
    const blocks = scanAlignedBlocks(src);
    let best = null;
    for (const blk of blocks) {
      if (blk.start <= lo && lo <= blk.end) {
        if (!best || (blk.end - blk.start) < (best.end - best.start)) best = blk;
      }
    }
    if (!best) {
      return { error: 'Select math lines to wrap in aligned, or place the caret inside an aligned/gathered block to cycle.' };
    }
    const nextEnv = best.env === 'aligned' ? 'gathered' : 'aligned';
    return {
      edits: [
        { s: best.beginNameStart, e: best.beginNameEnd, t: nextEnv },
        { s: best.endNameStart, e: best.endNameEnd, t: nextEnv },
      ],
      mode: 'cycle',
      oldEnv: best.env,
      nextEnv,
      caret: best.beginNameStart + nextEnv.length,
    };
  }

  // Non-empty selection: if selection is exactly an aligned/gathered block, cycle it instead of double-wrapping
  const raw = src.slice(lo, hi);
  const trimmed = raw.trim();
  if (!trimmed) {
    return { error: 'Select non-empty math lines to wrap in aligned.' };
  }
  const exactMatch = /^\\begin\s*\{(aligned|gathered)\}([\s\S]*)\\end\s*\{\1\}$/.exec(trimmed);
  if (exactMatch) {
    const oldEnv = exactMatch[1];
    const nextEnv = oldEnv === 'aligned' ? 'gathered' : 'aligned';
    const lead = (raw.match(/^\s*/) || [''])[0];
    const trail = (raw.match(/\s*$/) || [''])[0];
    const replaced = lead + '\\begin{' + nextEnv + '}' + exactMatch[2] + '\\end{' + nextEnv + '}' + trail;
    return {
      edits: [{ s: lo, e: hi, t: replaced }],
      mode: 'cycle',
      oldEnv,
      nextEnv,
      caret: lo + lead.length + 7 + nextEnv.length,
    };
  }

  // Determine base indentation from the line where selection starts
  const lineStart = src.lastIndexOf('\n', lo - 1) + 1;
  const linePrefix = src.slice(lineStart, lo);
  const baseIndent = /^[ \t]*$/.test(linePrefix) ? linePrefix : '';
  const innerIndent = baseIndent + '  ';

  const lines = trimmed.split(/\r?\n/).map((line) => innerIndent + line.trim());
  const wrapped = '\\begin{aligned}\n' + lines.join('\n') + '\n' + baseIndent + '\\end{aligned}';
  return {
    edits: [{ s: lo, e: hi, t: wrapped }],
    mode: 'wrap',
    env: 'aligned',
    caret: lo + wrapped.length,
  };
}
