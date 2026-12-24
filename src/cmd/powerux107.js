// Power-user UI/UX wave 107 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Double turnstile (forces) relation notation ergonomics (src/ui/dblturnstile107.js)
// 2. Negated double turnstile relation notation ergonomics (src/ui/negdblturnstile107.js)
// 3. Double turnstile family notation ergonomics (src/ui/dblturnfam107.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertVdashEdits, cycleVdashEdits, openVdashAudit } from '../ui/dblturnstile107.js';
import { insertnVdashEdits, cyclenVdashEdits, opennVdashAudit } from '../ui/negdblturnstile107.js';
import { insertVvdashEdits, cycleVvdashEdits, openVvdashAudit } from '../ui/dblturnfam107.js';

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


// ---- 1. Double Turnstile relations --------------------

function runInsertVdash(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVdashEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-double-turnstile-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\Vdash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVdash(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVdashEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a double turnstile relation such as \\Vdash or \\Vvdash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-double-turnstile-at-caret', res.pos)) return false;
  toast(app, 'Double Turnstile: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVdash(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVdashAudit(app, ctx.f);
}

// ---- 2. Negated Double Turnstile relations --------------------

function runInsertnVdash(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertnVdashEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-negated-double-turnstile-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\nVdash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclenVdash(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclenVdashEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a negated double turnstile relation such as \\nVdash or \\nVDash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-negated-double-turnstile-at-caret', res.pos)) return false;
  toast(app, 'Negated Double Turnstile: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditnVdash(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return opennVdashAudit(app, ctx.f);
}

// ---- 3. Double Turnstile family --------------------

function runInsertVvdash(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertVvdashEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-triple-bar-turnstile-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\Vvdash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleVvdash(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleVvdashEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a double turnstile such as \\Vdash, \\Vvdash, \\nVdash or \\nVDash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-double-turnstile-family-at-caret', res.pos)) return false;
  toast(app, 'Double Turnstile Family: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditVvdash(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openVvdashAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-double-turnstile-relation', 'Insert Double Turnstile Relation',
    'Insert \\Vdash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Forces Relation Insert', 'Double Turnstile Insert', 'Capital Vdash Insert'], runInsertVdash),
  cmd('cycle-double-turnstile-at-caret', 'Cycle Double / Triple Turnstile at Caret',
    'Cycle the double turnstile at the caret between \\Vdash and \\Vvdash (adds \\usepackage{amssymb} when needed)',
    ['Double Turnstile Cycle', 'Triple Bar Turnstile Cycle', 'Forces Relation Cycle'], runCycleVdash),
  cmd('audit-double-turnstile-notation', 'Audit Double Turnstile Notation',
    'Check math for pasted Unicode \u22a9 \u22aa, and spelled-out "Vdash" / "Vvdash", with Jump buttons (read-only)',
    ['Unicode Double Turnstile Check', 'Spelled Capital Vdash Check', 'Forces Notation Check'], runAuditVdash),
  cmd('insert-negated-double-turnstile-relation', 'Insert Negated Double Turnstile Relation',
    'Insert \\nVdash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Negated Double Turnstile Insert', 'Does Not Force Insert', 'NVdash Insert'], runInsertnVdash),
  cmd('cycle-negated-double-turnstile-at-caret', 'Cycle Negated Double Turnstile at Caret',
    'Cycle the negated double turnstile at the caret between \\nVdash and \\nVDash (adds \\usepackage{amssymb} when needed)',
    ['Negated Double Turnstile Cycle', 'NVdash NVDash Cycle', 'Does Not Force Cycle'], runCyclenVdash),
  cmd('audit-negated-double-turnstile-notation', 'Audit Negated Double Turnstile Notation',
    'Check math for pasted Unicode \u22ae \u22af, and spelled-out "nVdash" / "nVDash", with Jump buttons (read-only)',
    ['Unicode Negated Double Turnstile Check', 'Spelled NVdash Check', 'NVDash Check'], runAuditnVdash),
  cmd('insert-triple-bar-turnstile-relation', 'Insert Triple Vertical Bar Turnstile',
    'Insert \\Vvdash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Triple Bar Turnstile Insert', 'Vvdash Insert', 'Triple Turnstile Insert'], runInsertVvdash),
  cmd('cycle-double-turnstile-family-at-caret', 'Cycle Double Turnstile Family at Caret',
    'Cycle the double turnstile at the caret through \\Vdash, \\Vvdash, \\nVdash and \\nVDash (adds \\usepackage{amssymb} when needed)',
    ['Double Turnstile Family Cycle', 'Vvdash NVdash Cycle', 'Negated Forces Cycle'], runCycleVvdash),
  cmd('audit-double-turnstile-family-notation', 'Audit Double Turnstile Family Notation',
    'Check math for pasted Unicode \u22a9 \u22aa \u22ae \u22af, and spelled-out "Vdash" / "Vvdash" / "nVdash" / "nVDash", with Jump buttons (read-only)',
    ['Unicode Double Turnstile Family Check', 'Spelled Vvdash Check', 'Double Turnstile Family Check'], runAuditVvdash),
]);

export const methods = {};
