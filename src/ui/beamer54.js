// Power-user UI/UX wave 54: Beamer & Presentation Ergonomics (Tell Me only).
//   - Insert Beamer Frame Scaffold (itemize frame, selects "Slide Title")
//   - Insert Beamer Two-Column Layout (\begin{columns}[T] with two 0.48\textwidth columns)
//   - Audit Beamer Frames: Titles, Overlays & Density (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, eolOf } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function padBlock(src, a, b, block, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  return (needLead ? eol : '') + block + (needTrail ? eol : '');
}

export function bodyStart(src, masked) {
  const end = preambleEnd(src);
  if (end < 0) return 0;
  const m = /\\begin\{document\}/.exec(masked.slice(end));
  return m ? end + m.index + m[0].length : end;
}

// ---- 1. Insert Beamer Frame Scaffold -------------------------------------------------------------

export function insertBeamerItemizeFrameEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const title = 'Slide Title';
  const block = ['\\begin{frame}{' + title + '}', '  \\begin{itemize}', '    \\item Key point', '  \\end{itemize}', '\\end{frame}'].join(eol);
  const text = padBlock(src, a, b, block, eol);
  const tStart = a + text.indexOf('{' + title + '}') + 1;
  return { edits: [{ s: a, e: b, t: text }], sel: { a: tStart, b: tStart + title.length } };
}

// ---- 2. Insert Beamer Two-Column Layout ----------------------------------------------------------

export function insertBeamerTwoColumnsEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const selText = src.slice(a, b).trim();
  const left = selText || 'Left column content';
  const right = 'Right column content';
  const block = [
    '\\begin{columns}[T]',
    '  \\begin{column}{0.48\\textwidth}',
    '    ' + left,
    '  \\end{column}',
    '  \\begin{column}{0.48\\textwidth}',
    '    ' + right,
    '  \\end{column}',
    '\\end{columns}',
  ].join(eol);
  const text = padBlock(src, a, b, block, eol);
  const lStart = a + text.indexOf(left);
  return { edits: [{ s: a, e: b, t: text }], sel: { a: lStart, b: lStart + left.length }, wrapped: !!selText };
}

// ---- 3. Audit Beamer Frames: Titles, Overlays & Density (read-only) ------------------------------

const DENSE_WORDS = 80;

function matchBrace(masked, i) {
  if (masked[i] !== '{') return -1;
  let depth = 0;
  for (let p = i; p < masked.length; p++) {
    const c = masked[p];
    if (c === '\\') { p++; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return p; }
  }
  return -1;
}

function skipWs(s, i) { while (i < s.length && /\s/.test(s[i])) i++; return i; }

function proseWords(text) {
  const t = text
    .replace(/\\(begin|end)\s*\{[^}]*\}(\[[^\]]*\])?/g, ' ')
    .replace(/\\frametitle\s*(<[^>]*>)?\s*\{[^{}]*\}/g, (m) => m.replace(/^\\frametitle\s*(<[^>]*>)?\s*\{/, ' ').replace(/\}$/, ' '))
    .replace(/\\[A-Za-z@]+\*?/g, ' ')
    .replace(/[{}$&\\]/g, ' ');
  return t.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

export function findBeamerFrames(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bs = bodyStart(src, masked);
  const endDoc = masked.indexOf('\\end{document}', bs);
  const be = endDoc >= 0 ? endDoc : src.length;
  const frames = [];
  const re = /\\begin\{frame\}/g;
  re.lastIndex = bs;
  let m;
  while ((m = re.exec(masked)) && m.index < be) {
    const start = m.index;
    let p = start + m[0].length;
    p = skipWs(masked, p);
    if (masked[p] === '<') { const k = masked.indexOf('>', p); if (k > 0) p = skipWs(masked, k + 1); }
    let options = '';
    if (masked[p] === '[') { const k = masked.indexOf(']', p); if (k > 0) { options = masked.slice(p + 1, k); p = skipWs(masked, k + 1); } }
    let title = null;
    if (masked[p] === '{') {
      const k = matchBrace(masked, p);
      if (k > 0) { title = src.slice(p + 1, k).trim(); p = skipWs(masked, k + 1); if (masked[p] === '{') { const k2 = matchBrace(masked, p); if (k2 > 0) p = k2 + 1; } }
    }
    const close = masked.indexOf('\\end{frame}', p);
    const bodyEnd = close >= 0 && close < be ? close : be;
    const body = masked.slice(p, bodyEnd);
    if (title == null || !title) {
      const ft = /\\frametitle\s*(<[^>]*>)?\s*\{/.exec(body);
      if (ft) {
        const k = matchBrace(body, ft.index + ft[0].length - 1);
        title = k > 0 ? src.slice(p + ft.index + ft[0].length, p + k).trim() : '';
      }
    }
    const pauses = (body.match(/\\pause\b/g) || []).length;
    const specs = (body.match(/<[0-9+\-. ,|]+>/g) || []).length;
    frames.push({
      pos: start,
      line: lineOf(src, start),
      title: title || '',
      options,
      words: proseWords(body),
      pauses,
      specs,
      overlays: pauses + specs,
      end: close >= 0 ? close + '\\end{frame}'.length : be,
    });
    re.lastIndex = Math.max(bodyEnd, start + 1);
  }
  return frames;
}

export function auditBeamerFrames(src) {
  const frames = findBeamerFrames(src);
  const rows = [];
  let missing = 0, dense = 0, withOverlays = 0;
  frames.forEach((fr, idx) => {
    const n = idx + 1;
    const name = fr.title ? '"' + fr.title + '"' : '(untitled)';
    const ov = fr.overlays + ' overlay' + (fr.overlays === 1 ? '' : 's') + (fr.overlays ? ' (' + fr.pauses + ' \\pause, ' + fr.specs + ' <...>)' : '');
    if (!fr.title) {
      missing++;
      rows.push({ pos: fr.pos, line: fr.line, kind: 'no-title', title: 'Frame ' + n + ': missing frame title', detail: 'line ' + fr.line + ' · WARN · no {title} argument or \\frametitle · ' + fr.words + ' words · ' + ov });
    }
    if (fr.words > DENSE_WORDS) {
      dense++;
      rows.push({ pos: fr.pos, line: fr.line, kind: 'dense', title: 'Frame ' + n + ' ' + name + ': dense (' + fr.words + ' words)', detail: 'line ' + fr.line + ' · WARN · more than ' + DENSE_WORDS + ' prose words · ' + ov });
    }
    if (fr.overlays) {
      withOverlays++;
      rows.push({ pos: fr.pos, line: fr.line, kind: 'overlays', title: 'Frame ' + n + ' ' + name + ': ' + ov, detail: 'line ' + fr.line + ' · INFO · overlay count ' + fr.overlays });
    }
    if (fr.title && fr.words <= DENSE_WORDS && !fr.overlays) {
      rows.push({ pos: fr.pos, line: fr.line, kind: 'ok', title: 'Frame ' + n + ' ' + name + ': OK', detail: 'line ' + fr.line + ' · OK · ' + fr.words + ' words · no overlays' });
    }
  });
  rows.sort((x, y) => x.pos - y.pos);
  return { frames: frames.length, rows, missing, dense, withOverlays };
}

export function openBeamerFramesAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditBeamerFrames(src);
  if (!r.frames) {
    if (app.toast) app.toast('No Beamer frames (\\begin{frame} ... \\end{frame}) found in ' + f + '.');
    return true;
  }
  const summary = 'Beamer frames: ' + r.frames + ' frame' + (r.frames === 1 ? '' : 's') + ' · ' + r.missing + ' missing title'
    + ' · ' + r.dense + ' dense (>' + DENSE_WORDS + ' words) · ' + r.withOverlays + ' with overlays';
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-beamer54-audit', 'Audit Beamer Frames: Titles, Overlays & Density', summary, rows, 'No Beamer frames found.');
}
