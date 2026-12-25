// Power-user UI/UX wave 198 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym wash at forty symbol notation ergonomics (src/ui/atforty198.js)
// 2. marvosym wash at sixty symbol notation ergonomics (src/ui/atsixty198.js)
// 3. marvosym wash at ninety five symbol notation ergonomics (src/ui/atninetyfive198.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertAtforty198Edits, cycleAtforty198Edits, openAtforty198Audit } from '../ui/atforty198.js';
import { insertAtsixty198Edits, cycleAtsixty198Edits, openAtsixty198Audit } from '../ui/atsixty198.js';
import { insertAtninetyfive198Edits, cycleAtninetyfive198Edits, openAtninetyfive198Audit } from '../ui/atninetyfive198.js';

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
















// ---- 1. Marvosym Wash At Forty Symbol --------------------

function runInsertAtforty198(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAtforty198Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-wash-at-forty-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\AtForty' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAtforty198(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAtforty198Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym wash at forty symbol such as \\AtForty or \\ShortForty.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-wash-at-forty-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Wash At Forty Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAtforty198(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAtforty198Audit(app, ctx.f);
}


// ---- 2. Marvosym Wash At Sixty Symbol --------------------

function runInsertAtsixty198(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAtsixty198Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-wash-at-sixty-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\AtSixty' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAtsixty198(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAtsixty198Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym wash at sixty symbol such as \\AtSixty or \\ShortSixty.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-wash-at-sixty-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Wash At Sixty Symbol: ' + res.from + ' ♨ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAtsixty198(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAtsixty198Audit(app, ctx.f);
}


// ---- 3. Marvosym Wash At Ninety Five Symbol --------------------

function runInsertAtninetyfive198(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAtninetyfive198Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-wash-at-ninety-five-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\AtNinetyFive' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAtninetyfive198(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAtninetyfive198Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym wash at ninety five symbol such as \\AtNinetyFive or \\ShortNinetyFive.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-wash-at-ninety-five-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Wash At Ninety Five Symbol: ' + res.from + ' ♲ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAtninetyfive198(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAtninetyfive198Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-wash-at-forty-symbol', 'Insert Marvosym Wash At Forty Symbol',
    'Insert \\AtForty at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['AtForty Insert', 'Marvosym Wash At Forty Symbol Insert', 'AtForty Insert'], runInsertAtforty198),
  cmd('cycle-marvosym-wash-at-forty-symbol-at-caret', 'Cycle Marvosym Wash At Forty Symbol at Caret',
    'Cycle the marvosym wash at forty symbol at the caret between \\AtForty and \\ShortForty (adds \\usepackage{amssymb} when needed)',
    ['AtForty ShortForty Cycle', 'Marvosym Wash At Forty Symbol Cycle', 'AtForty Cycle'], runCycleAtforty198),
  cmd('audit-marvosym-wash-at-forty-symbol-notation', 'Audit Marvosym Wash At Forty Symbol Notation',
    'Check math for pasted Unicode 🧺, and spelled-out "marvosym wash at forty symbol" / "marvosym wash at forty", with Jump buttons (read-only)',
    ['Unicode Marvosym Wash At Forty Symbol Check', 'Spelled Marvosym Wash At Forty Symbol Check', 'AtForty Check'], runAuditAtforty198),
  cmd('insert-marvosym-wash-at-sixty-symbol', 'Insert Marvosym Wash At Sixty Symbol',
    'Insert \\AtSixty at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['AtSixty Insert', 'Marvosym Wash At Sixty Symbol Insert', 'AtSixty Insert'], runInsertAtsixty198),
  cmd('cycle-marvosym-wash-at-sixty-symbol-at-caret', 'Cycle Marvosym Wash At Sixty Symbol at Caret',
    'Cycle the marvosym wash at sixty symbol at the caret between \\AtSixty and \\ShortSixty (adds \\usepackage{amssymb} when needed)',
    ['AtSixty ShortSixty Cycle', 'Marvosym Wash At Sixty Symbol Cycle', 'AtSixty Cycle'], runCycleAtsixty198),
  cmd('audit-marvosym-wash-at-sixty-symbol-notation', 'Audit Marvosym Wash At Sixty Symbol Notation',
    'Check math for pasted Unicode ♨, and spelled-out "marvosym wash at sixty symbol" / "marvosym wash at sixty", with Jump buttons (read-only)',
    ['Unicode Marvosym Wash At Sixty Symbol Check', 'Spelled Marvosym Wash At Sixty Symbol Check', 'AtSixty Check'], runAuditAtsixty198),
  cmd('insert-marvosym-wash-at-ninety-five-symbol', 'Insert Marvosym Wash At Ninety Five Symbol',
    'Insert \\AtNinetyFive at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['AtNinetyFive Insert', 'Marvosym Wash At Ninety Five Symbol Insert', 'AtNinetyFive Insert'], runInsertAtninetyfive198),
  cmd('cycle-marvosym-wash-at-ninety-five-symbol-at-caret', 'Cycle Marvosym Wash At Ninety Five Symbol at Caret',
    'Cycle the marvosym wash at ninety five symbol at the caret between \\AtNinetyFive and \\ShortNinetyFive (adds \\usepackage{amssymb} when needed)',
    ['AtNinetyFive ShortNinetyFive Cycle', 'Marvosym Wash At Ninety Five Symbol Cycle', 'AtNinetyFive Cycle'], runCycleAtninetyfive198),
  cmd('audit-marvosym-wash-at-ninety-five-symbol-notation', 'Audit Marvosym Wash At Ninety Five Symbol Notation',
    'Check math for pasted Unicode ♲, and spelled-out "marvosym wash at ninety five symbol" / "marvosym wash at ninety five", with Jump buttons (read-only)',
    ['Unicode Marvosym Wash At Ninety Five Symbol Check', 'Spelled Marvosym Wash At Ninety Five Symbol Check', 'AtNinetyFive Check'], runAuditAtninetyfive198),
]);

export const methods = {};
