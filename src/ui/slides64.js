// Power-user UI/UX wave 64: Beamer Blocks, Overlays & [fragile] Ergonomics (Tell Me only).
//   - Insert or Cycle Beamer Block (block -> alertblock -> exampleblock -> block)
//   - Toggle Beamer List Overlay Spec ([<+->] on itemize / enumerate; \pause outside lists)
//   - Audit Beamer Frames & [fragile] (read-only)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf, bracketEnd, splitOptions, scanBlocks } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { bodyRange } from './secflow.js';

export const BLOCK_CYCLE = ['block', 'alertblock', 'exampleblock'];

function padLines(src, a, b, lines, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  return (needLead ? eol : '') + lines.join(eol) + (needTrail ? eol : '');
}

// ---- 1. Insert or Cycle Beamer Block --------------------------------------------------------------

export function insertOrCycleBeamerBlockEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const masked = maskIgnoredExtended(src);
  const blocks = scanBlocks(src, BLOCK_CYCLE, masked).filter((bl) => bl.s <= a && b <= bl.e);
  blocks.sort((x, y) => (x.e - x.s) - (y.e - y.s));
  const inner = blocks[0];
  if (inner) {
    const idx = BLOCK_CYCLE.indexOf(inner.name);
    const next = BLOCK_CYCLE[(idx + 1) % BLOCK_CYCLE.length];
    const endRe = new RegExp('\\\\end\\s*\\{' + inner.name + '\\}', 'g');
    endRe.lastIndex = inner.bodyE;
    const em = endRe.exec(masked);
    const endNameS = em ? em.index + em[0].indexOf('{') + 1 : inner.bodyE + '\\end{'.length;
    const beginNameS = masked.indexOf('{', inner.s) + 1;
    const edits = [
      { s: beginNameS, e: beginNameS + inner.name.length, t: next },
      { s: endNameS, e: endNameS + inner.name.length, t: next },
    ];
    const d = next.length - inner.name.length;
    return { ok: true, cycled: true, from: inner.name, to: next, edits, caret: a >= inner.bodyS ? a + d : a };
  }
  const body = b > a ? src.slice(a, b).trim() : '';
  const lines = ['\\begin{block}{Title}', '  ' + (body || 'Content'), '\\end{block}'];
  const text = padLines(src, a, b, lines, eol);
  const k = text.indexOf('{Title}') + 1;
  return { ok: true, cycled: false, wrapped: !!body, edits: [{ s: a, e: b, t: text }], sel: { a: a + k, b: a + k + 5 } };
}

// ---- 2. Toggle Beamer List Overlay Spec ----------------------------------------------------------

const OVERLAY = '<+->';

export function toggleBeamerListOverlayEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const lists = scanBlocks(src, ['itemize', 'enumerate'], masked).filter((bl) => bl.s <= a && b <= bl.e);
  lists.sort((x, y) => (x.e - x.s) - (y.e - y.s));
  const list = lists[0];
  if (!list) {
    const text = b > a ? '' : '\\pause';
    if (b > a) return { ok: true, pause: true, edits: [{ s: b, e: b, t: '\\pause' }], caret: b + 6 };
    return { ok: true, pause: true, edits: [{ s: a, e: a, t: text }], caret: a + 6 };
  }
  if (list.optS >= 0) {
    const opts = splitOptions(list.opt);
    const hit = opts.findIndex((o) => o === OVERLAY);
    if (hit >= 0) {
      opts.splice(hit, 1);
      if (!opts.length) return { ok: true, pause: false, added: false, env: list.name, edits: [{ s: list.optS, e: list.optE, t: '' }], caret: a >= list.optE ? a - (list.optE - list.optS) : a };
      const t = '[' + opts.join(',') + ']';
      return { ok: true, pause: false, added: false, env: list.name, edits: [{ s: list.optS, e: list.optE, t }], caret: a };
    }
    const t = '[' + opts.concat([OVERLAY]).join(',') + ']';
    return { ok: true, pause: false, added: true, env: list.name, edits: [{ s: list.optS, e: list.optE, t }], caret: a };
  }
  return { ok: true, pause: false, added: true, env: list.name, edits: [{ s: list.beginNameEnd, e: list.beginNameEnd, t: '[' + OVERLAY + ']' }], caret: a >= list.beginNameEnd ? a + OVERLAY.length + 2 : a };
}

// ---- 3. Audit Beamer Frames & [fragile] (read-only) ----------------------------------------------

// Scan \begin{frame} / \end{frame} with nesting, reporting unbalanced and nested frames.
function scanFrames(src, masked) {
  const re = /\\(begin|end)\s*\{frame\}/g;
  const [bs] = bodyRange(src, masked);
  const stack = [];
  const frames = [];
  const problems = [];
  for (let m; (m = re.exec(masked));) {
    if (m.index < bs && /\\begin\{document\}/.test(masked) && m.index < bs) continue;
    if (m[1] === 'begin') {
      let k = m.index + m[0].length;
      while (masked[k] === ' ' || masked[k] === '\t') k++;
      let optS = -1, optE = -1;
      if (masked[k] === '[') {
        const c = bracketEnd(masked, k);
        if (c > 0) { optS = k; optE = c + 1; k = optE; }
      }
      while (masked[k] === ' ' || masked[k] === '\t') k++;
      let title = null;
      if (masked[k] === '{') {
        // balanced title
        let d = 0, j = k;
        for (; j < masked.length; j++) {
          if (masked[j] === '\\') { j++; continue; }
          if (masked[j] === '{') d++;
          else if (masked[j] === '}' && --d === 0) break;
        }
        title = src.slice(k + 1, j);
        k = j + 1;
      }
      if (stack.length) problems.push({ type: 'nested', pos: m.index });
      stack.push({ s: m.index, opt: optS >= 0 ? src.slice(optS + 1, optE - 1) : null, title, bodyS: k, depth: stack.length });
    } else {
      if (!stack.length) { problems.push({ type: 'stray-end', pos: m.index }); continue; }
      const open = stack.pop();
      frames.push({ ...open, bodyE: m.index, e: m.index + m[0].length });
    }
  }
  for (const open of stack) problems.push({ type: 'unclosed', pos: open.s });
  return { frames: frames.sort((x, y) => x.s - y.s), problems };
}

export function auditBeamerFramesAndFragile(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const { frames, problems } = scanFrames(src, masked);
  const rows = [];
  let fragile = 0, untitled = 0;
  const isBeamer = /\\documentclass\s*(\[[^\]]*\])?\s*\{beamer\}/.test(masked);

  for (const p of problems) {
    const line = lineOf(src, p.pos);
    const what = p.type === 'nested' ? 'Nested \\begin{frame} inside another frame'
      : p.type === 'stray-end' ? '\\end{frame} without a matching \\begin{frame}'
        : '\\begin{frame} without a matching \\end{frame}';
    rows.push({ title: 'WARN · Unbalanced or nested frame: ' + what, detail: 'line ' + line, pos: p.pos, line });
  }

  for (const fr of frames) {
    const line = lineOf(src, fr.s);
    const raw = src.slice(fr.bodyS, fr.bodyE);
    // verbatim-like content: look in the raw source, but skip commented-out lines' tails
    const uncommented = raw.split('\n').map((ln) => {
      for (let i = 0; i < ln.length; i++) {
        if (ln[i] === '\\') { i++; continue; }
        if (ln[i] === '%') return ln.slice(0, i);
      }
      return ln;
    }).join('\n');
    const verb = /\\begin\s*\{(verbatim\*?|Verbatim\*?|lstlisting|minted|alltt|pycode|pygmented)\}/.exec(uncommented) || /\\verb\*?[^A-Za-z\s]/.exec(uncommented) || /\\lstinline[^A-Za-z\s]/.exec(uncommented);
    const opts = fr.opt ? splitOptions(fr.opt) : [];
    const hasFragile = opts.some((o) => o === 'fragile' || /^fragile\s*=/.test(o));
    if (verb && !hasFragile) {
      fragile++;
      rows.push({
        title: 'WARN · Frame with verbatim content but no [fragile]',
        detail: 'line ' + line + ' · contains ' + verb[0].replace(/\s+/g, '') + '; add [fragile] to \\begin{frame}',
        pos: fr.s,
        line,
      });
    }
    const hasTitle = (fr.title != null && fr.title.trim() !== '') || /\\frametitle\s*(<[^>]*>)?\s*(\[[^\]]*\])?\s*\{[^}]*\S[^}]*\}/.test(masked.slice(fr.bodyS, fr.bodyE));
    if (!hasTitle) {
      untitled++;
      rows.push({
        title: 'WARN · Frame without a title',
        detail: 'line ' + line + ' · add \\frametitle{...} or \\begin{frame}{...}',
        pos: fr.s,
        line,
      });
    }
  }

  if (!frames.length && !problems.length && !isBeamer) {
    rows.push({ title: 'PASS · No Beamer frames in this document', detail: 'Nothing to check: no \\begin{frame} found.', pos: 0, line: 1 });
  }
  rows.sort((x, y) => x.pos - y.pos);
  const issues = problems.length + fragile + untitled;
  if (!rows.length) {
    rows.push({
      title: 'PASS · Beamer frames & [fragile] look clean',
      detail: 'Checked ' + frames.length + ' frame' + (frames.length === 1 ? '' : 's') + ': titles present, verbatim content marked [fragile], frames balanced.',
      pos: frames[0] ? frames[0].s : 0,
      line: frames[0] ? lineOf(src, frames[0].s) : 1,
    });
  }
  return { frames: frames.length, fragile, untitled, unbalanced: problems.length, issues, rows };
}

export function openBeamerFramesAudit(app, f) {
  if (!app || !app.files || !app.files.size) {
    if (app && app.toast) app.toast('Open a document first.');
    return false;
  }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditBeamerFramesAndFragile(src);
  const summary = 'Beamer frame audit: ' + r.issues + ' issue' + (r.issues === 1 ? '' : 's') + ' (' + r.fragile + ' missing [fragile], '
    + r.untitled + ' untitled, ' + r.unbalanced + ' unbalanced or nested) in ' + r.frames + ' frame' + (r.frames === 1 ? '' : 's');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-slides64-audit', 'Audit Beamer Frames & [fragile]', summary, rows, 'Beamer frame audit complete.');
}
