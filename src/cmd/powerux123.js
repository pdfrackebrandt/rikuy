// Power-user UI/UX wave 123 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Double superset relation notation ergonomics (src/ui/Supset123.js)
// 2. Black triangle left symbol notation ergonomics (src/ui/blacktriangleleft123.js)
// 3. Black triangle right symbol notation ergonomics (src/ui/blacktriangleright123.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSupset123Edits, cycleSupset123Edits, openSupset123Audit } from '../ui/Supset123.js';
import { insertBlacktriangleleft123Edits, cycleBlacktriangleleft123Edits, openBlacktriangleleft123Audit } from '../ui/blacktriangleleft123.js';
import { insertBlacktriangleright123Edits, cycleBlacktriangleright123Edits, openBlacktriangleright123Audit } from '../ui/blacktriangleright123.js';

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








// ---- 1. Double Superset Relation --------------------

function runInsertSupset123(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSupset123Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-double-superset-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\Supset' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSupset123(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSupset123Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a double superset relation such as \\Supset or \\supset.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-double-superset-relation-at-caret', res.pos)) return false;
  toast(app, 'Double Superset: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSupset123(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSupset123Audit(app, ctx.f);
}


// ---- 2. Black Triangle Left Symbol --------------------

function runInsertBlacktriangleleft123(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBlacktriangleleft123Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-black-triangle-left-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\blacktriangleleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBlacktriangleleft123(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBlacktriangleleft123Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a black triangle left symbol such as \\blacktriangleleft or \\triangleleft.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-black-triangle-left-symbol-at-caret', res.pos)) return false;
  toast(app, 'Black Triangle Left: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBlacktriangleleft123(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBlacktriangleleft123Audit(app, ctx.f);
}


// ---- 3. Black Triangle Right Symbol --------------------

function runInsertBlacktriangleright123(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBlacktriangleright123Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-black-triangle-right-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\blacktriangleright' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBlacktriangleright123(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBlacktriangleright123Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a black triangle right symbol such as \\blacktriangleright or \\triangleright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-black-triangle-right-symbol-at-caret', res.pos)) return false;
  toast(app, 'Black Triangle Right: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBlacktriangleright123(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBlacktriangleright123Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-double-superset-relation', 'Insert Double Superset Relation',
    'Insert \\Supset at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Supset Insert', 'Double Superset Insert', 'Double Contains Insert'], runInsertSupset123),
  cmd('cycle-double-superset-relation-at-caret', 'Cycle Double Superset Relation at Caret',
    'Cycle the double superset relation at the caret between \\Supset and \\supset (adds \\usepackage{amssymb} when needed)',
    ['Supset Supset Cycle', 'Double Superset Cycle', 'Double Contains Cycle'], runCycleSupset123),
  cmd('audit-double-superset-relation-notation', 'Audit Double Superset Relation Notation',
    'Check math for pasted Unicode ⋑, and spelled-out "Supset" / "double superset" / "double contains", with Jump buttons (read-only)',
    ['Unicode Double Superset Check', 'Spelled Double Superset Check', 'Double Superset Relation Check'], runAuditSupset123),
  cmd('insert-black-triangle-left-symbol', 'Insert Black Triangle Left Symbol',
    'Insert \\blacktriangleleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Black Triangle Left Insert', 'Blacktriangleleft Insert', 'Filled Triangle Left Insert'], runInsertBlacktriangleleft123),
  cmd('cycle-black-triangle-left-symbol-at-caret', 'Cycle Black Triangle Left Symbol at Caret',
    'Cycle the black triangle left symbol at the caret between \\blacktriangleleft and \\triangleleft (adds \\usepackage{amssymb} when needed)',
    ['Black Triangle Left Triangleleft Cycle', 'Black Triangle Left Cycle', 'Filled Triangle Left Cycle'], runCycleBlacktriangleleft123),
  cmd('audit-black-triangle-left-symbol-notation', 'Audit Black Triangle Left Symbol Notation',
    'Check math for pasted Unicode ◀, and spelled-out "blacktriangleleft" / "black triangle left" / "filled triangle left", with Jump buttons (read-only)',
    ['Unicode Black Triangle Left Check', 'Spelled Black Triangle Left Check', 'Blacktriangleleft Check'], runAuditBlacktriangleleft123),
  cmd('insert-black-triangle-right-symbol', 'Insert Black Triangle Right Symbol',
    'Insert \\blacktriangleright at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Black Triangle Right Insert', 'Blacktriangleright Insert', 'Filled Triangle Right Insert'], runInsertBlacktriangleright123),
  cmd('cycle-black-triangle-right-symbol-at-caret', 'Cycle Black Triangle Right Symbol at Caret',
    'Cycle the black triangle right symbol at the caret between \\blacktriangleright and \\triangleright (adds \\usepackage{amssymb} when needed)',
    ['Black Triangle Right Triangleright Cycle', 'Black Triangle Right Cycle', 'Filled Triangle Right Cycle'], runCycleBlacktriangleright123),
  cmd('audit-black-triangle-right-symbol-notation', 'Audit Black Triangle Right Symbol Notation',
    'Check math for pasted Unicode ▶, and spelled-out "blacktriangleright" / "black triangle right" / "filled triangle right", with Jump buttons (read-only)',
    ['Unicode Black Triangle Right Check', 'Spelled Black Triangle Right Check', 'Blacktriangleright Check'], runAuditBlacktriangleright123),
]);

export const methods = {};
