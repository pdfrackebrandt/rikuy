// Power-user UI/UX wave 50: Multi-File Projects, Appendices & Dependencies (Tell Me only).
//   - Insert Online Appendix Section Scaffold (\appendix if missing + numbered resets + \section{Online Appendix})
//   - Toggle \input{...} vs. \include{...} (stripping .tex when switching to \include)
//   - Audit \input, \include & Project Dependencies (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { stripComments, eolOf } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function padBlock(src, a, b, block, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n') && !after.startsWith('\r\n');
  return (needLead ? eol : '') + block + (needTrail ? eol : '');
}

// ---- 1. Insert Online Appendix Section Scaffold -----------------------------------------------

export function insertOnlineAppendixScaffoldEdit(src, selA, selB) {
  const eol = eolOf(src);
  const a = Math.min(selA, selB);
  const b = Math.max(selA, selB);
  const masked = stripComments(src);
  const hasAppendix = /\\appendix(?![A-Za-z@])/.test(masked);

  const lines = [];
  if (!hasAppendix) lines.push('\\appendix');
  lines.push(
    '\\setcounter{table}{0}',
    '\\renewcommand{\\thetable}{A\\arabic{table}}',
    '\\setcounter{figure}{0}',
    '\\renewcommand{\\thefigure}{A\\arabic{figure}}',
    '\\setcounter{equation}{0}',
    '\\renewcommand{\\theequation}{A\\arabic{equation}}',
    '\\section{Online Appendix}',
    '\\label{app:online-appendix}'
  );

  const bodyText = padBlock(src, a, b, lines.join(eol), eol);
  return {
    edits: [{ s: a, e: b, t: bodyText }],
    addedAppendix: !hasAppendix,
  };
}

// ---- 2. Toggle \input{...} vs. \include{...} -------------------------------------------------

export function toggleIncludeVsInputEdit(src, caretPos) {
  const masked = stripComments(src);
  const re = /\\(input|include)\s*\{([^}]*)\}/g;
  let m;
  let hit = null;
  while ((m = re.exec(masked))) {
    const start = m.index;
    const end = start + m[0].length;
    if (caretPos >= start && caretPos <= end) {
      hit = { cmd: m[1], arg: src.slice(start, end).match(/\{([^}]*)\}/)[1], start, end };
      break;
    }
  }
  if (!hit) return { error: 'not-on-input-or-include' };

  const rawPath = hit.arg.trim();
  const nextCmd = hit.cmd === 'input' ? 'include' : 'input';
  const nextPath = nextCmd === 'include' ? rawPath.replace(/\.tex$/i, '') : rawPath;
  const replacement = '\\' + nextCmd + '{' + nextPath + '}';

  return {
    edits: [{ s: hit.start, e: hit.end, t: replacement }],
    from: hit.cmd,
    to: nextCmd,
    path: nextPath,
    strippedTex: nextCmd === 'include' && nextPath !== rawPath,
  };
}

// ---- 3. Audit \input, \include & Project Dependencies (read-only) -----------------------------

function normalizeTarget(raw, kind) {
  let p = raw.trim().replace(/^\.\//, '');
  if (!p) return '';
  if (kind === 'bibliography' || kind === 'addbibresource') {
    return /\.bib$/i.test(p) ? p : p + '.bib';
  }
  return /\.tex$/i.test(p) ? p : p + '.tex';
}

function targetExistsInFiles(filesMap, raw, kind) {
  if (!filesMap || typeof filesMap.has !== 'function') return false;
  const clean = raw.trim().replace(/^\.\//, '');
  if (!clean) return false;
  if (filesMap.has(clean)) return true;
  if (filesMap.has('./' + clean)) return true;
  const norm = normalizeTarget(clean, kind);
  if (filesMap.has(norm)) return true;
  if (filesMap.has('./' + norm)) return true;
  return false;
}

export function auditProjectInputsAndDependencies(src, filesMap) {
  const masked = stripComments(src);
  const re = /\\(input|include|subfile|bibliography|addbibresource)\s*\{([^}]*)\}/g;
  const entries = [];
  const seenCounts = new Map();
  let m;
  while ((m = re.exec(masked))) {
    const cmd = m[1];
    const start = m.index;
    const line = lineOf(src, start);
    const rawList = cmd === 'bibliography' ? m[2].split(',') : [m[2]];
    for (const part of rawList) {
      const target = part.trim();
      if (!target) continue;
      const norm = normalizeTarget(target, cmd);
      const count = (seenCounts.get(norm) || 0) + 1;
      seenCounts.set(norm, count);
      const exists = targetExistsInFiles(filesMap, target, cmd);
      entries.push({
        pos: start,
        line,
        cmd,
        target,
        norm,
        exists,
        duplicate: count > 1,
      });
    }
  }

  let missingCount = 0;
  let dupCount = 0;
  const rows = entries.map((e) => {
    const flags = [];
    if (!e.exists) { flags.push('MISSING'); missingCount++; }
    if (e.duplicate) { flags.push('DUPLICATE'); dupCount++; }
    return {
      pos: e.pos,
      line: e.line,
      cmd: e.cmd,
      target: e.target,
      exists: e.exists,
      duplicate: e.duplicate,
      title: '\\' + e.cmd + '{' + e.target + '} (line ' + e.line + ')',
      detail: flags.length ? flags.join(' · ') + ' · resolved as ' + e.norm : 'OK · found in project (' + e.norm + ')',
    };
  });

  return { rows, total: rows.length, missingCount, dupCount };
}

export function openProjectDepsAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditProjectInputsAndDependencies(src, app.files);
  if (!r.total) {
    if (app.toast) app.toast('No \\input, \\include, \\subfile, \\bibliography, or \\addbibresource references found.');
    return true;
  }
  const notes = [];
  if (r.missingCount) notes.push(r.missingCount + ' missing');
  if (r.dupCount) notes.push(r.dupCount + ' duplicate');
  const summary = 'Project dependencies: ' + r.total + (r.total === 1 ? ' reference' : ' references')
    + (notes.length ? ' · ' + notes.join(', ') : ' · all found');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-deps-audit50', 'Audit \\input, \\include & Project Dependencies', summary, rows, 'No project dependency references found.');
}
