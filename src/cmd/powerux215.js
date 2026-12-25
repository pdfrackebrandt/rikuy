// Power-user UI/UX wave 215 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym courier euro symbol notation ergonomics (src/ui/eurcr215.js)
// 2. marvosym helvetica euro symbol notation ergonomics (src/ui/eurhv215.js)
// 3. marvosym times euro symbol notation ergonomics (src/ui/eurtm215.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertEurcr215Edits, cycleEurcr215Edits, openEurcr215Audit } from '../ui/eurcr215.js';
import { insertEurhv215Edits, cycleEurhv215Edits, openEurhv215Audit } from '../ui/eurhv215.js';
import { insertEurtm215Edits, cycleEurtm215Edits, openEurtm215Audit } from '../ui/eurtm215.js';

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
















// ---- 1. Marvosym Courier Euro Symbol --------------------

function runInsertEurcr215(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEurcr215Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-courier-euro-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\EurCr' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEurcr215(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEurcr215Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym courier euro symbol such as \\EurCr or \\EURcr.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-courier-euro-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Courier Euro Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEurcr215(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEurcr215Audit(app, ctx.f);
}


// ---- 2. Marvosym Helvetica Euro Symbol --------------------

function runInsertEurhv215(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEurhv215Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-helvetica-euro-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\EurHv' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEurhv215(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEurhv215Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym helvetica euro symbol such as \\EurHv or \\EURhv.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-helvetica-euro-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Helvetica Euro Symbol: ' + res.from + ' € ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEurhv215(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEurhv215Audit(app, ctx.f);
}


// ---- 3. Marvosym Times Euro Symbol --------------------

function runInsertEurtm215(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEurtm215Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-times-euro-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\EurTm' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEurtm215(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEurtm215Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym times euro symbol such as \\EurTm or \\EURtm.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-times-euro-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Times Euro Symbol: ' + res.from + ' € ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEurtm215(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEurtm215Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-courier-euro-symbol', 'Insert Marvosym Courier Euro Symbol',
    'Insert \\EurCr at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['EurCr Insert', 'Marvosym Courier Euro Symbol Insert', 'EurCr Insert'], runInsertEurcr215),
  cmd('cycle-marvosym-courier-euro-symbol-at-caret', 'Cycle Marvosym Courier Euro Symbol at Caret',
    'Cycle the marvosym courier euro symbol at the caret between \\EurCr and \\EURcr (adds \\usepackage{amssymb} when needed)',
    ['EurCr EURcr Cycle', 'Marvosym Courier Euro Symbol Cycle', 'EurCr Cycle'], runCycleEurcr215),
  cmd('audit-marvosym-courier-euro-symbol-notation', 'Audit Marvosym Courier Euro Symbol Notation',
    'Check math for pasted Unicode €, and spelled-out "marvosym courier euro symbol" / "marvosym courier euro", with Jump buttons (read-only)',
    ['Unicode Marvosym Courier Euro Symbol Check', 'Spelled Marvosym Courier Euro Symbol Check', 'EurCr Check'], runAuditEurcr215),
  cmd('insert-marvosym-helvetica-euro-symbol', 'Insert Marvosym Helvetica Euro Symbol',
    'Insert \\EurHv at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['EurHv Insert', 'Marvosym Helvetica Euro Symbol Insert', 'EurHv Insert'], runInsertEurhv215),
  cmd('cycle-marvosym-helvetica-euro-symbol-at-caret', 'Cycle Marvosym Helvetica Euro Symbol at Caret',
    'Cycle the marvosym helvetica euro symbol at the caret between \\EurHv and \\EURhv (adds \\usepackage{amssymb} when needed)',
    ['EurHv EURhv Cycle', 'Marvosym Helvetica Euro Symbol Cycle', 'EurHv Cycle'], runCycleEurhv215),
  cmd('audit-marvosym-helvetica-euro-symbol-notation', 'Audit Marvosym Helvetica Euro Symbol Notation',
    'Check math for pasted Unicode €, and spelled-out "marvosym helvetica euro symbol" / "marvosym helvetica euro", with Jump buttons (read-only)',
    ['Unicode Marvosym Helvetica Euro Symbol Check', 'Spelled Marvosym Helvetica Euro Symbol Check', 'EurHv Check'], runAuditEurhv215),
  cmd('insert-marvosym-times-euro-symbol', 'Insert Marvosym Times Euro Symbol',
    'Insert \\EurTm at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['EurTm Insert', 'Marvosym Times Euro Symbol Insert', 'EurTm Insert'], runInsertEurtm215),
  cmd('cycle-marvosym-times-euro-symbol-at-caret', 'Cycle Marvosym Times Euro Symbol at Caret',
    'Cycle the marvosym times euro symbol at the caret between \\EurTm and \\EURtm (adds \\usepackage{amssymb} when needed)',
    ['EurTm EURtm Cycle', 'Marvosym Times Euro Symbol Cycle', 'EurTm Cycle'], runCycleEurtm215),
  cmd('audit-marvosym-times-euro-symbol-notation', 'Audit Marvosym Times Euro Symbol Notation',
    'Check math for pasted Unicode €, and spelled-out "marvosym times euro symbol" / "marvosym times euro", with Jump buttons (read-only)',
    ['Unicode Marvosym Times Euro Symbol Check', 'Spelled Marvosym Times Euro Symbol Check', 'EurTm Check'], runAuditEurtm215),
]);

export const methods = {};
