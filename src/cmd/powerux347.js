// Power-user UI/UX wave 347 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. eurosym official euro symbol notation ergonomics (src/ui/eursofficialeuro347.js)
// 2. eurosym euro bars symbol notation ergonomics (src/ui/eurseurobars347.js)
// 3. eurosym euro bars narrow symbol notation ergonomics (src/ui/eurseurobarsnarrow347.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserteursofficialeuro347Edits, cycleeursofficialeuro347Edits, openeursofficialeuro347Audit } from '../ui/eursofficialeuro347.js';
import { inserteurseurobars347Edits, cycleeurseurobars347Edits, openeurseurobars347Audit } from '../ui/eurseurobars347.js';
import { insertEurseurobarsnarrow347Edits, cycleEurseurobarsnarrow347Edits, openEurseurobarsnarrow347Audit } from '../ui/eurseurobarsnarrow347.js';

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
















// ---- 1. Eurosym Official Euro Symbol --------------------

function runInserteursofficialeuro347(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserteursofficialeuro347Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-eurosym-official-euro-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\officialeuro' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleeursofficialeuro347(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleeursofficialeuro347Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a eurosym official euro symbol such as \\officialeuro or \\eurobars.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-eurosym-official-euro-symbol-at-caret', res.pos)) return false;
  toast(app, 'Eurosym Official Euro Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditeursofficialeuro347(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openeursofficialeuro347Audit(app, ctx.f);
}


// ---- 2. Eurosym Euro Bars Symbol --------------------

function runInserteurseurobars347(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserteurseurobars347Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-eurosym-euro-bars-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\eurobars' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleeurseurobars347(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleeurseurobars347Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a eurosym euro bars symbol such as \\eurobars or \\officialeuro.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-eurosym-euro-bars-symbol-at-caret', res.pos)) return false;
  toast(app, 'Eurosym Euro Bars Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditeurseurobars347(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openeurseurobars347Audit(app, ctx.f);
}


// ---- 3. Eurosym Euro Bars Narrow Symbol --------------------

function runInsertEurseurobarsnarrow347(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEurseurobarsnarrow347Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-eurosym-euro-bars-narrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\eurobarsnarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEurseurobarsnarrow347(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEurseurobarsnarrow347Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a eurosym euro bars narrow symbol such as \\eurobarsnarrow or \\eurobarswide.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-eurosym-euro-bars-narrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Eurosym Euro Bars Narrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEurseurobarsnarrow347(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEurseurobarsnarrow347Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-eurosym-official-euro-symbol', 'Insert Eurosym Official Euro Symbol',
    'Insert \\officialeuro at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['officialeuro Insert', 'Eurosym Official Euro Symbol Insert', 'officialeuro Insert'], runInserteursofficialeuro347),
  cmd('cycle-eurosym-official-euro-symbol-at-caret', 'Cycle Eurosym Official Euro Symbol at Caret',
    'Cycle the eurosym official euro symbol at the caret between \\officialeuro and \\eurobars (adds \\usepackage{amssymb} when needed)',
    ['officialeuro eurobars Cycle', 'Eurosym Official Euro Symbol Cycle', 'officialeuro Cycle'], runCycleeursofficialeuro347),
  cmd('audit-eurosym-official-euro-symbol-notation', 'Audit Eurosym Official Euro Symbol Notation',
    'Check math for pasted Unicode €, and spelled-out "eurosym official euro symbol" / "eurosym official euro", with Jump buttons (read-only)',
    ['Unicode Eurosym Official Euro Symbol Check', 'Spelled Eurosym Official Euro Symbol Check', 'officialeuro Check'], runAuditeursofficialeuro347),
  cmd('insert-eurosym-euro-bars-symbol', 'Insert Eurosym Euro Bars Symbol',
    'Insert \\eurobars at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['eurobars Insert', 'Eurosym Euro Bars Symbol Insert', 'eurobars Insert'], runInserteurseurobars347),
  cmd('cycle-eurosym-euro-bars-symbol-at-caret', 'Cycle Eurosym Euro Bars Symbol at Caret',
    'Cycle the eurosym euro bars symbol at the caret between \\eurobars and \\officialeuro (adds \\usepackage{amssymb} when needed)',
    ['eurobars officialeuro Cycle', 'Eurosym Euro Bars Symbol Cycle', 'eurobars Cycle'], runCycleeurseurobars347),
  cmd('audit-eurosym-euro-bars-symbol-notation', 'Audit Eurosym Euro Bars Symbol Notation',
    'Check math for pasted Unicode €, and spelled-out "eurosym euro bars symbol" / "eurosym euro bars", with Jump buttons (read-only)',
    ['Unicode Eurosym Euro Bars Symbol Check', 'Spelled Eurosym Euro Bars Symbol Check', 'eurobars Check'], runAuditeurseurobars347),
  cmd('insert-eurosym-euro-bars-narrow-symbol', 'Insert Eurosym Euro Bars Narrow Symbol',
    'Insert \\eurobarsnarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['eurobarsnarrow Insert', 'Eurosym Euro Bars Narrow Symbol Insert', 'eurobarsnarrow Insert'], runInsertEurseurobarsnarrow347),
  cmd('cycle-eurosym-euro-bars-narrow-symbol-at-caret', 'Cycle Eurosym Euro Bars Narrow Symbol at Caret',
    'Cycle the eurosym euro bars narrow symbol at the caret between \\eurobarsnarrow and \\eurobarswide (adds \\usepackage{amssymb} when needed)',
    ['eurobarsnarrow eurobarswide Cycle', 'Eurosym Euro Bars Narrow Symbol Cycle', 'eurobarsnarrow Cycle'], runCycleEurseurobarsnarrow347),
  cmd('audit-eurosym-euro-bars-narrow-symbol-notation', 'Audit Eurosym Euro Bars Narrow Symbol Notation',
    'Check math for pasted Unicode €, and spelled-out "eurosym euro bars narrow symbol" / "eurosym euro bars narrow", with Jump buttons (read-only)',
    ['Unicode Eurosym Euro Bars Narrow Symbol Check', 'Spelled Eurosym Euro Bars Narrow Symbol Check', 'eurobarsnarrow Check'], runAuditEurseurobarsnarrow347),
]);

export const methods = {};
