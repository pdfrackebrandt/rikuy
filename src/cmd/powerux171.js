// Power-user UI/UX wave 171 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. ascending node symbol notation ergonomics (src/ui/ascnode171.js)
// 2. descending node symbol notation ergonomics (src/ui/descnode171.js)
// 3. opposition symbol notation ergonomics (src/ui/opposition171.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertAscnode171Edits, cycleAscnode171Edits, openAscnode171Audit } from '../ui/ascnode171.js';
import { insertDescnode171Edits, cycleDescnode171Edits, openDescnode171Audit } from '../ui/descnode171.js';
import { insertOpposition171Edits, cycleOpposition171Edits, openOpposition171Audit } from '../ui/opposition171.js';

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
















// ---- 1. Ascending Node Symbol --------------------

function runInsertAscnode171(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAscnode171Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-ascending-node-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ascnode' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAscnode171(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAscnode171Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a ascending node symbol such as \\ascnode or \\descnode.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-ascending-node-symbol-at-caret', res.pos)) return false;
  toast(app, 'Ascending Node Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAscnode171(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAscnode171Audit(app, ctx.f);
}


// ---- 2. Descending Node Symbol --------------------

function runInsertDescnode171(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDescnode171Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-descending-node-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\descnode' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleDescnode171(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleDescnode171Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a descending node symbol such as \\descnode or \\ascnode.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-descending-node-symbol-at-caret', res.pos)) return false;
  toast(app, 'Descending Node Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditDescnode171(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openDescnode171Audit(app, ctx.f);
}


// ---- 3. Opposition Symbol --------------------

function runInsertOpposition171(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertOpposition171Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-opposition-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\opposition' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleOpposition171(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleOpposition171Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an opposition symbol such as \\opposition or \\conjunction.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-opposition-symbol-at-caret', res.pos)) return false;
  toast(app, 'Opposition Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditOpposition171(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openOpposition171Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-ascending-node-symbol', 'Insert Ascending Node Symbol',
    'Insert \\ascnode at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ascnode Insert', 'Ascending Node Symbol Insert', 'ascnode Insert'], runInsertAscnode171),
  cmd('cycle-ascending-node-symbol-at-caret', 'Cycle Ascending Node Symbol at Caret',
    'Cycle the ascending node symbol at the caret between \\ascnode and \\descnode (adds \\usepackage{amssymb} when needed)',
    ['ascnode descnode Cycle', 'Ascending Node Symbol Cycle', 'ascnode Cycle'], runCycleAscnode171),
  cmd('audit-ascending-node-symbol-notation', 'Audit Ascending Node Symbol Notation',
    'Check math for pasted Unicode ☊, and spelled-out "ascending node symbol" / "ascending node", with Jump buttons (read-only)',
    ['Unicode Ascending Node Symbol Check', 'Spelled Ascending Node Symbol Check', 'ascnode Check'], runAuditAscnode171),
  cmd('insert-descending-node-symbol', 'Insert Descending Node Symbol',
    'Insert \\descnode at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['descnode Insert', 'Descending Node Symbol Insert', 'descnode Insert'], runInsertDescnode171),
  cmd('cycle-descending-node-symbol-at-caret', 'Cycle Descending Node Symbol at Caret',
    'Cycle the descending node symbol at the caret between \\descnode and \\ascnode (adds \\usepackage{amssymb} when needed)',
    ['descnode ascnode Cycle', 'Descending Node Symbol Cycle', 'descnode Cycle'], runCycleDescnode171),
  cmd('audit-descending-node-symbol-notation', 'Audit Descending Node Symbol Notation',
    'Check math for pasted Unicode ☋, and spelled-out "descending node symbol" / "descending node", with Jump buttons (read-only)',
    ['Unicode Descending Node Symbol Check', 'Spelled Descending Node Symbol Check', 'descnode Check'], runAuditDescnode171),
  cmd('insert-opposition-symbol', 'Insert Opposition Symbol',
    'Insert \\opposition at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['opposition Insert', 'Opposition Symbol Insert', 'opposition Insert'], runInsertOpposition171),
  cmd('cycle-opposition-symbol-at-caret', 'Cycle Opposition Symbol at Caret',
    'Cycle the opposition symbol at the caret between \\opposition and \\conjunction (adds \\usepackage{amssymb} when needed)',
    ['opposition conjunction Cycle', 'Opposition Symbol Cycle', 'opposition Cycle'], runCycleOpposition171),
  cmd('audit-opposition-symbol-notation', 'Audit Opposition Symbol Notation',
    'Check math for pasted Unicode ☍, and spelled-out "opposition symbol" / "astrological opposition", with Jump buttons (read-only)',
    ['Unicode Opposition Symbol Check', 'Spelled Opposition Symbol Check', 'opposition Check'], runAuditOpposition171),
]);

export const methods = {};
