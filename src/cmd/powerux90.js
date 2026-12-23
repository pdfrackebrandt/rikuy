// Power-user UI/UX wave 90 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Negated arrow notation ergonomics (src/ui/negarrow90.js)
// 2. Circular arrow notation ergonomics (src/ui/circarrow90.js)
// 3. Dotted & bumpy equality notation ergonomics (src/ui/bumpeq90.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertNegArrowEdits, cycleNegArrowEdits, openNegArrowAudit } from '../ui/negarrow90.js';
import { insertCircArrowEdits, cycleCircArrowEdits, openCircArrowAudit } from '../ui/circarrow90.js';
import { insertDoteqEdits, cycleBumpeqEdits, openBumpeqAudit } from '../ui/bumpeq90.js';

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



// ---- 1. Negated arrows ----------------------------------------------------------------------------

function runInsertNegArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNegArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-negated-left-arrow', null, res.sel)) return false;
  toast(app, 'Inserted \\nleftarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNegArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNegArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a negated arrow such as \\nleftarrow, \\nrightarrow or \\nleftrightarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-negated-arrow-at-caret', res.pos)) return false;
  toast(app, 'Negated arrow: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNegArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNegArrowAudit(app, ctx.f);
}

// ---- 2. Circular arrows ---------------------------------------------------------------------------

function runInsertCircArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertCircArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-circular-arrow', null, res.sel)) return false;
  toast(app, 'Inserted \\circlearrowleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleCircArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleCircArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a circular arrow such as \\circlearrowleft or \\circlearrowright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-circular-arrow-at-caret', res.pos)) return false;
  toast(app, 'Circular arrow: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditCircArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openCircArrowAudit(app, ctx.f);
}

// ---- 3. Dotted & bumpy equality -------------------------------------------------------------------

function runInsertDoteq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertDoteqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-doteq', null, res.sel)) return false;
  toast(app, 'Inserted \\doteq.');
  return true;
}

function runCycleBumpeq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBumpeqEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a dotted or bumpy equality symbol such as \\doteq, \\bumpeq or \\Bumpeq.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-dotted-bumpy-equality-at-caret', res.pos)) return false;
  toast(app, 'Dotted / bumpy equality: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBumpeq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBumpeqAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-negated-left-arrow', 'Insert Negated Left Arrow',
    'Insert \\nleftarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Negated Left Arrow Insert', 'Negated Arrow Insert', 'Nleftarrow Insert'], runInsertNegArrow),
  cmd('cycle-negated-arrow-at-caret', 'Cycle Negated Arrow at Caret',
    'Cycle the negated arrow at the caret through \\nleftarrow, \\nrightarrow and \\nleftrightarrow (adds \\usepackage{amssymb} when needed)',
    ['Negated Arrow Cycle', 'Nleftarrow Nrightarrow Cycle', 'Not Arrow Cycle'], runCycleNegArrow),
  cmd('audit-negated-arrow-notation', 'Audit Negated Arrow Notation',
    'Check math for pasted Unicode \u219a \u219b \u21ae, and spelled-out "nleftarrow" / "nrightarrow" / "nleftrightarrow" / "negated arrow", with Jump buttons (read-only)',
    ['Unicode Negated Arrow Check', 'Spelled Negated Arrow Check', 'Nleftarrow Check'], runAuditNegArrow),
  cmd('insert-left-circular-arrow', 'Insert Left Circular Arrow',
    'Insert \\circlearrowleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Left Circular Arrow Insert', 'Circular Arrow Insert', 'Circlearrowleft Insert'], runInsertCircArrow),
  cmd('cycle-circular-arrow-at-caret', 'Cycle Circular Arrow at Caret',
    'Cycle the circular arrow at the caret between \\circlearrowleft and \\circlearrowright (adds \\usepackage{amssymb} when needed)',
    ['Circular Arrow Cycle', 'Circlearrowleft Circlearrowright Cycle', 'Circular Arrow Direction Cycle'], runCycleCircArrow),
  cmd('audit-circular-arrow-notation', 'Audit Circular Arrow Notation',
    'Check math for pasted Unicode \u21ba \u21bb, and spelled-out "circlearrowleft" / "circlearrowright" / "circular arrow", with Jump buttons (read-only)',
    ['Unicode Circular Arrow Check', 'Spelled Circular Arrow Check', 'Circlearrowleft Check'], runAuditCircArrow),
  cmd('insert-doteq', 'Insert Doteq',
    'Insert \\doteq at the caret (replacing the selection; in $...$ outside math)',
    ['Doteq Insert', 'Dotted Equal Insert', 'Approaches Limit Relation Insert'], runInsertDoteq),
  cmd('cycle-dotted-bumpy-equality-at-caret', 'Cycle Dotted / Bumpy Equality at Caret',
    'Cycle the dotted or bumpy equality symbol at the caret through \\doteq, \\bumpeq and \\Bumpeq (adds \\usepackage{amssymb} when needed)',
    ['Dotted Bumpy Equality Cycle', 'Bumpeq Cycle', 'Doteq Bumpeq Cycle'], runCycleBumpeq),
  cmd('audit-dotted-bumpy-equality-notation', 'Audit Dotted & Bumpy Equality Notation',
    'Check math for pasted Unicode \u2250 \u224f \u224e, and spelled-out "doteq" / "bumpeq" / "Bumpeq" / "bumpy equal", with Jump buttons (read-only)',
    ['Unicode Doteq Check', 'Spelled Bumpeq Check', 'Bumpy Equal Check'], runAuditBumpeq),
]);

export const methods = {};
