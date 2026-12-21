// Power-user UI/UX wave 23: Structural Jumps & Submission Hygiene.
// 1. Jump to Preamble (opens source at end of preamble, records jumpHistory so Ctrl+Alt+Left returns)
// 2. Jump to Document Body (just after \begin{document}, records jumpHistory)
// 3. Jump to Bibliography (\bibliography, \printbibliography, or \begin{thebibliography}, records jumpHistory)
// 4. Insert or Jump to Abstract & Keywords (jumps if present, else inserts after \maketitle or \begin{document})
// 5. Normalize Blank Lines & Trailing Whitespace (strips trailing spaces/tabs, collapses 3+ newlines
//    to a single blank line, strictly preserving verbatim/verbatim*/lstlisting/minted/Verbatim)

import { maskIgnored } from './refinspector.js';
import { scanEnvironments } from '../mathdelims.js';
import { preambleEnd, eolOf } from '../preamble.js';

const PROTECTED_ENVS = new Set(['verbatim', 'verbatim*', 'lstlisting', 'minted', 'Verbatim']);

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function activeCursor(app, at) {
  const act = typeof document !== 'undefined' ? document.activeElement : null;
  if (act && act.closest && act.closest('#srcpane') && app.cm) {
    const doc = app.cm.getDoc();
    const f = app.srcFile || app.main;
    const from = doc.indexFromPos(doc.getCursor('from'));
    const to = doc.indexFromPos(doc.getCursor('to'));
    return { f, a: Math.min(from, to), b: Math.max(from, to), fromSource: true };
  }
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (c && !c.ghost && c.f != null) {
    return { f: c.f, a: c.a, b: c.b, fromSource: false };
  }
  const f = app.cur || app.main;
  if (f && app.files && app.files.get(f) != null) {
    return { f, a: 0, b: 0, fromSource: false, noCaret: true };
  }
  return null;
}

function recordBefore(app, cur) {
  if (!app.jumpHistory || !cur || cur.noCaret) return;
  app.jumpHistory.record({
    f: cur.f,
    p: cur.a,
    selA: cur.b > cur.a ? cur.a : undefined,
    selB: cur.b > cur.a ? cur.b : undefined,
  });
}

function commitEdits(app, cur, edits, caretPos, kind) {
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t))
    .map((e) => ({ f: e.f || cur.f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const next = { f: cur.f, p: caretPos, bias: 1 };
  app.closeGroup();
  app.commit(list, cur.fromSource ? null : next, kind);
  app.closeGroup();
  if (cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const clamped = Math.max(0, Math.min(caretPos, doc.getValue().length));
    doc.setCursor(doc.posFromIndex(clamped));
    app.cm.focus();
  }
  return true;
}

function hasPageBlockAt(app, f, pos) {
  if (!app.renderer || !app.renderer.blocks) return false;
  return app.renderer.blocks.some((B) => B.f === f && B.s <= pos && pos <= B.e);
}

async function jumpToOffset(app, cur, f, pos, { preferSource = false } = {}) {
  recordBefore(app, cur);
  if (preferSource || cur.fromSource || !hasPageBlockAt(app, f, pos)) {
    if (app.reveal) {
      await app.reveal(f, pos, true);
      return true;
    }
  }
  if (app.root) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p: pos, bias: 1 }, true);
  if (app.goTo) app.goTo(f, pos);
  if (app.scrollToCaret) app.scrollToCaret();
  return true;
}

export async function jumpToPreamble(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) return false;
  const rawSrc = app.src(cur.f);
  if (typeof rawSrc !== 'string') return false;
  const pe = preambleEnd(rawSrc);
  if (pe < 0) {
    toast(app, 'No \\begin{document} preamble found in this file.');
    return false;
  }
  // Land at the end of the preamble (just before \begin{document}, trimming trailing blank lines)
  let target = pe;
  while (target > 0 && (rawSrc[target - 1] === '\n' || rawSrc[target - 1] === '\r' || rawSrc[target - 1] === ' ' || rawSrc[target - 1] === '\t')) {
    target--;
  }
  await jumpToOffset(app, cur, cur.f, target, { preferSource: true });
  toast(app, 'Jumped to preamble');
  return true;
}

export async function jumpToDocumentBody(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) return false;
  const rawSrc = app.src(cur.f);
  if (typeof rawSrc !== 'string') return false;
  const masked = maskIgnored(rawSrc);
  const m = /\\begin\s*\{document\}/.exec(masked);
  if (!m) {
    toast(app, 'No \\begin{document} found in this file.');
    return false;
  }
  let target = m.index + m[0].length;
  while (target < rawSrc.length && (rawSrc[target] === '\r' || rawSrc[target] === '\n' || rawSrc[target] === ' ' || rawSrc[target] === '\t')) {
    target++;
  }
  await jumpToOffset(app, cur, cur.f, target);
  toast(app, 'Jumped to document body');
  return true;
}

export async function jumpToBibliography(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) return false;
  const rawSrc = app.src(cur.f);
  if (typeof rawSrc !== 'string') return false;
  const masked = maskIgnored(rawSrc);
  const m = /\\bibliography\s*\{|\\printbibliography(?![A-Za-z@])|\\begin\s*\{thebibliography\}/.exec(masked);
  if (!m) {
    toast(app, 'No bibliography found in this file.');
    return false;
  }
  await jumpToOffset(app, cur, cur.f, m.index);
  toast(app, 'Jumped to bibliography');
  return true;
}

export async function insertOrJumpAbstract(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) return false;
  const rawSrc = app.src(cur.f);
  if (typeof rawSrc !== 'string') return false;
  const masked = maskIgnored(rawSrc);
  const envs = scanEnvironments(masked);
  const absEnv = envs.find((e) => e.name === 'abstract');

  if (absEnv) {
    let target = absEnv.beginEnd;
    while (target < absEnv.endStart && (rawSrc[target] === '\r' || rawSrc[target] === '\n' || rawSrc[target] === ' ' || rawSrc[target] === '\t')) {
      target++;
    }
    if (target >= absEnv.endStart) target = absEnv.beginEnd;
    await jumpToOffset(app, cur, cur.f, target);
    toast(app, 'Jumped to abstract');
    return true;
  }

  const eol = eolOf(rawSrc);
  const docBegin = /\\begin\s*\{document\}/.exec(masked);
  const bodyStart = docBegin ? docBegin.index + docBegin[0].length : 0;
  const mkRe = /\\maketitle(?![A-Za-z@])/g;
  mkRe.lastIndex = bodyStart;
  const mkMatch = mkRe.exec(masked);
  const anchor = mkMatch ? mkMatch.index + mkMatch[0].length : bodyStart;

  const head = eol + eol + '\\begin{abstract}' + eol;
  const tail = eol + '\\end{abstract}' + eol + '% \\noindent\\textbf{Keywords:} ...' + eol;
  const block = head + tail;
  const caretPos = anchor + head.length;

  const ok = commitEdits(app, cur, [{ f: cur.f, s: anchor, e: anchor, t: block }], caretPos, 'insert-abstract');
  if (ok) toast(app, 'Inserted abstract and keywords');
  return ok;
}

function isEscaped(src, idx) {
  let bs = 0;
  for (let i = idx - 1; i >= 0 && src[i] === '\\'; i--) bs++;
  return (bs & 1) === 1;
}

// Find byte ranges of protected verbatim-like environments (ignoring % comments when locating \begin).
function findProtectedRanges(src) {
  const ranges = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    if (ch === '%' && !isEscaped(src, i)) {
      while (i < n && src[i] !== '\n') i++;
      continue;
    }
    if (ch === '\\' && !isEscaped(src, i) && src.startsWith('\\begin{', i)) {
      const close = src.indexOf('}', i + 7);
      if (close > i + 7) {
        const env = src.slice(i + 7, close).trim();
        if (PROTECTED_ENVS.has(env)) {
          const endTag = '\\end{' + env + '}';
          const endIdx = src.indexOf(endTag, close + 1);
          const stop = endIdx >= 0 ? endIdx + endTag.length : n;
          ranges.push({ s: i, e: stop });
          i = stop;
          continue;
        }
      }
    }
    i++;
  }
  return ranges;
}

function normalizeLines(lines) {
  let linesCleaned = 0;
  const out = [];
  let emptyRun = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const hasCR = line.endsWith('\r');
    const core = hasCR ? line.slice(0, -1) : line;
    const trimmed = core.replace(/[ \t]+$/, '');
    if (trimmed.length !== core.length) linesCleaned++;
    if (trimmed.length === 0) {
      emptyRun++;
      if (emptyRun <= 1) {
        out.push(hasCR ? '\r' : '');
      } else {
        linesCleaned++;
      }
    } else {
      emptyRun = 0;
      out.push(hasCR ? trimmed + '\r' : trimmed);
    }
  }
  return { lines: out, linesCleaned };
}

export function normalizeWhitespaceText(src) {
  const ranges = findProtectedRanges(src);
  const allLines = src.split('\n');
  if (!ranges.length) {
    const res = normalizeLines(allLines);
    return { text: res.lines.join('\n'), linesCleaned: res.linesCleaned };
  }

  // Mark line indices covered by any protected environment
  const protectedLine = new Uint8Array(allLines.length);
  let pos = 0;
  for (let li = 0; li < allLines.length; li++) {
    const ls = pos;
    const le = pos + allLines[li].length;
    for (const r of ranges) {
      if (le >= r.s && ls < r.e) {
        protectedLine[li] = 1;
        break;
      }
    }
    pos = le + 1; // +1 for '\n'
  }

  let linesCleaned = 0;
  const out = [];
  let emptyRun = 0;
  for (let li = 0; li < allLines.length; li++) {
    const line = allLines[li];
    if (protectedLine[li]) {
      emptyRun = 0;
      out.push(line);
      continue;
    }
    const hasCR = line.endsWith('\r');
    const core = hasCR ? line.slice(0, -1) : line;
    const trimmed = core.replace(/[ \t]+$/, '');
    if (trimmed.length !== core.length) linesCleaned++;
    if (trimmed.length === 0) {
      emptyRun++;
      if (emptyRun <= 1) {
        out.push(hasCR ? '\r' : '');
      } else {
        linesCleaned++;
      }
    } else {
      emptyRun = 0;
      out.push(hasCR ? trimmed + '\r' : trimmed);
    }
  }
  return { text: out.join('\n'), linesCleaned };
}

export function normalizeWhitespace(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) return false;
  const rawSrc = app.src(cur.f);
  if (typeof rawSrc !== 'string') return false;

  const { text: nextText, linesCleaned } = normalizeWhitespaceText(rawSrc);
  if (nextText === rawSrc) {
    toast(app, 'Already clean — no trailing whitespace or extra blank lines.');
    return false;
  }

  // Compute minimal [s, e) diff range for a clean single Undo step
  let s = 0;
  const minLen = Math.min(rawSrc.length, nextText.length);
  while (s < minLen && rawSrc[s] === nextText[s]) s++;
  let eOld = rawSrc.length;
  let eNew = nextText.length;
  while (eOld > s && eNew > s && rawSrc[eOld - 1] === nextText[eNew - 1]) {
    eOld--;
    eNew--;
  }

  const nextPos = Math.max(0, Math.min(cur.a, nextText.length));
  const ok = commitEdits(
    app,
    cur,
    [{ f: cur.f, s, e: eOld, t: nextText.slice(s, eNew) }],
    nextPos,
    'normalize-whitespace'
  );
  if (ok) {
    toast(app, 'Cleaned ' + linesCleaned + ' line' + (linesCleaned === 1 ? '' : 's') + ' (trailing whitespace & blank lines).');
  }
  return ok;
}
