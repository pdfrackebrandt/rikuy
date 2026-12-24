// Power-user UI/UX wave 150 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Info symbol notation ergonomics (src/ui/info150.js)
// 2. Man face symbol notation ergonomics (src/ui/manface150.js)
// 3. Woman face symbol notation ergonomics (src/ui/womanface150.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertInfo150Edits, cycleInfo150Edits, openInfo150Audit } from '../ui/info150.js';
import { insertManface150Edits, cycleManface150Edits, openManface150Audit } from '../ui/manface150.js';
import { insertWomanface150Edits, cycleWomanface150Edits, openWomanface150Audit } from '../ui/womanface150.js';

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
















// ---- 1. Info Symbol --------------------

function runInsertInfo150(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertInfo150Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-info-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Info' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleInfo150(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleInfo150Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a info symbol such as \\Info or \\Letter.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-info-symbol-at-caret', res.pos)) return false;
  toast(app, 'Info Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditInfo150(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openInfo150Audit(app, ctx.f);
}


// ---- 2. Man Face Symbol --------------------

function runInsertManface150(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManface150Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-man-face-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ManFace' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManface150(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManface150Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a man face symbol such as \\ManFace or \\WomanFace.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-man-face-symbol-at-caret', res.pos)) return false;
  toast(app, 'Man Face Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManface150(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManface150Audit(app, ctx.f);
}


// ---- 3. Woman Face Symbol --------------------

function runInsertWomanface150(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWomanface150Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-woman-face-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\WomanFace' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWomanface150(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWomanface150Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a woman face symbol such as \\WomanFace or \\Ladiesroom.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-woman-face-symbol-at-caret', res.pos)) return false;
  toast(app, 'Woman Face Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWomanface150(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWomanface150Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-info-symbol', 'Insert Info Symbol',
    'Insert \\Info at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Info Insert', 'Info Symbol Insert', 'Marvosym Info Insert'], runInsertInfo150),
  cmd('cycle-info-symbol-at-caret', 'Cycle Info Symbol at Caret',
    'Cycle the info symbol at the caret between \\Info and \\Letter (adds \\usepackage{amssymb} when needed)',
    ['Info Letter Cycle', 'Info Symbol Cycle', 'Marvosym Info Cycle'], runCycleInfo150),
  cmd('audit-info-symbol-notation', 'Audit Info Symbol Notation',
    'Check math for pasted Unicode ℹ, and spelled-out "info symbol" / "info" / "Info", with Jump buttons (read-only)',
    ['Unicode Info Symbol Check', 'Spelled Info Symbol Check', 'Info Check'], runAuditInfo150),
  cmd('insert-man-face-symbol', 'Insert Man Face Symbol',
    'Insert \\ManFace at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ManFace Insert', 'Man Face Symbol Insert', 'Man Face Insert'], runInsertManface150),
  cmd('cycle-man-face-symbol-at-caret', 'Cycle Man Face Symbol at Caret',
    'Cycle the man face symbol at the caret between \\ManFace and \\WomanFace (adds \\usepackage{amssymb} when needed)',
    ['ManFace WomanFace Cycle', 'Man Face Symbol Cycle', 'Man Face Cycle'], runCycleManface150),
  cmd('audit-man-face-symbol-notation', 'Audit Man Face Symbol Notation',
    'Check math for pasted Unicode 👨, and spelled-out "man face symbol" / "man face" / "manface", with Jump buttons (read-only)',
    ['Unicode Man Face Symbol Check', 'Spelled Man Face Symbol Check', 'ManFace Check'], runAuditManface150),
  cmd('insert-woman-face-symbol', 'Insert Woman Face Symbol',
    'Insert \\WomanFace at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['WomanFace Insert', 'Woman Face Symbol Insert', 'Woman Face Insert'], runInsertWomanface150),
  cmd('cycle-woman-face-symbol-at-caret', 'Cycle Woman Face Symbol at Caret',
    'Cycle the woman face symbol at the caret between \\WomanFace and \\Ladiesroom (adds \\usepackage{amssymb} when needed)',
    ['WomanFace Ladiesroom Cycle', 'Woman Face Symbol Cycle', 'Woman Face Cycle'], runCycleWomanface150),
  cmd('audit-woman-face-symbol-notation', 'Audit Woman Face Symbol Notation',
    'Check math for pasted Unicode 👩, and spelled-out "woman face symbol" / "woman face" / "womanface", with Jump buttons (read-only)',
    ['Unicode Woman Face Symbol Check', 'Spelled Woman Face Symbol Check', 'WomanFace Check'], runAuditWomanface150),
]);

export const methods = {};
