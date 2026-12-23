// Power-user UI/UX wave 89 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Loop arrow notation ergonomics (src/ui/looparrow89.js)
// 2. Paired arrow notation ergonomics (src/ui/paired89.js)
// 3. Multimap, bowtie & pitchfork notation ergonomics (src/ui/multimap89.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertLoopArrowEdits, cycleLoopArrowEdits, openLoopArrowAudit } from '../ui/looparrow89.js';
import { insertPairedArrowsEdits, cyclePairedArrowsEdits, openPairedArrowsAudit } from '../ui/paired89.js';
import { insertMultimapEdits, cycleMultimapEdits, openMultimapAudit } from '../ui/multimap89.js';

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



// ---- 1. Loop arrows -------------------------------------------------------------------------------

function runInsertLoopArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertLoopArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-loop-arrow', null, res.sel)) return false;
  toast(app, 'Inserted \\looparrowleft' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleLoopArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleLoopArrowEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a loop arrow such as \\looparrowleft or \\looparrowright.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-loop-arrow-at-caret', res.pos)) return false;
  toast(app, 'Loop arrow: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditLoopArrow(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openLoopArrowAudit(app, ctx.f);
}

// ---- 2. Paired arrows -----------------------------------------------------------------------------

function runInsertPairedArrows(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertPairedArrowsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-left-over-right-arrows', null, res.sel)) return false;
  toast(app, 'Inserted \\leftrightarrows' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclePairedArrows(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclePairedArrowsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a paired arrow such as \\leftrightarrows, \\leftleftarrows or \\rightrightarrows.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-paired-arrows-at-caret', res.pos)) return false;
  toast(app, 'Paired arrows: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditPairedArrows(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openPairedArrowsAudit(app, ctx.f);
}

// ---- 3. Multimap, bowtie & pitchfork --------------------------------------------------------------

function runInsertMultimap(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMultimapEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-multimap', null, res.sel)) return false;
  toast(app, 'Inserted \\multimap' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMultimap(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMultimapEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a multimap, bowtie or pitchfork symbol such as \\multimap, \\bowtie or \\pitchfork.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-multimap-bowtie-pitchfork-at-caret', res.pos)) return false;
  toast(app, 'Multimap / bowtie / pitchfork: ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMultimap(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMultimapAudit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-left-loop-arrow', 'Insert Left Loop Arrow',
    'Insert \\looparrowleft at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Left Loop Arrow Insert', 'Loop Arrow Insert', 'Looparrowleft Insert'], runInsertLoopArrow),
  cmd('cycle-loop-arrow-at-caret', 'Cycle Loop Arrow at Caret',
    'Cycle the loop arrow at the caret between \\looparrowleft and \\looparrowright (adds \\usepackage{amssymb} when needed)',
    ['Loop Arrow Cycle', 'Looparrowleft Looparrowright Cycle', 'Loop Arrow Direction Cycle'], runCycleLoopArrow),
  cmd('audit-loop-arrow-notation', 'Audit Loop Arrow Notation',
    'Check math for pasted Unicode \u21ab \u21ac, and spelled-out "looparrowleft" / "looparrowright" / "loop arrow", with Jump buttons (read-only)',
    ['Unicode Loop Arrow Check', 'Spelled Loop Arrow Check', 'Looparrowleft Check'], runAuditLoopArrow),
  cmd('insert-left-over-right-arrows', 'Insert Left Over Right Arrows',
    'Insert \\leftrightarrows at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Left Over Right Arrows Insert', 'Paired Arrows Insert', 'leftrightarrows Insert'], runInsertPairedArrows),
  cmd('cycle-paired-arrows-at-caret', 'Cycle Paired Arrows at Caret',
    'Cycle the paired arrows at the caret through \\leftrightarrows, \\leftleftarrows and \\rightrightarrows (adds \\usepackage{amssymb} when needed)',
    ['Paired Arrows Cycle', 'Leftleftarrows Rightrightarrows Cycle', 'Two Arrows Cycle'], runCyclePairedArrows),
  cmd('audit-paired-arrow-notation', 'Audit Paired Arrow Notation',
    'Check math for pasted Unicode \u21c6 \u21c7 \u21c9, and spelled-out "leftrightarrows" / "leftleftarrows" / "rightrightarrows" / "paired arrows", with Jump buttons (read-only)',
    ['Unicode Paired Arrows Check', 'Spelled Paired Arrows Check', 'leftrightarrows Check'], runAuditPairedArrows),
  cmd('insert-multimap', 'Insert Multimap',
    'Insert \\multimap at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Multimap Insert', 'Multimap Symbol Insert', 'Lollipop Relation Insert'], runInsertMultimap),
  cmd('cycle-multimap-bowtie-pitchfork-at-caret', 'Cycle Multimap / Bowtie / Pitchfork at Caret',
    'Cycle the multimap, bowtie or pitchfork symbol at the caret through \\multimap, \\bowtie and \\pitchfork (adds \\usepackage{amssymb} when needed)',
    ['Multimap Bowtie Pitchfork Cycle', 'Bowtie Pitchfork Cycle', 'Pitchfork Cycle'], runCycleMultimap),
  cmd('audit-multimap-bowtie-pitchfork-notation', 'Audit Multimap, Bowtie & Pitchfork Notation',
    'Check math for pasted Unicode \u22b8 \u22c8 \u22d4, and spelled-out "multimap" / "bowtie" / "pitchfork", with Jump buttons (read-only)',
    ['Unicode Multimap Check', 'Spelled Bowtie Check', 'Pitchfork Check'], runAuditMultimap),
]);

export const methods = {};
