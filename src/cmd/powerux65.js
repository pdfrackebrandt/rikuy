// Power-user UI/UX wave 65 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Set Theory, Calculus & Real-Analysis Notation Ergonomics (src/ui/analysis65.js)
// 2. Cross-Reference & Unreferenced-Float Hygiene (src/ui/orphans65.js)
// 3. Academic Prose & Latin-Abbreviation Hygiene (src/ui/prose65.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertSetBuilderEdits, insertOrCycleBigOpEdits, openCalculusSetAudit } from '../ui/analysis65.js';
import { insertRefToNearestLabelEdits, insertListOfFiguresTablesEdits, openUnreferencedFloatsAudit } from '../ui/orphans65.js';
import { normalizeLatinAbbreviationsEdits, cycleProseEmphasisEdits, openAcademicProseAudit } from '../ui/prose65.js';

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


// ---- 1. Set Theory, Calculus & Real-Analysis Notation -----------------------------------------

function runSetBuilder(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertSetBuilderEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, res.edits, 'insert-set-builder-notation-scaffold', null, res.sel);
  toast(app, 'Inserted set-builder notation' + (res.fromSelection ? ' with the selection as its predicate' : '') + (res.inMath ? '.' : ' (in $...$).'));
  return true;
}

function runBigOp(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertOrCycleBigOpEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.action === 'cycle') {
    commitEdits(app, ctx.cur, res.edits, 'insert-or-cycle-sum-prod-int-lim', res.caret);
    toast(app, 'Big operator \\' + res.from + ' -> \\' + res.to + '.');
    return true;
  }
  commitEdits(app, ctx.cur, res.edits, 'insert-or-cycle-sum-prod-int-lim', null, res.sel);
  toast(app, 'Inserted \\sum_{i=1}^{N}' + (res.fromSelection ? ' with the selection as its summand' : '') + (res.inMath ? '.' : ' (in $...$).'));
  return true;
}

function runAuditCalculus(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openCalculusSetAudit(app, ctx ? ctx.f : null);
}

// ---- 2. Cross-Reference & Unreferenced-Float Hygiene ------------------------------------------

function runNearestRef(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertRefToNearestLabelEdits(app, ctx.f, ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'No \\label{...} found before the caret.'); return false; }
  commitEdits(app, ctx.cur, res.edits, 'insert-ref-to-nearest-preceding-label', res.caret);
  toast(app, 'Inserted \\' + res.cmd + '{' + res.key + '}' + (res.fromSelection ? ' for the selected key.' : ' (nearest preceding label).'));
  return true;
}

function runListsOfFloats(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertListOfFiguresTablesEdits(app, ctx.f, ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, '\\listoffigures and \\listoftables are already present.'); return true; }
  commitEdits(app, ctx.cur, res.edits, 'insert-list-of-figures-and-tables', res.caret);
  toast(app, 'Inserted ' + res.add.map((n) => '\\' + n).join(' and ') + (res.skipped.length ? ' (' + res.skipped.map((n) => '\\' + n).join(', ') + ' already present).' : '.'));
  return true;
}

function runAuditUnreferenced(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openUnreferencedFloatsAudit(app, ctx ? ctx.f : null);
}

// ---- 3. Academic Prose & Latin-Abbreviation Hygiene -------------------------------------------

const scopeWord = (res) => (res.scope === 'selection' ? 'the selection' : 'the paragraph');

function runLatinSpacing(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = normalizeLatinAbbreviationsEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!res.count) { toast(app, 'No Latin abbreviations to normalize in ' + scopeWord(res) + '.'); return true; }
  commitEdits(app, ctx.cur, res.edits, 'normalize-latin-abbreviations-spacing');
  toast(app, 'Normalized spacing of ' + res.count + ' Latin abbreviation' + (res.count === 1 ? '' : 's') + ' in ' + scopeWord(res) + '.');
  return true;
}

function runCycleEmphasis(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleProseEmphasisEdits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Select prose, or place the caret on a word or inside \\emph{...} / \\textbf{...}.'); return false; }
  commitEdits(app, ctx.cur, res.edits, 'cycle-prose-emphasis-at-caret', null, res.sel);
  toast(app, res.to === 'emph' ? 'Emphasized with \\emph{...}.' : res.to === 'textbf' ? 'Changed \\emph{...} to \\textbf{...}.' : 'Removed \\textbf{...}.');
  return true;
}

function runAuditProse(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx && !hasFiles(app)) { toast(app, OPEN_FIRST); return false; }
  return openAcademicProseAudit(app, ctx ? ctx.f : null);
}

// ---- Command Registry (Tell Me only; zero keyboard chords, zero default chrome) -----------------

register([
  {
    id: 'insert-set-builder-notation-scaffold',
    name: 'Insert Set-Builder Notation Scaffold',
    title: 'Insert \\left\\{ x \\in \\mathbb{R} \\;\\middle|\\; x > 0 \\right\\} at the caret (the selection becomes the predicate), wrapped in $...$ outside math mode',
    synonyms: ['Set builder notation', 'Set comprehension braces', 'Middle bar set'],
    when: hasFiles,
    run: (app, _args, at) => runSetBuilder(app, at),
  },
  {
    id: 'insert-or-cycle-sum-prod-int-lim',
    name: 'Insert or Cycle Sum / Prod / Int / Lim',
    title: 'Cycle the big operator at the caret (\\sum -> \\prod -> \\int -> \\lim -> \\sum), or insert \\sum_{i=1}^{N} x_i (the selection becomes the summand)',
    synonyms: ['Summation scaffold', 'Cycle big operator', 'Product integral limit cycle'],
    when: hasFiles,
    run: (app, _args, at) => runBigOp(app, at),
  },
  {
    id: 'audit-calculus-and-set-notation',
    name: 'Audit Calculus & Set Notation',
    title: 'Read-only audit of bare dx/dt/dy differentials after \\int, literal <= >= != in math, and bare log/exp/sin/cos/ln in math, with Jump buttons',
    synonyms: ['Differential spacing audit', 'Literal <= in math', 'Bare log sin in math'],
    when: hasFiles,
    run: (app, _args, at) => runAuditCalculus(app, at),
  },
  {
    id: 'insert-ref-to-nearest-preceding-label',
    name: 'Insert Reference to Nearest Preceding Label',
    title: 'Insert \\cref{key} (or \\eqref for eq: keys, else \\ref) for the nearest \\label before the caret, or for the selected label key',
    synonyms: ['Reference previous label', 'Nearest label reference', 'Cross-reference last label'],
    when: hasFiles,
    run: (app, _args, at) => runNearestRef(app, at),
  },
  {
    id: 'insert-list-of-figures-and-tables',
    name: 'Insert List of Figures & List of Tables',
    title: 'Insert \\listoffigures and \\listoftables at the caret, skipping whichever is already present',
    synonyms: ['Lists of floats', 'Add lof and lot', 'Figures and tables lists'],
    when: hasFiles,
    run: (app, _args, at) => runListsOfFloats(app, at),
  },
  {
    id: 'audit-unreferenced-floats-and-equations',
    name: 'Audit Unreferenced Floats & Equations',
    title: 'Read-only audit listing labeled figures, tables and numbered equations whose \\label is never referenced by \\ref, \\eqref, \\cref, \\Cref, \\autoref or \\pageref',
    synonyms: ['Orphan floats', 'Never referenced figures', 'Unused equation labels'],
    when: hasFiles,
    run: (app, _args, at) => runAuditUnreferenced(app, at),
  },
  {
    id: 'normalize-latin-abbreviations-spacing',
    name: 'Normalize Latin Abbreviation Spacing',
    title: 'Turn e.g. / i.e. / cf. / et al. followed by a word into e.g.\\  / i.e.\\  / cf.\\  / et~al.\\  in the selection or enclosing paragraph, skipping math and comments',
    synonyms: ['Fix e.g. spacing', 'Latin abbreviation control space', 'et al. tie'],
    when: hasFiles,
    run: (app, _args, at) => runLatinSpacing(app, at),
  },
  {
    id: 'cycle-prose-emphasis-at-caret',
    name: 'Cycle Prose Emphasis at Caret',
    title: 'Cycle the selected prose or word at the caret through plain text, \\emph{...} and \\textbf{...}',
    synonyms: ['Emphasis cycle word', 'Plain emph bold cycle', 'Toggle emphasis bold plain'],
    when: hasFiles,
    run: (app, _args, at) => runCycleEmphasis(app, at),
  },
  {
    id: 'audit-academic-prose-and-abbreviations',
    name: 'Audit Academic Prose & Abbreviations',
    title: 'Read-only audit of e.g./i.e./et al. without proper spacing, consecutive duplicated words, and draft placeholders (???, XX, [cite], [ref], TODO), with Jump buttons',
    synonyms: ['Draft placeholder audit', 'Doubled word check', 'Abbreviation spacing check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditProse(app, at),
  },
]);
