// Power-user UI/UX wave 20 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Multi-file \input / \include tools: Open Included File at Caret, Extract Selection to
//    Included File, Inline Included File at Caret.
// 2. Cross-reference and citation ergonomics: Cycle Citation Command at Caret, Convert Document
//    References to cleveref, Convert cleveref to Standard \ref.
// 3. Align & Columns & Re-indent Enclosing Environment, Strip LaTeX Comments (Submission Prep).
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { mk } from '../ui/dom.js';
import { maskIgnored } from '../ui/refinspector.js';
import {
  fileRefAt, resolveProjectFile, includedBody, defaultExtractPath, normalizeNewPath,
  citationAt, nextCiteName, CITE_CYCLE, refsToCleverefEdits, cleverefToRefsEdits, cleverefSpot,
  enclosingAlignEnv, formatAlignEnv, stripCommentsEdits, bodyBounds,
} from '../powerux20.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

function inSource(app) {
  const act = typeof document !== 'undefined' ? document.activeElement : null;
  return !!(act && act.closest && act.closest('#srcpane') && app.cm);
}

// The caret or selection the command acts on: the source pane's when it has the focus.
function activeCursor(app, at) {
  if (inSource(app)) {
    const doc = app.cm.getDoc();
    const f = app.srcFile || app.main;
    const from = doc.indexFromPos(doc.getCursor('from'));
    const to = doc.indexFromPos(doc.getCursor('to'));
    return { f, a: Math.min(from, to), b: Math.max(from, to), fromSource: true };
  }
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (!c || c.ghost || c.f == null) {
    return null;
  }
  const a = c.collapsed ? c.p : Math.min(c.a, c.b);
  const b = c.collapsed ? c.p : Math.max(c.a, c.b);
  return { f: c.f, a, b, collapsed: c.collapsed, fromSource: false };
}

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

// One atomic Undo step for edits (possibly in several files).
function commitEdits(app, cur, edits, kind, caretPos = null) {
  const pos = caretPos != null ? caretPos : (cur ? adjustPos(cur.a, edits.filter((e) => e.f === cur.f).map((e) => ({ s: e.s, e: e.e, t: e.t }))) : null);
  const nextCaret = cur && !cur.fromSource && pos != null ? { f: cur.f, p: pos, bias: 1 } : null;
  app.closeGroup();
  app.commit(edits, nextCaret, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm && pos != null) {
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(Math.min(pos, doc.getValue().length)));
    app.cm.focus();
  }
}

const onPage = (app, f) => !!(app.renderer && app.renderer.blocks.some((B) => B.f === f && B.e > B.s));

function firstContentPos(text) {
  const m = /\\begin\{document\}/.exec(text);
  if (!m) return 0;
  let p = m.index + m[0].length;
  while (p < text.length && /\s/.test(text[p])) p++;
  return p;
}

// ---- 1a. Open Included File at Caret ---------------------------------------------------------------

async function openIncludedFile(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Put the caret on an \\input{...} or \\include{...} first.'); return false; }
  const src = app.src(cur.f);
  const ref = fileRefAt(src, cur.a, cur.b);
  if (!ref || !ref.pick) { app.toast('The caret is not on an \\input, \\include, \\subfile, \\bibliography or \\addbibresource reference.'); return false; }
  const target = resolveProjectFile(app.files, cur.f, ref.pick.name, ref.kind);
  if (!target) { app.toast('"' + ref.pick.name + '" is not a file in this project.'); return false; }
  const before = { f: cur.f, p: cur.a };
  if (app.jumpHistory && typeof app.jumpHistory.record === 'function') app.jumpHistory.record(before);
  const p = /\.(tex|ltx)$/i.test(target) ? firstContentPos(app.src(target)) : 0;
  if (cur.fromSource || !onPage(app, target) || /\.bib$/i.test(target)) {
    if (!document.body.classList.contains('src-on')) await app.toggleSource(true);
    await app.reveal(target, p, true);
  } else {
    if (document.body.classList.contains('src-on') && app.showSrcFile && (app.srcFile || app.main) !== target && !onPage(app, target)) app.showSrcFile(target);
    app.restoreCaret({ f: target, p, bias: 1 }, true);
    app.goTo(target, p);
    app.scrollToCaret && app.scrollToCaret();
    app.root.focus({ preventScroll: true });
  }
  app.toast('Opened ' + target + '.');
  return true;
}

// ---- 1b. Extract Selection to Included File ------------------------------------------------------

function caretAnchorRect(app) {
  const sel = typeof getSelection === 'function' ? getSelection() : null;
  if (sel && sel.rangeCount && app.root && app.root.contains(sel.anchorNode)) {
    const r = sel.getRangeAt(0).getBoundingClientRect();
    if (r && (r.width || r.height || r.top || r.left)) return r;
  }
  const box = app.root ? app.root.getBoundingClientRect() : { left: 80, top: 80 };
  return { left: box.left + 40, top: Math.max(60, box.top + 40), right: box.left + 40, bottom: Math.max(80, box.top + 60), width: 0, height: 20 };
}

function openExtractPrompt(app, at) {
  const cur = activeCursor(app, at);
  if (!cur || cur.b <= cur.a) { app.toast('Select the text to extract to a new file first.'); return false; }
  const src = app.src(cur.f);
  // whole lines: grow the selection to the line starts / ends when only whitespace is left over
  let a = cur.a, b = cur.b;
  const ls = src.lastIndexOf('\n', a - 1) + 1;
  if (!src.slice(ls, a).trim()) a = ls;
  let le = src.indexOf('\n', b);
  if (le < 0) le = src.length;
  if (!src.slice(b, le).trim() && le > b) b = le;
  const selection = src.slice(a, b);
  if (!selection.trim()) { app.toast('Select the text to extract to a new file first.'); return false; }
  const origCaret = cur.fromSource ? null : { f: cur.f, selA: cur.a, selB: cur.b };

  const p = app.makePop(null, 'pop-envren pop-extract', 'Extract Selection to Included File');
  app.pop.rect = caretAnchorRect(app);
  if (origCaret) app.pop.returnCaret = origCaret;

  const head = mk('div', 'ren-head');
  head.append(mk('span', 'ren-kind', 'New file'));
  head.append(mk('span', 'ren-old', selection.trim().split('\n').length + ' line' + (selection.trim().split('\n').length === 1 ? '' : 's') + ' from ' + cur.f));
  p.append(head);

  const row = mk('div', 'ren-row');
  const inp = mk('input', 'code ren-inp');
  inp.type = 'text';
  inp.id = 'pop-extract-inp';
  inp.value = defaultExtractPath(app.files, selection, src.slice(Math.max(0, a - 80), a));
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'New file path');
  row.append(inp);
  const btn = mk('button', 'btn-pri ren-btn', 'Extract');
  btn.type = 'button';
  row.append(btn);
  p.append(row);

  const status = mk('div', 'ren-status');
  status.setAttribute('role', 'status');
  p.append(status);
  p.append(mk('div', 'ren-foot', 'Enter creates the file and links it with \\input · Esc cancels'));

  const check = () => {
    const path = normalizeNewPath(inp.value);
    status.className = 'ren-status';
    let err = null;
    if (!path) err = 'Type a file path, like sections/intro.tex.';
    else if (app.files.has(path) || (app.assets && app.assets.has && app.assets.has(path)) || (app.assetBlobs && app.assetBlobs.has && app.assetBlobs.has(path))) err = path + ' already exists. Choose another name.';
    else if (!/\.(tex|ltx)$/i.test(path)) err = 'The new file must be a .tex file.';
    else if (path === cur.f) err = 'That is the current file.';
    status.textContent = err || 'Will move the selection to ' + path + ' and put \\input{' + path.replace(/\.tex$/i, '') + '} here.';
    if (err) status.classList.add('err');
    btn.disabled = !!err;
    return { path, ok: !err };
  };

  const apply = () => {
    const v = check();
    if (!v.ok) { inp.focus(); return; }
    const path = v.path;
    let content = selection;
    if (!/\n$/.test(content)) content += '\n';
    const link = '\\input{' + path.replace(/\.tex$/i, '') + '}';
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    commitEdits(app, cur, [
      { f: cur.f, s: a, e: b, t: link },
      { f: path, s: 0, e: 0, t: content },
    ], 'extract-file', a + link.length);
    if (app.updateFileTabs) app.updateFileTabs();
    app.toast('Created ' + path + ' and linked it with ' + link + '.');
  };

  inp.addEventListener('input', check);
  btn.addEventListener('click', apply);
  p.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); apply(); }
    else if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      app.closePop();
      if (cur.fromSource && app.cm) app.cm.focus();
      else if (origCaret && app.files.get(origCaret.f) != null) { app.restoreCaret(origCaret, true); app.root.focus({ preventScroll: true }); }
    }
  });
  check();
  app.positionPop();
  requestAnimationFrame(() => { inp.focus(); inp.select(); });
  return true;
}

// ---- 1c. Inline Included File at Caret -----------------------------------------------------------

function inlineIncludedFile(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Put the caret on an \\input{...} or \\include{...} first.'); return false; }
  const src = app.src(cur.f);
  const ref = fileRefAt(src, cur.a, cur.b);
  if (!ref || !ref.pick || !/^(input|include|subfile|subfileinclude)$/.test(ref.cmd)) {
    app.toast('The caret is not on an \\input{...} or \\include{...} reference.');
    return false;
  }
  const target = resolveProjectFile(app.files, cur.f, ref.pick.name, 'tex');
  if (!target) { app.toast('"' + ref.pick.name + '" is not a file in this project.'); return false; }
  if (target === cur.f) { app.toast('A file cannot be inlined into itself.'); return false; }
  const body = includedBody(app.src(target));
  let s = ref.s, e = ref.e;
  let text = body.text;
  const ls = src.lastIndexOf('\n', s - 1) + 1;
  let le = src.indexOf('\n', e);
  if (le < 0) le = src.length;
  const alone = !src.slice(ls, s).trim() && !src.slice(e, le).trim();
  if (alone && text.includes('\n')) {
    // the reference stands on its own line: the inlined lines take that line's indent
    const ind = (/^[ \t]*/.exec(src.slice(ls, s)) || [''])[0];
    s = ls;
    text = text.split('\n').map((l, i) => (i === 0 || !l.trim() ? l : ind + l.replace(/^[ \t]+/, (m) => m))).join('\n');
  }
  commitEdits(app, cur, [{ f: cur.f, s, e, t: text }], 'inline-file', s);
  app.toast('Inlined ' + target + (body.subfile ? ' (without its subfile preamble)' : '') + '.');
  return true;
}

// ---- 2a. Cycle Citation Command ------------------------------------------------------------------

function cycleCitation(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Put the caret on a citation first.'); return false; }
  const src = app.src(cur.f);
  const c = citationAt(src, cur.a, cur.b);
  if (!c) { app.toast('No citation command at the caret.'); return false; }
  const next = nextCiteName(c.name);
  if (!next) { app.toast('\\' + c.name + ' is not in the cycle \\' + CITE_CYCLE.join(' → \\') + '.'); return false; }
  commitEdits(app, cur, [{ f: cur.f, s: c.nameS, e: c.nameE, t: next }], 'cycle-cite');
  app.toast('Citation command: \\' + c.name + ' → \\' + next + '.');
  return true;
}

// ---- 2b. cleveref conversions ------------------------------------------------------------------

function currentFile(app, at) {
  const cur = activeCursor(app, at);
  if (cur) return cur;
  const f = app.main;
  return { f, a: 0, b: 0, fromSource: false };
}

function convertRefsToCleveref(app, at) {
  const cur = currentFile(app, at);
  const src = app.src(cur.f);
  const { edits, count } = refsToCleverefEdits(src);
  if (!count) { app.toast('No \\ref or \\eqref references to convert in ' + cur.f + '.'); return false; }
  const all = edits.map((e) => ({ f: cur.f, s: e.s, e: e.e, t: e.t }));
  let added = false;
  const mainSrc = app.src(app.main);
  const spot = cleverefSpot(mainSrc);
  if (!spot.has) {
    if (spot.at >= 0) {
      all.push({ f: app.main, s: spot.at, e: spot.at, t: '\n\\usepackage{cleveref}' });
      added = true;
    } else {
      const pk = app.packageEdits ? app.packageEdits(['cleveref']) : [];
      if (pk.length) { all.push(...pk); added = true; }
    }
  }
  commitEdits(app, cur, all, 'cleveref');
  app.toast('Converted ' + count + ' reference' + (count === 1 ? '' : 's') + ' to \\cref' + (added ? ' and added \\usepackage{cleveref}' : '') + '.');
  return true;
}

function convertCleverefToRefs(app, at) {
  const cur = currentFile(app, at);
  const src = app.src(cur.f);
  const { edits, count } = cleverefToRefsEdits(src);
  if (!count) { app.toast('No \\cref or \\Cref references to convert in ' + cur.f + '.'); return false; }
  commitEdits(app, cur, edits.map((e) => ({ f: cur.f, s: e.s, e: e.e, t: e.t })), 'cleveref');
  app.toast('Converted ' + count + ' cleveref reference' + (count === 1 ? '' : 's') + ' to \\ref / \\eqref.');
  return true;
}

// ---- 3a. Align & columns -----------------------------------------------------------------------

function formatAlign(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Put the caret in a tabular, array, align, cases or matrix environment first.'); return false; }
  const src = app.src(cur.f);
  const E = enclosingAlignEnv(src, cur.a, cur.b);
  if (!E) { app.toast('No tabular, array, align, cases or matrix environment around the caret.'); return false; }
  const out = formatAlignEnv(src, E);
  const old = src.slice(E.s, E.e);
  if (out === old) { app.toast('\\begin{' + E.name + '} is already aligned.'); return true; }
  commitEdits(app, cur, [{ f: cur.f, s: E.s, e: E.e, t: out }], 'align-env', E.s);
  app.toast('Aligned & columns and re-indented \\begin{' + E.name + '}.');
  return true;
}

// ---- 3b. Strip comments ------------------------------------------------------------------------

function stripComments(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Open a document first.'); return false; }
  const src = app.src(cur.f);
  let from, to, scope;
  if (cur.b > cur.a) { from = cur.a; to = cur.b; scope = 'selection'; }
  else {
    const bb = bodyBounds(maskIgnored(src));
    from = bb.start; to = bb.end; scope = 'document body';
  }
  const { edits, count } = stripCommentsEdits(src, from, to);
  if (!count) { app.toast('No comments to strip in the ' + scope + '.'); return false; }
  commitEdits(app, cur, edits.map((e) => ({ f: cur.f, s: e.s, e: e.e, t: e.t })), 'strip-comments', cur.b > cur.a ? from : null);
  app.toast('Stripped ' + count + ' comment' + (count === 1 ? '' : 's') + ' from the ' + scope + '.');
  return true;
}

register([
  {
    id: 'open-included-file',
    name: 'Open Included File at Caret',
    title: 'Open the file named by the \\input, \\include, \\subfile, \\bibliography or \\addbibresource at the caret (Ctrl+Alt+Left returns)',
    synonyms: ['Go to Included File', 'Open Input File', 'Jump to Input', 'Follow Include', 'Open Subfile', 'Open Bibliography File'],
    when: hasFiles,
    run: (app, _args, at) => openIncludedFile(app, at),
  },
  {
    id: 'extract-selection-to-file',
    name: 'Extract Selection to Included File',
    title: 'Move the selected text into a new project .tex file and leave an \\input{...} in its place',
    synonyms: ['Extract to File', 'Move Selection to New File', 'Split into Included File', 'Extract Section to File'],
    dialog: true,
    when: hasFiles,
    run: (app, _args, at) => openExtractPrompt(app, at),
  },
  {
    id: 'inline-included-file',
    name: 'Inline Included File at Caret',
    title: 'Replace the \\input{...} or \\include{...} at the caret with the included file\'s contents (for single-file submissions)',
    synonyms: ['Expand Input', 'Flatten Include', 'Inline Input', 'Expand Included File', 'Single File Submission'],
    when: hasFiles,
    run: (app, _args, at) => inlineIncludedFile(app, at),
  },
  {
    id: 'cycle-citation-command',
    name: 'Cycle Citation Command at Caret',
    title: 'Cycle the citation at the caret through \\cite, \\citet, \\citep, \\citeauthor and \\citeyear, keeping its options and keys',
    synonyms: ['Cycle Citation', 'Switch Cite Command', 'Change Citation Style', 'Cite to Citet', 'Toggle Citation Command'],
    when: hasFiles,
    run: (app, _args, at) => cycleCitation(app, at),
  },
  {
    id: 'convert-refs-to-cleveref',
    name: 'Convert Document References to cleveref',
    title: 'Turn "Figure~\\ref{...}", "Eq.~\\eqref{...}" and bare \\ref / \\eqref into \\cref / \\Cref, and load cleveref after hyperref',
    synonyms: ['References to cleveref', 'Use cleveref', 'Convert to cref', 'Smart References'],
    when: hasFiles,
    run: (app, _args, at) => convertRefsToCleveref(app, at),
  },
  {
    id: 'convert-cleveref-to-refs',
    name: 'Convert cleveref to Standard \\ref',
    title: 'Turn \\cref{...} / \\Cref{...} back into "Figure~\\ref{...}", "Equation~\\eqref{...}" and plain \\ref, by the label prefix',
    synonyms: ['cleveref to ref', 'Remove cleveref', 'Standard References', 'cref to ref'],
    when: hasFiles,
    run: (app, _args, at) => convertCleverefToRefs(app, at),
  },
  {
    id: 'format-align-latex-env',
    name: 'Align & Columns & Re-indent Enclosing Environment',
    title: 'Pad cells so the & separators line up across rows of the enclosing tabular, array, align, cases or matrix, and re-indent nested environments by 2 spaces',
    synonyms: ['Align Columns', 'Align Ampersands', 'Format Table Source', 'Align Tabular', 'Align Environment', 'Line Up Columns'],
    when: hasFiles,
    run: (app, _args, at) => formatAlign(app, at),
  },
  {
    id: 'strip-latex-comments',
    name: 'Strip LaTeX Comments (Submission Prep)',
    title: 'Remove comment-only lines and trailing comments from the selection or the document body, keeping \\%, verbatim and % in URLs',
    synonyms: ['Remove Comments', 'Delete Comments', 'Clean Comments', 'Submission Prep', 'Strip Comments'],
    when: hasFiles,
    run: (app, _args, at) => stripComments(app, at),
  },
]);

export const methods = {};
