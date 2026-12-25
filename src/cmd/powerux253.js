// Power-user UI/UX wave 253 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. textcomp big circle symbol notation ergonomics (src/ui/textbigcircle253.js)
// 2. textcomp open bullet symbol notation ergonomics (src/ui/textopenbullet253.js)
// 3. textcomp broken bar symbol notation ergonomics (src/ui/textbrokenbar253.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextbigcircle253Edits, cycleTextbigcircle253Edits, openTextbigcircle253Audit } from '../ui/textbigcircle253.js';
import { insertTextopenbullet253Edits, cycleTextopenbullet253Edits, openTextopenbullet253Audit } from '../ui/textopenbullet253.js';
import { insertTextbrokenbar253Edits, cycleTextbrokenbar253Edits, openTextbrokenbar253Audit } from '../ui/textbrokenbar253.js';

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
















// ---- 1. Textcomp Big Circle Symbol --------------------

function runInsertTextbigcircle253(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextbigcircle253Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-big-circle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textbigcircle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextbigcircle253(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextbigcircle253Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp big circle symbol such as \\textbigcircle or \\bigcirc.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-big-circle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Big Circle Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextbigcircle253(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextbigcircle253Audit(app, ctx.f);
}


// ---- 2. Textcomp Open Bullet Symbol --------------------

function runInsertTextopenbullet253(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextopenbullet253Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-open-bullet-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textopenbullet' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextopenbullet253(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextopenbullet253Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp open bullet symbol such as \\textopenbullet or \\textbullet.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-open-bullet-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Open Bullet Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextopenbullet253(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextopenbullet253Audit(app, ctx.f);
}


// ---- 3. Textcomp Broken Bar Symbol --------------------

function runInsertTextbrokenbar253(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextbrokenbar253Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-textcomp-broken-bar-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textbrokenbar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextbrokenbar253(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextbrokenbar253Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a textcomp broken bar symbol such as \\textbrokenbar or \\textbardbl.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-textcomp-broken-bar-symbol-at-caret', res.pos)) return false;
  toast(app, 'Textcomp Broken Bar Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextbrokenbar253(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextbrokenbar253Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-textcomp-big-circle-symbol', 'Insert Textcomp Big Circle Symbol',
    'Insert \\textbigcircle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textbigcircle Insert', 'Textcomp Big Circle Symbol Insert', 'textbigcircle Insert'], runInsertTextbigcircle253),
  cmd('cycle-textcomp-big-circle-symbol-at-caret', 'Cycle Textcomp Big Circle Symbol at Caret',
    'Cycle the textcomp big circle symbol at the caret between \\textbigcircle and \\bigcirc (adds \\usepackage{amssymb} when needed)',
    ['textbigcircle bigcirc Cycle', 'Textcomp Big Circle Symbol Cycle', 'textbigcircle Cycle'], runCycleTextbigcircle253),
  cmd('audit-textcomp-big-circle-symbol-notation', 'Audit Textcomp Big Circle Symbol Notation',
    'Check math for pasted Unicode ○, and spelled-out "textcomp big circle symbol" / "big circle symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Big Circle Symbol Check', 'Spelled Textcomp Big Circle Symbol Check', 'textbigcircle Check'], runAuditTextbigcircle253),
  cmd('insert-textcomp-open-bullet-symbol', 'Insert Textcomp Open Bullet Symbol',
    'Insert \\textopenbullet at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textopenbullet Insert', 'Textcomp Open Bullet Symbol Insert', 'textopenbullet Insert'], runInsertTextopenbullet253),
  cmd('cycle-textcomp-open-bullet-symbol-at-caret', 'Cycle Textcomp Open Bullet Symbol at Caret',
    'Cycle the textcomp open bullet symbol at the caret between \\textopenbullet and \\textbullet (adds \\usepackage{amssymb} when needed)',
    ['textopenbullet textbullet Cycle', 'Textcomp Open Bullet Symbol Cycle', 'textopenbullet Cycle'], runCycleTextopenbullet253),
  cmd('audit-textcomp-open-bullet-symbol-notation', 'Audit Textcomp Open Bullet Symbol Notation',
    'Check math for pasted Unicode ◦, and spelled-out "textcomp open bullet symbol" / "open bullet symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Open Bullet Symbol Check', 'Spelled Textcomp Open Bullet Symbol Check', 'textopenbullet Check'], runAuditTextopenbullet253),
  cmd('insert-textcomp-broken-bar-symbol', 'Insert Textcomp Broken Bar Symbol',
    'Insert \\textbrokenbar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textbrokenbar Insert', 'Textcomp Broken Bar Symbol Insert', 'textbrokenbar Insert'], runInsertTextbrokenbar253),
  cmd('cycle-textcomp-broken-bar-symbol-at-caret', 'Cycle Textcomp Broken Bar Symbol at Caret',
    'Cycle the textcomp broken bar symbol at the caret between \\textbrokenbar and \\textbardbl (adds \\usepackage{amssymb} when needed)',
    ['textbrokenbar textbardbl Cycle', 'Textcomp Broken Bar Symbol Cycle', 'textbrokenbar Cycle'], runCycleTextbrokenbar253),
  cmd('audit-textcomp-broken-bar-symbol-notation', 'Audit Textcomp Broken Bar Symbol Notation',
    'Check math for pasted Unicode ¦, and spelled-out "textcomp broken bar symbol" / "broken bar symbol", with Jump buttons (read-only)',
    ['Unicode Textcomp Broken Bar Symbol Check', 'Spelled Textcomp Broken Bar Symbol Check', 'textbrokenbar Check'], runAuditTextbrokenbar253),
]);

export const methods = {};
