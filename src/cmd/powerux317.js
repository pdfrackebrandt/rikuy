// Power-user UI/UX wave 317 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath math bat symbol notation ergonomics (src/ui/hwmmathbat317.js)
// 2. halloweenmath math witch symbol notation ergonomics (src/ui/hwmmathwitch317.js)
// 3. halloweenmath math cloud symbol notation ergonomics (src/ui/hwmmathcloud317.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmmathbat317Edits, cyclehwmmathbat317Edits, openhwmmathbat317Audit } from '../ui/hwmmathbat317.js';
import { inserthwmmathwitch317Edits, cyclehwmmathwitch317Edits, openhwmmathwitch317Audit } from '../ui/hwmmathwitch317.js';
import { insertHwmmathcloud317Edits, cycleHwmmathcloud317Edits, openHwmmathcloud317Audit } from '../ui/hwmmathcloud317.js';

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
















// ---- 1. Halloweenmath Math Bat Symbol --------------------

function runInserthwmmathbat317(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmmathbat317Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-math-bat-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mathbat' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmmathbat317(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmmathbat317Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath math bat symbol such as \\mathbat or \\mathghost.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-math-bat-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Math Bat Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmmathbat317(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmmathbat317Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Math Witch Symbol --------------------

function runInserthwmmathwitch317(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmmathwitch317Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-math-witch-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mathwitch' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmmathwitch317(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmmathwitch317Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath math witch symbol such as \\mathwitch or \\mathcloud.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-math-witch-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Math Witch Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmmathwitch317(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmmathwitch317Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Math Cloud Symbol --------------------

function runInsertHwmmathcloud317(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmmathcloud317Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-math-cloud-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mathcloud' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmmathcloud317(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmmathcloud317Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath math cloud symbol such as \\mathcloud or \\mathwitch.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-math-cloud-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Math Cloud Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmmathcloud317(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmmathcloud317Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-math-bat-symbol', 'Insert Halloweenmath Math Bat Symbol',
    'Insert \\mathbat at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mathbat Insert', 'Halloweenmath Math Bat Symbol Insert', 'mathbat Insert'], runInserthwmmathbat317),
  cmd('cycle-halloweenmath-math-bat-symbol-at-caret', 'Cycle Halloweenmath Math Bat Symbol at Caret',
    'Cycle the halloweenmath math bat symbol at the caret between \\mathbat and \\mathghost (adds \\usepackage{amssymb} when needed)',
    ['mathbat mathghost Cycle', 'Halloweenmath Math Bat Symbol Cycle', 'mathbat Cycle'], runCyclehwmmathbat317),
  cmd('audit-halloweenmath-math-bat-symbol-notation', 'Audit Halloweenmath Math Bat Symbol Notation',
    'Check math for pasted Unicode 🦇, and spelled-out "halloweenmath math bat symbol" / "halloweenmath math bat", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Math Bat Symbol Check', 'Spelled Halloweenmath Math Bat Symbol Check', 'mathbat Check'], runAudithwmmathbat317),
  cmd('insert-halloweenmath-math-witch-symbol', 'Insert Halloweenmath Math Witch Symbol',
    'Insert \\mathwitch at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mathwitch Insert', 'Halloweenmath Math Witch Symbol Insert', 'mathwitch Insert'], runInserthwmmathwitch317),
  cmd('cycle-halloweenmath-math-witch-symbol-at-caret', 'Cycle Halloweenmath Math Witch Symbol at Caret',
    'Cycle the halloweenmath math witch symbol at the caret between \\mathwitch and \\mathcloud (adds \\usepackage{amssymb} when needed)',
    ['mathwitch mathcloud Cycle', 'Halloweenmath Math Witch Symbol Cycle', 'mathwitch Cycle'], runCyclehwmmathwitch317),
  cmd('audit-halloweenmath-math-witch-symbol-notation', 'Audit Halloweenmath Math Witch Symbol Notation',
    'Check math for pasted Unicode 🧙, and spelled-out "halloweenmath math witch symbol" / "halloweenmath math witch", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Math Witch Symbol Check', 'Spelled Halloweenmath Math Witch Symbol Check', 'mathwitch Check'], runAudithwmmathwitch317),
  cmd('insert-halloweenmath-math-cloud-symbol', 'Insert Halloweenmath Math Cloud Symbol',
    'Insert \\mathcloud at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mathcloud Insert', 'Halloweenmath Math Cloud Symbol Insert', 'mathcloud Insert'], runInsertHwmmathcloud317),
  cmd('cycle-halloweenmath-math-cloud-symbol-at-caret', 'Cycle Halloweenmath Math Cloud Symbol at Caret',
    'Cycle the halloweenmath math cloud symbol at the caret between \\mathcloud and \\mathwitch (adds \\usepackage{amssymb} when needed)',
    ['mathcloud mathwitch Cycle', 'Halloweenmath Math Cloud Symbol Cycle', 'mathcloud Cycle'], runCycleHwmmathcloud317),
  cmd('audit-halloweenmath-math-cloud-symbol-notation', 'Audit Halloweenmath Math Cloud Symbol Notation',
    'Check math for pasted Unicode ☁, and spelled-out "halloweenmath math cloud symbol" / "halloweenmath math cloud", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Math Cloud Symbol Check', 'Spelled Halloweenmath Math Cloud Symbol Check', 'mathcloud Check'], runAuditHwmmathcloud317),
]);

export const methods = {};
