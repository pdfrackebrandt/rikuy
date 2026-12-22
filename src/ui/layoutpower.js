// Power-user UI/UX wave 43: Page Geometry, Margins & Columns (Tell Me only).
//   - Toggle Two-Column Layout (twocolumn in \documentclass[...]{...})
//   - Cycle Geometry Margins (1in -> 1.25in -> 0.75in -> 2.5cm -> 1in)
//   - Toggle Landscape Page Block (pdflscape's landscape around a selection or a table/figure)

import { maskIgnoredExtended } from './mathclean.js';
import { scanEnvironments } from '../mathdelims.js';
import { addPackagesEdit, loadedPackages } from './econpower.js';

function eolOf(src) { return src.includes('\r\n') ? '\r\n' : '\n'; }

function preambleEndOf(masked) {
  const bd = /\\begin\s*\{document\}/.exec(masked);
  return bd ? bd.index : masked.length;
}

// One edit adding lines right after \documentclass (or at the top of a preamble-less fragment: null).
function preambleInsert(src, masked, text) {
  const dc = /\\documentclass\s*(?:\[[^\]]*\])?\s*\{[^{}]*\}/.exec(masked);
  if (!dc) {
    if (!/\\begin\s*\{document\}/.test(masked)) return null;
    return { s: 0, e: 0, t: text };
  }
  let at = dc.index + dc[0].length;
  const nl = masked.indexOf('\n', at);
  if (nl >= 0 && /^[ \t]*(?:%.*)?$/.test(masked.slice(at, nl))) at = nl + 1;
  const lead = at > 0 && src[at - 1] !== '\n' ? '\n' : '';
  return { s: at, e: at, t: lead + text };
}

// ---- Toggle Two-Column Layout ------------------------------------------------------------------

export function toggleTwocolumnEdit(src) {
  const masked = maskIgnoredExtended(src);
  const pe = preambleEndOf(masked);
  const dc = /\\documentclass\s*(\[([^\]]*)\])?\s*\{/.exec(masked.slice(0, pe));
  if (!dc) return { error: 'No \\documentclass found in this file (its class options live in the main file).' };
  if (!dc[1]) {
    const at = dc.index + '\\documentclass'.length;
    // keep any spaces: \documentclass [..] is legal but unusual; insert right after the name
    return { edits: [{ s: at, e: at, t: '[twocolumn]' }], on: true };
  }
  const optStart = dc.index + dc[0].indexOf('[');
  const optEnd = optStart + dc[1].length; // after ]
  const opts = dc[2].split(',').map((o) => o.trim()).filter(Boolean);
  const on = opts.includes('twocolumn');
  let next;
  if (on) next = opts.filter((o) => o !== 'twocolumn');
  else next = [...opts.filter((o) => o !== 'onecolumn'), 'twocolumn'];
  const t = next.length ? '[' + next.join(',') + ']' : '';
  return { edits: [{ s: optStart, e: optEnd, t }], on: !on, removedOnecolumn: !on && opts.includes('onecolumn') };
}

// ---- Cycle Geometry Margins --------------------------------------------------------------------

export const MARGIN_PRESETS = ['1in', '1.25in', '0.75in', '2.5cm'];

function nextPreset(cur) {
  const norm = String(cur || '').replace(/\s+/g, '').toLowerCase();
  const i = MARGIN_PRESETS.indexOf(norm);
  return i < 0 ? MARGIN_PRESETS[0] : MARGIN_PRESETS[(i + 1) % MARGIN_PRESETS.length];
}

// margin value inside an option list / \geometry body: returns {s,e,value} of the value
function marginIn(src, s, e) {
  const body = src.slice(s, e);
  const m = /(?:^|[,\[\s])margin\s*=\s*(\{[^}]*\}|[^,\]}]*)/.exec(body);
  if (!m) return null;
  let vs = s + m.index + m[0].length - m[1].length;
  let ve = vs + m[1].length;
  let value = m[1];
  if (value.startsWith('{')) { vs += 1; ve -= 1; value = value.slice(1, -1); }
  // trim trailing spaces of the value
  const trimmed = value.replace(/\s+$/, '');
  ve -= value.length - trimmed.length;
  return { s: vs, e: ve, value: trimmed.trim() };
}

export function cycleGeometryMarginsEdit(src) {
  const masked = maskIgnoredExtended(src);
  const pe = preambleEndOf(masked);
  const pre = masked.slice(0, pe);
  // 1. \usepackage[...]{...,geometry,...}
  const ure = /\\(?:usepackage|RequirePackage)\s*(\[([^\]]*)\])?\s*\{([^}]*)\}/g;
  let geo = null;
  for (let m; (m = ure.exec(pre));) {
    if (m[3].split(',').map((x) => x.trim()).includes('geometry')) { geo = m; break; }
  }
  // 2. \geometry{...}
  const gre = /\\geometry\s*\{/g;
  const geos = [];
  for (let m; (m = gre.exec(masked));) {
    const open = m.index + m[0].length - 1;
    let depth = 0, k = open;
    for (; k < src.length; k++) { if (src[k] === '{') depth++; else if (src[k] === '}') { depth--; if (!depth) break; } }
    geos.push({ s: open + 1, e: k });
  }
  if (geo && geo[1]) {
    const os = geo.index + geo[0].indexOf('[');
    const mv = marginIn(src, os + 1, os + geo[1].length - 1);
    if (mv) {
      const to = nextPreset(mv.value);
      return { edits: [{ s: mv.s, e: mv.e, t: to }], from: mv.value, to, added: false };
    }
  }
  for (const g of geos) {
    const mv = marginIn(src, g.s, g.e);
    if (mv) {
      const to = nextPreset(mv.value);
      return { edits: [{ s: mv.s, e: mv.e, t: to }], from: mv.value, to, added: false };
    }
  }
  if (geo) {
    // geometry loaded without a margin: add margin=1in
    if (geo[1]) {
      const os = geo.index + geo[0].indexOf('[');
      const inner = geo[2];
      const at = os + 1;
      const t = 'margin=' + MARGIN_PRESETS[0] + (inner.trim() ? ', ' : '');
      return { edits: [{ s: at, e: at, t }], from: null, to: MARGIN_PRESETS[0], added: false };
    }
    const at = geo.index + geo[0].indexOf('{', geo[0].indexOf('}') >= 0 ? 0 : 0);
    const brace = masked.indexOf('{', geo.index + (geo[0].startsWith('\\usepackage') ? 11 : 15));
    return { edits: [{ s: brace, e: brace, t: '[margin=' + MARGIN_PRESETS[0] + ']' }], from: null, to: MARGIN_PRESETS[0], added: false };
  }
  if (geos.length) {
    const g = geos[0];
    const inner = src.slice(g.s, g.e);
    const t = 'margin=' + MARGIN_PRESETS[0] + (inner.trim() ? ', ' : '');
    return { edits: [{ s: g.s, e: g.s, t }], from: null, to: MARGIN_PRESETS[0], added: false };
  }
  const ins = preambleInsert(src, masked, '\\usepackage[margin=' + MARGIN_PRESETS[0] + ']{geometry}' + eolOf(src));
  if (!ins) return { error: 'No preamble found in this file: load geometry in the main file.' };
  return { edits: [ins], from: null, to: MARGIN_PRESETS[0], added: true };
}

// ---- Toggle Landscape Page Block ---------------------------------------------------------------

const FLOAT_ENVS = new Set(['table', 'table*', 'figure', 'figure*']);

function lineStartOf(src, pos) { return src.lastIndexOf('\n', Math.max(0, pos - 1)) + 1; }
function lineEndOf(src, pos) { const i = src.indexOf('\n', pos); return i < 0 ? src.length : i; }

export function toggleLandscapeEdit(src, a, b) {
  const eol = eolOf(src);
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const envs = scanEnvironments(src);
  // enclosing landscape -> unwrap
  const land = envs.filter((e) => e.name === 'landscape' && e.beginStart <= lo && hi <= e.endEnd)
    .sort((x, y) => (x.endEnd - x.beginStart) - (y.endEnd - y.beginStart))[0];
  if (land) {
    const edits = [];
    // opening line
    const bs = land.beginStart, be = land.beginEnd;
    const ols = lineStartOf(src, bs), ole = lineEndOf(src, be);
    if (/^[ \t]*$/.test(src.slice(ols, bs)) && /^[ \t\r]*$/.test(src.slice(be, ole))) edits.push({ s: ols, e: Math.min(src.length, ole + 1), t: '' });
    else edits.push({ s: bs, e: be, t: '' });
    const es = land.endStart, ee = land.endEnd;
    const cls = lineStartOf(src, es), cle = lineEndOf(src, ee);
    if (/^[ \t]*$/.test(src.slice(cls, es)) && /^[ \t\r]*$/.test(src.slice(ee, cle))) edits.push({ s: cls, e: Math.min(src.length, cle + 1), t: '' });
    else edits.push({ s: es, e: ee, t: '' });
    return { edits, unwrap: true, caret: Math.max(bs, lo - (edits[0].e - edits[0].s)) };
  }
  let s, e, what;
  if (lo !== hi) {
    s = lo; e = hi; what = 'selection';
    // a selection that cuts through a landscape marker is refused
  } else {
    const fl = envs.filter((x) => FLOAT_ENVS.has(x.name) && x.beginStart <= lo && lo <= x.endEnd)
      .sort((x, y) => (x.endEnd - x.beginStart) - (y.endEnd - y.beginStart))[0];
    if (!fl) return { error: 'Select the content to put on a landscape page, or place the caret inside a table or figure.' };
    s = fl.beginStart; e = fl.endEnd; what = fl.name;
  }
  // expand to whole lines
  const ls = lineStartOf(src, s);
  if (/^[ \t]*$/.test(src.slice(ls, s))) s = ls;
  let le = lineEndOf(src, e);
  if (/^[ \t\r]*$/.test(src.slice(e, le))) e = le < src.length ? le + 1 : le;
  const indent = (src.slice(lineStartOf(src, s), s).match(/^[ \t]*/) || [''])[0];
  const body = src.slice(s, e).replace(/\r?\n$/, '');
  const lead = s > 0 && src[s - 1] !== '\n' ? eol : '';
  const tail = e < src.length || src[e - 1] === '\n' ? eol : '';
  const t = lead + indent + '\\begin{landscape}' + eol + body + eol + indent + '\\end{landscape}' + tail;
  const edits = [{ s, e, t }];
  const have = loadedPackages(src);
  let added = [], pkgLen = 0;
  if (!have.has('pdflscape') && !have.has('lscape')) {
    const pk = addPackagesEdit(src, ['pdflscape']);
    if (pk && pk.s <= s) { edits.push(pk); added = ['pdflscape']; pkgLen = pk.t.length; }
  }
  return { edits, unwrap: false, what, added, caret: s + lead.length + indent.length + '\\begin{landscape}'.length + pkgLen };
}
