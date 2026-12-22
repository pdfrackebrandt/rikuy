// Power-user UI/UX wave 53: Econometric / Regression Specification & Identification (Tell Me only).
//   - Insert Econometric Regression Equation Scaffold
//   - Insert IV / 2SLS First & Second Stage System (adds amsmath to the main preamble if missing)
//   - Audit Numbered Equations: Labels & References (read-only modal)

import { eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { bodyRange } from './secflow.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { addPackagesEdit } from './econpower.js';

// ---- shared helpers -----------------------------------------------------------------------------

export function collectLabels(src) {
  const out = new Set();
  if (!src) return out;
  const masked = maskIgnoredExtended(src);
  const re = /\\label\s*\{([^{}]+)\}/g;
  for (let m; (m = re.exec(masked));) {
    const raw = src.slice(m.index, m.index + m[0].length).match(/\{([^{}]+)\}/);
    if (raw) out.add(raw[1].trim());
  }
  return out;
}

export function uniqueLabel(base, used) {
  if (!used.has(base)) { used.add(base); return base; }
  let n = 2;
  while (used.has(base + n)) n++;
  used.add(base + n);
  return base + n;
}

export function usedLabels(mainSrc, curSrc) {
  const used = collectLabels(curSrc);
  if (mainSrc && mainSrc !== curSrc) for (const lb of collectLabels(mainSrc)) used.add(lb);
  return used;
}

export function inPreamble(src, a) {
  if (!/\\begin\s*\{document\}/.test(maskIgnoredExtended(src))) return false;
  const masked = maskIgnoredExtended(src);
  const [bs] = bodyRange(src, masked);
  return a < bs;
}

// Pad a block so it sits on its own lines; returns { text, pre } where pre is the leading padding.
export function padBlock(src, a, b, block, eol) {
  const pre = a > 0 && src[a - 1] !== '\n' ? eol : '';
  const post = b < src.length && src[b] !== '\n' ? eol : '';
  return { pre, text: pre + block + post };
}

// Build the edits for inserting a block at [a, b], plus optional main-preamble package additions.
function buildInsert(mainSrc, curSrc, sameFile, a, b, pkgs, makeLines, caretToken) {
  if (inPreamble(curSrc, a)) return { error: 'in-preamble' };
  const eol = eolOf(curSrc);
  const made = makeLines(eol);
  const { pre, text } = padBlock(curSrc, a, b, made.lines.join(eol), eol);
  const edits = [];
  let shift = 0;
  let added = [];
  if (pkgs && pkgs.length && typeof mainSrc === 'string') {
    const pk = addPackagesEdit(mainSrc, pkgs);
    if (pk) {
      edits.push({ s: pk.s, e: pk.e, t: pk.t, main: true });
      added = pk.missing || pkgs;
      if (sameFile && pk.s <= a) shift = pk.t.length;
    }
  }
  edits.push({ s: a, e: b, t: text });
  let pos = a + shift + text.length;
  if (caretToken) {
    const rel = text.indexOf(caretToken);
    if (rel >= 0) pos = a + shift + rel + caretToken.length;
  }
  return { edits, pos, labels: made.labels, added };
}

// ---- 1. Insert Econometric Regression Equation Scaffold ------------------------------------------

export function insertRegressionSpecEdits(mainSrc, curSrc, sameFile, a, b) {
  const used = usedLabels(mainSrc, curSrc);
  const label = uniqueLabel('eq:spec', used);
  return buildInsert(mainSrc, curSrc, sameFile, a, b, [], (eol) => ({
    labels: [label],
    lines: [
      '\\begin{equation}',
      "  Y_{it} = \\alpha_i + \\gamma_t + \\beta D_{it} + X_{it}'\\delta + \\varepsilon_{it}",
      '  \\label{' + label + '}',
      '\\end{equation}',
    ],
  }), '\\label{' + label + '}');
}

// ---- 2. Insert IV / 2SLS First & Second Stage System ---------------------------------------------

export function insertIvFirstStageEdits(mainSrc, curSrc, sameFile, a, b) {
  const used = usedLabels(mainSrc, curSrc);
  const first = uniqueLabel('eq:firststage', used);
  const second = uniqueLabel('eq:secondstage', used);
  const r = buildInsert(mainSrc, curSrc, sameFile, a, b, ['amsmath'], (eol) => ({
    labels: [first, second],
    lines: [
      '\\begin{align}',
      "  D_{it} &= \\pi_0 + \\pi_1 Z_{it} + X_{it}'\\pi_2 + \\nu_{it} \\label{" + first + '} \\\\',
      "  Y_{it} &= \\beta_0 + \\beta_1 \\hat{D}_{it} + X_{it}'\\delta + \\varepsilon_{it} \\label{" + second + '}',
      '\\end{align}',
    ],
  }), '\\end{align}');
  if (r.labels) { r.first = r.labels[0]; r.second = r.labels[1]; }
  return r;
}

// ---- 3. Audit Numbered Equations: Labels & References (read-only) --------------------------------

const EQ_ENVS = new Set(['equation', 'align', 'gather', 'multline']);
const ROW_ENVS = new Set(['align', 'gather']);

function scanEqEnvs(masked) {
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
          if (EQ_ENVS.has(env)) out.push({ env, s: open.s, bodyS: open.bodyS, bodyE: m.index, e: m.index + m[0].length });
          break;
        }
      }
    }
  }
  out.sort((x, y) => x.s - y.s);
  return out;
}

export function collectReferencedLabels(src, masked) {
  const refs = new Set();
  const re = /\\(?:eq|page|auto|name|c|C|cpage|Cpage|v|V|f|F)?ref\*?\s*(?:\[[^\]]*\])?\s*\{([^{}]+)\}/g;
  for (let m; (m = re.exec(masked));) {
    const raw = src.slice(m.index, m.index + m[0].length).match(/\{([^{}]+)\}\s*$/);
    if (!raw) continue;
    for (const part of raw[1].split(',')) {
      const k = part.trim();
      if (k) refs.add(k);
    }
  }
  return refs;
}

// Split an align/gather body into rows at top-level \\ (ignoring nested environments and groups).
function splitRows(masked, s, e) {
  const rows = [];
  let depth = 0, start = s;
  for (let i = s; i < e; i++) {
    const c = masked[i];
    if (c !== '\\') { if (c === '{') depth++; else if (c === '}') depth = Math.max(0, depth - 1); continue; }
    const nx = masked[i + 1];
    if (nx === '\\') {
      if (depth === 0) { rows.push([start, i]); start = i + 2; }
      i++;
      continue;
    }
    if (/[A-Za-z]/.test(nx || '')) {
      let j = i + 1;
      while (j < e && /[A-Za-z]/.test(masked[j])) j++;
      const cmd = masked.slice(i + 1, j);
      if (cmd === 'begin') depth++;
      else if (cmd === 'end') depth = Math.max(0, depth - 1);
      i = j - 1;
      continue;
    }
    i++;
  }
  rows.push([start, e]);
  return rows.filter(([rs, re]) => masked.slice(rs, re).trim().length);
}

function labelsIn(src, masked, s, e) {
  const out = [];
  const re = /\\label\s*\{([^{}]+)\}/g;
  re.lastIndex = s;
  for (let m; (m = re.exec(masked)) && m.index < e;) {
    const raw = src.slice(m.index, m.index + m[0].length).match(/\{([^{}]+)\}/);
    if (raw) out.push(raw[1].trim());
  }
  return out;
}

export function auditEquationLabelsAndRefs(src) {
  const masked = maskIgnoredExtended(src);
  const hasDoc = /\\begin\s*\{document\}/.test(masked);
  const [bs, be] = hasDoc ? bodyRange(src, masked) : [0, src.length];
  const refs = collectReferencedLabels(src, masked);
  const rows = [];
  let total = 0, noLabel = 0, unreferenced = 0;
  for (const env of scanEqEnvs(masked)) {
    if (env.s < bs || env.e > be) continue;
    const units = ROW_ENVS.has(env.env) ? splitRows(masked, env.bodyS, env.bodyE) : [[env.bodyS, env.bodyE]];
    let k = 0;
    for (const [rs, re] of units) {
      const seg = masked.slice(rs, re);
      if (/\\(?:nonumber|notag)(?![A-Za-z@])/.test(seg)) continue;
      k++;
      total++;
      const labels = labelsIn(src, masked, rs, re);
      const flags = [];
      const notes = [];
      if (!labels.length) { flags.push('NO LABEL'); notes.push('numbered equation without \\label'); noLabel++; }
      else {
        const missing = labels.filter((l) => !refs.has(l));
        if (missing.length) {
          flags.push('UNREFERENCED');
          notes.push(missing.map((l) => '\\label{' + l + '}').join(', ') + ' never referenced');
          unreferenced++;
        } else notes.push('referenced');
      }
      const pos = env.s === env.s && units.length === 1 ? env.s : rs + (seg.length - seg.replace(/^\s+/, '').length);
      const line = lineOf(src, pos);
      const preview = src.slice(rs, re).replace(/\\label\s*\{[^{}]*\}/g, '').replace(/\s+/g, ' ').trim();
      const short = preview.length > 40 ? preview.slice(0, 39) + '…' : preview;
      const tag = '\\begin{' + env.env + '}' + (units.length > 1 || ROW_ENVS.has(env.env) ? ' row ' + k : '');
      rows.push({
        pos, line, labels, flags,
        title: tag + (short ? ' · ' + short : '') + ' · ' + (flags.length ? flags.join(' · ') : 'OK'),
        detail: 'line ' + line + (labels.length ? ' · ' + labels.join(', ') : '') + ' · ' + notes.join('; '),
      });
    }
  }
  const issueCount = rows.filter((r) => r.flags.length).length;
  return { rows, total, issueCount, noLabel, unreferenced };
}

export function openEquationLabelAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditEquationLabelsAndRefs(src);
  if (!r.total) { app.toast('No numbered equation environments found in this document.'); return true; }
  const parts = [];
  if (r.noLabel) parts.push(r.noLabel + ' missing label');
  if (r.unreferenced) parts.push(r.unreferenced + ' unreferenced');
  const summary = 'Equation audit: ' + r.issueCount + (r.issueCount === 1 ? ' issue' : ' issues') + ' across ' + r.total + (r.total === 1 ? ' numbered equation' : ' numbered equations') + (parts.length ? ' (' + parts.join(', ') + ')' : ' — all clean');
  const popRows = r.rows.map((it) => ({ title: it.title, detail: it.detail, pos: it.pos, line: it.line, f }));
  return openAuditPop(app, f, 'pop-equation-audit53', 'Numbered Equations: Labels & References', summary, popRows, 'No numbered equation environments found in this document.');
}
