// Power-user UI/UX wave 340 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath underscript right pitchfork symbol notation ergonomics (src/ui/hwmunderscriptrightpitchfork340.js)
// 2. halloweenmath over left witch on broom symbol notation ergonomics (src/ui/hwmoverleftwitchonbroom340.js)
// 3. halloweenmath over right witch on broom symbol notation ergonomics (src/ui/hwmoverrightwitchonbroom340.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmunderscriptrightpitchfork340Edits, cyclehwmunderscriptrightpitchfork340Edits, openhwmunderscriptrightpitchfork340Audit } from '../ui/hwmunderscriptrightpitchfork340.js';
import { inserthwmoverleftwitchonbroom340Edits, cyclehwmoverleftwitchonbroom340Edits, openhwmoverleftwitchonbroom340Audit } from '../ui/hwmoverleftwitchonbroom340.js';
import { insertHwmoverrightwitchonbroom340Edits, cycleHwmoverrightwitchonbroom340Edits, openHwmoverrightwitchonbroom340Audit } from '../ui/hwmoverrightwitchonbroom340.js';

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
















// ---- 1. Halloweenmath Underscript Right Pitchfork Symbol --------------------

function runInserthwmunderscriptrightpitchfork340(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmunderscriptrightpitchfork340Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-underscript-right-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underscriptrightpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmunderscriptrightpitchfork340(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmunderscriptrightpitchfork340Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath underscript right pitchfork symbol such as \\underscriptrightpitchfork or \\underscriptleftpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-underscript-right-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Underscript Right Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmunderscriptrightpitchfork340(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmunderscriptrightpitchfork340Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Over Left Witch On Broom Symbol --------------------

function runInserthwmoverleftwitchonbroom340(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverleftwitchonbroom340Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-over-left-witch-on-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overleftwitchonbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverleftwitchonbroom340(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverleftwitchonbroom340Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath over left witch on broom symbol such as \\overleftwitchonbroom or \\overrightwitchonbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-over-left-witch-on-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Over Left Witch On Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverleftwitchonbroom340(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverleftwitchonbroom340Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Over Right Witch On Broom Symbol --------------------

function runInsertHwmoverrightwitchonbroom340(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmoverrightwitchonbroom340Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-over-right-witch-on-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overrightwitchonbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmoverrightwitchonbroom340(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmoverrightwitchonbroom340Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath over right witch on broom symbol such as \\overrightwitchonbroom or \\overleftwitchonbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-over-right-witch-on-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Over Right Witch On Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmoverrightwitchonbroom340(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmoverrightwitchonbroom340Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-underscript-right-pitchfork-symbol', 'Insert Halloweenmath Underscript Right Pitchfork Symbol',
    'Insert \\underscriptrightpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underscriptrightpitchfork Insert', 'Halloweenmath Underscript Right Pitchfork Symbol Insert', 'underscriptrightpitchfork Insert'], runInserthwmunderscriptrightpitchfork340),
  cmd('cycle-halloweenmath-underscript-right-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Underscript Right Pitchfork Symbol at Caret',
    'Cycle the halloweenmath underscript right pitchfork symbol at the caret between \\underscriptrightpitchfork and \\underscriptleftpitchfork (adds \\usepackage{amssymb} when needed)',
    ['underscriptrightpitchfork underscriptleftpitchfork Cycle', 'Halloweenmath Underscript Right Pitchfork Symbol Cycle', 'underscriptrightpitchfork Cycle'], runCyclehwmunderscriptrightpitchfork340),
  cmd('audit-halloweenmath-underscript-right-pitchfork-symbol-notation', 'Audit Halloweenmath Underscript Right Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🔱, and spelled-out "halloweenmath underscript right pitchfork symbol" / "halloweenmath underscript right pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Underscript Right Pitchfork Symbol Check', 'Spelled Halloweenmath Underscript Right Pitchfork Symbol Check', 'underscriptrightpitchfork Check'], runAudithwmunderscriptrightpitchfork340),
  cmd('insert-halloweenmath-over-left-witch-on-broom-symbol', 'Insert Halloweenmath Over Left Witch On Broom Symbol',
    'Insert \\overleftwitchonbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overleftwitchonbroom Insert', 'Halloweenmath Over Left Witch On Broom Symbol Insert', 'overleftwitchonbroom Insert'], runInserthwmoverleftwitchonbroom340),
  cmd('cycle-halloweenmath-over-left-witch-on-broom-symbol-at-caret', 'Cycle Halloweenmath Over Left Witch On Broom Symbol at Caret',
    'Cycle the halloweenmath over left witch on broom symbol at the caret between \\overleftwitchonbroom and \\overrightwitchonbroom (adds \\usepackage{amssymb} when needed)',
    ['overleftwitchonbroom overrightwitchonbroom Cycle', 'Halloweenmath Over Left Witch On Broom Symbol Cycle', 'overleftwitchonbroom Cycle'], runCyclehwmoverleftwitchonbroom340),
  cmd('audit-halloweenmath-over-left-witch-on-broom-symbol-notation', 'Audit Halloweenmath Over Left Witch On Broom Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath over left witch on broom symbol" / "halloweenmath over left witch on broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Over Left Witch On Broom Symbol Check', 'Spelled Halloweenmath Over Left Witch On Broom Symbol Check', 'overleftwitchonbroom Check'], runAudithwmoverleftwitchonbroom340),
  cmd('insert-halloweenmath-over-right-witch-on-broom-symbol', 'Insert Halloweenmath Over Right Witch On Broom Symbol',
    'Insert \\overrightwitchonbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overrightwitchonbroom Insert', 'Halloweenmath Over Right Witch On Broom Symbol Insert', 'overrightwitchonbroom Insert'], runInsertHwmoverrightwitchonbroom340),
  cmd('cycle-halloweenmath-over-right-witch-on-broom-symbol-at-caret', 'Cycle Halloweenmath Over Right Witch On Broom Symbol at Caret',
    'Cycle the halloweenmath over right witch on broom symbol at the caret between \\overrightwitchonbroom and \\overleftwitchonbroom (adds \\usepackage{amssymb} when needed)',
    ['overrightwitchonbroom overleftwitchonbroom Cycle', 'Halloweenmath Over Right Witch On Broom Symbol Cycle', 'overrightwitchonbroom Cycle'], runCycleHwmoverrightwitchonbroom340),
  cmd('audit-halloweenmath-over-right-witch-on-broom-symbol-notation', 'Audit Halloweenmath Over Right Witch On Broom Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath over right witch on broom symbol" / "halloweenmath over right witch on broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Over Right Witch On Broom Symbol Check', 'Spelled Halloweenmath Over Right Witch On Broom Symbol Check', 'overrightwitchonbroom Check'], runAuditHwmoverrightwitchonbroom340),
]);

export const methods = {};
