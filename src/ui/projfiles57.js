// Power-user UI/UX wave 57: Multi-File Project & \input/\include Hygiene (Tell Me only).
//   - Insert \input{...} Directive (picks first unreferenced project .tex file, or placeholder)
//   - Toggle \input / \include Directive (strips .tex when converting to \include)
//   - Audit Project \input & \include Tree (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function normPath(p) {
  return String(p || '').trim().replace(/^\.\//, '').replace(/\\/g, '/');
}

function stripTex(p) {
  return normPath(p).replace(/\.tex$/i, '');
}

function padBlock(src, a, b, block, eol) {
  const pre = a > 0 && src[a - 1] !== '\n' ? eol : '';
  const post = b < src.length && src[b] !== '\n' ? eol : '';
  return { pre, text: pre + block + post };
}

// Scan \input{...}, \include{...}, and \subfile{...} in src (skipping comments & verbatim).
export function scanIncludeDirectives(src) {
  const out = [];
  if (typeof src !== 'string' || !src) return out;
  const masked = maskIgnoredExtended(src);
  const re = /\\(input|include|subfile)\s*\{([^{}]+)\}/g;
  for (let m; (m = re.exec(masked));) {
    const full = src.slice(m.index, m.index + m[0].length);
    const brace = full.indexOf('{');
    const close = full.lastIndexOf('}');
    if (brace < 0 || close <= brace) continue;
    const rawTarget = full.slice(brace + 1, close);
    out.push({
      cmd: m[1],
      target: rawTarget.trim(),
      rawTarget,
      start: m.index,
      end: m.index + m[0].length,
      line: lineOf(src, m.index),
    });
  }
  return out;
}

// ---- 1. Insert \input{...} Directive ------------------------------------------------------------

export function insertInputDirectiveEdits(src, curFile, projectFiles, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const curNorm = stripTex(curFile);

  const referenced = new Set();
  for (const d of scanIncludeDirectives(src)) {
    referenced.add(stripTex(d.target));
  }

  const candidates = (Array.isArray(projectFiles) ? projectFiles : [])
    .filter((f) => /\.tex$/i.test(String(f || '')))
    .map((f) => normPath(f))
    .filter((f) => stripTex(f) !== curNorm && !referenced.has(stripTex(f)))
    .sort((x, y) => x.localeCompare(y));

  if (candidates.length > 0) {
    const target = stripTex(candidates[0]);
    const directive = '\\input{' + target + '}';
    const { text } = padBlock(src, a, b, directive, eol);
    const pos = a + text.indexOf(directive) + directive.length;
    return { edits: [{ s: a, e: b, t: text }], target, picked: true, pos };
  }

  const placeholder = 'sections/new-section';
  const directive = '\\input{' + placeholder + '}';
  const { text } = padBlock(src, a, b, directive, eol);
  const selStart = a + text.indexOf(placeholder);
  return {
    edits: [{ s: a, e: b, t: text }],
    target: placeholder,
    picked: false,
    sel: { a: selStart, b: selStart + placeholder.length },
  };
}

// ---- 2. Toggle \input / \include Directive ------------------------------------------------------

export function toggleInputIncludeEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const collapsed = a === b;
  let winStart = a, winEnd = b;
  if (collapsed) {
    const prevNl = src.lastIndexOf('\n', Math.max(0, a - 1));
    const nextNl = src.indexOf('\n', a);
    winStart = prevNl < 0 ? 0 : prevNl + 1;
    winEnd = nextNl < 0 ? src.length : nextNl;
  }

  const dirs = scanIncludeDirectives(src).filter((d) => {
    if (d.cmd !== 'input' && d.cmd !== 'include') return false;
    return collapsed
      ? (d.start >= winStart && d.start < winEnd)
      : (d.end > winStart && d.start < winEnd);
  });

  if (!dirs.length) return { error: 'none' };

  const edits = [];
  let toInclude = 0, toInput = 0;
  for (const d of dirs) {
    if (d.cmd === 'input') {
      const nextTarget = d.target.replace(/\.tex$/i, '');
      edits.push({ s: d.start, e: d.end, t: '\\include{' + nextTarget + '}' });
      toInclude++;
    } else {
      edits.push({ s: d.start, e: d.end, t: '\\input{' + d.target + '}' });
      toInput++;
    }
  }
  return { edits, count: edits.length, toInclude, toInput };
}

// ---- 3. Audit Project \input & \include Tree (read-only) ----------------------------------------

export function auditProjectIncludes(src, curFile, projectFiles) {
  src = String(src || '');
  const dirs = scanIncludeDirectives(src);
  const curNorm = stripTex(curFile);
  const hasFileList = Array.isArray(projectFiles) && projectFiles.length > 0;
  const knownExact = new Set();
  const knownNoExt = new Set();
  if (hasFileList) {
    for (const f of projectFiles) {
      const n = normPath(f);
      knownExact.add(n);
      if (/\.tex$/i.test(n)) knownNoExt.add(stripTex(n));
    }
  }

  const rows = [];
  const seen = new Map();

  for (const d of dirs) {
    const tNorm = normPath(d.target);
    const tNoExt = stripTex(d.target);

    if (curNorm && tNoExt === curNorm) {
      rows.push({
        kind: 'self',
        title: 'Self-include: \\' + d.cmd + '{' + d.target + '}',
        detail: 'Line ' + d.line + ': file includes itself (infinite recursion).',
        pos: d.start,
        line: d.line,
      });
    }

    if (d.cmd === 'include' && /\.tex$/i.test(tNorm)) {
      rows.push({
        kind: 'include-ext',
        title: '\\include with .tex extension: ' + d.target,
        detail: 'Line ' + d.line + ': LaTeX \\include rejects an explicit .tex extension; omit .tex.',
        pos: d.start,
        line: d.line,
      });
    }

    if (seen.has(tNoExt)) {
      rows.push({
        kind: 'duplicate',
        title: 'Duplicate include: ' + d.target,
        detail: 'Line ' + d.line + ': target was already included on line ' + seen.get(tNoExt) + '.',
        pos: d.start,
        line: d.line,
      });
    } else {
      seen.set(tNoExt, d.line);
    }

    if (hasFileList && tNoExt !== curNorm) {
      const exists = knownExact.has(tNorm) || knownExact.has(tNorm + '.tex') || knownNoExt.has(tNoExt);
      if (!exists) {
        rows.push({
          kind: 'missing',
          title: 'Missing project file: ' + d.target,
          detail: 'Line ' + d.line + ': \\' + d.cmd + '{' + d.target + '} does not match any file in this project.',
          pos: d.start,
          line: d.line,
        });
      }
    }
  }

  return { directives: dirs.length, rows };
}

export function openProjectIncludesAudit(app, f, src, projectFiles) {
  const res = auditProjectIncludes(src, f, projectFiles);
  const n = res.rows.length;
  const summary = n + ' include-tree ' + (n === 1 ? 'issue' : 'issues') + ' across ' + res.directives + ' ' + (res.directives === 1 ? 'directive' : 'directives');
  const empty = res.directives === 0
    ? 'No \\input, \\include, or \\subfile directives found in ' + f + '.'
    : 'Project \\input / \\include tree looks clean (' + res.directives + ' ' + (res.directives === 1 ? 'directive' : 'directives') + ' checked).';
  return openAuditPop(app, f, 'pop-includes57', 'Project \\input / \\include Audit', summary, res.rows, empty);
}
