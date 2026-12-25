// Power-user UI/UX wave 207 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. wasy conjunction symbol notation ergonomics (src/ui/wasyconjunction207.js)
// 2. wasy inverse diameter symbol notation ergonomics (src/ui/wasyinvdiameter207.js)
// 3. wasy kreuz symbol notation ergonomics (src/ui/wasykreuz207.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertWasyconjunction207Edits, cycleWasyconjunction207Edits, openWasyconjunction207Audit } from '../ui/wasyconjunction207.js';
import { insertWasyinvdiameter207Edits, cycleWasyinvdiameter207Edits, openWasyinvdiameter207Audit } from '../ui/wasyinvdiameter207.js';
import { insertWasykreuz207Edits, cycleWasykreuz207Edits, openWasykreuz207Audit } from '../ui/wasykreuz207.js';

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
















// ---- 1. Wasy Conjunction Symbol --------------------

function runInsertWasyconjunction207(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyconjunction207Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-conjunction-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\conjunction' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyconjunction207(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyconjunction207Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy conjunction symbol such as \\conjunction or \\opposition.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-conjunction-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Conjunction Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyconjunction207(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyconjunction207Audit(app, ctx.f);
}


// ---- 2. Wasy Inverse Diameter Symbol --------------------

function runInsertWasyinvdiameter207(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyinvdiameter207Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-inverse-diameter-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\invdiameter' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyinvdiameter207(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyinvdiameter207Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy inverse diameter symbol such as \\invdiameter or \\diameter.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-inverse-diameter-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Inverse Diameter Symbol: ' + res.from + ' ⦰ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyinvdiameter207(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyinvdiameter207Audit(app, ctx.f);
}


// ---- 3. Wasy Kreuz Symbol --------------------

function runInsertWasykreuz207(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasykreuz207Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasy-kreuz-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\kreuz' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasykreuz207(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasykreuz207Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasy kreuz symbol such as \\kreuz or \\maltese.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasy-kreuz-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasy Kreuz Symbol: ' + res.from + ' ✠ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasykreuz207(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasykreuz207Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-wasy-conjunction-symbol', 'Insert Wasy Conjunction Symbol',
    'Insert \\conjunction at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['conjunction Insert', 'Wasy Conjunction Symbol Insert', 'conjunction Insert'], runInsertWasyconjunction207),
  cmd('cycle-wasy-conjunction-symbol-at-caret', 'Cycle Wasy Conjunction Symbol at Caret',
    'Cycle the wasy conjunction symbol at the caret between \\conjunction and \\opposition (adds \\usepackage{amssymb} when needed)',
    ['conjunction opposition Cycle', 'Wasy Conjunction Symbol Cycle', 'conjunction Cycle'], runCycleWasyconjunction207),
  cmd('audit-wasy-conjunction-symbol-notation', 'Audit Wasy Conjunction Symbol Notation',
    'Check math for pasted Unicode ☌, and spelled-out "wasy conjunction symbol" / "wasy conjunction", with Jump buttons (read-only)',
    ['Unicode Wasy Conjunction Symbol Check', 'Spelled Wasy Conjunction Symbol Check', 'conjunction Check'], runAuditWasyconjunction207),
  cmd('insert-wasy-inverse-diameter-symbol', 'Insert Wasy Inverse Diameter Symbol',
    'Insert \\invdiameter at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['invdiameter Insert', 'Wasy Inverse Diameter Symbol Insert', 'invdiameter Insert'], runInsertWasyinvdiameter207),
  cmd('cycle-wasy-inverse-diameter-symbol-at-caret', 'Cycle Wasy Inverse Diameter Symbol at Caret',
    'Cycle the wasy inverse diameter symbol at the caret between \\invdiameter and \\diameter (adds \\usepackage{amssymb} when needed)',
    ['invdiameter diameter Cycle', 'Wasy Inverse Diameter Symbol Cycle', 'invdiameter Cycle'], runCycleWasyinvdiameter207),
  cmd('audit-wasy-inverse-diameter-symbol-notation', 'Audit Wasy Inverse Diameter Symbol Notation',
    'Check math for pasted Unicode ⦰, and spelled-out "wasy inverse diameter symbol" / "wasy inverse diameter", with Jump buttons (read-only)',
    ['Unicode Wasy Inverse Diameter Symbol Check', 'Spelled Wasy Inverse Diameter Symbol Check', 'invdiameter Check'], runAuditWasyinvdiameter207),
  cmd('insert-wasy-kreuz-symbol', 'Insert Wasy Kreuz Symbol',
    'Insert \\kreuz at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['kreuz Insert', 'Wasy Kreuz Symbol Insert', 'kreuz Insert'], runInsertWasykreuz207),
  cmd('cycle-wasy-kreuz-symbol-at-caret', 'Cycle Wasy Kreuz Symbol at Caret',
    'Cycle the wasy kreuz symbol at the caret between \\kreuz and \\maltese (adds \\usepackage{amssymb} when needed)',
    ['kreuz maltese Cycle', 'Wasy Kreuz Symbol Cycle', 'kreuz Cycle'], runCycleWasykreuz207),
  cmd('audit-wasy-kreuz-symbol-notation', 'Audit Wasy Kreuz Symbol Notation',
    'Check math for pasted Unicode ✠, and spelled-out "wasy kreuz symbol" / "wasy kreuz", with Jump buttons (read-only)',
    ['Unicode Wasy Kreuz Symbol Check', 'Spelled Wasy Kreuz Symbol Check', 'kreuz Check'], runAuditWasykreuz207),
]);

export const methods = {};
