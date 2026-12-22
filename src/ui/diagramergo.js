// Power-user UI/UX wave 50: TikZ, PGFPlots & Diagram Ergonomics (Tell Me only).
//   - Insert PGFPlots Axis Scaffold (ensuring pgfplots + \pgfplotsset{compat=1.18})
//   - Insert TikZ Flowchart Scaffold (3-node Input -> Process -> Output, ensuring tikz + arrows.meta,positioning)
//   - Audit TikZ & PGFPlots Diagrams (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { preambleEnd, stripComments, eolOf, usePackages, hasPackage } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function padBlock(src, a, b, block, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n') && !after.startsWith('\r\n');
  return (needLead ? eol : '') + block + (needTrail ? eol : '');
}

function addPreambleWithPackages(mSrc, pkgs, extraLines) {
  const end = preambleEnd(mSrc);
  if (end < 0) return { edits: [], addedPkgs: [], addedExtra: false };
  const eol = eolOf(mSrc);
  const pkgEdits = usePackages(mSrc, pkgs);
  const insertAt = mSrc.lastIndexOf('\n', end - 1) + 1;
  const extraText = extraLines.length ? extraLines.join(eol) + eol : '';
  const out = [];
  let merged = false;
  for (const pe of pkgEdits) {
    if (extraText && pe.s === insertAt && pe.e === insertAt) {
      out.push({ s: insertAt, e: insertAt, t: pe.t + extraText, main: true });
      merged = true;
    } else {
      out.push({ ...pe, main: true });
    }
  }
  if (extraText && !merged) {
    out.push({ s: insertAt, e: insertAt, t: extraText, main: true });
  }
  return { edits: out, addedPkgs: pkgEdits.length ? pkgs : [], addedExtra: extraLines.length > 0 };
}

function hasCompatSetting(mSrc) {
  const end = preambleEnd(mSrc);
  const pre = stripComments(end >= 0 ? mSrc.slice(0, end) : mSrc);
  return /\\pgfplotsset\s*\{[^}]*\bcompat\s*=/.test(pre);
}

function missingTikzLibraries(mSrc, want) {
  const end = preambleEnd(mSrc);
  const pre = stripComments(end >= 0 ? mSrc.slice(0, end) : mSrc);
  const loaded = new Set();
  const re = /\\usetikzlibrary\s*\{([^}]*)\}/g;
  let m;
  while ((m = re.exec(pre))) {
    for (const part of m[1].split(',')) {
      const name = part.trim();
      if (name) loaded.add(name);
    }
  }
  return want.filter((lib) => !loaded.has(lib));
}

// ---- 1. Insert PGFPlots Axis Scaffold ---------------------------------------------------------

export function insertPgfplotsAxisScaffoldEdit(src, selA, selB, mainSrc) {
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const eol = eolOf(src);
  const a = Math.min(selA, selB);
  const b = Math.max(selA, selB);

  const block = [
    '\\begin{tikzpicture}',
    '\\begin{axis}[',
    '  xlabel={$x$},',
    '  ylabel={$y$},',
    '  grid=major,',
    '  legend pos=north west',
    ']',
    '  \\addplot coordinates {(0,0) (1,1) (2,4)};',
    '  \\addlegendentry{Series 1}',
    '\\end{axis}',
    '\\end{tikzpicture}',
  ].join(eol);

  const bodyText = padBlock(src, a, b, block, eol);
  const edits = [{ s: a, e: b, t: bodyText }];

  const end = preambleEnd(mSrc);
  const needCompat = end >= 0 && !hasCompatSetting(mSrc);
  const needPkg = end >= 0 && !hasPackage(mSrc, 'pgfplots', end);
  const pre = addPreambleWithPackages(mSrc, needPkg ? ['pgfplots'] : [], needCompat ? ['\\pgfplotsset{compat=1.18}'] : []);
  for (const pe of pre.edits) edits.push(pe);

  return {
    edits,
    addedPkg: needPkg && pre.edits.length > 0,
    addedCompat: needCompat,
  };
}

// ---- 2. Insert TikZ Flowchart Scaffold --------------------------------------------------------

export function insertTikzFlowchartScaffoldEdit(src, selA, selB, mainSrc) {
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const eol = eolOf(src);
  const a = Math.min(selA, selB);
  const b = Math.max(selA, selB);

  const block = [
    '\\begin{tikzpicture}[',
    '  node distance=1.8cm,',
    '  box/.style={draw, rounded corners, minimum width=2cm, minimum height=0.9cm, align=center},',
    '  arr/.style={-{Stealth[length=2.5mm]}, semithick}',
    ']',
    '  \\node[box] (in) {Input};',
    '  \\node[box, right=of in] (proc) {Process};',
    '  \\node[box, right=of proc] (out) {Output};',
    '  \\draw[arr] (in) -- (proc);',
    '  \\draw[arr] (proc) -- (out);',
    '\\end{tikzpicture}',
  ].join(eol);

  const bodyText = padBlock(src, a, b, block, eol);
  const edits = [{ s: a, e: b, t: bodyText }];

  const end = preambleEnd(mSrc);
  const needPkg = end >= 0 && !hasPackage(mSrc, 'tikz', end) && !hasPackage(mSrc, 'pgfplots', end);
  const missLibs = end >= 0 ? missingTikzLibraries(mSrc, ['arrows.meta', 'positioning']) : [];
  const extra = missLibs.length ? ['\\usetikzlibrary{' + missLibs.join(',') + '}'] : [];
  const pre = addPreambleWithPackages(mSrc, needPkg ? ['tikz'] : [], extra);
  for (const pe of pre.edits) edits.push(pe);

  return {
    edits,
    addedPkg: needPkg && pre.edits.length > 0,
    addedLibs: missLibs,
  };
}

// ---- 3. Audit TikZ & PGFPlots Diagrams (read-only) --------------------------------------------

function findExcessiveDims(snippet) {
  const hits = [];
  const re = /(\d+(?:\.\d+)?)\s*(cm|mm|in|pt)\b/g;
  let m;
  while ((m = re.exec(snippet))) {
    const val = parseFloat(m[1]);
    const unit = m[2];
    const cm = unit === 'cm' ? val : unit === 'mm' ? val / 10 : unit === 'in' ? val * 2.54 : val * 0.0352778;
    if (cm >= 16) hits.push(m[1] + unit);
  }
  return hits;
}

function findEnvBlocks(src, envName) {
  const masked = stripComments(src);
  const blocks = [];
  const openRe = new RegExp('\\\\begin\\{' + envName + '\\}', 'g');
  const closeStr = '\\end{' + envName + '}';
  let m;
  while ((m = openRe.exec(masked))) {
    const start = m.index;
    const endIdx = masked.indexOf(closeStr, start + m[0].length);
    const end = endIdx >= 0 ? endIdx + closeStr.length : Math.min(src.length, start + 2000);
    blocks.push({ env: envName, start, end, line: lineOf(src, start), text: masked.slice(start, end) });
  }
  return blocks;
}

export function auditTikzAndPgfplots(src, mainSrc) {
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const end = preambleEnd(mSrc);
  const hasPgfplots = hasPackage(mSrc, 'pgfplots', end >= 0 ? end : undefined);
  const hasTikz = hasPackage(mSrc, 'tikz', end >= 0 ? end : undefined) || hasPgfplots;
  const hasCompat = hasCompatSetting(mSrc);

  const tikzBlocks = findEnvBlocks(src, 'tikzpicture');
  const axisBlocks = findEnvBlocks(src, 'axis');
  const allBlocks = [...tikzBlocks, ...axisBlocks].sort((a, b) => a.start - b.start);

  const rows = [];
  let issueCount = 0;

  if (allBlocks.length > 0 && !hasTikz) {
    issueCount++;
    rows.push({
      pos: 0,
      line: 1,
      kind: 'missing-pkg',
      title: 'Missing \\usepackage{tikz}',
      detail: 'preamble · document uses tikzpicture/axis without loading tikz or pgfplots',
    });
  }
  if (axisBlocks.length > 0 && !hasPgfplots) {
    issueCount++;
    rows.push({
      pos: 0,
      line: 1,
      kind: 'missing-pkg',
      title: 'Missing \\usepackage{pgfplots}',
      detail: 'preamble · document uses axis environment without loading pgfplots',
    });
  }
  if (axisBlocks.length > 0 && !hasCompat) {
    issueCount++;
    rows.push({
      pos: 0,
      line: 1,
      kind: 'missing-compat',
      title: 'Missing \\pgfplotsset{compat=...}',
      detail: 'preamble · set \\pgfplotsset{compat=1.18} for consistent PGFPlots axis layout',
    });
  }

  for (const blk of allBlocks) {
    const flags = [];
    const dims = findExcessiveDims(blk.text);
    if (dims.length) {
      flags.push('large hardcoded dimension (' + dims.slice(0, 3).join(', ') + ')');
      issueCount++;
    }
    if (blk.env === 'axis' && !hasPgfplots) flags.push('pgfplots not loaded');
    if (blk.env === 'axis' && !hasCompat) flags.push('no compat version');
    if (blk.env === 'tikzpicture' && !hasTikz) flags.push('tikz not loaded');
    rows.push({
      pos: blk.start,
      line: blk.line,
      kind: blk.env,
      title: '\\begin{' + blk.env + '} (line ' + blk.line + ')',
      detail: flags.length ? 'WARN · ' + flags.join(' · ') : 'OK · diagram block looks clean',
    });
  }

  return {
    rows,
    tikzCount: tikzBlocks.length,
    axisCount: axisBlocks.length,
    hasTikz,
    hasPgfplots,
    hasCompat,
    issueCount,
  };
}

export function openTikzPgfplotsAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const mainSrc = app.src(app.main);
  const r = auditTikzAndPgfplots(src, typeof mainSrc === 'string' ? mainSrc : src);
  const total = r.tikzCount + r.axisCount;
  if (!total) {
    if (app.toast) app.toast('No tikzpicture or PGFPlots axis blocks found in this document.');
    return true;
  }
  const summary = 'Diagrams: ' + r.tikzCount + ' tikzpicture, ' + r.axisCount + ' axis'
    + (r.issueCount ? ' · ' + r.issueCount + (r.issueCount === 1 ? ' warning' : ' warnings') : ' · all checks passed');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-diagram-audit50', 'Audit TikZ & PGFPlots Diagrams', summary, rows, 'No tikzpicture or PGFPlots axis blocks found.');
}
