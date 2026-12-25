// Power-user UI/UX wave 316 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. halloweenmath pumpkin symbol notation ergonomics (src/ui/hwmpumpkin316.js)
// 2. halloweenmath skull symbol notation ergonomics (src/ui/hwmskull316.js)
// 3. halloweenmath math ghost symbol notation ergonomics (src/ui/hwmmathghost316.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { inserthwmpumpkin316Edits, cyclehwmpumpkin316Edits, openhwmpumpkin316Audit } from '../ui/hwmpumpkin316.js';
import { inserthwmskull316Edits, cyclehwmskull316Edits, openhwmskull316Audit } from '../ui/hwmskull316.js';
import { insertHwmmathghost316Edits, cycleHwmmathghost316Edits, openHwmmathghost316Audit } from '../ui/hwmmathghost316.js';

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
















// ---- 1. Halloweenmath Pumpkin Symbol --------------------

function runInserthwmpumpkin316(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmpumpkin316Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-pumpkin-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\pumpkin' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmpumpkin316(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmpumpkin316Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath pumpkin symbol such as \\pumpkin or \\skull.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-pumpkin-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Pumpkin Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmpumpkin316(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmpumpkin316Audit(app, ctx.f);
}


// ---- 2. Halloweenmath Skull Symbol --------------------

function runInserthwmskull316(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = inserthwmskull316Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-skull-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\skull' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclehwmskull316(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclehwmskull316Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath skull symbol such as \\skull or \\pumpkin.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-skull-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Skull Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAudithwmskull316(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openhwmskull316Audit(app, ctx.f);
}


// ---- 3. Halloweenmath Math Ghost Symbol --------------------

function runInsertHwmmathghost316(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertHwmmathghost316Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-halloweenmath-math-ghost-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mathghost' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleHwmmathghost316(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleHwmmathghost316Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a halloweenmath math ghost symbol such as \\mathghost or \\mathbat.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-halloweenmath-math-ghost-symbol-at-caret', res.pos)) return false;
  toast(app, 'Halloweenmath Math Ghost Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditHwmmathghost316(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openHwmmathghost316Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-halloweenmath-pumpkin-symbol', 'Insert Halloweenmath Pumpkin Symbol',
    'Insert \\pumpkin at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['pumpkin Insert', 'Halloweenmath Pumpkin Symbol Insert', 'pumpkin Insert'], runInserthwmpumpkin316),
  cmd('cycle-halloweenmath-pumpkin-symbol-at-caret', 'Cycle Halloweenmath Pumpkin Symbol at Caret',
    'Cycle the halloweenmath pumpkin symbol at the caret between \\pumpkin and \\skull (adds \\usepackage{amssymb} when needed)',
    ['pumpkin skull Cycle', 'Halloweenmath Pumpkin Symbol Cycle', 'pumpkin Cycle'], runCyclehwmpumpkin316),
  cmd('audit-halloweenmath-pumpkin-symbol-notation', 'Audit Halloweenmath Pumpkin Symbol Notation',
    'Check math for pasted Unicode 🎃, and spelled-out "halloweenmath pumpkin symbol" / "halloweenmath pumpkin", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Pumpkin Symbol Check', 'Spelled Halloweenmath Pumpkin Symbol Check', 'pumpkin Check'], runAudithwmpumpkin316),
  cmd('insert-halloweenmath-skull-symbol', 'Insert Halloweenmath Skull Symbol',
    'Insert \\skull at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['skull Insert', 'Halloweenmath Skull Symbol Insert', 'skull Insert'], runInserthwmskull316),
  cmd('cycle-halloweenmath-skull-symbol-at-caret', 'Cycle Halloweenmath Skull Symbol at Caret',
    'Cycle the halloweenmath skull symbol at the caret between \\skull and \\pumpkin (adds \\usepackage{amssymb} when needed)',
    ['skull pumpkin Cycle', 'Halloweenmath Skull Symbol Cycle', 'skull Cycle'], runCyclehwmskull316),
  cmd('audit-halloweenmath-skull-symbol-notation', 'Audit Halloweenmath Skull Symbol Notation',
    'Check math for pasted Unicode 💀, and spelled-out "halloweenmath skull symbol" / "halloweenmath skull", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Skull Symbol Check', 'Spelled Halloweenmath Skull Symbol Check', 'skull Check'], runAudithwmskull316),
  cmd('insert-halloweenmath-math-ghost-symbol', 'Insert Halloweenmath Math Ghost Symbol',
    'Insert \\mathghost at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mathghost Insert', 'Halloweenmath Math Ghost Symbol Insert', 'mathghost Insert'], runInsertHwmmathghost316),
  cmd('cycle-halloweenmath-math-ghost-symbol-at-caret', 'Cycle Halloweenmath Math Ghost Symbol at Caret',
    'Cycle the halloweenmath math ghost symbol at the caret between \\mathghost and \\mathbat (adds \\usepackage{amssymb} when needed)',
    ['mathghost mathbat Cycle', 'Halloweenmath Math Ghost Symbol Cycle', 'mathghost Cycle'], runCycleHwmmathghost316),
  cmd('audit-halloweenmath-math-ghost-symbol-notation', 'Audit Halloweenmath Math Ghost Symbol Notation',
    'Check math for pasted Unicode 👻, and spelled-out "halloweenmath math ghost symbol" / "halloweenmath math ghost", with Jump buttons (read-only)',
    ['Unicode Halloweenmath Math Ghost Symbol Check', 'Spelled Halloweenmath Math Ghost Symbol Check', 'mathghost Check'], runAuditHwmmathghost316),
]);

export const methods = {};
