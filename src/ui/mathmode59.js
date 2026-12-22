// Power-user UI/UX wave 59: Math Display/Inline & Delimiter Ergonomics (Tell Me only).
//   - Convert Inline Math to Numbered Equation ($...$ or \(...\) -> \begin{equation}\label{eq:item}...\end{equation})
//   - Convert Display Math to Inline Math (\[...\], $$...$$, equation/equation* -> $...$)
//   - Audit Math Delimiters & Legacy Dollars (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, eolOf } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function isEscaped(s, idx) {
  let bs = 0;
  for (let k = idx - 1; k >= 0 && s[k] === '\\'; k--) bs++;
  return (bs & 1) === 1;
}

function bodyStart(src, masked) {
  const end = preambleEnd(src);
  if (end < 0) return 0;
  const m = /\\begin\{document\}/.exec(masked.slice(end));
  return m ? end + m.index + m[0].length : end;
}

function padBlock(src, a, b, block, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  return (needLead ? eol : '') + block + (needTrail ? eol : '');
}

function collectLabels(masked) {
  const set = new Set();
  const re = /\\label\{([^{}]+)\}/g;
  for (let m; (m = re.exec(masked));) set.add(m[1].trim());
  return set;
}

function uniqueLabel(existing, baseName) {
  if (!existing.has(baseName)) return baseName;
  for (let i = 2; i < 10000; i++) {
    const cand = baseName + i;
    if (!existing.has(cand)) return cand;
  }
  return baseName + Date.now();
}

// Scan masked text for inline math spans ($...$ and \(...\)), skipping display blocks ($$...$$ and \[...\]).
function findInlineMathSpans(masked) {
  const spans = [];
  let i = 0;
  const n = masked.length;
  while (i < n) {
    if (masked[i] === '\\' && !isEscaped(masked, i)) {
      const ch = masked[i + 1];
      if (ch === '[') {
        // Skip \[...\] display math
        let j = i + 2;
        while (j < n) {
          if (masked[j] === '\\' && masked[j + 1] === ']' && !isEscaped(masked, j)) {
            j += 2;
            break;
          }
          j++;
        }
        i = j;
        continue;
      }
      if (ch === '(') {
        let j = i + 2;
        let close = -1;
        while (j < n) {
          if (masked[j] === '\\' && masked[j + 1] === ')' && !isEscaped(masked, j)) {
            close = j;
            break;
          }
          j++;
        }
        if (close >= 0) {
          spans.push({ start: i, end: close + 2, innerStart: i + 2, innerEnd: close, kind: 'paren' });
          i = close + 2;
          continue;
        }
        i += 2;
        continue;
      }
      i += 2;
      continue;
    }
    if (masked[i] === '$' && !isEscaped(masked, i)) {
      if (masked[i + 1] === '$') {
        // Skip $$...$$ display math
        let j = i + 2;
        while (j < n) {
          if (masked[j] === '$' && masked[j + 1] === '$' && !isEscaped(masked, j)) {
            j += 2;
            break;
          }
          j++;
        }
        i = j;
        continue;
      }
      let j = i + 1;
      let close = -1;
      while (j < n) {
        if (masked[j] === '\n' && masked[j + 1] === '\n') break;
        if (masked[j] === '$' && !isEscaped(masked, j)) {
          if (masked[j + 1] === '$') break;
          close = j;
          break;
        }
        j++;
      }
      if (close > i) {
        spans.push({ start: i, end: close + 1, innerStart: i + 1, innerEnd: close, kind: 'dollar' });
        i = close + 1;
        continue;
      }
    }
    i++;
  }
  return spans;
}

// Scan masked text for display math spans: equation/equation*, \[...\], and $$...$$.
function findDisplayMathSpans(masked) {
  const spans = [];
  const envRe = /\\begin\{(equation\*?)\}([\s\S]*?)\\end\{\1\}/g;
  for (let m; (m = envRe.exec(masked));) {
    const openLen = ('\\begin{' + m[1] + '}').length;
    const closeLen = ('\\end{' + m[1] + '}').length;
    spans.push({
      start: m.index,
      end: m.index + m[0].length,
      innerStart: m.index + openLen,
      innerEnd: m.index + m[0].length - closeLen,
      kind: m[1],
    });
  }
  let i = 0;
  const n = masked.length;
  while (i < n) {
    if (masked[i] === '\\' && masked[i + 1] === '[' && !isEscaped(masked, i)) {
      let j = i + 2;
      let close = -1;
      while (j < n) {
        if (masked[j] === '\\' && masked[j + 1] === ']' && !isEscaped(masked, j)) {
          close = j;
          break;
        }
        j++;
      }
      if (close >= 0) {
        spans.push({ start: i, end: close + 2, innerStart: i + 2, innerEnd: close, kind: 'bracket' });
        i = close + 2;
        continue;
      }
    }
    if (masked[i] === '$' && masked[i + 1] === '$' && !isEscaped(masked, i)) {
      let j = i + 2;
      let close = -1;
      while (j < n) {
        if (masked[j] === '$' && masked[j + 1] === '$' && !isEscaped(masked, j)) {
          close = j;
          break;
        }
        j++;
      }
      if (close >= 0) {
        spans.push({ start: i, end: close + 2, innerStart: i + 2, innerEnd: close, kind: 'double-dollar' });
        i = close + 2;
        continue;
      }
    }
    i++;
  }
  spans.sort((a, b) => (a.end - a.start) - (b.end - b.start));
  return spans;
}

// ---- 1. Convert Inline Math to Numbered Equation -------------------------------------------------

export function convertInlineMathToDisplayEquationEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const spans = findInlineMathSpans(masked);
  const hit = spans.find((sp) => sp.start <= a && b <= sp.end);
  if (!hit) return { ok: false, reason: 'not-in-inline-math', edits: [] };

  const inner = src.slice(hit.innerStart, hit.innerEnd).trim();
  const labels = collectLabels(masked);
  const label = uniqueLabel(labels, 'eq:item');
  const block = [
    '\\begin{equation}\\label{' + label + '}',
    '  ' + inner,
    '\\end{equation}',
  ].join(eol);
  const text = padBlock(src, hit.start, hit.end, block, eol);
  const innerOffset = text.indexOf('  ' + inner);
  const selStart = hit.start + (innerOffset >= 0 ? innerOffset + 2 : 0);
  return {
    ok: true,
    label,
    kind: hit.kind,
    edits: [{ s: hit.start, e: hit.end, t: text }],
    sel: { a: selStart, b: selStart + inner.length },
  };
}

// ---- 2. Convert Display Math to Inline Math ------------------------------------------------------

export function convertDisplayMathToInlineMathEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const spans = findDisplayMathSpans(masked);
  const hit = spans.find((sp) => sp.start <= a && b <= sp.end);
  if (!hit) return { ok: false, reason: 'not-in-display-math', edits: [] };

  const rawInner = src.slice(hit.innerStart, hit.innerEnd);
  const cleaned = rawInner
    .replace(/\\label\{[^{}]*\}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const replacement = '$' + cleaned + '$';
  return {
    ok: true,
    kind: hit.kind,
    edits: [{ s: hit.start, e: hit.end, t: replacement }],
    caret: hit.start + replacement.length,
  };
}

// ---- 3. Audit Math Delimiters & Legacy Dollars (read-only) ---------------------------------------

export function auditMathDelimitersAndLegacyDollars(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStart(src, masked);
  const rows = [];
  let legacyCount = 0;
  let unmatchedCount = 0;
  let emptyCount = 0;

  let i = bStart;
  const n = masked.length;
  let openDollar = -1;
  let openParen = -1;
  let openBracket = -1;

  while (i < n) {
    // Paragraph break while single $ is open -> unmatched $
    if (openDollar >= 0 && masked[i] === '\n' && masked[i + 1] === '\n') {
      unmatchedCount++;
      const line = lineOf(src, openDollar);
      rows.push({
        title: 'WARN · Unmatched $ delimiter',
        detail: 'line ' + line + ' · single $ opened without a matching closing $ before paragraph break',
        pos: openDollar,
        line,
      });
      openDollar = -1;
      i += 2;
      continue;
    }

    if (masked[i] === '\\' && !isEscaped(masked, i)) {
      const ch = masked[i + 1];
      if (ch === '(') {
        if (openParen >= 0) {
          unmatchedCount++;
          const line = lineOf(src, openParen);
          rows.push({
            title: 'WARN · Unmatched \\( delimiter',
            detail: 'line ' + line + ' · nested or unclosed \\( before another \\(',
            pos: openParen,
            line,
          });
        }
        openParen = i;
        i += 2;
        continue;
      }
      if (ch === ')') {
        if (openParen < 0) {
          unmatchedCount++;
          const line = lineOf(src, i);
          rows.push({
            title: 'WARN · Unmatched \\) delimiter',
            detail: 'line ' + line + ' · closing \\) without a matching \\(',
            pos: i,
            line,
          });
        } else {
          const inner = masked.slice(openParen + 2, i);
          if (!inner.trim()) {
            emptyCount++;
            const line = lineOf(src, openParen);
            rows.push({
              title: 'WARN · Empty math span \\(\\)',
              detail: 'line ' + line + ' · empty inline math delimiters',
              pos: openParen,
              line,
            });
          }
          openParen = -1;
        }
        i += 2;
        continue;
      }
      if (ch === '[') {
        if (openBracket >= 0) {
          unmatchedCount++;
          const line = lineOf(src, openBracket);
          rows.push({
            title: 'WARN · Unmatched \\[ delimiter',
            detail: 'line ' + line + ' · nested or unclosed \\[ before another \\[',
            pos: openBracket,
            line,
          });
        }
        openBracket = i;
        i += 2;
        continue;
      }
      if (ch === ']') {
        if (openBracket < 0) {
          unmatchedCount++;
          const line = lineOf(src, i);
          rows.push({
            title: 'WARN · Unmatched \\] delimiter',
            detail: 'line ' + line + ' · closing \\] without a matching \\[',
            pos: i,
            line,
          });
        } else {
          const inner = masked.slice(openBracket + 2, i);
          if (!inner.trim()) {
            emptyCount++;
            const line = lineOf(src, openBracket);
            rows.push({
              title: 'WARN · Empty math span \\[\\]',
              detail: 'line ' + line + ' · empty display math delimiters',
              pos: openBracket,
              line,
            });
          }
          openBracket = -1;
        }
        i += 2;
        continue;
      }
      i += 2;
      continue;
    }

    if (masked[i] === '$' && !isEscaped(masked, i)) {
      if (masked[i + 1] === '$') {
        // Legacy $$...$$ display math
        let j = i + 2;
        let close = -1;
        while (j < n) {
          if (masked[j] === '$' && masked[j + 1] === '$' && !isEscaped(masked, j)) {
            close = j;
            break;
          }
          j++;
        }
        const line = lineOf(src, i);
        if (close >= 0) {
          legacyCount++;
          rows.push({
            title: 'WARN · Legacy $$...$$ display math',
            detail: 'line ' + line + ' · prefer \\[...\\] or \\begin{equation} ($$ breaks amsmath spacing/fleqn)',
            pos: i,
            line,
          });
          i = close + 2;
          continue;
        }
        unmatchedCount++;
        rows.push({
          title: 'WARN · Unmatched $$ delimiter',
          detail: 'line ' + line + ' · opening $$ without a matching closing $$',
          pos: i,
          line,
        });
        i += 2;
        continue;
      }
      // Single $
      if (openDollar < 0) {
        openDollar = i;
      } else {
        openDollar = -1;
      }
      i++;
      continue;
    }
    i++;
  }

  if (openDollar >= 0) {
    unmatchedCount++;
    const line = lineOf(src, openDollar);
    rows.push({
      title: 'WARN · Unmatched $ delimiter',
      detail: 'line ' + line + ' · single $ opened without a matching closing $',
      pos: openDollar,
      line,
    });
  }
  if (openParen >= 0) {
    unmatchedCount++;
    const line = lineOf(src, openParen);
    rows.push({
      title: 'WARN · Unmatched \\( delimiter',
      detail: 'line ' + line + ' · opening \\( without a matching \\)',
      pos: openParen,
      line,
    });
  }
  if (openBracket >= 0) {
    unmatchedCount++;
    const line = lineOf(src, openBracket);
    rows.push({
      title: 'WARN · Unmatched \\[ delimiter',
      detail: 'line ' + line + ' · opening \\[ without a matching \\]',
      pos: openBracket,
      line,
    });
  }

  rows.sort((a, b) => a.pos - b.pos);
  const issues = rows.length;
  if (!issues) {
    rows.push({
      title: 'PASS · Math delimiters & legacy dollars look clean',
      detail: '0 legacy $$...$$ blocks, 0 unmatched delimiters, 0 empty math spans.',
      pos: bStart,
      line: lineOf(src, bStart),
    });
  }

  return { legacyCount, unmatchedCount, emptyCount, issues, rows };
}

export function openMathDelimitersAudit(app, f) {
  if (!app || !app.files || !app.files.size) {
    if (app && app.toast) app.toast('Open a document first.');
    return false;
  }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditMathDelimitersAndLegacyDollars(src);
  const summary = 'Math delimiter audit: '
    + r.legacyCount + ' legacy $$ block' + (r.legacyCount === 1 ? '' : 's')
    + ' · ' + r.unmatchedCount + ' unmatched delimiter' + (r.unmatchedCount === 1 ? '' : 's')
    + ' · ' + r.emptyCount + ' empty span' + (r.emptyCount === 1 ? '' : 's');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-mathmode59-audit', 'Audit Math Delimiters & Legacy Dollars', summary, rows, 'Math delimiter audit complete.');
}
