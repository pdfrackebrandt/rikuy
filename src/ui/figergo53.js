// Power-user UI/UX wave 53: Figures, Subfigures & Graphics Hygiene (Tell Me only).
//   - Insert Two-Panel Subfigure Layout (adds graphicx + subcaption to the main preamble if missing)
//   - Cycle \includegraphics Width Preset (0.5\textwidth -> 0.75\textwidth -> 0.9\textwidth -> \linewidth -> \textwidth)
//   - Audit Figures: Graphics Paths, Captions & Labels (read-only modal)

import { eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { bodyRange } from './secflow.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { addPackagesEdit } from './econpower.js';
import { usedLabels, uniqueLabel, inPreamble, padBlock, collectReferencedLabels } from './regspec53.js';

// ---- 1. Insert Two-Panel Subfigure Layout --------------------------------------------------------

export function insertTwoPanelSubfigureEdits(mainSrc, curSrc, sameFile, a, b) {
  if (inPreamble(curSrc, a)) return { error: 'in-preamble' };
  const eol = eolOf(curSrc);
  const used = usedLabels(mainSrc, curSrc);
  const panels = uniqueLabel('fig:panels', used);
  const pa = uniqueLabel('fig:panel-a', used);
  const pb = uniqueLabel('fig:panel-b', used);
  const lines = [
    '\\begin{figure}[htbp]',
    '  \\centering',
    '  \\begin{subfigure}[b]{0.48\\textwidth}',
    '    \\centering',
    '    \\includegraphics[width=\\textwidth]{example-image-a}',
    '    \\caption{Panel A}',
    '    \\label{' + pa + '}',
    '  \\end{subfigure}',
    '  \\hfill',
    '  \\begin{subfigure}[b]{0.48\\textwidth}',
    '    \\centering',
    '    \\includegraphics[width=\\textwidth]{example-image-b}',
    '    \\caption{Panel B}',
    '    \\label{' + pb + '}',
    '  \\end{subfigure}',
    '  \\caption{Caption for the two-panel figure}',
    '  \\label{' + panels + '}',
    '\\end{figure}',
  ];
  const { text } = padBlock(curSrc, a, b, lines.join(eol), eol);
  const edits = [];
  let shift = 0;
  let added = [];
  if (typeof mainSrc === 'string') {
    const pk = addPackagesEdit(mainSrc, ['graphicx', 'subcaption']);
    if (pk) {
      edits.push({ s: pk.s, e: pk.e, t: pk.t, main: true });
      added = pk.missing || [];
      if (sameFile && pk.s <= a) shift = pk.t.length;
    }
  }
  edits.push({ s: a, e: b, t: text });
  const token = '\\caption{Caption for the two-panel figure}';
  const rel = text.indexOf(token);
  const sel = rel >= 0
    ? { a: a + shift + rel + '\\caption{'.length, b: a + shift + rel + token.length - 1 }
    : null;
  return { edits, sel, label: panels, panelLabels: [pa, pb], added };
}

// ---- 2. Cycle \includegraphics Width Preset ------------------------------------------------------

export const WIDTH_PRESETS_53 = ['0.5\\textwidth', '0.75\\textwidth', '0.9\\textwidth', '\\linewidth', '\\textwidth'];
const FIG_ENVS = new Set(['figure', 'figure*', 'wrapfigure', 'SCfigure', 'subfigure']);

function matchDelim(s, open, oc, cc) {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') { i++; continue; }
    if (c === oc) depth++;
    else if (c === cc) { depth--; if (depth === 0) return i; }
  }
  return -1;
}

export function scanIncludegraphics53(src, masked) {
  const out = [];
  const re = /\\includegraphics\*?/g;
  for (let m; (m = re.exec(masked));) {
    let k = m.index + m[0].length;
    while (k < masked.length && /[ \t]/.test(masked[k])) k++;
    let optStart = -1, optEnd = -1;
    if (masked[k] === '[') {
      const close = matchDelim(masked, k, '[', ']');
      if (close < 0) continue;
      optStart = k; optEnd = close;
      k = close + 1;
      while (k < masked.length && /[ \t]/.test(masked[k])) k++;
    }
    if (masked[k] !== '{') continue;
    const pathClose = matchDelim(masked, k, '{', '}');
    if (pathClose < 0) continue;
    out.push({ cmdStart: m.index, cmdEnd: pathClose + 1, optStart, optEnd, pathOpen: k, pathClose, path: src.slice(k + 1, pathClose) });
  }
  return out;
}

function scanEnvs(masked, envs) {
  const out = [];
  const stack = [];
  const re = /\\(begin|end)\s*\{([A-Za-z]+\*?)\}/g;
  for (let m; (m = re.exec(masked));) {
    const env = m[2];
    if (m[1] === 'begin') stack.push({ env, s: m.index, bodyS: m.index + m[0].length });
    else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].env === env) {
          const open = stack.splice(i, 1)[0];
          if (envs.has(env)) out.push({ env, s: open.s, bodyS: open.bodyS, bodyE: m.index, e: m.index + m[0].length });
          break;
        }
      }
    }
  }
  out.sort((x, y) => x.s - y.s);
  return out;
}

function splitOptions(raw) {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}') depth = Math.max(0, depth - 1);
    else if (c === ',' && depth === 0) { parts.push({ s: start, e: i, text: raw.slice(start, i) }); start = i + 1; }
  }
  parts.push({ s: start, e: raw.length, text: raw.slice(start) });
  return parts;
}

const normWidth = (w) => w.replace(/\s+/g, '');

export function cycleIncludegraphicsWidth53Edit(src, a, b) {
  const masked = maskIgnoredExtended(src);
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const cmds = scanIncludegraphics53(src, masked);
  let target = cmds.find((c) => c.cmdStart <= lo && hi <= c.cmdEnd) || null;
  if (!target && hi > lo) target = cmds.find((c) => c.cmdStart < hi && c.cmdEnd > lo) || null;
  if (!target) {
    // enclosing figure: use the \includegraphics at/after the caret, else the last one before it
    const figs = scanEnvs(masked, FIG_ENVS).filter((f) => f.s <= lo && hi <= f.e);
    if (figs.length) {
      const fig = figs.reduce((x, y) => (y.e - y.s < x.e - x.s ? y : x));
      const inside = cmds.filter((c) => c.cmdStart >= fig.s && c.cmdEnd <= fig.e);
      target = inside.find((c) => c.cmdStart >= lo) || inside[inside.length - 1] || null;
    }
  }
  if (!target) {
    const lineStart = src.lastIndexOf('\n', lo - 1) + 1;
    const nl = src.indexOf('\n', lo);
    const lineEnd = nl < 0 ? src.length : nl;
    target = cmds.find((c) => c.cmdStart >= lineStart && c.cmdStart <= lineEnd) || null;
  }
  if (!target) return { error: 'Place the caret on an \\includegraphics{...} or inside a figure containing one.' };

  const P = WIDTH_PRESETS_53;
  if (target.optStart < 0) {
    const ins = '[width=' + P[1] + ']';
    return { edits: [{ s: target.pathOpen, e: target.pathOpen, t: ins }], oldWidth: null, nextWidth: P[1], caret: target.pathOpen + ins.length };
  }
  const rawOpts = src.slice(target.optStart + 1, target.optEnd);
  if (!rawOpts.trim()) {
    const ins = 'width=' + P[1];
    return { edits: [{ s: target.optStart + 1, e: target.optEnd, t: ins }], oldWidth: null, nextWidth: P[1], caret: target.optStart + 1 + ins.length };
  }
  for (const part of splitOptions(rawOpts)) {
    const m = /^(\s*width\s*=\s*)([\s\S]*?)(\s*)$/.exec(part.text);
    if (!m) continue;
    const oldVal = m[2].trim();
    const idx = P.findIndex((p) => normWidth(p) === normWidth(oldVal));
    const nextWidth = idx >= 0 ? P[(idx + 1) % P.length] : P[0];
    const valStart = target.optStart + 1 + part.s + m[1].length;
    const valEnd = target.optStart + 1 + part.e - m[3].length;
    return { edits: [{ s: valStart, e: valEnd, t: nextWidth }], oldWidth: oldVal, nextWidth, caret: valStart + nextWidth.length };
  }
  const ins = 'width=' + P[1] + ', ';
  const at = target.optStart + 1;
  return { edits: [{ s: at, e: at, t: ins }], oldWidth: null, nextWidth: P[1], caret: at + ins.length };
}

// ---- 3. Audit Figures: Graphics Paths, Captions & Labels (read-only) -----------------------------

const AUDIT_FIG_ENVS = new Set(['figure', 'figure*', 'wrapfigure']);

function isAbsolutePath(p) {
  const t = p.trim().replace(/^["']|["']$/g, '');
  return /^[\/\\]/.test(t) || /^[A-Za-z]:[\/\\]/.test(t) || /^~[\/\\]/.test(t) || /^file:/i.test(t);
}

// Blank nested subfigure/subtable bodies so inner captions/labels don't stand in for the outer float's.
function maskInnerSubfloats(slice) {
  const arr = slice.split('');
  const stack = [];
  const re = /\\(begin|end)\s*\{(subfigure|subtable|minipage)\*?\}/g;
  for (let m; (m = re.exec(slice));) {
    if (m[1] === 'begin') stack.push(m.index);
    else if (stack.length) {
      const start = stack.pop();
      if (stack.length) continue;
      const end = m.index + m[0].length;
      for (let i = start; i < end; i++) if (arr[i] !== '\n') arr[i] = ' ';
    }
  }
  return arr.join('');
}

export function auditFiguresGraphicsAndCaptions(src) {
  const masked = maskIgnoredExtended(src);
  const hasDoc = /\\begin\s*\{document\}/.test(masked);
  const [bs, be] = hasDoc ? bodyRange(src, masked) : [0, src.length];
  const refs = collectReferencedLabels(src, masked);
  const figs = scanEnvs(masked, AUDIT_FIG_ENVS).filter((f) => f.s >= bs && f.e <= be);
  // drop figures nested inside another audited figure (rare)
  const top = figs.filter((f) => !figs.some((g) => g !== f && g.s < f.s && f.e <= g.e));
  const rows = [];
  let noGraphics = 0, noCaption = 0, noLabel = 0, unreferenced = 0, absPaths = 0;
  for (const f of top) {
    const slice = masked.slice(f.s, f.e);
    const outer = maskInnerSubfloats(slice);
    const graphics = scanIncludegraphics53(src, masked).filter((c) => c.cmdStart >= f.s && c.cmdEnd <= f.e);
    const hasTikz = /\\begin\s*\{(?:tikzpicture|pgfpicture|picture)\}|\\includegraphics|\\input\s*\{|\\includesvg/.test(slice);
    const flags = [], notes = [];
    if (!graphics.length && !hasTikz) { flags.push('NO GRAPHICS'); notes.push('missing \\includegraphics'); noGraphics++; }
    if (!/\\caption\s*\*?\s*(?:\[|\{)/.test(outer) && !/\\captionof\s*\{figure\}/.test(outer)) { flags.push('NO CAPTION'); notes.push('missing \\caption'); noCaption++; }
    const labelMatches = [...outer.matchAll(/\\label\s*\{([^{}]+)\}/g)].map((m) => m[1].trim());
    const figLabels = labelMatches.filter((l) => /^fig:/i.test(l));
    if (!figLabels.length) {
      flags.push('NO FIG LABEL');
      notes.push(labelMatches.length ? 'label "' + labelMatches[0] + '" lacks fig: prefix' : 'missing \\label{fig:...}');
      noLabel++;
    } else {
      const missing = figLabels.filter((l) => !refs.has(l));
      if (missing.length === figLabels.length) {
        flags.push('UNREFERENCED');
        notes.push(missing.map((l) => '\\label{' + l + '}').join(', ') + ' never referenced');
        unreferenced++;
      }
    }
    const abs = graphics.filter((c) => isAbsolutePath(c.path));
    if (abs.length) { flags.push('ABSOLUTE PATH'); notes.push('absolute path ' + abs.map((c) => '"' + c.path.trim() + '"').join(', ')); absPaths++; }
    const line = lineOf(src, f.s);
    rows.push({
      pos: f.s, line, flags,
      title: '\\begin{' + f.env + '}' + (figLabels.length ? ' · ' + figLabels[0] : '') + ' · ' + (flags.length ? flags.join(' · ') : 'OK'),
      detail: 'line ' + line + ' · ' + (notes.length ? notes.join('; ') : 'graphics, caption, fig: label and reference present'),
    });
  }
  const issueCount = rows.filter((r) => r.flags.length).length;
  return { rows, total: top.length, issueCount, noGraphics, noCaption, noLabel, unreferenced, absPaths };
}

export function openFiguresGraphicsAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditFiguresGraphicsAndCaptions(src);
  if (!r.total) { app.toast('No figure environments found in this document.'); return true; }
  const parts = [];
  if (r.noGraphics) parts.push(r.noGraphics + ' missing graphics');
  if (r.noCaption) parts.push(r.noCaption + ' missing caption');
  if (r.noLabel) parts.push(r.noLabel + ' missing fig: label');
  if (r.unreferenced) parts.push(r.unreferenced + ' unreferenced');
  if (r.absPaths) parts.push(r.absPaths + ' absolute path' + (r.absPaths === 1 ? '' : 's'));
  const summary = 'Figure audit: ' + r.issueCount + (r.issueCount === 1 ? ' issue' : ' issues') + ' across ' + r.total + (r.total === 1 ? ' figure' : ' figures') + (parts.length ? ' (' + parts.join(', ') + ')' : ' — all clean');
  const popRows = r.rows.map((it) => ({ title: it.title, detail: it.detail, pos: it.pos, line: it.line, f }));
  return openAuditPop(app, f, 'pop-figures-audit53', 'Figures: Graphics Paths, Captions & Labels', summary, popRows, 'No figure environments found in this document.');
}
