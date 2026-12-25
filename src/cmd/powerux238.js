// Power-user UI/UX wave 238 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp one quarter symbol notation ergonomics (src/ui/textonequarter238.js)
// 2. textcomp three quarters symbol notation ergonomics (src/ui/textthreequarters238.js)
// 3. textcomp numero symbol notation ergonomics (src/ui/textnumero238.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextonequarter238Edits, cycleTextonequarter238Edits, openTextonequarter238Audit } from '../ui/textonequarter238.js';
import { insertTextthreequarters238Edits, cycleTextthreequarters238Edits, openTextthreequarters238Audit } from '../ui/textthreequarters238.js';
import { insertTextnumero238Edits, cycleTextnumero238Edits, openTextnumero238Audit } from '../ui/textnumero238.js';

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
















// ---- 1. Textcomp One Quarter Symbol --------------------

function runInsertTextonequarter238(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextonequarter238Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-one-quarter-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textonequarter' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextonequarter238(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextonequarter238Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp one quarter symbol such as \\textonequarter or \\textthreequarters.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-one-quarter-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp One Quarter Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextonequarter238(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextonequarter238Audit(app, ctx.f);
}


// ---- 2. Textcomp Three Quarters Symbol --------------------

function runInsertTextthreequarters238(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextthreequarters238Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-three-quarters-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textthreequarters' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextthreequarters238(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextthreequarters238Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp three quarters symbol such as \\textthreequarters or \\textonequarter.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-three-quarters-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Three Quarters Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextthreequarters238(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextthreequarters238Audit(app, ctx.f);
}


// ---- 3. Textcomp Numero Symbol --------------------

function runInsertTextnumero238(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextnumero238Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-numero-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textnumero' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextnumero238(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextnumero238Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp numero symbol such as \\textnumero or \\numero.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-numero-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Numero Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextnumero238(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextnumero238Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-one-quarter-symbol', 'Insert Textcomp One Quarter Symbol',
    'Insert \\textonequarter at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textonequarter Insert', 'Textcomp One Quarter Symbol Insert', 'textonequarter Insert'], runInsertTextonequarter238),
  cmd('cycle-textcomp-one-quarter-symbol-at-caret', 'Cycle Textcomp One Quarter Symbol at Caret',
    'Cycle the textcomp one quarter symbol at the caret between \\textonequarter and \\textthreequarters (adds \\usepackage{amssymb} when needed)',
    ['textonequarter textthreequarters Cycle', 'Textcomp One Quarter Symbol Cycle', 'textonequarter Cycle'], runCycleTextonequarter238),
  cmd('audit-textcomp-one-quarter-symbol-notation', 'Audit Textcomp One Quarter Symbol Notation',
    'Check math for pasted Unicode ¼, and spelled-out "textcomp one quarter symbol" / "one quarter symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp One Quarter Symbol Check', 'Spelled Textcomp One Quarter Symbol Check', 'textonequarter Check'], runAuditTextonequarter238),
  cmd('insert-textcomp-three-quarters-symbol', 'Insert Textcomp Three Quarters Symbol',
    'Insert \\textthreequarters at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textthreequarters Insert', 'Textcomp Three Quarters Symbol Insert', 'textthreequarters Insert'], runInsertTextthreequarters238),
  cmd('cycle-textcomp-three-quarters-symbol-at-caret', 'Cycle Textcomp Three Quarters Symbol at Caret',
    'Cycle the textcomp three quarters symbol at the caret between \\textthreequarters and \\textonequarter (adds \\usepackage{amssymb} when needed)',
    ['textthreequarters textonequarter Cycle', 'Textcomp Three Quarters Symbol Cycle', 'textthreequarters Cycle'], runCycleTextthreequarters238),
  cmd('audit-textcomp-three-quarters-symbol-notation', 'Audit Textcomp Three Quarters Symbol Notation',
    'Check math for pasted Unicode ¾, and spelled-out "textcomp three quarters symbol" / "three quarters symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Three Quarters Symbol Check', 'Spelled Textcomp Three Quarters Symbol Check', 'textthreequarters Check'], runAuditTextthreequarters238),
  cmd('insert-textcomp-numero-symbol', 'Insert Textcomp Numero Symbol',
    'Insert \\textnumero at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textnumero Insert', 'Textcomp Numero Symbol Insert', 'textnumero Insert'], runInsertTextnumero238),
  cmd('cycle-textcomp-numero-symbol-at-caret', 'Cycle Textcomp Numero Symbol at Caret',
    'Cycle the textcomp numero symbol at the caret between \\textnumero and \\numero (adds \\usepackage{amssymb} when needed)',
    ['textnumero numero Cycle', 'Textcomp Numero Symbol Cycle', 'textnumero Cycle'], runCycleTextnumero238),
  cmd('audit-textcomp-numero-symbol-notation', 'Audit Textcomp Numero Symbol Notation',
    'Check math for pasted Unicode №, and spelled-out "textcomp numero symbol" / "numero symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Numero Symbol Check', 'Spelled Textcomp Numero Symbol Check', 'textnumero Check'], runAuditTextnumero238),
]);

export const methods = {};
