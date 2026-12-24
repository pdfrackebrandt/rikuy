// Power-user UI/UX wave 153 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Stop sign symbol notation ergonomics (src/ui/stopsign153.js)
// 2. Beam symbol notation ergonomics (src/ui/beam153.js)
// 3. Eyes dollar symbol notation ergonomics (src/ui/eyesdollar153.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertStopsign153Edits, cycleStopsign153Edits, openStopsign153Audit } from '../ui/stopsign153.js';
import { insertBeam153Edits, cycleBeam153Edits, openBeam153Audit } from '../ui/beam153.js';
import { insertEyesdollar153Edits, cycleEyesdollar153Edits, openEyesdollar153Audit } from '../ui/eyesdollar153.js';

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
















// ---- 1. Stop Sign Symbol --------------------

function runInsertStopsign153(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertStopsign153Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-stop-sign-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Stopsign' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleStopsign153(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleStopsign153Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a stop sign symbol such as \\Stopsign or \\Neutral.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-stop-sign-symbol-at-caret', res.pos)) return false;
  toast(app, 'Stop Sign Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditStopsign153(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openStopsign153Audit(app, ctx.f);
}


// ---- 2. Beam Symbol --------------------

function runInsertBeam153(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBeam153Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-beam-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Beam' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBeam153(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBeam153Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a beam symbol such as \\Beam or \\Laserbeam.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-beam-symbol-at-caret', res.pos)) return false;
  toast(app, 'Beam Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBeam153(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBeam153Audit(app, ctx.f);
}


// ---- 3. Eyes Dollar Symbol --------------------

function runInsertEyesdollar153(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEyesdollar153Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-eyes-dollar-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\EyesDollar' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEyesdollar153(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEyesdollar153Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a eyes dollar symbol such as \\EyesDollar or \\EUR.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-eyes-dollar-symbol-at-caret', res.pos)) return false;
  toast(app, 'Eyes Dollar Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEyesdollar153(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEyesdollar153Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-stop-sign-symbol', 'Insert Stop Sign Symbol',
    'Insert \\Stopsign at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Stopsign Insert', 'Stop Sign Symbol Insert', 'Stop Sign Insert'], runInsertStopsign153),
  cmd('cycle-stop-sign-symbol-at-caret', 'Cycle Stop Sign Symbol at Caret',
    'Cycle the stop sign symbol at the caret between \\Stopsign and \\Neutral (adds \\usepackage{amssymb} when needed)',
    ['Stopsign Neutral Cycle', 'Stop Sign Symbol Cycle', 'Stop Sign Cycle'], runCycleStopsign153),
  cmd('audit-stop-sign-symbol-notation', 'Audit Stop Sign Symbol Notation',
    'Check math for pasted Unicode 🛑, and spelled-out "stop sign symbol" / "stop sign" / "stopsign", with Jump buttons (read-only)',
    ['Unicode Stop Sign Symbol Check', 'Spelled Stop Sign Symbol Check', 'Stopsign Check'], runAuditStopsign153),
  cmd('insert-beam-symbol', 'Insert Beam Symbol',
    'Insert \\Beam at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Beam Insert', 'Beam Symbol Insert', 'Marvosym Beam Insert'], runInsertBeam153),
  cmd('cycle-beam-symbol-at-caret', 'Cycle Beam Symbol at Caret',
    'Cycle the beam symbol at the caret between \\Beam and \\Laserbeam (adds \\usepackage{amssymb} when needed)',
    ['Beam Laserbeam Cycle', 'Beam Symbol Cycle', 'Marvosym Beam Cycle'], runCycleBeam153),
  cmd('audit-beam-symbol-notation', 'Audit Beam Symbol Notation',
    'Check math for pasted Unicode 📶, and spelled-out "beam symbol" / "beam" / "Beam", with Jump buttons (read-only)',
    ['Unicode Beam Symbol Check', 'Spelled Beam Symbol Check', 'Beam Check'], runAuditBeam153),
  cmd('insert-eyes-dollar-symbol', 'Insert Eyes Dollar Symbol',
    'Insert \\EyesDollar at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['EyesDollar Insert', 'Eyes Dollar Symbol Insert', 'Eyes Dollar Insert'], runInsertEyesdollar153),
  cmd('cycle-eyes-dollar-symbol-at-caret', 'Cycle Eyes Dollar Symbol at Caret',
    'Cycle the eyes dollar symbol at the caret between \\EyesDollar and \\EUR (adds \\usepackage{amssymb} when needed)',
    ['EyesDollar EUR Cycle', 'Eyes Dollar Symbol Cycle', 'Eyes Dollar Cycle'], runCycleEyesdollar153),
  cmd('audit-eyes-dollar-symbol-notation', 'Audit Eyes Dollar Symbol Notation',
    'Check math for pasted Unicode 🤑, and spelled-out "eyes dollar symbol" / "eyes dollar" / "eyesdollar", with Jump buttons (read-only)',
    ['Unicode Eyes Dollar Symbol Check', 'Spelled Eyes Dollar Symbol Check', 'EyesDollar Check'], runAuditEyesdollar153),
]);

export const methods = {};
