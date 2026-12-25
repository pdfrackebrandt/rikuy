// Power-user UI/UX wave 174 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. open o symbol notation ergonomics (src/ui/openo174.js)
// 2. wasy lozenge symbol notation ergonomics (src/ui/wasylozenge174.js)
// 3. wasy therefore symbol notation ergonomics (src/ui/wasytherefore174.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertOpeno174Edits, cycleOpeno174Edits, openOpeno174Audit } from '../ui/openo174.js';
import { insertWasylozenge174Edits, cycleWasylozenge174Edits, openWasylozenge174Audit } from '../ui/wasylozenge174.js';
import { insertWasytherefore174Edits, cycleWasytherefore174Edits, openWasytherefore174Audit } from '../ui/wasytherefore174.js';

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
















// ---- 1. Open O Symbol --------------------

function runInsertOpeno174(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertOpeno174Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-open-o-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\openo' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleOpeno174(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleOpeno174Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a open o symbol such as \\openo or \\inve.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-open-o-symbol-at-caret', res.pos)) return false;
  toast(app, 'Open O Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditOpeno174(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openOpeno174Audit(app, ctx.f);
}


// ---- 2. Wasy Lozenge Symbol --------------------

function runInsertWasylozenge174(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasylozenge174Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-lozenge-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\wasylozenge' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasylozenge174(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasylozenge174Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy lozenge symbol such as \\wasylozenge or \\wasytherefore.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-lozenge-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Lozenge Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasylozenge174(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasylozenge174Audit(app, ctx.f);
}


// ---- 3. Wasy Therefore Symbol --------------------

function runInsertWasytherefore174(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasytherefore174Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-therefore-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\wasytherefore' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasytherefore174(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasytherefore174Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an wasy therefore symbol such as \\wasytherefore or \\wasylozenge.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-therefore-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Therefore Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasytherefore174(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasytherefore174Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-open-o-symbol', 'Insert Open O Symbol',
    'Insert \\openo at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['openo Insert', 'Open O Symbol Insert', 'openo Insert'], runInsertOpeno174),
  cmd('cycle-open-o-symbol-at-caret', 'Cycle Open O Symbol at Caret',
    'Cycle the open o symbol at the caret between \\openo and \\inve (adds \\usepackage{amssymb} when needed)',
    ['openo inve Cycle', 'Open O Symbol Cycle', 'openo Cycle'], runCycleOpeno174),
  cmd('audit-open-o-symbol-notation', 'Audit Open O Symbol Notation',
    'Check math for pasted Unicode ɔ, and spelled-out "open o symbol" / "open o", with Jump buttons (read-only)',
    ['Unicode Open O Symbol Check', 'Spelled Open O Symbol Check', 'openo Check'], runAuditOpeno174),
  cmd('insert-wasy-lozenge-symbol', 'Insert Wasy Lozenge Symbol',
    'Insert \\wasylozenge at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['wasylozenge Insert', 'Wasy Lozenge Symbol Insert', 'wasylozenge Insert'], runInsertWasylozenge174),
  cmd('cycle-wasy-lozenge-symbol-at-caret', 'Cycle Wasy Lozenge Symbol at Caret',
    'Cycle the wasy lozenge symbol at the caret between \\wasylozenge and \\wasytherefore (adds \\usepackage{amssymb} when needed)',
    ['wasylozenge wasytherefore Cycle', 'Wasy Lozenge Symbol Cycle', 'wasylozenge Cycle'], runCycleWasylozenge174),
  cmd('audit-wasy-lozenge-symbol-notation', 'Audit Wasy Lozenge Symbol Notation',
    'Check math for pasted Unicode ◊, and spelled-out "wasy lozenge symbol" / "wasy lozenge", with Jump buttons (read-only)',
    ['Unicode Wasy Lozenge Symbol Check', 'Spelled Wasy Lozenge Symbol Check', 'wasylozenge Check'], runAuditWasylozenge174),
  cmd('insert-wasy-therefore-symbol', 'Insert Wasy Therefore Symbol',
    'Insert \\wasytherefore at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['wasytherefore Insert', 'Wasy Therefore Symbol Insert', 'wasytherefore Insert'], runInsertWasytherefore174),
  cmd('cycle-wasy-therefore-symbol-at-caret', 'Cycle Wasy Therefore Symbol at Caret',
    'Cycle the wasy therefore symbol at the caret between \\wasytherefore and \\wasylozenge (adds \\usepackage{amssymb} when needed)',
    ['wasytherefore wasylozenge Cycle', 'Wasy Therefore Symbol Cycle', 'wasytherefore Cycle'], runCycleWasytherefore174),
  cmd('audit-wasy-therefore-symbol-notation', 'Audit Wasy Therefore Symbol Notation',
    'Check math for pasted Unicode ∴, and spelled-out "wasy therefore symbol" / "wasy therefore", with Jump buttons (read-only)',
    ['Unicode Wasy Therefore Symbol Check', 'Spelled Wasy Therefore Symbol Check', 'wasytherefore Check'], runAuditWasytherefore174),
]);

export const methods = {};
