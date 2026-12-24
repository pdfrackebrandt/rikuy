// Power-user UI/UX wave 170 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. line load symbol notation ergonomics (src/ui/lineload170.js)
// 2. serial port symbol notation ergonomics (src/ui/serialport170.js)
// 3. parallel port symbol notation ergonomics (src/ui/parallelport170.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLineload170Edits, cycleLineload170Edits, openLineload170Audit } from '../ui/lineload170.js';
import { insertSerialport170Edits, cycleSerialport170Edits, openSerialport170Audit } from '../ui/serialport170.js';
import { insertParallelport170Edits, cycleParallelport170Edits, openParallelport170Audit } from '../ui/parallelport170.js';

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
















// ---- 1. Line Load Symbol --------------------

function runInsertLineload170(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLineload170Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-line-load-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Lineload' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLineload170(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLineload170Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a line load symbol such as \\Lineload or \\Estatically.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-line-load-symbol-at-caret', res.pos)) return false;
  toast(app, 'Line Load Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLineload170(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLineload170Audit(app, ctx.f);
}


// ---- 2. Serial Port Symbol --------------------

function runInsertSerialport170(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSerialport170Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-serial-port-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\SerialPort' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleSerialport170(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleSerialport170Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a serial port symbol such as \\SerialPort or \\SerialInterface.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-serial-port-symbol-at-caret', res.pos)) return false;
  toast(app, 'Serial Port Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditSerialport170(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openSerialport170Audit(app, ctx.f);
}


// ---- 3. Parallel Port Symbol --------------------

function runInsertParallelport170(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertParallelport170Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-parallel-port-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\ParallelPort' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleParallelport170(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleParallelport170Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on an parallel port symbol such as \\ParallelPort or \\SerialPort.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-parallel-port-symbol-at-caret', res.pos)) return false;
  toast(app, 'Parallel Port Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditParallelport170(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openParallelport170Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-line-load-symbol', 'Insert Line Load Symbol',
    'Insert \\Lineload at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Lineload Insert', 'Line Load Symbol Insert', 'Lineload Insert'], runInsertLineload170),
  cmd('cycle-line-load-symbol-at-caret', 'Cycle Line Load Symbol at Caret',
    'Cycle the line load symbol at the caret between \\Lineload and \\Estatically (adds \\usepackage{amssymb} when needed)',
    ['Lineload Estatically Cycle', 'Line Load Symbol Cycle', 'Lineload Cycle'], runCycleLineload170),
  cmd('audit-line-load-symbol-notation', 'Audit Line Load Symbol Notation',
    'Check math for pasted Unicode ⚡, and spelled-out "line load symbol" / "line load", with Jump buttons (read-only)',
    ['Unicode Line Load Symbol Check', 'Spelled Line Load Symbol Check', 'Lineload Check'], runAuditLineload170),
  cmd('insert-serial-port-symbol', 'Insert Serial Port Symbol',
    'Insert \\SerialPort at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['SerialPort Insert', 'Serial Port Symbol Insert', 'SerialPort Insert'], runInsertSerialport170),
  cmd('cycle-serial-port-symbol-at-caret', 'Cycle Serial Port Symbol at Caret',
    'Cycle the serial port symbol at the caret between \\SerialPort and \\SerialInterface (adds \\usepackage{amssymb} when needed)',
    ['SerialPort SerialInterface Cycle', 'Serial Port Symbol Cycle', 'SerialPort Cycle'], runCycleSerialport170),
  cmd('audit-serial-port-symbol-notation', 'Audit Serial Port Symbol Notation',
    'Check math for pasted Unicode ⎕, and spelled-out "serial port symbol" / "serial port", with Jump buttons (read-only)',
    ['Unicode Serial Port Symbol Check', 'Spelled Serial Port Symbol Check', 'SerialPort Check'], runAuditSerialport170),
  cmd('insert-parallel-port-symbol', 'Insert Parallel Port Symbol',
    'Insert \\ParallelPort at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['ParallelPort Insert', 'Parallel Port Symbol Insert', 'ParallelPort Insert'], runInsertParallelport170),
  cmd('cycle-parallel-port-symbol-at-caret', 'Cycle Parallel Port Symbol at Caret',
    'Cycle the parallel port symbol at the caret between \\ParallelPort and \\SerialPort (adds \\usepackage{amssymb} when needed)',
    ['ParallelPort SerialPort Cycle', 'Parallel Port Symbol Cycle', 'ParallelPort Cycle'], runCycleParallelport170),
  cmd('audit-parallel-port-symbol-notation', 'Audit Parallel Port Symbol Notation',
    'Check math for pasted Unicode ⎔, and spelled-out "parallel port symbol" / "parallel port", with Jump buttons (read-only)',
    ['Unicode Parallel Port Symbol Check', 'Spelled Parallel Port Symbol Check', 'ParallelPort Check'], runAuditParallelport170),
]);

export const methods = {};
