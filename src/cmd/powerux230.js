// Power-user UI/UX wave 230 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp copyleft symbol notation ergonomics (src/ui/textcopyleft230.js)
// 2. textcomp circled p symbol notation ergonomics (src/ui/textcircledp230.js)
// 3. textcomp service mark symbol notation ergonomics (src/ui/textservicemark230.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextcopyleft230Edits, cycleTextcopyleft230Edits, openTextcopyleft230Audit } from '../ui/textcopyleft230.js';
import { insertTextcircledp230Edits, cycleTextcircledp230Edits, openTextcircledp230Audit } from '../ui/textcircledp230.js';
import { insertTextservicemark230Edits, cycleTextservicemark230Edits, openTextservicemark230Audit } from '../ui/textservicemark230.js';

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
















// ---- 1. Textcomp Copyleft Symbol --------------------

function runInsertTextcopyleft230(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextcopyleft230Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-copyleft-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textcopyleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextcopyleft230(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextcopyleft230Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp copyleft symbol such as \\textcopyleft or \\copyright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-copyleft-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Copyleft Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextcopyleft230(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextcopyleft230Audit(app, ctx.f);
}


// ---- 2. Textcomp Circled P Symbol --------------------

function runInsertTextcircledp230(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextcircledp230Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-circled-p-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textcircledP' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextcircledp230(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextcircledp230Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp circled p symbol such as \\textcircledP or \\textcopyright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-circled-p-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Circled P Symbol: ' + res.from + ' ℗ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextcircledp230(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextcircledp230Audit(app, ctx.f);
}


// ---- 3. Textcomp Service Mark Symbol --------------------

function runInsertTextservicemark230(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextservicemark230Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-service-mark-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textservicemark' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextservicemark230(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextservicemark230Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp service mark symbol such as \\textservicemark or \\texttrademark.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-service-mark-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Service Mark Symbol: ' + res.from + ' ℠ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextservicemark230(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextservicemark230Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-copyleft-symbol', 'Insert Textcomp Copyleft Symbol',
    'Insert \\textcopyleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textcopyleft Insert', 'Textcomp Copyleft Symbol Insert', 'textcopyleft Insert'], runInsertTextcopyleft230),
  cmd('cycle-textcomp-copyleft-symbol-at-caret', 'Cycle Textcomp Copyleft Symbol at Caret',
    'Cycle the textcomp copyleft symbol at the caret between \\textcopyleft and \\copyright (adds \\usepackage{amssymb} when needed)',
    ['textcopyleft copyright Cycle', 'Textcomp Copyleft Symbol Cycle', 'textcopyleft Cycle'], runCycleTextcopyleft230),
  cmd('audit-textcomp-copyleft-symbol-notation', 'Audit Textcomp Copyleft Symbol Notation',
    'Check math for pasted Unicode 🄯, and spelled-out "textcomp copyleft symbol" / "copyleft symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Copyleft Symbol Check', 'Spelled Textcomp Copyleft Symbol Check', 'textcopyleft Check'], runAuditTextcopyleft230),
  cmd('insert-textcomp-circled-p-symbol', 'Insert Textcomp Circled P Symbol',
    'Insert \\textcircledP at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textcircledP Insert', 'Textcomp Circled P Symbol Insert', 'textcircledP Insert'], runInsertTextcircledp230),
  cmd('cycle-textcomp-circled-p-symbol-at-caret', 'Cycle Textcomp Circled P Symbol at Caret',
    'Cycle the textcomp circled p symbol at the caret between \\textcircledP and \\textcopyright (adds \\usepackage{amssymb} when needed)',
    ['textcircledP textcopyright Cycle', 'Textcomp Circled P Symbol Cycle', 'textcircledP Cycle'], runCycleTextcircledp230),
  cmd('audit-textcomp-circled-p-symbol-notation', 'Audit Textcomp Circled P Symbol Notation',
    'Check math for pasted Unicode ℗, and spelled-out "textcomp circled p symbol" / "circled p symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Circled P Symbol Check', 'Spelled Textcomp Circled P Symbol Check', 'textcircledP Check'], runAuditTextcircledp230),
  cmd('insert-textcomp-service-mark-symbol', 'Insert Textcomp Service Mark Symbol',
    'Insert \\textservicemark at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textservicemark Insert', 'Textcomp Service Mark Symbol Insert', 'textservicemark Insert'], runInsertTextservicemark230),
  cmd('cycle-textcomp-service-mark-symbol-at-caret', 'Cycle Textcomp Service Mark Symbol at Caret',
    'Cycle the textcomp service mark symbol at the caret between \\textservicemark and \\texttrademark (adds \\usepackage{amssymb} when needed)',
    ['textservicemark texttrademark Cycle', 'Textcomp Service Mark Symbol Cycle', 'textservicemark Cycle'], runCycleTextservicemark230),
  cmd('audit-textcomp-service-mark-symbol-notation', 'Audit Textcomp Service Mark Symbol Notation',
    'Check math for pasted Unicode ℠, and spelled-out "textcomp service mark symbol" / "service mark symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Service Mark Symbol Check', 'Spelled Textcomp Service Mark Symbol Check', 'textservicemark Check'], runAuditTextservicemark230),
]);

export const methods = {};
