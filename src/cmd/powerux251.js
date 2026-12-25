// Power-user UI/UX wave 251 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp right arrow symbol notation ergonomics (src/ui/textrightarrow251.js)
// 2. textcomp currency symbol notation ergonomics (src/ui/textcurrency251.js)
// 3. textcomp florin symbol notation ergonomics (src/ui/textflorin251.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextrightarrow251Edits, cycleTextrightarrow251Edits, openTextrightarrow251Audit } from '../ui/textrightarrow251.js';
import { insertTextcurrency251Edits, cycleTextcurrency251Edits, openTextcurrency251Audit } from '../ui/textcurrency251.js';
import { insertTextflorin251Edits, cycleTextflorin251Edits, openTextflorin251Audit } from '../ui/textflorin251.js';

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
















// ---- 1. Textcomp Right Arrow Symbol --------------------

function runInsertTextrightarrow251(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextrightarrow251Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textrightarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextrightarrow251(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextrightarrow251Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp right arrow symbol such as \\textrightarrow or \\textleftarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextrightarrow251(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextrightarrow251Audit(app, ctx.f);
}


// ---- 2. Textcomp Currency Symbol --------------------

function runInsertTextcurrency251(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextcurrency251Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-currency-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textcurrency' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextcurrency251(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextcurrency251Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp currency symbol such as \\textcurrency or \\textcent.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-currency-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Currency Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextcurrency251(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextcurrency251Audit(app, ctx.f);
}


// ---- 3. Textcomp Florin Symbol --------------------

function runInsertTextflorin251(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextflorin251Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-florin-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textflorin' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextflorin251(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextflorin251Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp florin symbol such as \\textflorin or \\textsterling.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-florin-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Florin Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextflorin251(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextflorin251Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-right-arrow-symbol', 'Insert Textcomp Right Arrow Symbol',
    'Insert \\textrightarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textrightarrow Insert', 'Textcomp Right Arrow Symbol Insert', 'textrightarrow Insert'], runInsertTextrightarrow251),
  cmd('cycle-textcomp-right-arrow-symbol-at-caret', 'Cycle Textcomp Right Arrow Symbol at Caret',
    'Cycle the textcomp right arrow symbol at the caret between \\textrightarrow and \\textleftarrow (adds \\usepackage{amssymb} when needed)',
    ['textrightarrow textleftarrow Cycle', 'Textcomp Right Arrow Symbol Cycle', 'textrightarrow Cycle'], runCycleTextrightarrow251),
  cmd('audit-textcomp-right-arrow-symbol-notation', 'Audit Textcomp Right Arrow Symbol Notation',
    'Check math for pasted Unicode →, and spelled-out "textcomp right arrow symbol" / "right arrow symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Right Arrow Symbol Check', 'Spelled Textcomp Right Arrow Symbol Check', 'textrightarrow Check'], runAuditTextrightarrow251),
  cmd('insert-textcomp-currency-symbol', 'Insert Textcomp Currency Symbol',
    'Insert \\textcurrency at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textcurrency Insert', 'Textcomp Currency Symbol Insert', 'textcurrency Insert'], runInsertTextcurrency251),
  cmd('cycle-textcomp-currency-symbol-at-caret', 'Cycle Textcomp Currency Symbol at Caret',
    'Cycle the textcomp currency symbol at the caret between \\textcurrency and \\textcent (adds \\usepackage{amssymb} when needed)',
    ['textcurrency textcent Cycle', 'Textcomp Currency Symbol Cycle', 'textcurrency Cycle'], runCycleTextcurrency251),
  cmd('audit-textcomp-currency-symbol-notation', 'Audit Textcomp Currency Symbol Notation',
    'Check math for pasted Unicode ¤, and spelled-out "textcomp currency symbol" / "currency symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Currency Symbol Check', 'Spelled Textcomp Currency Symbol Check', 'textcurrency Check'], runAuditTextcurrency251),
  cmd('insert-textcomp-florin-symbol', 'Insert Textcomp Florin Symbol',
    'Insert \\textflorin at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textflorin Insert', 'Textcomp Florin Symbol Insert', 'textflorin Insert'], runInsertTextflorin251),
  cmd('cycle-textcomp-florin-symbol-at-caret', 'Cycle Textcomp Florin Symbol at Caret',
    'Cycle the textcomp florin symbol at the caret between \\textflorin and \\textsterling (adds \\usepackage{amssymb} when needed)',
    ['textflorin textsterling Cycle', 'Textcomp Florin Symbol Cycle', 'textflorin Cycle'], runCycleTextflorin251),
  cmd('audit-textcomp-florin-symbol-notation', 'Audit Textcomp Florin Symbol Notation',
    'Check math for pasted Unicode ƒ, and spelled-out "textcomp florin symbol" / "florin symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Florin Symbol Check', 'Spelled Textcomp Florin Symbol Check', 'textflorin Check'], runAuditTextflorin251),
]);

export const methods = {};
