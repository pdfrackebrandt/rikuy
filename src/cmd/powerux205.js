// Power-user UI/UX wave 205 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. wasy bowtie symbol notation ergonomics (src/ui/wasybowtie205.js)
// 2. wasy square symbol notation ergonomics (src/ui/wasysquare205.js)
// 3. wasy varangle symbol notation ergonomics (src/ui/wasyvarangle205.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertWasybowtie205Edits, cycleWasybowtie205Edits, openWasybowtie205Audit } from '../ui/wasybowtie205.js';
import { insertWasysquare205Edits, cycleWasysquare205Edits, openWasysquare205Audit } from '../ui/wasysquare205.js';
import { insertWasyvarangle205Edits, cycleWasyvarangle205Edits, openWasyvarangle205Audit } from '../ui/wasyvarangle205.js';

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
















// ---- 1. Wasy Bowtie Symbol --------------------

function runInsertWasybowtie205(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasybowtie205Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-bowtie-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Bowtie' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasybowtie205(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasybowtie205Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy bowtie symbol such as \\Bowtie or \\bowtie.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-bowtie-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Bowtie Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasybowtie205(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasybowtie205Audit(app, ctx.f);
}


// ---- 2. Wasy Square Symbol --------------------

function runInsertWasysquare205(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasysquare205Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-square-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Square' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasysquare205(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasysquare205Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy square symbol such as \\Square or \\square.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-square-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Square Symbol: ' + res.from + ' □ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasysquare205(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasysquare205Audit(app, ctx.f);
}


// ---- 3. Wasy Varangle Symbol --------------------

function runInsertWasyvarangle205(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyvarangle205Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-varangle-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varangle' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyvarangle205(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyvarangle205Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy varangle symbol such as \\varangle or \\angle.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-varangle-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Varangle Symbol: ' + res.from + ' ⟀ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyvarangle205(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyvarangle205Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-wasy-bowtie-symbol', 'Insert Wasy Bowtie Symbol',
    'Insert \\Bowtie at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Bowtie Insert', 'Wasy Bowtie Symbol Insert', 'Bowtie Insert'], runInsertWasybowtie205),
  cmd('cycle-wasy-bowtie-symbol-at-caret', 'Cycle Wasy Bowtie Symbol at Caret',
    'Cycle the wasy bowtie symbol at the caret between \\Bowtie and \\bowtie (adds \\usepackage{amssymb} when needed)',
    ['Bowtie bowtie Cycle', 'Wasy Bowtie Symbol Cycle', 'Bowtie Cycle'], runCycleWasybowtie205),
  cmd('audit-wasy-bowtie-symbol-notation', 'Audit Wasy Bowtie Symbol Notation',
    'Check math for pasted Unicode ⋈, and spelled-out "wasy bowtie symbol" / "wasy bowtie", with Jump buttons (read-only)',
    ['Unicode Wasy Bowtie Symbol Check', 'Spelled Wasy Bowtie Symbol Check', 'Bowtie Check'], runAuditWasybowtie205),
  cmd('insert-wasy-square-symbol', 'Insert Wasy Square Symbol',
    'Insert \\Square at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Square Insert', 'Wasy Square Symbol Insert', 'Square Insert'], runInsertWasysquare205),
  cmd('cycle-wasy-square-symbol-at-caret', 'Cycle Wasy Square Symbol at Caret',
    'Cycle the wasy square symbol at the caret between \\Square and \\square (adds \\usepackage{amssymb} when needed)',
    ['Square square Cycle', 'Wasy Square Symbol Cycle', 'Square Cycle'], runCycleWasysquare205),
  cmd('audit-wasy-square-symbol-notation', 'Audit Wasy Square Symbol Notation',
    'Check math for pasted Unicode □, and spelled-out "wasy square symbol" / "wasy square", with Jump buttons (read-only)',
    ['Unicode Wasy Square Symbol Check', 'Spelled Wasy Square Symbol Check', 'Square Check'], runAuditWasysquare205),
  cmd('insert-wasy-varangle-symbol', 'Insert Wasy Varangle Symbol',
    'Insert \\varangle at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varangle Insert', 'Wasy Varangle Symbol Insert', 'varangle Insert'], runInsertWasyvarangle205),
  cmd('cycle-wasy-varangle-symbol-at-caret', 'Cycle Wasy Varangle Symbol at Caret',
    'Cycle the wasy varangle symbol at the caret between \\varangle and \\angle (adds \\usepackage{amssymb} when needed)',
    ['varangle angle Cycle', 'Wasy Varangle Symbol Cycle', 'varangle Cycle'], runCycleWasyvarangle205),
  cmd('audit-wasy-varangle-symbol-notation', 'Audit Wasy Varangle Symbol Notation',
    'Check math for pasted Unicode ⟀, and spelled-out "wasy varangle symbol" / "wasy varangle", with Jump buttons (read-only)',
    ['Unicode Wasy Varangle Symbol Check', 'Spelled Wasy Varangle Symbol Check', 'varangle Check'], runAuditWasyvarangle205),
]);

export const methods = {};
