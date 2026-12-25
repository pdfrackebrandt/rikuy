// Power-user UI/UX wave 208 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym bat symbol notation ergonomics (src/ui/mvbat208.js)
// 2. marvosym valve symbol notation ergonomics (src/ui/mvvalve208.js)
// 3. marvosym crossed box symbol notation ergonomics (src/ui/crossedbox208.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMvbat208Edits, cycleMvbat208Edits, openMvbat208Audit } from '../ui/mvbat208.js';
import { insertMvvalve208Edits, cycleMvvalve208Edits, openMvvalve208Audit } from '../ui/mvvalve208.js';
import { insertCrossedbox208Edits, cycleCrossedbox208Edits, openCrossedbox208Audit } from '../ui/crossedbox208.js';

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
















// ---- 1. Marvosym Bat Symbol --------------------

function runInsertMvbat208(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvbat208Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-bat-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Bat' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvbat208(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvbat208Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym bat symbol such as \\Bat or \\WomanFace.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-bat-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Bat Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvbat208(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvbat208Audit(app, ctx.f);
}


// ---- 2. Marvosym Valve Symbol --------------------

function runInsertMvvalve208(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvvalve208Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-valve-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Valve' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvvalve208(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvvalve208Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym valve symbol such as \\Valve or \\Pickup.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-valve-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Valve Symbol: ' + res.from + ' 🚰 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvvalve208(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvvalve208Audit(app, ctx.f);
}


// ---- 3. Marvosym Crossed Box Symbol --------------------

function runInsertCrossedbox208(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCrossedbox208Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-crossed-box-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\CrossedBox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCrossedbox208(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCrossedbox208Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym crossed box symbol such as \\CrossedBox or \\Crossedbox.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-crossed-box-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Crossed Box Symbol: ' + res.from + ' ☒ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCrossedbox208(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCrossedbox208Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-bat-symbol', 'Insert Marvosym Bat Symbol',
    'Insert \\Bat at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Bat Insert', 'Marvosym Bat Symbol Insert', 'Bat Insert'], runInsertMvbat208),
  cmd('cycle-marvosym-bat-symbol-at-caret', 'Cycle Marvosym Bat Symbol at Caret',
    'Cycle the marvosym bat symbol at the caret between \\Bat and \\WomanFace (adds \\usepackage{amssymb} when needed)',
    ['Bat WomanFace Cycle', 'Marvosym Bat Symbol Cycle', 'Bat Cycle'], runCycleMvbat208),
  cmd('audit-marvosym-bat-symbol-notation', 'Audit Marvosym Bat Symbol Notation',
    'Check math for pasted Unicode 🦇, and spelled-out "marvosym bat symbol" / "marvosym bat", with Jump buttons (read-only)',
    ['Unicode Marvosym Bat Symbol Check', 'Spelled Marvosym Bat Symbol Check', 'Bat Check'], runAuditMvbat208),
  cmd('insert-marvosym-valve-symbol', 'Insert Marvosym Valve Symbol',
    'Insert \\Valve at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Valve Insert', 'Marvosym Valve Symbol Insert', 'Valve Insert'], runInsertMvvalve208),
  cmd('cycle-marvosym-valve-symbol-at-caret', 'Cycle Marvosym Valve Symbol at Caret',
    'Cycle the marvosym valve symbol at the caret between \\Valve and \\Pickup (adds \\usepackage{amssymb} when needed)',
    ['Valve Pickup Cycle', 'Marvosym Valve Symbol Cycle', 'Valve Cycle'], runCycleMvvalve208),
  cmd('audit-marvosym-valve-symbol-notation', 'Audit Marvosym Valve Symbol Notation',
    'Check math for pasted Unicode 🚰, and spelled-out "marvosym valve symbol" / "marvosym valve", with Jump buttons (read-only)',
    ['Unicode Marvosym Valve Symbol Check', 'Spelled Marvosym Valve Symbol Check', 'Valve Check'], runAuditMvvalve208),
  cmd('insert-marvosym-crossed-box-symbol', 'Insert Marvosym Crossed Box Symbol',
    'Insert \\CrossedBox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CrossedBox Insert', 'Marvosym Crossed Box Symbol Insert', 'CrossedBox Insert'], runInsertCrossedbox208),
  cmd('cycle-marvosym-crossed-box-symbol-at-caret', 'Cycle Marvosym Crossed Box Symbol at Caret',
    'Cycle the marvosym crossed box symbol at the caret between \\CrossedBox and \\Crossedbox (adds \\usepackage{amssymb} when needed)',
    ['CrossedBox Crossedbox Cycle', 'Marvosym Crossed Box Symbol Cycle', 'CrossedBox Cycle'], runCycleCrossedbox208),
  cmd('audit-marvosym-crossed-box-symbol-notation', 'Audit Marvosym Crossed Box Symbol Notation',
    'Check math for pasted Unicode ☒, and spelled-out "marvosym crossed box symbol" / "marvosym crossed box", with Jump buttons (read-only)',
    ['Unicode Marvosym Crossed Box Symbol Check', 'Spelled Marvosym Crossed Box Symbol Check', 'CrossedBox Check'], runAuditCrossedbox208),
]);

export const methods = {};
