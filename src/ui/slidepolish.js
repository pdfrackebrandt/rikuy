// Power-user UI/UX wave 47: Beamer Presentation Polish (Tell Me only).
//   - Insert Beamer Frame Scaffold
//   - Toggle [fragile] Option on Enclosing Frame
//   - Audit Beamer Frames & Slide Density (read-only modal)

import { eolOf, groupEnd, stripComments } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { lineOf, bracketEnd, splitOptions } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

// ---- Frame scanner ------------------------------------------------------------------------------

function scanBeamerFrames(src) {
  const masked = stripComments(src);
  const re = /\\(begin|end)\s*\{frame\}/g;
  const stack = [];
  const frames = [];
  let m;
  while ((m = re.exec(masked))) {
    if (m[1] === 'begin') {
      stack.push({ s: m.index, beginEnd: m.index + m[0].length });
    } else if (stack.length) {
      const open = stack.pop();
      let i = open.beginEnd;
      // Optional overlay specification <...>
      while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
      let afterOverlay = i;
      if (masked[i] === '<') {
        const gt = masked.indexOf('>', i + 1);
        if (gt >= 0) {
          i = gt + 1;
          afterOverlay = i;
        }
      }
      while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
      let optS = -1, optE = -1, opt = '';
      if (masked[i] === '[') {
        const be = bracketEnd(masked, i);
        if (be >= 0) {
          optS = i;
          optE = be + 1;
          opt = src.slice(optS + 1, optE - 1);
          i = optE;
        }
      }
      // Optional frame title {Title} right after \begin{frame}[...]
      let j = i;
      while (j < masked.length && (masked[j] === ' ' || masked[j] === '\t')) j++;
      let title = '';
      let bodyS = optE >= 0 ? optE : open.beginEnd;
      if (masked[j] === '{') {
        const ge = groupEnd(masked, j);
        if (ge > 0) {
          title = src.slice(j + 1, ge - 1).trim();
          bodyS = ge;
        }
      }
      const bodyE = m.index;
      if (!title) {
        const bodyMasked = masked.slice(bodyS, bodyE);
        const ft = /\\frametitle(?:\s*<[^>]*>)?\s*\{/.exec(bodyMasked);
        if (ft) {
          const absOpen = bodyS + ft.index + ft[0].length - 1;
          const ge = groupEnd(masked, absOpen);
          if (ge > 0 && ge <= bodyE) title = src.slice(absOpen + 1, ge - 1).trim();
        }
      }
      frames.push({
        s: open.s,
        e: m.index + m[0].length,
        beginEnd: open.beginEnd,
        optInsertAt: afterOverlay > open.beginEnd ? afterOverlay : open.beginEnd,
        optS,
        optE,
        opt,
        bodyS,
        bodyE,
        title: title || '(Untitled frame)',
        line: lineOf(src, open.s),
      });
    }
  }
  frames.sort((a, b) => a.s - b.s);
  return frames;
}

// ---- 1. Insert Beamer Frame Scaffold ------------------------------------------------------------

export function insertBeamerFrameScaffoldEdits(src, a, b) {
  const eol = eolOf(src);
  const hasSel = b > a && src.slice(a, b).trim().length > 0;
  const lead = a > 0 && src[a - 1] !== '\n' ? eol : '';
  const trail = b < src.length && src[b] !== '\n' ? eol : '';
  const header = '\\begin{frame}[t]{Frame Title}';
  const body = hasSel
    ? src.slice(a, b)
    : '  \\begin{itemize}' + eol + '    \\item First point' + eol + '    \\item Second point' + eol + '  \\end{itemize}';
  const block = lead + header + eol + body + eol + '\\end{frame}' + trail;
  const titleOffset = lead.length + header.indexOf('Frame Title');
  return {
    edits: [{ s: a, e: b, t: block }],
    sel: { a: a + titleOffset, b: a + titleOffset + 'Frame Title'.length },
    wrapped: hasSel,
  };
}

// ---- 2. Toggle [fragile] Option on Enclosing Frame ----------------------------------------------

export function toggleBeamerFragileEdits(src, pos) {
  const frames = scanBeamerFrames(src);
  let target = null;
  for (const fr of frames) {
    if (fr.s <= pos && pos <= fr.e) {
      if (!target || (fr.e - fr.s) < (target.e - target.s)) target = fr;
    }
  }
  if (!target) return { error: 'no-frame' };

  if (target.optS < 0) {
    return {
      edits: [{ s: target.optInsertAt, e: target.optInsertAt, t: '[fragile]' }],
      added: true,
    };
  }
  const opts = splitOptions(target.opt);
  const isFragile = (o) => /^fragile(?:\s*=.*)?$/i.test(o.trim());
  if (opts.some(isFragile)) {
    const rest = opts.filter((o) => !isFragile(o));
    const repl = rest.length ? '[' + rest.join(',') + ']' : '';
    return {
      edits: [{ s: target.optS, e: target.optE, t: repl }],
      added: false,
    };
  }
  const nextOpts = [...opts, 'fragile'];
  return {
    edits: [{ s: target.optS, e: target.optE, t: '[' + nextOpts.join(',') + ']' }],
    added: true,
  };
}

// ---- 3. Audit Beamer Frames & Slide Density -----------------------------------------------------

function countFrameWords(rawBody) {
  let t = stripComments(rawBody);
  // Strip \begin{...} / \end{...} and \frametitle{...}
  t = t.replace(/\\(?:begin|end)\s*\{[^{}]*\}(?:\s*\[[^\]]*\])?/g, ' ');
  t = t.replace(/\\frametitle(?:\s*<[^>]*>)?\s*\{[^{}]*\}/g, ' ');
  // Strip LaTeX command names (keeping braced argument text)
  t = t.replace(/\\[A-Za-z@]+\*?/g, ' ');
  t = t.replace(/[{}[\]$&~_^]/g, ' ');
  const words = t.trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w));
  return words.length;
}

export function auditBeamerFrames(src) {
  const frames = scanBeamerFrames(src);
  const maskedExt = maskIgnoredExtended(src);
  const commentStripped = stripComments(src);
  let overcrowded = 0;
  let missingFragile = 0;

  const items = frames.map((fr, idx) => {
    const rawBody = src.slice(fr.bodyS, fr.bodyE);
    const words = countFrameWords(rawBody);
    const bodyExt = maskedExt.slice(fr.bodyS, fr.bodyE);
    const bullets = (bodyExt.match(/\\item(?![A-Za-z@])/g) || []).length;
    const opts = fr.optS >= 0 ? splitOptions(fr.opt) : [];
    const hasFragile = opts.some((o) => /^fragile(?:\s*=.*)?$/i.test(o.trim()));
    const bodyNoComments = commentStripped.slice(fr.bodyS, fr.bodyE);
    const needsFragile = /\\begin\s*\{\s*(?:verbatim|lstlisting|minted)\s*\}|\\verb(?![A-Za-z@])/.test(bodyNoComments);
    const isMissingFragile = needsFragile && !hasFragile;
    const isOvercrowded = words > 80 || bullets > 6;
    if (isOvercrowded) overcrowded++;
    if (isMissingFragile) missingFragile++;
    return {
      index: idx + 1,
      title: fr.title,
      line: fr.line,
      pos: fr.s,
      words,
      bullets,
      hasFragile,
      isMissingFragile,
      isOvercrowded,
    };
  });
  return { items, total: items.length, overcrowded, missingFragile };
}

export function openBeamerDensityAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditBeamerFrames(src);
  if (!r.total) { app.toast('No Beamer \\begin{frame} blocks found in this document.'); return true; }
  const summary = 'Beamer frames: ' + r.total + (r.total === 1 ? ' slide' : ' slides') + ' · ' + r.overcrowded + ' overcrowded · ' + r.missingFragile + ' missing [fragile]';
  const rows = r.items.map((it) => {
    const flags = [];
    if (it.isMissingFragile) flags.push('MISSING [fragile]');
    if (it.isOvercrowded) flags.push('OVERCROWDED');
    const title = 'Frame ' + it.index + ': ' + it.title + (flags.length ? ' · ' + flags.join(' · ') : '');
    const reasons = [];
    if (it.words > 80) reasons.push('>80 words');
    if (it.bullets > 6) reasons.push('>6 bullets');
    if (it.isMissingFragile) reasons.push('contains verbatim/code without [fragile]');
    const detail = 'line ' + it.line + ' · ' + it.words + (it.words === 1 ? ' word' : ' words') + ' · ' + it.bullets + (it.bullets === 1 ? ' bullet' : ' bullets') + (reasons.length ? ' · ' + reasons.join(', ') : '');
    return { title, detail, pos: it.pos, line: it.line, f };
  });
  return openAuditPop(app, f, 'pop-beamer-audit47', 'Beamer Frames & Slide Density', summary, rows, 'No Beamer \\begin{frame} blocks found in this document.');
}
