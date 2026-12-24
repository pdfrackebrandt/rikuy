// Power-user UI/UX wave 125 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Asymptotic equality relation notation ergonomics (src/ui/asymp125.js)
// 2. Does not prove turnstile notation ergonomics (src/ui/nvdash125.js)
// 3. Left hook arrow notation ergonomics (src/ui/hookleftarrow125.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertAsymp125Edits, cycleAsymp125Edits, openAsymp125Audit } from '../ui/asymp125.js';
import { insertNvdash125Edits, cycleNvdash125Edits, openNvdash125Audit } from '../ui/nvdash125.js';
import { insertHookleftarrow125Edits, cycleHookleftarrow125Edits, openHookleftarrow125Audit } from '../ui/hookleftarrow125.js';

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










// ---- 1. Asymptotic Equality Relation --------------------

function runInsertAsymp125(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAsymp125Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-asymptotic-equality-relation', null, res.sel)) return false;
  toast(app, 'Inserted \\asymp' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleAsymp125(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleAsymp125Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an asymptotic equality relation such as \\asymp or \\approx.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-asymptotic-equality-relation-at-caret', res.pos)) return false;
  toast(app, 'Asymptotic Equality Relation: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditAsymp125(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openAsymp125Audit(app, ctx.f);
}


// ---- 2. Does Not Prove Turnstile --------------------

function runInsertNvdash125(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNvdash125Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-does-not-prove-turnstile', null, res.sel)) return false;
  toast(app, 'Inserted \\nvdash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleNvdash125(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleNvdash125Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a does not prove turnstile such as \\nvdash or \\vdash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-does-not-prove-turnstile-at-caret', res.pos)) return false;
  toast(app, 'Does Not Prove Turnstile: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditNvdash125(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openNvdash125Audit(app, ctx.f);
}


// ---- 3. Left Hook Arrow --------------------

function runInsertHookleftarrow125(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHookleftarrow125Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-hook-arrow', null, res.sel)) return false;
  toast(app, 'Inserted \\hookleftarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHookleftarrow125(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHookleftarrow125Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left hook arrow such as \\hookleftarrow or \\leftarrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-hook-arrow-at-caret', res.pos)) return false;
  toast(app, 'Left Hook Arrow: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHookleftarrow125(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHookleftarrow125Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-asymptotic-equality-relation', 'Insert Asymptotic Equality Relation',
    'Insert \\asymp at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Asymp Insert', 'Asymptotically Equal Insert', 'Asymptotic Equality Insert'], runInsertAsymp125),
  cmd('cycle-asymptotic-equality-relation-at-caret', 'Cycle Asymptotic Equality Relation at Caret',
    'Cycle the asymptotic equality relation at the caret between \\asymp and \\approx (adds \\usepackage{amssymb} when needed)',
    ['Asymp Approx Cycle', 'Asymptotically Equal Cycle', 'Asymptotic Equality Cycle'], runCycleAsymp125),
  cmd('audit-asymptotic-equality-relation-notation', 'Audit Asymptotic Equality Relation Notation',
    'Check math for pasted Unicode ≍, and spelled-out "asymp" / "asymptotically equal" / "asymptotic equality", with Jump buttons (read-only)',
    ['Unicode Asymptotic Equality Check', 'Spelled Asymptotic Equality Check', 'Asymp Check'], runAuditAsymp125),
  cmd('insert-does-not-prove-turnstile', 'Insert Does Not Prove Turnstile',
    'Insert \\nvdash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Nvdash Insert', 'Does Not Prove Insert', 'Not Provable Insert'], runInsertNvdash125),
  cmd('cycle-does-not-prove-turnstile-at-caret', 'Cycle Does Not Prove Turnstile at Caret',
    'Cycle the does not prove turnstile at the caret between \\nvdash and \\vdash (adds \\usepackage{amssymb} when needed)',
    ['Nvdash Vdash Cycle', 'Does Not Prove Cycle', 'Not Provable Cycle'], runCycleNvdash125),
  cmd('audit-does-not-prove-turnstile-notation', 'Audit Does Not Prove Turnstile Notation',
    'Check math for pasted Unicode ⊬, and spelled-out "nvdash" / "does not prove" / "not provable", with Jump buttons (read-only)',
    ['Unicode Does Not Prove Check', 'Spelled Does Not Prove Check', 'Nvdash Check'], runAuditNvdash125),
  cmd('insert-left-hook-arrow', 'Insert Left Hook Arrow',
    'Insert \\hookleftarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Hookleftarrow Insert', 'Left Hook Arrow Insert', 'Hook Left Arrow Insert'], runInsertHookleftarrow125),
  cmd('cycle-left-hook-arrow-at-caret', 'Cycle Left Hook Arrow at Caret',
    'Cycle the left hook arrow at the caret between \\hookleftarrow and \\leftarrow (adds \\usepackage{amssymb} when needed)',
    ['Hookleftarrow Leftarrow Cycle', 'Left Hook Arrow Cycle', 'Hook Left Arrow Cycle'], runCycleHookleftarrow125),
  cmd('audit-left-hook-arrow-notation', 'Audit Left Hook Arrow Notation',
    'Check math for pasted Unicode ↩, and spelled-out "hookleftarrow" / "left hook arrow" / "hook left arrow", with Jump buttons (read-only)',
    ['Unicode Left Hook Check', 'Spelled Left Hook Check', 'Hookleftarrow Check'], runAuditHookleftarrow125),
]);

export const methods = {};
