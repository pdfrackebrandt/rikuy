// Power-user UI/UX wave 146 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Peace dove symbol notation ergonomics (src/ui/peacedove146.js)
// 2. Frowny face symbol notation ergonomics (src/ui/frownyface146.js)
// 3. Mobile phone symbol notation ergonomics (src/ui/mobilefone146.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertPeacedove146Edits, cyclePeacedove146Edits, openPeacedove146Audit } from '../ui/peacedove146.js';
import { insertFrownyface146Edits, cycleFrownyface146Edits, openFrownyface146Audit } from '../ui/frownyface146.js';
import { insertMobilefone146Edits, cycleMobilefone146Edits, openMobilefone146Audit } from '../ui/mobilefone146.js';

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
















// ---- 1. Peace Dove Symbol --------------------

function runInsertPeacedove146(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPeacedove146Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-peace-dove-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\PeaceDove' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePeacedove146(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePeacedove146Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a peace dove symbol such as \\PeaceDove or \\CeltCross.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-peace-dove-symbol-at-caret', res.pos)) return false;
  toast(app, 'Peace Dove Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPeacedove146(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPeacedove146Audit(app, ctx.f);
}


// ---- 2. Frowny Face Symbol --------------------

function runInsertFrownyface146(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFrownyface146Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-frowny-face-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Frowny' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleFrownyface146(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFrownyface146Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a frowny face symbol such as \\Frowny or \\Smiley.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-frowny-face-symbol-at-caret', res.pos)) return false;
  toast(app, 'Frowny Face Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditFrownyface146(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFrownyface146Audit(app, ctx.f);
}


// ---- 3. Mobile Phone Symbol --------------------

function runInsertMobilefone146(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMobilefone146Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-mobile-phone-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Mobilefone' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMobilefone146(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMobilefone146Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a mobile phone symbol such as \\Mobilefone or \\WritingHand.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-mobile-phone-symbol-at-caret', res.pos)) return false;
  toast(app, 'Mobile Phone Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMobilefone146(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMobilefone146Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-peace-dove-symbol', 'Insert Peace Dove Symbol',
    'Insert \\PeaceDove at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['PeaceDove Insert', 'Peace Dove Symbol Insert', 'Peace Dove Insert'], runInsertPeacedove146),
  cmd('cycle-peace-dove-symbol-at-caret', 'Cycle Peace Dove Symbol at Caret',
    'Cycle the peace dove symbol at the caret between \\PeaceDove and \\CeltCross (adds \\usepackage{amssymb} when needed)',
    ['PeaceDove CeltCross Cycle', 'Peace Dove Symbol Cycle', 'Peace Dove Cycle'], runCyclePeacedove146),
  cmd('audit-peace-dove-symbol-notation', 'Audit Peace Dove Symbol Notation',
    'Check math for pasted Unicode 🕊, and spelled-out "peace dove symbol" / "peace dove" / "peacedove" / "PeaceDove", with Jump buttons (read-only)',
    ['Unicode Peace Dove Symbol Check', 'Spelled Peace Dove Symbol Check', 'PeaceDove Check'], runAuditPeacedove146),
  cmd('insert-frowny-face-symbol', 'Insert Frowny Face Symbol',
    'Insert \\Frowny at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Frowny Insert', 'Frowny Face Symbol Insert', 'Marvosym Frowny Insert'], runInsertFrownyface146),
  cmd('cycle-frowny-face-symbol-at-caret', 'Cycle Frowny Face Symbol at Caret',
    'Cycle the frowny face symbol at the caret between \\Frowny and \\Smiley (adds \\usepackage{amssymb} when needed)',
    ['Frowny Smiley Cycle', 'Frowny Face Symbol Cycle', 'Marvosym Frowny Cycle'], runCycleFrownyface146),
  cmd('audit-frowny-face-symbol-notation', 'Audit Frowny Face Symbol Notation',
    'Check math for pasted Unicode ☹, and spelled-out "frowny face symbol" / "marvosym frowny" / "Frowny", with Jump buttons (read-only)',
    ['Unicode Frowny Face Symbol Check', 'Spelled Frowny Face Symbol Check', 'Frowny Check'], runAuditFrownyface146),
  cmd('insert-mobile-phone-symbol', 'Insert Mobile Phone Symbol',
    'Insert \\Mobilefone at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Mobilefone Insert', 'Mobile Phone Symbol Insert', 'Mobile Phone Insert'], runInsertMobilefone146),
  cmd('cycle-mobile-phone-symbol-at-caret', 'Cycle Mobile Phone Symbol at Caret',
    'Cycle the mobile phone symbol at the caret between \\Mobilefone and \\WritingHand (adds \\usepackage{amssymb} when needed)',
    ['Mobilefone WritingHand Cycle', 'Mobile Phone Symbol Cycle', 'Mobile Phone Cycle'], runCycleMobilefone146),
  cmd('audit-mobile-phone-symbol-notation', 'Audit Mobile Phone Symbol Notation',
    'Check math for pasted Unicode 📱, and spelled-out "mobile phone symbol" / "mobile phone" / "mobilefone" / "Mobilefone", with Jump buttons (read-only)',
    ['Unicode Mobile Phone Symbol Check', 'Spelled Mobile Phone Symbol Check', 'Mobilefone Check'], runAuditMobilefone146),
]);

export const methods = {};
