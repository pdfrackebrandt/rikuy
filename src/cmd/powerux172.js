// Power-user UI/UX wave 172 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. gluon symbol notation ergonomics (src/ui/gluon172.js)
// 2. photon symbol notation ergonomics (src/ui/photon172.js)
// 3. left turn symbol notation ergonomics (src/ui/leftturn172.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertGluon172Edits, cycleGluon172Edits, openGluon172Audit } from '../ui/gluon172.js';
import { insertPhoton172Edits, cyclePhoton172Edits, openPhoton172Audit } from '../ui/photon172.js';
import { insertLeftturn172Edits, cycleLeftturn172Edits, openLeftturn172Audit } from '../ui/leftturn172.js';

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
















// ---- 1. Gluon Symbol --------------------

function runInsertGluon172(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGluon172Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-gluon-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\gluon' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleGluon172(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleGluon172Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a gluon symbol such as \\gluon or \\photon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-gluon-symbol-at-caret', res.pos)) return false;
  toast(app, 'Gluon Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditGluon172(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openGluon172Audit(app, ctx.f);
}


// ---- 2. Photon Symbol --------------------

function runInsertPhoton172(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPhoton172Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-photon-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\photon' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePhoton172(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePhoton172Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a photon symbol such as \\photon or \\gluon.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-photon-symbol-at-caret', res.pos)) return false;
  toast(app, 'Photon Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPhoton172(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPhoton172Audit(app, ctx.f);
}


// ---- 3. Left Turn Symbol --------------------

function runInsertLeftturn172(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLeftturn172Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-turn-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\leftturn' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLeftturn172(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLeftturn172Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an left turn symbol such as \\leftturn or \\rightturn.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-turn-symbol-at-caret', res.pos)) return false;
  toast(app, 'Left Turn Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLeftturn172(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLeftturn172Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-gluon-symbol', 'Insert Gluon Symbol',
    'Insert \\gluon at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['gluon Insert', 'Gluon Symbol Insert', 'gluon Insert'], runInsertGluon172),
  cmd('cycle-gluon-symbol-at-caret', 'Cycle Gluon Symbol at Caret',
    'Cycle the gluon symbol at the caret between \\gluon and \\photon (adds \\usepackage{amssymb} when needed)',
    ['gluon photon Cycle', 'Gluon Symbol Cycle', 'gluon Cycle'], runCycleGluon172),
  cmd('audit-gluon-symbol-notation', 'Audit Gluon Symbol Notation',
    'Check math for pasted Unicode ⌇, and spelled-out "gluon symbol" / "gluon", with Jump buttons (read-only)',
    ['Unicode Gluon Symbol Check', 'Spelled Gluon Symbol Check', 'gluon Check'], runAuditGluon172),
  cmd('insert-photon-symbol', 'Insert Photon Symbol',
    'Insert \\photon at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['photon Insert', 'Photon Symbol Insert', 'photon Insert'], runInsertPhoton172),
  cmd('cycle-photon-symbol-at-caret', 'Cycle Photon Symbol at Caret',
    'Cycle the photon symbol at the caret between \\photon and \\gluon (adds \\usepackage{amssymb} when needed)',
    ['photon gluon Cycle', 'Photon Symbol Cycle', 'photon Cycle'], runCyclePhoton172),
  cmd('audit-photon-symbol-notation', 'Audit Photon Symbol Notation',
    'Check math for pasted Unicode ⇝, and spelled-out "photon symbol" / "photon", with Jump buttons (read-only)',
    ['Unicode Photon Symbol Check', 'Spelled Photon Symbol Check', 'photon Check'], runAuditPhoton172),
  cmd('insert-left-turn-symbol', 'Insert Left Turn Symbol',
    'Insert \\leftturn at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['leftturn Insert', 'Left Turn Symbol Insert', 'leftturn Insert'], runInsertLeftturn172),
  cmd('cycle-left-turn-symbol-at-caret', 'Cycle Left Turn Symbol at Caret',
    'Cycle the left turn symbol at the caret between \\leftturn and \\rightturn (adds \\usepackage{amssymb} when needed)',
    ['leftturn rightturn Cycle', 'Left Turn Symbol Cycle', 'leftturn Cycle'], runCycleLeftturn172),
  cmd('audit-left-turn-symbol-notation', 'Audit Left Turn Symbol Notation',
    'Check math for pasted Unicode ↺, and spelled-out "left turn symbol" / "left turn", with Jump buttons (read-only)',
    ['Unicode Left Turn Symbol Check', 'Spelled Left Turn Symbol Check', 'leftturn Check'], runAuditLeftturn172),
]);

export const methods = {};
