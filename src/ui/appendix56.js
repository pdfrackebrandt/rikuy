// Power-user UI/UX wave 56: Appendix & Robustness Scaffolds (Tell Me only).
//   - Insert Online Appendix Divider (avoids duplicate \appendix if already above caret)
//   - Insert Robustness Checks Skeleton (Alternative Specifications, Subsample Stability, Placebo Tests)
//   - Audit Appendix Numbering & References (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, eolOf } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function padBlock(src, a, b, block, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  return (needLead ? eol : '') + block + (needTrail ? eol : '');
}

function bodyStart(src, masked) {
  const end = preambleEnd(src);
  if (end < 0) return 0;
  const m = /\\begin\{document\}/.exec(masked.slice(end));
  return m ? end + m.index + m[0].length : end;
}

// ---- 1. Insert Online Appendix Divider -----------------------------------------------------------

export function insertOnlineAppendixDividerEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const hadAppendix = /\\appendix(?![A-Za-z@*])/.test(masked.slice(0, a));
  const title = 'Online Appendix';
  const lines = [
    '\\clearpage',
    ...(hadAppendix ? [] : ['\\appendix']),
    '\\setcounter{table}{0}',
    '\\renewcommand{\\thetable}{A\\arabic{table}}',
    '\\setcounter{figure}{0}',
    '\\renewcommand{\\thefigure}{A\\arabic{figure}}',
    '\\section{' + title + '}',
  ];
  const block = lines.join(eol);
  const text = padBlock(src, a, b, block, eol);
  const tStart = a + text.indexOf('{' + title + '}') + 1;
  return {
    edits: [{ s: a, e: b, t: text }],
    sel: { a: tStart, b: tStart + title.length },
    hadAppendix,
  };
}

// ---- 2. Insert Robustness Checks Skeleton --------------------------------------------------------

export function insertRobustnessChecksSkeletonEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const title = 'Robustness Checks';
  const block = [
    '\\subsection{' + title + '}',
    '% TODO: Summarize how the main estimates hold across alternative specifications, subsamples, and placebo checks.',
    '',
    '\\subsubsection{Alternative Specifications}',
    '% TODO: Report alternative controls, functional forms, clustering, or estimators.',
    '',
    '\\subsubsection{Subsample Stability}',
    '% TODO: Verify stability across subperiods, demographic/regional splits, or excluding outliers.',
    '',
    '\\subsubsection{Placebo Tests}',
    '% TODO: Present falsification checks using pre-treatment outcomes or unaffected groups.',
  ].join(eol);
  const text = padBlock(src, a, b, block, eol);
  const tStart = a + text.indexOf('{' + title + '}') + 1;
  return {
    edits: [{ s: a, e: b, t: text }],
    sel: { a: tStart, b: tStart + title.length },
  };
}

// ---- 3. Audit Appendix Numbering & References ----------------------------------------------------

function collectRefs(masked) {
  const refs = [];
  // \ref, \eqref, \cref, \Cref, \autoref (supports comma-separated keys in \cref/\Cref)
  const reRef = /\\(ref|eqref|cref|Cref|autoref)\*?\{([^}]+)\}/g;
  let m;
  while ((m = reRef.exec(masked))) {
    const cmd = m[1];
    const raw = m[2];
    const parts = raw.split(',');
    let off = m.index + m[0].indexOf('{') + 1;
    for (const part of parts) {
      const k = part.trim();
      if (k) refs.push({ key: k, cmd, pos: off, line: lineOf(masked, off) });
      off += part.length + 1;
    }
  }
  // \hyperref[label]{text}
  const reHyp = /\\hyperref\[([^\]]+)\]/g;
  while ((m = reHyp.exec(masked))) {
    const k = m[1].trim();
    if (k) refs.push({ key: k, cmd: 'hyperref', pos: m.index, line: lineOf(masked, m.index) });
  }
  return refs;
}

export function auditAppendixNumberingAndRefs(src, extraTexts = []) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStart(src, masked);
  const bodyMasked = masked.slice(bStart);
  const appMatch = /\\appendix(?![A-Za-z@*])/.exec(bodyMasked);
  const appPos = appMatch ? bStart + appMatch.index : -1;

  // All labels in current file + extra project .tex files
  const allLabels = new Set();
  const appLabels = [];
  const reLabel = /\\label\{([^}]+)\}/g;
  let m;
  while ((m = reLabel.exec(masked))) {
    const key = m[1].trim();
    if (!key) continue;
    allLabels.add(key);
    if (appPos >= 0 && m.index > appPos) {
      appLabels.push({ key, pos: m.index, line: lineOf(src, m.index) });
    }
  }
  for (const extra of extraTexts) {
    if (typeof extra !== 'string' || extra === src) continue;
    const em = maskIgnoredExtended(extra);
    reLabel.lastIndex = 0;
    while ((m = reLabel.exec(em))) {
      const key = m[1].trim();
      if (key) allLabels.add(key);
    }
  }

  // All refs in current file + extra project .tex files
  const refsHere = collectRefs(masked);
  const refKeysAll = new Set(refsHere.map((r) => r.key));
  for (const extra of extraTexts) {
    if (typeof extra !== 'string' || extra === src) continue;
    for (const r of collectRefs(maskIgnoredExtended(extra))) refKeysAll.add(r.key);
  }

  const rows = [];
  let missingResets = 0;
  let unreferenced = 0;
  let broken = 0;

  if (appPos < 0) {
    const endDoc = masked.indexOf('\\end{document}');
    const pos = endDoc >= 0 ? endDoc : src.length;
    rows.push({
      title: 'WARN · No \\appendix declaration found',
      detail: 'Use "Insert Online Appendix Divider" to start an appendix with A1-style table/figure counters.',
      pos,
      line: lineOf(src, pos),
    });
  } else {
    const afterApp = masked.slice(appPos);
    const appLine = lineOf(src, appPos);
    const checks = [
      { re: /\\setcounter\{table\}\{0\}/, label: 'Missing \\setcounter{table}{0} after \\appendix' },
      { re: /\\renewcommand\*?\{\\thetable\}/, label: 'Missing \\renewcommand{\\thetable}{...} after \\appendix' },
      { re: /\\setcounter\{figure\}\{0\}/, label: 'Missing \\setcounter{figure}{0} after \\appendix' },
      { re: /\\renewcommand\*?\{\\thefigure\}/, label: 'Missing \\renewcommand{\\thefigure}{...} after \\appendix' },
    ];
    for (const c of checks) {
      if (!c.re.test(afterApp)) {
        missingResets++;
        rows.push({
          title: 'WARN · ' + c.label,
          detail: 'line ' + appLine + ' · reset appendix numbering right after \\appendix',
          pos: appPos,
          line: appLine,
        });
      }
    }
    for (const lab of appLabels) {
      if (!refKeysAll.has(lab.key)) {
        unreferenced++;
        rows.push({
          title: 'WARN · Unreferenced appendix label: ' + lab.key,
          detail: 'line ' + lab.line + ' · never cited via \\ref, \\eqref, \\cref, \\autoref, or \\hyperref',
          pos: lab.pos,
          line: lab.line,
        });
      }
    }
  }

  for (const r of refsHere) {
    if (!allLabels.has(r.key)) {
      broken++;
      rows.push({
        title: 'WARN · Broken reference: \\' + r.cmd + '{' + r.key + '}',
        detail: 'line ' + r.line + ' · no matching \\label{' + r.key + '} found in project',
        pos: r.pos,
        line: r.line,
      });
    }
  }

  const issues = rows.length;
  if (!issues) {
    rows.push({
      title: 'PASS · Appendix numbering & references look clean',
      detail: '\\appendix found, table/figure counters reset, ' + appLabels.length + ' appendix label'
        + (appLabels.length === 1 ? '' : 's') + ' referenced, 0 broken refs.',
      pos: appPos >= 0 ? appPos : 0,
      line: appPos >= 0 ? lineOf(src, appPos) : 1,
    });
  }

  return {
    hasAppendix: appPos >= 0,
    appLabels: appLabels.length,
    missingResets,
    unreferenced,
    broken,
    issues,
    rows,
  };
}

export function openAppendixAudit(app, f) {
  if (!app || !app.files || !app.files.size) {
    if (app && app.toast) app.toast('Open a document first.');
    return false;
  }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const extra = [];
  try {
    for (const [k] of app.files) {
      if (k !== f && /\.tex$/i.test(k)) {
        const t = app.src(k);
        if (typeof t === 'string') extra.push(t);
      }
    }
  } catch { /* ignore */ }
  const r = auditAppendixNumberingAndRefs(src, extra);
  const summary = r.hasAppendix
    ? 'Appendix audit: ' + r.missingResets + ' missing reset' + (r.missingResets === 1 ? '' : 's')
      + ' · ' + r.unreferenced + ' unreferenced appendix label' + (r.unreferenced === 1 ? '' : 's')
      + ' · ' + r.broken + ' broken ref' + (r.broken === 1 ? '' : 's')
    : 'Appendix audit: no \\appendix found · ' + r.broken + ' broken ref' + (r.broken === 1 ? '' : 's');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-appendix56-audit', 'Audit Appendix Numbering & References', summary, rows, 'Appendix audit complete.');
}
