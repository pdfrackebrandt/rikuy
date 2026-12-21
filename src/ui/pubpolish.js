// Power-user UI/UX wave 34: Document Structure & Publishing Polish (Tell Me only).
//   - Split Selection into Side-by-Side minipages
//   - Strip LaTeX Comments (arXiv / Camera-Ready Clean)
//   - Insert Acknowledgments / Funding / Ethics Block

import { maskIgnored } from './refinspector.js';
import { scanEnvironments } from '../mathdelims.js';

const VERBATIM_ENVS = new Set(['verbatim', 'verbatim*', 'lstlisting', 'minted', 'Verbatim', 'comment']);

// 1. Split Selection into Side-by-Side minipages
export function wrapSelectionInMinipagesEdit(src, a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  let left = '% Left column content';
  let right = '% Right column content';
  let focusRight = false;

  if (hi > lo) {
    const sel = src.slice(lo, hi);
    const blank = /\r?\n[ \t]*\r?\n/.exec(sel);
    if (blank) {
      left = sel.slice(0, blank.index).trim() || '% Left column content';
      right = sel.slice(blank.index + blank[0].length).trim() || '% Right column content';
    } else {
      left = sel.trim() || '% Left column content';
      focusRight = true;
    }
  }

  const leftHead = '\\begin{minipage}[t]{0.48\\textwidth}\n';
  const mid = '\n\\end{minipage}\\hfill\n\\begin{minipage}[t]{0.48\\textwidth}\n';
  const tail = '\n\\end{minipage}';
  const text = leftHead + left + mid + right + tail;

  const caret = focusRight
    ? lo + leftHead.length + left.length + mid.length
    : lo + leftHead.length;

  return {
    edits: [{ s: lo, e: hi, t: text }],
    caret,
    hadSelection: hi > lo,
  };
}

// 2. Strip LaTeX Comments (arXiv / Camera-Ready Clean)
export function stripAllCommentsEdit(src, a, b) {
  const hasSel = b > a;
  const from = hasSel ? Math.min(a, b) : 0;
  const to = hasSel ? Math.max(a, b) : src.length;

  // Locate verbatim-like environments in full src so we never strip inside them
  const verbRanges = scanEnvironments(src)
    .filter((e) => VERBATIM_ENVS.has(e.name))
    .map((e) => ({ s: e.beginStart, e: e.endEnd }));
  const inVerbatim = (absPos) => verbRanges.some((r) => absPos >= r.s && absPos < r.e);

  // Determine the end of top-of-file %! magic directives (consecutive %! or blank lines from offset 0)
  let magicEndLine = -1;
  {
    const fullLines = src.split('\n');
    for (let i = 0; i < fullLines.length; i++) {
      const t = fullLines[i].trimStart();
      if (t.startsWith('%!')) {
        magicEndLine = i;
      } else if (t === '') {
        continue;
      } else {
        break;
      }
    }
  }

  // Helper: find line index (0-based) for an absolute offset
  const lineStartOffsets = [0];
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '\n') lineStartOffsets.push(i + 1);
  }
  function lineIndexAt(pos) {
    let lo = 0, hi = lineStartOffsets.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStartOffsets[mid] <= pos) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  const slice = src.slice(from, to);
  const rawLines = slice.split('\n');
  const outLines = [];
  let count = 0;
  let relPos = 0;

  for (let idx = 0; idx < rawLines.length; idx++) {
    const line = rawLines[idx];
    const absLineStart = from + relPos;
    const isLast = idx === rawLines.length - 1;
    relPos += line.length + (isLast ? 0 : 1);

    const fileLineIdx = lineIndexAt(absLineStart);
    // Preserve top-of-file %! magic TeX directives
    if (fileLineIdx <= magicEndLine && line.trimStart().startsWith('%!')) {
      outLines.push(line);
      continue;
    }

    // Find first unescaped % not inside verbatim
    let commentPos = -1;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '%') {
        let bs = 0;
        for (let k = i - 1; k >= 0 && line[k] === '\\'; k--) bs++;
        if (bs % 2 === 1) continue; // escaped \%
        if (inVerbatim(absLineStart + i)) continue;
        commentPos = i;
        break;
      }
    }

    if (commentPos < 0) {
      outLines.push(line);
      continue;
    }

    count++;
    const before = line.slice(0, commentPos);
    if (/^[ \t]*$/.test(before)) {
      // Comment-only line: drop the entire line so no stray blank line remains
      continue;
    }
    // Inline trailing comment: strip comment and any spaces/tabs immediately before %
    outLines.push(before.replace(/[ \t]+$/, ''));
  }

  if (!count) {
    return { count: 0, scope: hasSel ? 'selection' : 'document' };
  }

  const cleaned = outLines.join('\n');
  return {
    edits: [{ s: from, e: to, t: cleaned }],
    count,
    scope: hasSel ? 'selection' : 'document',
    caret: from,
  };
}

// 3. Insert Acknowledgments / Funding / Ethics Block
export function insertAcknowledgmentsBlockEdit(src, caret) {
  const masked = maskIgnored(src);
  const isAcmart = /\\documentclass(?:\s*\[[^\]]*\])?\s*\{acmart\}/.test(masked);

  const block = isAcmart
    ? [
        '\\begin{acks}',
        'We thank ... for helpful comments and discussions.',
        'This work was supported by ... (Grant No. ...).',
        '% Ethics Statement: The authors declare no competing interests and confirm adherence to applicable ethical standards.',
        '\\end{acks}',
      ].join('\n')
    : [
        '\\section*{Acknowledgments}',
        'We thank ... for helpful comments and discussions.',
        '',
        '\\paragraph{Funding.} This work was supported by ... (Grant No. ...).',
        '',
        '\\paragraph{Ethics Statement.} The authors declare no competing interests and confirm that this research adheres to applicable ethical standards.',
      ].join('\n');

  // Determine insertion point:
  // If caret is inside the document body before bibliography/end{document}, insert at caret;
  // otherwise insert just before \bibliography / \printbibliography / \begin{thebibliography} / \end{document}.
  const beginDoc = /\\begin\s*\{document\}/.exec(masked);
  const bodyStart = beginDoc ? beginDoc.index + beginDoc[0].length : 0;

  const anchorRe = /\\(?:bibliography\s*\{|printbibliography(?![A-Za-z@])|begin\s*\{thebibliography\}|end\s*\{document\})/g;
  anchorRe.lastIndex = bodyStart;
  const anchorMatch = anchorRe.exec(masked);
  const anchorPos = anchorMatch ? anchorMatch.index : src.length;

  let insertPos;
  let atAnchor = false;
  if (typeof caret === 'number' && caret >= bodyStart && caret <= anchorPos && (beginDoc ? caret > bodyStart : true)) {
    insertPos = caret;
  } else {
    insertPos = anchorPos;
    atAnchor = true;
  }

  const before = src.slice(0, insertPos);
  const after = src.slice(insertPos);
  const needLead = before.length === 0 ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  const needTrail = after.length === 0 ? '' : after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
  const text = needLead + block + needTrail;

  const firstBodyLineOffset = block.indexOf('\n') + 1;
  return {
    edits: [{ s: insertPos, e: insertPos, t: text }],
    isAcmart,
    atAnchor,
    caret: insertPos + needLead.length + firstBodyLineOffset,
  };
}
