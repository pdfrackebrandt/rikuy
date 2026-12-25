// Power-user UI/UX wave 326 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath reverse math witch symbol notation ergonomics (src/ui/hwmreversemathwitch326.js)
// 2. halloweenmath reverse math cloud symbol notation ergonomics (src/ui/hwmreversemathcloud326.js)
// 3. halloweenmath math left bat symbol notation ergonomics (src/ui/hwmmathleftbat326.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmreversemathwitch326Edits, cyclehwmreversemathwitch326Edits, openhwmreversemathwitch326Audit } from '../ui/hwmreversemathwitch326.js';
import { inserthwmreversemathcloud326Edits, cyclehwmreversemathcloud326Edits, openhwmreversemathcloud326Audit } from '../ui/hwmreversemathcloud326.js';
import { insertHwmmathleftbat326Edits, cycleHwmmathleftbat326Edits, openHwmmathleftbat326Audit } from '../ui/hwmmathleftbat326.js';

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
















// ---- 1. Halloweenmath Reverse Math Witch Symbol --------------------

function runInserthwmreversemathwitch326(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmreversemathwitch326Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-reverse-math-witch-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\reversemathwitch' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmreversemathwitch326(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmreversemathwitch326Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath reverse math witch symbol such as \\reversemathwitch or \\mathwitch.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-reverse-math-witch-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Reverse Math Witch Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmreversemathwitch326(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmreversemathwitch326Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Reverse Math Cloud Symbol --------------------

function runInserthwmreversemathcloud326(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmreversemathcloud326Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-reverse-math-cloud-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\reversemathcloud' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmreversemathcloud326(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmreversemathcloud326Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath reverse math cloud symbol such as \\reversemathcloud or \\mathcloud.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-reverse-math-cloud-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Reverse Math Cloud Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmreversemathcloud326(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmreversemathcloud326Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Math Left Bat Symbol --------------------

function runInsertHwmmathleftbat326(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmmathleftbat326Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-math-left-bat-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mathleftbat' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmmathleftbat326(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmmathleftbat326Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath math left bat symbol such as \\mathleftbat or \\mathbat.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-math-left-bat-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Math Left Bat Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmmathleftbat326(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmmathleftbat326Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-reverse-math-witch-symbol', 'Insert Halloweenmath Reverse Math Witch Symbol',
    'Insert \\reversemathwitch at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['reversemathwitch Insert', 'Halloweenmath Reverse Math Witch Symbol Insert', 'reversemathwitch Insert'], runInserthwmreversemathwitch326),
  cmd('cycle-halloweenmath-reverse-math-witch-symbol-at-caret', 'Cycle Halloweenmath Reverse Math Witch Symbol at Caret',
    'Cycle the halloweenmath reverse math witch symbol at the caret between \\reversemathwitch and \\mathwitch (adds \\usepackage{amssymb} when needed)',
    ['reversemathwitch mathwitch Cycle', 'Halloweenmath Reverse Math Witch Symbol Cycle', 'reversemathwitch Cycle'], runCyclehwmreversemathwitch326),
  cmd('audit-halloweenmath-reverse-math-witch-symbol-notation', 'Audit Halloweenmath Reverse Math Witch Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath reverse math witch symbol" / "halloweenmath reverse math witch", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Reverse Math Witch Symbol Check', 'Spelled Halloweenmath Reverse Math Witch Symbol Check', 'reversemathwitch Check'], runAudithwmreversemathwitch326),
  cmd('insert-halloweenmath-reverse-math-cloud-symbol', 'Insert Halloweenmath Reverse Math Cloud Symbol',
    'Insert \\reversemathcloud at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['reversemathcloud Insert', 'Halloweenmath Reverse Math Cloud Symbol Insert', 'reversemathcloud Insert'], runInserthwmreversemathcloud326),
  cmd('cycle-halloweenmath-reverse-math-cloud-symbol-at-caret', 'Cycle Halloweenmath Reverse Math Cloud Symbol at Caret',
    'Cycle the halloweenmath reverse math cloud symbol at the caret between \\reversemathcloud and \\mathcloud (adds \\usepackage{amssymb} when needed)',
    ['reversemathcloud mathcloud Cycle', 'Halloweenmath Reverse Math Cloud Symbol Cycle', 'reversemathcloud Cycle'], runCyclehwmreversemathcloud326),
  cmd('audit-halloweenmath-reverse-math-cloud-symbol-notation', 'Audit Halloweenmath Reverse Math Cloud Symbol Notation',
    'Check math for pasted Unicode ☁, and spelled-out "halloweenmath reverse math cloud symbol" / "halloweenmath reverse math cloud", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Reverse Math Cloud Symbol Check', 'Spelled Halloweenmath Reverse Math Cloud Symbol Check', 'reversemathcloud Check'], runAudithwmreversemathcloud326),
  cmd('insert-halloweenmath-math-left-bat-symbol', 'Insert Halloweenmath Math Left Bat Symbol',
    'Insert \\mathleftbat at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mathleftbat Insert', 'Halloweenmath Math Left Bat Symbol Insert', 'mathleftbat Insert'], runInsertHwmmathleftbat326),
  cmd('cycle-halloweenmath-math-left-bat-symbol-at-caret', 'Cycle Halloweenmath Math Left Bat Symbol at Caret',
    'Cycle the halloweenmath math left bat symbol at the caret between \\mathleftbat and \\mathbat (adds \\usepackage{amssymb} when needed)',
    ['mathleftbat mathbat Cycle', 'Halloweenmath Math Left Bat Symbol Cycle', 'mathleftbat Cycle'], runCycleHwmmathleftbat326),
  cmd('audit-halloweenmath-math-left-bat-symbol-notation', 'Audit Halloweenmath Math Left Bat Symbol Notation',
    'Check math for pasted Unicode 🦇, and spelled-out "halloweenmath math left bat symbol" / "halloweenmath math left bat", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Math Left Bat Symbol Check', 'Spelled Halloweenmath Math Left Bat Symbol Check', 'mathleftbat Check'], runAuditHwmmathleftbat326),
]);

export const methods = {};
