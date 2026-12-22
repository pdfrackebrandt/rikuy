// Power-user UI/UX wave 55: Section Heading Refactoring (Tell Me only).
//   - Promote Section Heading One Level (\subparagraph -> \paragraph -> \subsubsection -> \subsection -> \section)
//   - Demote Section Heading One Level (\section -> \subsection -> \subsubsection -> \paragraph -> \subparagraph)
//   - Toggle Numbered vs. Starred Section Heading (\part ... \subparagraph)
// The heading acted on is the one on the caret's line, else the nearest heading above it.
// '*' and an optional [short title] are preserved. Every mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { findHeadings, headingAt, HEADING_ORDER } from './secflow.js';

function headingFor(src, a, b) {
  const masked = maskIgnoredExtended(src);
  const heads = findHeadings(src, masked);
  return headingAt(src, heads, a, b);
}

// dir -1 promotes, +1 demotes.
export function headingShiftEdits(src, a, b, dir) {
  src = String(src || '');
  const h = headingFor(src, a, b);
  if (!h) return { error: 'no-heading' };
  const idx = HEADING_ORDER.indexOf(h.cmd);
  if (dir < 0) {
    if (h.cmd === 'section' || h.cmd === 'chapter' || h.cmd === 'part') return { error: 'top', cmd: h.cmd };
    const to = HEADING_ORDER[idx - 1];
    return { edits: [{ s: h.nameS, e: h.nameE, t: to }], from: h.cmd, to, star: h.star, line: h.line };
  }
  if (h.cmd === 'subparagraph') return { error: 'bottom', cmd: h.cmd };
  const to = HEADING_ORDER[idx + 1];
  return { edits: [{ s: h.nameS, e: h.nameE, t: to }], from: h.cmd, to, star: h.star, line: h.line };
}

export function headingStarToggleEdits(src, a, b) {
  src = String(src || '');
  const h = headingFor(src, a, b);
  if (!h) return { error: 'no-heading' };
  if (h.star) return { edits: [{ s: h.nameE, e: h.nameE + 1, t: '' }], cmd: h.cmd, star: false, line: h.line, caretShift: -1 };
  return { edits: [{ s: h.nameE, e: h.nameE, t: '*' }], cmd: h.cmd, star: true, line: h.line, caretShift: 1 };
}
