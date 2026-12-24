// Power-user UI/UX wave 131 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Restriction symbol notation ergonomics (src/ui/restriction131.js)
// 2. Small integral operator notation ergonomics (src/ui/smallint131.js)
// 3. Big circled times operator notation ergonomics (src/ui/bigotimes131.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertRestriction131Edits, cycleRestriction131Edits, openRestriction131Audit } from '../ui/restriction131.js';
import { insertSmallint131Edits, cycleSmallint131Edits, openSmallint131Audit } from '../ui/smallint131.js';
import { insertBigotimes131Edits, cycleBigotimes131Edits, openBigotimes131Audit } from '../ui/bigotimes131.js';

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
















// ---- 1. Restriction Symbol --------------------

function runInsertRestriction131(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRestriction131Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-restriction-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\restriction' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRestriction131(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRestriction131Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a restriction symbol such as \\restriction or \\upharpoonright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-restriction-symbol-at-caret', res.pos)) return false;
  toast(app, 'Restriction Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRestriction131(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRestriction131Audit(app, ctx.f);
}


// ---- 2. Small Integral Operator --------------------

function runInsertSmallint131(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSmallint131Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-small-integral-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\smallint' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSmallint131(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSmallint131Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a small integral operator such as \\smallint or \\int.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-small-integral-operator-at-caret', res.pos)) return false;
  toast(app, 'Small Integral Operator: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSmallint131(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSmallint131Audit(app, ctx.f);
}


// ---- 3. Big Circled Times Operator --------------------

function runInsertBigotimes131(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBigotimes131Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-circled-times-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\bigotimes' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBigotimes131(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBigotimes131Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a big circled times operator such as \\bigotimes or \\otimes.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-circled-times-operator-at-caret', res.pos)) return false;
  toast(app, 'Big Circled Times Operator: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBigotimes131(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBigotimes131Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-restriction-symbol', 'Insert Restriction Symbol',
    'Insert \\restriction at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Restriction Insert', 'Restricted To Insert', 'Up Harpoon Right Insert'], runInsertRestriction131),
  cmd('cycle-restriction-symbol-at-caret', 'Cycle Restriction Symbol at Caret',
    'Cycle the restriction symbol at the caret between \\restriction and \\upharpoonright (adds \\usepackage{amssymb} when needed)',
    ['Restriction Upharpoonright Cycle', 'Restricted To Cycle', 'Up Harpoon Right Cycle'], runCycleRestriction131),
  cmd('audit-restriction-symbol-notation', 'Audit Restriction Symbol Notation',
    'Check math for pasted Unicode ↾, and spelled-out "restriction" / "restricted to" / "up harpoon right", with Jump buttons (read-only)',
    ['Unicode Restriction Check', 'Spelled Restriction Check', 'Restriction Check'], runAuditRestriction131),
  cmd('insert-small-integral-operator', 'Insert Small Integral Operator',
    'Insert \\smallint at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Smallint Insert', 'Small Integral Insert', 'Inline Integral Insert'], runInsertSmallint131),
  cmd('cycle-small-integral-operator-at-caret', 'Cycle Small Integral Operator at Caret',
    'Cycle the small integral operator at the caret between \\smallint and \\int (adds \\usepackage{amssymb} when needed)',
    ['Smallint Int Cycle', 'Small Integral Cycle', 'Inline Integral Cycle'], runCycleSmallint131),
  cmd('audit-small-integral-operator-notation', 'Audit Small Integral Operator Notation',
    'Check math for pasted Unicode ∫, and spelled-out "smallint" / "small integral" / "inline integral", with Jump buttons (read-only)',
    ['Unicode Small Integral Check', 'Spelled Small Integral Check', 'Smallint Check'], runAuditSmallint131),
  cmd('insert-big-circled-times-operator', 'Insert Big Circled Times Operator',
    'Insert \\bigotimes at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Bigotimes Insert', 'Big Circled Times Insert', 'Big Tensor Product Insert'], runInsertBigotimes131),
  cmd('cycle-big-circled-times-operator-at-caret', 'Cycle Big Circled Times Operator at Caret',
    'Cycle the big circled times operator at the caret between \\bigotimes and \\otimes (adds \\usepackage{amssymb} when needed)',
    ['Bigotimes Otimes Cycle', 'Big Circled Times Cycle', 'Big Tensor Product Cycle'], runCycleBigotimes131),
  cmd('audit-big-circled-times-operator-notation', 'Audit Big Circled Times Operator Notation',
    'Check math for pasted Unicode ⨂, and spelled-out "bigotimes" / "big circled times" / "big tensor product", with Jump buttons (read-only)',
    ['Unicode Big Circled Times Check', 'Spelled Big Circled Times Check', 'Bigotimes Check'], runAuditBigotimes131),
]);

export const methods = {};
