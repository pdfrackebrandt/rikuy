// Power-user UI/UX wave 176 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. saturn symbol notation ergonomics (src/ui/saturn176.js)
// 2. neptune symbol notation ergonomics (src/ui/neptune176.js)
// 3. pluto symbol notation ergonomics (src/ui/pluto176.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSaturn176Edits, cycleSaturn176Edits, openSaturn176Audit } from '../ui/saturn176.js';
import { insertNeptune176Edits, cycleNeptune176Edits, openNeptune176Audit } from '../ui/neptune176.js';
import { insertPluto176Edits, cyclePluto176Edits, openPluto176Audit } from '../ui/pluto176.js';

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
















// ---- 1. Saturn Symbol --------------------

function runInsertSaturn176(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSaturn176Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-saturn-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\saturn' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSaturn176(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSaturn176Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a saturn symbol such as \\saturn or \\jupiter.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-saturn-symbol-at-caret', res.pos)) return false;
  toast(app, 'Saturn Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSaturn176(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSaturn176Audit(app, ctx.f);
}


// ---- 2. Neptune Symbol --------------------

function runInsertNeptune176(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNeptune176Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-neptune-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\neptune' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNeptune176(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNeptune176Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a neptune symbol such as \\neptune or \\uranus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-neptune-symbol-at-caret', res.pos)) return false;
  toast(app, 'Neptune Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNeptune176(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNeptune176Audit(app, ctx.f);
}


// ---- 3. Pluto Symbol --------------------

function runInsertPluto176(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPluto176Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-pluto-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\pluto' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePluto176(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePluto176Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an pluto symbol such as \\pluto or \\mercury.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-pluto-symbol-at-caret', res.pos)) return false;
  toast(app, 'Pluto Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPluto176(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPluto176Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-saturn-symbol', 'Insert Saturn Symbol',
    'Insert \\saturn at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['saturn Insert', 'Saturn Symbol Insert', 'saturn Insert'], runInsertSaturn176),
  cmd('cycle-saturn-symbol-at-caret', 'Cycle Saturn Symbol at Caret',
    'Cycle the saturn symbol at the caret between \\saturn and \\jupiter (adds \\usepackage{amssymb} when needed)',
    ['saturn jupiter Cycle', 'Saturn Symbol Cycle', 'saturn Cycle'], runCycleSaturn176),
  cmd('audit-saturn-symbol-notation', 'Audit Saturn Symbol Notation',
    'Check math for pasted Unicode ♄, and spelled-out "saturn symbol" / "saturn", with Jump buttons (read-only)',
    ['Unicode Saturn Symbol Check', 'Spelled Saturn Symbol Check', 'saturn Check'], runAuditSaturn176),
  cmd('insert-neptune-symbol', 'Insert Neptune Symbol',
    'Insert \\neptune at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['neptune Insert', 'Neptune Symbol Insert', 'neptune Insert'], runInsertNeptune176),
  cmd('cycle-neptune-symbol-at-caret', 'Cycle Neptune Symbol at Caret',
    'Cycle the neptune symbol at the caret between \\neptune and \\uranus (adds \\usepackage{amssymb} when needed)',
    ['neptune uranus Cycle', 'Neptune Symbol Cycle', 'neptune Cycle'], runCycleNeptune176),
  cmd('audit-neptune-symbol-notation', 'Audit Neptune Symbol Notation',
    'Check math for pasted Unicode ♆, and spelled-out "neptune symbol" / "neptune", with Jump buttons (read-only)',
    ['Unicode Neptune Symbol Check', 'Spelled Neptune Symbol Check', 'neptune Check'], runAuditNeptune176),
  cmd('insert-pluto-symbol', 'Insert Pluto Symbol',
    'Insert \\pluto at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['pluto Insert', 'Pluto Symbol Insert', 'pluto Insert'], runInsertPluto176),
  cmd('cycle-pluto-symbol-at-caret', 'Cycle Pluto Symbol at Caret',
    'Cycle the pluto symbol at the caret between \\pluto and \\mercury (adds \\usepackage{amssymb} when needed)',
    ['pluto mercury Cycle', 'Pluto Symbol Cycle', 'pluto Cycle'], runCyclePluto176),
  cmd('audit-pluto-symbol-notation', 'Audit Pluto Symbol Notation',
    'Check math for pasted Unicode ♇, and spelled-out "pluto symbol" / "pluto", with Jump buttons (read-only)',
    ['Unicode Pluto Symbol Check', 'Spelled Pluto Symbol Check', 'pluto Check'], runAuditPluto176),
]);

export const methods = {};
