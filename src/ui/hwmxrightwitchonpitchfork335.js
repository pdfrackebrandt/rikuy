// Power-user UI/UX wave 335: Halloweenmath Extensible Right Witch On Pitchfork Symbol Notation Ergonomics (Tell Me only).
//  - Insert Halloweenmath Extensible Right Witch On Pitchfork Symbol (\xrightwitchonpitchfork, in $...$ outside math); adds \usepackage{amssymb}
//    when the preamble lacks it, in the same Undo step.
//  - Cycle Halloweenmath Extensible Right Witch On Pitchfork Symbol at Caret (\xrightwitchonpitchfork <-> \xleftwitchonpitchfork); adds
//    \usepackage{amssymb} when the preamble lacks it, in the same Undo step.
//    \xleftwitchonpitchfork is the partner form. \xleftwitchonpitchfork and \xleftwitchonpitchfork are left alone.
//  - Audit Halloweenmath Extensible Right Witch On Pitchfork Symbol Notation (read-only), with Jump buttons.
import { openAuditPop } from './proseergo.js';
import { maskedOf, topRegions, bounds, inside, insertCore, row, bodyStartOf } from './notate71.js';
import { missingPackages, preambleEndOf } from './tikzergo.js';
import { addPackagesEdit } from './econpower.js';

const SYM_RE = /\\(?:(xrightwitchonpitchfork)(?![A-Za-z])|xleftwitchonpitchfork)(?![A-Za-z])/g;
const RING = ['xrightwitchonpitchfork', 'xleftwitchonpitchfork'];
const AMS_NEEDED = new Set(['xrightwitchonpitchfork', 'xleftwitchonpitchfork']);

// An \usepackage{amssymb} edit when the preamble lacks amssymb (and does not load a package
// that already provides the halloweenmath extensible right witch on pitchfork symbol).
export function amssymbEdit(src) {
  const masked = maskedOf(src);
  if (/\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{[^}]*\b(?:amssymb|MnSymbol|mathabx|unicode-math)\b/.test(masked)) return null;
  if (!missingPackages(src, ['amssymb']).length) return null;
  return preambleEndOf(masked) < 0 ? null : addPackagesEdit(src, ['amssymb']);
}

export function findSymbols(masked) {
  const out = [];
  SYM_RE.lastIndex = 0;
  for (let m; (m = SYM_RE.exec(masked));) out.push({ s: m.index, e: m.index + m[0].length, kind: m[1] ? 'xrightwitchonpitchfork' : 'xleftwitchonpitchfork' });
  return out;
}

// ---- 1. Insert ------------------------------------------------------------------

export function inserthwmxrightwitchonpitchfork335Edits(src, selA, selB) {
  const [a, b] = bounds(selA, selB);
  src = String(src || '');
  const core = '\\xrightwitchonpitchfork';
  const r = insertCore(src, a, b, core, core.length, 0, false);
  const edits = [...r.edits];
  const pk = amssymbEdit(src);
  let shift = 0;
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); if (pk.s <= a) shift = pk.t.length; }
  return { ...r, edits, sel: { a: r.sel.a + shift, b: r.sel.a + shift }, addedAmssymb: !!pk };
}

// ---- 2. Cycle at Caret ---------------------------------------------------------------

export function cyclehwmxrightwitchonpitchfork335Edits(src, selA, selB) {
  src = String(src || '');
  const [a, b] = bounds(selA, selB);
  const masked = maskedOf(src);
  const hits = findSymbols(masked).filter(inside(a, b)).sort((x, y) => (x.e - x.s) - (y.e - y.s));
  if (!hits.length) return { error: 'none' };
  const hit = hits[0];
  const nk = RING[(RING.indexOf(hit.kind) + 1) % RING.length];
  const t = '\\' + nk;
  const edits = [{ s: hit.s, e: hit.e, t }];
  let shift = 0;
  const pk = AMS_NEEDED.has(nk) ? amssymbEdit(src) : null;
  if (pk) {
    edits.push({ s: pk.s, e: pk.e, t: pk.t });
    if (pk.s <= hit.s) shift = pk.t.length;
  }
  return { ok: true, from: '\\' + hit.kind, to: t, edits, pos: hit.s + shift + t.length, addedAmssymb: !!pk };
}

// ---- 3. Audit halloweenmath extensible right witch on pitchfork symbols (read-only) ---------------------------------------------------

export function audithwmxrightwitchonpitchfork335(src) {
  src = String(src || '');
  const masked = maskedOf(src);
  const bStart = bodyStartOf(src, masked);
  const rows = [];
  const counts = { unicode: 0, spelled: 0 };
  for (const r of topRegions(masked, bStart)) {
    const seg = masked.slice(r.s, r.e);
    const reU = /[🧙]/gu;
    for (let m; (m = reU.exec(seg));) {
      counts.unicode++;
      rows.push(row(src, r.s + m.index, 'Unicode "' + m[0] + '" in math', 'Write the symbol as \\xrightwitchonpitchfork'));
    }
    const reS = /(?<![\\A-Za-z])(halloweenmath extensible right witch on pitchfork symbol|halloweenmath extensible right witch on pitchfork|xrightwitchonpitchfork)(?![A-Za-z])/g;
    for (let m; (m = reS.exec(seg));) {
      counts.spelled++;
      const w = m[1];
      rows.push(row(src, r.s + m.index, 'Spelled-out "' + w + '" in math', 'Write the symbol as \\xrightwitchonpitchfork'));
    }
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { ...counts, issues: rows.length, rows };
}

export function openhwmxrightwitchonpitchfork335Audit(app, f) {
  if (!app || !app.files || !app.files.size) { if (app && app.toast) app.toast('Open a document first.'); return false; }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = audithwmxrightwitchonpitchfork335(src);
  if (!r.issues) { if (app && app.toast) app.toast('Halloweenmath Extensible Right Witch On Pitchfork Symbol notation looks clean in ' + f + '.'); return true; }
  const summary = 'Halloweenmath Extensible Right Witch On Pitchfork Symbol notation: ' + r.unicode + ' Unicode symbol' + (r.unicode === 1 ? '' : 's') + ' \u00b7 ' + r.spelled + ' spelled-out';
  return openAuditPop(app, f, 'pop-hwmxrightwitchonpitchfork335-audit', 'Audit Halloweenmath Extensible Right Witch On Pitchfork Symbol Notation', summary, r.rows.map((it) => ({ ...it, f })), 'No halloweenmath extensible right witch on pitchfork symbol notation issues found.');
}
