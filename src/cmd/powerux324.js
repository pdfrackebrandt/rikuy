// Power-user UI/UX wave 324 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. keystroke numlock symbol notation ergonomics (src/ui/keynumlock324.js)
// 2. keystroke uarrow symbol notation ergonomics (src/ui/keyuarrow324.js)
// 3. keystroke darrow symbol notation ergonomics (src/ui/keydarrow324.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertkeynumlock324Edits, cyclekeynumlock324Edits, openkeynumlock324Audit } from '../ui/keynumlock324.js';
import { insertkeyuarrow324Edits, cyclekeyuarrow324Edits, openkeyuarrow324Audit } from '../ui/keyuarrow324.js';
import { insertKeydarrow324Edits, cycleKeydarrow324Edits, openKeydarrow324Audit } from '../ui/keydarrow324.js';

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
















// ---- 1. Keystroke NumLock Symbol --------------------

function runInsertkeynumlock324(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeynumlock324Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-numlock-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\NumLock' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeynumlock324(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeynumlock324Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke numlock symbol such as \\NumLock or \\Scroll.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-numlock-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke NumLock Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeynumlock324(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeynumlock324Audit(app, ctx.f);
}


// ---- 2. Keystroke UArrow Symbol --------------------

function runInsertkeyuarrow324(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeyuarrow324Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-uarrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\UArrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeyuarrow324(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeyuarrow324Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke uarrow symbol such as \\UArrow or \\DArrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-uarrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke UArrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeyuarrow324(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeyuarrow324Audit(app, ctx.f);
}


// ---- 3. Keystroke DArrow Symbol --------------------

function runInsertKeydarrow324(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertKeydarrow324Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-darrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\DArrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleKeydarrow324(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleKeydarrow324Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke darrow symbol such as \\DArrow or \\UArrow.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-darrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke DArrow Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditKeydarrow324(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openKeydarrow324Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-keystroke-numlock-symbol', 'Insert Keystroke NumLock Symbol',
    'Insert \\NumLock at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['NumLock Insert', 'Keystroke NumLock Symbol Insert', 'NumLock Insert'], runInsertkeynumlock324),
  cmd('cycle-keystroke-numlock-symbol-at-caret', 'Cycle Keystroke NumLock Symbol at Caret',
    'Cycle the keystroke numlock symbol at the caret between \\NumLock and \\Scroll (adds \\usepackage{amssymb} when needed)',
    ['NumLock Scroll Cycle', 'Keystroke NumLock Symbol Cycle', 'NumLock Cycle'], runCyclekeynumlock324),
  cmd('audit-keystroke-numlock-symbol-notation', 'Audit Keystroke NumLock Symbol Notation',
    'Check math for pasted Unicode ⇭, and spelled-out "keystroke numlock symbol" / "keystroke numlock", with Jump buttons (read-only)',
    ['Unicode Keystroke NumLock Symbol Check', 'Spelled Keystroke NumLock Symbol Check', 'NumLock Check'], runAuditkeynumlock324),
  cmd('insert-keystroke-uarrow-symbol', 'Insert Keystroke UArrow Symbol',
    'Insert \\UArrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['UArrow Insert', 'Keystroke UArrow Symbol Insert', 'UArrow Insert'], runInsertkeyuarrow324),
  cmd('cycle-keystroke-uarrow-symbol-at-caret', 'Cycle Keystroke UArrow Symbol at Caret',
    'Cycle the keystroke uarrow symbol at the caret between \\UArrow and \\DArrow (adds \\usepackage{amssymb} when needed)',
    ['UArrow DArrow Cycle', 'Keystroke UArrow Symbol Cycle', 'UArrow Cycle'], runCyclekeyuarrow324),
  cmd('audit-keystroke-uarrow-symbol-notation', 'Audit Keystroke UArrow Symbol Notation',
    'Check math for pasted Unicode ↑, and spelled-out "keystroke uarrow symbol" / "keystroke uarrow", with Jump buttons (read-only)',
    ['Unicode Keystroke UArrow Symbol Check', 'Spelled Keystroke UArrow Symbol Check', 'UArrow Check'], runAuditkeyuarrow324),
  cmd('insert-keystroke-darrow-symbol', 'Insert Keystroke DArrow Symbol',
    'Insert \\DArrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['DArrow Insert', 'Keystroke DArrow Symbol Insert', 'DArrow Insert'], runInsertKeydarrow324),
  cmd('cycle-keystroke-darrow-symbol-at-caret', 'Cycle Keystroke DArrow Symbol at Caret',
    'Cycle the keystroke darrow symbol at the caret between \\DArrow and \\UArrow (adds \\usepackage{amssymb} when needed)',
    ['DArrow UArrow Cycle', 'Keystroke DArrow Symbol Cycle', 'DArrow Cycle'], runCycleKeydarrow324),
  cmd('audit-keystroke-darrow-symbol-notation', 'Audit Keystroke DArrow Symbol Notation',
    'Check math for pasted Unicode ↓, and spelled-out "keystroke darrow symbol" / "keystroke darrow", with Jump buttons (read-only)',
    ['Unicode Keystroke DArrow Symbol Check', 'Spelled Keystroke DArrow Symbol Check', 'DArrow Check'], runAuditKeydarrow324),
]);

export const methods = {};
