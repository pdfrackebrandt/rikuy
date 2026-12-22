// Power-user UI/UX wave 52: Formal Models, Proofs & Notation Reference (Tell Me only).
//   - Insert Assumption & Proposition Pair (assumption + proposition + proof, amsthm + \newtheorem ensured)
//   - Insert Notation & Symbols Reference Grid (booktabs two-column grid)
//   - Audit Math Packages & Custom Symbols (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, packages, stripComments, eolOf, groupEnd, usePackages, provides, docClass } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

// ---- shared ------------------------------------------------------------------------------------

function loadedPackages(src) {
  const end = preambleEnd(src);
  const names = new Set();
  if (end < 0) return { end, names };
  for (const p of packages(src, end)) for (const n of p.names) names.add(n.name);
  return { end, names };
}

function className(src) {
  try { const c = docClass(src); return typeof c === 'string' ? c : (c && c.name) || ''; } catch { return ''; }
}

function padBlock(src, a, b, block, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n') && !after.startsWith('\r\n');
  return (needLead ? eol : '') + block + (needTrail ? eol : '');
}

function hasTheoremDecl(mSrc, env) {
  const end = preambleEnd(mSrc);
  const pre = stripComments(end >= 0 ? mSrc.slice(0, end) : mSrc);
  const direct = new RegExp('\\\\(?:newtheorem|declaretheorem|spnewtheorem|newtcbtheorem)\\*?\\s*(?:\\[[^\\]]*\\]\\s*)?\\{' + env + '\\}');
  const shared = new RegExp('\\\\newtheorem\\*?\\s*\\{[A-Za-z*]+\\}\\s*\\[[^\\]]*\\]\\s*\\{' + env + '\\}');
  return direct.test(pre) || shared.test(pre);
}

// Preamble edits on main: packages to load + extra lines placed just before \begin{document}
function preambleAdditions(mSrc, pkgs, extraLines) {
  const end = preambleEnd(mSrc);
  if (end < 0) return [];
  const eol = eolOf(mSrc);
  const out = pkgs.length ? usePackages(mSrc, pkgs).map((e) => ({ ...e, main: true })) : [];
  if (extraLines.length) {
    let at = end;
    while (at > 0 && (mSrc[at - 1] === ' ' || mSrc[at - 1] === '\t')) at--;
    const prefix = at > 0 && mSrc[at - 1] !== '\n' ? eol : '';
    const text = prefix + extraLines.join(eol) + eol;
    const same = out.find((e) => e.s === e.e && e.s === at);
    if (same) same.t += text;
    else out.push({ s: at, e: at, t: text, main: true });
  }
  return out;
}

function nextFreeNumber(texts, prefixes) {
  const taken = new Set();
  for (const t of texts) {
    if (typeof t !== 'string') continue;
    const re = /\\label\s*\{([^}]*)\}/g;
    let m;
    while ((m = re.exec(t))) taken.add(m[1].trim());
  }
  let n = 1;
  while (prefixes.some((p) => taken.has(p + ':' + n))) n++;
  return n;
}

function labelTaken(texts, label) {
  return texts.some((t) => typeof t === 'string' && new RegExp('\\\\label\\s*\\{' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\}').test(t));
}

// ---- 1. Insert Assumption & Proposition Pair ---------------------------------------------------

export function insertAssumptionPropositionEdits(src, selA, selB, mainSrc, allTexts) {
  src = String(src || '');
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const texts = Array.isArray(allTexts) && allTexts.length ? allTexts : [src, mSrc];
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const n = nextFreeNumber(texts, ['assump', 'prop']);
  const assLabel = 'assump:' + n, propLabel = 'prop:' + n;
  const block = [
    '\\begin{assumption}\\label{' + assLabel + '}',
    '  State the assumption here.',
    '\\end{assumption}',
    '',
    '\\begin{proposition}\\label{' + propLabel + '}',
    '  State the proposition here.',
    '\\end{proposition}',
    '\\begin{proof}',
    '  Proof sketch.',
    '\\end{proof}',
  ].join(eol);
  const text = padBlock(src, a, b, block, eol);
  const edits = [{ s: a, e: b, t: text }];

  const { names } = loadedPackages(mSrc);
  const cls = className(mSrc);
  const amsClass = /^(amsart|amsbook|amsproc)$/.test(cls);
  const needPkg = preambleEnd(mSrc) >= 0 && !names.has('amsthm') && !amsClass && !names.has('ntheorem');
  const decls = [];
  if (!hasTheoremDecl(mSrc, 'assumption')) decls.push('\\newtheorem{assumption}{Assumption}');
  if (!hasTheoremDecl(mSrc, 'proposition')) decls.push('\\newtheorem{proposition}{Proposition}');
  const pre = preambleAdditions(mSrc, needPkg ? ['amsthm'] : [], decls);
  edits.push(...pre);
  return {
    edits,
    assLabel,
    propLabel,
    caret: a + text.length,
    addedPkg: needPkg && pre.length > 0,
    addedDecls: decls.map((d) => /\{([a-z]+)\}/.exec(d)[1]),
  };
}

// ---- 2. Insert Notation & Symbols Reference Grid -----------------------------------------------

export function insertNotationGridEdits(src, selA, selB, mainSrc, allTexts) {
  src = String(src || '');
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const texts = Array.isArray(allTexts) && allTexts.length ? allTexts : [src, mSrc];
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  let label = 'tab:notation';
  for (let k = 2; labelTaken(texts, label); k++) label = 'tab:notation' + k;
  const block = [
    '\\begin{table}[htbp]',
    '  \\centering',
    '  \\caption{Summary of Notation}',
    '  \\label{' + label + '}',
    '  \\begin{tabular}{ll}',
    '    \\toprule',
    '    Symbol & Description \\\\'  ,
    '    \\midrule',
    '    $Y_{it}$ & Outcome for unit $i$ in period $t$ \\\\'  ,
    '    $D_{it}$ & Treatment indicator for unit $i$ in period $t$ \\\\'  ,
    '    $\\theta$ & Parameter of interest \\\\'  ,
    '    \\bottomrule',
    '  \\end{tabular}',
    '\\end{table}',
  ].join(eol);
  const text = padBlock(src, a, b, block, eol);
  const edits = [{ s: a, e: b, t: text }];
  const { names } = loadedPackages(mSrc);
  const needPkg = preambleEnd(mSrc) >= 0 && !names.has('booktabs');
  const pre = preambleAdditions(mSrc, needPkg ? ['booktabs'] : [], []);
  edits.push(...pre);
  return { edits, label, caret: a + text.length, addedPkg: needPkg && pre.length > 0 };
}

// ---- 3. Audit Math Packages & Custom Symbols (read-only) ---------------------------------------

function bodyStart(src, masked) {
  const end = preambleEnd(src);
  if (end < 0) return 0;
  const m = /\\begin\{document\}/.exec(masked.slice(end));
  return m ? end + m.index + m[0].length : end;
}

function providesSafe(src, name, end) {
  try { return !!provides(src, name, undefined, end); } catch { return false; }
}

const AMS_CLASSES = /^(amsart|amsbook|amsproc|acmart|beamer)$/;

export function auditMathMacros(src, mainSrc) {
  src = String(src || '');
  const mSrc = typeof mainSrc === 'string' ? mainSrc : src;
  const masked = maskIgnoredExtended(src);
  const mMasked = mSrc === src ? masked : maskIgnoredExtended(mSrc);
  const { end, names } = loadedPackages(mSrc);
  const cls = className(mSrc);
  const has = (n) => names.has(n);
  const amsmathOk = end < 0 || has('amsmath') || has('mathtools') || AMS_CLASSES.test(cls) || providesSafe(mSrc, 'amsmath', end);
  const symbolsOk = end < 0 || has('amssymb') || has('amsfonts') || AMS_CLASSES.test(cls) || providesSafe(mSrc, 'amssymb', end) || providesSafe(mSrc, 'amsfonts', end);
  const bmOk = end < 0 || has('bm') || has('unicode-math');

  // definitions across the main file and this file
  const defs = new Map(); // name -> { pos, kind, f main? }
  const scanDefs = (text, inMain) => {
    const re = /\\(newcommand|renewcommand|providecommand|DeclareRobustCommand|DeclareMathOperator|def|let|newenvironment)(\*)?\s*\{?\s*\\([A-Za-z@]+)/g;
    let m;
    while ((m = re.exec(text))) {
      if (!defs.has(m[3])) defs.set(m[3], { pos: m.index, kind: m[1], inMain, text });
    }
  };
  scanDefs(mMasked, true);
  if (mSrc !== src) scanDefs(masked, false);

  const bs = bodyStart(src, masked);
  const be = masked.indexOf('\\end{document}', bs) >= 0 ? masked.indexOf('\\end{document}', bs) : src.length;

  const rows = [];
  const uses = new Map();
  const pkgFlags = { symbols: [], bm: [], amsmath: [] };
  const undef = new Map();
  const re = /\\([A-Za-z@]+)/g;
  re.lastIndex = bs;
  let m;
  while ((m = re.exec(masked)) && m.index < be) {
    const name = m[1];
    if (/^(mathbb|mathfrak)$/.test(name)) pkgFlags.symbols.push(m.index);
    else if (name === 'bm') pkgFlags.bm.push(m.index);
    else if (name === 'operatorname' || name === 'text') pkgFlags.amsmath.push(m.index);
    if (defs.has(name)) uses.set(name, (uses.get(name) || 0) + 1);
    else if (!KNOWN.has(name) && masked[m.index + 1 + name.length] !== undefined) {
      // undefined custom-looking commands are only reported when they are used in math and never defined
      if (!undef.has(name)) undef.set(name, []);
      undef.get(name).push(m.index);
    }
  }

  let issues = 0;
  const pkgRow = (list, title, detail) => {
    issues++;
    rows.push({ pos: list[0], line: lineOf(src, list[0]), kind: 'missing-pkg', title, detail: 'line ' + lineOf(src, list[0]) + ' · WARN · ' + detail + ' (' + list.length + ' use' + (list.length === 1 ? '' : 's') + ')' });
  };
  if (pkgFlags.symbols.length && !symbolsOk) pkgRow(pkgFlags.symbols, '\\mathbb / \\mathfrak without amssymb or amsfonts', 'load amssymb (or amsfonts) in the preamble');
  if (pkgFlags.bm.length && !bmOk) pkgRow(pkgFlags.bm, '\\bm without the bm package', 'load bm in the preamble');
  if (pkgFlags.amsmath.length && !amsmathOk) pkgRow(pkgFlags.amsmath, '\\operatorname / \\text without amsmath', 'load amsmath in the preamble');

  // custom symbols: defined vs used
  let definedUsed = 0, definedUnused = 0;
  for (const [name, d] of defs) {
    if (!/^(DeclareMathOperator|newcommand|renewcommand|providecommand|def|DeclareRobustCommand)$/.test(d.kind)) continue;
    const u = uses.get(name) || 0;
    const sameFile = d.inMain === (mSrc === src) || d.text === masked;
    if (u) definedUsed++; else definedUnused++;
    const pos = sameFile ? d.pos : 0;
    rows.push({
      pos,
      line: sameFile ? lineOf(src, d.pos) : 1,
      kind: 'defined',
      title: '\\' + name + ' defined by \\' + d.kind,
      detail: (sameFile ? 'line ' + lineOf(src, d.pos) : 'defined in main file') + ' · ' + (u ? 'OK · used ' + u + ' time' + (u === 1 ? '' : 's') : 'NOTE · defined but never used in this file'),
    });
  }

  // undefined commands used inside math
  const mathSpans = mathSpansOf(masked, bs, be);
  const inMath = (i) => mathSpans.some((r) => i > r.s && i < r.e);
  let undefinedCount = 0;
  for (const [name, ps] of undef) {
    const inM = ps.filter(inMath);
    if (!inM.length) continue;
    undefinedCount++;
    issues++;
    rows.push({ pos: inM[0], line: lineOf(src, inM[0]), kind: 'undefined', title: 'Undefined command \\' + name + ' in math', detail: 'line ' + lineOf(src, inM[0]) + ' · WARN · no \\newcommand / \\def / \\DeclareMathOperator for it (' + inM.length + ' use' + (inM.length === 1 ? '' : 's') + ')' });
  }

  rows.sort((x, y) => x.pos - y.pos);
  return { rows, issues, definedUsed, definedUnused, undefinedCount, amsmathOk, symbolsOk, bmOk };
}

function mathSpansOf(masked, from, to) {
  const out = [];
  const envRe = /\\begin\{(equation|equation\*|align|align\*|alignat|alignat\*|gather|gather\*|multline|multline\*|flalign|flalign\*|displaymath|math|eqnarray|eqnarray\*)\}[\s\S]*?(?:\\end\{\1\}|$)/g;
  envRe.lastIndex = from;
  let m;
  while ((m = envRe.exec(masked)) && m.index < to) out.push({ s: m.index, e: Math.min(to, m.index + m[0].length) });
  let i = from;
  while (i < to) {
    const c = masked[i];
    if (c === '\\') {
      const n = masked[i + 1];
      if (n === '(' || n === '[') {
        const k = masked.indexOf(n === '(' ? '\\)' : '\\]', i + 2);
        const e = k >= 0 && k < to ? k + 2 : to;
        out.push({ s: i, e });
        i = e;
        continue;
      }
      i += 2;
      continue;
    }
    if (c === '$') {
      const dbl = masked[i + 1] === '$';
      const open = dbl ? '$$' : '$';
      let k = i + open.length, e = -1;
      while (k < to) {
        if (masked[k] === '\\') { k += 2; continue; }
        if (masked.startsWith(open, k)) { e = k + open.length; break; }
        if (!dbl && masked[k] === '\n' && masked[k + 1] === '\n') break;
        k++;
      }
      if (e < 0) { i += open.length; continue; }
      if (!out.some((r) => i >= r.s && i < r.e)) out.push({ s: i, e });
      i = e;
      continue;
    }
    i++;
  }
  return out;
}

// Standard LaTeX / amsmath / amssymb / common package commands, so undefined-command reports stay quiet
const KNOWN = new Set((
  'documentclass usepackage RequirePackage begin end label ref eqref cref Cref autoref pageref nameref cite citep citet citeauthor citeyear Cite '
  + 'textbf textit texttt textrm textsf textsc textnormal emph underline text textbf mathbf mathrm mathit mathcal mathbb mathfrak mathsf mathtt mathscr boldsymbol bm '
  + 'frac dfrac tfrac cfrac sqrt sum prod int iint oint lim liminf limsup sin cos tan cot sec csc sinh cosh tanh arcsin arccos arctan log ln lg exp det dim ker deg gcd arg Pr '
  + 'max min sup inf mod bmod pmod pod left right big Big bigg Bigg bigl bigr left. right. langle rangle lvert rvert lVert rVert vert Vert lfloor rfloor lceil rceil '
  + 'alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi varpi rho varrho sigma varsigma tau upsilon phi varphi chi psi omega '
  + 'Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega partial nabla infty ell hbar imath jmath Re Im wp aleph prime emptyset varnothing angle triangle '
  + 'cdot cdots ldots dots dotsb dotsc dotsm vdots ddots times div pm mp le leq ge geq ne neq approx sim simeq equiv cong propto ll gg subset supset subseteq supseteq '
  + 'in notin ni subset mid nmid parallel perp models vdash dashv forall exists nexists neg lnot land lor wedge vee cap cup setminus smallsetminus oplus otimes odot '
  + 'to rightarrow leftarrow leftrightarrow Rightarrow Leftarrow Leftrightarrow mapsto longrightarrow longleftarrow implies iff gets hookrightarrow uparrow downarrow '
  + 'hat tilde bar vec dot ddot check breve acute grave widehat widetilde overline underline overbrace underbrace overrightarrow overleftarrow '
  + 'operatorname DeclareMathOperator newcommand renewcommand providecommand def let newenvironment renewenvironment newtheorem theoremstyle '
  + 'section subsection subsubsection paragraph subparagraph chapter part appendix title author date maketitle thanks footnote footnotemark footnotetext '
  + 'item itemize enumerate description caption centering includegraphics input include bibliographystyle bibliography addbibresource printbibliography '
  + 'hspace vspace hfill vfill quad qquad enspace , ; : !  newline newpage clearpage pagebreak linebreak noindent indent par smallskip medskip bigskip '
  + 'hline cline toprule midrule bottomrule multicolumn multirow tabular tabularx array table figure equation align gather multline split cases matrix pmatrix bmatrix '
  + 'displaystyle textstyle scriptstyle scriptscriptstyle limits nolimits binom choose atop stackrel overset underset substack '
  + 'color textcolor colorbox pagecolor definecolor href url nolinkurl hypersetup hyperref autoref nameref topsep '
  + 'LaTeX TeX today S P dag ddag copyright pounds dots ldots '
  + 'top bot ast star circ bullet o circ diamond triangleleft triangleright sqsubseteq sqsupseteq sqcup sqcap amalg wr Box Box '
  + 'leftarrows rightleftarrows leftrightarrows iff longmapsto hookleftarrow nearrow searrow swarrow nwarrow updownarrow '
  + 'leqslant geqslant prec succ preceq succeq asymp doteq triangleq coloneqq eqcolon '
  + 'mathbbm mathds bm boldmath unboldmath DeclareSymbolFont '
  + 'DeclareOption ProcessOptions ProvidesPackage ProvidesClass NeedsTeXFormat '
  + 'itemsep parsep linespread setlength addtolength setcounter addtocounter stepcounter refstepcounter value thepage newcounter arabic roman Roman alph Alph '
  + 'tableofcontents listoffigures listoftables newpage enlargethispage pagestyle thispagestyle pagenumbering '
  + 'verb verb* lstinline lstset textsuperscript textsubscript textdegree '
  + 'intertext shortintertext qed qedhere qedsymbol proof '
  + 'DeclareMathOperator* DeclarePairedDelimiter xspace '
  + 'and or not '
  + 'rule hrule vrule strut phantom hphantom vphantom smash raisebox mbox hbox makebox fbox framebox parbox minipage '
  + 'newcommandx DeclareRobustCommand providecommand* DeclareMathAlphabet DeclareMathVersion '
  + 'DeclareMathSizes DeclareMathDelimiter '
  + 'textls microtypesetup '
  + 'setcounter* numberwithin numberwithin* '
  + ''
).split(/\s+/).filter(Boolean));
// (KNOWN above is a list of common commands; keep it free of stray tokens)
KNOWN.delete('mathbb{');

export function openMathMacrosAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const mainSrc = app.src(app.main);
  const r = auditMathMacros(src, typeof mainSrc === 'string' ? mainSrc : src);
  if (!r.rows.length) {
    if (app.toast) app.toast('No math package issues or custom symbols found in this document.');
    return true;
  }
  const summary = 'Math macros: ' + r.definedUsed + ' custom used, ' + r.definedUnused + ' unused'
    + ' · ' + r.undefinedCount + ' undefined · ' + r.issues + ' issue' + (r.issues === 1 ? '' : 's');
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-mathmacro-audit52', 'Audit Math Packages & Custom Symbols', summary, rows, 'No math package issues or custom symbols found.');
}
