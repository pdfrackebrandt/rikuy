// Power-user UI/UX wave 51 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. LaTeX Environment Tag Ergonomics (src/ui/envtag51.js):
//    - Rename Enclosing Environment Tags (\begin / \end) [id: rename-enclosing-env-tags]
//    - Toggle Starred Environment (env <-> env*) [id: toggle-environment-star]
//    - Jump to Matching \begin / \end Tag [id: jump-to-matching-begin-end]
// 2. Math Delimiters, Fractions & Piecewise Cases (src/ui/mathdelims.js):
//    - Toggle Innermost Auto-Sized \left...\right Delimiters [id: toggle-innermost-left-right-delimiters]
//    - Cycle Fraction Style (\frac -> \dfrac -> \tfrac) [id: convert-frac-to-tfrac-or-dfrac]
//    - Insert Piecewise cases Environment [id: insert-cases-environment-scaffold]
// 3. Academic Economics & Working-Paper Front Matter (src/ui/paperfront.js):
//    - Insert JEL Classification & Keywords Front-Matter Block [id: insert-jel-keywords-frontmatter]
//    - Insert Author Affiliation & ORCID Note [id: insert-author-orcid-and-affiliation]
//    - Audit Paper Front-Matter Completeness [id: audit-paper-frontmatter-completeness]
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import {
  openRenameEnclosingEnvTagsModal,
  toggleEnvironmentStarEdit,
  findMatchingBeginEndTarget,
} from '../ui/envtag51.js';
import {
  toggleInnermostLeftRightEdit,
  cycleFractionStyleEdit,
  insertCasesScaffoldEdit,
} from '../ui/mathdelims.js';
import {
  insertJelKeywordsFrontmatterEdit,
  insertAuthorOrcidEdit,
  openFrontmatterAudit,
} from '../ui/paperfront.js';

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

// ---- 1. LaTeX Environment Tag Ergonomics ------------------------------------------------------

function runRenameEnclosingEnvTags(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openRenameEnclosingEnvTagsModal(app, ctx.cur);
}

function runToggleEnvironmentStar(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = toggleEnvironmentStarEdit(ctx.src, ctx.cur.a);
  if (res.error === 'document') {
    toast(app, 'Cannot toggle * on \\begin{document}.');
    return false;
  }
  if (res.error) {
    toast(app, 'Place the caret inside a LaTeX environment first.');
    return false;
  }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'toggle-environment-star');
  toast(app, 'Toggled environment: ' + res.from + ' \u2192 ' + res.to + '.');
  return true;
}

function runJumpMatchingBeginEnd(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = findMatchingBeginEndTarget(ctx.src, ctx.cur.a);
  if (res.error) {
    toast(app, 'Place the caret on or inside a LaTeX environment first.');
    return false;
  }
  if (app.jumpHistory && app.jumpHistory.record) {
    app.jumpHistory.record({ f: ctx.f, p: ctx.cur.a, bias: 1 });
  }
  if (ctx.cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(Math.min(res.target, doc.getValue().length)));
    app.cm.focus();
  } else {
    if (app.root) app.root.focus({ preventScroll: true });
    if (app.restoreCaret) app.restoreCaret({ f: ctx.f, p: res.target, bias: 1 }, true);
    if (app.scrollToCaret) app.scrollToCaret();
  }
  const tag = res.kind === 'to-end' ? '\\end{' + res.name + '}' : '\\begin{' + res.name + '}';
  toast(app, 'Jumped to matching ' + tag + '.');
  return true;
}

// ---- 2. Math Delimiters, Fractions & Piecewise Cases ------------------------------------------

function runToggleInnermostLeftRight(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = toggleInnermostLeftRightEdit(ctx.src, ctx.cur.a);
  if (res.error === 'not-in-math') {
    toast(app, 'Place the caret inside a math expression first.');
    return false;
  }
  if (res.error) {
    toast(app, 'No enclosing (...), [...], \\{...\\}, or |...| delimiter pair at the caret.');
    return false;
  }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'toggle-innermost-left-right-delimiters');
  toast(app, res.action === 'sized'
    ? 'Added \\left...\\right auto-sizing to enclosing delimiters.'
    : 'Removed \\left...\\right from enclosing delimiters.');
  return true;
}

function runCycleFractionStyle(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const res = cycleFractionStyleEdit(ctx.src, ctx.cur.a, typeof mainSrc === 'string' ? mainSrc : ctx.src);
  if (res.error) {
    toast(app, 'Place the caret on or inside a \\frac, \\dfrac, or \\tfrac expression first.');
    return false;
  }
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'convert-frac-to-tfrac-or-dfrac');
  toast(app, 'Cycled fraction: \\' + res.from + ' \u2192 \\' + res.to + (res.addedPkg ? ' (added amsmath).' : '.'));
  return true;
}

function runInsertCasesScaffold(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const mainSrc = app.src(app.main);
  const res = insertCasesScaffoldEdit(ctx.src, ctx.cur.a, ctx.cur.b, typeof mainSrc === 'string' ? mainSrc : ctx.src);
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-cases-environment-scaffold');
  toast(app, 'Inserted piecewise cases environment'
    + (res.inMath ? '' : ' in \\[ ... \\]')
    + (res.addedPkg ? ' (added amsmath).' : '.'));
  return true;
}

// ---- 3. Academic Economics & Working-Paper Front Matter ---------------------------------------

function runInsertJelKeywordsFrontmatter(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertJelKeywordsFrontmatterEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-jel-keywords-frontmatter', null, res.sel);
  toast(app, res.afterAbstract
    ? 'Inserted JEL Classification & Keywords after \\end{abstract}.'
    : 'Inserted JEL Classification & Keywords at caret.');
  return true;
}

function runInsertAuthorOrcid(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertAuthorOrcidEdit(ctx.src, ctx.cur.a, ctx.cur.b);
  commitEdits(app, ctx.cur, mapEdits(app, ctx.f, res.edits), 'insert-author-orcid-and-affiliation', null, res.sel);
  toast(app, res.insideAuthor
    ? 'Inserted author affiliation & ORCID \\thanks note inside \\author{...}.'
    : 'Inserted author affiliation & ORCID \\thanks note at caret.');
  return true;
}

function runAuditPaperFrontmatter(app, at) {
  const ctx = ctxOf(app, at);
  return openFrontmatterAudit(app, ctx ? ctx.f : null);
}

// ---- Registration -----------------------------------------------------------------------------

register([
  {
    id: 'rename-enclosing-env-tags',
    name: 'Rename Enclosing Environment Tags (\\begin / \\end)',
    title: 'Open a compact modal to rename both matching \\begin{old} and \\end{old} of the innermost enclosing environment (ignoring document)',
    synonyms: ['Retag Enclosing Environment', 'Rename Begin End Tags', 'Change Environment Pair'],
    dialog: true,
    when: hasFiles,
    run: (app, _args, at) => runRenameEnclosingEnvTags(app, at),
  },
  {
    id: 'toggle-environment-star',
    name: 'Toggle Starred Environment (env \u2194 env*)',
    title: 'Toggle the * on both \\begin{env} and \\end{env} of the innermost enclosing environment (e.g. equation \u2194 equation*, align \u2194 align*, figure \u2194 figure*)',
    synonyms: ['Toggle Starred Env', 'Star Unstar Environment', 'Toggle Environment Numbering Star'],
    when: hasFiles,
    run: (app, _args, at) => runToggleEnvironmentStar(app, at),
  },
  {
    id: 'jump-to-matching-begin-end',
    name: 'Jump to Matching \\begin / \\end Tag',
    title: 'Jump between matching \\begin{env} and \\end{env}, or from inside an environment body to its opening \\begin{env} (read-only)',
    synonyms: ['Jump Matching Begin End', 'Go to Matching Environment Tag', 'Match Begin End'],
    when: hasFiles,
    run: (app, _args, at) => runJumpMatchingBeginEnd(app, at),
  },
  {
    id: 'toggle-innermost-left-right-delimiters',
    name: 'Toggle Innermost Auto-Sized \\left...\\right Delimiters',
    title: 'Inside math mode, toggle the innermost enclosing (...), [...], \\{...\\}, or |...| around the caret between \\left...\\right and plain delimiters',
    synonyms: ['Toggle Innermost Left Right', 'Auto-Size Innermost Delimiters', 'Left Right Enclosing Pair'],
    when: hasFiles,
    run: (app, _args, at) => runToggleInnermostLeftRight(app, at),
  },
  {
    id: 'convert-frac-to-tfrac-or-dfrac',
    name: 'Cycle Fraction Style (\\frac \u2192 \\dfrac \u2192 \\tfrac)',
    title: 'Cycle the \\frac, \\dfrac, or \\tfrac command at or enclosing the caret through \\frac \u2192 \\dfrac \u2192 \\tfrac \u2192 \\frac, ensuring amsmath',
    synonyms: ['Cycle Fraction Style', 'Convert Frac to Dfrac Tfrac', 'Frac Dfrac Tfrac Cycle'],
    when: hasFiles,
    run: (app, _args, at) => runCycleFractionStyle(app, at),
  },
  {
    id: 'insert-cases-environment-scaffold',
    name: 'Insert Piecewise cases Environment',
    title: 'Insert a clean \\begin{cases} x & \\text{if } x \\ge 0 \\\\ -x & \\text{otherwise} \\end{cases} scaffold at the caret (wrapping in \\[ ... \\] outside math), ensuring amsmath',
    synonyms: ['Insert Cases Scaffold', 'Piecewise Cases Environment', 'Cases Math Block'],
    when: hasFiles,
    run: (app, _args, at) => runInsertCasesScaffold(app, at),
  },
  {
    id: 'insert-jel-keywords-frontmatter',
    name: 'Insert JEL Classification & Keywords Front-Matter Block',
    title: 'Insert \\noindent\\textbf{JEL Classification:} ... and \\noindent\\textbf{Keywords:} ... right after \\end{abstract} (or at the caret if no abstract exists)',
    synonyms: ['JEL Classification Front Matter', 'Working Paper JEL Keywords', 'Economics JEL Block'],
    when: hasFiles,
    run: (app, _args, at) => runInsertJelKeywordsFrontmatter(app, at),
  },
  {
    id: 'insert-author-orcid-and-affiliation',
    name: 'Insert Author Affiliation & ORCID Note',
    title: 'Insert \\thanks{Department, Institution. Email: ... ORCID: ...} inside \\author{...} (or at the caret if inside \\author{...} or no \\author{...} exists)',
    synonyms: ['Author ORCID Thanks', 'Insert Affiliation ORCID Note', 'Author Thanks ORCID'],
    when: hasFiles,
    run: (app, _args, at) => runInsertAuthorOrcid(app, at),
  },
  {
    id: 'audit-paper-frontmatter-completeness',
    name: 'Audit Paper Front-Matter Completeness',
    title: 'Check \\title, \\author, \\date, \\begin{abstract} (word count, flagging > 200 words), JEL classification, Keywords, \\thanks/correspondence note, and \\maketitle (read-only)',
    synonyms: ['Front-Matter Completeness Audit', 'Working Paper Front Matter Check', 'Paper Metadata Audit'],
    when: hasFiles,
    run: (app, _args, at) => runAuditPaperFrontmatter(app, at),
  },
]);

export const methods = {};
