// Power-user UI/UX wave 333 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath over left pitchfork symbol notation ergonomics (src/ui/hwmoverleftpitchfork333.js)
// 2. halloweenmath over right pitchfork symbol notation ergonomics (src/ui/hwmoverrightpitchfork333.js)
// 3. halloweenmath under left pitchfork symbol notation ergonomics (src/ui/hwmunderleftpitchfork333.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmoverleftpitchfork333Edits, cyclehwmoverleftpitchfork333Edits, openhwmoverleftpitchfork333Audit } from '../ui/hwmoverleftpitchfork333.js';
import { inserthwmoverrightpitchfork333Edits, cyclehwmoverrightpitchfork333Edits, openhwmoverrightpitchfork333Audit } from '../ui/hwmoverrightpitchfork333.js';
import { insertHwmunderleftpitchfork333Edits, cycleHwmunderleftpitchfork333Edits, openHwmunderleftpitchfork333Audit } from '../ui/hwmunderleftpitchfork333.js';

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
















// ---- 1. Halloweenmath Over Left Pitchfork Symbol --------------------

function runInserthwmoverleftpitchfork333(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverleftpitchfork333Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-over-left-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overleftpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverleftpitchfork333(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverleftpitchfork333Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath over left pitchfork symbol such as \\overleftpitchfork or \\overrightpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-over-left-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Over Left Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverleftpitchfork333(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverleftpitchfork333Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Over Right Pitchfork Symbol --------------------

function runInserthwmoverrightpitchfork333(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverrightpitchfork333Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-over-right-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overrightpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverrightpitchfork333(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverrightpitchfork333Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath over right pitchfork symbol such as \\overrightpitchfork or \\overleftpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-over-right-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Over Right Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverrightpitchfork333(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverrightpitchfork333Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Under Left Pitchfork Symbol --------------------

function runInsertHwmunderleftpitchfork333(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmunderleftpitchfork333Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-under-left-pitchfork-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underleftpitchfork' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmunderleftpitchfork333(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmunderleftpitchfork333Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath under left pitchfork symbol such as \\underleftpitchfork or \\underrightpitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-under-left-pitchfork-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Under Left Pitchfork Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmunderleftpitchfork333(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmunderleftpitchfork333Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-over-left-pitchfork-symbol', 'Insert Halloweenmath Over Left Pitchfork Symbol',
    'Insert \\overleftpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overleftpitchfork Insert', 'Halloweenmath Over Left Pitchfork Symbol Insert', 'overleftpitchfork Insert'], runInserthwmoverleftpitchfork333),
  cmd('cycle-halloweenmath-over-left-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Over Left Pitchfork Symbol at Caret',
    'Cycle the halloweenmath over left pitchfork symbol at the caret between \\overleftpitchfork and \\overrightpitchfork (adds \\usepackage{amssymb} when needed)',
    ['overleftpitchfork overrightpitchfork Cycle', 'Halloweenmath Over Left Pitchfork Symbol Cycle', 'overleftpitchfork Cycle'], runCyclehwmoverleftpitchfork333),
  cmd('audit-halloweenmath-over-left-pitchfork-symbol-notation', 'Audit Halloweenmath Over Left Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🔱, and spelled-out "halloweenmath over left pitchfork symbol" / "halloweenmath over left pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Over Left Pitchfork Symbol Check', 'Spelled Halloweenmath Over Left Pitchfork Symbol Check', 'overleftpitchfork Check'], runAudithwmoverleftpitchfork333),
  cmd('insert-halloweenmath-over-right-pitchfork-symbol', 'Insert Halloweenmath Over Right Pitchfork Symbol',
    'Insert \\overrightpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overrightpitchfork Insert', 'Halloweenmath Over Right Pitchfork Symbol Insert', 'overrightpitchfork Insert'], runInserthwmoverrightpitchfork333),
  cmd('cycle-halloweenmath-over-right-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Over Right Pitchfork Symbol at Caret',
    'Cycle the halloweenmath over right pitchfork symbol at the caret between \\overrightpitchfork and \\overleftpitchfork (adds \\usepackage{amssymb} when needed)',
    ['overrightpitchfork overleftpitchfork Cycle', 'Halloweenmath Over Right Pitchfork Symbol Cycle', 'overrightpitchfork Cycle'], runCyclehwmoverrightpitchfork333),
  cmd('audit-halloweenmath-over-right-pitchfork-symbol-notation', 'Audit Halloweenmath Over Right Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🔱, and spelled-out "halloweenmath over right pitchfork symbol" / "halloweenmath over right pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Over Right Pitchfork Symbol Check', 'Spelled Halloweenmath Over Right Pitchfork Symbol Check', 'overrightpitchfork Check'], runAudithwmoverrightpitchfork333),
  cmd('insert-halloweenmath-under-left-pitchfork-symbol', 'Insert Halloweenmath Under Left Pitchfork Symbol',
    'Insert \\underleftpitchfork at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underleftpitchfork Insert', 'Halloweenmath Under Left Pitchfork Symbol Insert', 'underleftpitchfork Insert'], runInsertHwmunderleftpitchfork333),
  cmd('cycle-halloweenmath-under-left-pitchfork-symbol-at-caret', 'Cycle Halloweenmath Under Left Pitchfork Symbol at Caret',
    'Cycle the halloweenmath under left pitchfork symbol at the caret between \\underleftpitchfork and \\underrightpitchfork (adds \\usepackage{amssymb} when needed)',
    ['underleftpitchfork underrightpitchfork Cycle', 'Halloweenmath Under Left Pitchfork Symbol Cycle', 'underleftpitchfork Cycle'], runCycleHwmunderleftpitchfork333),
  cmd('audit-halloweenmath-under-left-pitchfork-symbol-notation', 'Audit Halloweenmath Under Left Pitchfork Symbol Notation',
    'Check math for pasted Unicode 🔱, and spelled-out "halloweenmath under left pitchfork symbol" / "halloweenmath under left pitchfork", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Under Left Pitchfork Symbol Check', 'Spelled Halloweenmath Under Left Pitchfork Symbol Check', 'underleftpitchfork Check'], runAuditHwmunderleftpitchfork333),
]);

export const methods = {};
