// Power-user UI/UX wave 103 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Between relation notation ergonomics (src/ui/between103.js)
// 2. Geometrically equal (doteqdot) relation notation ergonomics (src/ui/doteqdot103.js)
// 3. Backwards prime symbol notation ergonomics (src/ui/backprime103.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertBetween103Edits, cycleBetween103Edits, openBetween103Audit } from '../ui/between103.js';
import { insertDoteqdot103Edits, cycleDoteqdot103Edits, openDoteqdot103Audit } from '../ui/doteqdot103.js';
import { insertBackprime103Edits, cycleBackprime103Edits, openBackprime103Audit } from '../ui/backprime103.js';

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

function inserter(fn, id, sym) {
  return (app, at) => {
    const ctx = ctxOf(app, at);
    if (!ctx) { toast(app, OPEN_FIRST); return false; }
    const res = fn(ctx.src, ctx.cur.a, ctx.cur.b);
    if (!commitEdits(app, ctx.cur, res.edits, id, null, res.sel)) return false;
    toast(app, 'Inserted ' + sym + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
    return true;
  };
}

function cycler(fn, id, label, hint) {
  return (app, at) => {
    const ctx = ctxOf(app, at);
    if (!ctx) { toast(app, OPEN_FIRST); return false; }
    const res = fn(ctx.src, ctx.cur.a, ctx.cur.b);
    if (res.error) { toast(app, hint); return false; }
    if (!commitEdits(app, ctx.cur, res.edits, id, res.pos)) return false;
    toast(app, label + ': ' + res.from + ' \u2192 ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
    return true;
  };
}

function auditor(fn) {
  return (app, at) => {
    const ctx = ctxOf(app, at);
    if (!ctx) { toast(app, OPEN_FIRST); return false; }
    return fn(app, ctx.f);
  };
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-between-relation', 'Insert Between Relation',
    'Insert \\between at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Between Relation Insert', 'Between Symbol Insert', 'Betweenness Insert'],
    inserter(insertBetween103Edits, 'insert-between-relation', '\\between')),
  cmd('cycle-between-relation-at-caret', 'Cycle Between Relation at Caret',
    'Cycle the relation at the caret between \\between and \\mid (adds \\usepackage{amssymb} when needed)',
    ['Between Relation Cycle', 'Between Mid Cycle', 'Betweenness Cycle'],
    cycler(cycleBetween103Edits, 'cycle-between-relation-at-caret', 'Between Relation', 'Place the caret on a between relation such as \\between or \\mid.')),
  cmd('audit-between-relation-notation', 'Audit Between Relation Notation',
    'Check math for pasted Unicode \u226C, and spelled-out "between", with Jump buttons (read-only)',
    ['Unicode Between Check', 'Spelled Between Check', 'Between Notation Check'],
    auditor(openBetween103Audit)),
  cmd('insert-doteqdot-relation', 'Insert Geometrically Equal Relation',
    'Insert \\doteqdot at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Geometrically Equal Insert', 'Doteqdot Insert', 'Even Dots Equal Insert'],
    inserter(insertDoteqdot103Edits, 'insert-doteqdot-relation', '\\doteqdot')),
  cmd('cycle-doteqdot-relation-at-caret', 'Cycle Geometrically Equal Relation at Caret',
    'Cycle the geometrically equal relation at the caret through \\doteqdot (or its alias \\Doteq) and \\doteq (adds \\usepackage{amssymb} when needed)',
    ['Geometrically Equal Cycle', 'Doteqdot Doteq Cycle', 'Doteqdot Cycle'],
    cycler(cycleDoteqdot103Edits, 'cycle-doteqdot-relation-at-caret', 'Geometrically Equal', 'Place the caret on a geometrically equal relation such as \\doteqdot, \\Doteq, or \\doteq.')),
  cmd('audit-doteqdot-relation-notation', 'Audit Geometrically Equal Relation Notation',
    'Check math for pasted Unicode \u2251, and spelled-out "doteqdot" / "doteqdoteq", with Jump buttons (read-only)',
    ['Unicode Geometrically Equal Check', 'Spelled Doteqdot Check', 'Doteqdoteq Notation Check'],
    auditor(openDoteqdot103Audit)),
  cmd('insert-backprime-symbol', 'Insert Backwards Prime Symbol',
    'Insert \\backprime at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Backwards Prime Insert', 'Backprime Insert', 'Reverse Prime Insert'],
    inserter(insertBackprime103Edits, 'insert-backprime-symbol', '\\backprime')),
  cmd('cycle-backprime-symbol-at-caret', 'Cycle Backwards Prime Symbol at Caret',
    'Cycle the prime symbol at the caret between \\backprime and \\prime (adds \\usepackage{amssymb} when needed)',
    ['Backwards Prime Cycle', 'Backprime Prime Cycle', 'Reverse Prime Cycle'],
    cycler(cycleBackprime103Edits, 'cycle-backprime-symbol-at-caret', 'Backwards Prime', 'Place the caret on a prime symbol such as \\backprime or \\prime.')),
  cmd('audit-backprime-symbol-notation', 'Audit Backwards Prime Symbol Notation',
    'Check math for pasted Unicode \u2035, and spelled-out "backprime" / "back prime" / "reverse prime", with Jump buttons (read-only)',
    ['Unicode Backwards Prime Check', 'Spelled Backprime Check', 'Reverse Prime Notation Check'],
    auditor(openBackprime103Audit)),
]);

export const methods = {};
