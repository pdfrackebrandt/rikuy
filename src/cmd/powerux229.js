// Power-user UI/UX wave 229 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp reference mark symbol notation ergonomics (src/ui/textreferencemark229.js)
// 2. textcomp left quill bracket symbol notation ergonomics (src/ui/textlquill229.js)
// 3. textcomp right quill bracket symbol notation ergonomics (src/ui/textrquill229.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextreferencemark229Edits, cycleTextreferencemark229Edits, openTextreferencemark229Audit } from '../ui/textreferencemark229.js';
import { insertTextlquill229Edits, cycleTextlquill229Edits, openTextlquill229Audit } from '../ui/textlquill229.js';
import { insertTextrquill229Edits, cycleTextrquill229Edits, openTextrquill229Audit } from '../ui/textrquill229.js';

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
















// ---- 1. Textcomp Reference Mark Symbol --------------------

function runInsertTextreferencemark229(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextreferencemark229Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-reference-mark-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textreferencemark' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextreferencemark229(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextreferencemark229Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp reference mark symbol such as \\textreferencemark or \\ast.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-reference-mark-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Reference Mark Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextreferencemark229(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextreferencemark229Audit(app, ctx.f);
}


// ---- 2. Textcomp Left Quill Bracket Symbol --------------------

function runInsertTextlquill229(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextlquill229Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-left-quill-bracket-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textlquill' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextlquill229(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextlquill229Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp left quill bracket symbol such as \\textlquill or \\textrquill.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-left-quill-bracket-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Left Quill Bracket Symbol: ' + res.from + ' ⁅ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextlquill229(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextlquill229Audit(app, ctx.f);
}


// ---- 3. Textcomp Right Quill Bracket Symbol --------------------

function runInsertTextrquill229(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextrquill229Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-right-quill-bracket-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textrquill' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextrquill229(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextrquill229Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp right quill bracket symbol such as \\textrquill or \\textlquill.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-right-quill-bracket-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Right Quill Bracket Symbol: ' + res.from + ' ⁆ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextrquill229(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextrquill229Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-reference-mark-symbol', 'Insert Textcomp Reference Mark Symbol',
    'Insert \\textreferencemark at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textreferencemark Insert', 'Textcomp Reference Mark Symbol Insert', 'textreferencemark Insert'], runInsertTextreferencemark229),
  cmd('cycle-textcomp-reference-mark-symbol-at-caret', 'Cycle Textcomp Reference Mark Symbol at Caret',
    'Cycle the textcomp reference mark symbol at the caret between \\textreferencemark and \\ast (adds \\usepackage{amssymb} when needed)',
    ['textreferencemark ast Cycle', 'Textcomp Reference Mark Symbol Cycle', 'textreferencemark Cycle'], runCycleTextreferencemark229),
  cmd('audit-textcomp-reference-mark-symbol-notation', 'Audit Textcomp Reference Mark Symbol Notation',
    'Check math for pasted Unicode ※, and spelled-out "textcomp reference mark symbol" / "reference mark symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Reference Mark Symbol Check', 'Spelled Textcomp Reference Mark Symbol Check', 'textreferencemark Check'], runAuditTextreferencemark229),
  cmd('insert-textcomp-left-quill-bracket-symbol', 'Insert Textcomp Left Quill Bracket Symbol',
    'Insert \\textlquill at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textlquill Insert', 'Textcomp Left Quill Bracket Symbol Insert', 'textlquill Insert'], runInsertTextlquill229),
  cmd('cycle-textcomp-left-quill-bracket-symbol-at-caret', 'Cycle Textcomp Left Quill Bracket Symbol at Caret',
    'Cycle the textcomp left quill bracket symbol at the caret between \\textlquill and \\textrquill (adds \\usepackage{amssymb} when needed)',
    ['textlquill textrquill Cycle', 'Textcomp Left Quill Bracket Symbol Cycle', 'textlquill Cycle'], runCycleTextlquill229),
  cmd('audit-textcomp-left-quill-bracket-symbol-notation', 'Audit Textcomp Left Quill Bracket Symbol Notation',
    'Check math for pasted Unicode ⁅, and spelled-out "textcomp left quill bracket symbol" / "left quill bracket symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Left Quill Bracket Symbol Check', 'Spelled Textcomp Left Quill Bracket Symbol Check', 'textlquill Check'], runAuditTextlquill229),
  cmd('insert-textcomp-right-quill-bracket-symbol', 'Insert Textcomp Right Quill Bracket Symbol',
    'Insert \\textrquill at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textrquill Insert', 'Textcomp Right Quill Bracket Symbol Insert', 'textrquill Insert'], runInsertTextrquill229),
  cmd('cycle-textcomp-right-quill-bracket-symbol-at-caret', 'Cycle Textcomp Right Quill Bracket Symbol at Caret',
    'Cycle the textcomp right quill bracket symbol at the caret between \\textrquill and \\textlquill (adds \\usepackage{amssymb} when needed)',
    ['textrquill textlquill Cycle', 'Textcomp Right Quill Bracket Symbol Cycle', 'textrquill Cycle'], runCycleTextrquill229),
  cmd('audit-textcomp-right-quill-bracket-symbol-notation', 'Audit Textcomp Right Quill Bracket Symbol Notation',
    'Check math for pasted Unicode ⁆, and spelled-out "textcomp right quill bracket symbol" / "right quill bracket symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Right Quill Bracket Symbol Check', 'Spelled Textcomp Right Quill Bracket Symbol Check', 'textrquill Check'], runAuditTextrquill229),
]);

export const methods = {};
