// Smart Comment / Uncomment Selection or Line (Power-user wave 14):
// - When focus is in the LaTeX source pane (CodeMirror): toggles "% " line comments across
//   all selected lines (or current line if collapsed), preserving indentation, in a single Undo step.
// - When focus is in the visual editor: toggles a clean LaTeX comment block ("% ...") for
//   the selected text or current paragraph cleanly without corrupting surrounding math/citations,
//   in a single Undo step.

function toggleCommentLines(lines) {
  const nonEmpty = lines.filter((l) => l.trim().length > 0);
  const allCommented = nonEmpty.length > 0 && nonEmpty.every((l) => /^\s*%/.test(l));

  if (allCommented) {
    return {
      commented: false,
      lines: lines.map((l) => (l.trim().length ? l.replace(/^(\s*)% ?/, '$1') : l)),
    };
  }

  if (nonEmpty.length === 0) {
    // Single or multiple blank lines: comment with "% "
    return {
      commented: true,
      lines: lines.map((l) => l + '% '),
    };
  }

  // Find minimum leading whitespace across non-empty lines to preserve relative indentation
  let minIndent = Infinity;
  for (const l of nonEmpty) {
    const m = /^([ \t]*)/.exec(l);
    const len = m ? m[1].length : 0;
    if (len < minIndent) minIndent = len;
  }
  if (!Number.isFinite(minIndent)) minIndent = 0;

  return {
    commented: true,
    lines: lines.map((l) => {
      if (!l.trim().length) return l;
      return l.slice(0, minIndent) + '% ' + l.slice(minIndent);
    }),
  };
}

function toggleSourcePaneComment(app) {
  if (!app || !app.cm) return false;
  const cm = app.cm;
  const doc = cm.getDoc();
  const sel = doc.listSelections()[0];
  if (!sel) return false;

  const anchor = sel.anchor;
  const head = sel.head;
  const reversed = head.line < anchor.line || (head.line === anchor.line && head.ch < anchor.ch);
  const from = reversed ? head : anchor;
  const to = reversed ? anchor : head;

  const startLine = from.line;
  // Like VS Code: if a multi-line selection ends at col 0 of the next line, don't include that trailing line
  const endLine = (to.line > from.line && to.ch === 0) ? to.line - 1 : to.line;

  const origLines = [];
  for (let ln = startLine; ln <= endLine; ln++) {
    origLines.push(doc.getLine(ln));
  }

  const { commented, lines: nextLines } = toggleCommentLines(origLines);
  const lastOrigLen = origLines[origLines.length - 1].length;
  const replacement = nextLines.join('\n');

  // Single atomic CodeMirror edit -> single Undo step!
  doc.replaceRange(
    replacement,
    { line: startLine, ch: 0 },
    { line: endLine, ch: lastOrigLen },
    'smart-comment'
  );

  // Restore clean selection or caret
  const collapsed = from.line === to.line && from.ch === to.ch;
  if (collapsed) {
    const delta = nextLines[0].length - origLines[0].length;
    const nextCh = Math.max(0, Math.min(nextLines[0].length, from.ch + delta));
    doc.setCursor({ line: startLine, ch: nextCh });
  } else {
    doc.setSelection(
      { line: startLine, ch: 0 },
      { line: endLine, ch: nextLines[nextLines.length - 1].length }
    );
  }
  cm.focus();
  if (app.srcRebuild && app.srcRebuild.flush) app.srcRebuild.flush();
  if (app.toast) app.toast(commented ? 'Commented LaTeX line(s).' : 'Uncommented LaTeX line(s).');
  return true;
}

function findParagraphRange(app, f, src, pos) {
  // 1. Try rendered block containing pos
  const blocks = (app.renderer && app.renderer.blocks) || [];
  for (const B of blocks) {
    if (B.f === f && pos >= B.s && pos <= B.e && B.e > B.s) {
      // Expand to full line boundaries for clean line-level % commenting
      let s = src.lastIndexOf('\n', B.s - 1) + 1;
      let eIdx = src.indexOf('\n', B.e);
      let e = eIdx < 0 ? src.length : eIdx;
      // Don't swallow \begin{document} or \end{document}
      const slice = src.slice(s, e);
      if (!/\\(?:begin|end)\s*\{document\}/.test(slice)) {
        return { s, e };
      }
    }
  }
  // 2. Fallback: current line
  const s = src.lastIndexOf('\n', pos - 1) + 1;
  const eIdx = src.indexOf('\n', pos);
  const e = eIdx < 0 ? src.length : eIdx;
  return { s, e };
}

function findAdjacentCommentBlock(src, pos) {
  // Check if current line, or the non-blank line immediately before pos, is a % comment block
  const lineStart = src.lastIndexOf('\n', pos - 1) + 1;
  const lineEndIdx = src.indexOf('\n', pos);
  const lineEnd = lineEndIdx < 0 ? src.length : lineEndIdx;
  const curLine = src.slice(lineStart, lineEnd);

  let anchorStart = -1;
  let anchorEnd = -1;

  if (/^\s*%/.test(curLine)) {
    anchorStart = lineStart;
    anchorEnd = lineEnd;
  } else {
    // Walk backward across blank lines to see if a % comment block sits right above the caret
    let scan = lineStart - 1;
    while (scan > 0 && (src[scan] === '\n' || src[scan] === '\r')) scan--;
    if (scan >= 0) {
      const prevStart = src.lastIndexOf('\n', scan) + 1;
      const prevLine = src.slice(prevStart, scan + 1);
      if (/^\s*%/.test(prevLine)) {
        anchorStart = prevStart;
        anchorEnd = scan + 1;
      }
    }
  }
  if (anchorStart < 0) return null;

  // Expand up and down over contiguous % comment lines
  let s = anchorStart;
  while (s > 0) {
    const prevEnd = s - 1;
    const prevStart = src.lastIndexOf('\n', prevEnd - 1) + 1;
    const prevLine = src.slice(prevStart, prevEnd);
    if (/^\s*%/.test(prevLine)) s = prevStart;
    else break;
  }
  let e = anchorEnd;
  while (e < src.length) {
    if (src[e] !== '\n') break;
    const nextStart = e + 1;
    const nextEndIdx = src.indexOf('\n', nextStart);
    const nextEnd = nextEndIdx < 0 ? src.length : nextEndIdx;
    const nextLine = src.slice(nextStart, nextEnd);
    if (/^\s*%/.test(nextLine)) e = nextEnd;
    else break;
  }
  return { s, e };
}

function toggleVisualEditorComment(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return false;
  const f = c.f;
  const src = app.src(f);
  if (src == null) return false;

  // Case 1: Non-collapsed selection
  if (!c.collapsed && c.b > c.a) {
    const a = c.a;
    const b = c.b;
    const selected = src.slice(a, b);
    const lineStart = src.lastIndexOf('\n', a - 1) + 1;
    const lineEndIdx = src.indexOf('\n', b);
    const lineEnd = lineEndIdx < 0 ? src.length : lineEndIdx;
    const hasBefore = src.slice(lineStart, a).trim().length > 0;
    const hasAfter = src.slice(b, lineEnd).trim().length > 0;

    const selLines = selected.split('\n');
    const { commented, lines: nextLines } = toggleCommentLines(selLines);

    let replacement;
    let caretPos;
    if (commented && (hasBefore || hasAfter)) {
      // Isolate comment onto its own line(s) so trailing math ($...$) or \cite{...} is NEVER commented out!
      const pre = hasBefore ? '\n' : '';
      const post = hasAfter ? '\n' : '';
      replacement = pre + nextLines.join('\n') + post;
      caretPos = a + replacement.length;
    } else {
      replacement = nextLines.join('\n');
      caretPos = a + replacement.length;
    }

    app.closeGroup();
    app.commit([{ f, s: a, e: b, t: replacement }], { f, p: Math.min(caretPos, src.length - (b - a) + replacement.length), bias: 1 }, 'smart-comment');
    app.closeGroup();
    app._lastVisualComment = commented
      ? { f, s: a + (commented && hasBefore ? 1 : 0), e: a + replacement.length - (commented && hasAfter ? 1 : 0) }
      : null;
    if (app.toast) app.toast(commented ? 'Commented selection.' : 'Uncommented selection.');
    return true;
  }

  // Case 2: Collapsed caret — check if we just commented a block right here, or are on/next to a comment block
  const last = app._lastVisualComment;
  if (last && last.f === f && last.s >= 0 && last.e <= src.length && Math.abs(c.a - last.e) <= 6) {
    const blockText = src.slice(last.s, last.e);
    const lines = blockText.split('\n');
    const nonEmpty = lines.filter((l) => l.trim().length > 0);
    if (nonEmpty.length && nonEmpty.every((l) => /^\s*%/.test(l))) {
      // Check if we had added surrounding newlines when commenting an inline selection
      let repS = last.s;
      let repE = last.e;
      const uncommented = lines.map((l) => (l.trim().length ? l.replace(/^(\s*)% ?/, '$1') : l)).join('\n');
      // If single-line inline comment isolated by single \n on both sides between text, rejoin cleanly
      if (!uncommented.includes('\n') && repS > 0 && src[repS - 1] === '\n' && repE < src.length && src[repE] === '\n') {
        const beforeCh = repS >= 2 ? src[repS - 2] : '\n';
        const afterCh = repE + 1 < src.length ? src[repE + 1] : '\n';
        if (beforeCh !== '\n' && afterCh !== '\n') {
          repS -= 1;
          repE += 1;
        }
      }
      app.closeGroup();
      app.commit([{ f, s: repS, e: repE, t: uncommented }], { f, p: repS + uncommented.length, bias: 1 }, 'smart-comment');
      app.closeGroup();
      app._lastVisualComment = null;
      if (app.toast) app.toast('Uncommented block.');
      return true;
    }
  }

  // Check if caret is currently on a % comment line or directly below one
  const adj = findAdjacentCommentBlock(src, c.a);
  if (adj && c.a >= adj.s && c.a <= adj.e + 2) {
    const blockText = src.slice(adj.s, adj.e);
    const { lines: nextLines } = toggleCommentLines(blockText.split('\n'));
    const replacement = nextLines.join('\n');
    app.closeGroup();
    app.commit([{ f, s: adj.s, e: adj.e, t: replacement }], { f, p: adj.s, bias: 1 }, 'smart-comment');
    app.closeGroup();
    app._lastVisualComment = null;
    if (app.toast) app.toast('Uncommented LaTeX block.');
    return true;
  }

  // Otherwise comment the current paragraph cleanly
  const range = findParagraphRange(app, f, src, c.a);
  const paraText = src.slice(range.s, range.e);
  if (!paraText.trim()) return false;
  const { commented, lines: nextLines } = toggleCommentLines(paraText.split('\n'));
  const replacement = nextLines.join('\n');

  app.closeGroup();
  app.commit([{ f, s: range.s, e: range.e, t: replacement }], { f, p: range.s + replacement.length, bias: 1 }, 'smart-comment');
  app.closeGroup();
  app._lastVisualComment = commented ? { f, s: range.s, e: range.s + replacement.length } : null;
  if (app.toast) app.toast(commented ? 'Commented paragraph.' : 'Uncommented paragraph.');
  return true;
}

export function smartToggleComment(app) {
  if (!app) return false;
  const act = typeof document !== 'undefined' ? document.activeElement : null;
  const inSrc = !!(
    (app.cm && app.cm.hasFocus && app.cm.hasFocus()) ||
    (act && act.closest && act.closest('#srcpane'))
  );
  if (inSrc && app.cm) {
    return toggleSourcePaneComment(app);
  }
  return toggleVisualEditorComment(app);
}
