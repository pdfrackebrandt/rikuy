// Power-user UI/UX wave 315 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. wasysym text rhd symbol notation ergonomics (src/ui/wasytextrhd315.js)
// 2. wasysym var oint symbol notation ergonomics (src/ui/wasyvaroint315.js)
// 3. wasysym earth symbol notation ergonomics (src/ui/wasyearth315.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertwasytextrhd315Edits, cyclewasytextrhd315Edits, openwasytextrhd315Audit } from '../ui/wasytextrhd315.js';
import { insertwasyvaroint315Edits, cyclewasyvaroint315Edits, openwasyvaroint315Audit } from '../ui/wasyvaroint315.js';
import { insertWasyearth315Edits, cycleWasyearth315Edits, openWasyearth315Audit } from '../ui/wasyearth315.js';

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
















// ---- 1. Wasysym Text RHD Symbol --------------------

function runInsertwasytextrhd315(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertwasytextrhd315Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasysym-text-rhd-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textRHD' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclewasytextrhd315(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclewasytextrhd315Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasysym text rhd symbol such as \\textRHD or \\textLHD.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasysym-text-rhd-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasysym Text RHD Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditwasytextrhd315(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openwasytextrhd315Audit(app, ctx.f);
}


// ---- 2. Wasysym Var Oint Symbol --------------------

function runInsertwasyvaroint315(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertwasyvaroint315Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasysym-var-oint-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varoint' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclewasyvaroint315(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclewasyvaroint315Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasysym var oint symbol such as \\varoint or \\oint.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasysym-var-oint-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasysym Var Oint Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditwasyvaroint315(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openwasyvaroint315Audit(app, ctx.f);
}


// ---- 3. Wasysym Earth Symbol --------------------

function runInsertWasyearth315(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertWasyearth315Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-wasysym-earth-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\earth' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleWasyearth315(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleWasyearth315Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a wasysym earth symbol such as \\earth or \\venus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-wasysym-earth-symbol-at-caret', res.pos)) return false;
  toast(app, 'Wasysym Earth Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditWasyearth315(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openWasyearth315Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-wasysym-text-rhd-symbol', 'Insert Wasysym Text RHD Symbol',
    'Insert \\textRHD at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textRHD Insert', 'Wasysym Text RHD Symbol Insert', 'textRHD Insert'], runInsertwasytextrhd315),
  cmd('cycle-wasysym-text-rhd-symbol-at-caret', 'Cycle Wasysym Text RHD Symbol at Caret',
    'Cycle the wasysym text rhd symbol at the caret between \\textRHD and \\textLHD (adds \\usepackage{amssymb} when needed)',
    ['textRHD textLHD Cycle', 'Wasysym Text RHD Symbol Cycle', 'textRHD Cycle'], runCyclewasytextrhd315),
  cmd('audit-wasysym-text-rhd-symbol-notation', 'Audit Wasysym Text RHD Symbol Notation',
    'Check math for pasted Unicode ⊳, and spelled-out "wasysym text rhd symbol" / "wasysym text rhd", with Jump buttons (read-only)',
    ['Unicode Wasysym Text RHD Symbol Check', 'Spelled Wasysym Text RHD Symbol Check', 'textRHD Check'], runAuditwasytextrhd315),
  cmd('insert-wasysym-var-oint-symbol', 'Insert Wasysym Var Oint Symbol',
    'Insert \\varoint at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varoint Insert', 'Wasysym Var Oint Symbol Insert', 'varoint Insert'], runInsertwasyvaroint315),
  cmd('cycle-wasysym-var-oint-symbol-at-caret', 'Cycle Wasysym Var Oint Symbol at Caret',
    'Cycle the wasysym var oint symbol at the caret between \\varoint and \\oint (adds \\usepackage{amssymb} when needed)',
    ['varoint oint Cycle', 'Wasysym Var Oint Symbol Cycle', 'varoint Cycle'], runCyclewasyvaroint315),
  cmd('audit-wasysym-var-oint-symbol-notation', 'Audit Wasysym Var Oint Symbol Notation',
    'Check math for pasted Unicode ∮, and spelled-out "wasysym var oint symbol" / "wasysym var oint", with Jump buttons (read-only)',
    ['Unicode Wasysym Var Oint Symbol Check', 'Spelled Wasysym Var Oint Symbol Check', 'varoint Check'], runAuditwasyvaroint315),
  cmd('insert-wasysym-earth-symbol', 'Insert Wasysym Earth Symbol',
    'Insert \\earth at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['earth Insert', 'Wasysym Earth Symbol Insert', 'earth Insert'], runInsertWasyearth315),
  cmd('cycle-wasysym-earth-symbol-at-caret', 'Cycle Wasysym Earth Symbol at Caret',
    'Cycle the wasysym earth symbol at the caret between \\earth and \\venus (adds \\usepackage{amssymb} when needed)',
    ['earth venus Cycle', 'Wasysym Earth Symbol Cycle', 'earth Cycle'], runCycleWasyearth315),
  cmd('audit-wasysym-earth-symbol-notation', 'Audit Wasysym Earth Symbol Notation',
    'Check math for pasted Unicode ♁, and spelled-out "wasysym earth symbol" / "wasysym earth", with Jump buttons (read-only)',
    ['Unicode Wasysym Earth Symbol Check', 'Spelled Wasysym Earth Symbol Check', 'earth Check'], runAuditWasyearth315),
]);

export const methods = {};
