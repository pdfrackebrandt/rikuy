// Power-user UI/UX wave 332 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath over right broom symbol notation ergonomics (src/ui/hwmoverrightbroom332.js)
// 2. halloweenmath under left broom symbol notation ergonomics (src/ui/hwmunderleftbroom332.js)
// 3. halloweenmath under right broom symbol notation ergonomics (src/ui/hwmunderrightbroom332.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmoverrightbroom332Edits, cyclehwmoverrightbroom332Edits, openhwmoverrightbroom332Audit } from '../ui/hwmoverrightbroom332.js';
import { inserthwmunderleftbroom332Edits, cyclehwmunderleftbroom332Edits, openhwmunderleftbroom332Audit } from '../ui/hwmunderleftbroom332.js';
import { insertHwmunderrightbroom332Edits, cycleHwmunderrightbroom332Edits, openHwmunderrightbroom332Audit } from '../ui/hwmunderrightbroom332.js';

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
















// ---- 1. Halloweenmath Over Right Broom Symbol --------------------

function runInserthwmoverrightbroom332(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverrightbroom332Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-over-right-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overrightbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverrightbroom332(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverrightbroom332Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath over right broom symbol such as \\overrightbroom or \\overleftbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-over-right-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Over Right Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverrightbroom332(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverrightbroom332Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Under Left Broom Symbol --------------------

function runInserthwmunderleftbroom332(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmunderleftbroom332Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-under-left-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underleftbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmunderleftbroom332(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmunderleftbroom332Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath under left broom symbol such as \\underleftbroom or \\underrightbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-under-left-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Under Left Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmunderleftbroom332(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmunderleftbroom332Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Under Right Broom Symbol --------------------

function runInsertHwmunderrightbroom332(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmunderrightbroom332Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-under-right-broom-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underrightbroom' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmunderrightbroom332(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmunderrightbroom332Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath under right broom symbol such as \\underrightbroom or \\underleftbroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-under-right-broom-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Under Right Broom Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmunderrightbroom332(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmunderrightbroom332Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-over-right-broom-symbol', 'Insert Halloweenmath Over Right Broom Symbol',
    'Insert \\overrightbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overrightbroom Insert', 'Halloweenmath Over Right Broom Symbol Insert', 'overrightbroom Insert'], runInserthwmoverrightbroom332),
  cmd('cycle-halloweenmath-over-right-broom-symbol-at-caret', 'Cycle Halloweenmath Over Right Broom Symbol at Caret',
    'Cycle the halloweenmath over right broom symbol at the caret between \\overrightbroom and \\overleftbroom (adds \\usepackage{amssymb} when needed)',
    ['overrightbroom overleftbroom Cycle', 'Halloweenmath Over Right Broom Symbol Cycle', 'overrightbroom Cycle'], runCyclehwmoverrightbroom332),
  cmd('audit-halloweenmath-over-right-broom-symbol-notation', 'Audit Halloweenmath Over Right Broom Symbol Notation',
    'Check math for pasted Unicode 🧹, and spelled-out "halloweenmath over right broom symbol" / "halloweenmath over right broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Over Right Broom Symbol Check', 'Spelled Halloweenmath Over Right Broom Symbol Check', 'overrightbroom Check'], runAudithwmoverrightbroom332),
  cmd('insert-halloweenmath-under-left-broom-symbol', 'Insert Halloweenmath Under Left Broom Symbol',
    'Insert \\underleftbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underleftbroom Insert', 'Halloweenmath Under Left Broom Symbol Insert', 'underleftbroom Insert'], runInserthwmunderleftbroom332),
  cmd('cycle-halloweenmath-under-left-broom-symbol-at-caret', 'Cycle Halloweenmath Under Left Broom Symbol at Caret',
    'Cycle the halloweenmath under left broom symbol at the caret between \\underleftbroom and \\underrightbroom (adds \\usepackage{amssymb} when needed)',
    ['underleftbroom underrightbroom Cycle', 'Halloweenmath Under Left Broom Symbol Cycle', 'underleftbroom Cycle'], runCyclehwmunderleftbroom332),
  cmd('audit-halloweenmath-under-left-broom-symbol-notation', 'Audit Halloweenmath Under Left Broom Symbol Notation',
    'Check math for pasted Unicode 🧹, and spelled-out "halloweenmath under left broom symbol" / "halloweenmath under left broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Under Left Broom Symbol Check', 'Spelled Halloweenmath Under Left Broom Symbol Check', 'underleftbroom Check'], runAudithwmunderleftbroom332),
  cmd('insert-halloweenmath-under-right-broom-symbol', 'Insert Halloweenmath Under Right Broom Symbol',
    'Insert \\underrightbroom at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underrightbroom Insert', 'Halloweenmath Under Right Broom Symbol Insert', 'underrightbroom Insert'], runInsertHwmunderrightbroom332),
  cmd('cycle-halloweenmath-under-right-broom-symbol-at-caret', 'Cycle Halloweenmath Under Right Broom Symbol at Caret',
    'Cycle the halloweenmath under right broom symbol at the caret between \\underrightbroom and \\underleftbroom (adds \\usepackage{amssymb} when needed)',
    ['underrightbroom underleftbroom Cycle', 'Halloweenmath Under Right Broom Symbol Cycle', 'underrightbroom Cycle'], runCycleHwmunderrightbroom332),
  cmd('audit-halloweenmath-under-right-broom-symbol-notation', 'Audit Halloweenmath Under Right Broom Symbol Notation',
    'Check math for pasted Unicode 🧹, and spelled-out "halloweenmath under right broom symbol" / "halloweenmath under right broom", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Under Right Broom Symbol Check', 'Spelled Halloweenmath Under Right Broom Symbol Check', 'underrightbroom Check'], runAuditHwmunderrightbroom332),
]);

export const methods = {};
