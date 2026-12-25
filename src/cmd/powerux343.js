// Power-user UI/UX wave 343 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath over left swishing ghost symbol notation ergonomics (src/ui/hwmoverleftswishingghost343.js)
// 2. halloweenmath over right swishing ghost symbol notation ergonomics (src/ui/hwmoverrightswishingghost343.js)
// 3. halloweenmath under left swishing ghost symbol notation ergonomics (src/ui/hwmunderleftswishingghost343.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmoverleftswishingghost343Edits, cyclehwmoverleftswishingghost343Edits, openhwmoverleftswishingghost343Audit } from '../ui/hwmoverleftswishingghost343.js';
import { inserthwmoverrightswishingghost343Edits, cyclehwmoverrightswishingghost343Edits, openhwmoverrightswishingghost343Audit } from '../ui/hwmoverrightswishingghost343.js';
import { insertHwmunderleftswishingghost343Edits, cycleHwmunderleftswishingghost343Edits, openHwmunderleftswishingghost343Audit } from '../ui/hwmunderleftswishingghost343.js';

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
















// ---- 1. Halloweenmath Over Left Swishing Ghost Symbol --------------------

function runInserthwmoverleftswishingghost343(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverleftswishingghost343Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-over-left-swishing-ghost-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overleftswishingghost' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverleftswishingghost343(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverleftswishingghost343Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath over left swishing ghost symbol such as \\overleftswishingghost or \\overrightswishingghost.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-over-left-swishing-ghost-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Over Left Swishing Ghost Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverleftswishingghost343(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverleftswishingghost343Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Over Right Swishing Ghost Symbol --------------------

function runInserthwmoverrightswishingghost343(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmoverrightswishingghost343Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-over-right-swishing-ghost-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\overrightswishingghost' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmoverrightswishingghost343(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmoverrightswishingghost343Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath over right swishing ghost symbol such as \\overrightswishingghost or \\overleftswishingghost.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-over-right-swishing-ghost-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Over Right Swishing Ghost Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmoverrightswishingghost343(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmoverrightswishingghost343Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Under Left Swishing Ghost Symbol --------------------

function runInsertHwmunderleftswishingghost343(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmunderleftswishingghost343Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-under-left-swishing-ghost-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\underleftswishingghost' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmunderleftswishingghost343(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmunderleftswishingghost343Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath under left swishing ghost symbol such as \\underleftswishingghost or \\underrightswishingghost.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-under-left-swishing-ghost-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Under Left Swishing Ghost Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmunderleftswishingghost343(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmunderleftswishingghost343Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-over-left-swishing-ghost-symbol', 'Insert Halloweenmath Over Left Swishing Ghost Symbol',
    'Insert \\overleftswishingghost at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overleftswishingghost Insert', 'Halloweenmath Over Left Swishing Ghost Symbol Insert', 'overleftswishingghost Insert'], runInserthwmoverleftswishingghost343),
  cmd('cycle-halloweenmath-over-left-swishing-ghost-symbol-at-caret', 'Cycle Halloweenmath Over Left Swishing Ghost Symbol at Caret',
    'Cycle the halloweenmath over left swishing ghost symbol at the caret between \\overleftswishingghost and \\overrightswishingghost (adds \\usepackage{amssymb} when needed)',
    ['overleftswishingghost overrightswishingghost Cycle', 'Halloweenmath Over Left Swishing Ghost Symbol Cycle', 'overleftswishingghost Cycle'], runCyclehwmoverleftswishingghost343),
  cmd('audit-halloweenmath-over-left-swishing-ghost-symbol-notation', 'Audit Halloweenmath Over Left Swishing Ghost Symbol Notation',
    'Check math for pasted Unicode 👻, and spelled-out "halloweenmath over left swishing ghost symbol" / "halloweenmath over left swishing ghost", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Over Left Swishing Ghost Symbol Check', 'Spelled Halloweenmath Over Left Swishing Ghost Symbol Check', 'overleftswishingghost Check'], runAudithwmoverleftswishingghost343),
  cmd('insert-halloweenmath-over-right-swishing-ghost-symbol', 'Insert Halloweenmath Over Right Swishing Ghost Symbol',
    'Insert \\overrightswishingghost at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['overrightswishingghost Insert', 'Halloweenmath Over Right Swishing Ghost Symbol Insert', 'overrightswishingghost Insert'], runInserthwmoverrightswishingghost343),
  cmd('cycle-halloweenmath-over-right-swishing-ghost-symbol-at-caret', 'Cycle Halloweenmath Over Right Swishing Ghost Symbol at Caret',
    'Cycle the halloweenmath over right swishing ghost symbol at the caret between \\overrightswishingghost and \\overleftswishingghost (adds \\usepackage{amssymb} when needed)',
    ['overrightswishingghost overleftswishingghost Cycle', 'Halloweenmath Over Right Swishing Ghost Symbol Cycle', 'overrightswishingghost Cycle'], runCyclehwmoverrightswishingghost343),
  cmd('audit-halloweenmath-over-right-swishing-ghost-symbol-notation', 'Audit Halloweenmath Over Right Swishing Ghost Symbol Notation',
    'Check math for pasted Unicode 👻, and spelled-out "halloweenmath over right swishing ghost symbol" / "halloweenmath over right swishing ghost", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Over Right Swishing Ghost Symbol Check', 'Spelled Halloweenmath Over Right Swishing Ghost Symbol Check', 'overrightswishingghost Check'], runAudithwmoverrightswishingghost343),
  cmd('insert-halloweenmath-under-left-swishing-ghost-symbol', 'Insert Halloweenmath Under Left Swishing Ghost Symbol',
    'Insert \\underleftswishingghost at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['underleftswishingghost Insert', 'Halloweenmath Under Left Swishing Ghost Symbol Insert', 'underleftswishingghost Insert'], runInsertHwmunderleftswishingghost343),
  cmd('cycle-halloweenmath-under-left-swishing-ghost-symbol-at-caret', 'Cycle Halloweenmath Under Left Swishing Ghost Symbol at Caret',
    'Cycle the halloweenmath under left swishing ghost symbol at the caret between \\underleftswishingghost and \\underrightswishingghost (adds \\usepackage{amssymb} when needed)',
    ['underleftswishingghost underrightswishingghost Cycle', 'Halloweenmath Under Left Swishing Ghost Symbol Cycle', 'underleftswishingghost Cycle'], runCycleHwmunderleftswishingghost343),
  cmd('audit-halloweenmath-under-left-swishing-ghost-symbol-notation', 'Audit Halloweenmath Under Left Swishing Ghost Symbol Notation',
    'Check math for pasted Unicode 👻, and spelled-out "halloweenmath under left swishing ghost symbol" / "halloweenmath under left swishing ghost", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Under Left Swishing Ghost Symbol Check', 'Spelled Halloweenmath Under Left Swishing Ghost Symbol Check', 'underleftswishingghost Check'], runAuditHwmunderleftswishingghost343),
]);

export const methods = {};
