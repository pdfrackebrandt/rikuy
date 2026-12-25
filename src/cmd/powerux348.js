// Power-user UI/UX wave 348 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. eurosym euro bars wide symbol notation ergonomics (src/ui/eurseurobarswide348.js)
// 2. eurosym generic euro symbol notation ergonomics (src/ui/eursgeneuro348.js)
// 3. eurosym generic euro narrow symbol notation ergonomics (src/ui/eursgeneuronarrow348.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserteurseurobarswide348Edits, cycleeurseurobarswide348Edits, openeurseurobarswide348Audit } from '../ui/eurseurobarswide348.js';
import { inserteursgeneuro348Edits, cycleeursgeneuro348Edits, openeursgeneuro348Audit } from '../ui/eursgeneuro348.js';
import { insertEursgeneuronarrow348Edits, cycleEursgeneuronarrow348Edits, openEursgeneuronarrow348Audit } from '../ui/eursgeneuronarrow348.js';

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
















// ---- 1. Eurosym Euro Bars Wide Symbol --------------------

function runInserteurseurobarswide348(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserteurseurobarswide348Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-eurosym-euro-bars-wide-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\eurobarswide' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleeurseurobarswide348(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleeurseurobarswide348Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a eurosym euro bars wide symbol such as \\eurobarswide or \\eurobarsnarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-eurosym-euro-bars-wide-symbol-at-caret', res.pos)) return false;
  toast(app, 'Eurosym Euro Bars Wide Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditeurseurobarswide348(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openeurseurobarswide348Audit(app, ctx.f);
}


// ---- 2. Eurosym Generic Euro Symbol --------------------

function runInserteursgeneuro348(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserteursgeneuro348Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-eurosym-generic-euro-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\geneuro' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleeursgeneuro348(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleeursgeneuro348Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a eurosym generic euro symbol such as \\geneuro or \\geneuronarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-eurosym-generic-euro-symbol-at-caret', res.pos)) return false;
  toast(app, 'Eurosym Generic Euro Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditeursgeneuro348(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openeursgeneuro348Audit(app, ctx.f);
}


// ---- 3. Eurosym Generic Euro Narrow Symbol --------------------

function runInsertEursgeneuronarrow348(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEursgeneuronarrow348Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-eurosym-generic-euro-narrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\geneuronarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEursgeneuronarrow348(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEursgeneuronarrow348Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a eurosym generic euro narrow symbol such as \\geneuronarrow or \\geneurowide.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-eurosym-generic-euro-narrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Eurosym Generic Euro Narrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEursgeneuronarrow348(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEursgeneuronarrow348Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-eurosym-euro-bars-wide-symbol', 'Insert Eurosym Euro Bars Wide Symbol',
    'Insert \\eurobarswide at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['eurobarswide Insert', 'Eurosym Euro Bars Wide Symbol Insert', 'eurobarswide Insert'], runInserteurseurobarswide348),
  cmd('cycle-eurosym-euro-bars-wide-symbol-at-caret', 'Cycle Eurosym Euro Bars Wide Symbol at Caret',
    'Cycle the eurosym euro bars wide symbol at the caret between \\eurobarswide and \\eurobarsnarrow (adds \\usepackage{amssymb} when needed)',
    ['eurobarswide eurobarsnarrow Cycle', 'Eurosym Euro Bars Wide Symbol Cycle', 'eurobarswide Cycle'], runCycleeurseurobarswide348),
  cmd('audit-eurosym-euro-bars-wide-symbol-notation', 'Audit Eurosym Euro Bars Wide Symbol Notation',
    'Check math for pasted Unicode €, and spelled-out "eurosym euro bars wide symbol" / "eurosym euro bars wide", with Jump buttons (read-only)',
    ['Unicode Eurosym Euro Bars Wide Symbol Check', 'Spelled Eurosym Euro Bars Wide Symbol Check', 'eurobarswide Check'], runAuditeurseurobarswide348),
  cmd('insert-eurosym-generic-euro-symbol', 'Insert Eurosym Generic Euro Symbol',
    'Insert \\geneuro at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['geneuro Insert', 'Eurosym Generic Euro Symbol Insert', 'geneuro Insert'], runInserteursgeneuro348),
  cmd('cycle-eurosym-generic-euro-symbol-at-caret', 'Cycle Eurosym Generic Euro Symbol at Caret',
    'Cycle the eurosym generic euro symbol at the caret between \\geneuro and \\geneuronarrow (adds \\usepackage{amssymb} when needed)',
    ['geneuro geneuronarrow Cycle', 'Eurosym Generic Euro Symbol Cycle', 'geneuro Cycle'], runCycleeursgeneuro348),
  cmd('audit-eurosym-generic-euro-symbol-notation', 'Audit Eurosym Generic Euro Symbol Notation',
    'Check math for pasted Unicode €, and spelled-out "eurosym generic euro symbol" / "eurosym generic euro", with Jump buttons (read-only)',
    ['Unicode Eurosym Generic Euro Symbol Check', 'Spelled Eurosym Generic Euro Symbol Check', 'geneuro Check'], runAuditeursgeneuro348),
  cmd('insert-eurosym-generic-euro-narrow-symbol', 'Insert Eurosym Generic Euro Narrow Symbol',
    'Insert \\geneuronarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['geneuronarrow Insert', 'Eurosym Generic Euro Narrow Symbol Insert', 'geneuronarrow Insert'], runInsertEursgeneuronarrow348),
  cmd('cycle-eurosym-generic-euro-narrow-symbol-at-caret', 'Cycle Eurosym Generic Euro Narrow Symbol at Caret',
    'Cycle the eurosym generic euro narrow symbol at the caret between \\geneuronarrow and \\geneurowide (adds \\usepackage{amssymb} when needed)',
    ['geneuronarrow geneurowide Cycle', 'Eurosym Generic Euro Narrow Symbol Cycle', 'geneuronarrow Cycle'], runCycleEursgeneuronarrow348),
  cmd('audit-eurosym-generic-euro-narrow-symbol-notation', 'Audit Eurosym Generic Euro Narrow Symbol Notation',
    'Check math for pasted Unicode €, and spelled-out "eurosym generic euro narrow symbol" / "eurosym generic euro narrow", with Jump buttons (read-only)',
    ['Unicode Eurosym Generic Euro Narrow Symbol Check', 'Spelled Eurosym Generic Euro Narrow Symbol Check', 'geneuronarrow Check'], runAuditEursgeneuronarrow348),
]);

export const methods = {};
