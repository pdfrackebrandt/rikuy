// Power-user UI/UX wave 341 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath under left witch on broom symbol notation ergonomics (src/ui/hwmunderleftwitchonbroom341.js)
// 2. halloweenmath under right witch on broom symbol notation ergonomics (src/ui/hwmunderrightwitchonbroom341.js)
// 3. halloweenmath over left witch on pitchfork symbol notation ergonomics (src/ui/hwmoverleftwitchonpitchfork341.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmunderleftwitchonbroom341Edits, cyclehwmunderleftwitchonbroom341Edits, openhwmunderleftwitchonbroom341Audit } from '../ui/hwmunderleftwitchonbroom341.js';
import { inserthwmunderrightwitchonbroom341Edits, cyclehwmunderrightwitchonbroom341Edits, openhwmunderrightwitchonbroom341Audit } from '../ui/hwmunderrightwitchonbroom341.js';
import { insertHwmoverleftwitchonpitchfork341Edits, cycleHwmoverleftwitchonpitchfork341Edits, openHwmoverleftwitchonpitchfork341Audit } from '../ui/hwmoverleftwitchonpitchfork341.js';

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
















// ---- 1. Halloweenmath Under Left Witch On Broom Symbol --------------------

function runInserthwmunderleftwitchonbroom341(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmunderleftwitchonbroom341Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-under-left-witch-on-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underleftwitchonbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmunderleftwitchonbroom341(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmunderleftwitchonbroom341Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath under left witch on broom symbol such as \\underleftwitchonbroom or \\underrightwitchonbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-under-left-witch-on-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Under Left Witch On Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmunderleftwitchonbroom341(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmunderleftwitchonbroom341Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Under Right Witch On Broom Symbol --------------------

function runInserthwmunderrightwitchonbroom341(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmunderrightwitchonbroom341Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-under-right-witch-on-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underrightwitchonbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmunderrightwitchonbroom341(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmunderrightwitchonbroom341Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath under right witch on broom symbol such as \\underrightwitchonbroom or \\underleftwitchonbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-under-right-witch-on-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Under Right Witch On Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmunderrightwitchonbroom341(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmunderrightwitchonbroom341Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Over Left Witch On Pitchfork Symbol --------------------

function runInsertHwmoverleftwitchonpitchfork341(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmoverleftwitchonpitchfork341Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-over-left-witch-on-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overleftwitchonpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmoverleftwitchonpitchfork341(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmoverleftwitchonpitchfork341Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath over left witch on pitchfork symbol such as \\overleftwitchonpitchfork or \\overrightwitchonpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-over-left-witch-on-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Over Left Witch On Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmoverleftwitchonpitchfork341(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmoverleftwitchonpitchfork341Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-under-left-witch-on-broom-symbol', 'Insert Halloweenmath Under Left Witch On Broom Symbol',
    'Insert \\underleftwitchonbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underleftwitchonbroom Insert', 'Halloweenmath Under Left Witch On Broom Symbol Insert', 'underleftwitchonbroom Insert'], runInserthwmunderleftwitchonbroom341),
  cmd('cycle-halloweenmath-under-left-witch-on-broom-symbol-at-caret', 'Cycle Halloweenmath Under Left Witch On Broom Symbol at Caret',
    'Cycle the halloweenmath under left witch on broom symbol at the caret between \\underleftwitchonbroom and \\underrightwitchonbroom (adds \\usepackage{amssymb} when needed)',
    ['underleftwitchonbroom underrightwitchonbroom Cycle', 'Halloweenmath Under Left Witch On Broom Symbol Cycle', 'underleftwitchonbroom Cycle'], runCyclehwmunderleftwitchonbroom341),
  cmd('audit-halloweenmath-under-left-witch-on-broom-symbol-notation', 'Audit Halloweenmath Under Left Witch On Broom Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath under left witch on broom symbol" / "halloweenmath under left witch on broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Under Left Witch On Broom Symbol Check', 'Spelled Halloweenmath Under Left Witch On Broom Symbol Check', 'underleftwitchonbroom Check'], runAudithwmunderleftwitchonbroom341),
  cmd('insert-halloweenmath-under-right-witch-on-broom-symbol', 'Insert Halloweenmath Under Right Witch On Broom Symbol',
    'Insert \\underrightwitchonbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underrightwitchonbroom Insert', 'Halloweenmath Under Right Witch On Broom Symbol Insert', 'underrightwitchonbroom Insert'], runInserthwmunderrightwitchonbroom341),
  cmd('cycle-halloweenmath-under-right-witch-on-broom-symbol-at-caret', 'Cycle Halloweenmath Under Right Witch On Broom Symbol at Caret',
    'Cycle the halloweenmath under right witch on broom symbol at the caret between \\underrightwitchonbroom and \\underleftwitchonbroom (adds \\usepackage{amssymb} when needed)',
    ['underrightwitchonbroom underleftwitchonbroom Cycle', 'Halloweenmath Under Right Witch On Broom Symbol Cycle', 'underrightwitchonbroom Cycle'], runCyclehwmunderrightwitchonbroom341),
  cmd('audit-halloweenmath-under-right-witch-on-broom-symbol-notation', 'Audit Halloweenmath Under Right Witch On Broom Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath under right witch on broom symbol" / "halloweenmath under right witch on broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Under Right Witch On Broom Symbol Check', 'Spelled Halloweenmath Under Right Witch On Broom Symbol Check', 'underrightwitchonbroom Check'], runAudithwmunderrightwitchonbroom341),
  cmd('insert-halloweenmath-over-left-witch-on-pitchfork-symbol', 'Insert Halloweenmath Over Left Witch On Pitchfork Symbol',
    'Insert \\overleftwitchonpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overleftwitchonpitchfork Insert', 'Halloweenmath Over Left Witch On Pitchfork Symbol Insert', 'overleftwitchonpitchfork Insert'], runInsertHwmoverleftwitchonpitchfork341),
  cmd('cycle-halloweenmath-over-left-witch-on-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Over Left Witch On Pitchfork Symbol at Caret',
    'Cycle the halloweenmath over left witch on pitchfork symbol at the caret between \\overleftwitchonpitchfork and \\overrightwitchonpitchfork (adds \\usepackage{amssymb} when needed)',
    ['overleftwitchonpitchfork overrightwitchonpitchfork Cycle', 'Halloweenmath Over Left Witch On Pitchfork Symbol Cycle', 'overleftwitchonpitchfork Cycle'], runCycleHwmoverleftwitchonpitchfork341),
  cmd('audit-halloweenmath-over-left-witch-on-pitchfork-symbol-notation', 'Audit Halloweenmath Over Left Witch On Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath over left witch on pitchfork symbol" / "halloweenmath over left witch on pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Over Left Witch On Pitchfork Symbol Check', 'Spelled Halloweenmath Over Left Witch On Pitchfork Symbol Check', 'overleftwitchonpitchfork Check'], runAuditHwmoverleftwitchonpitchfork341),
]);

export const methods = {};
