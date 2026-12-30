// Searchable LaTeX Symbol & Operator Palette (power-user wave 9): ~150 curated academic math,
// economics, and CS LaTeX symbols searchable by LaTeX command or plain English keywords, with
// rendered KaTeX/Unicode previews, localStorage MRU recents, full Up/Down/Enter/Esc keyboard
// flow, and smart insertion (into an open equation popover, or as an inline math node in prose
// with a single Undo step).

import { mk } from './dom.js';

const MRU_KEY = 'rikuy.symbolMru.v1';
const MRU_MAX = 12;

// Clean-room curated academic LaTeX catalog:
// { tex, glyph, name, cat, kw, pkgs?, preview? }
export const SYMBOL_CATALOG = [
  // ---- Greek (lowercase) ----
  { tex: '\\alpha', glyph: 'α', name: 'Alpha', cat: 'Greek', kw: 'greek lower alpha significance level' },
  { tex: '\\beta', glyph: 'β', name: 'Beta', cat: 'Greek', kw: 'greek lower beta coefficient discount factor' },
  { tex: '\\gamma', glyph: 'γ', name: 'Gamma', cat: 'Greek', kw: 'greek lower gamma' },
  { tex: '\\delta', glyph: 'δ', name: 'Delta', cat: 'Greek', kw: 'greek lower delta change discount' },
  { tex: '\\epsilon', glyph: 'ϵ', name: 'Epsilon', cat: 'Greek', kw: 'greek lower epsilon error term' },
  { tex: '\\varepsilon', glyph: 'ε', name: 'Var-epsilon', cat: 'Greek', kw: 'greek lower varepsilon error shock small' },
  { tex: '\\zeta', glyph: 'ζ', name: 'Zeta', cat: 'Greek', kw: 'greek lower zeta' },
  { tex: '\\eta', glyph: 'η', name: 'Eta', cat: 'Greek', kw: 'greek lower eta elasticity learning rate' },
  { tex: '\\theta', glyph: 'θ', name: 'Theta', cat: 'Greek', kw: 'greek lower theta parameter angle' },
  { tex: '\\vartheta', glyph: 'ϑ', name: 'Var-theta', cat: 'Greek', kw: 'greek lower vartheta parameter' },
  { tex: '\\iota', glyph: 'ι', name: 'Iota', cat: 'Greek', kw: 'greek lower iota' },
  { tex: '\\kappa', glyph: 'κ', name: 'Kappa', cat: 'Greek', kw: 'greek lower kappa' },
  { tex: '\\lambda', glyph: 'λ', name: 'Lambda', cat: 'Greek', kw: 'greek lower lambda lagrange multiplier eigenvalue' },
  { tex: '\\mu', glyph: 'μ', name: 'Mu', cat: 'Greek', kw: 'greek lower mu mean average' },
  { tex: '\\nu', glyph: 'ν', name: 'Nu', cat: 'Greek', kw: 'greek lower nu degrees of freedom' },
  { tex: '\\xi', glyph: 'ξ', name: 'Xi', cat: 'Greek', kw: 'greek lower xi' },
  { tex: '\\pi', glyph: 'π', name: 'Pi', cat: 'Greek', kw: 'greek lower pi profit inflation policy' },
  { tex: '\\rho', glyph: 'ρ', name: 'Rho', cat: 'Greek', kw: 'greek lower rho correlation persistence' },
  { tex: '\\sigma', glyph: 'σ', name: 'Sigma', cat: 'Greek', kw: 'greek lower sigma standard deviation variance' },
  { tex: '\\tau', glyph: 'τ', name: 'Tau', cat: 'Greek', kw: 'greek lower tau tax treatment effect time' },
  { tex: '\\upsilon', glyph: 'υ', name: 'Upsilon', cat: 'Greek', kw: 'greek lower upsilon' },
  { tex: '\\phi', glyph: 'ϕ', name: 'Phi', cat: 'Greek', kw: 'greek lower phi' },
  { tex: '\\varphi', glyph: 'φ', name: 'Var-phi', cat: 'Greek', kw: 'greek lower varphi golden ratio density' },
  { tex: '\\chi', glyph: 'χ', name: 'Chi', cat: 'Greek', kw: 'greek lower chi chi-squared' },
  { tex: '\\psi', glyph: 'ψ', name: 'Psi', cat: 'Greek', kw: 'greek lower psi' },
  { tex: '\\omega', glyph: 'ω', name: 'Omega', cat: 'Greek', kw: 'greek lower omega state frequency' },

  // ---- Greek (uppercase) ----
  { tex: '\\Gamma', glyph: 'Γ', name: 'Capital Gamma', cat: 'Greek', kw: 'greek upper capital gamma function' },
  { tex: '\\Delta', glyph: 'Δ', name: 'Capital Delta', cat: 'Greek', kw: 'greek upper capital delta difference change laplacian' },
  { tex: '\\Theta', glyph: 'Θ', name: 'Capital Theta', cat: 'Greek', kw: 'greek upper capital theta parameter space big theta' },
  { tex: '\\Lambda', glyph: 'Λ', name: 'Capital Lambda', cat: 'Greek', kw: 'greek upper capital lambda' },
  { tex: '\\Xi', glyph: 'Ξ', name: 'Capital Xi', cat: 'Greek', kw: 'greek upper capital xi' },
  { tex: '\\Pi', glyph: 'Π', name: 'Capital Pi', cat: 'Greek', kw: 'greek upper capital pi product profit' },
  { tex: '\\Sigma', glyph: 'Σ', name: 'Capital Sigma', cat: 'Greek', kw: 'greek upper capital sigma covariance sum' },
  { tex: '\\Phi', glyph: 'Φ', name: 'Capital Phi', cat: 'Greek', kw: 'greek upper capital phi normal cdf' },
  { tex: '\\Psi', glyph: 'Ψ', name: 'Capital Psi', cat: 'Greek', kw: 'greek upper capital psi' },
  { tex: '\\Omega', glyph: 'Ω', name: 'Capital Omega', cat: 'Greek', kw: 'greek upper capital omega sample space big omega' },

  // ---- Blackboard Bold & Sets ----
  { tex: '\\mathbb{R}', glyph: 'ℝ', name: 'Real numbers', cat: 'Sets', kw: 'real numbers reals blackboard bold mathbb r', pkgs: ['amssymb'] },
  { tex: '\\mathbb{E}', glyph: '𝔼', name: 'Expectation', cat: 'Sets', kw: 'expectation expected value blackboard bold mathbb e', pkgs: ['amssymb'] },
  { tex: '\\mathbb{P}', glyph: 'ℙ', name: 'Probability', cat: 'Sets', kw: 'probability measure blackboard bold mathbb p', pkgs: ['amssymb'] },
  { tex: '\\mathbb{N}', glyph: 'ℕ', name: 'Natural numbers', cat: 'Sets', kw: 'natural numbers nonnegative integers blackboard bold mathbb n', pkgs: ['amssymb'] },
  { tex: '\\mathbb{Z}', glyph: 'ℤ', name: 'Integers', cat: 'Sets', kw: 'integers whole numbers blackboard bold mathbb z', pkgs: ['amssymb'] },
  { tex: '\\mathbb{Q}', glyph: 'ℚ', name: 'Rational numbers', cat: 'Sets', kw: 'rational numbers rationals blackboard bold mathbb q', pkgs: ['amssymb'] },
  { tex: '\\mathbb{C}', glyph: 'ℂ', name: 'Complex numbers', cat: 'Sets', kw: 'complex numbers blackboard bold mathbb c', pkgs: ['amssymb'] },
  { tex: '\\mathbb{I}', glyph: '𝕀', name: 'Indicator (blackboard I)', cat: 'Sets', kw: 'indicator function identity blackboard bold mathbb i', pkgs: ['amssymb'] },
  { tex: '\\mathbf{1}', glyph: '𝟏', name: 'Indicator 1', cat: 'Sets', kw: 'indicator function bold one mathbf 1' },
  { tex: '\\emptyset', glyph: '∅', name: 'Empty set', cat: 'Sets', kw: 'empty set null set nothing' },
  { tex: '\\varnothing', glyph: '∅', name: 'Var-empty set', cat: 'Sets', kw: 'empty set null set varnothing', pkgs: ['amssymb'] },
  { tex: '\\in', glyph: '∈', name: 'Element of', cat: 'Sets', kw: 'element of member in belongs to set' },
  { tex: '\\notin', glyph: '∉', name: 'Not element of', cat: 'Sets', kw: 'not element of not in not member set' },
  { tex: '\\subset', glyph: '⊂', name: 'Strict subset', cat: 'Sets', kw: 'subset proper strict subset contained in' },
  { tex: '\\subseteq', glyph: '⊆', name: 'Subset or equal', cat: 'Sets', kw: 'subset or equal subseteq contained in' },
  { tex: '\\supset', glyph: '⊃', name: 'Strict superset', cat: 'Sets', kw: 'superset strict contains' },
  { tex: '\\supseteq', glyph: '⊇', name: 'Superset or equal', cat: 'Sets', kw: 'superset or equal supseteq contains' },
  { tex: '\\cup', glyph: '∪', name: 'Union', cat: 'Sets', kw: 'union cup or sets' },
  { tex: '\\cap', glyph: '∩', name: 'Intersection', cat: 'Sets', kw: 'intersection cap and sets' },
  { tex: '\\setminus', glyph: '∖', name: 'Set difference', cat: 'Sets', kw: 'set difference minus backslash without' },
  { tex: '\\bigcup', glyph: '⋃', name: 'Big union', cat: 'Sets', kw: 'big union indexed union sets' },
  { tex: '\\bigcap', glyph: '⋂', name: 'Big intersection', cat: 'Sets', kw: 'big intersection indexed intersection sets' },
  { tex: '\\times', glyph: '×', name: 'Cartesian product / times', cat: 'Sets', kw: 'times cross cartesian product multiply' },

  // ---- Logic & Quantifiers ----
  { tex: '\\forall', glyph: '∀', name: 'For all', cat: 'Logic', kw: 'for all universal quantifier every all' },
  { tex: '\\exists', glyph: '∃', name: 'There exists', cat: 'Logic', kw: 'there exists existential quantifier some' },
  { tex: '\\nexists', glyph: '∄', name: 'Does not exist', cat: 'Logic', kw: 'does not exist no such nexists', pkgs: ['amssymb'] },
  { tex: '\\neg', glyph: '¬', name: 'Logical not', cat: 'Logic', kw: 'not negation logical not' },
  { tex: '\\land', glyph: '∧', name: 'Logical and', cat: 'Logic', kw: 'and conjunction wedge logic' },
  { tex: '\\lor', glyph: '∨', name: 'Logical or', cat: 'Logic', kw: 'or disjunction vee logic' },
  { tex: '\\implies', glyph: '⟹', name: 'Implies', cat: 'Logic', kw: 'implies implication therefore right arrow', pkgs: ['amsmath'] },
  { tex: '\\iff', glyph: '⟺', name: 'If and only if', cat: 'Logic', kw: 'if and only if iff equivalence biconditional', pkgs: ['amsmath'] },
  { tex: '\\top', glyph: '⊤', name: 'Top / transpose', cat: 'Logic', kw: 'top true transpose matrix' },
  { tex: '\\bot', glyph: '⊥', name: 'Bottom / independent', cat: 'Logic', kw: 'bottom false contradiction orthogonal independent' },
  { tex: '\\vdash', glyph: '⊢', name: 'Turnstile / proves', cat: 'Logic', kw: 'proves entails syntactic turnstile vdash' },
  { tex: '\\models', glyph: '⊨', name: 'Models / satisfies', cat: 'Logic', kw: 'models satisfies semantic entailment' },
  { tex: '\\therefore', glyph: '∴', name: 'Therefore', cat: 'Logic', kw: 'therefore hence conclusion', pkgs: ['amssymb'] },
  { tex: '\\because', glyph: '∵', name: 'Because', cat: 'Logic', kw: 'because since reason', pkgs: ['amssymb'] },

  // ---- Calculus & Operators ----
  { tex: '\\sum', glyph: '∑', name: 'Summation', cat: 'Calculus', kw: 'sum summation sigma total' },
  { tex: '\\prod', glyph: '∏', name: 'Product', cat: 'Calculus', kw: 'product pi multiply indexed' },
  { tex: '\\int', glyph: '∫', name: 'Integral', cat: 'Calculus', kw: 'integral integrate calculus' },
  { tex: '\\iint', glyph: '∬', name: 'Double integral', cat: 'Calculus', kw: 'double integral surface calculus', pkgs: ['amsmath'] },
  { tex: '\\oint', glyph: '∮', name: 'Contour integral', cat: 'Calculus', kw: 'contour closed line integral' },
  { tex: '\\partial', glyph: '∂', name: 'Partial derivative', cat: 'Calculus', kw: 'partial derivative del boundary' },
  { tex: '\\nabla', glyph: '∇', name: 'Nabla / gradient', cat: 'Calculus', kw: 'nabla gradient del divergence curl' },
  { tex: '\\infty', glyph: '∞', name: 'Infinity', cat: 'Calculus', kw: 'infinity infinite unbounded' },
  { tex: '\\lim', glyph: 'lim', name: 'Limit', cat: 'Calculus', kw: 'limit lim approaches calculus' },
  { tex: '\\sup', glyph: 'sup', name: 'Supremum', cat: 'Calculus', kw: 'supremum least upper bound sup' },
  { tex: '\\inf', glyph: 'inf', name: 'Infimum', cat: 'Calculus', kw: 'infimum greatest lower bound inf' },
  { tex: '\\arg\\max', glyph: 'arg max', name: 'Argmax', cat: 'Calculus', kw: 'argmax argument maximum optimization' },
  { tex: '\\arg\\min', glyph: 'arg min', name: 'Argmin', cat: 'Calculus', kw: 'argmin argument minimum optimization' },
  { tex: '\\pm', glyph: '±', name: 'Plus or minus', cat: 'Calculus', kw: 'plus minus pm error bar' },
  { tex: '\\mp', glyph: '∓', name: 'Minus or plus', cat: 'Calculus', kw: 'minus plus mp' },
  { tex: '\\cdot', glyph: '·', name: 'Center dot', cat: 'Calculus', kw: 'dot multiplication inner product cdot' },
  { tex: '\\circ', glyph: '∘', name: 'Composition', cat: 'Calculus', kw: 'composition circle compose function' },
  { tex: '\\otimes', glyph: '⊗', name: 'Tensor / Kronecker product', cat: 'Calculus', kw: 'tensor product kronecker outer otimes' },
  { tex: '\\oplus', glyph: '⊕', name: 'Direct sum / XOR', cat: 'Calculus', kw: 'direct sum xor oplus' },
  { tex: '\\dagger', glyph: '†', name: 'Dagger / adjoint', cat: 'Calculus', kw: 'dagger adjoint conjugate transpose' },
  { tex: '\\sqrt{}', preview: '\\sqrt{x}', glyph: '√', name: 'Square root', cat: 'Calculus', kw: 'square root radical sqrt' },
  { tex: '\\frac{}{}', preview: '\\frac{a}{b}', glyph: 'a/b', name: 'Fraction', cat: 'Calculus', kw: 'fraction divide ratio frac' },

  // ---- Relations ----
  { tex: '\\approx', glyph: '≈', name: 'Approximately equal', cat: 'Relations', kw: 'approximately equal approx about almost' },
  { tex: '\\equiv', glyph: '≡', name: 'Equivalent / identically equal', cat: 'Relations', kw: 'equivalent identical congruent definition equiv' },
  { tex: '\\neq', glyph: '≠', name: 'Not equal', cat: 'Relations', kw: 'not equal neq different' },
  { tex: '\\leq', glyph: '≤', name: 'Less than or equal', cat: 'Relations', kw: 'less than or equal leq le at most' },
  { tex: '\\geq', glyph: '≥', name: 'Greater than or equal', cat: 'Relations', kw: 'greater than or equal geq ge at least' },
  { tex: '\\ll', glyph: '≪', name: 'Much less than', cat: 'Relations', kw: 'much less than ll smaller' },
  { tex: '\\gg', glyph: '≫', name: 'Much greater than', cat: 'Relations', kw: 'much greater than gg larger' },
  { tex: '\\sim', glyph: '∼', name: 'Distributed as / similar', cat: 'Relations', kw: 'similar distributed as tilde sim asymptotic' },
  { tex: '\\simeq', glyph: '≃', name: 'Asymptotically equal', cat: 'Relations', kw: 'similar or equal simeq isomorphic' },
  { tex: '\\cong', glyph: '≅', name: 'Congruent / isomorphic', cat: 'Relations', kw: 'congruent isomorphic cong' },
  { tex: '\\propto', glyph: '∝', name: 'Proportional to', cat: 'Relations', kw: 'proportional to propto varies' },
  { tex: '\\perp', glyph: '⊥', name: 'Perpendicular / independent', cat: 'Relations', kw: 'perpendicular orthogonal independent perp' },
  { tex: '\\parallel', glyph: '∥', name: 'Parallel', cat: 'Relations', kw: 'parallel lines' },
  { tex: '\\mid', glyph: '∣', name: 'Given / divides', cat: 'Relations', kw: 'given conditional divides such that mid bar' },
  { tex: '\\asymp', glyph: '≍', name: 'Asymptotically equivalent', cat: 'Relations', kw: 'asymptotic equivalent asymp' },
  { tex: '\\triangleq', glyph: '≜', name: 'Defined as (triangle eq)', cat: 'Relations', kw: 'defined as equals by definition triangleq', pkgs: ['amssymb'] },
  { tex: '\\coloneqq', glyph: '≔', name: 'Defined as (colon eq)', cat: 'Relations', kw: 'defined as assign colon equals coloneqq', pkgs: ['mathtools'] },

  // ---- Arrows ----
  { tex: '\\to', glyph: '→', name: 'Right arrow (to)', cat: 'Arrows', kw: 'right arrow to converges maps tends' },
  { tex: '\\leftarrow', glyph: '←', name: 'Left arrow', cat: 'Arrows', kw: 'left arrow gets assigned' },
  { tex: '\\leftrightarrow', glyph: '↔', name: 'Left-right arrow', cat: 'Arrows', kw: 'left right arrow bidirectional' },
  { tex: '\\Rightarrow', glyph: '⇒', name: 'Double right arrow', cat: 'Arrows', kw: 'double right arrow implies consequence' },
  { tex: '\\Leftarrow', glyph: '⇐', name: 'Double left arrow', cat: 'Arrows', kw: 'double left arrow implied by' },
  { tex: '\\Leftrightarrow', glyph: '⇔', name: 'Double left-right arrow', cat: 'Arrows', kw: 'double left right arrow iff equivalent' },
  { tex: '\\mapsto', glyph: '↦', name: 'Maps to', cat: 'Arrows', kw: 'maps to mapsto function assignment' },
  { tex: '\\xrightarrow{}', preview: '\\xrightarrow{p}', glyph: '→', name: 'Labeled right arrow', cat: 'Arrows', kw: 'labeled arrow xrightarrow converges in probability almost surely', pkgs: ['amsmath'] },
  { tex: '\\xleftarrow{}', preview: '\\xleftarrow{f}', glyph: '←', name: 'Labeled left arrow', cat: 'Arrows', kw: 'labeled left arrow xleftarrow', pkgs: ['amsmath'] },
  { tex: '\\uparrow', glyph: '↑', name: 'Up arrow', cat: 'Arrows', kw: 'up arrow increase monotone' },
  { tex: '\\downarrow', glyph: '↓', name: 'Down arrow', cat: 'Arrows', kw: 'down arrow decrease monotone' },
  { tex: '\\hookrightarrow', glyph: '↪', name: 'Hook right arrow (inclusion)', cat: 'Arrows', kw: 'hook arrow inclusion embedding injective' },
  { tex: '\\rightharpoonup', glyph: '⇀', name: 'Weak convergence harpoon', cat: 'Arrows', kw: 'harpoon weak convergence rightharpoonup' },
  { tex: '\\leadsto', glyph: '⇝', name: 'Leads to', cat: 'Arrows', kw: 'leads to squiggly arrow leadsto', pkgs: ['amssymb'] },

  // ---- Delimiters, Accents & Notation ----
  { tex: '\\langle', glyph: '⟨', name: 'Left angle bracket', cat: 'Notation', kw: 'left angle bracket inner product langle' },
  { tex: '\\rangle', glyph: '⟩', name: 'Right angle bracket', cat: 'Notation', kw: 'right angle bracket inner product rangle' },
  { tex: '\\lfloor', glyph: '⌊', name: 'Left floor', cat: 'Notation', kw: 'left floor bracket integer part' },
  { tex: '\\rfloor', glyph: '⌋', name: 'Right floor', cat: 'Notation', kw: 'right floor bracket integer part' },
  { tex: '\\lceil', glyph: '⌈', name: 'Left ceiling', cat: 'Notation', kw: 'left ceiling bracket ceil' },
  { tex: '\\rceil', glyph: '⌉', name: 'Right ceiling', cat: 'Notation', kw: 'right ceiling bracket ceil' },
  { tex: '\\|', glyph: '‖', name: 'Double vertical bar (norm)', cat: 'Notation', kw: 'norm double bar vertical' },
  { tex: '\\hat{}', preview: '\\hat{x}', glyph: 'x̂', name: 'Hat accent (estimator)', cat: 'Notation', kw: 'hat estimator accent circumflex' },
  { tex: '\\tilde{}', preview: '\\tilde{x}', glyph: 'x̃', name: 'Tilde accent', cat: 'Notation', kw: 'tilde accent approximate' },
  { tex: '\\bar{}', preview: '\\bar{x}', glyph: 'x̄', name: 'Bar accent (sample mean)', cat: 'Notation', kw: 'bar mean average overline accent' },
  { tex: '\\vec{}', preview: '\\vec{v}', glyph: 'v⃗', name: 'Vector arrow accent', cat: 'Notation', kw: 'vector arrow vec accent' },
  { tex: '\\dot{}', preview: '\\dot{x}', glyph: 'ẋ', name: 'Time derivative dot', cat: 'Notation', kw: 'dot derivative time accent' },
  { tex: '\\ddot{}', preview: '\\ddot{x}', glyph: 'ẍ', name: 'Second derivative ddot', cat: 'Notation', kw: 'double dot second derivative acceleration ddot' },
  { tex: '\\widehat{}', preview: '\\widehat{xy}', glyph: 'x̂', name: 'Wide hat', cat: 'Notation', kw: 'wide hat estimator widehat' },
  { tex: '\\overline{}', preview: '\\overline{x}', glyph: 'x̄', name: 'Overline / closure', cat: 'Notation', kw: 'overline bar closure conjugate complement' },
  { tex: '\\dots', glyph: '…', name: 'Low ellipsis', cat: 'Notation', kw: 'dots ellipsis ldots sequence' },
  { tex: '\\cdots', glyph: '⋯', name: 'Centered ellipsis', cat: 'Notation', kw: 'centered dots cdots multiplication' },
  { tex: '\\vdots', glyph: '⋮', name: 'Vertical ellipsis', cat: 'Notation', kw: 'vertical dots vdots matrix' },
  { tex: '\\ddots', glyph: '⋱', name: 'Diagonal ellipsis', cat: 'Notation', kw: 'diagonal dots ddots matrix' },
  { tex: '\\mathcal{O}', glyph: '𝒪', name: 'Big-O notation', cat: 'Notation', kw: 'big o complexity calligraphic mathcal o' },
  { tex: '\\mathcal{L}', glyph: 'ℒ', name: 'Lagrangian / Likelihood', cat: 'Notation', kw: 'lagrangian likelihood loss calligraphic mathcal l' },
  { tex: '\\mathcal{N}', glyph: '𝒩', name: 'Normal distribution', cat: 'Notation', kw: 'normal gaussian distribution calligraphic mathcal n' },
  { tex: '\\ell', glyph: 'ℓ', name: 'Script l (log-likelihood)', cat: 'Notation', kw: 'script l ell log likelihood norm' },
  { tex: '\\hbar', glyph: 'ℏ', name: 'Reduced Planck constant', cat: 'Notation', kw: 'hbar planck constant physics' },
];

export function loadSymbolMru() {
  try {
    const raw = localStorage.getItem(MRU_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch (e) {
    return [];
  }
}

export function noteSymbolUsed(tex) {
  if (!tex) return [];
  const next = [tex, ...loadSymbolMru().filter((x) => x !== tex)].slice(0, MRU_MAX);
  try { localStorage.setItem(MRU_KEY, JSON.stringify(next)); } catch (e) { /* private mode */ }
  return next;
}

export function scoreSymbol(query, item) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return 1;
  const texL = item.tex.toLowerCase();
  const bare = texL.replace(/^\+/, '');
  const qBare = q.replace(/^\+/, '');
  const nameL = item.name.toLowerCase();
  const hay = (texL + ' ' + bare + ' ' + nameL + ' ' + item.cat.toLowerCase() + ' ' + item.kw.toLowerCase());
  if (texL === q || bare === qBare) return 100;
  if (bare.startsWith(qBare) || texL.startsWith(q)) return 80;
  if (nameL === q) return 75;
  if (nameL.startsWith(q)) return 65;
  if (texL.includes(q) || bare.includes(qBare)) return 55;
  if (nameL.includes(q)) return 45;
  const tokens = q.split(/s+/).filter(Boolean);
  if (tokens.length && tokens.every((tok) => hay.includes(tok) || hay.includes(tok.replace(/^\+/, '')))) {
    return 30;
  }
  return 0;
}

export function filterSymbols(query, mru = loadSymbolMru()) {
  const rank = (tex) => {
    const i = mru.indexOf(tex);
    return i < 0 ? MRU_MAX + 1 : i;
  };
  const q = String(query || '').trim();
  const out = [];
  for (const item of SYMBOL_CATALOG) {
    const s = scoreSymbol(q, item);
    if (s > 0) out.push({ item, score: s, recent: rank(item.tex) < MRU_MAX + 1, mruRank: rank(item.tex) });
  }
  out.sort((a, b) => {
    if (!q) {
      if (a.recent !== b.recent) return a.recent ? -1 : 1;
      if (a.recent && b.recent) return a.mruRank - b.mruRank;
      return 0;
    }
    if (b.score !== a.score) return b.score - a.score;
    if (a.recent !== b.recent) return a.recent ? -1 : 1;
    if (a.recent && b.recent) return a.mruRank - b.mruRank;
    return a.item.name.localeCompare(b.item.name);
  });
  return out;
}

function renderPreview(app, item) {
  const box = mk('span', 'sp-prev');
  box.setAttribute('aria-hidden', 'true');
  const tex = item.preview || item.tex;
  if (app && app.renderer && typeof app.renderer.katex === 'function') {
    try {
      // The renderer returns { html, err, loading? }; errors and loading fall back to the glyph.
      const r = app.renderer.katex(tex, false);
      if (r && !r.err && !r.loading && typeof r.html === 'string' && r.html) { box.innerHTML = r.html; return box; }
    } catch (e) { /* fall back to unicode glyph */ }
  }
  box.textContent = item.glyph || item.tex;
  return box;
}

export function openSymbolPicker(app) {
  // If already open, focus its search box
  const existing = document.querySelector('.pop-sp');
  if (existing) {
    const q = existing.querySelector('#sp-q');
    if (q) { q.focus(); q.select(); }
    return;
  }

  const eqOpen = !!(app.eqPop && app.eqPop());
  const back = !eqOpen && app.caretNow ? app.caretNow() : null;
  const kept = back && !back.ghost && back.f != null
    ? (back.collapsed ? { f: back.f, p: back.a, bias: 1 } : { f: back.f, p: back.a, selA: back.a, selB: back.b })
    : null;

  let p;
  let overlay = false;
  let onDocMouseDown = null;
  let onDocKeyDown = null;

  const closeOverlay = (restoreFocus) => {
    if (!overlay) {
      app.closePop(!restoreFocus);
      return;
    }
    if (onDocMouseDown) document.removeEventListener('mousedown', onDocMouseDown, true);
    if (onDocKeyDown) document.removeEventListener('keydown', onDocKeyDown, true);
    if (p && p.parentNode) p.parentNode.removeChild(p);
    if (restoreFocus && app.eqPop && app.eqPop() && app.eqFocus) app.eqFocus();
  };

  const W = Math.min(500, window.innerWidth - 16);
  if (eqOpen) {
    // Mount as a floating overlay above the open equation popover so we do not close .pop-math
    overlay = true;
    p = document.createElement('div');
    p.className = 'pop pop-sp pop-sp-over';
    p.setAttribute('role', 'dialog');
    p.setAttribute('aria-label', 'Insert Symbol / Math Operator');
    const h = mk('div', 'pop-h');
    const t = mk('span', '', 'Insert Symbol / Math Operator');
    t.id = 'sp-title';
    p.setAttribute('aria-labelledby', t.id);
    const x = mk('button', 'pop-x');
    x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.innerHTML = '&times;';
    x.addEventListener('click', () => closeOverlay(true));
    h.append(t, x);
    p.appendChild(h);
    p.style.left = Math.max(8, Math.round((window.innerWidth - W) / 2)) + 'px';
    p.style.top = '70px';
    p.style.width = W + 'px';
    p.addEventListener('mousedown', (e) => e.stopPropagation());
    document.body.appendChild(p);
    onDocMouseDown = (e) => {
      if (p && !p.contains(e.target)) closeOverlay(false);
    };
    onDocKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeOverlay(true);
      }
    };
    document.addEventListener('mousedown', onDocMouseDown, true);
    document.addEventListener('keydown', onDocKeyDown, true);
  } else {
    p = app.makePop(null, 'pop-sp', 'Insert Symbol / Math Operator');
    app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 70, bottom: 70, width: W, height: 0 };
    app.pop.returnCaret = kept;
  }

  const inp = mk('input');
  inp.type = 'text';
  inp.id = 'sp-q';
  inp.placeholder = 'Search by LaTeX (\\forall, mathbb) or keyword (expectation, subset)';
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'Search LaTeX symbols and math operators');

  const list = mk('div', 'sp-list');
  list.id = 'sp-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'LaTeX symbols and operators');
  inp.setAttribute('role', 'combobox');
  inp.setAttribute('aria-controls', list.id);
  inp.setAttribute('aria-expanded', 'true');
  inp.setAttribute('aria-autocomplete', 'list');

  const hint = mk('div', 'sp-hint', eqOpen
    ? 'Enter inserts into the open equation · Esc returns to equation'
    : 'Enter inserts inline math ($…$) · Esc returns to page');

  const live = mk('div', 'sr');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');

  p.append(inp, list, hint, live);

  let rows = [];
  let hi = 0;

  const insertChoice = (entry) => {
    if (!entry) return;
    const { item } = entry;
    noteSymbolUsed(item.tex);
    if (eqOpen && app.eqPop && app.eqPop()) {
      closeOverlay(false);
      if (app.eqInsert) app.eqInsert(item.tex);
      if (app.eqFocus) app.eqFocus();
      return;
    }
    app.closePop(true);
    if (kept && app.restoreCaret) app.restoreCaret(kept, true);
    if (app.root) app.root.focus({ preventScroll: true });
    const c = app.caretNow ? app.caretNow() : null;
    const inRaw = !!(c && !c.ghost && app.texHere && app.texHere());
    const payload = inRaw ? item.tex : '$' + item.tex + '$';
    if (app.insertTeX) app.insertTeX(payload, item.pkgs || []);
  };

  const draw = () => {
    const q = inp.value;
    rows = filterSymbols(q);
    hi = Math.min(hi, Math.max(0, rows.length - 1));
    list.replaceChildren();
    let shownRecentHeader = false;
    let shownAllHeader = false;
    rows.forEach((entry, i) => {
      if (!q.trim()) {
        if (entry.recent && !shownRecentHeader) {
          shownRecentHeader = true;
          const sh = mk('div', 'sp-sec', 'Recent');
          sh.setAttribute('aria-hidden', 'true');
          list.appendChild(sh);
        } else if (!entry.recent && shownRecentHeader && !shownAllHeader) {
          shownAllHeader = true;
          const sh = mk('div', 'sp-sec', 'All symbols');
          sh.setAttribute('aria-hidden', 'true');
          list.appendChild(sh);
        }
      }
      const b = mk('div', 'sp-item' + (i === hi ? ' on' : ''));
      b.id = 'sp-' + i;
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', i === hi ? 'true' : 'false');
      b.dataset.tex = entry.item.tex;

      const prev = renderPreview(app, entry.item);
      const mid = mk('span', 'sp-mid');
      const nm = mk('span', 'sp-name', entry.item.name);
      const cmd = mk('code', 'sp-cmd', entry.item.tex);
      mid.append(nm, cmd);
      const tag = mk('span', 'sp-cat', entry.recent ? 'Recent' : entry.item.cat);
      b.append(prev, mid, tag);
      b.addEventListener('mousedown', (e) => { e.preventDefault(); insertChoice(entry); });
      b.addEventListener('mousemove', () => { if (hi !== i) { hi = i; mark(); } });
      list.appendChild(b);
    });
    if (!rows.length) {
      list.appendChild(mk('div', 'sp-none', 'No symbols match "' + q.trim() + '".'));
    }
    inp.setAttribute('aria-activedescendant', rows[hi] ? 'sp-' + hi : '');
    live.textContent = rows.length ? rows.length + (rows.length === 1 ? ' symbol' : ' symbols') : 'No matching symbols';
  };

  const mark = () => {
    const items = list.querySelectorAll('.sp-item');
    items.forEach((el, i) => {
      const on = i === hi;
      el.classList.toggle('on', on);
      el.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) el.scrollIntoView({ block: 'nearest' });
    });
    inp.setAttribute('aria-activedescendant', rows[hi] ? 'sp-' + hi : '');
  };

  inp.addEventListener('input', () => { hi = 0; draw(); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (rows.length) { hi = (hi + 1) % rows.length; mark(); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (rows.length) { hi = (hi - 1 + rows.length) % rows.length; mark(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (rows[hi]) insertChoice(rows[hi]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeOverlay(true);
    }
  });

  draw();
  if (!overlay && app.positionPop) app.positionPop();
  requestAnimationFrame(() => inp.focus());
}
