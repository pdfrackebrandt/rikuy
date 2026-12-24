// Power-user UI/UX wave 113 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. F-turned (Finv) symbol notation ergonomics (src/ui/finv113.js)
// 2. Turned-G (Game) symbol notation ergonomics (src/ui/game113.js)
// 3. Circled-S symbol notation ergonomics (src/ui/circleds113.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertFinv113Edits, cycleFinv113Edits, openFinv113Audit } from '../ui/finv113.js';
import { insertGame113Edits, cycleGame113Edits, openGame113Audit } from '../ui/game113.js';
import { insertCircledS113Edits, cycleCircledS113Edits, openCircledS113Audit } from '../ui/circleds113.js';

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

const AMS = (added) => (added ? ' (added \\usepackage{amssymb})' : '');

// ---- 1. F-Turned (Finv) symbols --------------------

function runInsertFinv113(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFinv113Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-finv-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Finv' + AMS(res.addedAmssymb) + '.');
  return true;
}

function runCycleFinv113(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFinv113Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an F-turned symbol such as \\Finv or \\textFinv.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-finv-symbol-at-caret', res.pos)) return false;
  toast(app, 'F-Turned: ' + res.from + ' \u2192 ' + res.to + AMS(res.addedAmssymb) + '.');
  return true;
}

function runAuditFinv113(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFinv113Audit(app, ctx.f);
}

// ---- 2. Turned-G (Game) symbols --------------------

function runInsertGame113(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGame113Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-game-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Game' + AMS(res.addedAmssymb) + '.');
  return true;
}

function runCycleGame113(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleGame113Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a turned-G symbol such as \\Game or \\textGame.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-game-symbol-at-caret', res.pos)) return false;
  toast(app, 'Turned-G: ' + res.from + ' \u2192 ' + res.to + AMS(res.addedAmssymb) + '.');
  return true;
}

function runAuditGame113(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openGame113Audit(app, ctx.f);
}

// ---- 3. Circled-S symbols --------------------

function runInsertCircledS113(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCircledS113Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-circleds-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\circledS' + AMS(res.addedAmssymb) + '.');
  return true;
}

function runCycleCircledS113(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCircledS113Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a circled-S symbol such as \\circledS or \\textcircled{S}.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-circleds-symbol-at-caret', res.pos)) return false;
  toast(app, 'Circled-S: ' + res.from + ' \u2192 ' + res.to + AMS(res.addedAmssymb) + '.');
  return true;
}

function runAuditCircledS113(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCircledS113Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-finv-symbol', 'Insert F-Turned Symbol',
    'Insert \\Finv at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Finv Insert', 'Turned F Insert', 'F Inverse Symbol Insert'], runInsertFinv113),
  cmd('cycle-finv-symbol-at-caret', 'Cycle F-Turned Symbol at Caret',
    'Cycle the F-turned symbol at the caret between \\Finv and \\textFinv (adds \\usepackage{amssymb} when needed)',
    ['Finv TextFinv Cycle', 'Turned F Cycle', 'Text Finv Cycle'], runCycleFinv113),
  cmd('audit-finv-symbol-notation', 'Audit F-Turned Symbol Notation',
    'Check math for pasted Unicode \u2132, and spelled-out "Finv" / "turned F", with Jump buttons (read-only)',
    ['Unicode Finv Check', 'Spelled Finv Check', 'Turned F Check'], runAuditFinv113),
  cmd('insert-game-symbol', 'Insert Turned-G Symbol',
    'Insert \\Game at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Game Symbol Insert', 'Turned G Insert', 'Game Theory Symbol Insert'], runInsertGame113),
  cmd('cycle-game-symbol-at-caret', 'Cycle Turned-G Symbol at Caret',
    'Cycle the turned-G symbol at the caret between \\Game and \\textGame (adds \\usepackage{amssymb} when needed)',
    ['Game TextGame Cycle', 'Turned G Cycle', 'Text Game Symbol Cycle'], runCycleGame113),
  cmd('audit-game-symbol-notation', 'Audit Turned-G Symbol Notation',
    'Check math for pasted Unicode \u2141, and spelled-out "Game" / "turned G", with Jump buttons (read-only)',
    ['Unicode Game Symbol Check', 'Spelled Game Symbol Check', 'Turned G Check'], runAuditGame113),
  cmd('insert-circleds-symbol', 'Insert Circled-S Symbol',
    'Insert \\circledS at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['CircledS Insert', 'Circled S Insert', 'Section Symbol Circled Insert'], runInsertCircledS113),
  cmd('cycle-circleds-symbol-at-caret', 'Cycle Circled-S Symbol at Caret',
    'Cycle the circled-S symbol at the caret between \\circledS and \\textcircled{S} (adds \\usepackage{amssymb} when needed)',
    ['CircledS Textcircled Cycle', 'Circled S Cycle', 'Textcircled S Cycle'], runCycleCircledS113),
  cmd('audit-circleds-symbol-notation', 'Audit Circled-S Symbol Notation',
    'Check math for pasted Unicode \u24C8, and spelled-out "circledS" / "circled S", with Jump buttons (read-only)',
    ['Unicode Circled S Check', 'Spelled CircledS Check', 'Circled S Notation Check'], runAuditCircledS113),
]);

export const methods = {};
