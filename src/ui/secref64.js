// Power-user UI/UX wave 64: Section Slug Labels & Heading-Hierarchy Ergonomics (Tell Me only).
//   - Insert Section with Slug Label (\section{...}\label{sec:<slug>})
//   - Normalize Enclosing Label Prefix (fig: / tab: / eq: / sec:, updating refs)
//   - Audit Section Hierarchy & Labels (read-only)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf, scanBlocks } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { findHeadings, bodyRange, HEADING_ORDER } from './secflow.js';
import { slugifyLabel } from './autolabel.js';

const SECTION_CMDS = new Set(['section', 'subsection', 'subsubsection']);

function allLabels(masked) {
  const set = new Set();
  const re = /\\label\s*\{([^{}]*)\}/g;
  for (let m; (m = re.exec(masked));) set.add(m[1].trim());
  return set;
}

function uniqueKey(base, labels) {
  if (!labels.has(base)) return base;
  let n = 2;
  while (labels.has(base + '-' + n)) n++;
  return base + '-' + n;
}

function lineBounds(src, p) {
  const s = src.lastIndexOf('\n', p - 1) + 1;
  let e = src.indexOf('\n', p);
  if (e < 0) e = src.length;
  return [s, e];
}

// ---- 1. Insert Section with Slug Label -----------------------------------------------------------

export function insertSectionWithSlugLabelEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const labels = allLabels(masked);
  const eol = src.includes('\r\n') ? '\r\n' : '\n';

  if (b > a) {
    const title = src.slice(a, b).trim().replace(/\s+/g, ' ');
    if (title) {
      const key = uniqueKey('sec:' + slugifyLabel(title, 'section'), labels);
      const lead = a > 0 && !src.slice(0, a).endsWith('\n') ? eol : '';
      const trail = b < src.length && !src.slice(b).startsWith('\n') ? eol : '';
      const text = lead + '\\section{' + title + '}\\label{' + key + '}' + trail;
      const k = text.indexOf('\\label');
      return { ok: true, mode: 'selection', key, title, edits: [{ s: a, e: b, t: text }], caret: a + k };
    }
  }

  const [ls, le] = lineBounds(src, a);
  const heads = findHeadings(src, masked).filter((h) => SECTION_CMDS.has(h.cmd) && h.titleE >= 0);
  // the caret's line holds a heading, or the caret sits inside a heading that started on an earlier line
  const head = heads.find((h) => (h.s >= ls && h.s <= le) || (h.s <= a && a <= h.e));
  if (head) {
    const title = src.slice(head.titleS, head.titleE);
    // a \label inside the title, right after it, or on the next non-blank line
    let labelled = /\\label\s*\{/.test(masked.slice(head.titleS, head.titleE));
    let existing = labelled ? /\\label\s*\{([^{}]*)\}/.exec(masked.slice(head.titleS, head.titleE))[1] : null;
    if (!labelled) {
      let i = head.e;
      while (i < src.length && (src[i] === ' ' || src[i] === '\t')) i++;
      let m = /^\\label\s*\{([^{}]*)\}/.exec(masked.slice(i, i + 400));
      if (m) { labelled = true; existing = m[1]; }
      else {
        let j = i;
        if (src[j] === '%') { while (j < src.length && src[j] !== '\n') j++; }
        if (src[j] === '\n') {
          j++;
          while (j < src.length && /[ \t\r]/.test(src[j])) j++;
          if (src[j] === '\n') { j++; while (j < src.length && /[ \t\r\n]/.test(src[j])) j++; }
          m = /^\\label\s*\{([^{}]*)\}/.exec(masked.slice(j, j + 400));
          if (m) { labelled = true; existing = m[1]; }
        }
      }
    }
    if (labelled) return { ok: false, skipped: true, reason: 'labelled', existing, line: lineOf(src, head.s) };
    const key = uniqueKey('sec:' + slugifyLabel(title, head.cmd), labels);
    return { ok: true, mode: 'append', key, title, cmd: head.cmd, edits: [{ s: head.e, e: head.e, t: '\\label{' + key + '}' }], caret: head.e + key.length + 8 };
  }

  const title = 'Section Title';
  const key = uniqueKey('sec:section-title', labels);
  const lead = a > 0 && !src.slice(0, a).endsWith('\n') ? eol : '';
  const trail = a < src.length && !src.slice(a).startsWith('\n') ? eol : '';
  const text = lead + '\\section{' + title + '}\\label{' + key + '}' + trail;
  const ts = a + text.indexOf(title);
  return { ok: true, mode: 'insert', key, title, edits: [{ s: a, e: a, t: text }], sel: { a: ts, b: ts + title.length } };
}

// ---- 2. Normalize Enclosing Label Prefix ---------------------------------------------------------

const FLOAT_ENVS = ['figure', 'figure*', 'table', 'table*', 'longtable'];
const EQ_ENVS = ['equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*', 'flalign', 'flalign*', 'alignat', 'alignat*'];
const REF_CMDS = ['ref', 'eqref', 'cref', 'Cref', 'crefrange', 'Crefrange', 'pageref', 'autoref', 'labelcref', 'nameref', 'vref', 'Vref', 'cpageref', 'Cpageref'];
const KNOWN_PREFIX = /^(fig|tab|eq|sec|subsec|subsubsec|ch|chap|app|thm|lem|prop|cor|def|rem|ex|assump|alg|lst|item|fn|eqn|figure|table|equation):/i;

export function normalizeEnclosingLabelPrefixEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);

  // innermost enclosing float / equation environment
  let target = null;
  const blocks = scanBlocks(src, FLOAT_ENVS.concat(EQ_ENVS), masked).filter((bl) => bl.s <= a && b <= bl.e);
  blocks.sort((x, y) => (x.e - x.s) - (y.e - y.s));
  for (const bl of blocks) {
    const m = /\\label\s*\{([^{}]*)\}/g;
    m.lastIndex = bl.bodyS;
    let lm;
    while ((lm = m.exec(masked)) && lm.index < bl.bodyE) {
      target = { kind: /^(figure)/.test(bl.name) ? 'fig' : /^(table|longtable)/.test(bl.name) ? 'tab' : 'eq', what: bl.name, key: lm[1].trim(), s: lm.index + lm[0].indexOf('{') + 1, e: lm.index + lm[0].length - 1, pos: lm.index };
      break;
    }
    if (target) break;
  }

  if (!target) {
    // the heading whose line holds the caret, else the last heading before the caret
    const heads = findHeadings(src, masked).filter((h) => h.titleE >= 0);
    const [ls, le] = lineBounds(src, a);
    let idx = heads.findIndex((h) => h.s >= ls && h.s <= le);
    if (idx < 0) { for (let i = 0; i < heads.length; i++) if (heads[i].s <= a) idx = i; }
    if (idx >= 0) {
      const h = heads[idx];
      const end = idx + 1 < heads.length ? heads[idx + 1].s : (bodyRange(src, masked)[1]);
      const re = /\\label\s*\{([^{}]*)\}/g;
      re.lastIndex = h.s;
      const lm = re.exec(masked);
      if (lm && lm.index < end) {
        target = { kind: 'sec', what: h.cmd, key: lm[1].trim(), s: lm.index + lm[0].indexOf('{') + 1, e: lm.index + lm[0].length - 1, pos: lm.index };
      } else {
        return { ok: false, reason: 'no-label', what: h.cmd };
      }
    }
  }
  if (!target) return { ok: false, reason: 'no-target' };

  const old = target.key;
  const want = target.kind + ':';
  if (old.startsWith(want)) return { ok: false, reason: 'already', old, what: target.what };
  const pm = KNOWN_PREFIX.exec(old);
  const rest = pm ? old.slice(pm[0].length) : old;
  const next = want + rest;
  if (!rest) return { ok: false, reason: 'empty', old };

  const edits = [{ s: target.s, e: target.e, t: next }];
  let refs = 0;
  const rRe = new RegExp('\\\\(' + REF_CMDS.join('|') + ')\\*?\\s*(?:\\[[^\\]]*\\])?\\s*\\{([^{}]*)\\}', 'g');
  for (let m; (m = rRe.exec(masked));) {
    const argS = m.index + m[0].lastIndexOf('{') + 1;
    const arg = m[2];
    let off = 0;
    for (const part of arg.split(',')) {
      const trimmed = part.trim();
      if (trimmed === old) {
        const lead = part.length - part.trimStart().length;
        const s = argS + off + lead;
        edits.push({ s, e: s + trimmed.length, t: next });
        refs++;
      }
      off += part.length + 1;
    }
  }
  return { ok: true, old, next, refs, what: target.what, edits, caret: null };
}

// ---- 3. Audit Section Hierarchy & Labels (read-only) ---------------------------------------------

const LEVEL_NAME = { part: 'part', chapter: 'chapter', section: 'section', subsection: 'subsection', subsubsection: 'subsubsection', paragraph: 'paragraph', subparagraph: 'subparagraph' };

export function auditSectionHierarchyAndLabels(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const [bs, be] = bodyRange(src, masked);
  const heads = findHeadings(src, masked).filter((h) => h.titleE >= 0);
  const rows = [];
  let skipped = 0, unlabelled = 0, duplicates = 0, empty = 0;

  const seen = new Map();
  let prev = null;
  for (let i = 0; i < heads.length; i++) {
    const h = heads[i];
    const lvl = HEADING_ORDER.indexOf(h.cmd);
    if (prev) {
      const pl = HEADING_ORDER.indexOf(prev.cmd);
      if (lvl > pl + 1) {
        skipped++;
        rows.push({
          title: 'WARN · Skipped heading level: \\' + prev.cmd + ' → \\' + h.cmd,
          detail: 'line ' + h.line + ' · "' + src.slice(h.titleS, h.titleE).trim() + '" follows a \\' + LEVEL_NAME[prev.cmd] + ' on line ' + prev.line + ' without a \\' + HEADING_ORDER[pl + 1],
          pos: h.s,
          line: h.line,
        });
      }
    }
    prev = h;

    const end = i + 1 < heads.length ? heads[i + 1].s : be;
    const span = masked.slice(h.s, end);
    if (!/\\label\s*\{/.test(span)) {
      unlabelled++;
      rows.push({
        title: 'WARN · Unlabelled \\' + h.cmd + ' heading',
        detail: 'line ' + h.line + ' · "' + src.slice(h.titleS, h.titleE).trim() + '" has no \\label{...}; add \\label{sec:' + slugifyLabel(src.slice(h.titleS, h.titleE), h.cmd) + '}',
        pos: h.s,
        line: h.line,
      });
    }

    const norm = src.slice(h.titleS, h.titleE).replace(/\s+/g, ' ').trim().toLowerCase();
    const key = h.cmd + '|' + norm;
    if (norm) {
      if (seen.has(key)) {
        duplicates++;
        rows.push({
          title: 'WARN · Duplicate \\' + h.cmd + ' title "' + src.slice(h.titleS, h.titleE).trim() + '"',
          detail: 'line ' + h.line + ' · same title as the \\' + h.cmd + ' on line ' + seen.get(key),
          pos: h.s,
          line: h.line,
        });
      } else seen.set(key, h.line);
    }

    // empty: nothing but whitespace, labels, comments between this heading and the next
    const body = masked.slice(h.e, end).replace(/\\label\s*\{[^{}]*\}/g, ' ').replace(/\\(newpage|clearpage|pagebreak)\b/g, ' ');
    const nextIsDeeper = i + 1 < heads.length && HEADING_ORDER.indexOf(heads[i + 1].cmd) > lvl;
    if (!body.trim() && !nextIsDeeper) {
      empty++;
      rows.push({
        title: 'WARN · Empty \\' + h.cmd + ' "' + src.slice(h.titleS, h.titleE).trim() + '"',
        detail: 'line ' + h.line + ' · no content before the next heading' + (i + 1 < heads.length ? ' on line ' + heads[i + 1].line : ' or the end of the document'),
        pos: h.s,
        line: h.line,
      });
    }
  }

  rows.sort((x, y) => x.pos - y.pos || x.title.localeCompare(y.title));
  const issues = rows.length;
  if (!issues) {
    rows.push({
      title: 'PASS · Section hierarchy & labels look clean',
      detail: 'Checked ' + heads.length + ' heading' + (heads.length === 1 ? '' : 's') + ': no skipped levels, unlabelled or duplicate headings, or empty sections.',
      pos: bs,
      line: lineOf(src, bs),
    });
  }
  return { headings: heads.length, skipped, unlabelled, duplicates, empty, issues, rows };
}

export function openSectionHierarchyAudit(app, f) {
  if (!app || !app.files || !app.files.size) {
    if (app && app.toast) app.toast('Open a document first.');
    return false;
  }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditSectionHierarchyAndLabels(src);
  const summary = 'Section hierarchy audit: ' + r.issues + ' issue' + (r.issues === 1 ? '' : 's') + ' (' + r.skipped + ' skipped level'
    + (r.skipped === 1 ? '' : 's') + ', ' + r.unlabelled + ' unlabelled, ' + r.duplicates + ' duplicate, ' + r.empty + ' empty) in '
    + r.headings + ' heading' + (r.headings === 1 ? '' : 's');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-secref64-audit', 'Audit Section Hierarchy & Labels', summary, rows, 'Section hierarchy audit complete.');
}
