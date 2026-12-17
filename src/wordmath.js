// Typing math in the equation field (MathLive) as Word's equation editor takes it: \name and Space,
// Word's names and ASCII shortcuts, scripts and fractions; and the field's LaTeX put back in the document's spelling.
import { fenceSource, unfence, tallTest, OPEN_KEY, CLOSE_KEY, MATCH, isBar, sameClose } from './fences.js';

// Where a selection goes when a command is typed over it: the base, not an index or label.
export function wrapSlot(tex) {
  if (/^\\(overset|underset|stackrel)\{#\?\}\{#\?\}$/.test(tex)) return tex.replace(/\{#\?\}$/, '{#@}');
  if (/^\\sqrt\[#\?\]/.test(tex)) return tex.replace('{#?}', '{#@}');
  // (an arrow with words below and above: the selection is the words above, as with no words below)
  if (/^\\x(right|left)arrow\[#\?\]\{#\?\}$/.test(tex)) return tex.replace('{#?}', '{#@}');
  return tex.replace('#?', '#@');
}

// A slash before a relation negates it (Word: a/=b is a≠b, x/\in A is x∉A).
const NEGATE = {
  '=': '\\neq', '<': '\\nless', '>': '\\ngtr', '\\in': '\\notin', '\\ni': '\\not\\ni', '\\equiv': '\\not\\equiv',
  '\\sim': '\\nsim', '\\simeq': '\\not\\simeq', '\\approx': '\\not\\approx', '\\cong': '\\ncong',
  '\\le': '\\nleq', '\\leq': '\\nleq', '\\ge': '\\ngeq', '\\geq': '\\ngeq', '\\subset': '\\not\\subset', '\\supset': '\\not\\supset',
  '\\subseteq': '\\nsubseteq', '\\supseteq': '\\nsupseteq', '\\mid': '\\nmid', '\\parallel': '\\nparallel', '\\exists': '\\nexists',
  '\\rightarrow': '\\nrightarrow', '\\leftarrow': '\\nleftarrow', '\\Rightarrow': '\\nRightarrow', '\\Leftarrow': '\\nLeftarrow',
  '\\leftrightarrow': '\\nleftrightarrow', '\\Leftrightarrow': '\\nLeftrightarrow', '\\prec': '\\nprec', '\\succ': '\\nsucc',
  '\\vdash': '\\nvdash', '\\models': '\\not\\models', '\\to': '\\nrightarrow'
};
// Word-style equation typing on top of a MathLive field:
//   \name + Space (or Enter, Tab, any symbol) converts, like Word's Math AutoCorrect
//   function names (sin, max, lim ...) turn upright once a non-letter follows, as in Word
//   Space leaves a superscript, subscript, fraction part or root, one level at a time
//   in display math, subscripts after max, min, lim, sup, inf, argmax ... sit below
//   ASCII pairs like -> <= != +- convert as in Word

// Word Math AutoCorrect names that LaTeX spells the same way.
const SAME = ('alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi varpi rho varrho ' +
  'sigma varsigma tau upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega ' +
  'aleph beth gimel daleth hbar ell wp Re Im imath jmath infty partial nabla emptyset ' +
  'amalg ast bullet cap cup cdot circ diamond div mp pm odot ominus oplus otimes setminus sqcap sqcup star times uplus vee wedge wr ' +
  'bigcap bigcup bigodot bigoplus bigotimes bigsqcup biguplus bigvee bigwedge coprod prod sum int iint iiint oint ' +
  'approx asymp bowtie cong dashv doteq equiv frown ge geq gg in le leq ll mid models ne neq ni notin parallel perp prec preceq ' +
  'propto sim simeq smile sqsubseteq subset subseteq succ succeq top bot vdash ' +
  'downarrow Downarrow gets hookleftarrow hookrightarrow leftarrow Leftarrow leftharpoondown leftharpoonup leftrightarrow ' +
  'Leftrightarrow Longleftarrow Longleftrightarrow Longrightarrow mapsto nearrow nwarrow rightarrow Rightarrow rightharpoondown ' +
  'rightharpoonup searrow swarrow to uparrow Uparrow updownarrow Updownarrow ' +
  'angle because therefore exists forall boxdot boxminus boxplus clubsuit diamondsuit heartsuit spadesuit ' +
  'cdots ddots ldots vdots langle rangle lceil rceil lfloor rfloor').split(' ');

// Word names that LaTeX spells differently, or that need empty slots (#?). '' means Word's
// entry is layout glue with no LaTeX counterpart, so it inserts nothing.
// commands whose argument is letters, not a formula: typed as LaTeX they are written whole at
// their } (installWordTyping); the field's own box for them lost the font
const TEXT_ARG = new Set(['text', 'textrm', 'textbf', 'textit', 'textsf', 'texttt', 'textup', 'mbox', 'mathrm', 'mathbf', 'mathbb', 'mathcal',
  'mathfrak', 'mathit', 'mathsf', 'mathtt', 'mathscr', 'operatorname', 'boldsymbol', 'bm']);
// the math alphabets among them: named with a Space, as \mathbb R, they take the one letter after
// it, as TeX reads \mathbb R^n (\mathbb{R}^n); \text and the rest collect words up to their }
const ONE_ARG = new Set(['mathrm', 'mathbf', 'mathbb', 'mathcal', 'mathfrak', 'mathit', 'mathsf', 'mathtt', 'mathscr', 'boldsymbol', 'bm']);
// and those whose argument is a name: it ends where a name does, at the first key that is no letter

const WORD = {
  // structures
  sqrt: '\\sqrt{#?}', cbrt: '\\sqrt[3]{#?}', qdrt: '\\sqrt[4]{#?}', root: '\\sqrt[#?]{#?}',
  frac: '\\frac{#?}{#?}', dfrac: '\\dfrac{#?}{#?}', tfrac: '\\tfrac{#?}{#?}', over: '\\frac{#?}{#?}', binom: '\\binom{#?}{#?}',
  atop: '{#?\\atop #?}', above: '\\overset{#?}{#?}', below: '\\underset{#?}{#?}',
  sdiv: '/', sdivide: '/', ldiv: '/', ldivide: '/',
  matrix: '\\begin{matrix}#?&#?\\\\#?&#?\\end{matrix}', pmatrix: '\\begin{pmatrix}#?&#?\\\\#?&#?\\end{pmatrix}',
  bmatrix: '\\begin{bmatrix}#?&#?\\\\#?&#?\\end{bmatrix}', Bmatrix: '\\begin{Bmatrix}#?&#?\\\\#?&#?\\end{Bmatrix}',
  vmatrix: '\\begin{vmatrix}#?&#?\\\\#?&#?\\end{vmatrix}', Vmatrix: '\\begin{Vmatrix}#?&#?\\\\#?&#?\\end{Vmatrix}',
  cases: '\\begin{cases}#?&#?\\\\#?&#?\\end{cases}', eqarray: '\\begin{aligned}#?&=#?\\\\#?&=#?\\end{aligned}',
  identitymatrix: '\\begin{pmatrix}1&0&0\\\\0&1&0\\\\0&0&1\\end{pmatrix}',
  box: '\\boxed{#?}', rect: '\\boxed{#?}', boxed: '\\boxed{#?}',
  left: '(', open: '(', begin: '(',
  right: '', close: '', end: '', middle: '', of: '', naryand: '', funcapply: '', itimes: '', zwsp: '', zwnj: '', break: '', eqno: '', j: '',
  // fonts and text
  text: '\\text{#?}', mathrm: '\\mathrm{#?}', mathbf: '\\mathbf{#?}', mathbb: '\\mathbb{#?}', mathcal: '\\mathcal{#?}',
  mathfrak: '\\mathfrak{#?}', mathit: '\\mathit{#?}', mathsf: '\\mathsf{#?}', mathtt: '\\mathtt{#?}',
  boldsymbol: '\\boldsymbol{#?}', bm: '\\boldsymbol{#?}', operatorname: '\\operatorname{#?}',
  // accents and over/under marks
  acute: '\\acute{#?}', grave: '\\grave{#?}', breve: '\\breve{#?}', check: '\\check{#?}', dot: '\\dot{#?}', ddot: '\\ddot{#?}',
  dddot: '\\dddot{#?}', ddddot: '\\ddddot{#?}', hat: '\\hat{#?}', widehat: '\\widehat{#?}', tilde: '\\tilde{#?}',
  widetilde: '\\widetilde{#?}', bar: '\\bar{#?}', Bar: '\\overline{\\overline{#?}}', vec: '\\vec{#?}', hvec: '\\vec{#?}',
  rhvec: '\\vec{#?}', lhvec: '\\overleftarrow{#?}', lvec: '\\overleftarrow{#?}', tvec: '\\overleftrightarrow{#?}',
  overleftarrow: '\\overleftarrow{#?}', overrightarrow: '\\overrightarrow{#?}', overleftrightarrow: '\\overleftrightarrow{#?}',
  overbar: '\\overline{#?}', overline: '\\overline{#?}', underbar: '\\underline{#?}', underline: '\\underline{#?}',
  ubar: '\\underline{#?}', Ubar: '\\underline{\\underline{#?}}', overbrace: '\\overbrace{#?}', underbrace: '\\underbrace{#?}',
  overbracket: '\\overbrace{#?}', underbracket: '\\underbrace{#?}', overparen: '\\overset{\\frown}{#?}',
  overshell: '\\overset{\\frown}{#?}', underparen: '\\underset{\\smile}{#?}', undershell: '\\underset{\\smile}{#?}',
  // phantoms and smash
  phantom: '\\phantom{#?}', hphantom: '\\hphantom{#?}', vphantom: '\\vphantom{#?}', smash: '\\smash{#?}',
  asmash: '\\smash[t]{#?}', dsmash: '\\smash[b]{#?}', hsmash: '\\mathrlap{#?}',
  // spaces
  hairsp: '\\,', thinsp: '\\,', medsp: '\\:', thicksp: '\\;', vthicksp: '\\;\\,', ensp: '\\enspace', emsp: '\\quad',
  nbsp: '~', dots: '\\ldots', quad: '\\quad', qquad: '\\qquad',
  // letters, constants, units
  G: '\\Gamma', o: 'o', O: '\\mathrm{O}', Alpha: '\\mathrm{A}', Beta: '\\mathrm{B}', Epsilon: '\\mathrm{E}', Zeta: '\\mathrm{Z}',
  Eta: '\\mathrm{H}', Iota: '\\mathrm{I}', Kappa: '\\mathrm{K}', Mu: '\\mathrm{M}', Nu: '\\mathrm{N}', Omicron: '\\mathrm{O}',
  omicron: 'o', Rho: '\\mathrm{P}', Tau: '\\mathrm{T}', Chi: '\\mathrm{X}', bet: '\\beth', dalet: '\\daleth',
  inc: '\\Delta', dd: '\\mathrm{d}', Dd: '\\mathrm{D}', ee: '\\mathrm{e}', ii: '\\mathrm{i}', jj: '\\mathrm{j}',
  degree: '^{\\circ}', degc: '^{\\circ}\\mathrm{C}', degf: '^{\\circ}\\mathrm{F}',
  prime: '^{\\prime}', pprime: '^{\\prime\\prime}', ppprime: '^{\\prime\\prime\\prime}', pppprime: '^{\\prime\\prime\\prime\\prime}',
  emptyset: '\\emptyset', varnothing: '\\varnothing',
  // relations, operators, brackets
  Deltaeq: '\\triangleq', defeq: '\\stackrel{\\mathrm{def}}{=}', ratio: ':', superset: '\\supset', superseteq: '\\supseteq',
  sqsuperseteq: '\\sqsupseteq', notcontain: '\\not\\ni', notelement: '\\notin', vbar: '\\vert', vert: '\\vert', Vert: '\\Vert',
  bra: '\\langle', ket: '\\rangle', Rangle: '\\rangle\\!\\rangle', Langle: '\\langle\\!\\langle', lbbrack: '\\llbracket',
  Rbrack: '\\rrbracket', rbbrack: '\\rrbracket', lbrack: '[', rbrack: ']', lbrace: '\\{', rbrace: '\\}',
  lmoust: '\\lmoustache', rmoust: '\\rmoustache', lrhar: '\\leftrightharpoons', rlhar: '\\rightleftharpoons', rddots: '\\iddots',
  coint: '\\oint', aoint: '\\oint', oiint: '\\oiint', iiiint: '\\iiiint',
  norm: '\\mleft\\lVert #?\\mright\\rVert', abs: '\\mleft\\lvert #?\\mright\\rvert', floor: '\\mleft\\lfloor #?\\mright\\rfloor', ceil: '\\mleft\\lceil #?\\mright\\rceil',
  // formulas Word ships in its list
  quadratic: 'x=\\frac{-b\\pm\\sqrt{b^{2}-4ac}}{2a}',
  binomial: '(a+b)^{n}=\\sum_{k=0}^{n}\\binom{n}{k}a^{k}b^{n-k}',
  integral: '\\frac{1}{2\\pi}\\int_{0}^{2\\pi}\\frac{d\\theta}{a+b\\sin\\theta}=\\frac{1}{\\sqrt{a^{2}-b^{2}}}',
  limit: '\\lim_{n\\to\\infty}\\left(1+\\frac{1}{n}\\right)^{n}=e'
};

// Word's recognized function names: typed as plain letters, set upright once a non-letter follows.
const FUNCS = ['arccos', 'arccot', 'arccsc', 'arcsec', 'arcsin', 'arctan', 'arg', 'cos', 'cosh', 'cot', 'coth', 'csc', 'csch', 'def',
  'deg', 'det', 'dim', 'exp', 'gcd', 'hom', 'inf', 'ker', 'lg', 'lim', 'liminf', 'limsup', 'ln', 'log', 'max', 'min', 'mod', 'Pr',
  'sec', 'sech', 'sin', 'sinh', 'sup', 'tan', 'tanh', 'argmax', 'argmin'];
const TEX_FUNCS = new Set(['arccos', 'arcsin', 'arctan', 'arg', 'cos', 'cosh', 'cot', 'coth', 'csc', 'deg', 'det', 'dim', 'exp', 'gcd',
  'hom', 'inf', 'ker', 'lg', 'lim', 'ln', 'log', 'max', 'min', 'Pr', 'sec', 'sin', 'sinh', 'sup', 'tan', 'tanh']);
// LaTeX operators with limits that MathLive only knows as macros. A macro cannot carry
// limits in the field, so the field holds the \operatorname* form and the source keeps the name.
const BUILTIN_OPS = { liminf: '\\operatorname*{lim\\,inf}', limsup: '\\operatorname*{lim\\,sup}', injlim: '\\operatorname*{inj\\,lim}', projlim: '\\operatorname*{proj\\,lim}' };
// Real operators MathLive sets with side scripts even in display math, where LaTeX puts them below.
const SIDE_FIX = /\\(sup|inf|gcd|Pr)(?![A-Za-z])(?!\s*\\(?:no)?limits(?![A-Za-z]))/g;
const SIDE_UNFIX = /\\(sup|inf|gcd|Pr)\\limits(?![A-Za-z])/g;

// What people type most comes first in suggestions.
const COMMON = [
  'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta', 'eta', 'theta', 'vartheta', 'iota', 'kappa', 'lambda', 'mu', 'nu', 'xi',
  'pi', 'rho', 'sigma', 'tau', 'upsilon', 'phi', 'varphi', 'chi', 'psi', 'omega', 'Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma',
  'Phi', 'Psi', 'Omega', 'sum', 'prod', 'int', 'iint', 'oint', 'lim', 'max', 'min', 'sup', 'inf', 'argmax', 'argmin', 'sqrt', 'cbrt', 'frac',
  'infty', 'partial', 'nabla', 'pm', 'mp', 'times', 'div', 'cdot', 'circ', 'le', 'ge', 'ne', 'approx', 'equiv', 'sim', 'simeq', 'cong',
  'propto', 'll', 'gg', 'in', 'notin', 'subset', 'subseteq', 'supset', 'supseteq', 'cup', 'cap', 'setminus', 'emptyset', 'forall', 'exists',
  'neg', 'land', 'lor', 'to', 'rightarrow', 'leftarrow', 'Rightarrow', 'Leftarrow', 'Leftrightarrow', 'iff', 'implies', 'mapsto', 'ldots',
  'cdots', 'vdots', 'ddots', 'degree', 'hat', 'bar', 'overline', 'tilde', 'vec', 'dot', 'ddot', 'mathbb', 'mathcal', 'mathrm', 'mathbf',
  'text', 'matrix', 'pmatrix', 'bmatrix', 'cases', 'binom', 'log', 'ln', 'exp', 'sin', 'cos', 'tan', 'det', 'perp', 'parallel', 'angle',
  'ell', 'hbar', 'Re', 'Im', 'aleph', 'langle', 'rangle', 'lfloor', 'rfloor', 'lceil', 'rceil', 'norm', 'abs', 'dd', 'inc', 'therefore',
  'because', 'top', 'bot', 'oplus', 'otimes', 'star', 'ast', 'dagger', 'prime', 'qquad', 'quad', 'overbrace', 'underbrace', 'above', 'below'
];
const NAMES = [...new Set([...COMMON, ...SAME, ...Object.keys(WORD), ...FUNCS, ...Object.keys(BUILTIN_OPS)])];

const ALPHA = { double: '\\mathbb', fraktur: '\\mathfrak', script: '\\mathcal' };
function alphabet(name) {
  const m = /^(double|fraktur|script)([A-Za-z])$/.exec(name);
  if (!m) return null;
  if (m[1] !== 'fraktur' && !/[A-Z]/.test(m[2])) return null; // LaTeX has no lowercase blackboard or calligraphic letters
  return ALPHA[m[1]] + '{' + m[2] + '}';
}

// MathLive's own inline shortcuts minus surprises. Letters never convert on their own (Word
// needs a backslash), function names are handled by the typing rules, and anything that
// would not compile in plain LaTeX is replaced.
const DROP = new Set(['*', '**', '***', '//', '@', '^^', '^^^', '-:', '&&', '::', '\\\\', '?=']);
const BRACKETY = /[()[\]{}|]/; // typed brackets and bars are handled by the typing rules, not shortcuts
const ASCII = {
  '->': '\\to', '<-': '\\leftarrow', '=>': '\\Rightarrow', '<=>': '\\Leftrightarrow', '<->': '\\leftrightarrow',
  '<=': '\\le', '>=': '\\ge', '!=': '\\ne', '+-': '\\pm', '-+': '\\mp', '~=': '\\cong', '~~': '\\approx', '<<': '\\ll', '>>': '\\gg',
  '...': '\\ldots', ':=': '\\coloneqq', '==': '\\equiv', "''": '^{\\prime\\prime}', "'''": '^{\\prime\\prime\\prime}',
  "''''": '^{\\prime\\prime\\prime\\prime}', '∆': '\\Delta', '∂': '\\partial', 'Ω': '\\Omega', 'µ': '\\mu'
};
export function wordShortcuts(defaults) {
  const out = {};
  for (const [k, v] of Object.entries(defaults || {})) {
    if (/[A-Za-z]/.test(k) || DROP.has(k) || BRACKETY.test(k)) continue;
    out[k] = v;
  }
  return { ...out, ...ASCII };
}

// Packages a few Word symbols need beyond amsmath and amssymb.
export const PACKAGES = { llbracket: 'stmaryrd', rrbracket: 'stmaryrd', iddots: 'mathdots', oiint: 'esint', coloneqq: 'mathtools', mathrlap: 'mathtools' };

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const argCount = (def) => { let n = 0; String(def).replace(/#(\d)/g, (m, d) => { n = Math.max(n, +d); return m; }); return n; };

// The field writes a few things in ways LaTeX does not take, or not the way they were
// written: put them back.
const BIG_OPS = 'int|iint|iiint|iiiint|oint|oiint|sum|prod|coprod|bigcup|bigcap|bigoplus|bigotimes|bigodot|biguplus|bigsqcup|bigvee|bigwedge';
export function tidy(s) {
  s = s.replace(/\\placeholder(?:\[[^\]]*\])?\{[^{}]*\}/g, ''); // empty slots left unfilled
  // the field writes \middle{|}, which TeX stops at (a delimiter, not a group, follows \middle)
  s = s.replace(/\\middle\{(\\[A-Za-z]+|\\[|{}]|[|/()[\]<>.])\}/g, (m, d) => '\\middle' + (/^\\[A-Za-z]/.test(d) ? d + ' ' : d));
  s = s.replace(/\\doubleprime(?![A-Za-z])/g, '\\prime\\prime');
  s = s.replace(/\^\{((?:\\prime)+)\}/g, (m, p) => "'".repeat(p.length / 6));
  s = s.replace(new RegExp('\\{\\\\(' + BIG_OPS + ')\\}([A-Za-z])?', 'g'), (m, n, next) => '\\' + n + (next ? ' ' + next : ''));
  s = s.replace(/\\operatorname(\*?)\{\\mathrm\{([^{}]*)\}\}/g, '\\operatorname$1{$2}');
  s = s.replace(/\\bm\{/g, '\\boldsymbol{').replace(/\\wmbm\{/g, '\\bm{').replace(/\\wmbsym\{/g, '\\boldsymbol{');
  // \! is a math-only command; inside \text it is just "!"
  let i = s.indexOf('\\text{');
  while (i >= 0) {
    let d = 0, j = i + 5;
    for (; j < s.length; j++) {
      const c = s[j];
      if (c === '\\') { j++; continue; }
      if (c === '{') d++;
      else if (c === '}' && --d === 0) break;
    }
    const inner = s.slice(i + 6, j).replace(/\\!/g, '!');
    s = s.slice(0, i + 6) + inner + s.slice(j);
    i = s.indexOf('\\text{', i + 6 + inner.length);
  }
  return s;
}
// Field macros that keep \bm and \boldsymbol as written (MathLive would rename them).
export const FIELD_MACROS = {
  wmbm: { def: '\\bm{#1}', args: 1, captureSelection: true, expand: false },
  wmbsym: { def: '\\bm{#1}', args: 1, captureSelection: true, expand: false }
};

// Source LaTeX <-> what the field holds. `ops` maps user operator macros with limits
// (\DeclareMathOperator*) to their field form; `fieldMacros` are the macros the field knows.
export function makeDialect({ display, ops = {}, operators = [], fieldMacros = [], tallMacros = null, optMacros = null }) {
  const isTall = tallTest(display, tallMacros);
  const all = { ...BUILTIN_OPS, ...ops };
  const opNames = Object.keys(all).sort((a, b) => b.length - a.length);
  const byDef = Object.keys(all).sort((a, b) => all[b].length - all[a].length);
  const opRe = opNames.length ? new RegExp('\\\\(' + opNames.map(esc).join('|') + ')(?![A-Za-z])', 'g') : null;
  const macroLimits = fieldMacros.length ? new RegExp('\\\\(' + fieldMacros.map(esc).join('|') + ')(?![A-Za-z])\\s*\\\\(?:no)?limits(?![A-Za-z])', 'g') : null;
  const userOps = new Set(operators);
  return {
    toField(s) {
      s = s.replace(/\\(bm|boldsymbol)(?![A-Za-z])\s*\{/g, (m, n) => (n === 'bm' ? '\\wmbm{' : '\\wmbsym{'));
      if (opRe) s = s.replace(opRe, (m, n) => all[n]);
      if (display) s = s.replace(SIDE_FIX, (m, n) => '\\' + n + '\\limits');
      if (macroLimits) s = s.replace(macroLimits, (m, n) => '\\' + n); // MathLive drops scripts after a macro with \limits
      return fenceSource(s, optMacros, isTall);
    },
    fromField(s) {
      s = unfence(tidy(s), isTall);
      if (display) s = s.replace(SIDE_UNFIX, (m, n) => '\\' + n);
      for (const n of byDef) {
        const d = all[n];
        let i = s.indexOf(d);
        while (i >= 0) {
          const next = s.charAt(i + d.length);
          const rep = '\\' + n + (/[A-Za-z]/.test(next) ? ' ' : '');
          s = s.slice(0, i) + rep + s.slice(i + d.length);
          i = s.indexOf(d, i + rep.length);
        }
      }
      return s;
    },
    // The field form of a function or operator name, or null if it is not one.
    func(name) {
      if (ops[name]) return ops[name];
      if (userOps.has(name)) return '\\' + name;
      if (BUILTIN_OPS[name]) return BUILTIN_OPS[name];
      if (name === 'argmax' || name === 'argmin') return '\\operatorname*{arg\\,' + name.slice(3) + '}';
      if (!FUNCS.includes(name)) return null;
      if (display && /^(sup|inf|gcd|Pr)$/.test(name)) return '\\' + name + '\\limits';
      if (TEX_FUNCS.has(name)) return '\\' + name;
      if (name === 'mod') return '\\bmod';
      return '\\operatorname{' + name + '}';
    },
    recognizes(word) {
      return (FUNCS.includes(word) || userOps.has(word) || !!ops[word]) && word.length > 1;
    }
  };
}

// Split document macros for the field: operators with limits get expanded (see makeDialect),
// other operators are recognized by name as you type.
export function classifyMacros(macros) {
  const ops = {}, operators = [], plain = {};
  for (const [k, v] of Object.entries(macros || {})) {
    if (/^\\operatorname\*\{[^{}]*\}$/.test(v)) { ops[k] = v; continue; }
    if (/^\\operatorname\{[^{}]*\}$/.test(v) && k.length > 1) operators.push(k);
    plain[k] = v;
  }
  return { ops, operators, plain };
}

export function resolveCommand(name, macros, dialect) {
  if (!name) return null;
  const f = dialect && dialect.func(name);
  if (f && !(macros && macros[name] && !dialect.recognizes(name))) return f;
  if (macros && macros[name]) return '\\' + name + '{#?}'.repeat(argCount(macros[name]));
  if (Object.prototype.hasOwnProperty.call(WORD, name)) return WORD[name];
  const a = alphabet(name);
  if (a) return a;
  return '\\' + name;
}

// Whether \name means something only in a formula (\alpha, \frac, \sum, \mathbb, \sin): typed in
// the text it opens one (the insert list, src/app.js runPalette), as LaTeX takes it nowhere else
// (\o and \O are the letters ø and Ø in text, \quad and \qquad its spaces, \dots dots in both:
// a formula for them was wrong, $\o$ an error; review L5)
export function mathOnly(name) {
  if (!name || /^(ldots|dots|o|O|quad|qquad|mbox)$/.test(name) || /^text/.test(name)) return false;
  return SAME.includes(name) || FUNCS.includes(name) || (Object.prototype.hasOwnProperty.call(WORD, name) && WORD[name] !== '') || /^math[a-z]+$/.test(name);
}

// Every name the typing rules know, with what it inserts (for the help list and tests).
export function wordTable(dialect) {
  const out = [];
  for (const n of [...SAME, ...Object.keys(WORD), ...FUNCS]) out.push([n, resolveCommand(n, null, dialect)]);
  return out.filter(([, t], i, a) => a.findIndex((x) => x[0] === out[i][0]) === i && t != null);
}
export const WORD_GROUPS = [
  ['Greek', 'alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi o pi varpi rho varrho sigma varsigma tau upsilon phi varphi chi psi omega G Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega'],
  ['Structures', 'frac sqrt cbrt qdrt root binom atop above below matrix pmatrix bmatrix vmatrix cases eqarray box rect left norm abs floor ceil text identitymatrix'],
  ['Accents', 'hat bar Bar vec tilde dot ddot dddot acute grave breve check overline underline Ubar overbrace underbrace overparen underparen tvec lvec'],
  ['Big operators', 'sum prod coprod int iint iiint iiiint oint oiint bigcup bigcap bigoplus bigotimes bigodot biguplus bigsqcup bigvee bigwedge'],
  ['Functions (no backslash needed)', 'sin cos tan sec csc cot sinh cosh tanh coth sech csch arcsin arccos arctan arcsec arccsc arccot exp ln log lg lim liminf limsup max min sup inf argmax argmin det dim ker deg arg gcd hom mod Pr def'],
  ['Relations', 'le ge ne approx equiv sim simeq cong propto ll gg prec succ preceq succeq doteq Deltaeq defeq asymp models vdash dashv perp parallel mid in notin ni notcontain subset subseteq superset superseteq sqsubseteq sqsuperseteq'],
  ['Arrows', 'to gets rightarrow leftarrow Rightarrow Leftarrow leftrightarrow Leftrightarrow Longrightarrow Longleftarrow Longleftrightarrow mapsto uparrow downarrow updownarrow Uparrow Downarrow Updownarrow nearrow nwarrow searrow swarrow hookleftarrow hookrightarrow leftharpoonup leftharpoondown rightharpoonup rightharpoondown lrhar'],
  ['Operators', 'pm mp times div cdot circ ast star bullet oplus ominus otimes odot cap cup sqcap sqcup uplus setminus wedge vee amalg wr boxplus boxminus boxdot'],
  ['Brackets', 'langle rangle bra ket lbrace rbrace lfloor rfloor lceil rceil lbbrack Rbrack lmoust rmoust vert Vert'],
  ['Symbols', 'infty partial nabla emptyset forall exists therefore because angle aleph beth gimel daleth hbar ell wp Re Im imath jmath inc degree degc degf prime pprime dd ee ii jj cdots ldots vdots ddots rddots clubsuit diamondsuit heartsuit spadesuit'],
  ['Spaces', 'thinsp medsp thicksp ensp emsp quad qquad nbsp'],
  ['Phantoms', 'phantom hphantom vphantom smash asmash dsmash hsmash'],
  ['Formulas', 'quadratic binomial integral limit'],
  ['Letter styles', 'doubleR frakturg scriptL mathbb mathcal mathfrak mathbf mathrm']
];

function suggestions(prefix, macros) {
  const pool = [...new Set([...COMMON, ...Object.keys(macros || {}), ...NAMES])];
  const p = prefix.toLowerCase();
  const exact = pool.filter((x) => x === prefix);
  const starts = pool.filter((x) => x !== prefix && x.startsWith(prefix));
  const ci = pool.filter((x) => !x.startsWith(prefix) && x.toLowerCase().startsWith(p));
  const out = [...exact, ...starts, ...ci];
  const fam = ['double', 'fraktur', 'script'].find((w) => prefix.length >= 3 && (w.startsWith(prefix) || prefix.startsWith(w)));
  if (fam) {
    const ex = prefix.length > fam.length ? [prefix] : fam === 'fraktur' ? ['frakturg', 'frakturA'] : fam === 'double' ? ['doubleR', 'doubleN', 'doubleZ'] : ['scriptL', 'scriptF'];
    const at = prefix.length > fam.length ? 0 : Math.min(out.length, 2);
    out.splice(at, 0, ...ex.filter((e) => alphabet(e) && !out.includes(e)));
  }
  return out.slice(0, 6);
}

// Word-sized pairs live in the field as \mleft...\mright. MathLive spaces those like a closing
// bracket, which is right after a symbol, f(x), but squeezes a+(b). After an operator,
// relation or at the start, set them like \left...\right instead. Rendering only.
const ORDISH = new Set(['mord', 'mclose', 'subsup', 'leftright', 'genfrac', 'surd', 'accent', 'overunder', 'box', 'enclose', 'macro', 'mop', 'operator', 'extensible-symbol']);
let fencePatched = false;
function patchFenceSpacing(mf) {
  if (fencePatched) return;
  try {
    const keep = mf.getValue('latex');
    mf.setValue('\\mleft(x\\mright)', { silenceNotifications: true, mode: 'math' });
    const lr = mf._mathfield.model.atoms.find((a) => a.type === 'leftright');
    mf.setValue(keep, { silenceNotifications: true, mode: 'math' });
    const proto = lr && Object.getPrototypeOf(lr);
    if (!proto || typeof proto.render !== 'function') return;
    const render = proto.render;
    proto.render = function (ctx) {
      const prev = this.leftSibling;
      const afterSymbol = prev && prev.type !== 'first' && ORDISH.has(prev.type);
      if (this.variant !== 'mleft...mright' || afterSymbol) return render.call(this, ctx);
      this.variant = 'left...right';
      try { return render.call(this, ctx); } finally { this.variant = 'mleft...mright'; }
    };
    fencePatched = true;
  } catch (e) { /* spacing stays MathLive's */ }
}

// The field's LaTeX, with brackets still waiting for their partner written as one-sided
// (MathLive would otherwise write the partner the user has not typed).
// What the field's own model writes. Right after setValue, getValue('latex') hands back the
// text it was given (MathLive 0.110), which hides what the field could not read.
export function modelValue(mf) {
  try { const n = mf.lastOffset; if (n >= 0) return mf.getValue(0, n, 'latex'); } catch (e) { /* older MathLive */ }
  return mf.getValue('latex');
}

export function fieldValue(mf) {
  const waiting = [];
  try {
    for (const a of mf._mathfield.model.atoms) if (a.type === 'leftright' && a.rightDelim === '?') { waiting.push(a); a.rightDelim = '.'; }
  } catch (e) { /* older MathLive */ }
  try { return mf.getValue('latex'); } finally { for (const a of waiting) a.rightDelim = '?'; }
}

// Attach Word typing rules to a MathLive field. `renderTex(tex)` returns HTML for previews.
export function installWordTyping(mf, opts) {
  let buf = null; // the command being typed, without the backslash
  let pick = 0;
  // LaTeX typed as in Overleaf (docs/handoff/POWER-USER.md, 3): a command whose argument is
  // letters (\mathbb{R}, \text{if }) collects them here and is written whole at its }; the
  // field's own boxes lost the font, so \mathbb{R} came out as R
  let arg = null; // { name, text, depth }
  // the boxes a command's { opened (\frac{a}{b}): } goes to its next box, or out of it
  let boxes = [];
  const chip = document.createElement('div');
  chip.className = 'wm-chip';
  chip.hidden = true;
  (opts.host || document.body).appendChild(chip);
  const macros = () => opts.macros() || {};
  const dialect = () => opts.dialect();
  const changed = () => mf.dispatchEvent(new Event('input', { bubbles: true }));
  const put = (tex, extra) => {
    if (!tex) return;
    // Word wraps a selection: select x+1, type \sqrt, and the root holds x+1
    if (tex.includes('#?') && !mf.selectionIsCollapsed && !(extra && extra.selectionMode)) tex = wrapSlot(tex);
    mf.insert(tex, { format: 'latex', selectionMode: tex.includes('#?') ? 'placeholder' : 'after', insertionMode: 'replaceSelection', mode: 'math', ...extra });
    changed();
  };

  const place = () => {
    let r = null;
    try { const c = mf.shadowRoot && mf.shadowRoot.querySelector('.ML__caret, .ML__text-caret, .ML__latex-caret'); if (c) r = c.getBoundingClientRect(); } catch (e) { r = null; }
    if (!r || !r.width && !r.height) { try { const info = mf.getElementInfo(Math.max(0, mf.position)); r = info && info.bounds; } catch (e) { r = null; } }
    if (!r || !r.width && !r.height) r = mf.getBoundingClientRect();
    const w = chip.offsetWidth || 220, h = chip.offsetHeight || 120;
    const x = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - 12));
    let y = r.bottom + 6;
    if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 6);
    chip.style.left = x + 'px';
    chip.style.top = y + 'px';
  };
  const draw = () => {
    if (buf == null && arg) {
      chip.hidden = false;
      chip.replaceChildren();
      const head = document.createElement('div');
      head.className = 'wm-typed';
      const one = arg.lead && arg.one;
      head.textContent = '\\' + arg.name + (one ? ' ' : '{' + arg.text);
      const hint = document.createElement('div');
      hint.className = 'wm-hint';
      hint.textContent = one ? 'The next letter goes in it, or { for more' : '} ends it';
      chip.append(head, hint);
      chip._list = [];
      place();
      return;
    }
    if (buf == null) { chip.hidden = true; return; }
    chip.hidden = false;
    chip.replaceChildren();
    const head = document.createElement('div');
    head.className = 'wm-typed';
    head.textContent = '\\' + buf;
    chip.appendChild(head);
    const list = buf ? suggestions(buf, macros()) : [];
    pick = Math.min(pick, Math.max(0, list.length - 1));
    list.forEach((name, i) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'wm-sug' + (i === pick ? ' on' : '');
      const t = (resolveCommand(name, macros(), dialect()) || '').replace(/#\?/g, '\\square');
      const sym = document.createElement('span');
      sym.className = 'wm-sym';
      sym.innerHTML = t ? opts.renderTex(t) : '<i>layout only</i>';
      const nm = document.createElement('span');
      nm.className = 'wm-name';
      nm.textContent = '\\' + name;
      row.append(sym, nm);
      row.addEventListener('mousedown', (e) => { e.preventDefault(); buf = name; commit(true); mf.focus(); });
      chip.appendChild(row);
    });
    const hint = document.createElement('div');
    hint.className = 'wm-hint';
    hint.textContent = list.length ? 'Space inserts \\' + buf + (list[pick] && list[pick] !== buf ? '. Tab picks \\' + list[pick] : '') : 'Type a command name';
    chip.appendChild(hint);
    chip._list = list;
    place();
  };
  const cancel = () => { buf = null; pick = 0; draw(); };
  // (named: by Space, Enter, Tab or a pick in the list, where a command of TEXT_ARG waits for its
  // argument as at its {: put as an empty box of the field's own, \mathbb lost its font and
  // \mathbb R came out as R)
  const commit = (named) => {
    const name = buf;
    buf = null; pick = 0;
    if (named && TEXT_ARG.has(name)) { arg = { name, text: '', depth: 0, lead: true, one: ONE_ARG.has(name), word: name === 'operatorname' }; draw(); return; }
    draw();
    if (!name) return;
    const tex = resolveCommand(name, macros(), dialect());
    if ((OPEN_KEY[tex] || CLOSE_KEY[tex]) && bracketKey(tex)) return;
    if (NEGATE[tex] && unslash(NEGATE[tex])) return;
    put(tex);
    // (\sqrt x+1, \hat x+1: a root named with Space holds what follows up to an operator, as
    // Word's linear format reads it, an accent one letter (accentFull), as TeX reads it; both
    // took the +1 in too)
    const b = emptyBox();
    if (b && (b.owner.type === 'surd' || b.owner.type === 'accent')) typedBox.add(b.owner);
  };

  // Word sets a function name upright once a non-letter follows it: "sin x", "max_x".
  const recognize = () => {
    if (mf.mode !== 'math') return false;
    const pos = mf.position;
    let k = 0, word = '';
    while (k < 9 && pos - k - 1 >= 0) {
      let t = '';
      try { t = mf.getValue(pos - k - 1, pos - k, 'latex'); } catch (e) { t = ''; }
      if (!/^[A-Za-z]$/.test(t)) break;
      word = t + word; k++;
    }
    if (k < 2 || k === 9 || !dialect().recognizes(word)) return false;
    const tex = dialect().func(word);
    if (!tex) return false;
    try { mf.selection = { ranges: [[pos - k, pos]], direction: 'forward' }; } catch (e) { return false; }
    put(tex, { selectionMode: 'after' });
    return true;
  };

  // Space steps out of a script, fraction part, root or accent; it never leaves a row or cell.
  const canStepOut = () => {
    try {
      const model = mf._mathfield && mf._mathfield.model;
      if (model && typeof model.at === 'function') {
        const a = model.at(mf.position);
        const p = a && a.parent;
        if (!p || p.type === 'root' || Array.isArray(a.parentBranch) || p.type === 'leftright') return false;
        return true;
      }
    } catch (e) { /* fall through */ }
    let depth = 0;
    try { const info = mf.getElementInfo(mf.position); depth = info && info.depth != null ? info.depth : 0; } catch (err) { depth = 0; }
    return depth > (opts.baseDepth ? opts.baseDepth() : 0);
  };

  // Table cells (aligned rows, matrices): which cell holds the caret.
  const cellAt = (pos) => {
    try {
      const model = mf._mathfield && mf._mathfield.model;
      let a = model.at(pos == null ? mf.position : pos);
      while (a && !Array.isArray(a.parentBranch)) a = a.parent;
      if (!a || !a.parent || typeof a.parent.getCell !== 'function') return null;
      return { arr: a.parent, r: a.parentBranch[0], c: a.parentBranch[1], model };
    } catch (e) { return null; }
  };
  const goCell = (at, r, c) => {
    const cl = at.arr.getCell(r, c);
    if (!cl || !cl.length) return false;
    const last = cl[cl.length - 1];
    if (cl.length === 2 && last.type === 'placeholder') mf.selection = { ranges: [[at.model.offsetOf(cl[0]), at.model.offsetOf(last)]], direction: 'forward' };
    else mf.position = at.model.offsetOf(cl[0]);
    return true;
  };
  // A new row below the caret's row, caret in its first cell. MathLive's own command makes
  // the new cells share one list (typing fills them all), so the value is re-read after it.
  const newRow = () => {
    let pos = mf.position;
    let at = cellAt(pos);
    if (!at) {
      // caret just after a whole table (End of the field): add below its last row
      try {
        const model = mf._mathfield.model;
        const a = model.at(pos);
        if (a && typeof a.getCell === 'function') {
          const cl = a.getCell(a.rowCount - 1, a.colCount - 1);
          mf.position = model.offsetOf(cl[cl.length - 1]);
          pos = mf.position;
          at = cellAt(pos);
        }
      } catch (e) { at = null; }
    }
    if (!at) return false;
    try { mf.executeCommand('addRowAfter'); } catch (e) { return false; }
    mf.setValue(mf.getValue('latex'), { silenceNotifications: true, mode: 'math' });
    const again = cellAt(pos);
    if (again) goCell(again, at.r + 1, 0);
    changed();
    return true;
  };

  // Word's build-up rules for scripts and slash fractions:
  //   x^2+1      an operator after a script ends the script
  //   x^(n+1)    parentheses right after ^ or _ group without showing, ) closes
  //   a/b+c      the same for the denominator of a fraction typed with /
  //   (a+b)/c    parentheses around a typed numerator disappear
  const linear = new WeakSet();
  // a root or an accent named with Space (commit): while it is typed on, its box ends as a typed
  // fraction's denominator does; an arrow, a click or Tab and the box is the field's again (a root
  // the caret went back into took -2 out of it: \sqrt{x}-2)
  let typedBox = new WeakSet();
  let groups = []; // open invisible groups: how many scripts deep each started, and whether { opened it
  const LIMIT_PARENT = new Set(['extensible-symbol', 'operator', 'mop']);
  const ENDS_SCRIPT = /^[+\-=<>,;:!)\]}|*]$/;
  const slot = () => {
    try {
      const model = mf._mathfield.model;
      const a = model.at(mf.position);
      const p = a && a.parent;
      const br = a && a.parentBranch;
      if (!p || typeof br !== 'string') return null;
      const atoms = typeof p.branch === 'function' ? p.branch(br) || [] : [];
      const empty = atoms.every((x) => x.type === 'first' || x.type === 'placeholder');
      const script = br === 'superscript' || br === 'subscript';
      const denom = (br === 'below' && p.type === 'genfrac' && linear.has(p)) || (br === 'body' && typedBox.has(p));
      if (!script && !denom) return null;
      let depth = 0;
      for (let x = a; x; x = x.parent) if (x.parentBranch === 'superscript' || x.parentBranch === 'subscript' || (x.parentBranch === 'below' && x.parent && x.parent.type === 'genfrac') || (x.parentBranch === 'body' && typedBox.has(x.parent))) depth++;
      const top = groups[groups.length - 1];
      const group = !!top && top.d === depth;
      return { p, br, empty, depth, limit: script && LIMIT_PARENT.has(p.type), group, brace: group && top.brace, model };
    } catch (e) { return null; }
  };
  // (an accent named with Space takes one letter or symbol, as TeX reads \hat\beta_t: what comes
  // after it, a script too, goes after the accent, not under it)
  // an empty box after the caret, where MathLive's Tab goes
  const boxAhead = () => {
    try {
      const M = model(), end = mf.lastOffset;
      for (let i = mf.position + 1; i <= end; i++) { const a = M.at(i); if (a && a.type === 'placeholder') return true; }
    } catch (e) { return true; }
    return false;
  };
  const accentFull = (s) => !!s && s.br === 'body' && s.p.type === 'accent' && !s.group && !s.empty;
  // a superscript typed with ^ (no ( or { grouping it) that so far holds only a number: 2, 10, 0.5
  const numberScript = (s) => {
    if (!s || s.br !== 'superscript' || s.group || s.empty) return false;
    try {
      const atoms = (s.p.branch(s.br) || []).filter((x) => x.type !== 'first');
      return atoms.length > 0 && atoms.every((x) => x.type !== 'placeholder' && typeof x.value === 'string' && /^[0-9.]$/.test(x.value)) && /[0-9]/.test(atoms.map((x) => x.value).join(''));
    } catch (e) { return false; }
  };
  const buildUp = (k) => {
    const s = slot();
    if (!s) return false;
    // (x_{i=1} as LaTeX writes it: { right after _ or ^ groups as ( does in Word, } closes it,
    // and a ( inside it is a bracket that shows)
    if ((k === '(' && s.empty && !s.brace) || (k === '{' && s.empty)) {
      groups.push({ d: s.depth, brace: k === '{' });
      return true; // swallow the paren: it only groups
    }
    if ((k === ')' && s.group && !s.brace) || (k === '}' && s.brace)) {
      groups.pop();
      mf.executeCommand('moveAfterParent');
      return true;
    }
    if (accentFull(s)) { mf.executeCommand('moveAfterParent'); return false; }
    // (a number in a superscript stays whole, x^10 and x^{0.5}, as Word builds it; what is no
    // digit after it goes on the base, as LaTeX reads x^2y and x^2(a+b): numberScript)
    if (k !== ' ' && numberScript(s) && !/^[0-9.]$/.test(k)) { mf.executeCommand('moveAfterParent'); return false; }
    // (x_1^2, \sum_i^n: the second script goes on the base, as Word and TeX both read it; the
    // field put it on the first script's last letter, x_{1^2})
    if (!s.group && !s.empty && ((k === '^' && s.br === 'subscript') || (k === '_' && s.br === 'superscript'))) { mf.executeCommand('moveAfterParent'); return false; }
    if (!s.group && !s.limit && !s.empty && ENDS_SCRIPT.test(k)) mf.executeCommand('moveAfterParent');
    return false;
  };
  let slashPending = false;
  const afterSlash = () => {
    if (!slashPending) return;
    slashPending = false;
    try {
      const model = mf._mathfield.model;
      const a = model.at(mf.position);
      const g = a && a.parent;
      if (!g || g.type !== 'genfrac' || a.parentBranch !== 'below') return;
      linear.add(g);
      const above = g.branch('above') || [];
      const X = above.length === 2 ? above[1] : null;
      if (!X || X.type !== 'leftright' || X.leftDelim !== '(' || X.rightDelim !== ')') return;
      const body = X.body || [];
      if (body.length < 2) return;
      const inner = mf.getValue(model.offsetOf(body[0]), model.offsetOf(body[body.length - 1]), 'latex');
      mf.selection = { ranges: [[model.offsetOf(above[0]), model.offsetOf(X)]], direction: 'forward' };
      mf.insert(inner, { format: 'latex', insertionMode: 'replaceSelection', selectionMode: 'after', mode: 'math' });
      const below = g.branch('below') || [];
      const last = below[below.length - 1];
      if (last && last.type === 'placeholder') mf.selection = { ranges: [[model.offsetOf(below[0]), model.offsetOf(last)]], direction: 'forward' };
      else if (below[0]) mf.position = model.offsetOf(below[0]);
      changed();
    } catch (e) { /* leave it as typed */ }
  };

  // Word's negation: a slash typed before a relation crosses it out, a/=b gives a≠b. The
  // slash has already made a fraction by then, so undo it into numerator + negated relation.
  const unslash = (neg) => {
    const s = slot();
    if (!s || s.br !== 'below' || !s.empty || s.p.type !== 'genfrac' || !linear.has(s.p)) return false;
    try {
      const M = s.model, g = s.p;
      const above = g.branch('above') || [];
      const real = above.filter((x) => x.type !== 'first' && x.type !== 'placeholder');
      const num = real.length ? mf.getValue(M.offsetOf(above[0]), M.offsetOf(above[above.length - 1]), 'latex').replace(/\\placeholder\{\}/g, '') : '';
      const before = g.leftSibling;
      if (!before) return false;
      mf.selection = { ranges: [[M.offsetOf(before), M.offsetOf(g)]], direction: 'forward' };
      mf.insert(num + neg + ' ', { format: 'latex', insertionMode: 'replaceSelection', selectionMode: 'after', mode: 'math' });
      linear.delete(g);
      changed();
      return true;
    } catch (e) { return false; }
  };

  // Word's brackets: ( [ { | open a pair that grows with its content; the partner closes
  // it (any closing bracket does, as in [0,1) ), and typing over a closed partner steps out.
  const model = () => mf._mathfield.model;
  patchFenceSpacing(mf);
  const openFence = (tok) => {
    try {
      const M = model();
      if (!mf.selectionIsCollapsed) {
        const r = mf.selection.ranges[0];
        const inner = mf.getValue(Math.min(r[0], r[1]), Math.max(r[0], r[1]), 'latex');
        put('\\mleft' + tok + ' ' + inner + '\\mright' + MATCH[tok], { selectionMode: 'after' });
        return true;
      }
      mf.insert('\\mleft' + tok + ' \\mright.', { format: 'latex', selectionMode: 'after', insertionMode: 'replaceSelection', mode: 'math' });
      const lr = M.at(mf.position);
      if (lr && lr.type === 'leftright') {
        lr.rightDelim = '?';
        lr.isDirty = true;
        const body = lr.body || [];
        if (body[0]) mf.position = M.offsetOf(body[0]);
        M.contentDidChange({ inputType: 'insertText' });
      }
      changed();
      return true;
    } catch (e) { return false; }
  };
  const closeFence = (tok) => {
    try {
      const M = model();
      let x = M.at(mf.position);
      while (x && x.parent && x.parent.type === 'leftright' && x.parentBranch === 'body') {
        const lr = x.parent;
        const atEnd = x.isLastSibling || (x.rightSibling && x.rightSibling.type === 'placeholder' && x.rightSibling.isLastSibling);
        if (!atEnd) return false;
        if (lr.rightDelim === '?') {
          if (isBar(tok) && !isBar(lr.leftDelim)) return false; // a bar inside ( or { starts its own pair
          if (isBar(lr.leftDelim) && !isBar(tok)) { lr.rightDelim = '.'; lr.isDirty = true; x = lr; continue; } // a bar with no partner stays one bar
          lr.rightDelim = tok;
          lr.isDirty = true;
          mf.position = M.offsetOf(lr);
          M.contentDidChange({ inputType: 'insertText' });
          changed();
          return true;
        }
        if (sameClose(lr.rightDelim, tok)) { mf.position = M.offsetOf(lr); return true; }
        return false;
      }
    } catch (e) { return false; }
    return false;
  };
  const bracketKey = (k) => {
    if (OPEN_KEY[k]) return openFence(OPEN_KEY[k]);
    if (CLOSE_KEY[k]) { if (!closeFence(CLOSE_KEY[k])) put(CLOSE_KEY[k]); return true; }
    if (k === '|') return closeFence('|') || openFence('|');
    return false;
  };

  // a bold symbol just written (argDone): where it stands, for a script typed next
  let font = null;
  const argDone = () => {
    const t = arg;
    arg = null; draw();
    // (a backslash alone, ended before its name: nothing, never \bm{\})
    const tex = '\\' + t.name + '{' + (t.cmd && t.text === '\\' ? '' : t.text) + '}', p0 = mf.position;
    put(tex, { selectionMode: 'after' });
    font = /^(mathbf|bm|boldsymbol)$/.test(t.name) ? { a: p0, b: mf.position, tex } : null;
    // (the font is the argument's alone: MathLive gave the next letters typed the style of the
    // atom before them, \bm \beta then x was \bm{\beta x}, \mathrm d then x \mathrm{dx})
    try { mf.applyStyle({}, { operation: 'set' }); } catch (e) { /* the field's own style goes on */ }
    // (after \text{…} what follows is math again, not more of the text)
    try { if (mf.mode !== 'math') mf.executeCommand(['switchMode', 'math']); } catch (e) { /* ignore */ }
  };
  // A script typed right after a bold symbol goes on the symbol, not in its font: TeX reads
  // \bm\alpha_i as a bold alpha and a plain i; the field wrote the script inside the bold,
  // \bm{\alpha_{i}} (only its bold styles do: \mathbb{R}^{n} came out right). The symbol
  // becomes a group, {\bm{\alpha}}_i.
  const scriptOnFont = (k) => {
    const F = font;
    // (a Space between them, \bm \alpha Space _i, as TeX skips it: the symbol still waits)
    if (k === ' ') return false;
    font = null;
    if (!F || (k !== '^' && k !== '_')) return false;
    try {
      if (mf.position !== F.b || !mf.selectionIsCollapsed) return false;
      mf.selection = { ranges: [[F.a, F.b]], direction: 'forward' };
      put('{' + F.tex + '}' + k + '{#?}', { selectionMode: 'placeholder' });
      return true;
    } catch (e) { return false; }
  };
  // the empty box of a command the caret is in (\frac's numerator, \sqrt's radicand): its owner
  const emptyBox = () => {
    try {
      const a = model().at(mf.position), p = a && a.parent;
      if (!p || p.type === 'root' || typeof a.parentBranch !== 'string') return null;
      const atoms = typeof p.branch === 'function' ? p.branch(a.parentBranch) || [] : [];
      return atoms.every((x) => x.type === 'first' || x.type === 'placeholder') ? { owner: p } : null;
    } catch (e) { return null; }
  };
  // (MathLive's moveToNextPlaceholder, with none left, moved the focus out of the field)
  const BOX_ORDER = ['above', 'below', 'body'];
  const nextBox = (B) => {
    const M = model(), from = mf.position;
    try {
      let a = M.at(from);
      while (a && a.parent !== B.owner) a = a.parent;
      const i = a ? BOX_ORDER.indexOf(a.parentBranch) : -1;
      for (const name of i < 0 ? [] : BOX_ORDER.slice(i + 1)) {
        const atoms = typeof B.owner.branch === 'function' ? B.owner.branch(name) : null;
        const ph = atoms && atoms.find((x) => x.type === 'placeholder');
        if (!ph || !atoms.every((x) => x.type === 'first' || x.type === 'placeholder')) continue;
        mf.selection = { ranges: [[M.offsetOf(atoms[0]), M.offsetOf(ph)]], direction: 'forward' };
        B.open = false;
        return;
      }
    } catch (e) { /* out of it, below */ }
    boxes.pop();
    // out of the command, however deep in it the caret is (a script in its last box)
    mf.position = from;
    try {
      for (let i = 0; i < 8; i++) {
        let x = M.at(mf.position);
        x = x && x.parent;
        while (x && x !== B.owner) x = x.parent;
        if (!x) break;
        mf.executeCommand('moveAfterParent');
      }
    } catch (e) { /* stays where it is */ }
  };

  const onKey = (e) => {
    if (e.isComposing) return;
    afterSlash(); // the fraction from the previous / exists by now
    const mode = mf.mode;
    const k = e.key;
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    // AltGr (Windows: Ctrl+Alt) and Option (Mac) type characters such as { [ | \ on many layouts
    const altGr = !!(e.getModifierState && e.getModifierState('AltGraph'));
    const shortcut = e.metaKey || (e.ctrlKey && !altGr) || (e.altKey && !altGr && /^[A-Za-z0-9]$/.test(k));
    // Ctrl+Enter (or Shift+Enter) with \text{if still open: the argument ends, then the new row
    // below, as without one (verification of eb14945, V5: the display became an align, no row)
    const rowKey = k === 'Enter' && !e.altKey && ((e.ctrlKey || e.metaKey) !== e.shiftKey);
    if (arg && rowKey) argDone();
    if (arg) {
      // (a chord ends the argument first, as Enter does, then does what it does: Ctrl+Enter's new
      // row came in as an insertion the input listener below took for the person's, review N1)
      if (shortcut || (e.altKey && !altGr)) { argDone(); return; }
      // (a command after the Space, \bm \alpha: its name is the argument, a backslash and one
      // symbol (\bm \{) too; the backslash went in as the one letter, \boldsymbol{\}alpha})
      if (arg.cmd && arg.text === '\\' && k.length === 1 && !/^[A-Za-z]$/.test(k)) { stop(); arg.text += k; argDone(); return; }
      // (a name ends at the first key that is no letter, \bm \alpha+1 and \operatorname argmax_x:
      // Space and } with it, any other key goes on after it; _x went into the name)
      if ((arg.cmd || arg.word) && !arg.lead && k.length === 1 && !/^[A-Za-z]$/.test(k)) { if (k === ' ' || k === '}') stop(); argDone(); if (scriptOnFont(k)) stop(); return; }
      if ((k === '}' && !arg.depth) || k === 'Enter' || k === 'Tab') { stop(); argDone(); return; }
      if (k === 'Escape') { stop(); arg = null; draw(); return; }
      if (k === 'Backspace') {
        stop();
        if (!arg.text) { arg = null; draw(); return; }
        const ch = arg.text.slice(-1);
        arg.depth += ch === '}' ? 1 : ch === '{' ? -1 : 0;
        arg.text = arg.text.slice(0, -1);
        draw();
        return;
      }
      if (k.length === 1 && arg.lead) {
        // (after the Space that named it: TeX skips spaces before an argument, a { opens it, and a
        // math alphabet takes one letter, \mathbb R)
        stop();
        if (k === ' ') return;
        arg.lead = false;
        if (k === '{') { arg.word = false; draw(); return; }
        if (k === '\\' && arg.one) { arg.cmd = true; arg.text = '\\'; draw(); return; }
        if (arg.one && k !== '}') { arg.text = k; argDone(); return; }
      }
      if (k.length === 1) { stop(); arg.depth += k === '{' ? 1 : k === '}' ? -1 : 0; arg.text += k; draw(); }
      return;
    }
    if (buf == null && !shortcut && k.length === 1 && font) { if (scriptOnFont(k)) { stop(); return; } } else if (k !== 'Shift') font = null;
    // $x^2$ typed as in Overleaf: the closing $ ends a formula in the line (\$ is a dollar sign)
    // (onDollar(true) asks whether a $ ends this formula: one in the line, a display opened by $$)
    // (a command's name being typed, \alpha$, is something in the formula already)
    if (k === '$' && opts.onDollar && !e.defaultPrevented && !shortcut && buf !== '' && opts.onDollar(true, !!buf)) { stop(); if (buf) commit(); opts.onDollar(false); return; }
    // \) or \] ends a formula opened by \( or \[, as in the source
    if (buf === '' && opts.closer && k === opts.closer() && !shortcut) { stop(); buf = null; pick = 0; draw(); opts.onCloser(); return; }
    if (buf != null) {
      if (/^[A-Za-z]$/.test(k) && !shortcut) { stop(); buf += k; pick = 0; draw(); return; }
      if (k === 'Backspace') { stop(); if (buf.length) { buf = buf.slice(0, -1); draw(); } else cancel(); return; }
      if (k === 'Escape') { stop(); cancel(); return; }
      if (k === 'ArrowDown') { stop(); pick = Math.min((chip._list || []).length - 1, pick + 1); draw(); return; }
      if (k === 'ArrowUp') { stop(); pick = Math.max(0, pick - 1); draw(); return; }
      if (k === 'Tab') { stop(); const l = chip._list || []; if (l[pick]) buf = l[pick]; commit(true); return; }
      if (k === ' ' || k === 'Enter') { stop(); if (!buf) { cancel(); return; } commit(true); return; }
      // \left( and \right) as LaTeX writes them: one bracket each (\left\{, \left\langle too)
      if ((buf === 'left' || buf === 'right') && (k === '\\' || k === '.' || k === '|' || OPEN_KEY[k] || CLOSE_KEY[k])) {
        stop(); buf = k === '\\' ? '' : null; pick = 0; draw();
        if (k !== '\\' && k !== '.') bracketKey(k);
        return;
      }
      // \sqrt[3]{x} as LaTeX writes it: the root with its index box first, ] goes to the radicand
      // (the [ went into the root as a bracket: \sqrt{[]3}]\{x\})
      if (k === '[' && buf === 'sqrt' && !shortcut) {
        stop(); buf = null; pick = 0; draw();
        put('\\sqrt[#?]{#?}');
        const b = emptyBox();
        if (b) boxes.push({ owner: b.owner, open: true, index: true });
        return;
      }
      if (k === '{' && buf) {
        stop();
        const name = buf, tex = resolveCommand(name, macros(), dialect());
        buf = null; pick = 0;
        if (TEXT_ARG.has(name)) { arg = { name, text: '', depth: 0 }; draw(); return; }
        draw();
        // what the field cannot hold (\begin{aligned}, a command it does not know) goes on as LaTeX
        if (!tex || !tex.includes('#?') || tex.includes('\\begin')) { if (opts.toLatex) hand('\\' + name + '{'); return; }
        put(tex);
        const b = emptyBox();
        if (b) boxes.push({ owner: b.owner, open: true });
        return;
      }
      if (!buf && k.length === 1 && /[,;:!{}|&%$#_\\/]/.test(k)) {
        stop(); buf = null; draw();
        if (k === '/') put('/'); // \/ is a plain slash, not a fraction
        else if (k === '{' || k === '}') bracketKey(k);
        else put(k === '\\' ? '\\backslash' : '\\' + k);
        return;
      }
      // (a name ended by the next command's backslash, \in\mathbb{R} as in the source: that
      // backslash went to the field, which took the rest for LaTeX of its own and dropped it)
      if (k === '\\' && buf && !shortcut) { stop(); commit(); buf = ''; pick = 0; draw(); return; }
      // the symbol itself goes on through the rules below, as typed after the command: \pi) closes
      // e^(i\pi), x^\alpha+1 ends the script, \frac{\alpha} goes to the next box (they went to the
      // field as they stood: e^{i\pi)}, x^{\alpha+1}, \frac{\alpha\}})
      if (k.length === 1) commit();
      else { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(k)) commit(); return; }
    }
    if (/^(Arrow|Home|End|Page|Tab|Escape|Enter)/.test(k)) { groups = []; boxes = []; typedBox = new WeakSet(); }
    if (mode === 'latex') return; // MathLive's own command mode keeps its keys
    // Ctrl+Enter, or Shift+Enter as in Word's equations, starts a new row
    if (k === 'Enter' && !e.altKey && ((e.ctrlKey || e.metaKey) !== e.shiftKey)) {
      stop();
      if (!newRow() && opts.onNewRowOutside) opts.onNewRowOutside();
      return;
    }
    // "words" in quotes are upright text, as in Word's linear format
    if (k === '"' && !shortcut && (mode === 'math' || mode === 'text')) {
      stop();
      try { mf.executeCommand(['switchMode', mode === 'math' ? 'text' : 'math']); } catch (err) { return; }
      changed();
      return;
    }
    if (shortcut || mode !== 'math') return;
    if (NEGATE[k] && unslash(NEGATE[k])) { stop(); return; }
    // German, French, Spanish: a digit right after "3," makes it a decimal comma, 3{,}1, so
    // TeX puts no space after it. Commas already in the source are left as written.
    if (opts.decimalComma && /^[0-9]$/.test(k)) {
      try {
        const M = model();
        const a = M.at(mf.position), b = a && a.leftSibling;
        if (a && a.value === ',' && a.type !== 'group' && b && /^[0-9]$/.test(b.value || '') && a.parent && a.parent.type !== 'group') {
          const p = mf.position;
          mf.selection = { ranges: [[p - 1, p]], direction: 'forward' };
          mf.insert('{,}', { format: 'latex', insertionMode: 'replaceSelection', selectionMode: 'after', mode: 'math' });
        }
      } catch (err) { /* type it as it comes */ }
    }
    if (k === '&') {
      const at = cellAt();
      if (at) {
        stop();
        recognize();
        const here = cellAt();
        if (here && here.c + 1 < here.arr.colCount) goCell(here, here.r, here.c + 1);
        // (the last column of a display's own rows: an alignment point more there, onAmp; it did nothing)
        else if (here && opts.onAmp && here.arr.parent && here.arr.parent.type === 'root') opts.onAmp();
        return;
      }
      // An & in a display outside any rows: an alignment point at the caret, as Word's & in an
      // equation, the display made one of rows (onAmp); MathLive wrote \&, a printed ampersand
      if (opts.onAmp) { stop(); recognize(); opts.onAmp(); return; }
    }
    const trigger = k === ' ' || k === 'Enter' || k === 'Tab' || (k.length === 1 && !/[A-Za-z]/.test(k));
    const converted = trigger && recognize();
    // Tab goes to the next empty box, as MathLive's own does, and from the last box out of its
    // structure, a level at a time, as Space does; out of the formula at its top level. MathLive's
    // Tab after the last box selected the whole formula, and the next key typed over all of it
    // (\frac{a}{b}, Tab, +c: the formula became +c)
    if (k === 'Tab' && !e.shiftKey && !converted && !boxAhead() && canStepOut()) {
      stop();
      mf.executeCommand('moveAfterParent');
      return;
    }
    if (k === '\\') { stop(); const s = slot(); if (accentFull(s) || numberScript(s)) mf.executeCommand('moveAfterParent'); buf = ''; pick = 0; draw(); return; }
    if (k.length === 1 && buildUp(k)) { stop(); changed(); return; }
    // a command's boxes as LaTeX fills them: } goes to the next box ({b} of \frac{a}{b}) or out
    const B = boxes[boxes.length - 1];
    if (k === '}' && B && B.open) { stop(); nextBox(B); changed(); return; }
    if (k === ']' && B && B.index) { stop(); B.index = false; nextBox(B); changed(); return; }
    if (k === '{' && B && !B.open) { const b = emptyBox(); if (b && b.owner === B.owner) { stop(); B.open = true; return; } }
    if (k.length === 1 && /^[()[\]{}|]$/.test(k) && bracketKey(k)) { stop(); return; }
    if (altGr && k.length === 1) { stop(); mf.executeCommand(['typedText', k]); changed(); return; }
    if (k === '/') { slashPending = true; setTimeout(afterSlash, 0); }
    if (k === ' ') {
      stop();
      if (!converted && canStepOut()) {
        const s = slot();
        if (s && s.group) groups.pop();
        mf.executeCommand('moveAfterParent');
      }
    }
  };
  mf.addEventListener('keydown', onKey, true);
  // An input method, a dead key, dictation or the emoji panel type into the field without the keys
  // onKey reads: the letters of a command's argument waiting (\text{caf) move to the LaTeX box with
  // what comes, and the input method goes on in a plain text box; it went into the formula outside
  // the \text, or before it (review H2)
  let handed = false;
  const hand = (t) => { handed = true; opts.toLatex(t); };
  const toBox = (more) => {
    const t = arg;
    arg = null; draw();
    if (opts.toLatex) hand('\\' + t.name + '{' + t.text + (more || ''));
    else put('\\' + t.name + '{' + t.text + (more || '') + '}', { selectionMode: 'after' });
  };
  mf.addEventListener('compositionstart', () => { if (arg) toBox(''); }, true);
  // (the person's input only: the field's own, Ctrl+Enter's row, comes untrusted; review N1)
  // Characters that come with no key of their own (an on-screen keyboard that sends none, dictation,
  // a script typing at full speed) go through the same rules as typed keys, one by one: \frac{,
  // $ and the rest went into the field as they stood (\backslash frac\lbrace…). A key the page
  // saw (sawKey) is the field's as before.
  let sawKey = null;
  mf.addEventListener('keydown', (e) => { sawKey = e.isTrusted && e.key.length === 1 ? e.key : null; }, true);
  mf.addEventListener('keyup', () => { sawKey = null; }, true);
  mf.addEventListener('beforeinput', (e) => {
    if (!e.isTrusted || e.isComposing || !/^insert/.test(e.inputType || '')) return;
    if (arg) { e.preventDefault(); e.stopImmediatePropagation(); toBox(e.data || ''); return; }
    const data = e.inputType === 'insertText' ? e.data || '' : '';
    if (!data || (data.length === 1 && data === sawKey)) { sawKey = null; return; }
    sawKey = null;
    const keyOf = (ch) => {
      const k = new KeyboardEvent('keydown', { key: ch, bubbles: true, cancelable: true, composed: true });
      mf.dispatchEvent(k);
      return k.defaultPrevented;
    };
    // one character the rules leave alone goes in as the field takes it; more, one by one
    if (data.length === 1) { if (keyOf(data)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    e.preventDefault(); e.stopImmediatePropagation();
    // (once the LaTeX box has the keys, \text{ or \begin{ handed over, the rest goes there as it
    // came: x=1\text{if }+y in one insert gave x=1\text{i}f\}+y, the letters after the first
    // typed into the field again, W2; once the formula has closed, a price's word or its closing
    // $, the rest goes on the page, W4)
    handed = false;
    const chars = [...data];
    for (let i = 0; i < chars.length; i++) {
      const rest = () => chars.slice(i).join('');
      if (arg) { toBox(rest()); return; }
      if (handed && opts.boxType) { opts.boxType(rest()); return; }
      if (!mf.isConnected) { if (opts.afterClose) opts.afterClose(rest()); return; }
      if (!keyOf(chars[i])) { try { mf.executeCommand(['typedText', chars[i]]); } catch (err) { put(chars[i]); } }
    }
  }, true);
  mf.addEventListener('pointerdown', () => { groups = []; typedBox = new WeakSet(); }, true);
  mf.addEventListener('blur', () => { if (buf != null) cancel(); if (arg) argDone(); });
  // (the caret to the start of cell c of row r of the field's own rows, the array at its top)
  const toCell = (r, c) => {
    try {
      const model = mf._mathfield.model, arr = (model.root.body || []).find((a) => a && typeof a.getCell === 'function');
      return !!arr && goCell({ arr, model }, r, c);
    } catch (e) { return false; }
  };
  // (the caret's cell of the field's own rows: its row, its column, and the LaTeX of the cell up to
  // the caret; null outside them)
  const cellOf = () => {
    const at = cellAt();
    if (!at || !at.arr.parent || at.arr.parent.type !== 'root') return null;
    try { const cl = at.arr.getCell(at.r, at.c); return { r: at.r, c: at.c, pre: mf.getValue(at.model.offsetOf(cl[0]), mf.position, 'latex') }; } catch (e) { return null; }
  };
  // (whether the caret stands in the field's own line, not inside a fraction, a root or a script)
  const atTop = () => {
    try { const model = mf._mathfield.model, a = model.at(mf.position); return !a || a === model.root || a.parent === model.root; } catch (e) { return false; }
  };
  return { active: () => buf != null || arg != null, newRow, toCell, cellOf, atTop, reposition: () => { if (buf != null) place(); }, destroy: () => { chip.remove(); } };
}
