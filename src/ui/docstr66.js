// Power-user UI/UX wave 66: Document structure, TOC & environment-balance ergonomics (Tell Me only).
//   - Insert Contents Block after Abstract
//   - Cycle Section Numbering Depth
//   - Audit Document Structure & Environments (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

// ---- 1. Insert Contents Block after Abstract ----------------------------------------------------

export function insertTocBlockEdits(src, pos) {
  src = String(src || '');
  const eol = eolOf(src);
  const masked = maskIgnoredExtended(src);
  const existing = /\\tableofcontents(?![A-Za-z@])/.exec(masked);
  if (existing) return { error: 'exists', pos: existing.index };
  const block = '\\tableofcontents' + eol + '\\clearpage';
  let at = -1, where = 'caret';
  const abs = /\\end\s*\{abstract\}/.exec(masked);
  const mk = /\\maketitle(?![A-Za-z@])/.exec(masked);
  if (abs) { at = abs.index + abs[0].length; where = 'abstract'; }
  else if (mk) { at = mk.index + mk[0].length; where = 'maketitle'; }
  let edits, caret;
  if (at >= 0) {
    let le = src.indexOf('\n', at);
    const restOfLine = src.slice(at, le < 0 ? src.length : le);
    let t;
    if (restOfLine.trim() === '') {
      t = eol + block;
      edits = [{ s: at, e: at, t }];
    } else {
      t = eol + block;
      edits = [{ s: at, e: at, t }];
    }
    caret = at + t.length;
  } else {
    pos = Math.max(0, Math.min(pos, src.length));
    const pre = pos > 0 && src[pos - 1] !== '\n' ? eol : '';
    const post = pos < src.length && src[pos] !== '\n' ? eol : '';
    const t = pre + block + post;
    edits = [{ s: pos, e: pos, t }];
    caret = pos + pre.length + block.length;
  }
  return { edits, pos: caret, where };
}

// ---- 2. Cycle Section Numbering Depth -----------------------------------------------------------

const DEPTH_NEXT = { 2: 3, 3: 1, 1: 0, 0: 2 };

export function cycleSecnumdepthEdits(src) {
  src = String(src || '');
  const eol = eolOf(src);
  const masked = maskIgnoredExtended(src);
  const bd = /\\begin\s*\{document\}/.exec(masked);
  const limit = bd ? bd.index : src.length;
  const pre = masked.slice(0, limit);
  const m = /\\setcounter\s*\{secnumdepth\}\s*\{([^{}]*)\}/.exec(pre);
  if (m) {
    const gOpen = m.index + m[0].lastIndexOf('{');
    const valStr = m[1].trim();
    const val = /^-?\d+$/.test(valStr) ? parseInt(valStr, 10) : NaN;
    const next = Object.prototype.hasOwnProperty.call(DEPTH_NEXT, val) ? DEPTH_NEXT[val] : 2;
    const s = gOpen + 1, e = gOpen + 1 + m[1].length;
    return { edits: [{ s, e, t: String(next) }], depth: next, inserted: false, pos: e };
  }
  const t = '\\setcounter{secnumdepth}{2}' + eol;
  let at = limit;
  if (bd) {
    // put on its own line right before \begin{document}
    const ls = src.lastIndexOf('\n', bd.index - 1) + 1;
    if (src.slice(ls, bd.index).trim() === '') at = ls;
    else at = bd.index;
    const ins = at === bd.index && at > 0 && src[at - 1] !== '\n' ? eol + t : t;
    return { edits: [{ s: at, e: at, t: ins }], depth: 2, inserted: true, pos: at + ins.length };
  }
  const ins = src.length && !src.endsWith('\n') ? eol + t : t;
  return { edits: [{ s: src.length, e: src.length, t: ins }], depth: 2, inserted: true, pos: src.length + ins.length };
}

// ---- 3. Audit Document Structure & Environments (read-only) -------------------------------------

export function auditDocumentStructure(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const rows = [];
  const add = (kind, title, detail, pos) => rows.push({ kind, title, detail, pos, line: lineOf(src, pos) });

  const classes = [...masked.matchAll(/\\documentclass(?![A-Za-z@])/g)];
  for (const c of classes.slice(1)) add('dup-class', 'Duplicate \\documentclass', 'Line ' + lineOf(src, c.index) + ': a document has one \\documentclass; remove this extra declaration.', c.index);

  const begins = [...masked.matchAll(/\\begin\s*\{document\}/g)];
  const ends = [...masked.matchAll(/\\end\s*\{document\}/g)];
  const isMain = classes.length > 0 || begins.length > 0 || ends.length > 0;
  if (isMain && !begins.length) add('no-begin', 'Missing \\begin{document}', 'The document has no \\begin{document}.', classes.length ? classes[0].index : 0);
  if (begins.length && !ends.length) add('no-end', 'Missing \\end{document}', 'Line ' + lineOf(src, begins[0].index) + ': \\begin{document} has no matching \\end{document}.', begins[0].index);
  if (!begins.length && ends.length) add('no-begin', 'Missing \\begin{document}', 'Line ' + lineOf(src, ends[0].index) + ': \\end{document} without \\begin{document}.', ends[0].index);
  if (begins.length > 1) for (const b of begins.slice(1)) add('dup-begin', 'Duplicate \\begin{document}', 'Line ' + lineOf(src, b.index) + ': \\begin{document} appears more than once.', b.index);

  if (ends.length) {
    const last = ends[ends.length - 1];
    const after = last.index + last[0].length;
    const tail = masked.slice(after);
    if (tail.trim() !== '') {
      const k = after + (tail.length - tail.trimStart().length);
      add('after-end', 'Content after \\end{document}', 'Line ' + lineOf(src, k) + ': text after \\end{document} is ignored by LaTeX.', k);
    }
  }

  // environment balance between \begin{document} and \end{document} (or whole file for fragments)
  const from = begins.length ? begins[0].index + begins[0][0].length : 0;
  const to = ends.length ? ends[ends.length - 1].index : masked.length;
  const body = masked.slice(from, to);
  const stack = [];
  const re = /\\(begin|end)\s*\{([^{}]*)\}/g;
  for (let m; (m = re.exec(body));) {
    const p = from + m.index;
    const name = m[2].trim();
    if (m[1] === 'begin') stack.push({ name, pos: p });
    else {
      if (!stack.length) { add('stray-end', 'Unmatched \\end{' + name + '}', 'Line ' + lineOf(src, p) + ': \\end{' + name + '} has no matching \\begin{' + name + '}.', p); continue; }
      const top = stack[stack.length - 1];
      if (top.name === name) { stack.pop(); continue; }
      const k = stack.map((x) => x.name).lastIndexOf(name);
      if (k >= 0) {
        for (let j = stack.length - 1; j > k; j--) {
          add('unclosed', 'Unclosed \\begin{' + stack[j].name + '}', 'Line ' + lineOf(src, stack[j].pos) + ': \\begin{' + stack[j].name + '} is closed by \\end{' + name + '} on line ' + lineOf(src, p) + ' (mismatched environment).', stack[j].pos);
        }
        stack.length = k;
      } else {
        add('mismatch', 'Mismatched \\end{' + name + '}', 'Line ' + lineOf(src, p) + ': \\end{' + name + '} closes \\begin{' + top.name + '} opened on line ' + lineOf(src, top.pos) + '.', p);
        stack.pop();
      }
    }
  }
  for (const s of stack) add('unclosed', 'Unclosed \\begin{' + s.name + '}', 'Line ' + lineOf(src, s.pos) + ': \\begin{' + s.name + '} is never closed.', s.pos);

  rows.sort((x, y) => x.pos - y.pos);
  return { rows };
}

export function openDocumentStructureAudit(app, f, src) {
  const res = auditDocumentStructure(src);
  const n = res.rows.length;
  const summary = n + ' document structure ' + (n === 1 ? 'issue' : 'issues');
  return openAuditPop(app, f, 'pop-docstr66', 'Document Structure & Environments Audit', summary, res.rows, 'Document structure and environments look balanced in ' + f + '.');
}
