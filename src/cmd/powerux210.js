// Power-user UI/UX wave 210 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. wasy recorder symbol notation ergonomics (src/ui/wasyrecorder210.js)
// 2. wasy currency symbol notation ergonomics (src/ui/wasycurrency210.js)
// 3. wasy ac symbol notation ergonomics (src/ui/wasyac210.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertWasyrecorder210Edits, cycleWasyrecorder210Edits, openWasyrecorder210Audit } from '../ui/wasyrecorder210.js';
import { insertWasycurrency210Edits, cycleWasycurrency210Edits, openWasycurrency210Audit } from '../ui/wasycurrency210.js';
import { insertWasyac210Edits, cycleWasyac210Edits, openWasyac210Audit } from '../ui/wasyac210.js';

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
















// ---- 1. Wasy Recorder Symbol --------------------

function runInsertWasyrecorder210(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyrecorder210Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-recorder-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\recorder' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyrecorder210(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyrecorder210Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy recorder symbol such as \\recorder or \\phone.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-recorder-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Recorder Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyrecorder210(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyrecorder210Audit(app, ctx.f);
}


// ---- 2. Wasy Currency Symbol --------------------

function runInsertWasycurrency210(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasycurrency210Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-currency-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\currency' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasycurrency210(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasycurrency210Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy currency symbol such as \\currency or \\textcurrency.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-currency-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Currency Symbol: ' + res.from + ' ¤ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasycurrency210(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasycurrency210Audit(app, ctx.f);
}


// ---- 3. Wasy AC Symbol --------------------

function runInsertWasyac210(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyac210Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-ac-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\AC' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyac210(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyac210Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy ac symbol such as \\AC or \\sim.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-ac-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy AC Symbol: ' + res.from + ' ∿ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyac210(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyac210Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-wasy-recorder-symbol', 'Insert Wasy Recorder Symbol',
    'Insert \\recorder at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['recorder Insert', 'Wasy Recorder Symbol Insert', 'recorder Insert'], runInsertWasyrecorder210),
  cmd('cycle-wasy-recorder-symbol-at-caret', 'Cycle Wasy Recorder Symbol at Caret',
    'Cycle the wasy recorder symbol at the caret between \\recorder and \\phone (adds \\usepackage{amssymb} when needed)',
    ['recorder phone Cycle', 'Wasy Recorder Symbol Cycle', 'recorder Cycle'], runCycleWasyrecorder210),
  cmd('audit-wasy-recorder-symbol-notation', 'Audit Wasy Recorder Symbol Notation',
    'Check math for pasted Unicode 📼, and spelled-out "wasy recorder symbol" / "wasy recorder", with Jump buttons (read-only)',
    ['Unicode Wasy Recorder Symbol Check', 'Spelled Wasy Recorder Symbol Check', 'recorder Check'], runAuditWasyrecorder210),
  cmd('insert-wasy-currency-symbol', 'Insert Wasy Currency Symbol',
    'Insert \\currency at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['currency Insert', 'Wasy Currency Symbol Insert', 'currency Insert'], runInsertWasycurrency210),
  cmd('cycle-wasy-currency-symbol-at-caret', 'Cycle Wasy Currency Symbol at Caret',
    'Cycle the wasy currency symbol at the caret between \\currency and \\textcurrency (adds \\usepackage{amssymb} when needed)',
    ['currency textcurrency Cycle', 'Wasy Currency Symbol Cycle', 'currency Cycle'], runCycleWasycurrency210),
  cmd('audit-wasy-currency-symbol-notation', 'Audit Wasy Currency Symbol Notation',
    'Check math for pasted Unicode ¤, and spelled-out "wasy currency symbol" / "wasy currency", with Jump buttons (read-only)',
    ['Unicode Wasy Currency Symbol Check', 'Spelled Wasy Currency Symbol Check', 'currency Check'], runAuditWasycurrency210),
  cmd('insert-wasy-ac-symbol', 'Insert Wasy AC Symbol',
    'Insert \\AC at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['AC Insert', 'Wasy AC Symbol Insert', 'AC Insert'], runInsertWasyac210),
  cmd('cycle-wasy-ac-symbol-at-caret', 'Cycle Wasy AC Symbol at Caret',
    'Cycle the wasy ac symbol at the caret between \\AC and \\sim (adds \\usepackage{amssymb} when needed)',
    ['AC sim Cycle', 'Wasy AC Symbol Cycle', 'AC Cycle'], runCycleWasyac210),
  cmd('audit-wasy-ac-symbol-notation', 'Audit Wasy AC Symbol Notation',
    'Check math for pasted Unicode ∿, and spelled-out "wasy ac symbol" / "wasy ac", with Jump buttons (read-only)',
    ['Unicode Wasy AC Symbol Check', 'Spelled Wasy AC Symbol Check', 'AC Check'], runAuditWasyac210),
]);

export const methods = {};
