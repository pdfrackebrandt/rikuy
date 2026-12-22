// Power-user UI/UX wave 61: Floats, Placement Specifiers & Caption/Label Order Ergonomics (Tell Me only).
//   - Cycle Enclosing Float Placement Spec: [htbp] -> [tbp] -> [H] -> [!htbp] -> [htbp] (adds [htbp] if omitted)
//   - Fix Enclosing Float Label After Caption (moves a \label that precedes \caption to right after it)
//   - Audit Float Placements & Label Order (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { scanEnvironments } from '../mathdelims.js';
import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

const FLOATS = new Set(['figure', 'figure*', 'table', 'table*']);
export const PLACEMENT_SPEC_CYCLE = ['htbp', 'tbp', 'H', '!htbp'];

function balanced(s, i, o = '{', c = '}') {
  if (s[i] !== o) return -1;
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '\\') { k++; continue; }
    if (s[k] === o) d++;
    else if (s[k] === c && --d === 0) return k + 1;
    else if (o === '[' && s[k] === '{') { const e = balanced(s, k); if (e < 0) return -1; k = e - 1; }
  }
  return -1;
}

function allFloats(src) {
  return scanEnvironments(src).filter((e) => FLOATS.has(e.name));
}

export function enclosingFloat61(src, a, b = a) {
  const envs = allFloats(src);
  const pick = (pos) => {
    let best = null;
    for (const e of envs) {
      if (e.beginStart <= pos && pos <= e.endEnd && (!best || e.endEnd - e.beginStart < best.endEnd - best.beginStart)) best = e;
    }
    return best;
  };
  let env = pick(a) || (b > a ? pick(b) : null);
  if (!env && b > a) env = envs.filter((e) => e.beginStart >= a && e.endEnd <= b).sort((x, y) => x.beginStart - y.beginStart)[0] || null;
  return env;
}

function placementOf(masked, env) {
  let i = env.beginRawEnd;
  while (masked[i] === ' ' || masked[i] === '\t') i++;
  if (masked[i] !== '[') return null;
  const e = balanced(masked, i, '[', ']');
  if (e < 0) return null;
  return { s: i, e, spec: masked.slice(i + 1, e - 1).replace(/\s+/g, '') };
}

// ---- 1. Cycle Enclosing Float Placement Spec ----------------------------------------------------

export function cycleFloatPlacementSpecEdits(src, a, b = a) {
  const env = enclosingFloat61(src, a, b);
  if (!env) return { error: 'nofloat' };
  const masked = maskIgnoredExtended(src);
  const p = placementOf(masked, env);
  if (!p) {
    return { edits: [{ s: env.beginRawEnd, e: env.beginRawEnd, t: '[htbp]' }], from: null, next: 'htbp', name: env.name };
  }
  const k = PLACEMENT_SPEC_CYCLE.indexOf(p.spec);
  const next = k < 0 ? 'htbp' : PLACEMENT_SPEC_CYCLE[(k + 1) % PLACEMENT_SPEC_CYCLE.length];
  return { edits: [{ s: p.s, e: p.e, t: '[' + next + ']' }], from: p.spec, next, name: env.name };
}

// ---- caption / label discovery at the float's own nesting level ---------------------------------

// Commands \caption / \label directly inside the float (not inside nested environments such as subfigure or minipage).
function ownCommands(masked, env) {
  const body = masked.slice(env.beginEnd, env.endStart);
  const re = /\\(begin|end)\{([A-Za-z*]+)\}|\\(caption|label)\*?\s*(?=[\[{])/g;
  let depth = 0;
  const caps = [], labels = [];
  let m;
  while ((m = re.exec(body))) {
    if (m[1] === 'begin') { depth++; continue; }
    if (m[1] === 'end') { depth = Math.max(0, depth - 1); continue; }
    if (depth !== 0) continue;
    const abs = env.beginEnd + m.index;
    let i = abs + m[0].length;
    let optS = -1;
    if (masked[i] === '[') { optS = i; const e = balanced(masked, i, '[', ']'); if (e < 0) continue; i = e; while (masked[i] === ' ' || masked[i] === '\t') i++; }
    if (masked[i] !== '{') continue;
    const e = balanced(masked, i);
    if (e < 0) continue;
    const item = { kind: m[3], s: abs, argS: i, e, text: masked.slice(i + 1, e - 1) };
    if (m[3] === 'caption') caps.push(item); else labels.push(item);
  }
  return { caps, labels };
}

// ---- 2. Fix Enclosing Float Label After Caption -------------------------------------------------

export function fixFloatLabelAfterCaptionEdits(src, a, b = a) {
  const env = enclosingFloat61(src, a, b);
  if (!env) return { error: 'nofloat' };
  const masked = maskIgnoredExtended(src);
  const { caps, labels } = ownCommands(masked, env);
  if (!caps.length) return { error: 'nocaption', name: env.name };
  if (!labels.length) return { error: 'nolabel', name: env.name };
  const cap = caps[0];
  const before = labels.filter((l) => l.s < cap.s);
  if (!before.length) return { clean: true, name: env.name, label: labels[0].text };
  const lab = before[0];
  const labelText = src.slice(lab.s, lab.e);
  // removal span: the label, plus the rest of its line when it sits alone on that line
  let rs = lab.s, re = lab.e;
  const ls = src.lastIndexOf('\n', lab.s - 1) + 1;
  let le = src.indexOf('\n', lab.e);
  if (le < 0) le = src.length;
  const aloneOnLine = !src.slice(ls, lab.s).trim() && !src.slice(lab.e, le).trim();
  if (aloneOnLine) {
    rs = ls;
    re = le < src.length ? le + 1 : le;
    if (le >= src.length && ls > 0) rs = ls - 1; // last line: drop the preceding newline instead
  } else {
    // drop one separating space after the label (or before it)
    if (src[re] === ' ' || src[re] === '\t') re++;
    else if (rs > 0 && (src[rs - 1] === ' ' || src[rs - 1] === '\t')) rs--;
  }
  // insertion: right after the caption, on its own line with the caption's indentation when the caption ends its line
  let ins, text;
  let ce = cap.e;
  let k = ce;
  while (src[k] === ' ' || src[k] === '\t') k++;
  const capLs = src.lastIndexOf('\n', cap.s - 1) + 1;
  const indent = /^[ \t]*/.exec(src.slice(capLs, cap.s))[0];
  if (src[k] === '\n' || k >= src.length) {
    if (aloneOnLine || src[k] === '\n') { ins = k; text = '\n' + indent + labelText; }
    else { ins = cap.e; text = ' ' + labelText; }
  } else if (src[k] === '%') {
    let ke = src.indexOf('\n', k);
    if (ke < 0) ke = src.length;
    ins = ke; text = '\n' + indent + labelText;
  } else {
    ins = cap.e; text = ' ' + labelText;
  }
  if (ins >= rs && ins <= re) return { clean: true, name: env.name };
  return {
    edits: [{ s: rs, e: re, t: '' }, { s: ins, e: ins, t: text }],
    name: env.name,
    label: lab.text,
    caret: ins > re ? ins - (re - rs) + text.length : ins + text.length,
  };
}

// ---- 3. Audit Float Placements & Label Order ----------------------------------------------------

export function auditFloatPlacementsAndLabels(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const floats = allFloats(masked);
  const rows = [];
  const counts = { order: 0, hOnly: 0, centering: 0, caption: 0, label: 0 };
  floats.sort((x, y) => x.beginStart - y.beginStart);
  for (const env of floats) {
    const line = lineOf(src, env.beginStart);
    const { caps, labels } = ownCommands(masked, env);
    const push = (key, title, detail, pos) => {
      counts[key]++;
      rows.push({ title: 'Line ' + lineOf(src, pos) + ' \u00b7 ' + env.name + ' ' + title, detail, pos, line: lineOf(src, pos) });
    };
    const p = placementOf(masked, env);
    if (p && /^h!?$|^!h$/.test(p.spec)) {
      push('hOnly', 'uses [' + p.spec + ']-only placement', 'An [h]-only specifier often triggers "float too large" or moves; prefer [htbp].', p.s);
    }
    if (!caps.length) {
      push('caption', 'has no \\caption', 'Add \\caption{...} so the float is numbered and listed.', env.beginStart);
    }
    if (!labels.length) {
      push('label', 'has no \\label', 'Add \\label{...} right after \\caption{...} for cross-references.', caps.length ? caps[0].s : env.beginStart);
    }
    if (caps.length && labels.length) {
      const bad = labels.find((l) => l.s < caps[0].s);
      if (bad) push('order', 'has \\label before \\caption', '\\label{' + bad.text + '} precedes \\caption; the reference would point to the previous counter. Move it after the caption.', bad.s);
    }
    const body = masked.slice(env.beginEnd, env.endStart);
    if (!/\\centering(?![A-Za-z])|\\begin\{center\}/.test(body)) {
      push('centering', 'has no \\centering', 'Add \\centering after \\begin{' + env.name + '} to centre the float content.', env.beginStart);
    }
    void line;
  }
  rows.sort((x, y) => x.pos - y.pos || x.title.localeCompare(y.title));
  return { rows, floatCount: floats.length, ...counts };
}

export function openFloatPlacementsAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditFloatPlacementsAndLabels(src);
  if (!r.floatCount) { if (app.toast) app.toast('No figure or table floats found in ' + f + '.'); return true; }
  if (!r.rows.length) {
    if (app.toast) app.toast('All ' + r.floatCount + ' figure/table float' + (r.floatCount === 1 ? '' : 's') + ' look clean.');
    return true;
  }
  const summary = 'Floats: ' + r.floatCount + ' checked \u00b7 ' + r.order + ' label before caption \u00b7 ' + r.hOnly + ' [h]-only'
    + ' \u00b7 ' + r.centering + ' missing \\centering \u00b7 ' + r.caption + ' missing \\caption \u00b7 ' + r.label + ' missing \\label';
  return openAuditPop(app, f, 'pop-floats61-audit', 'Audit Float Placements & Label Order', summary,
    r.rows.map((it) => ({ ...it, f })), 'No float placement or label-order issues found.');
}
