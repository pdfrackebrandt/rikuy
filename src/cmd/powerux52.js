// Power-user UI/UX wave 52 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. URLs, Mailto Links & hyperref Ergonomics (src/ui/linkergo.js):
//    - Wrap Bare URLs in \url{...}
//    - Wrap Email in \href{mailto:...}
//    - Audit URLs, \href & hyperref Links (read-only)
// 2. Typography Ties, Math Operators & Line-Break Hygiene (src/ui/typehygiene.js):
//    - Insert Non-Breaking Ties After Short Words (Fig.~, Eq.~, a~)
//    - Replace Bare Math Operators (sin -> \sin, log -> \log)
//    - Audit Manual Line Breaks (\\) & Typography Pitfalls (read-only)
// 3. Formal Models, Proofs & Notation Reference (src/ui/modelergo.js):
//    - Insert Assumption & Proposition Pair
//    - Insert Notation & Symbols Reference Grid
//    - Audit Math Packages & Custom Symbols (read-only)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import {
  wrapBareUrlsEdits,
  emailMailtoEdits,
  openLinksHyperrefAudit,
} from '../ui/linkergo.js';
import {
  tieShortWordsEdits,
  normalizeMathOperatorsEdits,
  openTypographyAudit,
} from '../ui/typehygiene.js';
import {
  insertAssumptionPropositionEdits,
  insertNotationGridEdits,
  openMathMacrosAudit,
} from '../ui/modelergo.js';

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

function mapEdits(app, f, edits) {
  return edits.map((e) => (e.main ? { f: app.main, s: e.s, e: e.e, t: e.t } : { f, s: e.s, e: e.e, t: e.t }));
}

function mainOf(app, ctx) {
  const m = app.src(app.main);
  return typeof m === 'string' ? m : ctx.src;
}

function allTexts(app) {
  const out = [];
  try { for (const [, v] of app.files) out.push(typeof v === 'string' ? v : (v && typeof v.text === 'string' ? v.text : app.src(v && v.name))); } catch { /* ignore */ }
  return out.filter((t) => typeof t === 'string');
}

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

// ---- 1. URLs, Mailto Links & hyperref Ergonomics ----------------------------------------------

function runWrapBareUrls(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  let res;
  try { res = wrapBareUrlsEdits(ctx.src, ctx.cur.a, ctx.cur.b, mainOf(app, ctx)); } catch { res = { edits: [], count: 0 }; }
  if (!res.count) {
    toast(app, 'No bare http(s) URLs found ' + (res.inSel ? 'in the selection.' : 'in the document body.'));
    return false;
  }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'convert-bare-urls-to-hyperref');
  toast(app, 'Wrapped ' + plural(res.count, 'bare URL', 'bare URLs') + ' in \\url{...}' + (res.addedPkg ? ' and added \\usepackage{hyperref}.' : '.'));
  return true;
}

function runEmailMailto(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  let res;
  try { res = emailMailtoEdits(ctx.src, ctx.cur.a, ctx.cur.b, mainOf(app, ctx)); } catch { res = { edits: [], error: 'none' }; }
  if (!res.edits.length) {
    toast(app, res.error === 'already' ? 'That email address is already inside a link.'
      : res.error === 'notemail' ? 'The selection is not an email address. Select one address like name@example.org.'
      : 'No email address found at the caret. Place the caret on an address or select one.');
    return false;
  }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-email-mailto-link');
  toast(app, 'Wrapped ' + res.addr + ' in \\href{mailto:...}' + (res.addedPkg ? ' and added \\usepackage{hyperref}.' : '.'));
  return true;
}

function runAuditLinks(app, at) {
  const ctx = ctxOf(app, at);
  return openLinksHyperrefAudit(app, ctx ? ctx.f : null);
}

// ---- 2. Typography Ties, Math Operators & Line-Break Hygiene -----------------------------------

function runTies(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  let res;
  try { res = tieShortWordsEdits(ctx.src, ctx.cur.a, ctx.cur.b); } catch { res = { edits: [], count: 0 }; }
  if (!res.count) {
    toast(app, 'No short words or abbreviations followed by a plain space found ' + (res.inSel ? 'in the selection.' : 'in the document body.'));
    return false;
  }
  const sel = ctx.cur.b > ctx.cur.a ? { a: ctx.cur.a, b: ctx.cur.b + res.count } : null;
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'fix-orphaned-single-letter-ties', null, sel);
  toast(app, 'Added ' + plural(res.count, 'non-breaking tie', 'non-breaking ties') + ' (~).');
  return true;
}

function runMathOperators(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  let res;
  try { res = normalizeMathOperatorsEdits(ctx.src, ctx.cur.a, ctx.cur.b); } catch { res = { edits: [], count: 0 }; }
  if (!res.count) {
    toast(app, 'No bare math operators (sin, log, ...) found ' + (res.inSel ? 'in the selected math.' : 'in the document.'));
    return false;
  }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'normalize-math-operator-names');
  toast(app, 'Fixed ' + plural(res.count, 'bare math operator', 'bare math operators') + ': ' + [...new Set(res.words)].map((w) => w + ' -> \\' + w).join(', ') + '.');
  return true;
}

function runAuditTypography(app, at) {
  const ctx = ctxOf(app, at);
  return openTypographyAudit(app, ctx ? ctx.f : null);
}

// ---- 3. Formal Models, Proofs & Notation Reference ---------------------------------------------

function runAssumptionProposition(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAssumptionPropositionEdits(ctx.src, ctx.cur.a, ctx.cur.b, mainOf(app, ctx), allTexts(app));
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-assumption-proposition-pair');
  const notes = [];
  if (res.addedPkg) notes.push('added amsthm');
  if (res.addedDecls.length) notes.push('declared ' + res.addedDecls.join(', '));
  toast(app, 'Inserted assumption & proposition pair (' + res.assLabel + ', ' + res.propLabel + ')' + (notes.length ? ' (' + notes.join(', ') + ').' : '.'));
  return true;
}

function runNotationGrid(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertNotationGridEdits(ctx.src, ctx.cur.a, ctx.cur.b, mainOf(app, ctx), allTexts(app));
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-notation-glossary-table');
  toast(app, 'Inserted notation reference grid (' + res.label + ')' + (res.addedPkg ? ' (added booktabs).' : '.'));
  return true;
}

function runAuditMathMacros(app, at) {
  const ctx = ctxOf(app, at);
  return openMathMacrosAudit(app, ctx ? ctx.f : null);
}

register([
  {
    id: 'convert-bare-urls-to-hyperref',
    name: 'Wrap Bare URLs in \\url{...}',
    title: 'Wrap bare http:// and https:// URLs in the selection (or the document body) in \\url{...}, skipping comments, verbatim and existing \\url/\\href, loading hyperref if neither hyperref nor url is loaded',
    synonyms: ['Wrap Bare URLs', 'Bare URLs to hyperref', 'URLs to url command', 'Linkify URLs with hyperref'],
    when: hasFiles,
    run: (app, _args, at) => runWrapBareUrls(app, at),
  },
  {
    id: 'insert-email-mailto-link',
    name: 'Wrap Email in \\href{mailto:...}',
    title: 'Wrap the selected email address (or the address at the caret) in \\href{mailto:addr}{\\texttt{addr}}, loading hyperref if missing',
    synonyms: ['Email Link', 'Mailto Link', 'Clickable Email Address', 'Hyperlink Email'],
    when: hasFiles,
    run: (app, _args, at) => runEmailMailto(app, at),
  },
  {
    id: 'audit-urls-and-hyperlinks',
    name: 'Audit URLs, \\href & hyperref Links',
    title: 'List every \\url, \\href and bare http(s) URL, flagging bare URLs, http:// links, unescaped # or % in \\href, and missing hyperref, with Jump buttons',
    synonyms: ['Audit Hyperlinks', 'Check hyperref Links', 'URL and href Audit', 'Mailto and URL Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditLinks(app, at),
  },
  {
    id: 'fix-orphaned-single-letter-ties',
    name: 'Insert Non-Breaking Ties After Short Words (Fig.~, Eq.~, a~)',
    title: 'Replace plain spaces after Fig., Tab., Eq., Sec., No., Thm., Prop. and standalone a / I with TeX ties ~ (selection or document body; skips preamble, comments, math and verbatim)',
    synonyms: ['Non-Breaking Ties', 'Tie Short Words', 'Orphan Ties', 'Unbreakable Spaces Fig Eq'],
    when: hasFiles,
    run: (app, _args, at) => runTies(app, at),
  },
  {
    id: 'normalize-math-operator-names',
    name: 'Replace Bare Math Operators (sin → \\sin, log → \\log)',
    title: 'Inside math, replace bare operator names (sin, cos, tan, log, ln, exp, lim, max, min, det, Pr) with \\sin, \\log, etc. (selection or document)',
    synonyms: ['Bare Math Operators', 'Fix sin log in Math', 'Upright Operator Names', 'Normalize Operators'],
    when: hasFiles,
    run: (app, _args, at) => runMathOperators(app, at),
  },
  {
    id: 'audit-typography-and-linebreaks',
    name: 'Audit Manual Line Breaks (\\\\) & Typography Pitfalls',
    title: 'Find manual \\\\ line breaks in prose paragraphs, manual vertical spacing, bare math operators, consecutive blank lines and spaced double hyphens, with Jump buttons',
    synonyms: ['Typography Audit', 'Line Break Audit', 'Manual Spacing Check', 'Typography Pitfalls'],
    when: hasFiles,
    run: (app, _args, at) => runAuditTypography(app, at),
  },
  {
    id: 'insert-assumption-proposition-pair',
    name: 'Insert Assumption & Proposition Pair',
    title: 'Insert an assumption, a proposition and its proof with unique labels, declaring amsthm and \\newtheorem{assumption}/{proposition} if missing',
    synonyms: ['Assumption Proposition Pair', 'Model Assumption Scaffold', 'Proposition and Proof Scaffold'],
    when: hasFiles,
    run: (app, _args, at) => runAssumptionProposition(app, at),
  },
  {
    id: 'insert-notation-glossary-table',
    name: 'Insert Notation & Symbols Reference Grid',
    title: 'Insert a booktabs two-column notation grid (Symbol, Description) with caption and a unique label, loading booktabs if missing',
    synonyms: ['Notation Reference Grid', 'Symbols Reference', 'Notation Summary', 'List of Symbols'],
    when: hasFiles,
    run: (app, _args, at) => runNotationGrid(app, at),
  },
  {
    id: 'audit-undefined-math-macros',
    name: 'Audit Math Packages & Custom Symbols',
    title: 'Check \\mathbb/\\mathfrak, \\bm, \\operatorname/\\text against loaded packages, and list custom symbols that are used, unused or undefined, with Jump buttons',
    synonyms: ['Audit Custom Symbols', 'Math Package Audit', 'Undefined Math Commands', 'Custom Macro Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditMathMacros(app, at),
  },
]);

export const methods = {};
