// Power-user UI/UX wave 216 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym dingbat euro symbol notation ergonomics (src/ui/eurdig216.js)
// 2. marvosym male symbol notation ergonomics (src/ui/malecaps216.js)
// 3. marvosym female symbol notation ergonomics (src/ui/femalecaps216.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertEurdig216Edits, cycleEurdig216Edits, openEurdig216Audit } from '../ui/eurdig216.js';
import { insertMalecaps216Edits, cycleMalecaps216Edits, openMalecaps216Audit } from '../ui/malecaps216.js';
import { insertFemalecaps216Edits, cycleFemalecaps216Edits, openFemalecaps216Audit } from '../ui/femalecaps216.js';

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
















// ---- 1. Marvosym Dingbat Euro Symbol --------------------

function runInsertEurdig216(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertEurdig216Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-dingbat-euro-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\EurDig' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleEurdig216(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleEurdig216Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym dingbat euro symbol such as \\EurDig or \\EURdig.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-dingbat-euro-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Dingbat Euro Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditEurdig216(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openEurdig216Audit(app, ctx.f);
}


// ---- 2. Marvosym MALE Symbol --------------------

function runInsertMalecaps216(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMalecaps216Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-male-caps-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MALE' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMalecaps216(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMalecaps216Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym male symbol such as \\MALE or \\Male.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-male-caps-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym MALE Symbol: ' + res.from + ' ♂ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMalecaps216(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMalecaps216Audit(app, ctx.f);
}


// ---- 3. Marvosym FEMALE Symbol --------------------

function runInsertFemalecaps216(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertFemalecaps216Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-female-caps-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\FEMALE' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleFemalecaps216(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleFemalecaps216Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym female symbol such as \\FEMALE or \\Female.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-female-caps-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym FEMALE Symbol: ' + res.from + ' ♀ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditFemalecaps216(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openFemalecaps216Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-dingbat-euro-symbol', 'Insert Marvosym Dingbat Euro Symbol',
    'Insert \\EurDig at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['EurDig Insert', 'Marvosym Dingbat Euro Symbol Insert', 'EurDig Insert'], runInsertEurdig216),
  cmd('cycle-marvosym-dingbat-euro-symbol-at-caret', 'Cycle Marvosym Dingbat Euro Symbol at Caret',
    'Cycle the marvosym dingbat euro symbol at the caret between \\EurDig and \\EURdig (adds \\usepackage{amssymb} when needed)',
    ['EurDig EURdig Cycle', 'Marvosym Dingbat Euro Symbol Cycle', 'EurDig Cycle'], runCycleEurdig216),
  cmd('audit-marvosym-dingbat-euro-symbol-notation', 'Audit Marvosym Dingbat Euro Symbol Notation',
    'Check math for pasted Unicode €, and spelled-out "marvosym dingbat euro symbol" / "marvosym dingbat euro", with Jump buttons (read-only)',
    ['Unicode Marvosym Dingbat Euro Symbol Check', 'Spelled Marvosym Dingbat Euro Symbol Check', 'EurDig Check'], runAuditEurdig216),
  cmd('insert-marvosym-male-caps-symbol', 'Insert Marvosym MALE Symbol',
    'Insert \\MALE at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MALE Insert', 'Marvosym MALE Symbol Insert', 'MALE Insert'], runInsertMalecaps216),
  cmd('cycle-marvosym-male-caps-symbol-at-caret', 'Cycle Marvosym MALE Symbol at Caret',
    'Cycle the marvosym MALE symbol at the caret between \\MALE and \\Male (adds \\usepackage{amssymb} when needed)',
    ['MALE Male Cycle', 'Marvosym MALE Symbol Cycle', 'MALE Cycle'], runCycleMalecaps216),
  cmd('audit-marvosym-male-caps-symbol-notation', 'Audit Marvosym MALE Symbol Notation',
    'Check math for pasted Unicode ♂, and spelled-out "marvosym MALE symbol" / "marvosym MALE", with Jump buttons (read-only)',
    ['Unicode Marvosym MALE Symbol Check', 'Spelled Marvosym MALE Symbol Check', 'MALE Check'], runAuditMalecaps216),
  cmd('insert-marvosym-female-caps-symbol', 'Insert Marvosym FEMALE Symbol',
    'Insert \\FEMALE at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['FEMALE Insert', 'Marvosym FEMALE Symbol Insert', 'FEMALE Insert'], runInsertFemalecaps216),
  cmd('cycle-marvosym-female-caps-symbol-at-caret', 'Cycle Marvosym FEMALE Symbol at Caret',
    'Cycle the marvosym FEMALE symbol at the caret between \\FEMALE and \\Female (adds \\usepackage{amssymb} when needed)',
    ['FEMALE Female Cycle', 'Marvosym FEMALE Symbol Cycle', 'FEMALE Cycle'], runCycleFemalecaps216),
  cmd('audit-marvosym-female-caps-symbol-notation', 'Audit Marvosym FEMALE Symbol Notation',
    'Check math for pasted Unicode ♀, and spelled-out "marvosym FEMALE symbol" / "marvosym FEMALE", with Jump buttons (read-only)',
    ['Unicode Marvosym FEMALE Symbol Check', 'Spelled Marvosym FEMALE Symbol Check', 'FEMALE Check'], runAuditFemalecaps216),
]);

export const methods = {};
