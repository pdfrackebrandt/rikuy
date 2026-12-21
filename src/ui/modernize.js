// Power-user UI/UX wave 24: Journal-Ready LaTeX Modernizers.
//   - Convert eqnarray to align (Document) + normalize &=& / &\le& + auto \usepackage{amsmath}
//   - Wrap Bare URLs in \url{...} (Document) + auto \usepackage{hyperref} (if neither hyperref nor url)
//   - Sort Preamble Packages (Safe Order): alphabetical with hyperref/bookmark/cleveref/glossaries pinned at end

import { preambleEnd, hasPackage, usePackage, packages, stripComments, eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';

// ---- 3a. Convert eqnarray to align -------------------------------------------------------------

function normalizeEqnarrayBody(body) {
  // Split into lines so we never touch comments on a line
  return body
    .split('\n')
    .map((line) => {
      // Find first unescaped %
      let commentAt = -1;
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '\\') { i++; continue; }
        if (line[i] === '%') { commentAt = i; break; }
      }
      const code = commentAt >= 0 ? line.slice(0, commentAt) : line;
      const tail = commentAt >= 0 ? line.slice(commentAt) : '';
      // Replace 3-column eqnarray patterns: & = & , &=& , &\le& , & \approx & , etc.
      const fixed = code.replace(
        /([ \t]*)(?<!\\)&[ \t]*(=|<|>|:=|!=|\\[A-Za-z]+)[ \t]*&([ \t]*)/g,
        (_m, pre, op, post) => {
          const left = pre.length ? pre : ' ';
          const right = post.length ? post : ' ';
          return left + '&' + op + right;
        }
      );
      return fixed + tail;
    })
    .join('\n');
}

export function eqnarrayToAlignEdits(src) {
  const masked = maskIgnoredExtended(src);
  const re = /\\begin\{(eqnarray\*?)\}([\s\S]*?)\\end\{\1\}/g;
  const edits = [];
  let count = 0;
  let m;
  while ((m = re.exec(masked)) !== null) {
    const env = m[1];
    const target = env.endsWith('*') ? 'align*' : 'align';
    const fullStart = m.index;
    const fullEnd = m.index + m[0].length;
    const beginLen = ('\\begin{' + env + '}').length;
    const endLen = ('\\end{' + env + '}').length;
    const rawBody = src.slice(fullStart + beginLen, fullEnd - endLen);
    const fixedBody = normalizeEqnarrayBody(rawBody);
    const replacement = '\\begin{' + target + '}' + fixedBody + '\\end{' + target + '}';
    edits.push({ s: fullStart, e: fullEnd, t: replacement });
    count++;
  }
  return { edits, count };
}

// ---- 3b. Wrap Bare URLs in \url{...} ----------------------------------------------------------

function skipBalanced(s, i, openCh, closeCh) {
  if (s[i] !== openCh) return -1;
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === openCh) d++;
    else if (s[k] === closeCh && --d === 0) return k + 1;
  }
  return -1;
}

function trimUrlTrailing(url) {
  let u = url;
  while (u.length > 0) {
    const last = u[u.length - 1];
    if (/[.,;:!?'"]/.test(last)) {
      u = u.slice(0, -1);
      continue;
    }
    if (last === ')') {
      const opens = (u.match(/\(/g) || []).length;
      const closes = (u.match(/\)/g) || []).length;
      if (closes > opens) {
        u = u.slice(0, -1);
        continue;
      }
    }
    if (last === ']') {
      const opens = (u.match(/\[/g) || []).length;
      const closes = (u.match(/\]/g) || []).length;
      if (closes > opens) {
        u = u.slice(0, -1);
        continue;
      }
    }
    break;
  }
  return u;
}

export function wrapBareUrlEdits(src) {
  const masked = maskIgnoredExtended(src);
  const preEnd = preambleEnd(src);
  let bodyStart = 0;
  if (preEnd >= 0) {
    const bm = /\\begin\{document\}/.exec(masked.slice(preEnd));
    bodyStart = bm ? preEnd + bm.index + bm[0].length : preEnd;
  }
  const endDoc = masked.indexOf('\\end{document}', bodyStart);
  const bodyEnd = endDoc >= 0 ? endDoc : masked.length;

  // Blank out existing \url{...}, \href{...}, \nolinkurl{...}, \path{...} arguments in body
  const chars = [...masked];
  const blank = (from, to) => {
    for (let i = from; i < to; i++) {
      if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
    }
  };
  const cmdRe = /\\(url|href|nolinkurl|path)(?![A-Za-z@])/g;
  cmdRe.lastIndex = bodyStart;
  let cm;
  while ((cm = cmdRe.exec(masked)) !== null && cm.index < bodyEnd) {
    let i = cm.index + cm[0].length;
    while (i < bodyEnd && /\s/.test(masked[i])) i++;
    // Optional [...] arg (e.g. \href[...]{...}{...})
    if (masked[i] === '[') {
      const next = skipBalanced(masked, i, '[', ']');
      if (next > 0) {
        i = next;
        while (i < bodyEnd && /\s/.test(masked[i])) i++;
      }
    }
    if (masked[i] === '{') {
      const next = skipBalanced(masked, i, '{', '}');
      if (next > 0) {
        blank(cm.index, next);
        cmdRe.lastIndex = next;
      }
    }
  }

  const scan = chars.join('');
  const urlRe = /https?:\/\/[^\s<>"{}|\\^`]+/g;
  urlRe.lastIndex = bodyStart;
  const edits = [];
  let um;
  while ((um = urlRe.exec(scan)) !== null && um.index < bodyEnd) {
    const raw = um[0];
    const trimmed = trimUrlTrailing(raw);
    if (!/^https?:\/\/\S+/.test(trimmed)) continue;
    edits.push({ s: um.index, e: um.index + trimmed.length, t: '\\url{' + trimmed + '}' });
  }
  return { edits, count: edits.length };
}

// ---- 3c. Sort Preamble Packages (Safe Order) ---------------------------------------------------

const PINNED_ORDER = ['hyperref', 'bookmark', 'cleveref', 'glossaries', 'glossaries-extra'];

function packageSortKey(names) {
  let pinRank = -1;
  for (const n of names) {
    const idx = PINNED_ORDER.indexOf(n);
    if (idx > pinRank) pinRank = idx;
  }
  const primary = (names[0] || '').toLowerCase();
  return { pinRank, primary, exact: names[0] || '' };
}

export function sortPreamblePackagesEdits(src) {
  const end = preambleEnd(src);
  if (end < 0) return { edits: [], count: 0, alreadySorted: false, noPreamble: true };

  const pre = src.slice(0, end);
  const pkgs = packages(src, end).filter((p) => p.cmd === 'usepackage');
  if (pkgs.length < 2) return { edits: [], count: pkgs.length, alreadySorted: true, noPreamble: false };

  // Build line index table for the preamble
  const lines = [];
  let pos = 0;
  while (pos < pre.length) {
    const nl = pre.indexOf('\n', pos);
    const lineEnd = nl < 0 ? pre.length : nl + 1;
    lines.push({ start: pos, end: lineEnd, text: pre.slice(pos, lineEnd) });
    pos = lineEnd;
  }

  const lineIndexAt = (offset) => {
    for (let i = 0; i < lines.length; i++) {
      if (offset >= lines[i].start && offset < lines[i].end) return i;
    }
    return lines.length - 1;
  };

  const isCommentOnlyLine = (text) => /^[ \t]*%/.test(text);

  // Only include \usepackage items that stand on their own line(s) (not sharing a line with non-package code)
  const items = [];
  const usedLines = new Set();
  for (const p of pkgs) {
    const startLine = lineIndexAt(p.s);
    const endLine = lineIndexAt(Math.max(p.s, p.e - 1));
    // Verify nothing non-whitespace precedes \usepackage on startLine and only optional comment follows on endLine
    const before = pre.slice(lines[startLine].start, p.s);
    const after = stripComments(pre.slice(p.e, lines[endLine].end));
    if (/\S/.test(before) || /\S/.test(after)) continue;

    // Attach immediately preceding contiguous comment-only lines (without crossing blank lines or another item)
    let firstLine = startLine;
    while (firstLine > 0 && !usedLines.has(firstLine - 1) && isCommentOnlyLine(lines[firstLine - 1].text)) {
      firstLine--;
    }
    // Don't steal a comment directly on line 0 before \documentclass
    if (firstLine === 0 && startLine > 0 && /\\documentclass/.test(lines[0].text)) firstLine = startLine;

    for (let l = firstLine; l <= endLine; l++) usedLines.add(l);
    const s = lines[firstLine].start;
    const e = lines[endLine].end;
    const names = p.names.map((n) => n.name);
    items.push({
      s,
      e,
      text: pre.slice(s, e),
      names,
      key: packageSortKey(names),
      idx: items.length,
    });
  }

  if (items.length < 2) return { edits: [], count: items.length, alreadySorted: true, noPreamble: false };

  const sorted = items.slice().sort((a, b) => {
    const aPinned = a.key.pinRank >= 0 ? 1 : 0;
    const bPinned = b.key.pinRank >= 0 ? 1 : 0;
    if (aPinned !== bPinned) return aPinned - bPinned;
    if (aPinned && bPinned && a.key.pinRank !== b.key.pinRank) return a.key.pinRank - b.key.pinRank;
    if (a.key.primary < b.key.primary) return -1;
    if (a.key.primary > b.key.primary) return 1;
    if (a.key.exact < b.key.exact) return -1;
    if (a.key.exact > b.key.exact) return 1;
    return a.idx - b.idx;
  });

  const alreadySorted = sorted.every((it, i) => it.idx === i);
  if (alreadySorted) return { edits: [], count: items.length, alreadySorted: true, noPreamble: false };

  const eol = eolOf(src);
  const ensureEol = (t) => (t.endsWith('\n') ? t : t + eol);

  // Place sorted item i into original slot i so all non-\usepackage preamble lines stay untouched
  const edits = [];
  for (let i = 0; i < items.length; i++) {
    const slot = items[i];
    const nextText = slot.text.endsWith('\n') ? ensureEol(sorted[i].text) : sorted[i].text.replace(/\r?\n$/, '');
    if (nextText !== slot.text) {
      edits.push({ s: slot.s, e: slot.e, t: nextText });
    }
  }
  return { edits, count: items.length, alreadySorted: false, noPreamble: false };
}

export { hasPackage, usePackage, preambleEnd };
