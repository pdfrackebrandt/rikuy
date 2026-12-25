// Power-user UI/UX wave 342 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath over right witch on pitchfork symbol notation ergonomics (src/ui/hwmoverrightwitchonpitchfork342.js)
// 2. halloweenmath under left witch on pitchfork symbol notation ergonomics (src/ui/hwmunderleftwitchonpitchfork342.js)
// 3. halloweenmath under right witch on pitchfork symbol notation ergonomics (src/ui/hwmunderrightwitchonpitchfork342.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmoverrightwitchonpitchfork342Edits, cyclehwmoverrightwitchonpitchfork342Edits, openhwmoverrightwitchonpitchfork342Audit } from '../ui/hwmoverrightwitchonpitchfork342.js';
import { inserthwmunderleftwitchonpitchfork342Edits, cyclehwmunderleftwitchonpitchfork342Edits, openhwmunderleftwitchonpitchfork342Audit } from '../ui/hwmunderleftwitchonpitchfork342.js';
import { insertHwmunderrightwitchonpitchfork342Edits, cycleHwmunderrightwitchonpitchfork342Edits, openHwmunderrightwitchonpitchfork342Audit } from '../ui/hwmunderrightwitchonpitchfork342.js';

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
















// ---- 1. Halloweenmath Over Right Witch On Pitchfork Symbol --------------------

function runInserthwmoverrightwitchonpitchfork342(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverrightwitchonpitchfork342Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-over-right-witch-on-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overrightwitchonpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverrightwitchonpitchfork342(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverrightwitchonpitchfork342Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath over right witch on pitchfork symbol such as \\overrightwitchonpitchfork or \\overleftwitchonpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-over-right-witch-on-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Over Right Witch On Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverrightwitchonpitchfork342(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverrightwitchonpitchfork342Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Under Left Witch On Pitchfork Symbol --------------------

function runInserthwmunderleftwitchonpitchfork342(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmunderleftwitchonpitchfork342Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-under-left-witch-on-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underleftwitchonpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmunderleftwitchonpitchfork342(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmunderleftwitchonpitchfork342Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath under left witch on pitchfork symbol such as \\underleftwitchonpitchfork or \\underrightwitchonpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-under-left-witch-on-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Under Left Witch On Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmunderleftwitchonpitchfork342(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmunderleftwitchonpitchfork342Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Under Right Witch On Pitchfork Symbol --------------------

function runInsertHwmunderrightwitchonpitchfork342(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmunderrightwitchonpitchfork342Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-under-right-witch-on-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underrightwitchonpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmunderrightwitchonpitchfork342(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmunderrightwitchonpitchfork342Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath under right witch on pitchfork symbol such as \\underrightwitchonpitchfork or \\underleftwitchonpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-under-right-witch-on-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Under Right Witch On Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmunderrightwitchonpitchfork342(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmunderrightwitchonpitchfork342Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-over-right-witch-on-pitchfork-symbol', 'Insert Halloweenmath Over Right Witch On Pitchfork Symbol',
    'Insert \\overrightwitchonpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overrightwitchonpitchfork Insert', 'Halloweenmath Over Right Witch On Pitchfork Symbol Insert', 'overrightwitchonpitchfork Insert'], runInserthwmoverrightwitchonpitchfork342),
  cmd('cycle-halloweenmath-over-right-witch-on-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Over Right Witch On Pitchfork Symbol at Caret',
    'Cycle the halloweenmath over right witch on pitchfork symbol at the caret between \\overrightwitchonpitchfork and \\overleftwitchonpitchfork (adds \\usepackage{amssymb} when needed)',
    ['overrightwitchonpitchfork overleftwitchonpitchfork Cycle', 'Halloweenmath Over Right Witch On Pitchfork Symbol Cycle', 'overrightwitchonpitchfork Cycle'], runCyclehwmoverrightwitchonpitchfork342),
  cmd('audit-halloweenmath-over-right-witch-on-pitchfork-symbol-notation', 'Audit Halloweenmath Over Right Witch On Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath over right witch on pitchfork symbol" / "halloweenmath over right witch on pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Over Right Witch On Pitchfork Symbol Check', 'Spelled Halloweenmath Over Right Witch On Pitchfork Symbol Check', 'overrightwitchonpitchfork Check'], runAudithwmoverrightwitchonpitchfork342),
  cmd('insert-halloweenmath-under-left-witch-on-pitchfork-symbol', 'Insert Halloweenmath Under Left Witch On Pitchfork Symbol',
    'Insert \\underleftwitchonpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underleftwitchonpitchfork Insert', 'Halloweenmath Under Left Witch On Pitchfork Symbol Insert', 'underleftwitchonpitchfork Insert'], runInserthwmunderleftwitchonpitchfork342),
  cmd('cycle-halloweenmath-under-left-witch-on-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Under Left Witch On Pitchfork Symbol at Caret',
    'Cycle the halloweenmath under left witch on pitchfork symbol at the caret between \\underleftwitchonpitchfork and \\underrightwitchonpitchfork (adds \\usepackage{amssymb} when needed)',
    ['underleftwitchonpitchfork underrightwitchonpitchfork Cycle', 'Halloweenmath Under Left Witch On Pitchfork Symbol Cycle', 'underleftwitchonpitchfork Cycle'], runCyclehwmunderleftwitchonpitchfork342),
  cmd('audit-halloweenmath-under-left-witch-on-pitchfork-symbol-notation', 'Audit Halloweenmath Under Left Witch On Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath under left witch on pitchfork symbol" / "halloweenmath under left witch on pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Under Left Witch On Pitchfork Symbol Check', 'Spelled Halloweenmath Under Left Witch On Pitchfork Symbol Check', 'underleftwitchonpitchfork Check'], runAudithwmunderleftwitchonpitchfork342),
  cmd('insert-halloweenmath-under-right-witch-on-pitchfork-symbol', 'Insert Halloweenmath Under Right Witch On Pitchfork Symbol',
    'Insert \\underrightwitchonpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underrightwitchonpitchfork Insert', 'Halloweenmath Under Right Witch On Pitchfork Symbol Insert', 'underrightwitchonpitchfork Insert'], runInsertHwmunderrightwitchonpitchfork342),
  cmd('cycle-halloweenmath-under-right-witch-on-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Under Right Witch On Pitchfork Symbol at Caret',
    'Cycle the halloweenmath under right witch on pitchfork symbol at the caret between \\underrightwitchonpitchfork and \\underleftwitchonpitchfork (adds \\usepackage{amssymb} when needed)',
    ['underrightwitchonpitchfork underleftwitchonpitchfork Cycle', 'Halloweenmath Under Right Witch On Pitchfork Symbol Cycle', 'underrightwitchonpitchfork Cycle'], runCycleHwmunderrightwitchonpitchfork342),
  cmd('audit-halloweenmath-under-right-witch-on-pitchfork-symbol-notation', 'Audit Halloweenmath Under Right Witch On Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath under right witch on pitchfork symbol" / "halloweenmath under right witch on pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Under Right Witch On Pitchfork Symbol Check', 'Spelled Halloweenmath Under Right Witch On Pitchfork Symbol Check', 'underrightwitchonpitchfork Check'], runAuditHwmunderrightwitchonpitchfork342),
]);

export const methods = {};
