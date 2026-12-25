// Power-user UI/UX wave 322 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. keystroke prtsc symbol notation ergonomics (src/ui/keyprtsc322.js)
// 2. keystroke scroll symbol notation ergonomics (src/ui/keyscroll322.js)
// 3. keystroke break symbol notation ergonomics (src/ui/keybreak322.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertkeyprtsc322Edits, cyclekeyprtsc322Edits, openkeyprtsc322Audit } from '../ui/keyprtsc322.js';
import { insertkeyscroll322Edits, cyclekeyscroll322Edits, openkeyscroll322Audit } from '../ui/keyscroll322.js';
import { insertKeybreak322Edits, cycleKeybreak322Edits, openKeybreak322Audit } from '../ui/keybreak322.js';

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
















// ---- 1. Keystroke PrtSc Symbol --------------------

function runInsertkeyprtsc322(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeyprtsc322Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-prtsc-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\PrtSc' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeyprtsc322(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeyprtsc322Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke prtsc symbol such as \\PrtSc or \\Scroll.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-prtsc-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke PrtSc Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeyprtsc322(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeyprtsc322Audit(app, ctx.f);
}


// ---- 2. Keystroke Scroll Symbol --------------------

function runInsertkeyscroll322(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertkeyscroll322Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-scroll-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Scroll' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclekeyscroll322(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclekeyscroll322Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke scroll symbol such as \\Scroll or \\Break.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-scroll-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke Scroll Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditkeyscroll322(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openkeyscroll322Audit(app, ctx.f);
}


// ---- 3. Keystroke Break Symbol --------------------

function runInsertKeybreak322(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertKeybreak322Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-keystroke-break-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Break' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleKeybreak322(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleKeybreak322Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a keystroke break symbol such as \\Break or \\Scroll.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-keystroke-break-symbol-at-caret', res.pos)) return false;
  toast(app, 'Keystroke Break Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditKeybreak322(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openKeybreak322Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-keystroke-prtsc-symbol', 'Insert Keystroke PrtSc Symbol',
    'Insert \\PrtSc at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['PrtSc Insert', 'Keystroke PrtSc Symbol Insert', 'PrtSc Insert'], runInsertkeyprtsc322),
  cmd('cycle-keystroke-prtsc-symbol-at-caret', 'Cycle Keystroke PrtSc Symbol at Caret',
    'Cycle the keystroke prtsc symbol at the caret between \\PrtSc and \\Scroll (adds \\usepackage{amssymb} when needed)',
    ['PrtSc Scroll Cycle', 'Keystroke PrtSc Symbol Cycle', 'PrtSc Cycle'], runCyclekeyprtsc322),
  cmd('audit-keystroke-prtsc-symbol-notation', 'Audit Keystroke PrtSc Symbol Notation',
    'Check math for pasted Unicode ⎙, and spelled-out "keystroke prtsc symbol" / "keystroke prtsc", with Jump buttons (read-only)',
    ['Unicode Keystroke PrtSc Symbol Check', 'Spelled Keystroke PrtSc Symbol Check', 'PrtSc Check'], runAuditkeyprtsc322),
  cmd('insert-keystroke-scroll-symbol', 'Insert Keystroke Scroll Symbol',
    'Insert \\Scroll at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Scroll Insert', 'Keystroke Scroll Symbol Insert', 'Scroll Insert'], runInsertkeyscroll322),
  cmd('cycle-keystroke-scroll-symbol-at-caret', 'Cycle Keystroke Scroll Symbol at Caret',
    'Cycle the keystroke scroll symbol at the caret between \\Scroll and \\Break (adds \\usepackage{amssymb} when needed)',
    ['Scroll Break Cycle', 'Keystroke Scroll Symbol Cycle', 'Scroll Cycle'], runCyclekeyscroll322),
  cmd('audit-keystroke-scroll-symbol-notation', 'Audit Keystroke Scroll Symbol Notation',
    'Check math for pasted Unicode ⇳, and spelled-out "keystroke scroll symbol" / "keystroke scroll", with Jump buttons (read-only)',
    ['Unicode Keystroke Scroll Symbol Check', 'Spelled Keystroke Scroll Symbol Check', 'Scroll Check'], runAuditkeyscroll322),
  cmd('insert-keystroke-break-symbol', 'Insert Keystroke Break Symbol',
    'Insert \\Break at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Break Insert', 'Keystroke Break Symbol Insert', 'Break Insert'], runInsertKeybreak322),
  cmd('cycle-keystroke-break-symbol-at-caret', 'Cycle Keystroke Break Symbol at Caret',
    'Cycle the keystroke break symbol at the caret between \\Break and \\Scroll (adds \\usepackage{amssymb} when needed)',
    ['Break Scroll Cycle', 'Keystroke Break Symbol Cycle', 'Break Cycle'], runCycleKeybreak322),
  cmd('audit-keystroke-break-symbol-notation', 'Audit Keystroke Break Symbol Notation',
    'Check math for pasted Unicode ⎆, and spelled-out "keystroke break symbol" / "keystroke break", with Jump buttons (read-only)',
    ['Unicode Keystroke Break Symbol Check', 'Spelled Keystroke Break Symbol Check', 'Break Check'], runAuditKeybreak322),
]);

export const methods = {};
