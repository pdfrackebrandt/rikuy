// Power-user UI/UX wave 256 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. left guillemet notation ergonomics (src/ui/guillemotleft256.js)
// 2. left single guillemet notation ergonomics (src/ui/guilsinglleft256.js)
// 3. left double quotation mark notation ergonomics (src/ui/textquotedblleft256.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertGuillemotleft256Edits, cycleGuillemotleft256Edits, openGuillemotleft256Audit } from '../ui/guillemotleft256.js';
import { insertGuilsinglleft256Edits, cycleGuilsinglleft256Edits, openGuilsinglleft256Audit } from '../ui/guilsinglleft256.js';
import { insertTextquotedblleft256Edits, cycleTextquotedblleft256Edits, openTextquotedblleft256Audit } from '../ui/textquotedblleft256.js';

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
















// ---- 1. Left Guillemet --------------------

function runInsertGuillemotleft256(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGuillemotleft256Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-guillemet', null, res.sel)) return false;
  toast(app, 'Inserted \\guillemotleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleGuillemotleft256(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleGuillemotleft256Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left guillemet such as \\guillemotleft or \\guillemotright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-guillemet-at-caret', res.pos)) return false;
  toast(app, 'Left Guillemet: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditGuillemotleft256(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openGuillemotleft256Audit(app, ctx.f);
}


// ---- 2. Left Single Guillemet --------------------

function runInsertGuilsinglleft256(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertGuilsinglleft256Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-single-guillemet', null, res.sel)) return false;
  toast(app, 'Inserted \\guilsinglleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleGuilsinglleft256(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleGuilsinglleft256Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left single guillemet such as \\guilsinglleft or \\guilsinglright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-single-guillemet-at-caret', res.pos)) return false;
  toast(app, 'Left Single Guillemet: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditGuilsinglleft256(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openGuilsinglleft256Audit(app, ctx.f);
}


// ---- 3. Left Double Quotation Mark --------------------

function runInsertTextquotedblleft256(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextquotedblleft256Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-double-quotation-mark', null, res.sel)) return false;
  toast(app, 'Inserted \\textquotedblleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextquotedblleft256(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextquotedblleft256Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a left double quotation mark such as \\textquotedblleft or \\textquotedblright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-left-double-quotation-mark-at-caret', res.pos)) return false;
  toast(app, 'Left Double Quotation Mark: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextquotedblleft256(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextquotedblleft256Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-left-guillemet', 'Insert Left Guillemet',
    'Insert \\guillemotleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['guillemotleft Insert', 'Left Guillemet Insert', 'guillemotleft Insert'], runInsertGuillemotleft256),
  cmd('cycle-left-guillemet-at-caret', 'Cycle Left Guillemet at Caret',
    'Cycle the left guillemet at the caret between \\guillemotleft and \\guillemotright (adds \\usepackage{amssymb} when needed)',
    ['guillemotleft guillemotright Cycle', 'Left Guillemet Cycle', 'guillemotleft Cycle'], runCycleGuillemotleft256),
  cmd('audit-left-guillemet-notation', 'Audit Left Guillemet Notation',
    'Check math for pasted Unicode «, and spelled-out "left guillemet" / "left guillemet", with Jump buttons (read-only)',
    ['Unicode Left Guillemet Check', 'Spelled Left Guillemet Check', 'guillemotleft Check'], runAuditGuillemotleft256),
  cmd('insert-left-single-guillemet', 'Insert Left Single Guillemet',
    'Insert \\guilsinglleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['guilsinglleft Insert', 'Left Single Guillemet Insert', 'guilsinglleft Insert'], runInsertGuilsinglleft256),
  cmd('cycle-left-single-guillemet-at-caret', 'Cycle Left Single Guillemet at Caret',
    'Cycle the left single guillemet at the caret between \\guilsinglleft and \\guilsinglright (adds \\usepackage{amssymb} when needed)',
    ['guilsinglleft guilsinglright Cycle', 'Left Single Guillemet Cycle', 'guilsinglleft Cycle'], runCycleGuilsinglleft256),
  cmd('audit-left-single-guillemet-notation', 'Audit Left Single Guillemet Notation',
    'Check math for pasted Unicode ‹, and spelled-out "left single guillemet" / "left single guillemet", with Jump buttons (read-only)',
    ['Unicode Left Single Guillemet Check', 'Spelled Left Single Guillemet Check', 'guilsinglleft Check'], runAuditGuilsinglleft256),
  cmd('insert-left-double-quotation-mark', 'Insert Left Double Quotation Mark',
    'Insert \\textquotedblleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textquotedblleft Insert', 'Left Double Quotation Mark Insert', 'textquotedblleft Insert'], runInsertTextquotedblleft256),
  cmd('cycle-left-double-quotation-mark-at-caret', 'Cycle Left Double Quotation Mark at Caret',
    'Cycle the left double quotation mark at the caret between \\textquotedblleft and \\textquotedblright (adds \\usepackage{amssymb} when needed)',
    ['textquotedblleft textquotedblright Cycle', 'Left Double Quotation Mark Cycle', 'textquotedblleft Cycle'], runCycleTextquotedblleft256),
  cmd('audit-left-double-quotation-mark-notation', 'Audit Left Double Quotation Mark Notation',
    'Check math for pasted Unicode “, and spelled-out "left double quotation mark" / "left double quotation mark", with Jump buttons (read-only)',
    ['Unicode Left Double Quotation Mark Check', 'Spelled Left Double Quotation Mark Check', 'textquotedblleft Check'], runAuditTextquotedblleft256),
]);

export const methods = {};
