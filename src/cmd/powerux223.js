// Power-user UI/UX wave 223 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. manfnt horizontal pen nib symbol notation ergonomics (src/ui/manhpennib223.js)
// 2. manfnt vertical pen nib symbol notation ergonomics (src/ui/manvpennib223.js)
// 3. manfnt tilted pen nib symbol notation ergonomics (src/ui/mantiltpennib223.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertManhpennib223Edits, cycleManhpennib223Edits, openManhpennib223Audit } from '../ui/manhpennib223.js';
import { insertManvpennib223Edits, cycleManvpennib223Edits, openManvpennib223Audit } from '../ui/manvpennib223.js';
import { insertMantiltpennib223Edits, cycleMantiltpennib223Edits, openMantiltpennib223Audit } from '../ui/mantiltpennib223.js';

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
















// ---- 1. Manfnt Horizontal Pen Nib Symbol --------------------

function runInsertManhpennib223(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManhpennib223Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-horizontal-pen-nib-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manhpennib' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManhpennib223(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManhpennib223Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt horizontal pen nib symbol such as \\manhpennib or \\mantiltpennib.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-horizontal-pen-nib-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Horizontal Pen Nib Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManhpennib223(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManhpennib223Audit(app, ctx.f);
}


// ---- 2. Manfnt Vertical Pen Nib Symbol --------------------

function runInsertManvpennib223(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManvpennib223Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-vertical-pen-nib-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manvpennib' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManvpennib223(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManvpennib223Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt vertical pen nib symbol such as \\manvpennib or \\manhpennib.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-vertical-pen-nib-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Vertical Pen Nib Symbol: ' + res.from + ' ▮ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManvpennib223(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManvpennib223Audit(app, ctx.f);
}


// ---- 3. Manfnt Tilted Pen Nib Symbol --------------------

function runInsertMantiltpennib223(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMantiltpennib223Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-tilted-pen-nib-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mantiltpennib' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMantiltpennib223(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMantiltpennib223Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt tilted pen nib symbol such as \\mantiltpennib or \\manvpennib.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-tilted-pen-nib-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Tilted Pen Nib Symbol: ' + res.from + ' ▰ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMantiltpennib223(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMantiltpennib223Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-manfnt-horizontal-pen-nib-symbol', 'Insert Manfnt Horizontal Pen Nib Symbol',
    'Insert \\manhpennib at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manhpennib Insert', 'Manfnt Horizontal Pen Nib Symbol Insert', 'manhpennib Insert'], runInsertManhpennib223),
  cmd('cycle-manfnt-horizontal-pen-nib-symbol-at-caret', 'Cycle Manfnt Horizontal Pen Nib Symbol at Caret',
    'Cycle the manfnt horizontal pen nib symbol at the caret between \\manhpennib and \\mantiltpennib (adds \\usepackage{amssymb} when needed)',
    ['manhpennib mantiltpennib Cycle', 'Manfnt Horizontal Pen Nib Symbol Cycle', 'manhpennib Cycle'], runCycleManhpennib223),
  cmd('audit-manfnt-horizontal-pen-nib-symbol-notation', 'Audit Manfnt Horizontal Pen Nib Symbol Notation',
    'Check math for pasted Unicode ▬, and spelled-out "manfnt horizontal pen nib symbol" / "manfnt horizontal pen nib", with Jump buttons (read-only)',
    ['Unicode Manfnt Horizontal Pen Nib Symbol Check', 'Spelled Manfnt Horizontal Pen Nib Symbol Check', 'manhpennib Check'], runAuditManhpennib223),
  cmd('insert-manfnt-vertical-pen-nib-symbol', 'Insert Manfnt Vertical Pen Nib Symbol',
    'Insert \\manvpennib at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manvpennib Insert', 'Manfnt Vertical Pen Nib Symbol Insert', 'manvpennib Insert'], runInsertManvpennib223),
  cmd('cycle-manfnt-vertical-pen-nib-symbol-at-caret', 'Cycle Manfnt Vertical Pen Nib Symbol at Caret',
    'Cycle the manfnt vertical pen nib symbol at the caret between \\manvpennib and \\manhpennib (adds \\usepackage{amssymb} when needed)',
    ['manvpennib manhpennib Cycle', 'Manfnt Vertical Pen Nib Symbol Cycle', 'manvpennib Cycle'], runCycleManvpennib223),
  cmd('audit-manfnt-vertical-pen-nib-symbol-notation', 'Audit Manfnt Vertical Pen Nib Symbol Notation',
    'Check math for pasted Unicode ▮, and spelled-out "manfnt vertical pen nib symbol" / "manfnt vertical pen nib", with Jump buttons (read-only)',
    ['Unicode Manfnt Vertical Pen Nib Symbol Check', 'Spelled Manfnt Vertical Pen Nib Symbol Check', 'manvpennib Check'], runAuditManvpennib223),
  cmd('insert-manfnt-tilted-pen-nib-symbol', 'Insert Manfnt Tilted Pen Nib Symbol',
    'Insert \\mantiltpennib at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mantiltpennib Insert', 'Manfnt Tilted Pen Nib Symbol Insert', 'mantiltpennib Insert'], runInsertMantiltpennib223),
  cmd('cycle-manfnt-tilted-pen-nib-symbol-at-caret', 'Cycle Manfnt Tilted Pen Nib Symbol at Caret',
    'Cycle the manfnt tilted pen nib symbol at the caret between \\mantiltpennib and \\manvpennib (adds \\usepackage{amssymb} when needed)',
    ['mantiltpennib manvpennib Cycle', 'Manfnt Tilted Pen Nib Symbol Cycle', 'mantiltpennib Cycle'], runCycleMantiltpennib223),
  cmd('audit-manfnt-tilted-pen-nib-symbol-notation', 'Audit Manfnt Tilted Pen Nib Symbol Notation',
    'Check math for pasted Unicode ▰, and spelled-out "manfnt tilted pen nib symbol" / "manfnt tilted pen nib", with Jump buttons (read-only)',
    ['Unicode Manfnt Tilted Pen Nib Symbol Check', 'Spelled Manfnt Tilted Pen Nib Symbol Check', 'mantiltpennib Check'], runAuditMantiltpennib223),
]);

export const methods = {};
