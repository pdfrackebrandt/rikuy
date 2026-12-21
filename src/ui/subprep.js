// Power-user UI/UX wave 25: Manuscript Submission Modes & Layout.
//   - Toggle Blind / Anonymized Submission Mode (balanced multi-line braces, byte-for-byte restore)
//   - Toggle \documentclass draft Option
//   - Insert Side-by-Side minipage Layout
//   - Convert Enclosing Figure to Side-by-Side subfigures (+ auto \usepackage{subcaption})

import { preambleEnd, groupEnd, stripComments, eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';

const BLIND_PREFIX = '% [rikuy-blind] ';
const BLIND_ANON_MARKER = '% [rikuy-blind-anon]';
const BLIND_ANON_LINE = '\\author{Anonymous Author(s)} % [rikuy-blind-anon]';
const DOC_BEGIN = '\\begin{document}';

// ---- 2a. Toggle Blind / Anonymized Submission Mode ---------------------------------------------

export function isBlinded(src) {
  if (!src) return false;
  return src.includes(BLIND_PREFIX) || src.includes(BLIND_ANON_MARKER);
}

function lineOffsets(src) {
  const lines = [];
  let pos = 0;
  while (pos <= src.length) {
    const nl = src.indexOf('\n', pos);
    if (nl < 0) {
      lines.push({ start: pos, end: src.length, nlEnd: src.length });
      break;
    }
    const cr = nl > pos && src[nl - 1] === '\r' ? nl - 1 : nl;
    lines.push({ start: pos, end: cr, nlEnd: nl + 1 });
    pos = nl + 1;
    if (pos === src.length) {
      lines.push({ start: pos, end: pos, nlEnd: pos });
      break;
    }
  }
  return lines;
}

function lineIndexAt(lines, offset) {
  let lo = 0, hi = lines.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (offset < lines[mid].start) hi = mid - 1;
    else if (offset >= lines[mid].nlEnd && mid < lines.length - 1) lo = mid + 1;
    else return mid;
  }
  return Math.max(0, Math.min(lines.length - 1, lo));
}

function blindSearchLimit(src, masked) {
  const mt = masked.search(/\\maketitle(?![A-Za-z@])/);
  if (mt >= 0) return mt;
  const pEnd = preambleEnd(src);
  if (pEnd >= 0) {
    const afterDoc = pEnd + DOC_BEGIN.length;
    const stopRe = /\\(?:section|chapter|part)\*?(?![A-Za-z@])|\\begin\{abstract\}/g;
    stopRe.lastIndex = afterDoc;
    const m = stopRe.exec(masked);
    return m ? m.index : src.length;
  }
  return src.length;
}

function skipWs(s, i) {
  while (i < s.length && (s[i] === ' ' || s[i] === '\t' || s[i] === '\r' || s[i] === '\n')) i++;
  return i;
}

export function toggleBlindModeEdit(src) {
  if (!src) return null;
  const eol = eolOf(src);

  // Restore exact original source if already blinded
  if (isBlinded(src)) {
    const parts = src.split(/\r?\n/);
    const out = [];
    for (const line of parts) {
      if (line.includes(BLIND_ANON_MARKER) && /^\s*\\author\{Anonymous Author\(s\)\}\s*%\s*\[rikuy-blind-anon\]\s*$/.test(line)) {
        continue;
      }
      if (line.startsWith(BLIND_PREFIX)) {
        out.push(line.slice(BLIND_PREFIX.length));
      } else {
        out.push(line);
      }
    }
    const next = out.join(eol);
    if (next === src) return null;
    return { edit: { s: 0, e: src.length, t: next }, enabled: false };
  }

  // Enable blind mode
  const masked = maskIgnoredExtended(src);
  const limit = blindSearchLimit(src, masked);
  const region = masked.slice(0, limit);
  const lines = lineOffsets(src);

  const cmdRe = /\\(author|affil|institute|email|thanks)(?![A-Za-z@])/g;
  const affectedLines = new Set();
  let lastAuthorLine = -1;
  let lastAffectedLine = -1;

  for (let m; (m = cmdRe.exec(region));) {
    const cmd = m[1];
    const startOff = m.index;
    let p = m.index + m[0].length;
    // Skip optional [...] arguments (e.g., \affil[1]{...})
    while (true) {
      p = skipWs(masked, p);
      if (p < masked.length && masked[p] === '[') {
        const endOpt = groupEnd(masked, p, 20000);
        if (endOpt < 0) break;
        p = endOpt;
      } else {
        break;
      }
    }
    p = skipWs(masked, p);
    let endOff = p;
    if (p < masked.length && masked[p] === '{') {
      const endGrp = groupEnd(masked, p, 40000);
      if (endGrp > p) endOff = endGrp;
    } else {
      continue;
    }

    const lStart = lineIndexAt(lines, startOff);
    const lEnd = lineIndexAt(lines, Math.max(startOff, endOff - 1));
    for (let li = lStart; li <= lEnd; li++) {
      affectedLines.add(li);
      if (li > lastAffectedLine) lastAffectedLine = li;
    }
    if (cmd === 'author' && lEnd > lastAuthorLine) {
      lastAuthorLine = lEnd;
    }
    // Advance past the balanced block so nested \thanks inside \author doesn't double-process
    if (endOff > cmdRe.lastIndex) cmdRe.lastIndex = endOff;
  }

  if (!affectedLines.size) return { noMatch: true };

  const insertAfterLine = lastAuthorLine >= 0 ? lastAuthorLine : lastAffectedLine;
  const rawLines = src.split(/\r?\n/);
  const out = [];
  for (let i = 0; i < rawLines.length; i++) {
    if (affectedLines.has(i)) {
      out.push(BLIND_PREFIX + rawLines[i]);
    } else {
      out.push(rawLines[i]);
    }
    if (i === insertAfterLine) {
      out.push(BLIND_ANON_LINE);
    }
  }
  const next = out.join(eol);
  return { edit: { s: 0, e: src.length, t: next }, enabled: true };
}

// ---- 2b. Toggle \documentclass draft Option ----------------------------------------------------

export function toggleDocumentclassDraftEdit(src) {
  if (!src) return null;
  const cleaned = stripComments(src);
  const m = /\\documentclass(?![A-Za-z@])/.exec(cleaned);
  if (!m) return null;

  let p = m.index + m[0].length;
  while (p < cleaned.length && /[ \t]/.test(cleaned[p])) p++;

  if (cleaned[p] === '[') {
    const closeIdx = groupEnd(cleaned, p, 4000);
    if (closeIdx < 0) return null;
    const rawOpts = src.slice(p + 1, closeIdx - 1);
    const tokens = rawOpts
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);
    const hasDraft = tokens.some((t) => t === 'draft');
    if (hasDraft) {
      const remaining = tokens.filter((t) => t !== 'draft');
      const replacement = remaining.length ? '[' + remaining.join(',') + ']' : '';
      return { edit: { s: p, e: closeIdx, t: replacement }, enabled: false };
    }
    const nextTokens = [...tokens, 'draft'];
    return { edit: { s: p, e: closeIdx, t: '[' + nextTokens.join(',') + ']' }, enabled: true };
  }

  // No [...] options yet: insert [draft] right after \documentclass
  const insertAt = m.index + m[0].length;
  return { edit: { s: insertAt, e: insertAt, t: '[draft]' }, enabled: true };
}

// ---- 2c. Insert Side-by-Side minipage Layout ---------------------------------------------------

export function buildMinipageBlock(selectedText, eol = '\n') {
  const leftBody = selectedText && selectedText.trim()
    ? selectedText
        .split(/\r?\n/)
        .map((line) => (line.trim() ? '  ' + line : ''))
        .join(eol)
    : '  % Left column';
  return [
    '\\begin{minipage}[t]{0.48\\textwidth}',
    leftBody,
    '\\end{minipage}\\hfill',
    '\\begin{minipage}[t]{0.48\\textwidth}',
    '  % Right column',
    '\\end{minipage}',
  ].join(eol);
}

// ---- 2d. Convert Enclosing Figure to Side-by-Side subfigures -----------------------------------

export function findEnclosingFigure(src, pos) {
  if (!src) return null;
  const masked = maskIgnoredExtended(src);
  const re = /\\begin\{(figure\*?)\}(?:\[[^\]]*\])?[\s\S]*?\\end\{\1\}/g;
  for (let m; (m = re.exec(masked));) {
    const s = m.index;
    const e = s + m[0].length;
    if (pos >= s && pos <= e) {
      return { env: m[1], s, e, raw: src.slice(s, e), masked: m[0] };
    }
  }
  return null;
}

export function convertFigureToSubfiguresEdit(src, pos) {
  const fig = findEnclosingFigure(src, pos);
  if (!fig) return { error: 'no-figure' };
  if (/\\begin\{subfigure\}/.test(fig.masked)) {
    return { error: 'already-subfigure' };
  }

  const eol = eolOf(src);
  const gfxRe = /\\includegraphics\s*(?:\[[^\]]*\]\s*)?\{[^{}]+\}/g;
  const graphics = [];
  for (let m; (m = gfxRe.exec(fig.masked));) {
    graphics.push({
      s: m.index,
      e: m.index + m[0].length,
      text: fig.raw.slice(m.index, m.index + m[0].length),
    });
  }

  // Determine indentation of existing graphics (or default 2 spaces)
  let indent = '  ';
  if (graphics.length) {
    const lineStart = fig.raw.lastIndexOf('\n', graphics[0].s - 1) + 1;
    const mInd = /^([ \t]*)/.exec(fig.raw.slice(lineStart, graphics[0].s));
    if (mInd) indent = mInd[1];
  }

  const letter = (i) => String.fromCharCode(65 + (i % 26));
  const subLabel = (i) => 'fig:sub-' + String.fromCharCode(97 + (i % 26));

  const panelBlock = (gfxLine, widthStr, idx) => [
    indent + '\\begin{subfigure}[b]{' + widthStr + '}',
    indent + '  \\centering',
    indent + '  ' + gfxLine,
    indent + '  \\caption{Subfigure ' + letter(idx) + '}',
    indent + '  \\label{' + subLabel(idx) + '}',
    indent + '\\end{subfigure}',
  ].join(eol);

  let panels;
  let panelCount;
  if (graphics.length >= 2) {
    panelCount = graphics.length;
    const w = panelCount === 2
      ? '0.48\\textwidth'
      : panelCount === 3
        ? '0.32\\textwidth'
        : (Math.floor(96 / panelCount) / 100).toFixed(2) + '\\textwidth';
    panels = graphics
      .map((g, i) => panelBlock(g.text.trim(), w, i))
      .join('\\hfill' + eol);
  } else if (graphics.length === 1) {
    panelCount = 2;
    panels = [
      panelBlock(graphics[0].text.trim(), '0.48\\textwidth', 0),
      panelBlock('% \\includegraphics[width=\\linewidth]{second-image}', '0.48\\textwidth', 1),
    ].join('\\hfill' + eol);
  } else {
    panelCount = 2;
    panels = [
      panelBlock('% \\includegraphics[width=\\linewidth]{first-image}', '0.48\\textwidth', 0),
      panelBlock('% \\includegraphics[width=\\linewidth]{second-image}', '0.48\\textwidth', 1),
    ].join('\\hfill' + eol);
  }

  let newFig;
  if (graphics.length >= 1) {
    const first = graphics[0];
    const last = graphics[graphics.length - 1];
    const ls = fig.raw.lastIndexOf('\n', first.s - 1) + 1;
    const before = fig.raw.slice(0, ls);
    const after = fig.raw.slice(last.e);
    newFig = before + panels + after;
  } else {
    const anchorRe = /\\caption\b|\\label\b|\\end\{figure\*?\}/;
    const am = anchorRe.exec(fig.masked);
    const ins = am ? fig.raw.lastIndexOf('\n', am.index - 1) + 1 : fig.raw.length;
    newFig = fig.raw.slice(0, ins) + panels + eol + fig.raw.slice(ins);
  }

  return {
    edit: { s: fig.s, e: fig.e, t: newFig },
    panelCount,
  };
}
