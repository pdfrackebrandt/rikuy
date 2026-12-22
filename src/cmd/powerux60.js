// Power-user UI/UX wave 60 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Hyperlinks, DOIs & URLs ergonomics (src/ui/urlergo60.js):
//    - Wrap Selection in \href Link
//    - Insert DOI or arXiv Reference
//    - Audit URLs, DOIs & hyperref (read-only)
// 2. Multi-line equation alignment & piecewise cases ergonomics (src/ui/eqalign60.js):
//    - Insert Piecewise cases Scaffold
//    - Toggle equation / align Environment
//    - Audit Multi-line Equations & Breaks (read-only)
// 3. Document frontmatter, author blocks & JEL/keywords ergonomics (src/ui/meta60.js):
//    - Insert Economics JEL & Keywords Lines
//    - Insert Author Affiliation & \thanks
//    - Audit Title, Authors & Frontmatter (read-only)
// Every document mutation is one atomic Undo step.
//
// Collision renames (already registered by earlier waves):
//    insert-jel-and-keywords-block -> insert-economics-jel-and-keywords-lines (wave 41 owns the former)

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { wrapSelectionInHrefEdits, insertDoiOrArxivEdits, openUrlsDoisAudit } from '../ui/urlergo60.js';
import { insertPiecewiseCasesEdits, toggleEquationAlignEdits, openMultilineEquationsAudit } from '../ui/eqalign60.js';
import { insertJelKeywordsEdits, insertAuthorThanksEdits, openFrontmatterAudit } from '../ui/meta60.js';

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
  const list = edits
    .filter((e) => e && !(e.s === e.e && !e.t))
    .map((e) => ({ f: e.main ? app.main : (e.f || f), s: e.s, e: e.e, t: e.t }));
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

function range(ctx) { return [Math.min(ctx.cur.a, ctx.cur.b), Math.max(ctx.cur.a, ctx.cur.b)]; }

// ---- 1. Hyperlinks, DOIs & URLs -----------------------------------------------------------------

function runWrapHref(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = wrapSelectionInHrefEdits(ctx.src, a, b);
  if (!commitEdits(app, ctx.cur, res.edits, 'wrap-selection-in-href-link', res.pos, res.sel)) return false;
  toast(app, res.mode === 'url' ? 'Wrapped URL in \\url{...}.' : (res.mode === 'href' ? 'Wrapped selection in \\href{...}{...}.' : 'Inserted \\href{https://example.com}{link text}.'));
  return true;
}

function runDoiArxiv(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = insertDoiOrArxivEdits(ctx.src, a, b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-doi-or-arxiv-reference', res.pos, res.sel)) return false;
  toast(app, res.mode === 'doi' ? 'Linked DOI ' + res.id + '.' : (res.mode === 'arxiv' ? 'Linked arXiv:' + res.id + '.' : 'Inserted DOI reference scaffold.'));
  return true;
}

function runAuditUrls(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  return openUrlsDoisAudit(app, ctx.f, typeof mainSrc === 'string' ? mainSrc : ctx.src, ctx.src);
}

// ---- 2. Multi-line equations & piecewise cases --------------------------------------------------

function runCases(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = insertPiecewiseCasesEdits(ctx.src, a, b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-piecewise-cases-scaffold', null, res.sel)) return false;
  toast(app, res.wrappedMath ? 'Inserted cases scaffold inside \\[ ... \\].' : 'Inserted cases scaffold.');
  return true;
}

function runToggleEqAlign(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = toggleEquationAlignEdits(ctx.src, Math.min(ctx.cur.a, ctx.cur.b));
  if (res.error === 'none') { toast(app, 'Place the caret inside an equation or align environment.'); return false; }
  if (res.error === 'multirow') { toast(app, 'This align environment has ' + res.rows + ' rows; only a single-row align can become equation.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'toggle-equation-to-align-environment')) return false;
  toast(app, 'Converted ' + res.from + ' to ' + res.to + '.');
  return true;
}

function runAuditEq(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMultilineEquationsAudit(app, ctx.f, ctx.src);
}

// ---- 3. Frontmatter, authors & JEL/keywords -----------------------------------------------------

function runJel(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a, b] = range(ctx);
  const res = insertJelKeywordsEdits(ctx.src, a, b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-economics-jel-and-keywords-lines', null, res.sel)) return false;
  toast(app, res.where === 'caret' ? 'Inserted JEL Classification & Keywords block.' : 'Inserted JEL Classification & Keywords block ' + (res.where === 'after-abstract' ? 'after the abstract.' : 'after \\begin{document}.'));
  return true;
}

function runAuthor(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const [a] = range(ctx);
  const res = insertAuthorThanksEdits(ctx.src, a);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-author-affiliation-and-thanks', null, res.sel)) return false;
  toast(app, res.mode === 'coauthor' ? 'Added coauthor entry inside \\author{...}.' : 'Inserted \\author{...} block with affiliation and \\thanks.');
  return true;
}

function runAuditFront(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  return openFrontmatterAudit(app, ctx.f, typeof mainSrc === 'string' ? mainSrc : ctx.src, ctx.src);
}

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  {
    id: 'wrap-selection-in-href-link',
    name: 'Wrap Selection in \\href Link',
    title: 'Wrap selected prose in \\href{https://example.com}{...}, wrap a selected http(s) URL in \\url{...}, or insert \\href{https://example.com}{link text} at the caret',
    synonyms: ['Hyperlink Selection', 'Make Link from Selection', 'Insert href Link'],
    when: hasFiles,
    run: (app, _args, at) => runWrapHref(app, at),
  },
  {
    id: 'insert-doi-or-arxiv-reference',
    name: 'Insert DOI or arXiv Reference',
    title: 'Turn a selected bare DOI or arXiv ID into a linked \\href{https://doi.org/...} or \\href{https://arxiv.org/abs/...} reference, or insert a DOI reference scaffold',
    synonyms: ['Link DOI', 'Link arXiv ID', 'DOI Reference Scaffold'],
    when: hasFiles,
    run: (app, _args, at) => runDoiArxiv(app, at),
  },
  {
    id: 'audit-urls-dois-and-hyperref',
    name: 'Audit URLs, DOIs & hyperref',
    title: 'Flag bare http(s) URLs, unlinked DOIs and arXiv IDs, unescaped # or % inside \\url/\\href, missing hyperref, and cleveref loaded before hyperref, with Jump buttons (read-only)',
    synonyms: ['DOI Link Audit', 'Check DOIs and URLs', 'hyperref Order Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditUrls(app, at),
  },
  {
    id: 'insert-piecewise-cases-scaffold',
    name: 'Insert Piecewise cases Scaffold',
    title: 'Insert an amsmath \\begin{cases} ... \\end{cases} piecewise scaffold at the caret (selected text becomes the first branch; wrapped in \\[ ... \\] outside math)',
    synonyms: ['Piecewise Definition Scaffold', 'Insert cases Branches', 'cases Scaffold at Caret'],
    when: hasFiles,
    run: (app, _args, at) => runCases(app, at),
  },
  {
    id: 'toggle-equation-to-align-environment',
    name: 'Toggle equation / align Environment',
    title: 'Convert the enclosing equation to align (adding & before the first relation, keeping \\label), or a single-row align back to equation (dropping &)',
    synonyms: ['Switch equation and align', 'Equation to align Toggle', 'align to equation Toggle'],
    when: hasFiles,
    run: (app, _args, at) => runToggleEqAlign(app, at),
  },
  {
    id: 'audit-multiline-equations-and-breaks',
    name: 'Audit Multi-line Equations & Breaks',
    title: 'Check align, gather, multline and eqnarray environments for legacy eqnarray, trailing \\\\ before \\end, multi-row align rows missing &, and \\nonumber/\\notag in starred environments, with Jump buttons (read-only)',
    synonyms: ['Equation Break Audit', 'Check align Rows', 'Trailing Row Break Check'],
    when: hasFiles,
    run: (app, _args, at) => runAuditEq(app, at),
  },
  {
    id: 'insert-economics-jel-and-keywords-lines',
    name: 'Insert Economics JEL & Keywords Lines',
    title: 'Insert \\noindent\\textbf{JEL Classification:} C01, E00 \\\\ and \\noindent\\textbf{Keywords:} ... at the caret, or right after \\end{abstract} when the caret is in the preamble or just after the abstract',
    synonyms: ['Economics JEL Lines', 'Add JEL and Keywords Lines', 'JEL Classification Lines'],
    when: hasFiles,
    run: (app, _args, at) => runJel(app, at),
  },
  {
    id: 'insert-author-affiliation-and-thanks',
    name: 'Insert Author Affiliation & \\thanks',
    title: 'Inside \\author{...}, append a coauthor entry \\and Name\\thanks{...} \\\\ \\small Affiliation; otherwise insert \\author{Author Name\\thanks{Acknowledgments.} \\\\ \\small Department, University}',
    synonyms: ['Add Coauthor to Author Block', 'Author Thanks and Affiliation', 'Insert Author Block'],
    when: hasFiles,
    run: (app, _args, at) => runAuthor(app, at),
  },
  {
    id: 'audit-title-authors-and-frontmatter',
    name: 'Audit Title, Authors & Frontmatter',
    title: 'Check for \\title, \\author, \\date, \\maketitle, the abstract environment, JEL/Keywords lines, and placeholder text (TODO, TBD, Author Name) in the frontmatter, with Jump buttons (read-only)',
    synonyms: ['Frontmatter Placeholder Audit', 'Check Title and Authors', 'Title Author Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditFront(app, at),
  },
]);

export const methods = {};
