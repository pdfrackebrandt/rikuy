// Power-user UI/UX wave 189 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. apple command symbol notation ergonomics (src/ui/applecmd189.js)
// 2. reversed not symbol notation ergonomics (src/ui/invneg189.js)
// 3. marvosym right arrow symbol notation ergonomics (src/ui/mvrightarrow189.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertApplecmd189Edits, cycleApplecmd189Edits, openApplecmd189Audit } from '../ui/applecmd189.js';
import { insertInvneg189Edits, cycleInvneg189Edits, openInvneg189Audit } from '../ui/invneg189.js';
import { insertMvrightarrow189Edits, cycleMvrightarrow189Edits, openMvrightarrow189Audit } from '../ui/mvrightarrow189.js';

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
















// ---- 1. Apple Command Symbol --------------------

function runInsertApplecmd189(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertApplecmd189Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-apple-command-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\applecmd' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleApplecmd189(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleApplecmd189Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an apple command symbol such as \\applecmd or \\wasycmd.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-apple-command-symbol-at-caret', res.pos)) return false;
  toast(app, 'Apple Command Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditApplecmd189(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openApplecmd189Audit(app, ctx.f);
}


// ---- 2. Reversed Not Symbol --------------------

function runInsertInvneg189(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertInvneg189Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-reversed-not-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\invneg' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleInvneg189(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleInvneg189Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a reversed not symbol such as \\invneg or \\neg.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-reversed-not-symbol-at-caret', res.pos)) return false;
  toast(app, 'Reversed Not Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditInvneg189(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openInvneg189Audit(app, ctx.f);
}


// ---- 3. Marvosym Right Arrow Symbol --------------------

function runInsertMvrightarrow189(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvrightarrow189Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-mv-right-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVRightArrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvrightarrow189(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvrightarrow189Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym right arrow symbol such as \\MVRightArrow or \\MVRightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-mv-right-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Right Arrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvrightarrow189(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvrightarrow189Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-apple-command-symbol', 'Insert Apple Command Symbol',
    'Insert \\applecmd at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['applecmd Insert', 'Apple Command Symbol Insert', 'applecmd Insert'], runInsertApplecmd189),
  cmd('cycle-apple-command-symbol-at-caret', 'Cycle Apple Command Symbol at Caret',
    'Cycle the apple command symbol at the caret between \\applecmd and \\wasycmd (adds \\usepackage{amssymb} when needed)',
    ['applecmd wasycmd Cycle', 'Apple Command Symbol Cycle', 'applecmd Cycle'], runCycleApplecmd189),
  cmd('audit-apple-command-symbol-notation', 'Audit Apple Command Symbol Notation',
    'Check math for pasted Unicode ⌘, and spelled-out "apple command symbol" / "apple command", with Jump buttons (read-only)',
    ['Unicode Apple Command Symbol Check', 'Spelled Apple Command Symbol Check', 'applecmd Check'], runAuditApplecmd189),
  cmd('insert-reversed-not-symbol', 'Insert Reversed Not Symbol',
    'Insert \\invneg at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['invneg Insert', 'Reversed Not Symbol Insert', 'invneg Insert'], runInsertInvneg189),
  cmd('cycle-reversed-not-symbol-at-caret', 'Cycle Reversed Not Symbol at Caret',
    'Cycle the reversed not symbol at the caret between \\invneg and \\neg (adds \\usepackage{amssymb} when needed)',
    ['invneg neg Cycle', 'Reversed Not Symbol Cycle', 'invneg Cycle'], runCycleInvneg189),
  cmd('audit-reversed-not-symbol-notation', 'Audit Reversed Not Symbol Notation',
    'Check math for pasted Unicode ⌐, and spelled-out "reversed not symbol" / "reversed not", with Jump buttons (read-only)',
    ['Unicode Reversed Not Symbol Check', 'Spelled Reversed Not Symbol Check', 'invneg Check'], runAuditInvneg189),
  cmd('insert-mv-right-arrow-symbol', 'Insert Marvosym Right Arrow Symbol',
    'Insert \\MVRightArrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVRightArrow Insert', 'Marvosym Right Arrow Symbol Insert', 'MVRightArrow Insert'], runInsertMvrightarrow189),
  cmd('cycle-mv-right-arrow-symbol-at-caret', 'Cycle Marvosym Right Arrow Symbol at Caret',
    'Cycle the marvosym right arrow symbol at the caret between \\MVRightArrow and \\MVRightarrow (adds \\usepackage{amssymb} when needed)',
    ['MVRightArrow MVRightarrow Cycle', 'Marvosym Right Arrow Symbol Cycle', 'MVRightArrow Cycle'], runCycleMvrightarrow189),
  cmd('audit-mv-right-arrow-symbol-notation', 'Audit Marvosym Right Arrow Symbol Notation',
    'Check math for pasted Unicode →, and spelled-out "marvosym right arrow symbol" / "marvosym right arrow", with Jump buttons (read-only)',
    ['Unicode Marvosym Right Arrow Symbol Check', 'Spelled Marvosym Right Arrow Symbol Check', 'MVRightArrow Check'], runAuditMvrightarrow189),
]);

export const methods = {};
