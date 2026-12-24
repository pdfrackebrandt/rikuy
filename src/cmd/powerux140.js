// Power-user UI/UX wave 140 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Two notes symbol notation ergonomics (src/ui/twonotes140.js)
// 2. Biohazard symbol notation ergonomics (src/ui/biohazard140.js)
// 3. Yin yang symbol notation ergonomics (src/ui/yinyang140.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTwonotes140Edits, cycleTwonotes140Edits, openTwonotes140Audit } from '../ui/twonotes140.js';
import { insertBiohazard140Edits, cycleBiohazard140Edits, openBiohazard140Audit } from '../ui/biohazard140.js';
import { insertYinyang140Edits, cycleYinyang140Edits, openYinyang140Audit } from '../ui/yinyang140.js';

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
















// ---- 1. Two Notes Symbol --------------------

function runInsertTwonotes140(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTwonotes140Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-two-notes-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\twonotes' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTwonotes140(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTwonotes140Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a two notes symbol such as \\twonotes or \\eighthnote.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-two-notes-symbol-at-caret', res.pos)) return false;
  toast(app, 'Two Notes Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTwonotes140(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTwonotes140Audit(app, ctx.f);
}


// ---- 2. Biohazard Symbol --------------------

function runInsertBiohazard140(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBiohazard140Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-biohazard-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\Biohazard' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBiohazard140(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBiohazard140Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a biohazard symbol such as \\Biohazard or \\Radioactivity.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-biohazard-symbol-at-caret', res.pos)) return false;
  toast(app, 'Biohazard Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBiohazard140(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBiohazard140Audit(app, ctx.f);
}


// ---- 3. Yin Yang Symbol --------------------

function runInsertYinyang140(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertYinyang140Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-yin-yang-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\YinYang' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleYinyang140(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleYinyang140Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a yin yang symbol such as \\YinYang or \\Yingyang.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-yin-yang-symbol-at-caret', res.pos)) return false;
  toast(app, 'Yin Yang Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditYinyang140(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openYinyang140Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-two-notes-symbol', 'Insert Two Notes Symbol',
    'Insert \\twonotes at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Twonotes Insert', 'Two Notes Symbol Insert', 'Beamed Notes Insert'], runInsertTwonotes140),
  cmd('cycle-two-notes-symbol-at-caret', 'Cycle Two Notes Symbol at Caret',
    'Cycle the two notes symbol at the caret between \\twonotes and \\eighthnote (adds \\usepackage{amssymb} when needed)',
    ['Twonotes Eighthnote Cycle', 'Two Notes Symbol Cycle', 'Beamed Notes Cycle'], runCycleTwonotes140),
  cmd('audit-two-notes-symbol-notation', 'Audit Two Notes Symbol Notation',
    'Check math for pasted Unicode ♫, and spelled-out "two notes symbol" / "beamed notes" / "twonotes", with Jump buttons (read-only)',
    ['Unicode Two Notes Symbol Check', 'Spelled Two Notes Symbol Check', 'Twonotes Check'], runAuditTwonotes140),
  cmd('insert-biohazard-symbol', 'Insert Biohazard Symbol',
    'Insert \\Biohazard at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Biohazard Insert', 'Biohazard Symbol Insert', 'Biohazard Sign Insert'], runInsertBiohazard140),
  cmd('cycle-biohazard-symbol-at-caret', 'Cycle Biohazard Symbol at Caret',
    'Cycle the biohazard symbol at the caret between \\Biohazard and \\Radioactivity (adds \\usepackage{amssymb} when needed)',
    ['Biohazard Radioactivity Cycle', 'Biohazard Symbol Cycle', 'Biohazard Sign Cycle'], runCycleBiohazard140),
  cmd('audit-biohazard-symbol-notation', 'Audit Biohazard Symbol Notation',
    'Check math for pasted Unicode ☣, and spelled-out "biohazard symbol" / "biohazard sign" / "biohazard" / "Biohazard", with Jump buttons (read-only)',
    ['Unicode Biohazard Symbol Check', 'Spelled Biohazard Symbol Check', 'Biohazard Check'], runAuditBiohazard140),
  cmd('insert-yin-yang-symbol', 'Insert Yin Yang Symbol',
    'Insert \\YinYang at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['YinYang Insert', 'Yin Yang Symbol Insert', 'Yin Yang Insert'], runInsertYinyang140),
  cmd('cycle-yin-yang-symbol-at-caret', 'Cycle Yin Yang Symbol at Caret',
    'Cycle the yin yang symbol at the caret between \\YinYang and \\Yingyang (adds \\usepackage{amssymb} when needed)',
    ['YinYang Yingyang Cycle', 'Yin Yang Symbol Cycle', 'Yin Yang Cycle'], runCycleYinyang140),
  cmd('audit-yin-yang-symbol-notation', 'Audit Yin Yang Symbol Notation',
    'Check math for pasted Unicode ☯, and spelled-out "yin yang symbol" / "yin yang" / "yinyang" / "YinYang", with Jump buttons (read-only)',
    ['Unicode Yin Yang Symbol Check', 'Spelled Yin Yang Symbol Check', 'YinYang Check'], runAuditYinyang140),
]);

export const methods = {};
