// Power-user UI/UX wave 58: TikZ & PGFPlots Diagram & Plot Ergonomics (Tell Me only).
//   - Insert TikZ Diagram Figure Scaffold
//   - Insert PGFPlots Line-Plot Axis Scaffold
//   - Audit TikZ & PGFPlots Syntax, Preamble & Captions (read-only modal with Jump buttons)
// Comments and verbatim are skipped. Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, packages } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { bodyRange } from './secflow.js';

function uniqueDiagramLabel(masked) {
  const used = new Set();
  const re = /\\label\{([^}]+)\}/g;
  let m;
  while ((m = re.exec(masked))) used.add(m[1].trim());
  if (!used.has('fig:diagram')) return 'fig:diagram';
  let k = 2;
  while (used.has('fig:diagram' + k)) k++;
  return 'fig:diagram' + k;
}

// ---- 1. Insert TikZ Diagram Figure Scaffold -----------------------------------------------------

export function insertTikzDiagramScaffoldEdits(src, selA, selB) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const label = uniqueDiagramLabel(masked);
  const captionText = 'Diagram caption.';
  const text = [
    '\\begin{figure}[htbp]',
    '  \\centering',
    '  \\begin{tikzpicture}[>=stealth, node distance=2.2cm]',
    '    \\node[draw, rounded corners] (a) {Node A};',
    '    \\node[draw, rounded corners, right=of a] (b) {Node B};',
    '    \\draw[->] (a) -- (b);',
    '  \\end{tikzpicture}',
    '  \\caption{' + captionText + '}',
    '  \\label{' + label + '}',
    '\\end{figure}',
  ].join('\n');
  const capOffset = text.indexOf(captionText);
  return {
    edits: [{ s: a, e: b, t: text }],
    label,
    sel: { a: a + capOffset, b: a + capOffset + captionText.length },
  };
}

// ---- 2. Insert PGFPlots Line-Plot Axis Scaffold -------------------------------------------------

export function insertPgfplotsAxisScaffoldEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const text = [
    '\\begin{tikzpicture}',
    '  \\begin{axis}[width=0.85\\textwidth, height=6cm, xlabel={$x$}, ylabel={$y$}, grid=major, legend pos=north west]',
    '    \\addplot coordinates {(0,0) (1,1) (2,4)};',
    '    \\legend{Series 1}',
    '  \\end{axis}',
    '\\end{tikzpicture}',
  ].join('\n');
  return {
    edits: [{ s: a, e: b, t: text }],
    caret: a + text.length,
  };
}

// ---- 3. Audit TikZ & PGFPlots Syntax, Preamble & Captions ---------------------------------------

const AXIS_ENVS = new Set(['axis', 'semilogxaxis', 'semilogyaxis', 'loglogaxis']);

function findEnvBlocks(masked, envNames, from, to) {
  const re = /\\(begin|end)\{([A-Za-z*]+)\}/g;
  re.lastIndex = from;
  const stack = [];
  const out = [];
  let m;
  while ((m = re.exec(masked)) && m.index < to) {
    const kind = m[1], name = m[2];
    if (kind === 'begin') {
      stack.push({ name, s: m.index, bodyStart: m.index + m[0].length });
    } else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === name) {
          const open = stack.splice(k, 1)[0];
          if (envNames.has(name)) {
            out.push({
              name,
              s: open.s,
              bodyStart: open.bodyStart,
              endStart: m.index,
              e: m.index + m[0].length,
            });
          }
          break;
        }
      }
    }
  }
  return out;
}

function preamblePackageSet(src) {
  const end = preambleEnd(src);
  const set = new Set();
  if (end < 0) return { end: 0, set };
  for (const p of packages(src, end)) {
    for (const n of p.names) set.add(n.name);
  }
  return { end, set };
}

// Find \draw, \node, \path, \addplot statements missing a trailing ';' inside a block body.
function findMissingSemicolons(src, masked, bodyStart, endStart) {
  const body = masked.slice(bodyStart, endStart);
  const stmtRe = /\\(draw|node|path|addplot)(?![A-Za-z@])/g;
  const nextBoundaryRe = /\\(?:draw|node|path|addplot|coordinate|fill|filldraw|clip|legend|addlegendentry|end\{|begin\{)/g;
  const hits = [];
  let m;
  while ((m = stmtRe.exec(body))) {
    const cmd = m[1];
    const startIdx = m.index;
    const afterCmd = startIdx + m[0].length;
    nextBoundaryRe.lastIndex = afterCmd;
    const nb = nextBoundaryRe.exec(body);
    const limit = nb ? nb.index : body.length;
    const slice = body.slice(afterCmd, limit);
    if (!slice.includes(';')) {
      const absPos = bodyStart + startIdx;
      hits.push({ cmd, pos: absPos, line: lineOf(src, absPos) });
    }
  }
  return hits;
}

export function auditTikzAndPgfplots(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const [bs, be] = bodyRange(src, masked);

  const tikzBlocks = findEnvBlocks(masked, new Set(['tikzpicture']), bs, be);
  const axisBlocks = findEnvBlocks(masked, AXIS_ENVS, bs, be);
  const figureBlocks = findEnvBlocks(masked, new Set(['figure', 'figure*']), bs, be);

  const rows = [];
  const counts = { preamble: 0, semicolons: 0, captions: 0 };

  if (!tikzBlocks.length && !axisBlocks.length) {
    return { rows, tikzCount: 0, axisCount: 0, ...counts };
  }

  const { end: preEnd, set: pkgs } = preamblePackageSet(src);
  const preambleMasked = masked.slice(0, preEnd);

  // 1. Preamble checks
  if (tikzBlocks.length && !pkgs.has('tikz') && !pkgs.has('pgfplots')) {
    counts.preamble++;
    rows.push({
      title: 'Preamble \u00b7 Missing \\usepackage{tikz}',
      detail: 'Found ' + tikzBlocks.length + ' tikzpicture block' + (tikzBlocks.length === 1 ? '' : 's') + ' without \\usepackage{tikz}.',
      pos: tikzBlocks[0].s,
    });
  }
  if (axisBlocks.length && !pkgs.has('pgfplots')) {
    counts.preamble++;
    rows.push({
      title: 'Preamble \u00b7 Missing \\usepackage{pgfplots}',
      detail: 'Found ' + axisBlocks.length + ' pgfplots axis block' + (axisBlocks.length === 1 ? '' : 's') + ' without \\usepackage{pgfplots}.',
      pos: axisBlocks[0].s,
    });
  }
  if ((axisBlocks.length || pkgs.has('pgfplots')) && !/\\pgfplotsset\s*\{[^}]*compat\s*=/.test(preambleMasked)) {
    counts.preamble++;
    rows.push({
      title: 'Preamble \u00b7 Missing \\pgfplotsset{compat=...}',
      detail: 'Add \\pgfplotsset{compat=1.18} in the preamble for consistent PGFPlots rendering.',
      pos: axisBlocks.length ? axisBlocks[0].s : 0,
    });
  }

  // 2. Missing trailing ';' on \draw / \node / \path / \addplot inside tikzpicture blocks
  // (axis blocks inside tikzpicture are covered; standalone axis blocks also checked)
  const checkedRanges = [];
  for (const tb of tikzBlocks) {
    checkedRanges.push([tb.bodyStart, tb.endStart]);
    for (const h of findMissingSemicolons(src, masked, tb.bodyStart, tb.endStart)) {
      counts.semicolons++;
      rows.push({
        title: 'Line ' + h.line + ' \u00b7 \\' + h.cmd + ' missing trailing ";"',
        detail: 'TikZ/PGFPlots \\' + h.cmd + ' statements must end with a semicolon (;).',
        pos: h.pos,
      });
    }
  }
  for (const ab of axisBlocks) {
    const insideTikz = checkedRanges.some(([s, e]) => ab.s >= s && ab.e <= e);
    if (insideTikz) continue;
    for (const h of findMissingSemicolons(src, masked, ab.bodyStart, ab.endStart)) {
      counts.semicolons++;
      rows.push({
        title: 'Line ' + h.line + ' \u00b7 \\' + h.cmd + ' missing trailing ";"',
        detail: 'PGFPlots \\' + h.cmd + ' statements must end with a semicolon (;).',
        pos: h.pos,
      });
    }
  }

  // 3. tikzpicture blocks outside a figure without a caption
  for (const tb of tikzBlocks) {
    const enclosingFig = figureBlocks.find((fb) => fb.s <= tb.s && tb.e <= fb.e);
    if (!enclosingFig) {
      // Check if a \captionof{figure}{...} appears nearby (same local scope, within 250 chars after \end{tikzpicture})
      const nearby = masked.slice(tb.e, Math.min(be, tb.e + 250));
      if (!/\\captionof\s*\{figure\}/.test(nearby)) {
        const line = lineOf(src, tb.s);
        counts.captions++;
        rows.push({
          title: 'Line ' + line + ' \u00b7 tikzpicture outside figure without caption',
          detail: 'Wrap this tikzpicture in \\begin{figure}...\\caption{...}\\end{figure} for numbering and cross-referencing.',
          pos: tb.s,
        });
      }
    }
  }

  rows.sort((x, y) => x.pos - y.pos);
  return { rows, tikzCount: tikzBlocks.length, axisCount: axisBlocks.length, ...counts };
}

export function openTikzPgfplotsAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditTikzAndPgfplots(src);
  if (!r.tikzCount && !r.axisCount) {
    if (app.toast) app.toast('No tikzpicture or pgfplots axis blocks found in ' + f + '.');
    return true;
  }
  if (!r.rows.length) {
    if (app.toast) app.toast('All ' + r.tikzCount + ' TikZ and ' + r.axisCount + ' PGFPlots block(s) look clean.');
    return true;
  }
  const summary = 'TikZ & PGFPlots: ' + r.preamble + ' preamble'
    + ' \u00b7 ' + r.semicolons + ' missing semicolon' + (r.semicolons === 1 ? '' : 's')
    + ' \u00b7 ' + r.captions + ' uncaptioned';
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(
    app,
    f,
    'pop-tikz58-audit',
    'Audit TikZ & PGFPlots Syntax, Preamble & Captions',
    summary,
    rows,
    'No TikZ or PGFPlots issues found.'
  );
}
