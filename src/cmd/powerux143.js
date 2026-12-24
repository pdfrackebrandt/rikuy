// Power-user UI/UX wave 143 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Jupiter symbol notation ergonomics (src/ui/jupiter143.js)
// 2. Mercury symbol notation ergonomics (src/ui/mercury143.js)
// 3. Uranus symbol notation ergonomics (src/ui/uranus143.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertJupiter143Edits, cycleJupiter143Edits, openJupiter143Audit } from '../ui/jupiter143.js';
import { insertMercury143Edits, cycleMercury143Edits, openMercury143Audit } from '../ui/mercury143.js';
import { insertUranus143Edits, cycleUranus143Edits, openUranus143Audit } from '../ui/uranus143.js';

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
















// ---- 1. Jupiter Symbol --------------------

function runInsertJupiter143(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertJupiter143Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-jupiter-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Jupiter' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleJupiter143(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleJupiter143Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a jupiter symbol such as \\Jupiter or \\Saturn.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-jupiter-symbol-at-caret', res.pos)) return false;
  toast(app, 'Jupiter Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditJupiter143(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openJupiter143Audit(app, ctx.f);
}


// ---- 2. Mercury Symbol --------------------

function runInsertMercury143(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMercury143Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-mercury-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Mercury' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMercury143(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMercury143Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a mercury symbol such as \\Mercury or \\Neptune.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-mercury-symbol-at-caret', res.pos)) return false;
  toast(app, 'Mercury Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMercury143(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMercury143Audit(app, ctx.f);
}


// ---- 3. Uranus Symbol --------------------

function runInsertUranus143(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertUranus143Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-uranus-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Uranus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleUranus143(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleUranus143Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a uranus symbol such as \\Uranus or \\Pluto.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-uranus-symbol-at-caret', res.pos)) return false;
  toast(app, 'Uranus Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditUranus143(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openUranus143Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-jupiter-symbol', 'Insert Jupiter Symbol',
    'Insert \\Jupiter at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Jupiter Insert', 'Jupiter Symbol Insert', 'Jupiter Sign Insert'], runInsertJupiter143),
  cmd('cycle-jupiter-symbol-at-caret', 'Cycle Jupiter Symbol at Caret',
    'Cycle the jupiter symbol at the caret between \\Jupiter and \\Saturn (adds \\usepackage{amssymb} when needed)',
    ['Jupiter Saturn Cycle', 'Jupiter Symbol Cycle', 'Jupiter Sign Cycle'], runCycleJupiter143),
  cmd('audit-jupiter-symbol-notation', 'Audit Jupiter Symbol Notation',
    'Check math for pasted Unicode ♃, and spelled-out "jupiter symbol" / "jupiter sign" / "jupiter" / "Jupiter", with Jump buttons (read-only)',
    ['Unicode Jupiter Symbol Check', 'Spelled Jupiter Symbol Check', 'Jupiter Check'], runAuditJupiter143),
  cmd('insert-mercury-symbol', 'Insert Mercury Symbol',
    'Insert \\Mercury at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Mercury Insert', 'Mercury Symbol Insert', 'Mercury Sign Insert'], runInsertMercury143),
  cmd('cycle-mercury-symbol-at-caret', 'Cycle Mercury Symbol at Caret',
    'Cycle the mercury symbol at the caret between \\Mercury and \\Neptune (adds \\usepackage{amssymb} when needed)',
    ['Mercury Neptune Cycle', 'Mercury Symbol Cycle', 'Mercury Sign Cycle'], runCycleMercury143),
  cmd('audit-mercury-symbol-notation', 'Audit Mercury Symbol Notation',
    'Check math for pasted Unicode ☿, and spelled-out "mercury symbol" / "mercury sign" / "mercury" / "Mercury", with Jump buttons (read-only)',
    ['Unicode Mercury Symbol Check', 'Spelled Mercury Symbol Check', 'Mercury Check'], runAuditMercury143),
  cmd('insert-uranus-symbol', 'Insert Uranus Symbol',
    'Insert \\Uranus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Uranus Insert', 'Uranus Symbol Insert', 'Uranus Sign Insert'], runInsertUranus143),
  cmd('cycle-uranus-symbol-at-caret', 'Cycle Uranus Symbol at Caret',
    'Cycle the uranus symbol at the caret between \\Uranus and \\Pluto (adds \\usepackage{amssymb} when needed)',
    ['Uranus Pluto Cycle', 'Uranus Symbol Cycle', 'Uranus Sign Cycle'], runCycleUranus143),
  cmd('audit-uranus-symbol-notation', 'Audit Uranus Symbol Notation',
    'Check math for pasted Unicode ♅, and spelled-out "uranus symbol" / "uranus sign" / "uranus" / "Uranus", with Jump buttons (read-only)',
    ['Unicode Uranus Symbol Check', 'Spelled Uranus Symbol Check', 'Uranus Check'], runAuditUranus143),
]);

export const methods = {};
