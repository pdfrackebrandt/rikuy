// Power-user UI/UX wave 277 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. diagonal dots symbol notation ergonomics (src/ui/ddots277.js)
// 2. vertical dots symbol notation ergonomics (src/ui/vdots277.js)
// 3. long left arrow symbol notation ergonomics (src/ui/longleftarrow277.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertDdots277Edits, cycleDdots277Edits, openDdots277Audit } from '../ui/ddots277.js';
import { insertVdots277Edits, cycleVdots277Edits, openVdots277Audit } from '../ui/vdots277.js';
import { insertLongleftarrow277Edits, cycleLongleftarrow277Edits, openLongleftarrow277Audit } from '../ui/longleftarrow277.js';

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
















// ---- 1. Diagonal Dots Symbol --------------------

function runInsertDdots277(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDdots277Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-diagonal-dots-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ddots' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDdots277(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDdots277Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a diagonal dots symbol such as \\ddots or \\vdots.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-diagonal-dots-symbol-at-caret', res.pos)) return false;
  toast(app, 'Diagonal Dots Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDdots277(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDdots277Audit(app, ctx.f);
}


// ---- 2. Vertical Dots Symbol --------------------

function runInsertVdots277(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVdots277Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-vertical-dots-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\vdots' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVdots277(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVdots277Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a vertical dots symbol such as \\vdots or \\ddots.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-vertical-dots-symbol-at-caret', res.pos)) return false;
  toast(app, 'Vertical Dots Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVdots277(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVdots277Audit(app, ctx.f);
}


// ---- 3. Long Left Arrow Symbol --------------------

function runInsertLongleftarrow277(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLongleftarrow277Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-long-left-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\longleftarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLongleftarrow277(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLongleftarrow277Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a long left arrow symbol such as \\longleftarrow or \\longrightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-long-left-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Long Left Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLongleftarrow277(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLongleftarrow277Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-diagonal-dots-symbol', 'Insert Diagonal Dots Symbol',
    'Insert \\ddots at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ddots Insert', 'Diagonal Dots Symbol Insert', 'ddots Insert'], runInsertDdots277),
  cmd('cycle-diagonal-dots-symbol-at-caret', 'Cycle Diagonal Dots Symbol at Caret',
    'Cycle the diagonal dots symbol at the caret between \\ddots and \\vdots (adds \\usepackage{amssymb} when needed)',
    ['ddots vdots Cycle', 'Diagonal Dots Symbol Cycle', 'ddots Cycle'], runCycleDdots277),
  cmd('audit-diagonal-dots-symbol-notation', 'Audit Diagonal Dots Symbol Notation',
    'Check math for pasted Unicode ⋱, and spelled-out "diagonal dots symbol" / "diagonal dots", with Jump buttons (read-only)',
    ['Unicode Diagonal Dots Symbol Check', 'Spelled Diagonal Dots Symbol Check', 'ddots Check'], runAuditDdots277),
  cmd('insert-vertical-dots-symbol', 'Insert Vertical Dots Symbol',
    'Insert \\vdots at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['vdots Insert', 'Vertical Dots Symbol Insert', 'vdots Insert'], runInsertVdots277),
  cmd('cycle-vertical-dots-symbol-at-caret', 'Cycle Vertical Dots Symbol at Caret',
    'Cycle the vertical dots symbol at the caret between \\vdots and \\ddots (adds \\usepackage{amssymb} when needed)',
    ['vdots ddots Cycle', 'Vertical Dots Symbol Cycle', 'vdots Cycle'], runCycleVdots277),
  cmd('audit-vertical-dots-symbol-notation', 'Audit Vertical Dots Symbol Notation',
    'Check math for pasted Unicode ⋮, and spelled-out "vertical dots symbol" / "vertical dots", with Jump buttons (read-only)',
    ['Unicode Vertical Dots Symbol Check', 'Spelled Vertical Dots Symbol Check', 'vdots Check'], runAuditVdots277),
  cmd('insert-long-left-arrow-symbol', 'Insert Long Left Arrow Symbol',
    'Insert \\longleftarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['longleftarrow Insert', 'Long Left Arrow Symbol Insert', 'longleftarrow Insert'], runInsertLongleftarrow277),
  cmd('cycle-long-left-arrow-symbol-at-caret', 'Cycle Long Left Arrow Symbol at Caret',
    'Cycle the long left arrow symbol at the caret between \\longleftarrow and \\longrightarrow (adds \\usepackage{amssymb} when needed)',
    ['longleftarrow longrightarrow Cycle', 'Long Left Arrow Symbol Cycle', 'longleftarrow Cycle'], runCycleLongleftarrow277),
  cmd('audit-long-left-arrow-symbol-notation', 'Audit Long Left Arrow Symbol Notation',
    'Check math for pasted Unicode ⟵, and spelled-out "long left arrow symbol" / "long left arrow", with Jump buttons (read-only)',
    ['Unicode Long Left Arrow Symbol Check', 'Spelled Long Left Arrow Symbol Check', 'longleftarrow Check'], runAuditLongleftarrow277),
]);

export const methods = {};
