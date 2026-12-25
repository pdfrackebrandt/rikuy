// Power-user UI/UX wave 173 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. right turn symbol notation ergonomics (src/ui/rightturn173.js)
// 2. thorn symbol notation ergonomics (src/ui/thorn173.js)
// 3. inverted e symbol notation ergonomics (src/ui/inve173.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertRightturn173Edits, cycleRightturn173Edits, openRightturn173Audit } from '../ui/rightturn173.js';
import { insertThorn173Edits, cycleThorn173Edits, openThorn173Audit } from '../ui/thorn173.js';
import { insertInve173Edits, cycleInve173Edits, openInve173Audit } from '../ui/inve173.js';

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
















// ---- 1. Right Turn Symbol --------------------

function runInsertRightturn173(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRightturn173Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-right-turn-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\rightturn' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleRightturn173(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleRightturn173Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a right turn symbol such as \\rightturn or \\leftturn.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-right-turn-symbol-at-caret', res.pos)) return false;
  toast(app, 'Right Turn Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditRightturn173(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRightturn173Audit(app, ctx.f);
}


// ---- 2. Thorn Symbol --------------------

function runInsertThorn173(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertThorn173Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-thorn-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\thorn' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleThorn173(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleThorn173Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a thorn symbol such as \\thorn or \\Thorn.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-thorn-symbol-at-caret', res.pos)) return false;
  toast(app, 'Thorn Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditThorn173(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openThorn173Audit(app, ctx.f);
}


// ---- 3. Inverted E Symbol --------------------

function runInsertInve173(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertInve173Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-inverted-e-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\inve' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleInve173(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleInve173Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an inverted e symbol such as \\inve or \\openo.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-inverted-e-symbol-at-caret', res.pos)) return false;
  toast(app, 'Inverted E Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditInve173(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openInve173Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-right-turn-symbol', 'Insert Right Turn Symbol',
    'Insert \\rightturn at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['rightturn Insert', 'Right Turn Symbol Insert', 'rightturn Insert'], runInsertRightturn173),
  cmd('cycle-right-turn-symbol-at-caret', 'Cycle Right Turn Symbol at Caret',
    'Cycle the right turn symbol at the caret between \\rightturn and \\leftturn (adds \\usepackage{amssymb} when needed)',
    ['rightturn leftturn Cycle', 'Right Turn Symbol Cycle', 'rightturn Cycle'], runCycleRightturn173),
  cmd('audit-right-turn-symbol-notation', 'Audit Right Turn Symbol Notation',
    'Check math for pasted Unicode ↻, and spelled-out "right turn symbol" / "right turn", with Jump buttons (read-only)',
    ['Unicode Right Turn Symbol Check', 'Spelled Right Turn Symbol Check', 'rightturn Check'], runAuditRightturn173),
  cmd('insert-thorn-symbol', 'Insert Thorn Symbol',
    'Insert \\thorn at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['thorn Insert', 'Thorn Symbol Insert', 'thorn Insert'], runInsertThorn173),
  cmd('cycle-thorn-symbol-at-caret', 'Cycle Thorn Symbol at Caret',
    'Cycle the thorn symbol at the caret between \\thorn and \\Thorn (adds \\usepackage{amssymb} when needed)',
    ['thorn Thorn Cycle', 'Thorn Symbol Cycle', 'thorn Cycle'], runCycleThorn173),
  cmd('audit-thorn-symbol-notation', 'Audit Thorn Symbol Notation',
    'Check math for pasted Unicode þ, and spelled-out "thorn symbol" / "thorn", with Jump buttons (read-only)',
    ['Unicode Thorn Symbol Check', 'Spelled Thorn Symbol Check', 'thorn Check'], runAuditThorn173),
  cmd('insert-inverted-e-symbol', 'Insert Inverted E Symbol',
    'Insert \\inve at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['inve Insert', 'Inverted E Symbol Insert', 'inve Insert'], runInsertInve173),
  cmd('cycle-inverted-e-symbol-at-caret', 'Cycle Inverted E Symbol at Caret',
    'Cycle the inverted e symbol at the caret between \\inve and \\openo (adds \\usepackage{amssymb} when needed)',
    ['inve openo Cycle', 'Inverted E Symbol Cycle', 'inve Cycle'], runCycleInve173),
  cmd('audit-inverted-e-symbol-notation', 'Audit Inverted E Symbol Notation',
    'Check math for pasted Unicode ə, and spelled-out "inverted e symbol" / "inverted e", with Jump buttons (read-only)',
    ['Unicode Inverted E Symbol Check', 'Spelled Inverted E Symbol Check', 'inve Check'], runAuditInve173),
]);

export const methods = {};
