// Power-user UI/UX wave 62: Page Geometry, Spacing & Break Control Ergonomics (Tell Me only).
//   - Insert Landscape Wide Float Block (\begin{landscape} ... \end{landscape})
//   - Insert \clearpage or Toggle \newpage Divider
//   - Audit Manual Spacing & Page Breaks (read-only)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { eolOf } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { bodyStartOf, mathRegions } from './statnot62.js';

function padBlock(src, a, b, lines, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  return (needLead ? eol : '') + lines.join(eol) + (needTrail ? eol : '');
}

// ---- 1. Insert Landscape Wide Float Block --------------------------------------------------------

export function insertLandscapeBlockEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  let a = Math.min(selA, selB), b = Math.max(selA, selB);
  if (b > a) {
    while (a < b && /\s/.test(src[a])) a++;
    while (b > a && /\s/.test(src[b - 1])) b--;
  }
  const inner = b > a ? src.slice(a, b) : '% wide table or figure here';
  const lines = ['\\begin{landscape}', inner, '\\end{landscape}'];
  const text = padBlock(src, a, b, lines, eol);
  const k = text.indexOf(inner);
  return {
    ok: true,
    wrapped: b > a,
    edits: [{ s: a, e: b, t: text }],
    sel: { a: a + k, b: a + k + inner.length },
  };
}

// ---- 2. Insert \clearpage or Toggle \newpage Divider ----------------------------------------------

export function insertOrTogglePageDividerEdits(src, pos) {
  src = String(src || '');
  const eol = eolOf(src);
  const masked = maskIgnoredExtended(src);
  const ls = src.lastIndexOf('\n', pos - 1) + 1;
  let le = src.indexOf('\n', pos);
  if (le < 0) le = src.length;
  const line = masked.slice(ls, le);
  const m = /\\(newpage|clearpage)(?![A-Za-z])/.exec(line);
  if (m) {
    const from = m[1];
    const to = from === 'newpage' ? 'clearpage' : 'newpage';
    const s = ls + m.index;
    return { ok: true, toggled: true, from, to, edits: [{ s, e: s + m[0].length, t: '\\' + to }], caret: s + 1 + to.length };
  }
  const text = padBlock(src, pos, pos, ['\\clearpage'], eol);
  return { ok: true, toggled: false, edits: [{ s: pos, e: pos, t: text }], caret: pos + text.indexOf('\\clearpage') + '\\clearpage'.length };
}

// ---- 3. Audit Manual Spacing & Page Breaks (read-only) -------------------------------------------

const LINEBREAK_OK_ENVS = [
  'tabular', 'tabular*', 'tabularx', 'tabu', 'longtable', 'longtabu', 'supertabular', 'xtabular', 'array', 'matrix',
  'pmatrix', 'bmatrix', 'Bmatrix', 'vmatrix', 'Vmatrix', 'smallmatrix', 'align', 'align*', 'alignat', 'alignat*',
  'flalign', 'flalign*', 'gather', 'gather*', 'multline', 'multline*', 'eqnarray', 'eqnarray*', 'split', 'cases',
  'dcases', 'aligned', 'alignedat', 'gathered', 'tikzpicture', 'picture', 'verse', 'tabbing', 'algorithmic',
  'algorithm', 'algorithm2e', 'lstlisting', 'xltabular', 'NiceTabular', 'tblr', 'longtblr',
];

function envSpans(masked) {
  const spans = [];
  const re = /\\(begin|end)\s*\{([^{}]+)\}/g;
  const stack = [];
  for (let m; (m = re.exec(masked));) {
    if (m[1] === 'begin') stack.push({ name: m[2], s: m.index });
    else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].name === m[2]) {
          spans.push({ name: m[2], s: stack[i].s, e: m.index + m[0].length });
          stack.splice(i, 1);
          break;
        }
      }
    }
  }
  return spans;
}

export const EXCESSIVE_BREAKS = 4;

export function auditManualSpacingAndPagebreaks(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStartOf(src, masked);
  const pre = masked.slice(0, bStart);
  const rows = [];
  let negVspace = 0, consecBreaks = 0, proseBreaks = 0, breaks = 0;

  // Preamble packages
  const pkgs = new Set();
  const pkgRe = /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{([^{}]+)\}/g;
  for (let m; (m = pkgRe.exec(pre));) for (const p of m[1].split(',')) pkgs.add(p.trim());
  const hasGeometry = pkgs.has('geometry');
  const hasSetspace = pkgs.has('setspace');

  // Negative \vspace / \vspace* / \vskip
  const vsRe = /\\(?:vspace\*?|vskip)\s*\{?\s*-/g;
  for (let m; (m = vsRe.exec(masked));) {
    negVspace++;
    const line = lineOf(src, m.index);
    rows.push({
      title: 'WARN · Negative vertical space: ' + src.slice(m.index, m.index + m[0].length).trim() + '...',
      detail: 'line ' + line + ' · fragile manual spacing; prefer package options (geometry, setspace) or float placement',
      pos: m.index,
      line,
    });
  }

  // Line-break contexts
  const envs = envSpans(masked);
  const maths = mathRegions(masked);
  const inOkEnv = (p) => envs.some((e) => LINEBREAK_OK_ENVS.includes(e.name) && e.s <= p && p < e.e);
  const inMath = (p) => maths.some((r) => r.s < p && p < r.e);

  const lb = [];
  const lbRe = /\\\\(?![A-Za-z])/g;
  for (let m; (m = lbRe.exec(masked));) {
    if (m.index < bStart) continue;
    lb.push(m.index);
  }
  const consecIdx = new Set();
  for (let i = 0; i + 1 < lb.length; i++) {
    const between = masked.slice(lb[i] + 2, lb[i + 1]);
    if (/^\s*(\[[^\]]*\])?\s*$/.test(between)) {
      if (lb[i + 1] - (lb[i] + 2) <= 40) {
        consecBreaks++;
        consecIdx.add(lb[i]);
        consecIdx.add(lb[i + 1]);
        const line = lineOf(src, lb[i]);
        rows.push({
          title: 'WARN · Consecutive \\\\ \\\\ line breaks',
          detail: 'line ' + line + ' · use a blank line between paragraphs instead of stacked line breaks',
          pos: lb[i],
          line,
        });
        i++;
      }
    }
  }
  for (const p of lb) {
    if (consecIdx.has(p)) continue;
    if (inOkEnv(p) || inMath(p)) continue;
    // Skip \\ that ends with optional spacing inside and is followed on same line by & (alignment) — already covered.
    proseBreaks++;
    const line = lineOf(src, p);
    rows.push({
      title: 'WARN · \\\\ used as a paragraph break in prose',
      detail: 'line ' + line + ' · end the paragraph with a blank line instead of \\\\',
      pos: p,
      line,
    });
  }

  // Page breaks
  const pbRe = /\\(newpage|pagebreak|clearpage|cleardoublepage)(?![A-Za-z])/g;
  const pb = [];
  for (let m; (m = pbRe.exec(masked));) {
    if (m.index < bStart) continue;
    pb.push({ pos: m.index, cmd: m[1] });
  }
  breaks = pb.length;
  const excessive = breaks >= EXCESSIVE_BREAKS;
  if (excessive) {
    for (const x of pb) {
      const line = lineOf(src, x.pos);
      rows.push({
        title: 'WARN · Manual page break \\' + x.cmd + ' (' + breaks + ' in document)',
        detail: 'line ' + line + ' · ' + EXCESSIVE_BREAKS + '+ manual page breaks is excessive; let floats and sections flow, or use \\clearpage sparingly',
        pos: x.pos,
        line,
      });
    }
  }

  let pkgNote = 0;
  if (!hasGeometry && !hasSetspace) {
    pkgNote = 1;
    rows.push({
      title: 'INFO · Neither geometry nor setspace is loaded',
      detail: 'preamble · load geometry (margins) or setspace (line spacing) instead of manual spacing commands',
      pos: 0,
      line: 1,
    });
  }

  rows.sort((a, b) => a.pos - b.pos);
  const issues = negVspace + consecBreaks + proseBreaks + (excessive ? breaks : 0);
  if (!issues && !pkgNote) {
    rows.push({
      title: 'PASS · Manual spacing & page breaks look clean',
      detail: breaks + ' manual page break' + (breaks === 1 ? '' : 's') + '; geometry ' + (hasGeometry ? 'loaded' : 'not loaded')
        + ', setspace ' + (hasSetspace ? 'loaded' : 'not loaded') + '.',
      pos: bStart,
      line: lineOf(src, bStart),
    });
  }
  return { negVspace, consecBreaks, proseBreaks, breaks, excessive, hasGeometry, hasSetspace, issues, rows };
}

export function openSpacingPagebreaksAudit(app, f) {
  if (!app || !app.files || !app.files.size) {
    if (app && app.toast) app.toast('Open a document first.');
    return false;
  }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditManualSpacingAndPagebreaks(src);
  const summary = 'Spacing audit: ' + r.negVspace + ' negative vspace · ' + r.consecBreaks + ' stacked \\\\ · '
    + r.proseBreaks + ' prose \\\\ · ' + r.breaks + ' page break' + (r.breaks === 1 ? '' : 's')
    + ' · geometry ' + (r.hasGeometry ? 'yes' : 'no') + ', setspace ' + (r.hasSetspace ? 'yes' : 'no');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-layout62-audit', 'Audit Manual Spacing & Page Breaks', summary, rows, 'Spacing audit complete.');
}
