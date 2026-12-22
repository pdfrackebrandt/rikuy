// Power-user UI/UX wave 57: Cross-Reference & Citation Style Hygiene (Tell Me only).
//   - Normalize Reference Prefixes to \cref / \Cref (Section~\ref -> \Cref, etc.)
//   - Cycle \cite / \citep / \citet Style (preserves optional [pre][post] args & keys)
//   - Audit Reference & Citation Style Consistency (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { bodyRange } from './secflow.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

// ---- 1. Normalize Reference Prefixes to \cref / \Cref --------------------------------------------

const PREFIX_REF_RE = /(^|[^A-Za-z\\])(Section|Figure|Table|Equation|Sec\.|Fig\.|Tab\.|Eq\.|section|figure|table|equation|sec\.|fig\.|tab\.|eq\.)(?:~|[ \t]+)\\(?:eq)?ref\s*\{([^{}]+)\}/g;

export function normalizeRefPrefixesToCleverefEdits(src, selA, selB) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const [bs, be] = bodyRange(src, masked);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const hasSel = a < b;
  const start = hasSel ? a : bs;
  const end = hasSel ? b : be;
  if (start >= end) return { error: 'none' };

  const slice = masked.slice(start, end);
  const edits = [];
  PREFIX_REF_RE.lastIndex = 0;
  for (let m; (m = PREFIX_REF_RE.exec(slice));) {
    const leadLen = m[1].length;
    const absStart = start + m.index + leadLen;
    const absEnd = start + m.index + m[0].length;
    const prefix = m[2];
    const key = src.slice(absStart, absEnd).match(/\{([^{}]+)\}/)?.[1] ?? m[3];
    const cmd = /^[A-Z]/.test(prefix) ? '\\Cref' : '\\cref';
    edits.push({ s: absStart, e: absEnd, t: cmd + '{' + key + '}' });
  }

  if (!edits.length) return { error: 'none' };
  return { edits, count: edits.length };
}

// ---- 2. Cycle \cite / \citep / \citet Style -------------------------------------------------------

function scanCiteCommands(src, masked) {
  const out = [];
  const re = /\\(cite|citep|citet)(?![A-Za-z@])/g;
  for (let m; (m = re.exec(masked));) {
    const cmd = m[1];
    const cmdStart = m.index;
    const cmdEnd = m.index + m[0].length;
    let p = cmdEnd;
    if (masked[p] === '*') p++;
    // Up to two optional [pre][post] arguments
    for (let k = 0; k < 2; k++) {
      let q = p;
      while (q < masked.length && /[ \t\r\n]/.test(masked[q])) q++;
      if (masked[q] === '[') {
        const close = masked.indexOf(']', q + 1);
        if (close < 0) break;
        p = close + 1;
      } else break;
    }
    let q = p;
    while (q < masked.length && /[ \t\r\n]/.test(masked[q])) q++;
    if (masked[q] !== '{') continue;
    const closeBrace = masked.indexOf('}', q + 1);
    if (closeBrace < 0) continue;
    out.push({ cmd, cmdStart, cmdEnd, start: cmdStart, end: closeBrace + 1 });
  }
  return out;
}

const NEXT_CITE = { cite: 'citep', citep: 'citet', citet: 'cite' };

export function toggleCiteStyleEdits(src, selA, selB) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const collapsed = a === b;
  const cites = scanCiteCommands(src, masked);
  const hits = cites.filter((c) => (
    collapsed
      ? (c.start <= a && a <= c.end)
      : (c.end > a && c.start < b)
  ));

  if (!hits.length) return { error: 'none' };
  const edits = hits.map((c) => ({
    s: c.cmdStart,
    e: c.cmdEnd,
    t: '\\' + NEXT_CITE[c.cmd],
  }));
  return { edits, count: edits.length, nextCmd: NEXT_CITE[hits[0].cmd] };
}

// ---- 3. Audit Reference & Citation Style Consistency (read-only) ---------------------------------

export function auditRefAndCiteStyle(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const [bs, be] = bodyRange(src, masked);
  const body = masked.slice(bs, be);
  const rows = [];

  // (a) Mixed reference styles: \ref alongside \cref/\Cref or \autoref
  const plainRefs = [];
  const plainRefRe = /\\ref\*?\s*\{[^{}]+\}/g;
  for (let m; (m = plainRefRe.exec(body));) {
    plainRefs.push({ pos: bs + m.index, line: lineOf(src, bs + m.index) });
  }
  const cleverRefs = [];
  const cleverRefRe = /\\(?:[cC]ref|autoref)\*?\s*\{[^{}]+\}/g;
  for (let m; (m = cleverRefRe.exec(body));) {
    cleverRefs.push({ pos: bs + m.index, line: lineOf(src, bs + m.index) });
  }
  if (plainRefs.length > 0 && cleverRefs.length > 0) {
    rows.push({
      kind: 'mixed-ref',
      title: 'Mixed reference styles (\\ref alongside \\cref/\\Cref/\\autoref)',
      detail: 'Line ' + plainRefs[0].line + ': found ' + plainRefs.length + ' \\ref and ' + cleverRefs.length + ' \\cref/\\Cref/\\autoref calls in the body.',
      pos: plainRefs[0].pos,
      line: plainRefs[0].line,
    });
  }

  // (b) Bare (\ref{...}) that should be \eqref{...}
  const bareParenRe = /\(\s*\\ref\s*\{([^{}]+)\}\s*\)/g;
  for (let m; (m = bareParenRe.exec(body));) {
    const pos = bs + m.index;
    const line = lineOf(src, pos);
    const key = m[1].trim();
    rows.push({
      kind: 'bare-paren-ref',
      title: 'Bare (\\ref{' + key + '}) — use \\eqref{' + key + '}',
      detail: 'Line ' + line + ': prefer \\eqref{' + key + '} over manual parentheses around \\ref.',
      pos,
      line,
    });
  }

  // (c) Missing non-breaking tie ~ before \ref / \eqref / \cite / \citep
  const missingTieRe = /([A-Za-z0-9.)\]])([ \t]+)(\\(?:eq)?ref\*?\s*\{|\\citep?\*?(?:\s*\[[^\]]*\]){0,2}\s*\{)/g;
  for (let m; (m = missingTieRe.exec(body));) {
    const spacePos = bs + m.index + m[1].length;
    const cmdPos = spacePos + m[2].length;
    const line = lineOf(src, cmdPos);
    const cmdLabel = m[3].replace(/\s*[\[{].*$/, '');
    rows.push({
      kind: 'missing-tie',
      title: 'Missing non-breaking tie ~ before ' + cmdLabel,
      detail: 'Line ' + line + ': replace the space before ' + cmdLabel + ' with ~ to prevent awkward line breaks.',
      pos: cmdPos,
      line,
    });
  }

  // (d) Mixed \cite{...} vs \citep / \citet usage
  const cites = scanCiteCommands(src, masked).filter((c) => c.start >= bs && c.start < be);
  const bareCites = cites.filter((c) => c.cmd === 'cite');
  const natbibCites = cites.filter((c) => c.cmd === 'citep' || c.cmd === 'citet');
  if (bareCites.length > 0 && natbibCites.length > 0) {
    const line = lineOf(src, bareCites[0].start);
    rows.push({
      kind: 'mixed-cite',
      title: 'Mixed citation styles (\\cite alongside \\citep/\\citet)',
      detail: 'Line ' + line + ': found ' + bareCites.length + ' bare \\cite and ' + natbibCites.length + ' \\citep/\\citet calls in the body.',
      pos: bareCites[0].start,
      line,
    });
  }

  return { rows };
}

export function openRefCiteStyleAudit(app, f, src) {
  const res = auditRefAndCiteStyle(src);
  const n = res.rows.length;
  const summary = n + ' reference/citation style ' + (n === 1 ? 'issue' : 'issues');
  const empty = 'Reference and citation style looks consistent in ' + f + '.';
  return openAuditPop(app, f, 'pop-refstyle57', 'Reference & Citation Style Audit', summary, res.rows, empty);
}
