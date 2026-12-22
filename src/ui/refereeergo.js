// Power-user UI/UX wave 49: Referee Responses, Disclosures & Outline Depth (Tell Me only).
//   - Insert Referee Response Letter Scaffold
//   - Insert Acknowledgments & Funding Disclosure
//   - Audit Document Outline & Section Depth (read-only modal)

import { preambleEnd, eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { bodyRange, maskMath, findHeadings, HEADING_ORDER } from './secflow.js';
import { openAuditPop } from './proseergo.js';

function nextRefereeNumber(src) {
  const masked = maskIgnoredExtended(src);
  let max = 0;
  const re = /Response to Referee\s+(\d+)/gi;
  for (let m; (m = re.exec(masked));) {
    const n = parseInt(m[1], 10);
    if (n > max) max = n;
  }
  return max + 1;
}

// ---- 1. Insert Referee Response Letter Scaffold -------------------------------------------------

export function insertRefereeResponseEdits(src, a, b) {
  const masked = maskIgnoredExtended(src);
  const [bs] = bodyRange(src, masked);
  if (preambleEnd(src) >= 0 && a < bs) return { error: 'in-preamble' };

  const eol = eolOf(src);
  const refNum = nextRefereeNumber(src);
  const wrapped = b > a;
  const commentPlaceholder = 'Paste the referee\'s comment here.';
  const responsePlaceholder = 'We thank the referee for this helpful point. We have revised the manuscript accordingly.';
  const commentText = wrapped ? src.slice(a, b).trim() : commentPlaceholder;

  const lines = [
    '\\section*{Response to Referee ' + refNum + '}',
    '',
    '\\paragraph{Comment 1.}',
    '\\begin{quote}',
    '  \\textit{' + commentText + '}',
    '\\end{quote}',
    '',
    '\\paragraph{Response 1.}',
    responsePlaceholder,
  ];
  const block = lines.join(eol);
  const pre = a > 0 && src[a - 1] !== '\n' ? eol : '';
  const post = b < src.length && src[b] !== '\n' ? eol : '';
  const text = pre + block + post;

  const focusStr = wrapped ? responsePlaceholder : commentPlaceholder;
  const rel = text.indexOf(focusStr);
  const sel = rel >= 0 ? { a: a + rel, b: a + rel + focusStr.length } : null;
  return { edits: [{ s: a, e: b, t: text }], refNum, wrapped, sel };
}

// ---- 2. Insert Acknowledgments & Funding Disclosure ---------------------------------------------

export function insertAcknowledgmentsEdits(src, a, b) {
  const masked = maskIgnoredExtended(src);
  const [bs] = bodyRange(src, masked);
  if (preambleEnd(src) >= 0 && a < bs) return { error: 'in-preamble' };

  const eol = eolOf(src);
  const placeholder = '[Funding Agency, Grant Number]';
  const lines = [
    '\\section*{Acknowledgments}',
    'We thank seminar participants and anonymous referees for helpful comments.',
    '',
    '\\paragraph{Funding.}',
    'This research was supported by ' + placeholder + '.',
    '',
    '\\paragraph{Declarations of Interest.}',
    'The authors declare no competing financial or non-financial interests.',
    '',
    '\\paragraph{Data and Code Availability.}',
    'The replication package (data and code) is available at [Repository URL / DOI].',
  ];
  const block = lines.join(eol);
  const pre = a > 0 && src[a - 1] !== '\n' ? eol : '';
  const post = b < src.length && src[b] !== '\n' ? eol : '';
  const text = pre + block + post;

  const rel = text.indexOf(placeholder);
  const sel = rel >= 0 ? { a: a + rel, b: a + rel + placeholder.length } : null;
  return { edits: [{ s: a, e: b, t: text }], sel };
}

// ---- 3. Audit Document Outline & Section Depth (read-only) --------------------------------------

function countProseWords(maskedMathSlice) {
  const cleaned = maskedMathSlice
    .replace(/\\(?:label|ref|eqref|pageref|autoref|cref|Cref|cite[a-z]*|begin|end|usepackage|input|include|includegraphics)\*?(?:\s*\[[^\]]*\])?\s*\{[^{}]*\}/g, ' ')
    .replace(/\\[A-Za-z@]+\*?(?:\s*\[[^\]]*\])?/g, ' ')
    .replace(/[{}\[\]~\\]/g, ' ');
  const m = cleaned.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
  return m ? m.length : 0;
}

function cleanHeadingTitle(src, h) {
  if (h.titleS < 0 || h.titleE <= h.titleS) return '(untitled)';
  const raw = src.slice(h.titleS, h.titleE).replace(/\s+/g, ' ').trim();
  return raw || '(untitled)';
}

export function auditDocumentStructureAndDepth(src) {
  const masked = maskIgnoredExtended(src);
  const [, be] = bodyRange(src, masked);
  const maskedMath = maskMath(src, masked);
  const headings = findHeadings(src, masked);

  let skippedCount = 0;
  let nearEmptyCount = 0;
  let minLevel = Infinity;
  for (const h of headings) {
    const lv = HEADING_ORDER.indexOf(h.cmd);
    if (lv >= 0 && lv < minLevel) minLevel = lv;
  }
  if (!Number.isFinite(minLevel)) minLevel = 0;

  const rows = [];
  let prevLevel = -1;
  for (let i = 0; i < headings.length; i++) {
    const h = headings[i];
    const level = HEADING_ORDER.indexOf(h.cmd);
    const nextS = i + 1 < headings.length ? headings[i + 1].s : be;
    const words = countProseWords(maskedMath.slice(h.e, nextS));
    const titleText = cleanHeadingTitle(src, h);

    const flags = [];
    const notes = [];
    if (prevLevel >= 0 && level > prevLevel + 1) {
      flags.push('SKIPPED LEVEL');
      notes.push('jumps from \\' + HEADING_ORDER[prevLevel] + ' to \\' + h.cmd);
      skippedCount++;
    }
    if (words < 10) {
      flags.push('NEAR-EMPTY');
      notes.push('only ' + words + (words === 1 ? ' word' : ' words'));
      nearEmptyCount++;
    }
    prevLevel = level;

    const indent = '  '.repeat(Math.max(0, level - minLevel));
    const labelCmd = '\\' + h.cmd + (h.star ? '*' : '');
    rows.push({
      cmd: h.cmd,
      level,
      pos: h.s,
      line: h.line,
      words,
      flags,
      title: indent + labelCmd + ': ' + titleText + (flags.length ? ' · ' + flags.join(' · ') : ''),
      detail: 'line ' + h.line + ' · ' + words + (words === 1 ? ' word' : ' words') + (notes.length ? ' · ' + notes.join('; ') : ''),
    });
  }
  const issueCount = rows.filter((r) => r.flags.length > 0).length;
  return { rows, total: headings.length, issueCount, skippedCount, nearEmptyCount };
}

export function openDocumentOutlineAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditDocumentStructureAndDepth(src);
  if (!r.total) { app.toast('No section headings found in this document.'); return true; }
  const parts = [];
  if (r.skippedCount) parts.push(r.skippedCount + ' skipped');
  if (r.nearEmptyCount) parts.push(r.nearEmptyCount + ' near-empty');
  const summary = 'Outline audit: ' + r.total + (r.total === 1 ? ' heading' : ' headings') + (parts.length ? ' (' + parts.join(', ') + ')' : ' — hierarchy & depth look good');
  const popRows = r.rows.map((it) => ({ title: it.title, detail: it.detail, pos: it.pos, line: it.line, f }));
  return openAuditPop(app, f, 'pop-outline-audit49', 'Document Outline & Section Depth', summary, popRows, 'No section headings found in this document.');
}
