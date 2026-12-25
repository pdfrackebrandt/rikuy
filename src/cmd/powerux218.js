// Power-user UI/UX wave 218 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. dangerous bend symbol notation ergonomics (src/ui/dbend218.js)
// 2. left handed dangerous bend symbol notation ergonomics (src/ui/lhdbend218.js)
// 3. reversed video dangerous bend symbol notation ergonomics (src/ui/reversedvideodbend218.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertDbend218Edits, cycleDbend218Edits, openDbend218Audit } from '../ui/dbend218.js';
import { insertLhdbend218Edits, cycleLhdbend218Edits, openLhdbend218Audit } from '../ui/lhdbend218.js';
import { insertReversedvideodbend218Edits, cycleReversedvideodbend218Edits, openReversedvideodbend218Audit } from '../ui/reversedvideodbend218.js';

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
















// ---- 1. Dangerous Bend Symbol --------------------

function runInsertDbend218(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDbend218Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-dangerous-bend-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\dbend' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDbend218(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDbend218Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a dangerous bend symbol such as \\dbend or \\textdbend.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-dangerous-bend-symbol-at-caret', res.pos)) return false;
  toast(app, 'Dangerous Bend Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDbend218(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDbend218Audit(app, ctx.f);
}


// ---- 2. Left Handed Dangerous Bend Symbol --------------------

function runInsertLhdbend218(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLhdbend218Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-handed-dangerous-bend-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\lhdbend' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLhdbend218(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLhdbend218Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left handed dangerous bend symbol such as \\lhdbend or \\textlhdbend.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-handed-dangerous-bend-symbol-at-caret', res.pos)) return false;
  toast(app, 'Left Handed Dangerous Bend Symbol: ' + res.from + ' ⚠ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLhdbend218(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLhdbend218Audit(app, ctx.f);
}


// ---- 3. Reversed Video Dangerous Bend Symbol --------------------

function runInsertReversedvideodbend218(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertReversedvideodbend218Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-reversed-video-dangerous-bend-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\reversedvideodbend' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleReversedvideodbend218(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleReversedvideodbend218Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a reversed video dangerous bend symbol such as \\reversedvideodbend or \\textreversedvideodbend.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-reversed-video-dangerous-bend-symbol-at-caret', res.pos)) return false;
  toast(app, 'Reversed Video Dangerous Bend Symbol: ' + res.from + ' ⚠ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditReversedvideodbend218(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openReversedvideodbend218Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-dangerous-bend-symbol', 'Insert Dangerous Bend Symbol',
    'Insert \\dbend at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['dbend Insert', 'Dangerous Bend Symbol Insert', 'dbend Insert'], runInsertDbend218),
  cmd('cycle-dangerous-bend-symbol-at-caret', 'Cycle Dangerous Bend Symbol at Caret',
    'Cycle the dangerous bend symbol at the caret between \\dbend and \\textdbend (adds \\usepackage{amssymb} when needed)',
    ['dbend textdbend Cycle', 'Dangerous Bend Symbol Cycle', 'dbend Cycle'], runCycleDbend218),
  cmd('audit-dangerous-bend-symbol-notation', 'Audit Dangerous Bend Symbol Notation',
    'Check math for pasted Unicode ⚠, and spelled-out "dangerous bend symbol" / "dangerous bend", with Jump buttons (read-only)',
    ['Unicode Dangerous Bend Symbol Check', 'Spelled Dangerous Bend Symbol Check', 'dbend Check'], runAuditDbend218),
  cmd('insert-left-handed-dangerous-bend-symbol', 'Insert Left Handed Dangerous Bend Symbol',
    'Insert \\lhdbend at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['lhdbend Insert', 'Left Handed Dangerous Bend Symbol Insert', 'lhdbend Insert'], runInsertLhdbend218),
  cmd('cycle-left-handed-dangerous-bend-symbol-at-caret', 'Cycle Left Handed Dangerous Bend Symbol at Caret',
    'Cycle the left handed dangerous bend symbol at the caret between \\lhdbend and \\textlhdbend (adds \\usepackage{amssymb} when needed)',
    ['lhdbend textlhdbend Cycle', 'Left Handed Dangerous Bend Symbol Cycle', 'lhdbend Cycle'], runCycleLhdbend218),
  cmd('audit-left-handed-dangerous-bend-symbol-notation', 'Audit Left Handed Dangerous Bend Symbol Notation',
    'Check math for pasted Unicode ⚠, and spelled-out "left handed dangerous bend symbol" / "left handed dangerous bend", with Jump buttons (read-only)',
    ['Unicode Left Handed Dangerous Bend Symbol Check', 'Spelled Left Handed Dangerous Bend Symbol Check', 'lhdbend Check'], runAuditLhdbend218),
  cmd('insert-reversed-video-dangerous-bend-symbol', 'Insert Reversed Video Dangerous Bend Symbol',
    'Insert \\reversedvideodbend at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['reversedvideodbend Insert', 'Reversed Video Dangerous Bend Symbol Insert', 'reversedvideodbend Insert'], runInsertReversedvideodbend218),
  cmd('cycle-reversed-video-dangerous-bend-symbol-at-caret', 'Cycle Reversed Video Dangerous Bend Symbol at Caret',
    'Cycle the reversed video dangerous bend symbol at the caret between \\reversedvideodbend and \\textreversedvideodbend (adds \\usepackage{amssymb} when needed)',
    ['reversedvideodbend textreversedvideodbend Cycle', 'Reversed Video Dangerous Bend Symbol Cycle', 'reversedvideodbend Cycle'], runCycleReversedvideodbend218),
  cmd('audit-reversed-video-dangerous-bend-symbol-notation', 'Audit Reversed Video Dangerous Bend Symbol Notation',
    'Check math for pasted Unicode ⚠, and spelled-out "reversed video dangerous bend symbol" / "reversed video dangerous bend", with Jump buttons (read-only)',
    ['Unicode Reversed Video Dangerous Bend Symbol Check', 'Spelled Reversed Video Dangerous Bend Symbol Check', 'reversedvideodbend Check'], runAuditReversedvideodbend218),
]);

export const methods = {};
