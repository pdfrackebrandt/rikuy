// Power-user UI/UX wave 276 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. wasy open circle symbol notation ergonomics (src/ui/wasyocircle276.js)
// 2. manfnt rotated quarter circle symbol notation ergonomics (src/ui/manrotatedquartercircle276.js)
// 3. manfnt impossible cube symbol notation ergonomics (src/ui/manimpossiblecube276.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertWasyocircle276Edits, cycleWasyocircle276Edits, openWasyocircle276Audit } from '../ui/wasyocircle276.js';
import { insertManrotatedquartercircle276Edits, cycleManrotatedquartercircle276Edits, openManrotatedquartercircle276Audit } from '../ui/manrotatedquartercircle276.js';
import { insertManimpossiblecube276Edits, cycleManimpossiblecube276Edits, openManimpossiblecube276Audit } from '../ui/manimpossiblecube276.js';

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
















// ---- 1. Wasy Open Circle Symbol --------------------

function runInsertWasyocircle276(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyocircle276Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-open-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ocircle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyocircle276(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyocircle276Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy open circle symbol such as \\ocircle or \\Circle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-open-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Open Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyocircle276(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyocircle276Audit(app, ctx.f);
}


// ---- 2. Manfnt Rotated Quarter Circle Symbol --------------------

function runInsertManrotatedquartercircle276(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManrotatedquartercircle276Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-rotated-quarter-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manrotatedquartercircle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManrotatedquartercircle276(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManrotatedquartercircle276Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt rotated quarter circle symbol such as \\manrotatedquartercircle or \\manquartercircle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-rotated-quarter-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Rotated Quarter Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManrotatedquartercircle276(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManrotatedquartercircle276Audit(app, ctx.f);
}


// ---- 3. Manfnt Impossible Cube Symbol --------------------

function runInsertManimpossiblecube276(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManimpossiblecube276Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-impossible-cube-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manimpossiblecube' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManimpossiblecube276(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManimpossiblecube276Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt impossible cube symbol such as \\manimpossiblecube or \\mancube.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-impossible-cube-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Impossible Cube Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManimpossiblecube276(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManimpossiblecube276Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-wasy-open-circle-symbol', 'Insert Wasy Open Circle Symbol',
    'Insert \\ocircle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ocircle Insert', 'Wasy Open Circle Symbol Insert', 'ocircle Insert'], runInsertWasyocircle276),
  cmd('cycle-wasy-open-circle-symbol-at-caret', 'Cycle Wasy Open Circle Symbol at Caret',
    'Cycle the wasy open circle symbol at the caret between \\ocircle and \\Circle (adds \\usepackage{amssymb} when needed)',
    ['ocircle Circle Cycle', 'Wasy Open Circle Symbol Cycle', 'ocircle Cycle'], runCycleWasyocircle276),
  cmd('audit-wasy-open-circle-symbol-notation', 'Audit Wasy Open Circle Symbol Notation',
    'Check math for pasted Unicode ○, and spelled-out "wasy open circle symbol" / "wasy open circle", with Jump buttons (read-only)',
    ['Unicode Wasy Open Circle Symbol Check', 'Spelled Wasy Open Circle Symbol Check', 'ocircle Check'], runAuditWasyocircle276),
  cmd('insert-manfnt-rotated-quarter-circle-symbol', 'Insert Manfnt Rotated Quarter Circle Symbol',
    'Insert \\manrotatedquartercircle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manrotatedquartercircle Insert', 'Manfnt Rotated Quarter Circle Symbol Insert', 'manrotatedquartercircle Insert'], runInsertManrotatedquartercircle276),
  cmd('cycle-manfnt-rotated-quarter-circle-symbol-at-caret', 'Cycle Manfnt Rotated Quarter Circle Symbol at Caret',
    'Cycle the manfnt rotated quarter circle symbol at the caret between \\manrotatedquartercircle and \\manquartercircle (adds \\usepackage{amssymb} when needed)',
    ['manrotatedquartercircle manquartercircle Cycle', 'Manfnt Rotated Quarter Circle Symbol Cycle', 'manrotatedquartercircle Cycle'], runCycleManrotatedquartercircle276),
  cmd('audit-manfnt-rotated-quarter-circle-symbol-notation', 'Audit Manfnt Rotated Quarter Circle Symbol Notation',
    'Check math for pasted Unicode ◟, and spelled-out "manfnt rotated quarter circle symbol" / "manfnt rotated quarter circle", with Jump buttons (read-only)',
    ['Unicode Manfnt Rotated Quarter Circle Symbol Check', 'Spelled Manfnt Rotated Quarter Circle Symbol Check', 'manrotatedquartercircle Check'], runAuditManrotatedquartercircle276),
  cmd('insert-manfnt-impossible-cube-symbol', 'Insert Manfnt Impossible Cube Symbol',
    'Insert \\manimpossiblecube at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manimpossiblecube Insert', 'Manfnt Impossible Cube Symbol Insert', 'manimpossiblecube Insert'], runInsertManimpossiblecube276),
  cmd('cycle-manfnt-impossible-cube-symbol-at-caret', 'Cycle Manfnt Impossible Cube Symbol at Caret',
    'Cycle the manfnt impossible cube symbol at the caret between \\manimpossiblecube and \\mancube (adds \\usepackage{amssymb} when needed)',
    ['manimpossiblecube mancube Cycle', 'Manfnt Impossible Cube Symbol Cycle', 'manimpossiblecube Cycle'], runCycleManimpossiblecube276),
  cmd('audit-manfnt-impossible-cube-symbol-notation', 'Audit Manfnt Impossible Cube Symbol Notation',
    'Check math for pasted Unicode ⬡, and spelled-out "manfnt impossible cube symbol" / "manfnt impossible cube", with Jump buttons (read-only)',
    ['Unicode Manfnt Impossible Cube Symbol Check', 'Spelled Manfnt Impossible Cube Symbol Check', 'manimpossiblecube Check'], runAuditManimpossiblecube276),
]);

export const methods = {};
