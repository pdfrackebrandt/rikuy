// Power-user UI/UX wave 244 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp mu symbol notation ergonomics (src/ui/textmu244.js)
// 2. textcomp low tilde symbol notation ergonomics (src/ui/texttildelow244.js)
// 3. textcomp double hyphen symbol notation ergonomics (src/ui/textdblhyphen244.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextmu244Edits, cycleTextmu244Edits, openTextmu244Audit } from '../ui/textmu244.js';
import { insertTexttildelow244Edits, cycleTexttildelow244Edits, openTexttildelow244Audit } from '../ui/texttildelow244.js';
import { insertTextdblhyphen244Edits, cycleTextdblhyphen244Edits, openTextdblhyphen244Audit } from '../ui/textdblhyphen244.js';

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
















// ---- 1. Textcomp Mu Symbol --------------------

function runInsertTextmu244(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmu244Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-mu-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textmu' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmu244(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmu244Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp mu symbol such as \\textmu or \\mu.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-mu-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Mu Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmu244(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmu244Audit(app, ctx.f);
}


// ---- 2. Textcomp Low Tilde Symbol --------------------

function runInsertTexttildelow244(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTexttildelow244Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-low-tilde-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\texttildelow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTexttildelow244(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTexttildelow244Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp low tilde symbol such as \\texttildelow or \\textasciitilde.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-low-tilde-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Low Tilde Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTexttildelow244(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTexttildelow244Audit(app, ctx.f);
}


// ---- 3. Textcomp Double Hyphen Symbol --------------------

function runInsertTextdblhyphen244(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextdblhyphen244Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-double-hyphen-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textdblhyphen' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextdblhyphen244(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextdblhyphen244Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp double hyphen symbol such as \\textdblhyphen or \\texttwelveudash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-double-hyphen-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Double Hyphen Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextdblhyphen244(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextdblhyphen244Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-mu-symbol', 'Insert Textcomp Mu Symbol',
    'Insert \\textmu at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textmu Insert', 'Textcomp Mu Symbol Insert', 'textmu Insert'], runInsertTextmu244),
  cmd('cycle-textcomp-mu-symbol-at-caret', 'Cycle Textcomp Mu Symbol at Caret',
    'Cycle the textcomp mu symbol at the caret between \\textmu and \\mu (adds \\usepackage{amssymb} when needed)',
    ['textmu mu Cycle', 'Textcomp Mu Symbol Cycle', 'textmu Cycle'], runCycleTextmu244),
  cmd('audit-textcomp-mu-symbol-notation', 'Audit Textcomp Mu Symbol Notation',
    'Check math for pasted Unicode µ, and spelled-out "textcomp mu symbol" / "mu symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Mu Symbol Check', 'Spelled Textcomp Mu Symbol Check', 'textmu Check'], runAuditTextmu244),
  cmd('insert-textcomp-low-tilde-symbol', 'Insert Textcomp Low Tilde Symbol',
    'Insert \\texttildelow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['texttildelow Insert', 'Textcomp Low Tilde Symbol Insert', 'texttildelow Insert'], runInsertTexttildelow244),
  cmd('cycle-textcomp-low-tilde-symbol-at-caret', 'Cycle Textcomp Low Tilde Symbol at Caret',
    'Cycle the textcomp low tilde symbol at the caret between \\texttildelow and \\textasciitilde (adds \\usepackage{amssymb} when needed)',
    ['texttildelow textasciitilde Cycle', 'Textcomp Low Tilde Symbol Cycle', 'texttildelow Cycle'], runCycleTexttildelow244),
  cmd('audit-textcomp-low-tilde-symbol-notation', 'Audit Textcomp Low Tilde Symbol Notation',
    'Check math for pasted Unicode ˷, and spelled-out "textcomp low tilde symbol" / "low tilde symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Low Tilde Symbol Check', 'Spelled Textcomp Low Tilde Symbol Check', 'texttildelow Check'], runAuditTexttildelow244),
  cmd('insert-textcomp-double-hyphen-symbol', 'Insert Textcomp Double Hyphen Symbol',
    'Insert \\textdblhyphen at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textdblhyphen Insert', 'Textcomp Double Hyphen Symbol Insert', 'textdblhyphen Insert'], runInsertTextdblhyphen244),
  cmd('cycle-textcomp-double-hyphen-symbol-at-caret', 'Cycle Textcomp Double Hyphen Symbol at Caret',
    'Cycle the textcomp double hyphen symbol at the caret between \\textdblhyphen and \\texttwelveudash (adds \\usepackage{amssymb} when needed)',
    ['textdblhyphen texttwelveudash Cycle', 'Textcomp Double Hyphen Symbol Cycle', 'textdblhyphen Cycle'], runCycleTextdblhyphen244),
  cmd('audit-textcomp-double-hyphen-symbol-notation', 'Audit Textcomp Double Hyphen Symbol Notation',
    'Check math for pasted Unicode ⸗, and spelled-out "textcomp double hyphen symbol" / "double hyphen symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Double Hyphen Symbol Check', 'Spelled Textcomp Double Hyphen Symbol Check', 'textdblhyphen Check'], runAuditTextdblhyphen244),
]);

export const methods = {};
