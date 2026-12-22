// Power-user UI/UX wave 65: Cross-Reference & Unreferenced-Float Hygiene (Tell Me only).
//   - Insert Reference to Nearest Preceding Label (\cref / \eqref / \ref)
//   - Insert List of Figures & List of Tables (skips any already present)
//   - Audit Unreferenced Floats & Equations (read-only)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { bodyRange } from './secflow.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function eolOf(src) { return src.includes('\r\n') ? '\r\n' : '\n'; }

export function cleverefLoaded(app, f, src) {
  const has = (t) => /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\]\s*)*\{[^}]*\bcleveref\b[^}]*\}/.test(String(t || ''));
  if (has(src)) return true;
  try {
    if (app && app.files) {
      for (const k of app.files.keys()) {
        if (k === f) continue;
        if (/\.tex$/i.test(k) && has(app.src(k))) return true;
      }
    }
  } catch (_) { /* ignore */ }
  return false;
}

// ---- 1. Insert Reference to Nearest Preceding Label ----------------------------------------------

const KEY_RE = /^[A-Za-z0-9:._\-+\/]+$/;

export function insertRefToNearestLabelEdits(app, f, src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  let key = null, fromSelection = false;
  let s = a, e = b;
  if (b > a) {
    let sel = src.slice(a, b).trim();
    const lm = /^\\label\s*\{([^{}]+)\}$/.exec(sel);
    if (lm) sel = lm[1].trim();
    if (KEY_RE.test(sel)) { key = sel; fromSelection = true; }
    else { s = b; e = b; }
  }
  if (!key) {
    const re = /\\label\s*\{([^{}]+)\}/g;
    let best = null;
    for (let m; (m = re.exec(masked));) {
      const end = m.index + m[0].length;
      // preceding: the label ends at or before the insertion point, or the caret sits inside the label
      if (m.index < s || end <= s) {
        if (m.index <= s) best = m[1].trim();
      }
    }
    key = best;
  }
  if (!key) return { error: 'nolabel' };
  let cmd;
  if (cleverefLoaded(app, f, src)) cmd = 'cref';
  else if (/^eq:/i.test(key)) cmd = 'eqref';
  else cmd = 'ref';
  const text = '\\' + cmd + '{' + key + '}';
  return { ok: true, key, cmd, fromSelection, edits: [{ s, e, t: text }], caret: s + text.length };
}

// ---- 2. Insert List of Figures & List of Tables --------------------------------------------------

export function insertListOfFiguresTablesEdits(app, f, src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const present = (name) => {
    const re = new RegExp('\\\\' + name + '(?![A-Za-z])');
    if (re.test(maskIgnoredExtended(src))) return true;
    try {
      if (app && app.files) {
        for (const k of app.files.keys()) {
          if (k !== f && /\.tex$/i.test(k) && re.test(maskIgnoredExtended(String(app.src(k) || '')))) return true;
        }
      }
    } catch (_) { /* ignore */ }
    return false;
  };
  const add = [];
  const skipped = [];
  for (const name of ['listoffigures', 'listoftables']) (present(name) ? skipped : add).push(name);
  if (!add.length) return { error: 'both', skipped };
  const lines = add.map((n) => '\\' + n);
  const before = src.slice(0, a), after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  const text = (needLead ? eol : '') + lines.join(eol) + (needTrail ? eol : '');
  return { ok: true, add, skipped, edits: [{ s: a, e: b, t: text }], caret: a + text.length };
}

// ---- 3. Audit Unreferenced Floats & Equations (read-only) -----------------------------------------

const FLOAT_ENVS = ['figure', 'figure*', 'table', 'table*'];
const EQ_ENVS = ['equation', 'align', 'gather', 'multline', 'flalign', 'alignat', 'eqnarray'];

function envRanges(masked, names) {
  const out = [];
  for (const name of names) {
    const esc = name.replace('*', '\\*');
    const re = new RegExp('\\\\begin\\{' + esc + '\\}', 'g');
    for (let m; (m = re.exec(masked));) {
      const endTok = '\\end{' + name + '}';
      const close = masked.indexOf(endTok, m.index + m[0].length);
      out.push({ name, s: m.index, e: close < 0 ? masked.length : close + endTok.length });
    }
  }
  return out;
}

export function auditUnreferencedFloatsEquations(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const [bs, be] = bodyRange(src, masked);
  const referenced = new Set();
  const refRe = /\\(ref|eqref|cref|Cref|autoref|pageref|Ref|crefrange|Crefrange|vref|Vref|nameref|cpageref|labelcref)\*?\s*(?:\[[^\]]*\]\s*)*(?:\[[^\]]*\]\s*)*\{([^{}]*)\}(?:\s*\{([^{}]*)\})?/g;
  for (let m; (m = refRe.exec(masked));) {
    for (const part of [m[2], m[3]]) {
      if (!part) continue;
      for (const k of part.split(',')) if (k.trim()) referenced.add(k.trim());
    }
  }
  const floats = envRanges(masked, FLOAT_ENVS);
  const eqs = envRanges(masked, EQ_ENVS);
  const rows = [];
  let labeled = 0, floatsN = 0, eqsN = 0;
  const labRe = /\\label\s*\{([^{}]+)\}/g;
  for (let m; (m = labRe.exec(masked));) {
    const p = m.index;
    if (p < bs || p >= be) continue;
    const key = m[1].trim();
    const inside = (r) => r.s <= p && p < r.e;
    const fl = floats.filter(inside).sort((x, y) => (y.s - x.s))[0];
    let kind = null;
    if (fl) kind = fl.name.replace('*', '');
    else {
      const eq = eqs.filter(inside)[0];
      if (eq) kind = eq.name;
      else if (/^(fig|tab):/i.test(key)) kind = /^fig:/i.test(key) ? 'figure' : 'table';
    }
    if (!kind) continue;
    labeled++;
    if (referenced.has(key)) continue;
    const isEq = kind !== 'figure' && kind !== 'table';
    if (isEq) eqsN++; else floatsN++;
    rows.push({
      title: 'Line ' + lineOf(src, p) + ' \u00b7 Unreferenced ' + kind + ' \\label{' + key + '}',
      detail: 'No \\ref, \\eqref, \\cref, \\Cref, \\autoref or \\pageref points to ' + key + '.',
      pos: p, line: lineOf(src, p), kind,
    });
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { labeled, floats: floatsN, equations: eqsN, issues: rows.length, rows };
}

export function openUnreferencedFloatsAudit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditUnreferencedFloatsEquations(src);
  if (!r.issues) {
    if (app.toast) app.toast('Every labeled float and equation is referenced in ' + f + ' (' + r.labeled + ' checked).');
    return true;
  }
  const summary = 'Unreferenced floats & equations: ' + r.floats + ' float' + (r.floats === 1 ? '' : 's')
    + ' \u00b7 ' + r.equations + ' equation' + (r.equations === 1 ? '' : 's') + ' never referenced';
  return openAuditPop(app, f, 'pop-orphans65-audit', 'Audit Unreferenced Floats & Equations', summary,
    r.rows.map((it) => ({ ...it, f })), 'No unreferenced floats or equations found.');
}
