// Power-user UI/UX wave 335 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath extensible left witch on pitchfork symbol notation ergonomics (src/ui/hwmxleftwitchonpitchfork335.js)
// 2. halloweenmath extensible right witch on pitchfork symbol notation ergonomics (src/ui/hwmxrightwitchonpitchfork335.js)
// 3. halloweenmath overscript left arrow symbol notation ergonomics (src/ui/hwmoverscriptleftarrow335.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmxleftwitchonpitchfork335Edits, cyclehwmxleftwitchonpitchfork335Edits, openhwmxleftwitchonpitchfork335Audit } from '../ui/hwmxleftwitchonpitchfork335.js';
import { inserthwmxrightwitchonpitchfork335Edits, cyclehwmxrightwitchonpitchfork335Edits, openhwmxrightwitchonpitchfork335Audit } from '../ui/hwmxrightwitchonpitchfork335.js';
import { insertHwmoverscriptleftarrow335Edits, cycleHwmoverscriptleftarrow335Edits, openHwmoverscriptleftarrow335Audit } from '../ui/hwmoverscriptleftarrow335.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function commitEdits(app, cur, edits, kind, explicit, sel) {
  const f = cur ? cur.f : (app.cur || app.main);
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t)).map((e) => ({ f: e.f || f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const sameFile = list.filter((e) => e.f === f);
  const pos = explicit != null ? explicit : (cur ? adjustPos(cur.a, sameFile) : null);
  let next = null;
  if (cur && !cur.fromSource) {
    if (sel) next = { f, selA: sel.a, selB: sel.b };
    else if (pos != null) next = { f, p: pos, bias: -1 };
  }
  app.closeGroup();
  app.commit(list, next, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const n = doc.getValue().length;
    if (sel) doc.setSelection(doc.posFromIndex(Math.min(sel.a, n)), doc.posFromIndex(Math.min(sel.b, n)));
    else if (pos != null) doc.setCursor(doc.posFromIndex(Math.min(pos, n)));
    app.cm.focus();
  }
  return true;
}

function ctxOf(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) return null;
  const src = app.src(cur.f);
  if (typeof src !== 'string') return null;
  return { f: cur.f, cur, src };
}
















// ---- 1. Halloweenmath Extensible Left Witch On Pitchfork Symbol --------------------

function runInserthwmxleftwitchonpitchfork335(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmxleftwitchonpitchfork335Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-extensible-left-witch-on-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\xleftwitchonpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmxleftwitchonpitchfork335(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmxleftwitchonpitchfork335Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath extensible left witch on pitchfork symbol such as \\xleftwitchonpitchfork or \\xrightwitchonpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-extensible-left-witch-on-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Extensible Left Witch On Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmxleftwitchonpitchfork335(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmxleftwitchonpitchfork335Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Extensible Right Witch On Pitchfork Symbol --------------------

function runInserthwmxrightwitchonpitchfork335(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmxrightwitchonpitchfork335Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-extensible-right-witch-on-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\xrightwitchonpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmxrightwitchonpitchfork335(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmxrightwitchonpitchfork335Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath extensible right witch on pitchfork symbol such as \\xrightwitchonpitchfork or \\xleftwitchonpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-extensible-right-witch-on-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Extensible Right Witch On Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmxrightwitchonpitchfork335(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmxrightwitchonpitchfork335Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Overscript Left Arrow Symbol --------------------

function runInsertHwmoverscriptleftarrow335(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmoverscriptleftarrow335Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-overscript-left-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overscriptleftarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmoverscriptleftarrow335(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmoverscriptleftarrow335Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath overscript left arrow symbol such as \\overscriptleftarrow or \\overscriptrightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-overscript-left-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Overscript Left Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmoverscriptleftarrow335(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmoverscriptleftarrow335Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-extensible-left-witch-on-pitchfork-symbol', 'Insert Halloweenmath Extensible Left Witch On Pitchfork Symbol',
    'Insert \\xleftwitchonpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['xleftwitchonpitchfork Insert', 'Halloweenmath Extensible Left Witch On Pitchfork Symbol Insert', 'xleftwitchonpitchfork Insert'], runInserthwmxleftwitchonpitchfork335),
  cmd('cycle-halloweenmath-extensible-left-witch-on-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Extensible Left Witch On Pitchfork Symbol at Caret',
    'Cycle the halloweenmath extensible left witch on pitchfork symbol at the caret between \\xleftwitchonpitchfork and \\xrightwitchonpitchfork (adds \\usepackage{amssymb} when needed)',
    ['xleftwitchonpitchfork xrightwitchonpitchfork Cycle', 'Halloweenmath Extensible Left Witch On Pitchfork Symbol Cycle', 'xleftwitchonpitchfork Cycle'], runCyclehwmxleftwitchonpitchfork335),
  cmd('audit-halloweenmath-extensible-left-witch-on-pitchfork-symbol-notation', 'Audit Halloweenmath Extensible Left Witch On Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath extensible left witch on pitchfork symbol" / "halloweenmath extensible left witch on pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Extensible Left Witch On Pitchfork Symbol Check', 'Spelled Halloweenmath Extensible Left Witch On Pitchfork Symbol Check', 'xleftwitchonpitchfork Check'], runAudithwmxleftwitchonpitchfork335),
  cmd('insert-halloweenmath-extensible-right-witch-on-pitchfork-symbol', 'Insert Halloweenmath Extensible Right Witch On Pitchfork Symbol',
    'Insert \\xrightwitchonpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['xrightwitchonpitchfork Insert', 'Halloweenmath Extensible Right Witch On Pitchfork Symbol Insert', 'xrightwitchonpitchfork Insert'], runInserthwmxrightwitchonpitchfork335),
  cmd('cycle-halloweenmath-extensible-right-witch-on-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Extensible Right Witch On Pitchfork Symbol at Caret',
    'Cycle the halloweenmath extensible right witch on pitchfork symbol at the caret between \\xrightwitchonpitchfork and \\xleftwitchonpitchfork (adds \\usepackage{amssymb} when needed)',
    ['xrightwitchonpitchfork xleftwitchonpitchfork Cycle', 'Halloweenmath Extensible Right Witch On Pitchfork Symbol Cycle', 'xrightwitchonpitchfork Cycle'], runCyclehwmxrightwitchonpitchfork335),
  cmd('audit-halloweenmath-extensible-right-witch-on-pitchfork-symbol-notation', 'Audit Halloweenmath Extensible Right Witch On Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath extensible right witch on pitchfork symbol" / "halloweenmath extensible right witch on pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Extensible Right Witch On Pitchfork Symbol Check', 'Spelled Halloweenmath Extensible Right Witch On Pitchfork Symbol Check', 'xrightwitchonpitchfork Check'], runAudithwmxrightwitchonpitchfork335),
  cmd('insert-halloweenmath-overscript-left-arrow-symbol', 'Insert Halloweenmath Overscript Left Arrow Symbol',
    'Insert \\overscriptleftarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overscriptleftarrow Insert', 'Halloweenmath Overscript Left Arrow Symbol Insert', 'overscriptleftarrow Insert'], runInsertHwmoverscriptleftarrow335),
  cmd('cycle-halloweenmath-overscript-left-arrow-symbol-at-caret', 'Cycle Halloweenmath Overscript Left Arrow Symbol at Caret',
    'Cycle the halloweenmath overscript left arrow symbol at the caret between \\overscriptleftarrow and \\overscriptrightarrow (adds \\usepackage{amssymb} when needed)',
    ['overscriptleftarrow overscriptrightarrow Cycle', 'Halloweenmath Overscript Left Arrow Symbol Cycle', 'overscriptleftarrow Cycle'], runCycleHwmoverscriptleftarrow335),
  cmd('audit-halloweenmath-overscript-left-arrow-symbol-notation', 'Audit Halloweenmath Overscript Left Arrow Symbol Notation',
    'Check math for pasted Unicode ←, and spelled-out "halloweenmath overscript left arrow symbol" / "halloweenmath overscript left arrow", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Overscript Left Arrow Symbol Check', 'Spelled Halloweenmath Overscript Left Arrow Symbol Check', 'overscriptleftarrow Check'], runAuditHwmoverscriptleftarrow335),
]);

export const methods = {};
