// Rikuy model: turns the syntax tree into blocks of flow items with
// numbering, cross references and citations resolved. Every editable
// character keeps a pointer to its exact source range.
import { parse, scanUserSigs, CHARS, ACCENTS, splitRows, MATH_BUDGET } from './parser.js';
import { nativeParse } from './native.js';
import { filesRead, resolveIn, commandFile, commandSpan } from './scan.js';
import { refsSetup, readIndexArg, indexKey, istRight } from './refsrc.js';
import { parseBib, texToPlain, shortAuthors, entryYear, formatEntry, formatPlain, PLAIN_BST } from './bib.js';
import { siTex, siOptions, siUnitSymbol } from './siunitx.js';
import { widgetPath, hashText } from './widget.js';
import { rtlDocument, languageDir, documentLang } from './scripts.js';
import { isLatexMark, readEnvBegin, thmMakersIn } from './styles.js';
import { readHeadLooks, defaultLook, startsectionShapes } from './looks.js';
import { readPage, paperName, NO_MEDIA_CLASSES, setsMedia, KOMA_CLASS } from './pagesrc.js';
import { DVIPS_COLORS, BASE_COLORS } from './ui/kit.js';
import { fieldText } from './fields.js';
import { readField } from './forms.js';

const DVIPS = Object.fromEntries(DVIPS_COLORS), XC = Object.fromEntries(BASE_COLORS);
import { listSetup, formatOf, numText, bulletGlyph, INDENT_KEYS, setNewLists } from './lists.js';

const WIDGET_FILE = /\.html?$/i;
// the page's set up of the last preamble read (Builder.pageSetup)
const PAGE_CACHE = { key: null, lineAt: -1, value: null };
const STY = {
  textbf: 'bf', textit: 'it', emph: 'em', texttt: 'tt', textsc: 'sc', textsf: 'sf', textrm: 'rm', textup: 'up',
  textsl: 'sl', textmd: 'md', textnormal: 'rm', underline: 'ul', uline: 'ul', uuline: 'ul2', uwave: 'ulw',
  sout: 'so', xout: 'so', hl: 'hl', textsuperscript: 'sup', textsubscript: 'sub', mbox: 'nb', text: 'rm',
  fbox: 'fbox', MakeUppercase: 'upper', uppercase: 'upper', MakeLowercase: 'lower', lowercase: 'lower',
  textcircled: 'circ', centerline: 'rm', foreignlanguage: '', textls: 'ls', ensure: '', phantom: 'ph', hphantom: 'ph',
  // beamer's: the words of every slide drawn at once, as its handout prints them
  only: '', uncover: '', visible: '', invisible: '', alert: '', structure: '',
  // ulem's dashed and dotted lines; the double strikethrough the Font group defines (src/cmd/font.js)
  dashuline: 'uld', dotuline: 'ulo', culine: 'ul', dsout: 'so2', ruby: 'ruby',
  // graphicx's mirror (B8: a picture flipped by Flip Horizontal)
  reflectbox: 'fliph'
};
// the looks the page has for a family of type (\fontfamily{ppl}, fontspec's names, the document's
// font packages): a class y-ff-<look>, a face of app.css
const FAMILY_LOOK = {
  ptm: 'times', qtm: 'times', ntxtlf: 'times', ntxrm: 'times', ppl: 'palatino', qpl: 'palatino', pplx: 'palatino', pplj: 'palatino', zpltlf: 'palatino',
  phv: 'sans', qhv: 'sans', lmss: 'sans', cmss: 'sans', pag: 'sans', bch: 'charter', xch: 'charter', 'XCharter-TLF': 'charter', pnc: 'schola', qcs: 'schola',
  pbk: 'bookman', qbk: 'bookman', jkp: 'kp', lmtt: 'mono', cmtt: 'mono', pcr: 'mono', qcr: 'mono', lmr: 'serif', cmr: 'serif'
};
export function fontLook(name) {
  const n = String(name || '').trim();
  // (the document's text: "constructor" names no family, though every object has one)
  if (Object.hasOwn(FAMILY_LOOK, n)) return FAMILY_LOOK[n];
  const l = n.toLowerCase().replace(/[^a-z]/g, '');
  if (/termes|times/.test(l)) return 'times';
  if (/pagella|palatino|palladio/.test(l)) return 'palatino';
  if (/heros|helvetica|arial|biolinum|sans/.test(l)) return 'sans';
  if (/charter/.test(l)) return 'charter';
  if (/schola|schoolbook/.test(l)) return 'schola';
  if (/bonum|bookman/.test(l)) return 'bookman';
  if (/cursor|courier|mono|typewriter/.test(l)) return 'mono';
  if (/latinmodern|computermodern|^lm/.test(l)) return 'serif';
  return '';
}
const DECL = {
  bf: 'bf', bfseries: 'bf', it: 'it', itshape: 'it', em: 'em', tt: 'tt', ttfamily: 'tt', sc: 'sc', scshape: 'sc',
  sf: 'sf', sffamily: 'sf', rm: 'rm', rmfamily: 'rm', normalfont: 'rm', sl: 'sl', slshape: 'sl', upshape: 'up',
  mdseries: 'md', tiny: 'z-tiny', scriptsize: 'z-scriptsize', footnotesize: 'z-footnotesize', small: 'z-small',
  normalsize: 'z-normalsize', large: 'z-large', Large: 'z-Large', LARGE: 'z-LARGE', huge: 'z-huge', Huge: 'z-Huge'
};
// commands that set a file's contents in the PDF: [label on the page, index of the file argument]
const FILE_CMDS = {
  lstinputlisting: ['listing', 1], inputminted: ['listing', 2], verbatiminput: ['listing', 0], VerbatimInput: ['listing', 1],
  BVerbatimInput: ['listing', 1], LVerbatimInput: ['listing', 1], includepdf: ['PDF', 1], includesvg: ['figure', 1],
  includestandalone: ['figure', 1],
  // tables set from a database or a data file
  DTLdisplaydb: ['table', 1], DTLdisplaylongdb: ['table', 1], csvautotabular: ['table', 1], csvautobooktabular: ['table', 1],
  csvautolongtable: ['table', 1], csvautobooklongtable: ['table', 1], pgfplotstabletypeset: ['table', 1],
  DTLpiechart: ['chart', 2], DTLbarchart: ['chart', 2], DTLmultibarchart: ['chart', 2],
  // chemfig: a molecule drawn from its code (the code is not text)
  chemfig: ['molecule', -1], chemname: ['molecule', -1], arrow: ['arrow', -1],
};
const SI_CMDS = new Set(['num', 'SI', 'si', 'qty', 'unit', 'numrange', 'SIrange', 'qtyrange', 'numlist', 'SIlist', 'qtylist', 'numproduct', 'SIproduct', 'qtyproduct', 'ang', 'tablenum']);
// a package's options as { key: value or true }, for src/pagesrc.js setsMedia
const optsOf = (op) => Object.fromEntries(String(op || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => { const q = x.indexOf('='); return q < 0 ? [x, true] : [x.slice(0, q).trim(), x.slice(q + 1).trim()]; }));
// (R4) the layout's registers, written as TeX's assignments in a document's text
// (\columnseprule=.4pt before a multicols): no text of the page (INVIS), their value read off with
// them (ASSIGN); the page drew the value as words, "=.4pt"
const LAYOUT_REGS = ['columnseprule', 'columnsep', 'baselineskip', 'lineskip', 'lineskiplimit', 'topsep', 'itemsep', 'parsep', 'partopsep', 'fboxsep', 'fboxrule',
  'arraycolsep', 'tabcolsep', 'arrayrulewidth', 'doublerulesep', 'abovedisplayskip', 'belowdisplayskip', 'abovedisplayshortskip', 'belowdisplayshortskip',
  'textfloatsep', 'intextsep', 'floatsep', 'labelsep', 'labelwidth', 'itemindent', 'listparindent', 'unitlength', 'jot', 'mathsurround', 'parfillskip',
  'hfuzz', 'vfuzz', 'hbadness', 'vbadness', 'brokenpenalty', 'predisplaypenalty', 'postdisplaypenalty', 'relpenalty', 'binoppenalty', 'overfullrule'];
const INVIS = new Set([...LAYOUT_REGS,
  // (changepage's and KOMA's indents as commands, \adjustwidth{..}{..}..\endadjustwidth: no words)
  'adjustwidth', 'endadjustwidth', 'addmargin', 'endaddmargin', 'ignorespaces', 'goodbreak',
  'label', 'index', 'glossary', 'nomenclature', 'nocite', 'phantomsection', 'protect', 'relax', 'indent', 'sloppy', 'fussy',
  'frenchspacing', 'makeatletter', 'makeatother', 'raggedright', 'raggedleft', 'addcontentsline', 'setlength',
  'addtolength', 'setcounter', 'addtocounter', 'stepcounter', 'refstepcounter', 'hypersetup', 'pagestyle',
  'thispagestyle', 'pagenumbering', 'allowdisplaybreaks', 'linespread', 'setstretch', 'selectlanguage',
  'captionsetup', 'graphicspath', 'definecolor', 'usepackage', 'RequirePackage', 'bibliographystyle',
  'addbibresource', 'newcounter', 'theoremstyle', 'numberwithin', 'newtheorem', 'newcommand', 'renewcommand',
  'providecommand', 'DeclareRobustCommand', 'def', 'gdef', 'edef', 'xdef', 'let', 'DeclareMathOperator',
  'newenvironment', 'renewenvironment', 'nopagebreak', 'clubpenalty', 'widowpenalty', 'onehalfspacing',
  'doublespacing', 'singlespacing', 'title', 'author', 'date', 'documentclass', 'geometry', 'setkeys',
  'sisetup', 'DeclareSIUnit', 'centering', 'noindent', 'vfill', 'hrule', 'null', 'leavevmode', 'unskip', 'ignorespaces',
  'nolinebreak', 'linebreak_', 'setcitestyle', 'bibpunct', 'DeclareGraphicsExtensions', 'includeonly',
  'pagecolor', 'color', 'normalcolor', 'vphantom', 'strut', 'smallbreak', 'medbreak', 'bigbreak', 'goodbreak',
  'filbreak', 'enlargethispage', 'mskip', 'kern', 'hskip', 'vskip', 'thanks_', 'affil', 'affiliation', 'email',
  'address', 'shorttitle', 'subtitle', 'keywords_', 'hfil', 'endfirsthead', 'endhead', 'endfoot', 'endlastfoot',
  'tabularnewline_', 'newblock', 'hbox_', 'nobreak', 'printindex', 'makeindex', 'urlstyle', 'listfiles',
  'nonumber', 'notag', 'restoregeometry', 'newgeometry', 'linenumbers', 'nolinenumbers', 'doublespace',
  'lstset', 'tikzset', 'pgfplotsset', 'smartdiagramset', 'setlist', 'crefname', 'Crefname', 'newlength', 'AtBeginDocument',
  'AtEndDocument', 'setmainfont', 'setsansfont', 'setmonofont', 'newfontfamily', 'renewbibmacro',
  'DeclareFieldFormat', 'DeclareNameAlias', 'newacronym', 'usetikzlibrary', 'pgfplotstableread', 'tcbuselibrary',
  'SetKwInOut', 'algnewcommand', 'floatname', 'restylefloat', 'newfloat', 'DeclareCaptionFormat', 'setuptoc',
  'counterwithin', 'counterwithout', 'renewenvironment', 'newcolumntype', 'arraystretch', 'tabcolsep', 'renewcommand',
  'textwidth', 'linewidth', 'columnwidth', 'paperwidth', 'paperheight', 'textheight', 'baselineskip', 'parindent',
  'parskip', 'columnsep', 'columnseprule', 'tableofcontents', 'listoffigures', 'listoftables', 'pause', 'onslide', 'titlepage',
  'columnbreak', 'twocolumn', 'onecolumn', 'fi', 'else', 'ifpdf', 'newcount', 'newif', 'printglossaries', 'printglossary',
  'usetkzobj', 'psset', 'schemestart', 'schemestop', 'setatomsep', 'setchemfig', 'definesubmol', 'tikzstyle', 'pgfkeys', 'pgfmathsetmacro', 'pgfmathdeclarefunction', 'pgfdeclarelayer', 'pgfsetlayers',
  'usepgfplotslibrary', 'newglossaryentry', 'loadglsentries', 'makeglossaries', 'DTLloaddb', 'DTLloadrawdb', 'lstdefinestyle', 'colorlet',
  'thispagestyle', 'hline', 'cline', 'rowcolors', 'arrayrulecolor', 'columncolor', 'cellcolor', 'rowcolor', 'toprule', 'midrule', 'bottomrule', 'FloatBarrier', 'balance', 'tightlist',
  // CJK's font settings, and bidi's switches of direction (Builder.declDir reads those first)
  'CJKfamily', 'CJKtilde', 'CJKindent', 'setRTL', 'setLTR', 'setRL', 'setLR',
  // TeX's paragraph registers and setspace's and memoir's spacing (B2: Builder.flow reads them)
  'hangindent', 'hangafter', 'displaywidowpenalty', 'interlinepenalty', 'linepenalty', 'hyphenpenalty', 'exhyphenpenalty',
  'tolerance', 'pretolerance', 'emergencystretch', 'looseness', 'leftskip', 'rightskip', 'OnehalfSpacing', 'DoubleSpacing', 'SingleSpacing', 'setSpacing'
]);
const MULTI_CITES = /^(?:[cC]ites|[pP]arencites|[tT]extcites|[aA]utocites|footcites|footcitetexts|[sS]martcites|supercites)$/;
const CITE_CMDS = new Set(['cite', 'citet', 'citep', 'citealt', 'citealp', 'citeauthor', 'citeyear', 'citeyearpar',
  'Citet', 'Citep', 'Citealt', 'Citealp', 'Citeauthor', 'textcite', 'parencite', 'autocite', 'Textcite',
  'Parencite', 'Autocite', 'footcite', 'smartcite', 'citenum']);
// (R4) acronym's and acro's \ac family, glossaries' \gls family and its acronyms' \acrshort family:
// the argument is an entry's key; the silent ones mark an entry used, unused or listed and print
// nothing (acronym's \acused and \acreset, acro's \acuse, glossaries' \glsadd, \glsreset, \glsunset)
const GLS_CMDS = /^(?:[aA]c(?:[slf]|fi)?p?\*?|ac[sl]u|[iI]ac|[gG]ls(?:pl)?|GLS(?:pl)?|[gG]ls(?:text|first|plural|firstplural|name|symbol|desc|useri)|GLS(?:text|name)|[aA]cr(?:short|long|full)(?:pl)?|ACR(?:short|long|full)(?:pl)?|[gG]lsentry(?:name|text|short|long|plural|symbol|desc)|[gG]lsxtr(?:short|long|full)(?:pl)?|glsadd|acused|acuse|acreset|glsreset|glsunset)$/;
const GLS_SILENT = /^(?:glsadd|acused|acuse|acreset|glsreset|glsunset)$/;
const REF_CMDS = new Set(['ref', 'eqref', 'pageref', 'cref', 'Cref', 'autoref', 'nameref', 'vref', 'Vref', 'labelcref', 'subref', 'cpageref', 'Cpageref']);
const SECTIONS = { part: -1, chapter: 0, section: 1, subsection: 2, subsubsection: 3, paragraph: 4, subparagraph: 5 };
// memoir's \setsecnumdepth{…} names
const SECDEPTH = { ...SECTIONS, book: -2, none: -10, all: 10 };
// commands that end a line of text: an environment followed by one stands alone (Builder.flow)
const BLOCK_CMDS = /^(par|item|maketitle|tableofcontents|listoffigures|listoftables|newpage|clearpage|cleardoublepage|pagebreak|appendix|frontmatter|mainmatter|backmatter|bibliography|printbibliography|bigskip|medskip|smallskip|vspace|input|include|subfile|hrule|caption|captionof)$/;
const LIST_ENVS = new Set(['itemize', 'enumerate', 'description', 'compactitem', 'compactenum', 'inparaenum', 'asparaenum', 'enumerate*', 'itemize*', 'description*', 'dinglist', 'dingautolist', 'Pilist', 'Piautolist', 'list', 'trivlist']);
const ENDPE = /^(itemize|enumerate|description|compactitem|compactenum|compactdesc|asparaitem|asparaenum|asparadesc|dinglist|dingautolist|Pilist|Piautolist|list|trivlist|quote|quotation|verse|center|flushleft|flushright|verbatim\*?|Verbatim|LVerbatim|lstlisting|minted|tabbing|mdframed|thebibliography)$/;
// blindtext's filler in the document's language (English or German where babel or polyglossia sets
// it, Latin's lorem ipsum otherwise), and the sentences its \Blindtext puts before the second, third
// and fourth of every four paragraphs, as the package prints them
const BLIND = {
  la: { pre: ['', '', '', ''], text: 'Lorem ipsum dolor sit amet, consectetuer adipiscing elit. Etiam lobortis facilisis sem. Nullam nec mi et neque pharetra sollicitudin. Praesent imperdiet mi nec ante. Donec ullamcorper, felis non sodales commodo, lectus velit ultrices augue, a dignissim nibh lectus placerat pede. Vivamus nunc nunc, molestie ut, ultricies vel, semper in, velit. Ut porttitor. Praesent in sapien. Lorem ipsum dolor sit amet, consectetuer adipiscing elit. Duis fringilla tristique neque. Sed interdum libero ut metus. Pellentesque placerat. Nam rutrum augue a leo. Morbi sed elit sit amet ante lobortis sollicitudin. Praesent blandit blandit mauris. Praesent lectus tellus, aliquet aliquam, luctus a, egestas a, turpis. Mauris lacinia lorem sit amet ipsum. Nunc quis urna dictum turpis accumsan semper.' },
  en: { pre: ['', 'This is the second paragraph.', 'And after the second paragraph follows the third paragraph.', 'After this fourth paragraph, we start a new paragraph sequence.'], text: 'Hello, here is some text without a meaning. This text should show what a printed text will look like at this place. If you read this text, you will get no information. Really? Is there no information? Is there a difference between this text and some nonsense like \u201cHuardest gefburn\u201d? Kjift \u2013 not at all! A blind text like this gives you information about the selected font, how the letters are written and an impression of the look. This text should contain all letters of the alphabet and it should be written in of the original language. There is no need for special content, but the length of words should match the language.' },
  de: { pre: ['', 'Das hier ist der zweite Absatz.', 'Und nun folgt \u2013 ob man es glaubt oder nicht \u2013 der dritte Absatz.', 'Nach diesem vierten Absatz beginnen wir eine neue Z\u00e4hlung.'], text: 'Dies hier ist ein Blindtext zum Testen von Textausgaben. Wer diesen Text liest, ist selbst schuld. Der Text gibt lediglich den Grauwert der Schrift an. Ist das wirklich so? Ist es gleichg\u00fcltig, ob ich schreibe: \u201eDies ist ein Blindtext\u201c oder \u201eHuardest gefburn\u201c? Kjift \u2013 mitnichten! Ein Blindtext bietet mir wichtige Informationen. An ihm messe ich die Lesbarkeit einer Schrift, ihre Anmutung, wie harmonisch die Figuren zueinander stehen und pr\u00fcfe, wie breit oder schmal sie l\u00e4uft. Ein Blindtext sollte m\u00f6glichst viele verschiedene Buchstaben enthalten und in der Originalsprache gesetzt sein. Er muss keinen Sinn ergeben, sollte aber lesbar sein. Fremdsprachige Texte wie \u201eLorem ipsum\u201c dienen nicht dem eigentlichen Zweck, da sie eine falsche Anmutung vermitteln.' }
};
// (a word a piece: the layout cuts a paragraph between its pieces, so a long filler runs over pages)
const blindWords = (t) => t.split(/(?<= )/).map((w) => ({ k: 'chr', text: w }));
function blindOf(opts) {
  const lang = opts.babel && (opts.lang === 'en' || opts.lang === 'de') ? opts.lang : 'la';
  return { lang, ...BLIND[lang] };
}
// picture mode's \line(a,b){l} and \vector from (x, y), in points: l is how far it goes across (up
// for a vertical one), as LaTeX reads it; null where the slope or length is not read
function picLine(name, x, y, slope, len, ul) {
  const [a, b] = String(slope).split(',').map((v) => parseFloat(v)), l = parseFloat(len) * ul;
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(l) || (a === 0 && b === 0)) return null;
  const dx = a === 0 ? 0 : Math.sign(a) * l, dy = a === 0 ? Math.sign(b) * l : (l * b) / Math.abs(a);
  return { t: 'line', x1: x, y1: y, x2: x + dx, y2: y + dy, arrow: name === 'vector' };
}
// what one \put places at (x, y) (points), from its argument's source: a line, an arrow, a circle
// (\circle* filled), a \framebox, \dashbox or \makebox of (w,h) with its words where [pos] puts
// them, an \oval, or words whose baseline starts there
function picObject(t, x, y, ul, fs) {
  let m = /^\\(line|vector)\s*\(([^()]{1,40})\)\s*\{([^{}]{1,20})\}$/.exec(t);
  if (m) return picLine(m[1], x, y, m[2], m[3], ul);
  m = /^\\circle(\*?)\s*\{([^{}]{1,20})\}$/.exec(t);
  if (m) { const d = parseFloat(m[2]) * ul; return Number.isFinite(d) ? { t: 'circle', cx: x, cy: y, r: d / 2, fill: !!m[1] } : null; }
  m = /^\\(framebox|makebox|dashbox\s*\{[^{}]{1,20}\})\s*\(([^()]{1,40})\)\s*(?:\[([a-z]{1,2})\])?\s*\{([\s\S]{0,400})\}$/.exec(t);
  if (m) {
    const [w, h] = m[2].split(',').map((v) => parseFloat(v) * ul);
    if (!Number.isFinite(w) || !Number.isFinite(h)) return null;
    return { t: 'box', x, y, w, h, frame: m[1][0] === 'f' ? 'solid' : m[1][0] === 'd' ? 'dash' : '', pos: m[3] || '', text: texToPlain(m[4]).trim() };
  }
  // (\oval[part]: t, b, l, r or two of them, the half or the quarter drawn; its corners at most 20pt
  // round, LaTeX's circle font's)
  m = /^\\oval\s*(?:\[[^\]]*\]\s*)?\(([^()]{1,40})\)\s*(?:\[([tblr]{1,2})\])?/.exec(t);
  if (m) { const [w, h] = m[1].split(',').map((v) => parseFloat(v) * ul); return Number.isFinite(w) && Number.isFinite(h) ? { t: 'oval', x: x - w / 2, y: y - h / 2, w, h, r: Math.min(w, h, 40) / 2, part: m[2] || '' } : null; }
  if (!/^\\(qbezier|bezier|graphpaper|multiput|put)\b/.test(t)) { const s = texToPlain(t).trim(); if (s) return { t: 'text', x, y, text: s.slice(0, 400), fs }; }
  return null;
}
// fnpct: a full stop, comma, semicolon or colon right after footnote marks goes before them
// ("word.\u00b9"), and a space between two marks goes; the run's words keep their places in the source
function fnpctSwap(out) {
  for (let i = 0; i < out.length; i++) {
    if (!out[i] || out[i].k !== 'fn') continue;
    let j = i + 1;
    for (;;) {
      const x = out[j];
      if (x && x.k === 'fn') { j++; continue; }
      if (x && x.k === 'chr' && x.cls === 'fnsep') { j++; continue; }
      if (x && x.k === 'seg' && /^\s+$/.test(x.t) && out[j + 1] && out[j + 1].k === 'fn') { out.splice(j, 1); continue; }
      break;
    }
    const n = out[j];
    if (n && n.k === 'seg' && typeof n.t === 'string' && /^[.,;:]/.test(n.t) && Array.isArray(n.map) && n.map.length === 2 * n.t.length) {
      const p = { ...n, t: n.t[0], map: n.map.slice(0, 2) };
      if (n.t.length > 1) out[j] = { ...n, t: n.t.slice(1), map: n.map.slice(2) }; else out.splice(j, 1);
      out.splice(i, 0, p);
      j++;
    }
    i = j;
  }
  return out;
}
// pifont's ZapfDingbats (\ding{n}, \Pisymbol{pzd}{n}): the character Unicode has for each of its
// slots, as Adobe's table (zdingbat.txt) gives it; '' where TeX's pzdr has none (127, 128 to 160,
// 240, 255: TeX prints nothing there, "Missing character" in its log)
export function zapf(n) {
  if (!(n >= 32 && n <= 254)) return '';
  const X = { 0x25: 0x260E, 0x2A: 0x261B, 0x2B: 0x261E, 0x48: 0x2605, 0x6C: 0x25CF, 0x6E: 0x25A0, 0x73: 0x25B2, 0x74: 0x25BC, 0x75: 0x25C6, 0x77: 0x25D7,
    0xA8: 0x2663, 0xA9: 0x2666, 0xAA: 0x2665, 0xAB: 0x2660, 0xD5: 0x2192, 0xD6: 0x2194, 0xD7: 0x2195 };
  let u = X[n];
  if (u == null) {
    if (n === 32) u = 32;
    else if (n <= 0x7E) u = 0x26E0 + n;
    else if (n >= 0xA1 && n <= 0xA7) u = 0x26C0 + n;
    else if (n >= 0xAC && n <= 0xB5) u = 0x2460 + n - 0xAC;
    else if (n >= 0xB6 && n <= 0xD4) u = 0x2776 + n - 0xB6;
    else if (n >= 0xD8 && n <= 0xEF) u = 0x2798 + n - 0xD8;
    else if (n >= 0xF1 && n <= 0xFE) u = 0x27B1 + n - 0xF1;
  }
  return u ? String.fromCodePoint(u) : '';
}
// a number as \char reads it: 46, '56 (octal), "2E (hex), `x (a character's code); NaN otherwise
function charNum(t) {
  t = String(t).trim();
  const m = /^(?:(\d{1,5})|'([0-7]{1,6})|"([0-9A-Fa-f]{1,5})|`\\?(.))$/.exec(t);
  return !m ? NaN : m[1] ? +m[1] : m[2] ? parseInt(m[2], 8) : m[3] ? parseInt(m[3], 16) : m[4].codePointAt(0);
}
const DEFAULT_THMS = {
  theorem: 'Theorem', lemma: 'Lemma', proposition: 'Proposition', corollary: 'Corollary', definition: 'Definition',
  assumption: 'Assumption', remark: 'Remark', example: 'Example', claim: 'Claim', conjecture: 'Conjecture',
  hypothesis: 'Hypothesis', axiom: 'Axiom', fact: 'Fact', observation: 'Observation', notation: 'Notation',
  condition: 'Condition', problem: 'Problem', exercise: 'Exercise', question: 'Question', result: 'Result',
  thm: 'Theorem', lem: 'Lemma', prop: 'Proposition', cor: 'Corollary', defn: 'Definition', dfn: 'Definition',
  assump: 'Assumption', rem: 'Remark', ex: 'Example', conj: 'Conjecture', property: 'Property'
};
const SIZE_SETS = {
  10: { tiny: 0.5, scriptsize: 0.7, footnotesize: 0.8, small: 0.9, normalsize: 1, large: 1.2, Large: 1.44, LARGE: 1.728, huge: 2.074, Huge: 2.488 },
  11: { tiny: 0.548, scriptsize: 0.731, footnotesize: 0.822, small: 0.913, normalsize: 1, large: 1.096, Large: 1.315, LARGE: 1.578, huge: 1.894, Huge: 2.272 },
  12: { tiny: 0.5, scriptsize: 0.667, footnotesize: 0.833, small: 0.9125, normalsize: 1, large: 1.2, Large: 1.44, LARGE: 1.728, huge: 2.074, Huge: 2.074 },
  // extsizes' (extarticle, extreport, extbook: size8.clo to size20.clo)
  8: { tiny: 0.625, scriptsize: 0.625, footnotesize: 0.75, small: 0.875, normalsize: 1, large: 1.25, Large: 1.369, LARGE: 1.5, huge: 1.8, Huge: 2.16 },
  9: { tiny: 0.556, scriptsize: 0.667, footnotesize: 0.778, small: 0.889, normalsize: 1, large: 1.111, Large: 1.217, LARGE: 1.333, huge: 1.6, Huge: 1.92 },
  14: { tiny: 0.417, scriptsize: 0.556, footnotesize: 0.694, small: 0.833, normalsize: 1, large: 1.2, Large: 1.44, LARGE: 1.728, huge: 2.074, Huge: 2.488 },
  17: { tiny: 0.463, scriptsize: 0.579, footnotesize: 0.694, small: 0.833, normalsize: 1, large: 1.2, Large: 1.44, LARGE: 1.728, huge: 2.074, Huge: 2.488 },
  20: { tiny: 0.482, scriptsize: 0.579, footnotesize: 0.694, small: 0.833, normalsize: 1, large: 1.2, Large: 1.44, LARGE: 1.728, huge: 2.073, Huge: 2.487 }
};
// a base size other than 10, 11 and 12pt: the size of its \normalsize, its \baselineskip, the
// widest text, the paragraph indent and a footnote's \baselineskip, as extsizes sets them (KOMA's
// fontsize=13pt and the like: in proportion to 12pt)
const EXT = { 8: { fs: 8, bs: 9.5, tw: 330, pi: 12, fnbs: 7 }, 9: { fs: 9, bs: 11, tw: 330, pi: 14, fnbs: 8 }, 14: { fs: 14.4, bs: 17, tw: 430, pi: 21.6, fnbs: 12 },
  17: { fs: 17.28, bs: 22, tw: 480, pi: 25.9, fnbs: 14 }, 20: { fs: 20.74, bs: 25, tw: 480, pi: 31.1, fnbs: 17 } };
export const extSize = (pt) => EXT[pt] || (pt > 0 && !SIZE_SETS[pt] ? { fs: pt, bs: Math.round(pt * 1.2 * 10) / 10, tw: Math.min(480, Math.round(390 * pt / 12)), pi: 1.5 * pt, fnbs: Math.round(pt * 0.85 * 1.2) } : null);
const FN_SYMS = ['*', '†', '‡', '§', '¶', '‖', '**', '††', '‡‡'];
const isWS = (c) => c === ' ' || c === '\t' || c === '\n' || c === '\r';

// countWords's pattern (marks and joiners are part of a word: नमस्ते is one word, not three)
const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}\p{M}\u200C\u200D'’-]*/gu;
// RUST-PLAN B3: the text runs in Rust (src/runsnative.js), handed in by the page once the module is
// loaded and its hash checked; null runs the JavaScript (textRun, WORD_RE). This file never imports
// the module. WORDS_MIN: a run shorter than this is counted by the pattern (see setNativeRuns).
let NATIVE_RUNS = null;
let WORDS_MIN = Infinity;
export function setNativeRuns(r, wordsMin) { NATIVE_RUNS = r || null; if (wordsMin !== undefined) WORDS_MIN = wordsMin; }

function roman(n) {
  const t = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
  let s = '';
  for (const [v, r] of t) while (n >= v) { s += r; n -= v; }
  return s;
}
const alph = (n) => (n >= 1 && n <= 26 ? String.fromCharCode(96 + n) : String(n));

function parseLen(s, em = 10) {
  // returns length in pt, or null
  const m = /^\s*(-?[\d.]+)\s*(pt|em|ex|in|cm|mm|bp|pc|dd|cc|sp)?/.exec(s || '');
  if (!m) {
    if (/\\(text|line|column)width/.test(s || '')) { const f = /^\s*([\d.]*)/.exec(s)[1]; return { rel: f ? parseFloat(f) : 1 }; }
    return null;
  }
  const v = parseFloat(m[1]);
  const u = m[2] || 'pt';
  const k = { pt: 1, em, ex: em * 0.43, in: 72.27, cm: 28.45, mm: 2.845, bp: 1.00375, pc: 12, dd: 1.07, cc: 12.84, sp: 1 / 65536 }[u];
  const rest = (s || '').slice(m[0].length);
  if (/^\s*\\(text|line|column)width/.test(rest)) return { rel: v };
  return v * k;
}

// (B2) where a paragraph's first and last characters on the page come from in the source: the
// first and last of its items that has a place there (a macro's own text has none)
function visEdges(inl) {
  const at = (x, end) => {
    if (!x) return null;
    if (x.k === 'seg') { if (x.ph || !x.map || !x.map.length) return null; const v = end ? x.map[x.map.length - 1] : x.map[0]; return v >= 0 ? v : null; }
    const v = end ? x.e : x.s;
    return typeof v === 'number' && v >= 0 ? v : null;
  };
  let a = null, z = null;
  for (let i = 0; i < inl.length && a == null; i++) a = at(inl[i], false);
  for (let i = inl.length - 1; i >= 0 && z == null; i--) z = at(inl[i], true);
  return a != null && z != null && z >= a ? [a, z] : null;
}

// (B2) a list of options split at its commas outside braces, and a value's braces taken off
function splitTop(t) {
  const out = [];
  let d = 0, a = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') d++;
    else if (c === '}') d = Math.max(0, d - 1);
    else if (c === ',' && d === 0) { out.push(t.slice(a, i)); a = i + 1; }
  }
  out.push(t.slice(a));
  return out;
}
const unbrace = (t) => (t[0] === '{' && t[t.length - 1] === '}' ? t.slice(1, -1).trim() : t);
// (B2) xcolor's mix of red, green and blue in 255ths, as More colors writes an HTML colour:
// rgb,255:red,231;green,84;blue,128 -> #E75480
// (R2) a picture bullet's label: \includegraphics[options]{file}, maybe in braces
const PIC_LABEL = /^\{?\s*\\includegraphics\s*(?:\[([^\]{}]{0,200})\])?\s*\{([^{}\\%]{1,300})\}\s*\}?$/;
function mixColor(t) {
  const m = /^rgb\s*,\s*255\s*:\s*red\s*,\s*(\d{1,3})\s*;\s*green\s*,\s*(\d{1,3})\s*;\s*blue\s*,\s*(\d{1,3})$/.exec(String(t).trim());
  if (!m || [m[1], m[2], m[3]].some((x) => +x > 255)) return null;
  return '#' + [m[1], m[2], m[3]].map((x) => (+x).toString(16).padStart(2, '0').toUpperCase()).join('');
}

// (B2) line spacing declared in the body, and TeX's register assignments that are no text
// (B2) what a list's environment (quote, adjustwidth, itemize, a theorem) and a box's (tcolorbox,
// minipage) set for their paragraphs: no alignment from around them, as TeX's \list and
// \@parboxrestore set none (a center around a quote centres nothing in it)
const FLUSH = { align: null, flushAll: false };
const SPACING_ENV = { singlespace: 1, 'singlespace*': 1, SingleSpace: 1, onehalfspace: 'h', OnehalfSpace: 'h', doublespace: 'd', DoubleSpace: 'd', spacing: 'x', Spacing: 'x' };
const SPACING_DECL = new Set(['onehalfspacing', 'doublespacing', 'singlespacing', 'OnehalfSpacing', 'DoubleSpacing', 'SingleSpacing']);
const ASSIGN = new Set(['hangindent', 'hangafter', 'parindent', 'parskip', 'widowpenalty', 'clubpenalty', 'displaywidowpenalty', 'interlinepenalty', 'linepenalty',
  'hyphenpenalty', 'exhyphenpenalty', 'tolerance', 'pretolerance', 'emergencystretch', 'looseness', 'leftskip', 'rightskip',
  ...LAYOUT_REGS]);
// (a glue's stretch and shrink go with it, \parfillskip=0pt plus 1fil: review N4)
const ASSIGN_VALUE = /^[ \t]*=?[ \t]*([+-]?(?:\d+(?:\.\d*)?|\.\d+)[ \t]*(?:pt|bp|mm|cm|in|pc|dd|cc|sp|em|ex)?)(?:[ \t]+plus[ \t]*[+-]?(?:\d+(?:\.\d*)?|\.\d+)?[ \t]*(?:pt|bp|mm|cm|in|pc|dd|cc|sp|em|ex|fil{1,3}))?(?:[ \t]+minus[ \t]*[+-]?(?:\d+(?:\.\d*)?|\.\d+)?[ \t]*(?:pt|bp|mm|cm|in|pc|dd|cc|sp|em|ex|fil{1,3}))? ?/;
// setspace's stretch for one and a half and double spacing at 10, 11 and 12 pt (memoir's too)
const ONEHALF = { 10: 1.25, 11: 1.213, 12: 1.241 }, DOUBLE = { 10: 1.667, 11: 1.618, 12: 1.655 };
// the alignment a group {\centering ...\par} gives its paragraph: the declaration first in it,
// and a \par before it closes (else the paragraph ends after the group, without it)
function groupDecl(g, ctx) {
  const ns = g.nodes || [];
  const first = ns.find((n) => !(n.t === 'text' && !ctx.src.slice(n.s, n.e).trim()) && n.t !== 'comment');
  if (!first || first.t !== 'cmd' || !['centering', 'raggedright', 'raggedleft'].includes(first.name)) return null;
  const last = [...ns].reverse().find((n) => !(n.t === 'text' && !ctx.src.slice(n.s, n.e).trim()) && n.t !== 'comment');
  if (!last || !(last.t === 'par' || (last.t === 'cmd' && last.name === 'par'))) return null;
  return first.name === 'centering' ? 'center' : first.name === 'raggedright' ? 'left' : 'right';
}

// ---------------------------------------------------------------------------
// One pass when the previous result's labels and citations still hold;
// otherwise a second pass resolves forward references.
// whether a command of that name is anywhere in the nodes
function hasCmd(ns, name) {
  for (const n of ns) {
    if (n.t === 'cmd' && n.name === name) return true;
    if (n.nodes && hasCmd(n.nodes, name)) return true;
    if (n.args) for (const a of n.args) if (a && a.nodes && hasCmd(a.nodes, name)) return true;
  }
  return false;
}

// A colour given by its numbers, as xcolor's HTML, RGB and rgb models write one: "#RRGGBB", or
// null. The text is the document's, maybe a stranger's: only digits in range make a colour, and
// nothing else of it reaches the page's styles.
export function colorValue(model, spec) {
  model = String(model || '').trim();
  spec = String(spec || '').trim();
  if (model === 'HTML') return /^[0-9a-fA-F]{6}$/.test(spec) ? '#' + spec.toUpperCase() : null;
  const v = spec.split(',').map((x) => x.trim());
  const hex = (n) => Math.round(n).toString(16).padStart(2, '0').toUpperCase();
  if (model === 'RGB' && v.length === 3 && v.every((x) => /^\d{1,3}$/.test(x) && +x <= 255)) return '#' + v.map((x) => hex(+x)).join('');
  if (model === 'rgb' && v.length === 3 && v.every((x) => /^(0|1|0?\.\d{1,6}|1\.0{1,6})$/.test(x))) return '#' + v.map((x) => hex(+x * 255)).join('');
  return null;
}

// The values of a .csv for the page (B7): its first 200 lines of words, 40 values a line, a value
// cut at 200 characters and a line read to 4000; each file read once per separator (a file
// unchanged is the same string, found again in the cache without reading it)
const CSV_CACHE = new Map(), CSV_BUDGET = 40000;
function csvRows(text, sep) {
  let bySep = CSV_CACHE.get(sep);
  if (!bySep) CSV_CACHE.set(sep, (bySep = new Map()));
  const hit = bySep.get(text);
  if (hit) return hit;
  const rows = [];
  for (let p = 0; p < text.length && rows.length < 200;) {
    let e = text.indexOf('\n', p);
    if (e < 0) e = text.length;
    const l = text.slice(p, Math.min(e, p + 4000)).replace(/\r$/, '');
    p = e + 1;
    if (!l.trim()) continue;
    const out = [];
    let cur = '', q = false;
    for (let i = 0; i < l.length && out.length < 40; i++) {
      const c = l[i];
      if (c === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (c === sep && !q) { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur);
    rows.push(out.slice(0, 40).map((x) => { x = x.trim(); return x.length > 200 ? x.slice(0, 200) + '…' : x; }));
  }
  if (bySep.size >= 8) bySep.delete(bySep.keys().next().value);
  bySep.set(text, rows);
  return rows;
}

// The end of a SmartArt with the line after it that puts smartdiagram's own colours back (SmartArt
// Design's Change Colors writes it, src/objfmt.js SMART_RESET): the object a selection takes in
const SMART_RESET_RE = /\s*\\smartdiagramset\s*\{\s*set color list=\{red!40,cyan!40,blue!40,green!40,orange!40,yellow!40,magenta!40,brown!40,violet!40,teal!40\}\s*\}/y;
// (or any list put back, marked by its comment: the document's own colours of before)
const SMART_BACK_RE = /\s*\\smartdiagramset\s*\{(?:[^{}]|\{[^{}]*\})*\}% rikuy: colours back/y;
function smartEnd(src, e) { SMART_BACK_RE.lastIndex = e; if (SMART_BACK_RE.test(src)) return SMART_BACK_RE.lastIndex; SMART_RESET_RE.lastIndex = e; return SMART_RESET_RE.test(src) ? SMART_RESET_RE.lastIndex : e; }

// An optional argument written as text at the start of nodes ("[a)] Lab", "[\\textbf{b)}] Bold"):
// { o, s, e, is, ie, nodes } as the parser gives one, taken out of nodes; null when nodes do not
// start with [ or no ] closes it before a paragraph ends (a par node; LaTeX's first ] outside
// braces ends it, and a ] inside a group is inside another node).
function bracketArg(nodes, src) {
  const n0 = nodes[0];
  if (!n0 || n0.t !== 'text' || src[n0.s] !== '[') return null;
  const kids = [];
  for (let i = 0; i < nodes.length && i < 64; i++) {
    const n = nodes[i], from = i === 0 ? n0.s + 1 : n.s;
    if (n.t !== 'text') { if (n.t === 'par') return null; kids.push(n); continue; }
    // (looked for inside this node only: a stranger's slides with many \item<1>[ and no ] made
    // every item read to the document's end)
    const k = src.slice(from, n.e).indexOf(']'), j = k < 0 ? -1 : from + k;
    if (j < 0) { if (n.e > from) kids.push({ ...n, s: from }); continue; }
    if (j > from) kids.push({ ...n, s: from, e: j });
    nodes.splice(0, i + 1, ...(j + 1 < n.e ? [{ ...n, s: j + 1 }] : []));
    return { o: true, s: n0.s, e: j + 1, is: n0.s + 1, ie: j, nodes: kids };
  }
  return null;
}

export function buildModel(project, hint) {
  if (hint && hint.labels) {
    if (INCR.on) {
      const r = incremental(project, hint);
      if (r) {
        INCR.reused++;
        // (a development build checks every INCR.check-th fast build against the full one, keeps
        // the full one on any difference and says so; 0, a production build's, checks none)
        if (!INCR.check || ++INCR.n % INCR.check) return r;
        INCR.on = false;
        let full;
        try { full = buildModel(project, hint); } finally { INCR.on = true; }
        if (sameModels(r, full)) return r;
        INCR.mismatch++;
        console.warn('Rikuy: the incremental model differed from the full build; the full one is used');
        return full;
      }
    }
    INCR.full++;
    const b = new Builder(project, hint);
    b.run();
    const r = b.result();
    if (sameRefs(hint, r)) return r;
    const b2 = new Builder(project, b);
    b2.run();
    return b2.result();
  }
  const p1 = new Builder(project, null);
  p1.run();
  const p2 = new Builder(project, p1);
  p2.run();
  return p2.result();
}

// ---- a keystroke in a paragraph: the model of the text before, one paragraph built again ----------
//
// Typing in a paragraph of plain text changes that paragraph and nothing else the builder knows: no
// counter, label, citation, heading, macro, footnote or direction moves, so every other unit is the
// one the last build made, the units after the edit with their offsets moved by its length. Where
// that holds (incremental below proves it from the two parse trees and both versions of the
// paragraph), that paragraph is built again in a Builder set up as it was at the paragraph's start,
// and the rest is taken from the last model; else the whole document is built as always. The full
// build is the oracle: test/incremental.test.mjs holds the two equal on the corpus and on thousands
// of random edits. Nothing is cached across documents: each step reads only the last model and
// the new text, so a stranger's document cannot leave anything behind for the next one.
export const INCR = { on: true, reused: 0, full: 0, check: typeof __RIKUY_DEV__ !== 'undefined' && __RIKUY_DEV__ ? 8 : 0, n: 0, mismatch: 0 };

// the commands a paragraph may hold and still be plain text: they read and write no builder state
// (the style wrappers, and characters; a document's own macro of the same name is not plain)
const PURE_CMDS = new Set(['textbf', 'textit', 'emph', 'texttt', 'textsc', 'textsf', 'textrm', 'textup', 'textsl', 'textmd', 'textnormal',
  'underline', 'uline', 'uuline', 'uwave', 'sout', 'xout', 'textsuperscript', 'textsubscript', 'mbox', 'fbox']);
// the names an offset is kept under in a model's units (every numeric field the corpus's models move
// when text is typed before them; test/incremental.test.mjs finds a missed one)
export const OFFSET_KEYS = new Set(['s', 'e', 'is', 'ie', 'itemS', 'itemE', 'listS', 'listE', 'cmdE', 'ps', 'pe', 'vs', 've', 'rs', 're']);
// .bst files that number references in the order they are cited (review E6: IEEEtran and the
// others numbered by author on the page and in Word, by citation order in the PDF)
// The punctuation natbib's \bibstyle@<style> sets for its own styles (\bibpunct): open, close, the
// mark between citations, the one between an author and a year, and the mode, a(uthor-year),
// n(umbers) or s(uperscript numbers) (natbib.sty)
const NAT_BST = {
  plainnat: ['[', ']', ',', ',', 'a'], abbrvnat: ['[', ']', ',', ',', 'a'], unsrtnat: ['[', ']', ',', ',', 'a'], named: ['[', ']', ';', ',', 'a'], agu: ['[', ']', ';', ',', 'a'],
  chicago: ['(', ')', ';', ',', 'a'], copernicus: ['(', ')', ';', ',', 'a'], egu: ['(', ')', ';', ',', 'a'], egs: ['(', ')', ';', ',', 'a'], pass: ['(', ')', ';', ',', 'a'], anngeo: ['(', ')', ';', ',', 'a'], nlinproc: ['(', ')', ';', ',', 'a'],
  agsm: ['(', ')', ',', '', 'a'], kluwer: ['(', ')', ',', '', 'a'], dcu: ['(', ')', ';', ';', 'a'], aa: ['(', ')', ';', '', 'a'],
  plain: ['[', ']', ',', '', 'n'], alpha: ['[', ']', ',', '', 'n'], abbrv: ['[', ']', ',', '', 'n'], unsrt: ['[', ']', ',', '', 'n']
};
// The styles whose .bbl gives natbib no author and year: it numbers their citations whatever its mode
const NAT_NUMBERED_BST = new Set(['plain', 'unsrt', 'abbrv', 'alpha', 'ieeetr', 'siam', 'acm', 'amsplain', 'unsrtnat_num']);
// natbib's options as \ProcessOptions runs them: in the order natbib.sty declares them, not the
// document's (with [round,authoryear], authoryear's round and semicolon first, then round's
// nobibstyle); each \ExecuteOptions as it says. set: \setcitestyle's keywords instead, in the
// document's order, which only switch the mode with authoryear and numbers, take key=value words,
// and leave \bibliographystyle no say.
const NAT_ORDER = ['numbers', 'super', 'authoryear', 'round', 'square', 'angle', 'curly', 'comma', 'semicolon', 'colon', 'nobibstyle', 'bibstyle', 'sort', 'compress', 'sort&compress'];
// natbib's compress: a run of three or more consecutive numbers as a range, 3–5
function compressNums(list) {
  const out = [];
  for (let i = 0; i < list.length;) {
    let j = i;
    while (j + 1 < list.length && +list[j + 1] === +list[j] + 1 && /^\d+$/.test(list[j])) j++;
    if (j - i >= 2) { out.push(list[i] + '–' + list[j]); i = j + 1; } else { out.push(list[i]); i++; }
  }
  return out;
}
function natOptions(O, words, set) {
  const ws = words.map((w) => w.trim()).filter(Boolean);
  for (const x of set ? ws : NAT_ORDER.filter((w) => ws.includes(w))) {
    const kv = /^(open|close|citesep|aysep|yysep)\s*=\s*\{?([^{}]*)\}?$/.exec(x);
    if (kv) { if (set) O[{ open: 'natOpen', close: 'natClose', citesep: 'natSep', aysep: 'aysep', yysep: 'natYysep' }[kv[1]]] = kv[2].trim(); continue; }
    if (x === 'numbers') { O.natNum = true; O.natSup = false; if (!set) { O.natOpen = '['; O.natClose = ']'; O.natSep = ','; O.natBst = false; } }
    else if (x === 'super') { O.natNum = true; O.natSup = true; if (!set) { O.natOpen = ''; O.natClose = ''; O.natBst = false; } }
    else if (x === 'authoryear') { O.natNum = false; O.natSup = false; if (!set) { O.natOpen = '('; O.natClose = ')'; O.natSep = ';'; O.natBst = true; } }
    else if (x === 'round') { O.natOpen = '('; O.natClose = ')'; }
    else if (x === 'square') { O.natOpen = '['; O.natClose = ']'; }
    else if (x === 'curly') { O.natOpen = '{'; O.natClose = '}'; }
    else if (x === 'angle') { O.natOpen = '<'; O.natClose = '>'; }
    else if (x === 'comma') O.natSep = ',';
    else if (x === 'semicolon' || x === 'colon') O.natSep = ';';
    else if (x === 'bibstyle') O.natBst = true;
    else if (x === 'sort') O.natSort = true;
    else if (x === 'compress') O.natCmprs = true;
    else if (x === 'sort&compress') { O.natSort = true; O.natCmprs = true; }
    if (/^(?:round|square|angle|curly|comma|semicolon|colon|nobibstyle)$/.test(x) && !set) O.natBst = false;
  }
  if (set) O.natBst = false;
}
const UNSORTED_BST = new Set(['unsrt', 'unsrtnat', 'ieeetr', 'unsrt_abbrv', 'IEEEtran', 'IEEEtranN', 'IEEEtranSN', 'elsarticle-num', 'vancouver', 'naturemag', 'nature', 'achemso', 'JHEP', 'utphys', 'apsrev4-2', 'apsrev4-1', 'aipnum4-2', 'unsrturl', 'ieeetr_url', 'plainnat_unsrt', 'abbrvnat_unsrt']);
// The first \bibliographystyle of a text that is not in a comment, a verbatim block or \iffalse
function bibStyleIn(t) {
  if (typeof t !== 'string' || t.indexOf('\\bibliographystyle') < 0) return null;
  const u = t.slice(0, 2e6).replace(/\\begin\s*\{(verbatim\*?|Verbatim|lstlisting|minted|comment)\}[\s\S]*?\\end\s*\{\1\}/g, ' ').replace(/\\iffalse\b[\s\S]*?\\fi\b/g, ' ').replace(/(^|[^\\])%[^\n]*/g, '$1');
  const m = /\\bibliographystyle\s*\{([^{}\n]{1,60})\}/.exec(u);
  return m ? m[1].trim() : null;
}

const MATH_READS = /\\(?:eqref|ref|cref|Cref|autoref|label|intertext|shortintertext)\b|color/;

// The nodes a paragraph of plain text may hold: text, characters, the style wrappers, inline math
// that reads no reference or colour; and what reads the document's references (a citation, a
// cross reference, a formula holding one) or writes one the last build made just so (a \label,
// its target what stood before it), whose source goes into kept: an edit keeps the model's
// references as they were only where it leaves these exactly as they were. top: the paragraphs'
// own level, where the blank lines between paragraphs may stand.
function plainNodes(ns, src, macros, kept, top) {
  for (const n of ns) {
    switch (n.t) {
      case 'text': case 'special': case 'comment': case 'verb': case 'stray': break;
      case 'par': if (!top) return false; break;
      case 'math': {
        if (n.display) return false;
        const body = src.slice(n.is, n.ie);
        if (MATH_READS.test(body)) { if (MATH_WRITES.test(body)) return false; kept.push(src.slice(n.s, n.e)); }
        break;
      }
      case 'group': if (!plainNodes(n.nodes, src, macros, kept, false)) return false; break;
      case 'cmd': {
        if (macros.has(n.name)) return false;
        if (CITE_CMDS.has(n.name) || REF_CMDS.has(n.name) || n.name === 'label') { kept.push(src.slice(n.s, n.e)); break; }
        if (!(n.accent || PURE_CMDS.has(n.name) || INCR_PURE.has(n.name) || (Object.prototype.hasOwnProperty.call(CHARS, n.name) && !n.args.length))) return false;
        for (const a of n.args) if (a && !plainNodes(a.nodes, src, macros, kept, false)) return false;
        break;
      }
      default: return false;
    }
  }
  return true;
}
// (what else draws the same whatever stands before it: the logos, the date, an address and a link
// whose words are plain)
const INCR_PURE = new Set(['TeX', 'LaTeX', 'LaTeXe', 'BibTeX', 'XeLaTeX', 'pdfLaTeX', 'LuaLaTeX', 'today', 'url', 'nolinkurl', 'href']);
// (what in a formula writes a label, reads the colours or is an align's text: a full build)
const MATH_WRITES = /\\(?:label|intertext|shortintertext)\b|color/;
// the most paragraphs one edit may touch and still be built alone
const INCR_UNITS = 8;
// A heading whose title an edit of plain words may build again alone: a numbered or starred
// \section and the others at the top level (not the abstract's or the bibliography's, which have
// no command), not run into the paragraph after it (which carries its words: Builder.runIns)
const headUnit = (u) => { const x = u.items.length === 1 ? u.items[0] : null; return !!x && x.type === 'h' && x.ctx === 'h' && typeof x.level === 'number' && x.s === u.s && x.e === u.e && !u.fns.length && !x.runInto; };

// a $ that found no partner: the parse's searches past MATH_BUDGET depend on how many failed, and
// so on text far from the edit
function failedDollars(ns) {
  let k = 0;
  const walk = (xs) => { for (const n of xs) { if (n.t === 'special' && n.err && (n.ch === '$' || n.ch === '$$')) k++; if (n.nodes) walk(n.nodes); if (n.args) for (const a of n.args) if (a) walk(a.nodes); } };
  walk(ns);
  return k;
}

// An offset moved by the edits since a unit was built: steps [[at, d], ...], each in the
// coordinates the one before it left (values in other files, and before `at`, stay)
const move = (v, steps) => { for (const [at, d] of steps) if (v >= at) v += d; return v; };
// A copy of x with every offset into file f moved. memo maps each object to its copy, so what a
// unit shares stays shared in the copy (a footnote's mark is the same object as the footnote atom
// in the text, which Word's export finds by identity; a float's fns are the unit's).
// nest: a LaTeX paragraph's groups, [s, e] pairs.
function shifted(x, f, cur, steps, memo) {
  const was = memo.get(x);
  if (was !== undefined) return was;
  if (Array.isArray(x)) {
    const o = [];
    memo.set(x, o);
    for (const v of x) o.push(v && typeof v === 'object' ? shifted(v, f, cur, steps, memo) : v);
    return o;
  }
  const ef = x.f !== undefined ? x.f : cur, o = {};
  memo.set(x, o);
  for (const k in x) {
    const v = x[k];
    if (typeof v === 'number') o[k] = ef === f && OFFSET_KEYS.has(k) ? move(v, steps) : v;
    else if (k === 'map' && Array.isArray(v)) o[k] = ef === f ? v.map((p) => move(p, steps)) : v;
    else if (k === 'nest' && Array.isArray(v)) o[k] = ef === f ? v.map((q) => q.map((p) => move(p, steps))) : v;
    else if (v && typeof v === 'object' && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype)) o[k] = shifted(v, f, ef, steps, memo);
    else o[k] = v;
  }
  return o;
}
// The smallest offset into file f a unit holds (none below 0: -1 is a character with no source of
// its own), found once per unit: a unit all of whose offsets lie at or after an edit's end moves
// as a whole, by the sum of the edits, however many came before anyone read it.
const BASE_META = new WeakMap();
const STD_UNIT_KEYS = new Set(['f', 's', 'e', 'items', 'fns', 'sig', 'plain', 'key']);
function minOffset(x, f, cur) {
  let m = Infinity;
  const seen = new Set();
  const walk = (y, c) => {
    if (seen.has(y)) return;
    seen.add(y);
    if (Array.isArray(y)) { for (const v of y) if (v && typeof v === 'object') walk(v, c); return; }
    const ef = y.f !== undefined ? y.f : c;
    for (const k in y) {
      const v = y[k];
      if (typeof v === 'number') { if (ef === f && v >= 0 && v < m && OFFSET_KEYS.has(k)) m = v; }
      else if (k === 'map' && Array.isArray(v)) { if (ef === f) for (const q of v) if (q >= 0 && q < m) m = q; }
      else if (k === 'nest' && Array.isArray(v)) { if (ef === f) for (const q of v) for (const p of q) if (p >= 0 && p < m) m = p; }
      else if (v && typeof v === 'object' && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype)) walk(v, ef);
    }
  };
  walk(x, cur);
  return m;
}
function baseMeta(base, f) {
  let meta = BASE_META.get(base);
  if (meta && meta.f === f) return meta;
  let other = false, std = base.f === f, hasPlain = false;
  for (const k in base) {
    if (k === 'plain') hasPlain = true;
    if (k !== 'items' && k !== 'fns' && base[k] && typeof base[k] === 'object') other = true;
    if (std && !STD_UNIT_KEYS.has(k)) std = false;
  }
  meta = { f, min: minOffset(base, f, base.f), other, std, hasPlain };
  BASE_META.set(base, meta);
  return meta;
}
// A unit after the edit, moved: its own range at once (the page's renderer reads only that of a
// block it keeps), its items and footnotes together, with one memo, when either is first read
// (Word's export, the tests).
const LAZY = Symbol('moved');
const TOP = Symbol('topUnit');
function materializeMoved(u) {
  const L = u[LAZY];
  if (!L.made) {
    const memo = new Map(), steps = [[L.min, L.D]];
    L.made = { items: shifted(L.base.items, L.f, L.base.f, steps, memo), fns: shifted(L.base.fns, L.f, L.base.f, steps, memo) };
    L.done = true;
  }
  return L.made;
}
class MovedUnit {
  constructor(base, f, D, min, hasPlain, top, orig) {
    this.f = base.f;
    this.s = base.s >= min ? base.s + D : base.s;
    this.e = base.e >= min ? base.e + D : base.e;
    this.sig = base.sig;
    if (hasPlain) this.plain = base.plain;
    this.key = base.key;
    this[LAZY] = { base, orig: orig || base, f, D, min, done: false, made: null };
    if (top) this[TOP] = true;
  }
  toJSON() {
    const orig = this[LAZY].orig, m = materializeMoved(this), out = {};
    for (const k in orig) {
      if (k === 'items') out.items = m.items;
      else if (k === 'fns') out.fns = m.fns;
      else out[k] = this[k];
    }
    return out;
  }
}
Object.defineProperties(MovedUnit.prototype, {
  items: { enumerable: true, configurable: true, get() { return materializeMoved(this).items; } },
  fns: { enumerable: true, configurable: true, get() { return materializeMoved(this).fns; } }
});
function markTopUnits(blocks, f, tree) {
  const doc = tree && tree.find((n) => n.t === 'env' && n.name === 'document');
  if (!doc || !doc.nodes) return null;
  const L = doc.nodes;
  let a = 0;
  for (const u of blocks) {
    if (u.f !== f) continue;
    while (a < L.length && L[a].e <= u.s) a++;
    let b = a;
    while (b < L.length && L[b].s < u.e) b++;
    if (a < b && L[a].s === u.s && L[b - 1].e === u.e) u[TOP] = true;
  }
  return { s: doc.s, be: doc.be, es: doc.es, e: doc.e };
}
// the unit a moved one was first made from: the same words (src/ui/wordcount.js counts them once and
// keeps the count by it), read without making the moved copy
// (through every move since: a moved unit read once is the base of the next move)
export function unitBase(u) { let x = u; for (let n = 0; n < 1e4 && x && x[LAZY] && x[LAZY].base && x[LAZY].base !== x; n++) x = x[LAZY].base; return x; }
function movedUnit(u, f, at, d) {
  const L = u[LAZY], base = L && !L.done ? L.base : u, D = (L && !L.done ? L.D : 0) + d;
  const meta = baseMeta(base, f), min = meta.min;
  // (an offset before the edit's end in a unit after it, or an object beside the items: moved
  // exactly, step by step, at once)
  if (min + D - d < at || meta.other) { const r = shifted(u, f, f, [[at, d]], new Map()); if (base[TOP]) r[TOP] = true; return r; }
  if (meta.std) return new MovedUnit(base, f, D, min, meta.hasPlain, base[TOP], L ? L.orig : base);
  const steps = [[min, D]], o = {}, lazy = { base, f, D, min, done: false, made: null };
  let made = null;
  const make = () => {
    if (!made) { const memo = new Map(); made = { items: shifted(base.items, f, base.f, steps, memo), fns: shifted(base.fns, f, base.f, steps, memo) }; lazy.done = true; }
    return made;
  };
  for (const k in base) {
    if (k === 'items' || k === 'fns') { Object.defineProperty(o, k, { enumerable: true, configurable: true, get: () => make()[k] }); continue; }
    const v = base[k];
    o[k] = typeof v === 'number' && OFFSET_KEYS.has(k) ? move(v, steps) : v;
  }
  o[LAZY] = lazy;
  if (base[TOP]) o[TOP] = true;
  return o;
}

// The serialised model and, per unit, which of its parts are the same object: what the
// incremental build must give as the full build gives it (the self check below, the tests).
export const modelText = (m) => JSON.stringify(m, (k, v) => (v instanceof Map ? [...v] : v instanceof Set ? [...v] : v));
export function sharedParts(u) {
  if (u instanceof MovedUnit) u = u.toJSON();
  // (objects numbered in the order a walk meets them, which the same JSON makes the same: each
  // meeting of one already met is written down as the pair)
  const seen = new Map(), out = [];
  let n = 0;
  const walk = (x) => {
    const p = seen.get(x);
    if (p !== undefined) { out.push(n + '=' + p); return; }
    seen.set(x, n++);
    if (Array.isArray(x)) { for (const v of x) if (v && typeof v === 'object') walk(v); else n++; }
    else for (const k in x) { const v = x[k]; if (v && typeof v === 'object') walk(v); else n++; }
  };
  if (u && typeof u === 'object') walk(u);
  return out.join(' ');
}
export function sameModels(a, b) {
  if (modelText(a) !== modelText(b) || a.blocks.length !== b.blocks.length) return false;
  for (let i = 0; i < a.blocks.length; i++) if (sharedParts(a.blocks[i]) !== sharedParts(b.blocks[i])) return false;
  return true;
}

// Whether an edit of a text ([p, p + del) of old made [p, p + ins) of now) leaves the user's
// command signatures (scanUserSigs) as they were: plain characters in and out, and no keyword of
// a definition within 80 characters of it and of the spaces around it, in either text
const SIG_CHARS = /[\\{}#[\]]/, SIG_WORDS = /def|newcommand|newenvironment|DocumentEnvironment|DocumentCommand|RobustCommand/;
function sigsKept(old, now, p, del, ins) {
  if (SIG_CHARS.test(old.slice(p, p + del)) || SIG_CHARS.test(now.slice(p, p + ins))) return false;
  const near = (t, a, b) => {
    for (let k = 0; a > 0 && k < 4096 && /\s/.test(t[a - 1]); k++) a--;
    for (let k = 0; b < t.length && k < 4096 && /\s/.test(t[b]); k++) b++;
    return t.slice(Math.max(0, a - 80), Math.min(t.length, b + 80));
  };
  return !SIG_WORDS.test(near(old, p, p + del)) && !SIG_WORDS.test(near(now, p, p + ins));
}

function parseSlice(t, userSigs) { return nativeParse(t, userSigs, true) || parse(t, { userSigs }); }
const AST_OFF = ['s', 'e', 'is', 'ie', 'ne', 'bs', 'be', 'es', 'nameEnd'];
function shiftAst(nodes, off) {
  if (!off) return nodes;
  const walk = (list) => {
    for (const n of list) {
      if (!n) continue;
      for (const k of AST_OFF) if (typeof n[k] === 'number') n[k] += off;
      if (n.nodes) walk(n.nodes);
      if (n.args) walk(n.args);
    }
  };
  walk(nodes);
  return nodes;
}
const UNSAFE_SLICE = /\\(?:begin|end|verb|lstinline|csname|makeatletter|makeatother|catcode|iffalse|fi)(?![A-Za-z@])/;
function sliceSafe(s, allowLeadWs, allowTrailWs) {
  if (!s.length || (!allowLeadWs && /^\s/.test(s)) || (!allowTrailWs && /\s$/.test(s)) || s.endsWith('\\') || s.includes('%') || UNSAFE_SLICE.test(s)) return false;
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 92) { i++; continue; }
    if (c === 123) depth++;
    else if (c === 125 && --depth < 0) return false;
  }
  return depth === 0;
}
const UNKNOWN = 'Unknown command. Click to edit its source.';
function incremental(project, hint) {
  const H = hint._incr;
  if (!H || project.main !== H.main) return null;
  const f = project.main, files = project.files;
  if (files.size !== H.files.size) return null;
  let old = null;
  for (const [n, t] of files) { const was = H.files.get(n); if (was === undefined) return null; if (was !== t) { if (n !== f) return null; old = was; } }
  if (old === null) return null;
  const now = files.get(f);
  // the edit: [p, p + del) of the old text became [p, p + ins) of the new (compared 4096 code units
  // at a time, which the engine does natively, then one by one)
  const E = project.edit;
  let p, del, d;
  if (E && E.f === f && E.old === old && E.now === now) {
    p = E.p; del = E.del; d = E.d;
  } else {
    p = 0;
    const m = Math.min(old.length, now.length);
    const C = 16384;
    while (p + C <= m && old.slice(p, p + C) === now.slice(p, p + C)) p += C;
    while (p < m && old.charCodeAt(p) === now.charCodeAt(p)) p++;
    let q = 0;
    while (q + C <= m - p && old.slice(old.length - q - C, old.length - q) === now.slice(now.length - q - C, now.length - q)) q += C;
    while (q < m - p && old.charCodeAt(old.length - 1 - q) === now.charCodeAt(now.length - 1 - q)) q++;
    del = old.length - q - p; d = now.length - old.length;
  }
  // the units of the main file that hold it: one top level paragraph of plain text, or a few such
  // paragraphs next to each other (Enter splits one paragraph into two, a Backspace at a
  // paragraph's start joins two, a selection over a paragraph break takes it out)
  const touched = (lo, hi) => {
    const B = hint.blocks, n = B.length;
    let i0 = -1, i1 = -1;
    if (H.mono) {
      let a = 0, b = n;
      while (a < b) { const m = (a + b) >> 1; if (B[m].e < lo) a = m + 1; else b = m; }
      for (let i = a; i < n && B[i].s <= hi; i++) {
        if (B[i].e < lo) continue;
        if (i0 >= 0 && i !== i1 + 1) return null;
        if (i0 < 0) i0 = i;
        i1 = i;
      }
    } else {
      for (let i = 0; i < n; i++) {
        const u = B[i];
        if (u.f !== f || u.e < lo || u.s > hi) continue;
        if (i0 >= 0 && i !== i1 + 1) return null;
        if (i0 < 0) i0 = i;
        i1 = i;
      }
    }
    return i0 < 0 || i1 - i0 >= INCR_UNITS || B[i0].s > p || p + del > B[i1].e ? null : [i0, i1];
  };
  // (a Backspace that took the blank line between two paragraphs leaves the spaces around it,
  // which are neither's: the paragraphs on either side of them)
  let R = touched(p, p + del);
  if (!R) {
    let lo = p, hi = p + del;
    while (lo > 0 && p - lo < 64 && /\s/.test(old[lo - 1])) lo--;
    while (hi < old.length && hi - p - del < 64 && /\s/.test(old[hi])) hi++;
    R = touched(lo, hi);
  }
  if (!R) return null;
  const [ui, uj] = R, olds = hint.blocks.slice(ui, uj + 1);
  // (B2's settings an environment gives its paragraphs, or the paragraph's own assignments: none of
  // them on a top level paragraph of plain text, where a full build is the answer anyway)
  const plainUnit = (u) => { const x = u.items.length === 1 ? u.items[0] : null; return !!x && x.type === 'p' && !u.fns.length && !x.cls && x.ctx === 'p' && !x.pad && !x.depth && !x.label && !x.lead && !x.li && !(x.mx || x.box || x.keepLines || x.nohy || x.hang != null); };
  // (or one heading, the edit inside its title: headUnit)
  const head = olds.length === 1 && headUnit(olds[0]) ? olds[0] : null;
  if (!head && !olds.every(plainUnit)) return null;
  const U = { s: olds[0].s, e: olds[olds.length - 1].e }, it = olds[0].items[0];
  // the two parse trees: the same nodes before the paragraphs, the same moved by d after them
  // (the last build's, where the edit cannot have changed one: what it took out and put in holds
  // no brace, backslash, # or bracket, and no definition's keyword stands in or near it, old or
  // new; scanning every file again took 0.3 to 0.7 ms of each key on dev/bench/long)
  let userSigs = H.userSigs && sigsKept(old, now, p, del, del + d) ? H.userSigs : null;
  if (!userSigs) {
    userSigs = {};
    for (const [n, t] of files) if (!WIDGET_FILE.test(n)) scanUserSigs(t, userSigs);
    if (JSON.stringify(userSigs) !== H.sigKey) return null;
  }
  // Parse only the edited unit slice when its boundaries cannot bleed into the rest of the
  // document (avoiding a full-document parse on every keystroke); fall back to full parseCached
  // when H.tree is available and the slice is not locally isolated.
  const docO = H.doc || (H.tree && H.tree.find((n) => n.t === 'env' && n.name === 'document'));
  if (!docO) return null;
  if (H.failed === undefined) { if (!H.tree) return null; H.failed = failedDollars(H.tree); }
  let nodes = null, mine = null, oldMine = null;
  const nextDoc = { s: docO.s, be: docO.be, es: docO.es + d, e: docO.e + d };
  const oldSlice = U.s >= docO.be && U.e <= docO.es && U.s < U.e ? old.slice(U.s, U.e) : '';
  const newSlice = U.s >= docO.be && U.e <= docO.es && U.s < U.e + d ? now.slice(U.s, U.e + d) : '';
  const leftPar = U.s >= 2 && (old.slice(U.s - 2, U.s) === '\n\n' || (U.s >= 4 && old.slice(U.s - 4, U.s) === '\r\n\r\n'));
  const allowLeadWs = U.s > docO.be && !/\s/.test(old[U.s - 1]);
  const allowTrailWs = U.e === docO.es;
  const leadCh = (t) => t.replace(/^\s+/, '');
  const leftOk = U.s === docO.be || ((/\s/.test(old[U.s - 1]) || old[U.s - 1] === '}') && (leftPar || (!/^[[{*]/.test(leadCh(oldSlice)) && !/^[[{*]/.test(leadCh(newSlice)))));
  const rightPar = now.slice(U.e + d, U.e + d + 2) === '\n\n' || now.slice(U.e + d, U.e + d + 4) === '\r\n\r\n';
  const rightOk = U.e === docO.es || now[U.e + d] === '\n' || now[U.e + d] === '\r';
  if (olds.every((u) => u[TOP]) && leftOk && rightOk && sliceSafe(oldSlice, allowLeadWs, allowTrailWs) && sliceSafe(newSlice, allowLeadWs, allowTrailWs)) {
    const om = shiftAst(parseSlice(oldSlice, userSigs), U.s);
    const nm = shiftAst(parseSlice(newSlice, userSigs), U.s);
    const cmdOk = head || rightPar || U.e === docO.es || (nm.length && nm[nm.length - 1].t !== 'cmd' && om.length && om[om.length - 1].t !== 'cmd');
    if (cmdOk && om.length && nm.length && om[0].s === U.s && om[om.length - 1].e === U.e && nm[0].s === U.s && nm[nm.length - 1].e === U.e + d && om[0].t !== 'par' && om[om.length - 1].t !== 'par' && nm[0].t !== 'par' && nm[nm.length - 1].t !== 'par') {
      oldMine = om;
      mine = nm;
    }
  }
  if (!mine) {
    if (!H.tree) return null;
    nodes = parseCached(f, now, userSigs, H.sigKey);
    const docOTree = H.tree.find((n) => n.t === 'env' && n.name === 'document'), docN = nodes.find((n) => n.t === 'env' && n.name === 'document');
    if (!docOTree || !docN || docN.s !== docOTree.s || docN.be !== docOTree.be || docN.es !== docOTree.es + d || docN.e !== docOTree.e + d) return null;
    const Lo = docOTree.nodes, Ln = docN.nodes;
    let a = 0;
    while (a < Lo.length && Lo[a].e <= U.s) a++;
    let b = a;
    while (b < Lo.length && Lo[b].s < U.e) b++;
    if (a === b || Lo[a].s !== U.s || Lo[b - 1].e !== U.e) return null;
    const after = Lo.length - b;
    if (Ln.length - after <= a) return null;
    for (let k = 0; k < a; k++) if (Ln[k].t !== Lo[k].t || Ln[k].s !== Lo[k].s || Ln[k].e !== Lo[k].e) return null;
    for (let k = 0; k < after; k++) { const x = Lo[b + k], y = Ln[Ln.length - after + k]; if (y.t !== x.t || y.s !== x.s + d || y.e !== x.e + d) return null; }
    mine = Ln.slice(a, Ln.length - after); oldMine = Lo.slice(a, b);
    if (mine[0].s !== U.s || mine[mine.length - 1].e !== U.e + d || mine[0].t === 'par' || mine[mine.length - 1].t === 'par') return null;
  }
  // Plain text, the blank lines between paragraphs, and what reads the document's references
  // without changing them (a citation, a cross reference, a formula holding one), each of which
  // must be the same, with the same source, before and after: such a node gives what it gave
  // in the last build, which read the same references (Builder.lookupLabel, citeInfo: the last
  // model's), and adds no citation the last build did not list in the same order
  const macros = hint.textMacros, keptO = [], keptN = [];
  // (a heading: the same command, starred or not, with no short title, and the edit inside its
  // title, which holds plain words before and after, and nothing that reads or writes a
  // reference: a \ref there could read ?? in a first pass, a \label moves a target)
  const title = (n) => (n.length === 1 && n[0].t === 'cmd' && n[0].name in SECTIONS && !(n[0].args[1] && n[0].args[0] && n[0].args[0].nodes) ? n[0].args[1] || n[0].args[0] : null);
  const tn = head && title(mine), to = head && title(oldMine);
  if (head && (!tn || !to || mine[0].name !== oldMine[0].name || mine[0].star !== oldMine[0].star || p < to.is || p + del > to.ie || tn.is !== to.is || tn.ie !== to.ie + d)) return null;
  if (!plainNodes(head ? tn.nodes : mine, now, macros, keptN, !head) || !plainNodes(head ? to.nodes : oldMine, old, macros, keptO, !head)) return null;
  if (keptO.length !== keptN.length || keptO.some((x, k) => x !== keptN[k]) || (head && keptN.length)) return null;
  const failed = H.failed - failedDollars(oldMine) + failedDollars(mine);
  if (failed * now.length > MATH_BUDGET) return null;
  // (a $ with no closing $ reads the rest of its paragraph as a formula, citations and references
  // in it too, Builder.inl: the full build says what it then reads)
  if (failedDollars(mine) || failedDollars(oldMine)) return null;
  // the paragraphs built again where they were: the first one's indent, alignment and direction
  // are the old first one's, and the flow sets the ones after it as the full build's would
  const B = new Builder(project, hint);
  B.opts = hint.opts; B.textMacros = hint.textMacros; B.mathMacros = hint.mathMacros; B.siOpts = hint.siOpts; B.siUnits = hint.siUnits; B.thms = hint.thms;
  // (what a citation reads: the last build's entries, \bibitem list and citation index, unchanged
  // by an edit that adds or takes no citation; the colours a formula may name)
  B.bibEntries = hint.bibEntries; B.bibLoaded = true; B.bibItems = H.bibItems || null; B.colors = hint.colors;
  // (and the labels as the full build has them there: a \label kept in the paragraph is the one
  // the last build made, whose target stood before it, and a reference after it in the paragraph
  // reads that, not the empty target of a builder that saw nothing before)
  B.labels = new Map(hint.labels);
  // (where the paragraph built again has its \labels now: Builder.label notes them here)
  B.seenAt = new Map();
  if (H.refIndex) B._refIndex = H.refIndex;
  B.dir = it.dir || 'ltr';
  B.userSigs = userSigs;
  // (the font families the preamble defines, as the full build read them there: read again, from
  // a builder with no document body, they took the whole text through two patterns at every key,
  // a fifth of a keystroke on dev/bench/long, and the definitions in the body with them)
  if (H.fontFams) B.fontFams = H.fontFams;
  // (the line spacing a declaration before it set, \onehalfspacing in the body: flow keeps it as
  // it goes, and the old paragraph carries it)
  let units, hText = null;
  if (head) {
    // A heading built again where it was: its number, look, direction and signature are the old
    // one's (the counters, the appendix and the preamble before it are unchanged, and what its
    // title adds to the signature, a formula's or a style's mark, is the same for the old title
    // and the new), its title's words the new ones (Builder.heading)
    B.sig = [];
    B.inl(to.nodes, { f, src: old, pm: null }, []);
    const sigO = B.sig.join('\u0001');
    B.sig = [];
    const fns = [], inl = B.inl(tn.nodes, { f, src: now, pm: null }, fns);
    if (fns.length || B.warn.length || B.sig.join('\u0001') !== sigO) return null;
    if (!inl.length) inl.push({ k: 'seg', f, t: '​', map: [tn.is, tn.is], ph: true });
    hText = { text: B.plain(inl), parts: B.tocParts(inl) };
    units = [{ f: head.f, s: mine[0].s, e: mine[0].e, items: [{ ...it, inl, s: mine[0].s, e: mine[0].e }], fns: [], sig: head.sig }];
  } else {
    units = B.flow(mine, { f, src: now, pm: null }, { top: true, afterHeading: false, noindent: !it.indent, align: it.align || null, spread: it.spread ?? null });
    if (!units.length || B.warn.length || !units.every((u) => u.items.length === 1 && u.items[0].type === 'p' && !u.fns.length)) return null;
  }
  // and the old paragraphs made no warning either (\underline with no argument does): a warning
  // made would stay in the model's list after the edit took it away
  // (its mark: the chip an unknown command leaves, the only place a warning is made)
  const unknown = (x) => (Array.isArray(x) ? x.some(unknown) : !!x && typeof x === 'object' && ((x.k === 'chip' && x.title === UNKNOWN) || Object.values(x).some((v) => v && typeof v === 'object' && unknown(v))));
  if (olds.some((u) => unknown(u.items[0]))) return null;
  const nu = units[0], ni = nu.items[0];
  if (it.cont && !head) ni.cont = true;
  // a heading run into this paragraph (Builder.runIns, which the heading before it decided and an
  // edit of plain text cannot change): the same mark and the same addition to its signature
  if (it.runIn && !head) { ni.runIn = it.runIn; nu.sig += '\u0001ri' + it.runIn.num + '\u0002' + it.runIn.text + (it.runIn.look ? JSON.stringify(it.runIn.look) : ''); }
  if (!head && (ni.indent !== it.indent || ni.dir !== it.dir)) return null;
  const count = (inl) => { B.words = 0; B.countWords(inl); return B.words; };
  // A table of contents lists the last model's headings, as a full build's does (Builder.flow: the
  // entries are prev.headings, where they stood then): taken from hint, never moved.
  let tocEntries = null, tocSet = null;
  if (H.tocIdx) {
    tocEntries = tocList(hint, hint.opts);
    const said = (es) => JSON.stringify(es.map((h) => [h.num, h.text, h.level]));
    const want = said(tocEntries);
    tocSet = new Set(H.tocIdx);
    for (const ti of H.tocIdx) {
      const u = hint.blocks[ti];
      for (const x of u.items) if (x.type === 'toc' && !x.lof && (head || said(x.entries) !== want)) return null;
    }
  }
  const toc = (u) => {
    const raw = u instanceof MovedUnit ? u.toJSON() : u;
    return { ...raw, items: raw.items.map((x) => (x.type === 'toc' && !x.lof ? { ...x, entries: tocEntries } : x)) };
  };
  const nOld = hint.blocks.length, blocks = new Array(ui + units.length + (nOld - uj - 1));
  let bi = 0;
  for (let i = 0; i < ui; i++) blocks[bi++] = tocSet && tocSet.has(i) ? toc(hint.blocks[i]) : hint.blocks[i];
  for (const u of units) {
    const bu = { ...u, key: f + '\u0000' + now.slice(u.s, u.e) + '\u0000' + (u.sig || '') + '\u0000' + u.items.map((x) => x.type).join(',') };
    bu[TOP] = true;
    blocks[bi++] = bu;
  }
  for (let i = uj + 1; i < nOld; i++) {
    const u = hint.blocks[i];
    const m = u.f === f && d ? movedUnit(u, f, U.e, d) : u;
    blocks[bi++] = tocSet && tocSet.has(i) ? toc(m) : m;
  }
  const dIdx = units.length - (uj - ui + 1);
  const nextTocIdx = H.tocIdx ? (dIdx ? H.tocIdx.map((ti) => (ti > uj ? ti + dIdx : ti)) : H.tocIdx) : null;
  const nextMono = !!(H.mono && units.every((u, k) => u.f === f && (k === 0 || (u.s >= units[k - 1].s && u.e >= units[k - 1].e))));
  // (the model's own fields, as the full build makes them: not what the app wrote on the last one,
  // a cache of a build that would go stale)
  const r = {};
  for (const k of H.keys) r[k] = hint[k];
  r.blocks = blocks;
  r.words = hint.words;
  // (a heading's words are not counted: Builder.flow counts the paragraphs')
  if (!head) {
    for (const u of olds) r.words -= count(u.items[0].inl);
    for (const u of units) r.words += count(u.items[0].inl);
  }
  if (d) {
    r.headings = hint.headings.map((h) => (h.f === f && h.s >= U.e ? { ...h, s: h.s + d, ...(h.e != null ? { e: h.e + d } : {}) } : h));
    // (B9: captions, endnotes and index entries after the paragraphs move with them; their plain
    // words hold none)
    for (const k of ['captions', 'endnotes', 'indexEntries']) if (hint[k]) r[k] = hint[k].map((x) => (x.f === f && x.s >= U.e ? { ...x, s: x.s + d } : x));
    if (hint.ixAt != null && hint.ixFile === f && hint.ixAt >= U.e) r.ixAt = hint.ixAt + d;
    // (where each \label stands, for \pageref: those after the paragraph move with it, those in it
    // are where the paragraph built again found them)
    if (hint.labels) {
      const L = new Map();
      for (const [k, v] of hint.labels) {
        if (v.f !== f || v.at == null || v.at < U.s) L.set(k, v);
        else if (v.at >= U.e) L.set(k, { ...v, at: v.at + d });
        else L.set(k, B.seenAt.has(k) ? { ...v, at: B.seenAt.get(k) } : v);
      }
      r.labels = L;
    }
    if (hint.docBody) r.docBody = { ...hint.docBody, e: hint.docBody.e + d };
  }
  // (the heading's entry for the outline and the next build's contents: its new words)
  if (head) {
    const hs = r.headings || hint.headings, at = hs.findIndex((h) => h.f === f && h.s === U.s);
    if (at < 0 || hs[at].tocText !== hs[at].text) return null;
    r.headings = hs.slice();
    r.headings[at] = { ...hs[at], text: hText.text, parts: hText.parts, tocText: hText.text, ...(hs[at].e != null ? { e: hs[at].e + d } : {}) };
  }
  Object.defineProperty(r, '_incr', { value: { main: f, files: new Map(files), tree: nodes, doc: nextDoc, sigKey: H.sigKey, userSigs, failed, keys: H.keys, bibItems: H.bibItems, refIndex: B._refIndex || H.refIndex, fontFams: H.fontFams || null, tocIdx: nextTocIdx, mono: nextMono } });
  return r;
}

// The contents' entries from a model: its headings down to tocdepth (the starred ones left out, as
// TeX leaves them out), with \addcontentsline's entries where they stand (B9; both builds use it)
function tocList(P, O) {
  const H = P.headings || [], X = P.tocExtra || [];
  const depth = O.tocdepth ?? (O.chapters ? 2 : 3), out = [];
  const extra = (k) => { for (const x of X) if (x.after === k) out.push(x); };
  H.forEach((h, k) => { extra(k); if (!h.star) out.push(h); });
  extra(H.length);
  return out.filter((h) => h.level >= -1 && h.level <= depth);
}

function sameRefs(a, b) {
  if (a.nociteAll !== b.nociteAll) return false;
  if (a.cites.length !== b.cites.length || a.cites.some((x, i) => x !== b.cites[i])) return false;
  if (a.labels.size !== b.labels.size) return false;
  for (const [k, v] of b.labels) { const w = a.labels.get(k); if (!w || w.num !== v.num || w.kind !== v.kind || w.name !== v.name) return false; }
  if ((a.refsSig || '') !== (b.refsSig || '')) return false;
  if (a.headings.length !== b.headings.length) return false;
  for (let i = 0; i < a.headings.length; i++) { const x = a.headings[i], y = b.headings[i]; if (x.num !== y.num || x.text !== y.text || x.level !== y.level) return false; }
  return true;
}

// A .bib read once per text: every full build asked for every entry again (a 2 MB .bib took
// 46 ms on each keystroke in a paragraph with a citation). Builds share the entries, so each is
// frozen: a writer throws instead of changing every later build. A file is read again when its
// text is another. Kept: the files the last build asked for (Builder.ensureBib lets the others
// go: a closed project's .bib held its entries, about five times its text, for good), and of the
// files no build asks for now, the newest within BIB_BUDGET characters of text. The files the
// running build asks for are never let go: the model holds their entries anyway, and a project
// whose .bib passed the budget would read it again on every keystroke.
const BIB_CACHE = new Map(), BIB_BUDGET = 4e6;
// (for test/model.test.mjs: the names kept)
export const bibKept = () => [...BIB_CACHE.keys()];
function parsedBib(name, text, asked) {
  let c = BIB_CACHE.get(name);
  if (!c || c.text !== text) {
    const ents = parseBib(text, name);
    for (const e of ents.values()) { Object.freeze(e.fields); Object.freeze(e); }
    c = { text, ents };
    BIB_CACHE.delete(name);
    BIB_CACHE.set(name, c);
    let size = 0;
    for (const x of BIB_CACHE.values()) size += x.text.length;
    for (const [k, x] of BIB_CACHE) { if (size <= BIB_BUDGET) break; if (k === name || asked.has(k)) continue; BIB_CACHE.delete(k); size -= x.text.length; }
  }
  return c.ents;
}

const PARSE_CACHE = new Map();
// (B2) the parse the model made of a file's text, for the paragraph commands (src/parasrc.js
// unitOf): read again at every move of the caret, a long text would be parsed each time
export function parsedText(t) { for (const v of PARSE_CACHE.values()) if (v.text === t) return v.nodes; return null; }
// beamer's overlay specifications after a command or an environment's name (\only<2>{..},
// \textbf<3>{..}, \frametitle<1>{..}, \begin{frame}<1-2>[t]) say on which slides a thing shows;
// the page draws every slide's text at once, so they are read as spaces of the same length: the
// tree's offsets stay the source's, the specification is no text of the page, and \textbf<3>{b}
// takes {b} as TeX does (its argument was "<" and "3>b" ran on as text). Where the spaces fall in
// the text (after \begin{block}, which reads no argument there) the text starts after them, as it
// is drawn from the source. \item's own are read by the list (Builder.list), with the [label]
// after them. A file \input into a deck is read so too (beamer: the class the main file read).
const BEAMER_DOC = /\\documentclass\s*(?:\[[^\]]*\]\s*)?\{beamer\}/;
const OVERLAY = /(\\(?:only|uncover|visible|invisible|alert|structure|onslide|pause|frametitle|framesubtitle|textbf|textit|emph|textsl|textsc|texttt|textrm|textsf|textmd|textup|color|textcolor|includegraphics|alt|temporal|action|hyperlink|underline|framezoom)|\\begin\s*\{(?:frame|block|alertblock|exampleblock|itemize|enumerate|description|onlyenv|uncoverenv|visibleenv|invisibleenv|altenv|actionenv|overprint|theorem|lemma|corollary|definition|definitions|example|examples|fact|proof)\})(<[^<>{}\n]{1,40}>)/g;
export function maskOverlays(t, beamer, ranges) {
  if (!(beamer || BEAMER_DOC.test(t.slice(0, 20000))) || t.indexOf('>') < 0) return t;
  return t.replace(OVERLAY, (m, cmd, spec, at) => { if (ranges) ranges.push([at + cmd.length, at + m.length]); return cmd + ' '.repeat(spec.length); });
}
// the text nodes that start in a masked specification start after it (and go where nothing is left)
function trimMasked(nodes, ranges) {
  const walk = (ns) => {
    for (let i = 0; i < ns.length; i++) {
      const n = ns[i];
      if (n.t === 'text') {
        const r = ranges.find((x) => n.s >= x[0] && n.s < x[1]);
        if (r) { if (r[1] >= n.e) { ns.splice(i, 1); i--; } else ns[i] = { ...n, s: r[1] }; }
        continue;
      }
      if (n.nodes) walk(n.nodes);
      if (n.args) for (const a of n.args) if (a && a.nodes) walk(a.nodes);
    }
  };
  walk(nodes);
  return nodes;
}

function parseCached(name, t, userSigs, sigKey, beamer = false) {
  const hit = PARSE_CACHE.get(name);
  if (hit && hit.text === t && hit.sig === sigKey && hit.beamer === beamer) return hit.nodes;
  const ranges = [], masked = maskOverlays(t, beamer, ranges);
  const nodes = ranges.length ? trimMasked(parse(masked, { userSigs }), ranges) : parse(masked, { userSigs });
  PARSE_CACHE.set(name, { text: t, sig: sigKey, nodes, beamer });
  return nodes;
}

class Builder {
  constructor(project, prev) {
    this.project = project;
    this.prev = prev;
    this.files = project.files; // Map name -> text
    this.labels = new Map();
    this.cites = [];
    this.citeSet = new Set();
    this.nociteAll = false;
    this.blocks = [];
    this.warn = [];
    this.headings = [];
    // (B9) what the contents, the lists of figures and tables, the notes and the index are drawn
    // from: \addcontentsline's entries, captions, \endnote's texts, \index's entries
    this.tocExtra = [];
    this.captions = [];
    this.endnotes = [];
    this.indexEntries = [];
    this.words = 0;
    this.thms = new Map();
    this.thmStyle = 'plain';
    this.within = {};
    this.c = { part: 0, section: 0, subsection: 0, subsubsection: 0, paragraph: 0, subparagraph: 0, equation: 0, figure: 0, table: 0, footnote: 0, thanks: 0 };
    this.thmc = new Map();
    this.appendix = false;
    // multicols environments met so far, by file: each one's paragraphs share its number as their
    // region (one that does not move as text is typed before it)
    this.mcCount = new Map();
    // (R1) landscape environments met so far, by file: each one's pages are turned together
    this.lsCount = new Map();
    // (R1) tabbing environments met so far, by file: each one's lines share its stops
    this.tbCount = new Map();
    this.subeq = null;
    this.targets = [];
    this.lastTarget = null;
    this.textMacros = new Map();
    this.mathMacros = {};
    this.colors = new Map(); // \definecolor's names -> #RRGGBB
    this.inCell = 0;
    this.siOpts = {};
    this.siUnits = new Map();
    this.envDefs = new Map();
    this.meta = { title: null, author: null, date: null, subtitle: null };
    this.bibFiles = [];
    this.bibEntries = new Map();
    this.thebib = null;
    this.depthLimit = 0;
    this.opts = {
      cls: 'article', paper: 'letter', pt: 10, margins: null, spread: 1, parskip: 0, parindent: null,
      lastpage: false, lang: 'en', citeStyle: 'numeric', natbib: false, biblatex: false, bibstyle: 'plain', numberSecs: true,
      secnumdepth: 3, cleveref: false, twocolumn: false, titlepage: false, sort: true, aysep: ',',
      // natbib's brackets and the mark between citations (NAT@open, NAT@close, NAT@sep); natBst:
      // whether \bibliographystyle may still set them (natOptions)
      natOpen: '(', natClose: ')', natSep: ';', natBst: true
    };
    this.included = new Set();
    // the way text runs where the builder is: 'rtl' or 'ltr'. The main language sets it (run),
    // \selectlanguage and the language environments change it, a group or an environment ends
    // the change.
    this.dir = 'ltr';
  }

  // ---- setup ----------------------------------------------------------------
  run() {
    const main = this.project.main;
    const src = this.files.get(main) || '';
    const userSigs = {};
    // a widget's HTML is no TeX: its script's backslashes are not definitions
    for (const [n, t] of this.files) if (!WIDGET_FILE.test(n)) scanUserSigs(t, userSigs);
    this.userSigs = userSigs;
    this.parsed = new Map();
    const nodes = this.parseFile(main);
    let docEnv = nodes.find((n) => n.t === 'env' && n.name === 'document');
    this.collectBibItems(nodes, { f: main, src, pm: null });
    const ctx = { f: main, src, pm: null };
    this.mainCtx = ctx;
    // (R1: TeX's \jobname, the main file's name as the worker compiles it)
    this.opts.job = String(main || '').slice(String(main || '').lastIndexOf('/') + 1).replace(/\.tex$/i, '');
    if (docEnv) {
      const pre = nodes.slice(0, nodes.indexOf(docEnv));
      this.preamble(pre, ctx);
      // (R2, D1) hyperref's colorlinks: the colours TeX prints links, citations and addresses in
      this.opts.links = this.linkColors(src, docEnv.s);
      // a document whose main language is Arabic, Hebrew or the like runs right to left as a whole
      this.opts.rtl = rtlDocument(src);
      this.dir = this.opts.rtl ? 'rtl' : 'ltr';
      // (the page's lang, as the web names the document's language: src/scripts.js documentLang)
      this.opts.bcp = documentLang(src);
      this.collectDefs(docEnv.nodes, ctx);
      // at: where \begin{document} starts; closed: its \end{document} was found
      this.docBody = { s: docEnv.be, e: docEnv.es, at: docEnv.s, closed: docEnv.e > docEnv.es };
      this.top(docEnv.nodes, ctx);
    } else {
      this.fragment = true;
      this.preamble(nodes.filter((n) => n.t === 'cmd' && /^(documentclass|usepackage|newcommand|renewcommand|providecommand|def|DeclareMathOperator|newtheorem|theoremstyle|numberwithin|title|author|date|bibliographystyle|addbibresource|let)$/.test(n.name)), ctx);
      this.collectDefs(nodes, ctx);
      this.top(nodes, ctx);
    }
  }

  collectBibItems(nodes, ctx) {
    const walk = (ns) => {
      for (const nd of ns) {
        if (nd.t === 'env' && nd.name === 'thebibliography') {
          this.bibItems = new Map();
          let k = 0;
          for (const n of nd.nodes) {
            if (n.t === 'cmd' && n.name === 'bibitem') {
              k++;
              const key = this.argText(ctx, n.args[1]).trim();
              const lab = n.args[0] ? texToPlain(this.argText(ctx, n.args[0])) : '';
              const m = /^(.*?)\s*\((\d{4}[a-z]?|n\.d\.)\)/.exec(lab);
              this.bibItems.set(key, { num: k, author: m ? m[1].trim() : lab || key, year: m ? m[2] : '', hasAY: !!m });
            }
          }
        } else if (nd.t === 'env' && nd.nodes) walk(nd.nodes);
      }
    };
    walk(nodes);
  }

  parseFile(name) {
    if (this.parsed.has(name)) return this.parsed.get(name);
    const t = this.files.get(name) || '';
    const sigKey = this.userSigKey || (this.userSigKey = JSON.stringify(this.userSigs));
    // (a file \input into a beamer deck is the deck's: its overlay specifications are read so too)
    const nodes = parseCached(name, t, this.userSigs, sigKey, name !== this.project.main && this.opts.cls === 'beamer');
    this.parsed.set(name, nodes);
    return nodes;
  }

  argText(ctx, a) { return a ? ctx.src.slice(a.is, a.ie) : ''; }

  preamble(nodes, ctx) {
    const O = this.opts;
    this.preWalk(nodes, ctx, false);
    // the page: two sided by the class (a book is), its headers and footers, line numbers,
    // watermark, colour and border (src/pagesrc.js reads them; src/layout.js draws them)
    if (O.twoside == null) O.twoside = /^(book|scrbook|memoir)$/.test(O.cls);
    if (O.openright == null) O.openright = /^(book|scrbook|memoir)$/.test(O.cls) && O.twoside;
    O.page = this.pageSetup(ctx);
    O.chapters = /^(report|book|scrbook|scrreprt|memoir|amsbook|thesis|ociamthesis)$/.test(O.cls);
    // (B2) where a figure's or a table's parts stand when it says nothing: centred by beamer, the
    // AMS classes, revtex and acmart, by floatrow, and by \centering added to \@floatboxreset in
    // the preamble; at the left margin otherwise (a float's \parindent is 0)
    if (O.floatAlign !== 'center') {
      const pre = ctx.src.slice(0, Math.min(ctx.src.length, 400000)), k = pre.search(/\\begin\s*\{document\}/);
      const head = (k < 0 ? pre : pre.slice(0, k)).replace(/(^|[^\\])%[^\n]*/g, '$1');
      O.floatAlign = /^(beamer|amsart|amsbook|amsproc|revtex4|revtex4-1|revtex4-2|acmart)$/.test(O.cls) ||
        /\\(?:g@addto@macro|apptocmd|appto)\s*(?:\{\s*)?\\@floatboxreset\s*(?:\}\s*)?(?:\{\s*)?\\centering(?![A-Za-z])/.test(head) ||
        /\\(?:def|gdef)\s*\\@floatboxreset\s*\{[^{}]{0,300}\\centering(?![A-Za-z])/.test(head) ? 'center' : 'left';
    }
    // how the headings look: titlesec's lines, KOMA-Script's fonts (src/looks.js)
    O.koma = /^scr(artcl|reprt|book)$/.test(O.cls);
    O.heads = ctx.f === this.project.main ? readHeadLooks(ctx.src, O.cls) : {};
    // \paragraph and \subparagraph as the preamble or the project's own classes and packages set
    // them by \@startsection (a positive after skip: on a line of their own)
    O.secShapes = startsectionShapes([ctx.src.slice(0, 200000), ...[...this.files].filter(([n]) => /\.(sty|cls)$/.test(n)).slice(0, 10).map(([, t]) => t)]);
    // theorems made by thmtools, mdframed and llncs' own forms, drawn as TeX prints them (their
    // name=, numbered=no, sibling=); boxes and tcolorbox's theorems are no theorems here
    if (ctx.f === this.project.main) for (const t of thmMakersIn(ctx.src)) if (!this.thms.has(t.name)) this.thms.set(t.name, { title: t.title, counter: t.numbered ? t.sibling || t.name : null, style: t.style });
    if (O.chapters) {
      if (!O.secnumdepthSet) O.secnumdepth = 2;
      for (const k of ['equation', 'figure', 'table']) if (!this.within[k]) this.within[k] = 'chapter';
    }
    // (as the preamble leaves it: memoir's \mainmatter changes it again as the text is read)
    O.secnumdepthPre = O.secnumdepth;
    // (B9) the contents' depth, footnote numbers, counters numbered within others, endnotes and
    // the index, as the main preamble sets them (src/refsrc.js)
    if (ctx.f === this.project.main) {
      const R = refsSetup(ctx.src, O.chapters);
      O.refs = R;
      // (KOMA-Script's options, the class's and \KOMAoptions{}'s in the preamble: chapterprefix,
      // open=any, cleardoublepage=, bibliography=; src/layout.js reads them too)
      if (O.koma) {
        O.komaOpts = (R.clsOpts || '') + ',' + [...ctx.src.slice(0, this.docBody ? this.docBody.at : ctx.src.length).replace(/(^|[^\\])%.*$/gm, '$1').matchAll(/\\KOMAoptions\s*\{([^{}]*)\}/g)].map((m) => m[1]).join(',');
        const op = /\bopen\s*=\s*(any|right|left)\b/g;
        for (let m; (m = op.exec(O.komaOpts));) O.openright = m[1] !== 'any';
      }
      if (R.tocdepth != null) O.tocdepth = R.tocdepth;
      O.fnStyle = R.fn.style; O.enStyle = R.en.style;
      if (R.fn.start > 1) this.c.footnote = R.fn.start - 1;
      this.noPrefix = new Set();
      // (a report's footnotes start again at each chapter, numbered 1, 2 and not 1.1)
      if (O.chapters && !this.within.footnote) { this.within.footnote = 'chapter'; this.noPrefix.add('footnote'); }
      for (const [k, w] of Object.entries(R.within)) { this.within[k] = w; this.noPrefix.delete(k); }
      for (const [k, w] of Object.entries(R.reset)) { if (w == null) { delete this.within[k]; continue; } this.within[k] = w; this.noPrefix.add(k); }
    }
    O.ext = extSize(O.pt);
    if (O.parindent == null) O.parindent = O.parskip ? 0 : ({ 10: 15, 11: 17, 12: 18 }[O.pt] || (O.ext ? O.ext.pi : 15));
    if (O.natbib) O.citeStyle = 'authoryear';
    if (O.biblatex) O.citeStyle = O.biblatexStyle === 'authoryear' ? 'authoryear' : 'numeric';
    // (\bibliographystyle stands at the body's end, where it is read after the citations are
    // numbered: it is looked for here, in the main file and then the .tex files it reads (filesRead:
    // not a talk or a letter beside it), the first that is not in a comment, verbatim or \iffalse,
    // as BibTeX takes the first \bibstyle of the .aux. Under \bibliographystyle{unsrt} there the
    // page numbered by author and the PDF by citation order.)
    const bst = bibStyleIn(ctx.src) || filesRead(this.files, ctx.f).filter((n) => n !== ctx.f).map((n) => this.files.get(n)).filter((t) => typeof t === 'string').map((t) => bibStyleIn(t)).find(Boolean);
    if (bst) O.bibstyle = bst;
    // (natbib's own styles set its brackets through \bibliographystyle unless an option, \setcitestyle
    // or \bibpunct set them first: plainnat prints [2020], not (2020))
    const NB = O.natbib && O.natBst && NAT_BST[O.bibstyle];
    if (NB) { O.natOpen = NB[0]; O.natClose = NB[1]; O.natSep = NB[2]; O.aysep = NB[3]; O.natNum = NB[4] !== 'a'; O.natSup = NB[4] === 's'; }
    // (natbib numbers the citations in its numbers modes, and wherever the .bbl gives no author and
    // year: plain's and the other standard styles', whatever its options)
    if (O.natbib && !O.biblatex && !O.forceAY) O.citeStyle = O.natNum || NAT_NUMBERED_BST.has(O.bibstyle) ? 'numeric' : 'authoryear';
    if (UNSORTED_BST.has(O.bibstyle) || (O.biblatex && O.bibUnsorted)) O.sort = false;
  }

  // The preamble's commands, here or in a file it reads: \input{preamble}, or a class or package
  // that comes with the project (own: thesis.cls, macros.sty), so that \E from macros.sty is known
  // on the page. From those only new names are taken (\newcommand, \DeclareMathOperator,
  // \newtheorem), and the project's other packages they load: TeX refuses \newcommand for a
  // command that exists, so none hides one of LaTeX's own. What else a copy of a journal's class
  // does (\title, counters, package options held in macros, \@internals) is left to TeX.
  preWalk(ns, c, own) {
    for (const nd of ns) {
      if (nd.t === 'group') this.preWalk(nd.nodes, c, own);
      else if (nd.t === 'env' && !nd.raw && nd.nodes) this.preWalk(nd.nodes, c, own);
      else if (nd.t !== 'cmd') continue;
      else if (nd.name === 'input' && nd.args[0]) this.preFile(this.resolveFile(this.fileArg(c, nd), c.f), own);
      else if (!own) this.preCmd(nd, c);
      else if (nd.name === 'definecolor') this.defColor(nd, c);
      else if (nd.name === 'usepackage' || nd.name === 'RequirePackage') {
        for (const p of this.argText(c, nd.args[1]).split(',')) {
          if (this.styFile(p.trim())) this.preFile(this.styFile(p.trim()), true);
          // (amsthm loaded by the project's own .sty or .cls: its theorem heads)
          if (p.trim() === 'amsthm') this.opts.amsthm = true;
          // (the project's own class or package may load what lays out the page or sets its sheet)
          if (p.trim() === 'geometry') this.geometry(this.argText(c, nd.args[0]));
          if (!this.styFile(p.trim()) && setsMedia(p.trim(), optsOf(this.argText(c, nd.args[0])))) this.opts.media = true;
        }
      } else if (/^(newcommand|providecommand|newenvironment|DeclareMathOperator|newtheorem|theoremstyle|numberwithin)$/.test(nd.name) &&
        !(nd.def && (nd.def.bs < 0 || /@/.test(c.src.slice(nd.s, nd.def.bs > 0 ? nd.def.bs : nd.e))))) this.defCmd(nd, c);
    }
  }

  preFile(f, own) {
    if (!f || this.included.has('pre:' + f)) return;
    this.included.add('pre:' + f);
    this.preWalk(this.parseFile(f), { f, src: this.files.get(f) || '', pm: null }, own);
  }

  classOpts(list) {
    const O = this.opts;
    for (const o of list.split(',').map((x) => x.trim())) {
      if (/^(10|11|12)pt$/.test(o)) O.pt = parseInt(o, 10);
      // extarticle and its kin (and memoir, beamer) take more sizes; KOMA's fontsize= any
      else if (/^(8|9|14|17|20)pt$/.test(o) && /^(ext(article|report|book|letter|proc)|memoir|beamer)$/.test(O.cls)) O.pt = parseInt(o, 10);
      else if (/^fontsize\s*=\s*\d+(\.\d+)?pt$/.test(o) && /^scr/.test(O.cls)) O.pt = parseFloat(o.split('=')[1]);
      if (paperName(o)) { O.paper = paperName(o); O.paperByClass = true; }
      if (o === 'twocolumn') O.twocolumn = true;
      if (o === 'onecolumn') O.twocolumn = false;
      // the page's sides and its orientation (src/layout.js lays the page out from them)
      if (o === 'landscape') O.landscape = true;
      if (o === 'twoside') O.twoside = true;
      if (o === 'oneside') O.twoside = false;
      if (o === 'openright') O.openright = true;
      if (o === 'openany') O.openright = false;
      if (o === 'titlepage') O.titlepage = true;
      if (o === 'notitlepage') O.notitlepage = true;
      if (/^(ngerman|german|austrian|naustrian)$/.test(o)) O.lang = 'de';
      if (/^spanish$/.test(o)) O.lang = 'es';
      if (/^(french|francais)$/.test(o)) O.lang = 'fr';
    }
  }

  preCmd(nd, ctx) {
    const O = this.opts;
    const A = (k) => this.argText(ctx, nd.args[k]);
    switch (nd.name) {
      case 'definecolor': this.defColor(nd, ctx); break;
      case 'documentclass': {
        O.cls = A(1).trim() || 'article';
        // (the AMS classes load amsthm themselves)
        if (/^ams(art|book|proc)$/.test(O.cls)) O.amsthm = true;
        // (letter.cls: no indent, 0.7em between paragraphs)
        if (O.cls === 'letter') { O.parindent = 0; O.parskip = 0.7; }
        this.classOpts(A(0));
        // a class that comes with the project and loads a standard one (\LoadClass{book}) is laid
        // out as that one: chapters, numbered 1.1. Its own new commands are known too.
        for (let k = 0; k < 4 && this.files.has(O.cls + '.cls'); k++) {
          const own = O.cls + '.cls';
          this.preFile(own, true);
          const m = /\\LoadClass(?:WithOptions)?\s*(?:\[([^\]]*)\])?\s*\{([^}]+)\}/.exec(this.files.get(own).replace(/(^|[^\\])%.*$/gm, '$1'));
          if (!m || !(/^(article|report|book|scrartcl|scrreprt|scrbook|memoir|amsbook)$/.test(m[2].trim()) || this.files.has(m[2].trim() + '.cls'))) break;
          O.cls = m[2].trim();
          this.classOpts(m[1] || '');
        }
        if (/^(amsart|amsbook)$/.test(O.cls)) O.ams = true;
        // KOMA's classes (typearea), memoir, beamer, IEEEtran, elsarticle and acmart set the PDF's
        // sheet themselves (src/pagesrc.js pageMode)
        if (!NO_MEDIA_CLASSES.has(O.cls)) O.media = true;
        // (KOMA's paper=a5 and paper=landscape)
        for (const x of (/(?:^|,)\s*paper\s*=\s*([A-Za-z0-9:]+)/.exec(A(0)) || ['', ''])[1].split(':')) {
          if (paperName(x + 'paper')) { O.paper = paperName(x + 'paper'); O.paperByClass = true; }
          if (x === 'landscape') O.landscape = true;
        }
        // (KOMA-Script's paper where none is given: A4)
        if (KOMA_CLASS.test(O.cls) && !O.paperByClass) O.paper = 'a4';
        // (B2) KOMA-Script's own space between paragraphs: half a line or a whole one, no indent
        if (/^scr(?:artcl|reprt|book)$/.test(O.cls)) {
          const m = /(?:^|,)\s*parskip\s*=\s*(full|half)/.exec(A(0));
          if (m) { O.parskip = m[1] === 'full' ? 1.2 : 0.6; O.parindent = 0; }
        }
        break;
      }
      case 'usepackage': case 'RequirePackage': {
        const pk = A(1).split(',').map((x) => x.trim());
        const op = A(0);
        for (const p of pk) {
          if (p === 'siunitx') Object.assign(this.siOpts, siOptions(op));
          // (paralist widens a numbered list's margin where its labels do not fit: listBlock)
          if (p === 'paralist') O.paralist = !/\bneveradjust\b/.test(op);
          if (p === 'amsthm') O.amsthm = true;
          if (p === 'subfigure') O.subfigure = true;
          if (p === 'subcaption') O.subcaption = true;
          if (p === 'lastpage' || p === 'pageslts' || p === 'zref-lastpage') O.lastpage = true;
          if (p === 'pict2e') O.pict2e = true;
          // (footmisc's multiple and fnpct: two footnote marks side by side print a comma between)
          if ((p === 'footmisc' && /(^|,)\s*multiple\s*(,|$)/.test(op)) || p === 'fnpct') O.fnMultiple = true;
          if (p === 'fnpct') O.fnpct = true;
          if (p === 'natbib') {
            O.natbib = true;
            natOptions(O, op.split(','));
          }
          if (p === 'biblatex') {
            O.biblatex = true;
            O.biblatexStyle = /style\s*=\s*(authoryear|apa|chicago|ext-authoryear)/.test(op) ? 'authoryear' : 'numeric';
            // natbib=true gives biblatex natbib's \citep and \citet; without it they are undefined
            O.biblatexNatbib = /\bnatbib\b(?!\s*=\s*false)/.test(op);
            // (sorting=none and the styles that number in citation order: ieee, nature, chem-*, phys)
            if (/\bsorting\s*=\s*none\b/.test(op) || /\bstyle\s*=\s*(ieee|nature|chem-acs|chem-angew|chem-rsc|phys)\b/.test(op) && !/\bsorting\s*=/.test(op)) O.bibUnsorted = true;
          }
          if (this.styFile(p)) this.preFile(this.styFile(p), true);
          if (p === 'apacite' || p === 'harvard' || p === 'chicago') { O.natbib = true; O.forceAY = true; }
          if (p === 'setspace') { /* spacing commands handled separately */ }
          if (p === 'floatrow') O.floatAlign = 'center';
          if (p === 'parskip') {
            // (B2) its skip option: \usepackage[skip=6pt]{parskip}
            const sk = /(?:^|,)\s*skip\s*=\s*([^,]{1,40})/.exec(op), v = sk ? parseLen(sk[1].replace(/\s+(?:plus|minus).*$/, ''), O.pt) : null;
            O.parskip = typeof v === 'number' ? v / O.pt : 0.6; O.parindent = 0;
          }
          if (p === 'cleveref') { O.cleveref = true; O.crefCap = /capitali[sz]e/.test(op); }
          // (R4) acronym's, acro's and glossaries' commands, whose argument is an entry's key
          if (/^(?:acronym|acro|glossaries|glossaries-extra)$/.test(p)) O.gls = true;
          if (p === 'fullpage') O.margins = { l: 72.27, r: 72.27, t: 72.27, b: 72.27 };
          // (geometry with no options lays the page out by its own defaults; with pass it leaves
          // the class's layout and only sets the PDF's sheet)
          if (p === 'geometry') this.geometry(op);
          // what sets the PDF's sheet to LaTeX's paper: without any of it TeX Live's sheet is A4
          // (src/pagesrc.js mediaSet)
          if (!this.styFile(p) && setsMedia(p, optsOf(op))) O.media = true;
          // (typearea's paper is A4 where the class's options give none)
          if (p === 'typearea' && !O.paperByClass) O.paper = 'a4';
          if (p === 'babel' || p === 'polyglossia') O.babel = true;
          if (p === 'babel') {
            const langs = op.split(',').map((x) => x.trim()).filter(Boolean);
            const last = langs[langs.length - 1] || 'english';
            O.lang = /german|ngerman|austrian/.test(last) ? 'de' : /spanish/.test(last) ? 'es' : /french/.test(last) ? 'fr' : 'en';
          }
          if (p === 'times' || p === 'mathptmx' || p === 'newtxtext' || p === 'tgtermes' || p === 'txfonts') O.font = 'times';
          if (p === 'palatino' || p === 'mathpazo' || p === 'newpxtext' || p === 'tgpagella' || p === 'pxfonts') O.font = 'palatino';
          // (Helvetica as the sans serif only: the text stays in the serif without \familydefault)
          if (p === 'helvet' || p === 'tgheros') O.sans = 'helvetica';
          if (p === 'XCharter' || p === 'charter' || p === 'charterbt') O.font = 'charter';
          if (p === 'tgschola' || p === 'newcent') O.font = 'schola';
          if (p === 'tgbonum' || p === 'bookman') O.font = 'bookman';
          if (p === 'kpfonts') O.font = 'kp';
          if (p === 'lmodern') O.font = '';
        }
        break;
      }
      case 'geometry': this.geometry(A(0)); break;
      // (the kernel's PDF management sets the PDF's sheet from the paper)
      case 'DocumentMetadata': O.media = true; break;
      // (the numbers' format from the first page: \pagenumbering{gobble} in the preamble prints none)
      case 'pagenumbering': O.numbering = A(0).trim(); break;
      case 'onehalfspacing': O.spread = { 10: 1.25, 11: 1.213, 12: 1.241 }[O.pt] || 1.25; break;
      case 'doublespacing': O.spread = { 10: 1.667, 11: 1.618, 12: 1.655 }[O.pt] || 1.65; break;
      case 'singlespacing': O.spread = 1; break;
      case 'OnehalfSpacing': O.spread = ONEHALF[O.pt] || 1.25; break;
      case 'DoubleSpacing': O.spread = DOUBLE[O.pt] || 1.667; break;
      case 'SingleSpacing': O.spread = 1; break;
      case 'setSpacing': O.spread = parseFloat(A(0)) || 1; break;
      case 'abnormalparskip': { const v = parseLen(A(0), O.pt); if (typeof v === 'number') O.parskip = v / O.pt; break; }
      case 'nonzeroparskip': O.parskip = 0.6; break;
      case 'linespread': O.spread = parseFloat(A(0)) || 1; break;
      case 'setstretch': O.spread = parseFloat(A(0)) || 1; break;
      case 'setlength': {
        const what = A(0).trim(); const len = parseLen(A(1), O.pt);
        if (what === '\\parindent' && typeof len === 'number') O.parindent = len;
        if (what === '\\parskip' && typeof len === 'number') O.parskip = len / O.pt;
        break;
      }
      case 'bibliographystyle': O.bibstyle = A(0).trim(); break;
      case 'setcitestyle': natOptions(O, A(0).split(','), true); break;
      // (natbib's \bibpunct[note]{open}{close}{sep}{mode}{aysep}{yysep}: the parser reads its first
      // two arguments, the rest follow it in the text)
      case 'bibpunct': {
        const m = /^\s*\{([^{}]*)\}\s*\{([^{}]*)\}\s*\{[^{}]*\}\s*\{([^{}]*)\}/.exec(ctx.src.slice(nd.e, nd.e + 300));
        if (m) { O.natOpen = A(1).trim(); O.natClose = m[1].trim(); O.natSep = m[2].trim() || ';'; O.aysep = m[3].trim(); }
        const md = /^\s*\{[^{}]*\}\s*\{[^{}]*\}\s*\{([^{}]*)\}/.exec(ctx.src.slice(nd.e, nd.e + 300));
        if (md) { O.natNum = /^[ns]$/.test(md[1].trim()); O.natSup = md[1].trim() === 's'; }
        O.natBst = false;
        break;
      }
      case 'addbibresource': this.bibFiles.push(A(1).trim()); break;
      // (R1: their TeX, as a running head's \thetitle, \theauthor and \thedate print it)
      case 'title': this.meta.title = { nd, ctx, a: nd.args[1] }; O.docInfo = { ...O.docInfo, title: A(1).slice(0, 300) }; break;
      case 'author': this.meta.author = { nd, ctx, a: nd.args[1] }; O.docInfo = { ...O.docInfo, author: A(1).slice(0, 300) }; break;
      case 'date': this.meta.date = { nd, ctx, a: nd.args[0] }; O.docInfo = { ...O.docInfo, date: A(0).slice(0, 300) }; break;
      // (KOMA-Script's subtitle, under the title: the title block's Subtitle, R2)
      case 'subtitle': this.meta.subtitle = { nd, ctx, a: nd.args.find((x) => x && x.nodes) || null }; break;
      // (the letter class's sender: \address and \signature, printed by \opening and \closing)
      // (a counter reset by another, \newcounter{exa}[section]: Builder.userEnv)
      case 'newcounter': if (nd.args[1] && nd.args[1].o) (this.ucParent || (this.ucParent = {}))[A(0).trim()] = A(1).trim(); break;
      case 'address': case 'signature': case 'name': if (O.cls === 'letter') this.meta[nd.name] = { nd, ctx, a: nd.args.find((x) => x && !x.o) || null }; break;
      case 'setcounter': if (A(0).trim() === 'secnumdepth') { O.secnumdepth = parseInt(A(1), 10); O.secnumdepthSet = true; } else if (A(0).trim() === 'maxsecnumdepth') O.maxsecnumdepth = parseInt(A(1), 10); break;
      // memoir's own: by a sectioning name, none or all
      case 'setsecnumdepth': { const v = SECDEPTH[A(0).trim()]; if (v != null) { O.secnumdepth = v; O.secnumdepthSet = true; } break; }
      case 'maxsecnumdepth': { const v = SECDEPTH[A(0).trim()]; if (v != null) O.maxsecnumdepth = v; break; }
      // fontspec's main font, by its name (the page has a look for the common ones)
      case 'setmainfont': { const a = nd.args.filter((x) => x && !x.o).pop(); if (a) O.font = (fontLook(this.argText(ctx, a)) || '').replace('serif', ''); break; }
      default:
        // \renewcommand{\familydefault}{\sfdefault}: the document in its sans serif
        if (nd.def && nd.def.name === 'familydefault') O.font = /\\sfdefault\b/.test(nd.def.body) ? 'sans' : /\\ttdefault\b/.test(nd.def.body) ? 'mono' : O.font;
        // (B2) \renewcommand{\baselinestretch}{1.5}: the stretch, and the macro as any other
        if (nd.def && nd.def.name === 'baselinestretch' && parseFloat(nd.def.body) > 0) O.spread = parseFloat(nd.def.body);
        this.defCmd(nd, ctx);
    }
  }

  // geometry's keys, as \usepackage[...]{geometry} and each \geometry{...} give them, the later
  // winning: src/layout.js works the page out from them as geometry does
  geometry(op) {
    const O = this.opts;
    O.geometry = true;
    O.media = true;
    op = op || '';
    const kv = O.geo || (O.geo = {});
    // (commas inside braces stay in their value: hmargin={1cm,2cm})
    let depth = 0, start = 0;
    const parts = [];
    for (let i = 0; i < op.length && i < 4000; i++) {
      const c = op[i];
      if (c === '{') depth++; else if (c === '}') depth = Math.max(0, depth - 1);
      else if (c === ',' && !depth) { parts.push(op.slice(start, i)); start = i + 1; }
    }
    parts.push(op.slice(start, 4000));
    for (const part of parts.slice(0, 200)) {
      const q = part.indexOf('=');
      const k = (q < 0 ? part : part.slice(0, q)).replace(/%[^\n]*/g, '').trim(), v = q < 0 ? true : part.slice(q + 1).trim();
      if (!k) continue;
      // another paper size takes the place of the one before
      if (paperName(k) || k === 'paper' || k === 'papername') for (const x of Object.keys(kv)) if (paperName(x) || /^paper(name|width|height)?$/.test(x)) delete kv[x];
      if (k === 'landscape') delete kv.portrait;
      if (k === 'portrait') delete kv.landscape;
      kv[k] = v;
    }
    // pass: geometry leaves the class's text block and every key alone (src/layout.js)
    O.geoPass = kv.pass === true;
  }

  // The page's set up beyond its size, read once for each preamble (it is the same at most keys)
  pageSetup(ctx) {
    const others = [];
    for (const k of this.included) if (k.startsWith('pre:')) others.push(this.files.get(k.slice(4)) || '');
    const end = this.files.get(ctx.f) === ctx.src ? ctx.src.search(/\\begin\s*\{document\}/) : -1;
    const key = (end < 0 ? ctx.src.slice(0, 200000) : ctx.src.slice(0, end)) + '\u0000' + others.join('\u0000');
    if (PAGE_CACHE.key === key && PAGE_CACHE.lineAt === ctx.src.indexOf('\\linenumbers')) return PAGE_CACHE.value;
    let value = null;
    try { value = readPage(ctx.src, others); } catch (e) { value = null; }
    if (value && value.color) {
      // a colour of the document's own, or one given by its numbers, as #RRGGBB
      value.color.css = value.color.model ? colorValue(value.color.model, value.color.color) : this.colors.get(value.color.color) || value.color.color;
    }
    PAGE_CACHE.key = key; PAGE_CACHE.lineAt = ctx.src.indexOf('\\linenumbers'); PAGE_CACHE.value = value;
    return value;
  }

  collectDefs(nodes, ctx) {
    const walk = (ns, c) => {
      for (const nd of ns) {
        if (nd.t === 'cmd') {
          if (nd.name === 'input' || nd.name === 'include' || nd.name === 'subfile') {
            const f = this.resolveFile(this.fileArg(c, nd), c.f, nd.name === 'subfile');
            if (f && !this.included.has('defs:' + f)) {
              this.included.add('defs:' + f);
              walk(this.parseFile(f), { f, src: this.files.get(f), pm: null });
            }
          } else this.defCmd(nd, c);
          for (const a of nd.args) if (a && a.nodes) walk(a.nodes, c);
        } else if (nd.t === 'group') walk(nd.nodes, c);
        else if (nd.t === 'env' && nd.nodes) walk(nd.nodes, c);
      }
    };
    walk(nodes, ctx);
  }

  // \definecolor{name}{HTML}{C00000}: the name stands for that colour on the page
  // (round 5) beamer's \subject and \keywords go into the PDF's properties only: no slide prints
  // them. The page drew "Computer Science" where TeX's PDF has nothing (the corpus's Basic talk)
  pdfInfoOnly(name) { return (name === 'subject' || name === 'keywords') && this.opts.cls === 'beamer'; }

  defColor(nd, ctx) {
    const name = this.argText(ctx, nd.args[0]).trim();
    const v = colorValue(this.argText(ctx, nd.args[1]), this.argText(ctx, nd.args[2]));
    if (name && v) this.colors.set(name, v);
  }

  // the colour of \textcolor[model]{spec} and the like, for the page: #RRGGBB where the document
  // gives numbers or a name of its own, else the text as written (render.js knows xcolor's names)
  colorArg(ctx, opt, val) {
    const spec = this.argText(ctx, val).trim();
    if (opt) return colorValue(this.argText(ctx, opt), spec) || spec;
    // (xcolor's dvipsnames, BrickRed and the like, which the Font Color picker writes: as the
    // values they print in, for the page and for Word)
    return this.named(spec) || (Object.hasOwn(DVIPS, spec) ? '#' + DVIPS[spec] : mixColor(spec) || spec);
  }

  // (R2, D1) The colours hyperref prints links in, where it is loaded with colorlinks (its options,
  // then every \hypersetup of the preamble, in order; hidelinks takes them away): { link, cite, url }
  // as #RRGGBB, each null where its colour is no name the page knows; null for no colorlinks.
  // Bounded: the preamble's first 200 000 characters, 40 \hypersetup of 4000.
  linkColors(src, end) {
    // (a colour set in a file the preamble \input{}s is TeX's too: the preamble and those files,
    // each once, bounded)
    const queue = [[(this.project && this.project.main) || '', src.slice(0, Math.min(end, 200000))]];
    const seen = new Set();
    let pre = '';
    while (queue.length && seen.size < 8 && pre.length < 200000) {
      const [from, text] = queue.shift();
      if (seen.has(from)) continue;
      seen.add(from || '');
      const bit = String(text || '').slice(0, 80000);
      pre += '\n' + bit;
      if (!this.resolveFile) continue;
      for (const m of bit.matchAll(/\\(?:input|include)\s*\{([^}]{1,180})\}/g)) {
        const f = this.resolveFile(m[1].trim(), from || (this.project && this.project.main) || '', false);
        if (f && !seen.has(f) && this.files.has(f)) queue.push([f, this.files.get(f)]);
      }
    }
    pre = pre.replace(/(^|[^\\])%[^\n]*/g, '$1');
    const pk = /\\usepackage\s*(?:\[([^\]]{0,2000})\])?\s*\{[^{}]{0,300}\bhyperref\b[^{}]{0,300}\}/.exec(pre);
    if (!pk) return null;
    const kv = { colorlinks: false, linkcolor: 'red', citecolor: 'green', urlcolor: 'magenta' };
    // (each key=value trimmed first, then read by a pattern with nothing to try twice)
    const read = (t) => { for (const x of t.split(',').slice(0, 60)) { const m = /^([A-Za-z]+)(?:\s*=\s*(.*))?$/s.exec(x.trim()); if (!m) continue; const k = m[1], v = m[2] == null ? null : m[2].replace(/^\{/, '').replace(/\}$/, '').trim();
      if (k === 'colorlinks') kv.colorlinks = v == null || /^true$/i.test(v); else if (k === 'hidelinks') kv.colorlinks = false; else if (k in kv && v) kv[k] = v; } };
    if (pk[1]) read(pk[1]);
    for (let m, re = /\\hypersetup\s*\{([^{}]{0,4000}(?:\{[^{}]{0,200}\}[^{}]{0,4000}){0,20})\}/g, n = 0; (m = re.exec(pre)) && n < 40; n++) read(m[1]);
    if (!kv.colorlinks) return null;
    const hex = (c) => { const v = this.colorText(String(c).trim()); const x = /^#[0-9A-F]{6}$/i.test(v) ? v : Object.hasOwn(XC, v) ? '#' + XC[v] : Object.hasOwn(DVIPS, v) ? '#' + DVIPS[v] : null; if (x && this.colors.has(c)) this.use('c' + c + x); return x; };
    return { link: hex(kv.linkcolor), cite: hex(kv.citecolor), url: hex(kv.urlcolor) };
  }

  // a name of the document's own; used, so the block is drawn again when its \definecolor changes
  named(name) {
    const v = this.colors.get(name);
    if (v) this.use('c' + name + v);
    return v;
  }

  defCmd(nd, ctx) {
    const A = (k) => this.argText(ctx, nd.args[k]);
    if (nd.name === 'definecolor') { this.defColor(nd, ctx); return; }
    if (nd.def && nd.def.kind === 'cmd') {
      const d = nd.def;
      this.textMacros.set(d.name, { nargs: d.nargs, dflt: d.dflt, body: d.body });
      // KaTeX counts a string macro's arguments as #1, #2, ... up to the first one missing, so a body
      // that skips one (\newcommand{\second}[2]{#2}) would take none: those expand here instead
      let seen = 0;
      while (d.body.replace(/##/g, '').includes('#' + (seen + 1))) seen++;
      if (d.dflt == null && seen === d.nargs) this.mathMacros['\\' + d.name] = d.body;
      else this.mathMacros['\\' + d.name] = { opt: d.dflt != null, nargs: d.nargs, dflt: d.dflt, body: d.body };
    } else if (nd.def && nd.def.kind === 'let') {
      this.mathMacros['\\' + nd.def.name] = nd.def.body;
    } else if (nd.def && nd.def.kind === 'env') {
      this.envDefs.set(nd.def.name, nd.def);
      // (where each definition of it stands: one defined twice, \renewenvironment after a use, is
      // drawn as before by Builder.userEnv, which cannot tell which one is in force where)
      const W = this.envDefAt || (this.envDefAt = new Map());
      if (!W.has(nd.def.name)) W.set(nd.def.name, new Set());
      W.get(nd.def.name).add(ctx.f + ':' + nd.s);
    } else if (nd.def && nd.def.kind === 'op') {
      const nm = A(0).trim();
      this.mathMacros[nm] = '\\operatorname' + (nd.star ? '*' : '') + '{' + A(1) + '}';
    } else if (nd.name === 'sisetup') {
      Object.assign(this.siOpts, siOptions(A(0)));
    } else if (nd.name === 'DeclareSIUnit') {
      const nm = A(1).trim().replace(/^\\/, '');
      if (/^[A-Za-z]+$/.test(nm)) this.siUnits.set(nm, siUnitSymbol(A(2)));
    } else if (nd.name === 'theoremstyle') {
      this.thmStyle = A(0).trim();
    } else if (nd.name === 'newtheorem') {
      const name = A(0).trim();
      if (nd.star) this.thms.set(name, { title: texToPlain(A(1)), counter: null, style: this.thmStyle });
      else {
        const shared = nd.args[1] ? A(1).trim() : null;
        const title = texToPlain(A(2));
        const within = nd.args[3] ? A(3).trim() : null;
        this.thms.set(name, { title, counter: shared || name, style: this.thmStyle });
        if (within && !shared) this.within[name] = within;
      }
    } else if (nd.name === 'numberwithin') {
      this.within[A(1).trim()] = A(2).trim();
    }
  }

  // A name as TeX reads it, from the main file's folder (\input{../common/defs} in talk/slides.tex
  // is common/defs), as the project names it; null for one that leaves the project.
  fromMain(name) {
    const main = (this.project && this.project.main) || '';
    const parts = [];
    for (const p of (main.slice(0, main.lastIndexOf('/') + 1) + name).split('/')) {
      if (p === '' || p === '.') continue;
      if (p === '..') { if (!parts.length) return null; parts.pop(); } else parts.push(p);
    }
    return parts.join('/');
  }
  // the project's package file \usepackage{name} loads (name.sty from the main file's folder), or null
  styFile(name) {
    const rel = name && this.fromMain(name + '.sty');
    return rel && this.files.has(rel) ? rel : name && this.files.has(name + '.sty') ? name + '.sty' : null;
  }

  // from: the file whose \input, \include or \subfile (sub) names it; the rule the project-wide
  // scans follow too (src/scan.js resolveIn), so the page and they read the same files
  resolveFile(name, from, sub) {
    return resolveIn(this.files, name, this.project.main, from, sub);
  }
  // The name \input, \include or \subfile gives, read from the source (an unbraced \input chap1
  // is one letter to the parser). Other commands keep the argument the parser read.
  fileArg(ctx, nd) {
    const fromSrc = commandFile(ctx && ctx.src, nd && nd.s, nd && nd.name);
    return fromSrc != null ? fromSrc : this.argText(ctx, nd.args && nd.args[0]);
  }
  // The nodes after an unbraced \input that are still its name. skip: how many whole nodes the
  // name covers. cut: a node the name ends inside, to be read from end. null when the parser's
  // own end is already the name's end.
  inputRest(ctx, nd, k, nodes) {
    const span = commandSpan(ctx && ctx.src, nd && nd.s, nd && nd.name);
    if (!span || !nd || span.end <= nd.e) return null;
    let i = k + 1;
    while (i < nodes.length && nodes[i].s < span.end && nodes[i].e <= span.end) i++;
    const cut = i < nodes.length && nodes[i].s < span.end ? i : 0;
    return { name: span.name, end: span.end, skip: (cut || i) - k - 1, cut };
  }

  // ---- direction -------------------------------------------------------------
  // The direction an item, a footnote or a table's cells get on the page: none where nothing
  // runs right to left, so a document without such text is drawn exactly as it always was.
  dirOf() { return this.dir === 'rtl' || this.opts.rtl ? this.dir : undefined; }

  // A command that sets the direction of its argument: babel's \foreignlanguage{arabic}{..} and
  // \babelsublr{..}, polyglossia's \textarabic{..}, bidi's \RL{..} and \LR{..} (xepersian
  // writes them \rl and \lr). Returns [direction, argument], or null for any other command, a
  // language the page does not know and a name the document defines itself (\LR for a
  // likelihood ratio).
  dirCmd(nd, ctx) {
    const name = nd.name;
    if (this.textMacros.has(name)) return null;
    let d = null, a = null;
    if (name === 'foreignlanguage') { d = languageDir(this.argText(ctx, nd.args[1])); a = nd.args[2]; }
    else {
      const m = /^text([a-z]+)$/.exec(name);
      d = name === 'RL' || name === 'rl' ? 'rtl' : name === 'LR' || name === 'lr' || name === 'babelsublr' ? 'ltr' : m ? languageDir(m[1]) : null;
      if (d) a = nd.args.filter((x) => x && !x.o).pop();
    }
    return d && a && a.nodes && !a.raw ? [d, a] : null;
  }

  // A command that sets the direction of what follows it, up to the end of its group or
  // environment: \selectlanguage{arabic}, bidi's \setRTL and \setLTR. 'rtl', 'ltr' or null.
  declDir(nd, ctx) {
    const name = nd.name;
    if (name === 'selectlanguage') return languageDir(this.argText(ctx, nd.args[0]));
    if (this.textMacros.has(name)) return null;
    return name === 'setRTL' || name === 'setRL' ? 'rtl' : name === 'setLTR' || name === 'setLR' ? 'ltr' : null;
  }

  // An environment that only sets the language, the direction or CJK's font of its text:
  // babel's otherlanguage, polyglossia's Arabic, hebrew or english, bidi's RTL and LTR, CJK.
  // Returns { dir } with 'rtl', 'ltr' or null (CJK and a language not known here change no
  // direction), or null for any other environment.
  dirEnv(nd, ctx) {
    const name = nd.name;
    if (nd.raw || !nd.nodes || this.envDefs.has(name) || this.thms.has(name)) return null;
    if (name === 'CJK' || name === 'CJK*') return { dir: null };
    if (name === 'otherlanguage' || name === 'otherlanguage*') return { dir: languageDir(this.argText(ctx, nd.args[0])) };
    if (name === 'RTL' || name === 'LTR') return { dir: name === 'RTL' ? 'rtl' : 'ltr' };
    const d = languageDir(name);
    return d ? { dir: d } : null;
  }

  // Whether nodes are words of one line: no paragraph break and nothing that stands as a block
  lineOnly(nodes, ctx) {
    return nodes.every((n) => n.t === 'comment' || n.t === 'text' || n.t === 'group' || n.t === 'special' || n.t === 'verb' || (n.t === 'math' && !n.display) ||
      (n.t === 'cmd' && !(n.name in SECTIONS) && !BLOCK_CMDS.test(n.name)) ||
      (n.t === 'env' && ((n.name === 'math' && n.raw) || (!!this.dirEnv(n, ctx) && this.lineOnly(n.nodes, ctx)))));
  }

  // ---- numbering -------------------------------------------------------------
  secNum(level) {
    const c = this.c;
    if (this.opts.chapters) {
      const ch = this.appendix ? (c.chapter > 0 ? String.fromCharCode(64 + c.chapter) : '0') : String(c.chapter);
      if (level === 0) return ch;
      if (level === 1) return ch + '.' + c.section;
      if (level === 2) return ch + '.' + c.section + '.' + c.subsection;
      if (level === 3) return ch + '.' + c.section + '.' + c.subsection + '.' + c.subsubsection;
      if (level === 4) return ch + '.' + c.section + '.' + c.subsection + '.' + c.subsubsection + '.' + c.paragraph;
      if (level === 5) return ch + '.' + c.section + '.' + c.subsection + '.' + c.subsubsection + '.' + c.paragraph + '.' + (c.subparagraph || 0);
      return '';
    }
    const top = this.appendix ? (c.section > 0 ? String.fromCharCode(64 + c.section) : '0') : String(c.section);
    if (level === 1) return top;
    if (level === 2) return top + '.' + c.subsection;
    if (level === 3) return top + '.' + c.subsection + '.' + c.subsubsection;
    if (level === 4) return top + '.' + c.subsection + '.' + c.subsubsection + '.' + c.paragraph;
    if (level === 5) return top + '.' + c.subsection + '.' + c.subsubsection + '.' + c.paragraph + '.' + (c.subparagraph || 0);
    return '';
  }
  withinPrefix(counter) {
    const w = this.within[counter];
    if (!w || (this.noPrefix && this.noPrefix.has(counter))) return '';
    if (w === 'chapter') return this.secNum(0) + '.';
    if (w === 'section') return this.secNum(1) + '.';
    if (w === 'subsection') return this.secNum(2) + '.';
    return '';
  }
  stepSection(level) {
    const c = this.c;
    if (level === 0) { c.chapter = (c.chapter || 0) + 1; c.section = 0; c.subsection = 0; c.subsubsection = 0; c.paragraph = 0; }
    if (level === 1) { c.section++; c.subsection = 0; c.subsubsection = 0; c.paragraph = 0; }
    if (level === 2) { c.subsection++; c.subsubsection = 0; c.paragraph = 0; }
    if (level === 3) { c.subsubsection++; c.paragraph = 0; }
    if (level === 4) c.paragraph++;
    if (level <= 4) c.subparagraph = 0;
    if (level === 5) c.subparagraph = (c.subparagraph || 0) + 1;
    // reset counters numbered within
    for (const [cnt, w] of Object.entries(this.within)) {
      if ((w === 'chapter' && level === 0) || (w === 'section' && level <= 1) || (w === 'subsection' && level <= 2)) {
        if (cnt in c) c[cnt] = 0; else this.thmc.set(cnt, 0);
        for (const [nm, t] of this.thms) if (t.counter === cnt) this.thmc.set(cnt, 0);
      }
    }
  }
  eqNumber() {
    if (this.subeq) { this.subeq.n++; return this.subeq.base + alph(this.subeq.n); }
    this.c.equation++;
    return this.withinPrefix('equation') + this.c.equation;
  }
  // (at: where the \label stands in its file, for \pageref's page: App.refPages; a macro's text
  // maps its offsets back to the file's)
  label(key, ctx, s) {
    key = key.trim();
    const t = this.lastTarget || { num: '', kind: 'section' };
    const at = s == null ? null : ctx.pm ? (ctx.pm[s] >= 0 ? ctx.pm[s] : ctx.at != null && ctx.at >= 0 ? ctx.at : null) : s;
    if (!this.labels.has(key)) this.labels.set(key, { ...t, f: ctx.f, ...(at != null ? { at } : {}) });
    if (this.seenAt && at != null && !this.seenAt.has(key)) this.seenAt.set(key, at);
  }
  // ---- (B9) contents, lists, notes and the index ---------------------------------------------
  // The contents' entries: the headings of the build before down to tocdepth (the starred ones
  // left out, as TeX leaves them out), with \addcontentsline's entries where they stand
  tocEntries() { return tocList(this.prev || {}, this.opts); }
  // \index{…} and \addcontentsline{toc}{…}{…}: nothing on the page where they stand
  refMark(nd, ctx) {
    const A = (k) => (nd.args[k] ? this.argText(ctx, nd.args[k]) : '');
    if (nd.name === 'index') { if (nd.args[1] && this.indexEntries.length < 20000) this.indexEntries.push({ name: A(0).trim(), arg: A(1).slice(0, 2000), f: ctx.f, s: nd.s }); return; }
    if (nd.name === 'addcontentsline' && A(0).trim() === 'toc' && nd.args[2] && this.tocExtra.length < 2000) {
      const level = SECTIONS[A(1).trim()];
      if (level == null) return;
      const kids = this.inl(nd.args[2].nodes, ctx, []);
      this.tocExtra.push({ after: this.headings.length, level, num: '', text: this.plain(kids), parts: this.tocParts(kids) });
    }
  }
  // tocbibind, KOMA-Script's toc=…, memoir's unstarred lists and biblatex's heading=bibintoc put a
  // list, the bibliography or the index in the contents: an entry where it stands (review L8)
  inToc(what, nd, text) {
    const O = this.opts, R = O.refs || {}, tb = R.pkgs && R.pkgs.tocbibind ? R.tocbibind || {} : null, ko = O.koma ? R.clsOpts || '' : '';
    let on = !!tb && !tb['not' + what];
    if (what === 'toc' && tb && !tb.nottoc) on = true;
    if (O.koma && ((what === 'bib' && /\btoc\s*=\s*(bibliography|bib)/.test(ko)) || (what === 'index' && /\btoc\s*=\s*(index|idx)/.test(ko)) || (/^lo[ft]$/.test(what) && /\btoc\s*=\s*(listof|lof)/.test(ko)))) on = true;
    if (O.cls === 'memoir' && /^(toc|lof|lot)$/.test(what) && !nd.star) on = true;
    if (what === 'bib' && nd.name === 'printbibliography' && nd.args[0] && /\bheading\s*=\s*bib(intoc|numbered)\b/.test(this.argText(this.mainCtx, nd.args[0]) || '')) on = true;
    if (!on || this.tocExtra.length >= 2000) return;
    this.tocExtra.push({ after: this.headings.length, level: O.chapters ? 0 : 1, num: '', text, parts: [text] });
  }
  // a counter's value as \arabic, \roman, \Roman, \alph, \Alph or \fnsymbol prints it
  counterText(n, style) {
    if (style === 'roman') return roman(n);
    if (style === 'Roman') return roman(n).toUpperCase();
    if (style === 'alph') return alph(n);
    if (style === 'Alph') return alph(n).toUpperCase();
    if (style === 'fnsymbol') return FN_SYMS[(n - 1) % FN_SYMS.length] || String(n);
    return String(n);
  }
  // What the lists drawn from another build depend on: a second build when it changed
  refsSig() {
    return JSON.stringify([this.ixAt == null ? 0 : this.indexEntries.filter((x) => x.f === this.ixFile && x.s > this.ixAt).map((x) => [x.name, x.arg]), this.captions.map((c) => [c.kind, c.num, c.text]), this.tocExtra.map((x) => [x.after, x.level, x.text]), this.headings.map((h) => (h.tocText === h.text ? 0 : h.tocText))]);
  }
  // \printindex: makeindex's index of the entries before it (\printindex[name] imakeidx's index of
  // that name), on a page of its own unless \indexsetup{noclearpage}, in its columns, the letter
  // groups apart, page numbers from the page (src/cmd/refs.js refPages)
  indexUnits(nd, ctx) {
    const O = this.opts, R = (O.refs && O.refs.index) || {};
    const name = nd.args[0] ? this.argText(ctx, nd.args[0]).trim() : '';
    const top = new Map();
    // (a stranger's document may print its index many times over: past the eighth only the
    // heading, each entry read once whatever the number)
    this.ixUnits = (this.ixUnits || 0) + 1;
    if (this.ixAt == null) { this.ixAt = nd.s; this.ixFile = ctx.f; }
    // (the entries after it come from the build before, as TeX's .ind comes from the last run: review M9)
    const P = this.prev, moved = nd.s - (P && P.ixAt != null ? P.ixAt : nd.s);
    const later = this.ixUnits === 1 && P && P.ixAt != null && P.ixFile === ctx.f ? (P.indexEntries || []).filter((x) => x.f === ctx.f && x.s > P.ixAt).map((x) => ({ ...x, s: x.s + moved })) : [];
    for (const x of this.ixUnits > 8 ? [] : [...this.indexEntries, ...later]) {
      if (x.name !== name) continue;
      const r = x.r || (x.r = readIndexArg(x.arg));
      let lvl = top, node = null;
      for (const L of r.levels.slice(0, 3)) {
        const key = (L.sort || L.text).trim();
        if (!key) break;
        if (!lvl.has(key)) lvl.set(key, { sort: L.sort, text: L.text, pages: [], see: [], subs: new Map() });
        node = lvl.get(key); lvl = node.subs;
      }
      if (!node) continue;
      if (r.see || r.seealso) { if (node.see.length < 8) node.see.push({ also: !r.see, text: texToPlain(r.see || r.seealso) }); } else if (node.pages.length < 500) node.pages.push({ f: x.f, s: x.s, fmt: r.fmt || '', range: r.range });
    }
    const order = (m) => [...m.values()].sort((a, b) => { const x = indexKey(a.sort || a.text), y = indexKey(b.sort || b.text); return x.grp - y.grp || (x.key < y.key ? -1 : x.key > y.key ? 1 : 0) || (x.raw < y.raw ? -1 : x.raw > y.raw ? 1 : 0); });
    const rows = [];
    let letter = null;
    const walk = (n, lvl, gap) => { rows.push({ lvl, text: texToPlain(n.text), sort: n.sort || '', pages: n.pages, see: n.see, gap, ...(/^\s*\\textbf\s*\{/.test(n.text) ? { bold: true } : {}) }); for (const c of order(n.subs)) walk(c, lvl + 1, false); };
    for (const n of order(top)) { const L = indexKey(n.sort || n.text).letter; walk(n, 0, letter !== null && L !== letter); letter = L; }
    this.use(JSON.stringify(rows.map((r) => [r.lvl, r.text, r.pages.map((p) => p.fmt + (p.range || '')), r.see, r.gap])));
    const out = [];
    if (!R.noclear) out.push({ f: ctx.f, s: nd.s, e: nd.s, items: [{ type: 'pagebreak', odd: false, column: false }], fns: [], sig: 'ixpb' });
    // (R4) this index's own \makeindex: its title (a Table of Authorities' name), its columns, and
    // page numbers at the right margin where its makeindex style puts them there
    const own = (R.mk || []).find((m) => m.name === name) || null;
    const head = own && own.title ? texToPlain(own.title) : name ? name : 'Index';
    const cols = R.pkg === 'imakeidx' ? Math.max(1, Math.min(4, (own && own.columns) || (name ? 2 : R.columns) || 2)) : 2;
    const right = own && own.ist ? istRight(this.project.files.get(own.ist)) : null;
    this.use('ixh' + head + cols + right);
    this.inToc('index', nd, head);
    out.push({ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'idx', head, rows, cols, ...(right ? { right } : {}), key: ctx.f + ':ix' + name, dir: this.dirOf() }], fns: [], sig: this.sig.join('\u0001') });
    return out;
  }
  // \printendnotes (enotez) and \theendnotes (endnotes): the notes so far, under Notes
  notesUnits(nd, ctx, name) {
    // (the notes drawn at most 5000 rows in all, however often a document prints them)
    const room = Math.max(0, 5000 - (this.enRows || 0));
    const rows = this.endnotes.slice(0, room).map((n) => ({ num: n.num, text: n.text, parts: n.parts }));
    this.enRows = (this.enRows || 0) + rows.length;
    this.use(JSON.stringify(rows.map((r) => [r.num, r.text])));
    const head = this.opts.lang === 'de' ? 'Anmerkungen' : 'Notes';
    return [{ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'idx', notes: name === 'theendnotes' ? 'endnotes' : 'enotez', head, rows, dir: this.dirOf() }], fns: [], sig: this.sig.join('\u0001') }];
  }
  lookupLabel(key) {
    key = key.trim();
    return this.labels.get(key) || (this.prev && this.prev.labels.get(key)) || null;
  }

  // ---- signatures for block reuse -------------------------------------------
  use(x) { if (this.sig) this.sig.push(String(x)); }
  // An environment LaTeX ends with \@endparenv (its lists, quotes, centre, verbatim, tabbing, a
  // listing, LaTeX's own theorems): text right after its \end, with no blank line, goes on with
  // no indent. amsthm's theorems and proofs end with \@endpefalse, so the paragraph after them is
  // indented; a minipage, a float, a box or multicols leave it alone.
  endsPar(name) {
    const O = this.opts;
    // (the abstract of a class that sets it on a title page of its own ends with that page, not a list)
    if (name === 'abstract') return !O.titlepage && /^(article|extarticle|scrartcl)$/.test(O.cls);
    if (ENDPE.test(name) || this.listsOf().newlist[name]) return true;
    // (a \newenvironment ends as what its opening opens: a list, a quote, a trivlist; else a group)
    const ud = this.envDefs.get(name);
    if (ud) { const m = /\\begin\s*\{([^{}]{1,40})\}/.exec(ud.begin || ''); return /\\(?:list|trivlist)\b/.test(ud.begin || '') || (!!m && m[1] !== name && this.endsPar(m[1])); }
    // (LaTeX's own theorems are trivlists; amsthm's, built into the AMS classes too, end with
    // \@endpefalse: an indent after them; a proof is amsthm's, or a class's trivlist without it)
    const base = name.replace(/\*$/, '');
    return !O.amsthm && (name === 'proof' || this.thms.has(name) || this.thms.has(base) || !!DEFAULT_THMS[base]);
  }

  // ---- top level ---------------------------------------------------------------
  top(nodes, ctx) {
    const units = this.flow(nodes, ctx, { top: true, afterHeading: false });
    const views = this.project.views;
    for (const u of units) this.blocks.push(views && views.size ? this.asSource(u, views) : u);
  }

  // A block shown as its LaTeX for a while (Show LaTeX, src/cmd/view.js): its own source in a
  // LaTeX paragraph's box, each character mapped to itself, with no mark in the source. A view
  // only: the text is unchanged, and what was counted, labelled and numbered in it stays so.
  asSource(u, views) {
    if (!(u.e > u.s) || u.items.some((x) => /^(tex|pagebreak|refs|toc)$/.test(x.type))) return u;
    const src = this.files.get(u.f) || '';
    let ie = u.e;
    while (ie > u.s && /\s/.test(src[ie - 1])) ie--;
    // (spaces at the end of its last line are in the box: a space typed at its end, before the
    // next word, had no place in it, the caret went to the next paragraph's start, and where that
    // was shown as LaTeX too the word typed next went in there)
    const sp = /^[ \t]+(?=\r?\n|$)/.exec(src.slice(ie, ie + 200));
    if (sp && ie > u.s) ie += sp[0].length;
    // (the box starts at its first character, which is the key: the line break before it is the
    // paragraph's edge, and a line typed before it keeps the key on the block)
    let is = u.s;
    while (is < ie && /\s/.test(src[is])) is++;
    if (ie <= is || !views.has(u.f + '\u0000' + is)) return u;
    const text = src.slice(is, ie), map = new Array(2 * text.length);
    for (let i = 0; i < text.length; i++) { map[2 * i] = is + i; map[2 * i + 1] = is + i + 1; }
    const item = { type: 'tex', view: true, f: u.f, s: is, e: ie, is, ie, text, nest: [], inl: [{ k: 'seg', f: u.f, t: text, map }], para: false, endsHeading: false };
    return { f: u.f, s: u.s, e: ie, items: [item], fns: [], sig: 'texview' };
  }

  // Flow: groups nodes into paragraphs and block elements. Returns units.
  // env: { top, depth, cls, align, list, thm, afterHeading, noindent, ctxKind }
  flow(nodes, ctx, env) {
    const units = [];
    let para = [];
    let paraNoIndent = env.noindent || false;
    let align = env.align || null;
    let cont = false; // continuing after display math
    // (B2) what declarations in this flow set for the paragraphs after them: the line spacing
    // (setspace's \onehalfspacing in the body), whether the first lines lose their indent (an
    // alignment declaration sets \parindent to 0), and what the next paragraph's own start sets
    // (\hangindent=1cm)
    let spread = env.spread ?? null;
    let flushStart = !!align;
    let hang = null;
    let afterHeading = env.afterHeading || false;
    const self = this;
    const startUnit = () => { if (env.top) this.sig = []; };
    let pendingSig = null;
    // nothing of it shows on the page
    const blank = (n) => n.t === 'comment' || (n.t === 'text' && !ctx.src.slice(n.s, n.e).trim()) || (n.t === 'cmd' && (INVIS.has(n.name) || n.name === 'label' || this.pdfInfoOnly(n.name)));
    // A language, direction or CJK environment around some words of a line (text before it, or
    // after it before the paragraph ends) stays in that line, as TeX sets it; alone, or holding
    // paragraphs, it is a block of its own.
    // Whether the paragraph gathered so far shows anything. Each node is looked at once (seen
    // counts them; flushPara and \noindent start over): asked anew for every \selectlanguage,
    // 50 000 comment lines before 4 000 of those took over a second at every key.
    let seen = 0, shows = false;
    const paraShows = () => { for (; !shows && seen < para.length; seen++) if (!blank(para[seen])) shows = true; return shows; };
    const inLine = (nd, k) => {
      if (!this.lineOnly(nd.nodes, ctx)) return false;
      if (paraShows()) return true;
      for (let j = k + 1; j < nodes.length; j++) {
        const n = nodes[j];
        if (n.t === 'par') return false;
        if (!blank(n)) return this.lineOnly([n], ctx);
      }
      return false;
    };

    const flushPara = () => {
      const ns = para;
      para = [];
      seen = 0; shows = false;
      if (!ns.length) return;
      // Skip paragraphs with no visible content.
      if (ns.every((n) => n.t === 'comment' || (n.t === 'text' && !ctx.src.slice(n.s, n.e).trim()) || (n.t === 'cmd' && (INVIS.has(n.name) || n.name === 'label' || this.pdfInfoOnly(n.name))))) {
        // labels still need registering
        for (const n of ns) if (n.t === 'cmd' && n.name === 'label') this.label(this.argText(ctx, n.args[0]), ctx, n.s); else if (n.t === 'cmd' && (n.name === 'index' || n.name === 'addcontentsline')) this.refMark(n, ctx);
        return;
      }
      if (env.top) this.sig = [];
      // (B7) a table in a group with the settings before it, {\renewcommand{\arraystretch}{1.5}
      // \begin{tabular}…\end{tabular}}: drawn as the table it is, not as a box of source
      {
        // (a label after the group, where Repeat Header Rows puts a float's label without a caption)
        const vis = ns.filter((n) => !blank(n) && !(n.t === 'cmd' && n.name === 'label'));
        if (vis.length === 1 && vis[0].t === 'group' && ctx.src[vis[0].e - 1] === '}') {
          const inner = vis[0].nodes.filter((n) => !(n.t === 'comment' || (n.t === 'text' && !ctx.src.slice(n.s, n.e).trim())));
          const tabs = inner.filter((n) => n.t === 'env' && /^(tabular|tabularx|tabular\*|tabulary|longtable)$/.test(n.name));
          if (tabs.length === 1 && inner.every((n) => n === tabs[0] || this.tableSetting(n, ctx))) {
            const set = {};
            for (const n of inner) { const x = n !== tabs[0] && this.tableSetting(n, ctx); if (x) set[x.key] = x.value; }
            const t = this.tabular(tabs[0], ctx, [], set);
            for (const n of ns) if (n.t === 'cmd' && n.name === 'label') this.label(this.argText(ctx, n.args[0]), ctx, n.s); else if (n.t === 'cmd' && (n.name === 'index' || n.name === 'addcontentsline')) this.refMark(n, ctx);
            units.push({ f: ctx.f, s: ns[0].s, e: ns[ns.length - 1].e, items: [{ type: 'float', kind: 'inline', parts: [t], f: ctx.f }], fns: t.fns || [], sig: env.top ? this.sig.join('\u0001') : '' });
            return;
          }
        }
      }
      const fns = [];
      // the paragraph runs the way text ran at its start (a \selectlanguage further on in it
      // turns the rest of its line, and the paragraphs after it)
      const dir = this.dirOf();
      const inl = this.inl(ns, ctx, fns);
      trimInl(inl);
      const s = ns[0].s, e = ns[ns.length - 1].e;
      // a paragraph that is one group {\centering ...\par}: its alignment is the group's
      let pAlign = align;
      const g0 = ns.find((n) => !blank(n));
      if (g0 && g0.t === 'group' && ns.slice(ns.indexOf(g0) + 1).every(blank)) { const d = groupDecl(g0, ctx); if (d) pAlign = d; }
      const indent = !(paraNoIndent || afterHeading || cont || env.noIndentFirst || flushStart || env.flushAll || (pAlign && pAlign !== align));
      // (a \nopagebreak with nothing to show after it: read from the end, once)
      let kn = ns.length - 1;
      while (kn >= 0 && blank(ns[kn]) && !(ns[kn].t === 'cmd' && ns[kn].name === 'nopagebreak')) kn--;
      const keepNext = kn >= 0 && ns[kn].t === 'cmd' && ns[kn].name === 'nopagebreak';
      this.use('i' + indent + (pAlign || '') + (env.cls || '') + (dir || '') + '|' + [spread, env.mx, hang, env.box && JSON.stringify(env.box), env.keepLines, env.nohy, keepNext].join(','));
      const item = { type: 'p', inl, indent, align: pAlign, cls: env.cls || '', ctx: env.ctxKind || 'p', f: ctx.f, pad: env.pad || null, depth: env.depth || 0 };
      if (spread != null) item.spread = spread;
      if (env.mx) item.mx = env.mx;
      if (hang != null) item.hang = hang;
      if (env.box) item.box = env.box;
      if (env.keepLines) item.keepLines = true;
      if (env.nohy) item.nohy = true;
      if (keepNext) item.keepNext = true;
      // (where its words are in the source: the paragraph commands of src/cmd/para.js start there;
      // not for a macro's text, whose nodes are the macro's)
      if (!ctx.pm) { item.ps = s; item.pe = e; const v = visEdges(inl); if (v) { item.vs = v[0]; item.ve = v[1]; } }
      // (a paragraph of an environment of the document's own, read through the map of its text
      // (Builder.userEnv): where every character of it is the file's, in a row, its places are the
      // file's, so the paragraph commands work on it as on any)
      else if (ctx.userEnv && e > s && ctx.pm[s] >= 0 && ctx.pm[e - 1] >= 0 && ctx.pm[e - 1] - ctx.pm[s] === e - 1 - s) {
        let ok = true;
        for (let q = s + 1; q < e && ok; q++) ok = ctx.pm[q] === ctx.pm[q - 1] + 1;
        if (ok) { item.ps = ctx.pm[s]; item.pe = ctx.pm[e - 1] + 1; const v = visEdges(inl); if (v) { item.vs = v[0]; item.ve = v[1]; } }
      }
      if (dir) item.dir = dir;
      if (cont) item.cont = true;
      this.countWords(inl);
      env.noIndentFirst = false;
      paraNoIndent = false;
      afterHeading = false;
      cont = false;
      hang = null;
      flushStart = !!align;
      units.push({ f: ctx.f, s, e, items: [item], fns, sig: env.top ? this.sig.join('\u0001') : '', plain: true });
    };

    // (a text node whose start an assignment took, \hangindent=1cm: what is left of it)
    let over = null;
    for (let k = 0; k < nodes.length; k++) {
      const nd = over && over.has(k) ? over.get(k) : nodes[k];
      // (a blank line ends what a display or a list left: the paragraph after it is indented, as
      // \@doendpe's \par gives TeX's indent back)
      if (nd.t === 'par') { flushPara(); if (!para.length) cont = false; continue; }
      if (nd.t === 'include') continue;
      // A LaTeX paragraph (src/styles.js): the mark's line, then everything to the next blank
      // line, shown as its source. In the document's own text only (its body, the files it
      // \inputs, and the language, direction and subequations environments whose paragraphs are
      // the body's own; not inside another environment or a macro's text), at the start of a
      // paragraph (a mark under a line of text is a comment inside that paragraph, as TeX reads
      // it), and only with something after the mark before that blank line.
      if (nd.t === 'comment' && env.top && !ctx.pm && k + 1 < nodes.length && nodes[k + 1].t !== 'par' && !paraShows() && isLatexMark(ctx.src, nd.s, nd.e)) {
        flushPara();
        let j = k + 1;
        while (j < nodes.length && nodes[j].t !== 'par') j++;
        // A brace or an environment opened in it and not closed (a \textbf{ being typed) takes
        // the rest of the text as the parser reads it: the paragraph ends at its first blank
        // line all the same, and what follows is the document's as before. So for a \verb or
        // an argument read as it is (\url{, \href{) open over a blank line, where TeX stops
        // with an error: what follows is read again without it.
        const body = nodes.slice(k + 1, j), last = body[body.length - 1];
        let cut = cutOpen(ctx.src, last);
        const raw = cut ? -1 : rawCut(ctx.src, last);
        if (raw >= 0) cut = { node: { t: 'text', s: last.s, e: raw }, rest: this.readAfter(ctx, last.s, raw), whole: true };
        if (cut) body[body.length - 1] = cut.node;
        const u = this.texBlock(nd, body, ctx, env);
        units.push(u);
        afterHeading = u.items[0].endsHeading; cont = false; paraNoIndent = false;
        if (cut) {
          for (const v of this.flow(cut.whole ? cut.rest : [...cut.rest, ...nodes.slice(j)], ctx, { ...env, afterHeading })) units.push(v);
          this.runIns(units);
          return units;
        }
        k = j - 1;
        continue;
      }
      if (nd.t === 'math' && nd.display) {
        flushPara();
        if (env.top) this.sig = [];
        const it = this.displayMath(nd, ctx, null);
        units.push({ f: ctx.f, s: nd.s, e: nd.e, items: [it], fns: [], sig: env.top ? this.sig.join('\u0001') : '' });
        cont = true; afterHeading = false;
        // swallow following whitespace-only text so the continuation isn't indented
        continue;
      }
      if (nd.t === 'env') {
        if (nd.name === 'math' && nd.raw) { para.push(nd); continue; }
        // (a picture is a box in its line, as TeX sets it: the paragraph's words go on beside it)
        if (nd.name === 'picture' && nd.nodes) { para.push(nd); continue; }
        const wrap = this.dirEnv(nd, ctx);
        if (wrap && inLine(nd, k)) { para.push(nd); continue; }
        flushPara();
        if (env.top) this.sig = [];
        // an environment is a group: a \selectlanguage inside it ends with it
        const dirWas = this.dir;
        this.use('d' + dirWas);
        const r = this.envBlock(nd, ctx, wrap ? { ...env, afterHeading, spread } : spread !== (env.spread ?? null) ? { ...env, spread } : env);
        this.dir = dirWas;
        if (r) {
          const us = Array.isArray(r) ? r : [r];
          for (const u of us) {
            if (env.top && !u.sig) u.sig = this.sig.join('\u0001');
            units.push(u);
          }
          // (a float is no part of the paragraph's flow: what a list before it left stands after it)
          if (!/^(figure|table|wrapfigure|wraptable|SCfigure|SCtable|sidewaysfigure|sidewaystable|marginfigure|margintable)\*?$/.test(nd.name)) cont = !!nd.math || this.endsPar(nd.name);
          afterHeading = false;
          if (nd.math) { /* continuation */ }
        }
        continue;
      }
      if (nd.t === 'cmd') {
        const name = nd.name;
        if (name === 'input' || name === 'include' || name === 'subfile') {
          flushPara();
          // (an unbraced \input chap1: the parser stopped at c, and hap1 would be the next paragraph)
          const rest = this.inputRest(ctx, nd, k, nodes);
          if (rest) {
            if (rest.cut) { over = over || new Map(); over.set(rest.cut, { ...nodes[rest.cut], s: rest.end }); k = rest.cut - 1; }
            else k += rest.skip;
          }
          const end = rest ? rest.end : nd.e;
          const f = this.resolveFile(this.fileArg(ctx, nd), ctx.f, name === 'subfile');
          if (f && !this.included.has(f)) {
            this.included.add(f);
            const sub = { f, src: this.files.get(f), pm: null };
            let ns = this.parseFile(f);
            const d = ns.find((n) => n.t === 'env' && n.name === 'document');
            if (d) ns = d.nodes;
            const us = this.flow(ns, sub, { ...env, afterHeading });
            for (const u of us) units.push(u);
          } else if (!f) {
            if (env.top) this.sig = [];
            const shown = this.fileArg(ctx, nd);
            units.push({ f: ctx.f, s: nd.s, e: end, items: [{ type: 'p', inl: [{ k: 'chip', f: ctx.f, s: nd.s, e: end, text: '\\' + name + '{' + shown + '}', title: 'File not loaded. Open it alongside the main file.', err: true }], indent: false, ctx: 'p', f: ctx.f }], fns: [], sig: '' });
          }
          continue;
        }
        // Beamer's \only<2>{text}, \uncover and \alert: the parser stops at the <, so the page
        // was drawing "<" and "2>" beside the text. The overlay is not a second page here; the
        // text is.
        if ((name === 'only' || name === 'uncover' || name === 'alert') && /^\\(?:only|uncover|alert)(?![A-Za-z@])\s*</.test(ctx.src.slice(nd.s, nd.s + 12))) {
          const spec = /^\\(?:only|uncover|alert)(?![A-Za-z@])\s*<[^>]*>/.exec(ctx.src.slice(nd.s, nd.s + 200));
          if (spec && nd.s + spec[0].length > nd.e) {
            const end = nd.s + spec[0].length;
            let i = k + 1;
            while (i < nodes.length && nodes[i].s < end && nodes[i].e <= end) i++;
            if (i < nodes.length && nodes[i].s < end) { over = over || new Map(); over.set(i, { ...nodes[i], s: end }); }
            k = Math.max(k, i - 1);
            continue;
          }
        }
        if (name in SECTIONS) {
          flushPara();
          if (SECTIONS[name] <= 0 && this.opts.chapters) units.push({ f: ctx.f, s: nd.s, e: nd.s, items: [{ type: 'pagebreak', odd: !!this.opts.openright, chapter: true }], fns: [], sig: 'cb' });
          if (env.top) this.sig = [];
          this.use('d' + this.dir);
          units.push(this.heading(nd, ctx));
          afterHeading = true;
          continue;
        }
        // (\par, as a blank line, gives the indent back after a list or a display: \@doendpe's \par)
        if (name === 'par') { flushPara(); cont = false; continue; }
        if (name === 'noindent') { if (!para.some((n) => !(n.t === 'text' && !ctx.src.slice(n.s, n.e).trim()) && n.t !== 'comment')) { paraNoIndent = true; para = []; seen = 0; shows = false; } continue; }
        if (name === 'centering' || name === 'raggedright' || name === 'raggedleft') {
          align = name === 'centering' ? 'center' : name === 'raggedright' ? 'left' : 'right';
          // (\parindent is 0 from here on: for this paragraph too when it has not started)
          if (!paraShows()) flushStart = true;
          continue;
        }
        // line spacing declared in the body (setspace's, memoir's): the paragraphs after it
        if (SPACING_DECL.has(name) || ((name === 'setstretch' || name === 'setSpacing' || name === 'linespread') && nd.args[0])) {
          const v = this.spacingOf(name, nd, ctx);
          if (v != null) spread = v;
          para.push(nd);
          continue;
        }
        // TeX's assignments to a paragraph's registers at its start (\hangindent=1cm\hangafter=1)
        // and to the document's (\parindent=0pt): read, and the value is no text of the page
        if (ASSIGN.has(name)) {
          const nx = nodes[k + 1], m = nx && nx.t === 'text' ? ASSIGN_VALUE.exec(ctx.src.slice(nx.s, Math.min(nx.e, nx.s + 60))) : null;
          if (m) {
            // (TeX reads \hangindent when the paragraph ends: set anywhere in it, it holds for it)
            if (name === 'hangindent') { const v = parseLen(m[1], this.opts.pt); if (typeof v === 'number') hang = v; }
            if (nx.s + m[0].length < nx.e) (over || (over = new Map())).set(k + 1, { ...nx, s: nx.s + m[0].length });
            else k++;
            if (name === 'hangindent' || name === 'hangafter') continue;
          }
          para.push(nd);
          continue;
        }
        // \title, \author and \date in the text, as many write them just before \maketitle: TeX
        // prints what they last said, so they count from here on as the preamble's do
        if ((name === 'title' || name === 'author' || name === 'date' || name === 'subtitle') && !paraShows()) {
          this.meta[name] = { nd, ctx, a: name === 'date' ? nd.args[0] : name === 'subtitle' ? nd.args.find((x) => x && x.nodes) || null : nd.args[1], body: true };
          para.push(nd);
          continue;
        }
        if (name === 'maketitle') {
          flushPara();
          if (env.top) this.sig = [];
          this.use('d' + this.dir);
          const u = this.titleBlock(nd, ctx, env.top ? units : null);
          if (u) units.push(u);
          // a title page of its own (report, book and KOMA's, or the titlepage option): the text
          // starts on the next page, numbered 1 again in a one sided document, as the titlepage
          // environment does
          const O = this.opts;
          if (u && (O.titlepage || (!O.notitlepage && /^(report|book|scrreprt|scrbook)$/.test(O.cls)))) {
            units.push({ f: ctx.f, s: nd.e, e: nd.e, items: [{ type: 'pagebreak', column: false }], fns: [], sig: 'tp' });
            if (!O.twoside) units.push({ f: ctx.f, s: nd.e, e: nd.e, items: [{ type: 'pagemark', mark: { page: 1 } }], fns: [], sig: 'tp1' });
          }
          continue;
        }
        if (name === 'tableofcontents') {
          flushPara();
          if (env.top) this.sig = [];
          const entries = this.tocEntries();
          // (a chapter of its own in a report, a book and their like, \chapter*{Contents}: a new page)
          if (this.opts.chapters) units.push(this.chapterBreak(ctx.f, nd.s, true));
          this.inToc('toc', nd, this.opts.lang === 'de' ? 'Inhaltsverzeichnis' : 'Contents');
          this.use(JSON.stringify(entries.map((h) => [h.num, h.text, h.level])));
          // (its direction is the text's where it stands: drawn again when a \selectlanguage before it changes)
          this.use('d' + this.dir);
          units.push({ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'toc', entries, chapters: !!this.opts.chapters, dir: this.dirOf() }], fns: [], sig: this.sig.join('\u0001'), volatile: false });
          afterHeading = false;
          continue;
        }
        if (name === 'listoffigures' || name === 'listoftables') {
          // (B9) drawn from the captions of the build before, as TeX prints them from the .lof
          flushPara();
          if (env.top) this.sig = [];
          const kind = name === 'listoffigures' ? 'figure' : 'table', de = this.opts.lang === 'de';
          const entries = ((this.prev && this.prev.captions) || []).filter((c) => c.kind === kind).slice(0, 2000).map((c) => ({ num: c.num, text: c.text, parts: c.parts, level: this.opts.chapters ? 1 : 2 }));
          this.use(JSON.stringify(entries.map((h) => [h.num, h.text])));
          this.use('d' + this.dir);
          const head = kind === 'figure' ? (de ? 'Abbildungsverzeichnis' : 'List of Figures') : (de ? 'Tabellenverzeichnis' : 'List of Tables');
          if (this.opts.chapters) units.push(this.chapterBreak(ctx.f, nd.s, true));
          this.inToc(kind === 'figure' ? 'lof' : 'lot', nd, head);
          units.push({ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'toc', head, lof: kind, entries, chapters: !!this.opts.chapters, dir: this.dirOf() }], fns: [], sig: this.sig.join('\u0001'), volatile: false });
          afterHeading = false;
          continue;
        }
        // (B9) the index (makeindex's, drawn from the entries) and the endnotes, where TeX prints them
        if (name === 'printindex' || name === 'printendnotes' || name === 'theendnotes') {
          flushPara();
          if (env.top) this.sig = [];
          units.push(...(name === 'printindex' ? this.indexUnits(nd, ctx) : this.notesUnits(nd, ctx, name)));
          continue;
        }
        // \ifodd\value{page}\hbox{}\clearpage\fi (and with \else before \hbox): on to an even (an
        // odd) page, a blank one before it where the page it is on is not (src/pagesrc.js BREAKS)
        if (name === 'ifodd' && !paraShows()) {
          const at = (j) => { while (j < nodes.length && nodes[j].t === 'text' && !ctx.src.slice(nodes[j].s, nodes[j].e).trim()) j++; return j; };
          const is = (j, n) => nodes[j] && nodes[j].t === 'cmd' && nodes[j].name === n;
          let j = at(k + 1);
          if (is(j, 'value') && this.argText(ctx, nodes[j].args[0]).trim() === 'page') {
            j = at(j + 1);
            const odd = is(j, 'else');
            if (odd) j = at(j + 1);
            if (is(j, 'hbox') || is(j, 'null')) {
              j = at(j + 1);
              if (is(j, 'clearpage') || is(j, 'newpage')) {
                j = at(j + 1);
                if (is(j, 'fi')) {
                  flushPara();
                  units.push({ f: ctx.f, s: nd.s, e: nodes[j].e, items: [{ type: 'pagebreak', parity: odd ? 'odd' : 'even' }], fns: [], sig: 'par' + (odd ? 'o' : 'e') });
                  k = j;
                  continue;
                }
              }
            }
          }
        }
        if (name === 'newpage' || name === 'clearpage' || name === 'cleardoublepage' || name === 'pagebreak') {
          flushPara();
          // (\cleardoublepage goes on to an odd page in a two sided document; \newpage in two
          // columns ends the column, \clearpage the page)
          units.push({ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'pagebreak', odd: name === 'cleardoublepage', column: name === 'newpage' || name === 'pagebreak' }], fns: [], sig: '' });
          continue;
        }
        // the page's own commands in the text: a column ends, the page's style, its numbers
        if (name === 'columnbreak') {
          flushPara();
          units.push({ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'pagebreak', column: true, only: true }], fns: [], sig: '' });
          continue;
        }
        // (B9) tocdepth set in the body, as people set it before \tableofcontents (review M3)
        if (name === 'setcounter' && this.argText(ctx, nd.args[0]).trim() === 'tocdepth') { const v = parseInt(this.argText(ctx, nd.args[1]), 10); if (Number.isFinite(v)) this.opts.tocdepth = v; }
        // (blindtext's \Blindtext[n][m]: n paragraphs of m times its filler, each English or German one
        // after the first of four starting with the sentence blindtext gives it, counted on through
        // the document)
        if (name === 'Blindtext') {
          flushPara();
          const A2 = (k, d) => Math.max(1, Math.min(50, parseInt(nd.args[k] && nd.args[k].o ? this.argText(ctx, nd.args[k]) : d, 10) || +d));
          const n = A2(0, '5'), m = A2(1, '1'), T = blindOf(this.opts), items = [], c0 = (this.c.blind || 0) + 1;
          // (one block of n paragraphs: they all stand for the one command)
          for (let i = 0; i < n; i++) {
            const c = this.c.blind = (this.c.blind || 0) + 1, pre = T.pre[(c - 1) % 4];
            const text = (pre ? pre + ' ' : '') + Array(m).fill(T.text).join(' ');
            items.push({ type: 'p', inl: [{ k: 'mac', f: ctx.f, s: nd.s, e: nd.e, name, kids: blindWords(text) }], indent: !(i === 0 && afterHeading), ctx: 'p', f: ctx.f, dir: this.dirOf() });
          }
          units.push({ f: ctx.f, s: nd.s, e: nd.e, items, fns: [], sig: 'Bt' + T.lang + c0 + ':' + n + ':' + m });
          afterHeading = false; cont = false;
          continue;
        }
        if (this.opts.cls === 'letter' && (name === 'address' || name === 'signature' || name === 'name') && !paraShows()) { this.meta[name] = { nd, ctx, a: nd.args.find((x) => x && !x.o) || null }; continue; }
        const pageCounter = (name === 'setcounter' || name === 'addtocounter') && this.argText(ctx, nd.args[0]).trim() === 'page';
        if (name === 'thispagestyle' || name === 'pagestyle' || name === 'pagenumbering' || pageCounter) {
          const a = this.argText(ctx, nd.args[pageCounter ? 1 : 0]).trim();
          // (\addtocounter{page}{-1}: the page it is on takes the number less one, and those after)
          const mark = name === 'setcounter' ? { page: parseInt(a, 10) } : name === 'addtocounter' ? { pageAdd: parseInt(a, 10) } : name === 'pagenumbering' ? { numbering: a } : name === 'pagestyle' ? { style: a } : { thisStyle: a };
          // (one inside a paragraph's words is left to TeX: the paragraph stays whole)
          if (paraShows() || (name === 'setcounter' && !Number.isFinite(mark.page)) || (name === 'addtocounter' && !Number.isFinite(mark.pageAdd))) { para.push(nd); continue; }
          flushPara();
          units.push({ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'pagemark', mark }], fns: [], sig: 'pm' + JSON.stringify(mark) });
          continue;
        }
        // (R1) \markboth{left}{right} and \markright{right} by hand: the marks a running head
        // shows (\leftmark, \rightmark), as myheadings asks; one inside a paragraph's words
        // prints nothing there
        if ((name === 'markboth' || name === 'markright') && !paraShows()) {
          flushPara();
          const mark = name === 'markboth' ? { markL: this.argText(ctx, nd.args[0]).slice(0, 300), markR: this.argText(ctx, nd.args[1]).slice(0, 300) } : { markR: this.argText(ctx, nd.args[0]).slice(0, 300) };
          units.push({ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'pagemark', mark }], fns: [], sig: 'pm' + JSON.stringify(mark) });
          continue;
        }
        // \null between two page breaks: an empty page, as TeX gives it
        if (name === 'null' && !paraShows()) {
          let j = k + 1;
          while (j < nodes.length && blank(nodes[j])) j++;
          const nx = nodes[j];
          if (!nx || nx.t === 'par' || (nx.t === 'cmd' && /^(newpage|clearpage|cleardoublepage|pagebreak)$/.test(nx.name))) {
            flushPara();
            units.push({ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'space', pt: 0 }], fns: [], sig: 'null' });
            continue;
          }
        }
        if (name === 'vfill' && !paraShows()) {
          flushPara();
          units.push({ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'space', pt: 0, fill: true }], fns: [], sig: 'fill' });
          continue;
        }
        if (name === 'appendix') { flushPara(); this.appendix = true; if (this.opts.chapters) this.c.chapter = 0; else this.c.section = 0; continue; }
        // a book's front and back matter: chapters there have no number; \mainmatter numbers them
        if (name === 'frontmatter' || name === 'mainmatter' || name === 'backmatter') {
          flushPara(); this.front = name !== 'mainmatter';
          // (each starts a page, an odd one in a two sided book; the front matter is numbered i, ii,
          // and the main matter 1 again, as \pagenumbering does: only the classes that have them)
          if (this.opts.chapters) {
            // (book.cls, memoir and KOMA-Script clear to an odd page for the front and main matter
            // whatever openany or open=any say)
            units.push({ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'pagebreak', odd: name !== 'backmatter' || !!this.opts.openright }], fns: [], sig: 'cb' });
            if (name !== 'backmatter') units.push({ f: ctx.f, s: nd.e, e: nd.e, items: [{ type: 'pagemark', mark: { numbering: name === 'frontmatter' ? 'roman' : 'arabic' } }], fns: [], sig: 'pm' + name });
          }
          // (memoir's \mainmatter numbers down to maxsecnumdepth again, whatever secnumdepth was)
          if (name === 'mainmatter' && this.opts.cls === 'memoir') { this.opts.secnumdepth = this.opts.maxsecnumdepth ?? 2; this.use('mm' + this.opts.secnumdepth); }
          continue;
        }
        if (name === 'bibliography' || name === 'printbibliography') {
          flushPara();
          if (env.top) this.sig = [];
          if (name === 'bibliography') for (const b of this.argText(ctx, nd.args[0]).split(',')) this.bibFiles.push(b.trim());
          if (this.bibChapter(nd, ctx)) units.push(this.chapterBreak(ctx.f, nd.s));
          { const u = this.refsBlock(nd, ctx); units.push(u); this.inToc('bib', nd, u.items[0].head); }
          continue;
        }
        if (name === 'bigskip' || name === 'medskip' || name === 'smallskip' || name === 'vspace') {
          flushPara();
          let h = { bigskip: 12, medskip: 6, smallskip: 3 }[name];
          const arg = name === 'vspace' ? this.argText(ctx, nd.args[0]) : '';
          if (name === 'vspace') { const v = parseLen(arg, this.opts.pt); h = typeof v === 'number' ? v : 0; }
          // (\vspace*{\fill} takes what the page has left: a title page centred, a line at its foot)
          const fill = name === 'vspace' && /\\(?:fill|vfill|stretch)\b/.test(arg);
          units.push({ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'space', pt: h, fill }], fns: [], sig: 'sp' + h + (fill ? 'f' : '') });
          continue;
        }
        if (name === 'item' && env.list) { para.push(nd); continue; }
        if (name === 'caption' && env.float) { para.push(nd); continue; }
        // (pifont's \dingline{n}: a paragraph of its own, the dingbat's leaders between 0.5in at
        // each side: \par\noindent\hspace{0.5in}\Pifill{pzd}{n}\hspace{0.5in}\par)
        if ((name === 'dingline' || name === 'Piline') && nd.args[name === 'Piline' ? 1 : 0] && (name === 'dingline' || this.argText(ctx, nd.args[0]).trim() === 'pzd')) {
          const cn = charNum(this.argText(ctx, nd.args[name === 'Piline' ? 1 : 0])), g = zapf(cn);
          if (Number.isFinite(cn)) {
            flushPara();
            const half = (36.135 / this.opts.pt) + 'em';
            const inl = [this.atom(ctx, { k: 'sp', s: nd.s, e: nd.e, w: half }), this.atom(ctx, { k: 'sp', s: nd.s, e: nd.e, w: 'fill', glyph: g, tile: 14.454 / this.opts.pt }), this.atom(ctx, { k: 'sp', s: nd.s, e: nd.e, w: half })];
            units.push({ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'p', inl, indent: false, ctx: 'p', f: ctx.f, dir: this.dirOf() }], fns: [], sig: 'dl' + g });
            continue;
          }
        }
        if (name === 'hrule' || name === 'hline') {
          flushPara();
          units.push({ f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'rule' }], fns: [], sig: 'hr' });
          continue;
        }
        // \selectlanguage{arabic} before a paragraph's first word: that paragraph and the ones
        // after it run its way. Further on in a line it turns the rest of the line (Builder.inl).
        const dd = this.declDir(nd, ctx);
        if (dd && !paraShows()) this.dir = dd;
        // definitions in the body
        if (nd.def || name === 'newtheorem' || name === 'theoremstyle' || name === 'numberwithin') {
          // already collected; invisible
          para.push(nd);
          continue;
        }
      }
      para.push(nd);
    }
    flushPara();
    this.runIns(units);
    return units;
  }

  // \paragraph and \subparagraph run into the paragraph after them, as TeX sets them (a blank
  // line between them too): the heading is drawn over the start of that paragraph's first line,
  // which keeps its room (render.js); one followed by anything else stands on its own line.
  runIns(units) {
    for (let i = 0; i + 1 < units.length; i++) {
      const u = units[i], h = u.items.length === 1 ? u.items[0] : null;
      if (!h || h.type !== 'h' || !h.runInto || h.runIn) continue;
      // (R2) a float between them: TeX places it elsewhere and runs the heading into the paragraph
      // after it (the page draws the float first: App.layoutPass)
      let j = i + 1;
      while (j < units.length - 1 && units[j].items.length && units[j].items.every((x) => x.type === 'float')) j++;
      const n = units[j], p = n.items[0];
      // (a paragraph of this flow, or one of an environment of declarations alone: a quote, a
      // centring, a theorem or a list starts with \@trivlist, which sets the heading on its own line)
      if (!p || p.type !== 'p' || p.runIn || n.f !== u.f || p.ctx !== 'p' || !n.plain) continue;
      h.runIn = true;
      p.runIn = { num: h.num, text: this.plain(h.inl), level: h.level, look: h.look || null };
      u.sig += '\u0001ri';
      n.sig += '\u0001ri' + h.num + '\u0002' + p.runIn.text + (h.look ? JSON.stringify(h.look) : '');
    }
  }

  // The nodes after position at of the file, at the depth of the environment that holds it,
  // read again with [s, at) blanked: what a \verb or an argument read as it is had swallowed
  readAfter(ctx, s, at) {
    const src = ctx.src, blanked = src.slice(0, s) + src.slice(s, at).replace(/[^\n]/g, ' ') + src.slice(at);
    let ns = parse(blanked, { userSigs: this.userSigs });
    for (;;) {
      const env = ns.find((x) => x.t === 'env' && !x.raw && x.nodes && x.s < at && at < x.e);
      if (!env) break;
      ns = env.nodes;
    }
    return ns.filter((x) => x.s >= at);
  }

  // A LaTeX paragraph: one item that shows the source from the line after the mark to the last
  // character of its nodes, each character mapped to itself, so the box is edited as text. The
  // nodes still go through the builder, and what it makes of them is dropped: counters,
  // labels, headings for the outline and the contents, footnote numbers and words stay as TeX
  // will have them for everything after it.
  texBlock(mark, nodes, ctx, env) {
    const src = ctx.src, is = src.indexOf('\n', mark.s) + 1, end = nodes[nodes.length - 1].e;
    let ie = end;
    while (ie > is && /\s/.test(src[ie - 1])) ie--;
    // (spaces at the end of its last line are its own: the one just typed there stays in the box)
    while (src[ie] === ' ' || src[ie] === '\t') ie++;
    if (env.top) this.sig = [];
    const us = this.flow(nodes, ctx, { ...env, top: false });
    const one = us.length === 1 && us[0].items.length === 1 ? us[0].items[0] : null;
    const last = us.length ? us[us.length - 1].items : [];
    const map = new Array(2 * (ie - is));
    for (let i = 0; i < ie - is; i++) { map[2 * i] = is + i; map[2 * i + 1] = is + i + 1; }
    const text = src.slice(is, ie);
    // where a blank line typed in it stays inside an environment or a group, and does not end it
    const nest = nodes.filter((n) => !n.cut && ((n.t === 'env' && (n.raw || n.e > n.es)) || (n.t === 'group' && src[n.e - 1] === '}'))).map((n) => [n.s, n.e]);
    const item = {
      type: 'tex', f: ctx.f, s: mark.s, e: ie, is, ie, text, nest,
      inl: [{ k: 'seg', f: ctx.f, t: text, map }],
      // what it would be without the mark: one paragraph of text, which a heading or a quote may hold
      para: !!one && one.type === 'p' && (one.ctx || 'p') === 'p' && !one.li && !one.lead && !nodes.some((n) => (n.t === 'env' && !(n.name === 'math' && n.raw)) || (n.t === 'math' && n.display)),
      endsHeading: !!last.length && last[last.length - 1].type === 'h'
    };
    return { f: ctx.f, s: mark.s, e: ie, items: [item], fns: [], sig: 'tex' };
  }

  countWords(inl) {
    for (const x of inl) {
      // (marks and joiners are part of a word: नमस्ते is one word, not three)
      if (x.k === 'seg') { const w = NATIVE_RUNS && x.t.length >= WORDS_MIN ? NATIVE_RUNS.words(x.t) : -1; this.words += w >= 0 ? w : (x.t.match(WORD_RE) || []).length; }
      else if (x.kids) this.countWords(x.kids);
    }
  }

  heading(nd, ctx) {
    const level = SECTIONS[nd.name];
    const titleArg = nd.args[1] || nd.args[0];
    const star = nd.star;
    let num = '';
    const minLevel = this.opts.chapters ? 0 : 1;
    const front = this.front && level === 0 && this.opts.chapters; // \frontmatter's Preface, unnumbered
    // (the look's label may be empty: titlesec's {} prints no number, though the counter steps)
    const look = this.headLook(nd.name);
    const numbered = !star && !front && level <= this.opts.secnumdepth && level >= minLevel && level <= 5 && !(look && look.num === false);
    if (!star && !front && level >= 0) {
      this.stepSection(level);
      if (numbered) num = this.secNum(level);
    }
    // \part: Part I, II, … above its title, where secnumdepth reaches it (a class with chapters
    // numbers its parts down to -1, article down to 0)
    if (level === -1 && !star && this.opts.secnumdepth >= (this.opts.chapters ? -1 : 0)) { this.c.part++; num = roman(this.c.part).toUpperCase(); }
    this.use('h' + num + (this.appendix ? 'A' : ''));
    if (!star && !front) this.lastTarget = { num, kind: { '-1': 'part', 0: 'chapter', 1: 'section', 2: 'subsection', 3: 'subsubsection', 4: 'paragraph', 5: 'subparagraph' }[level] || 'section', name: this.appendix && level === minLevel ? 'appendix' : null };
    const fns = [];
    const inl = titleArg ? this.inl(titleArg.nodes, ctx, fns) : [];
    if (titleArg && !inl.length) inl.push({ k: 'seg', f: ctx.f, t: '​', map: [titleArg.is, titleArg.is], ph: true });
    const text = this.plain(inl);
    // (B9) the contents show a short title where it has one: \section[Short]{Long}
    const sh = nd.args[1] && nd.args[0] && nd.args[0].nodes ? this.inl(nd.args[0].nodes, ctx, []) : null;
    this.headings.push({ level, num, text, parts: this.tocParts(sh || inl), tocText: sh ? this.plain(sh) : text, star, f: ctx.f, s: nd.s, e: nd.e });
    const de = this.opts.lang === 'de';
    // (KOMA-Script prints "1 Title" with no "Chapter" before it unless chapterprefix, and appendixprefix
    // for an appendix, say so)
    const ko = this.opts.koma ? this.opts.komaOpts || '' : null, on = (k) => { let v = false; for (const m of ko.matchAll(new RegExp('\\b' + k + '\\s*(?:=\\s*(\\w+))?\\s*(?=,|$)', 'g'))) v = !m[1] || /^(true|on|yes)$/.test(m[1]); return v; };
    // (the last of the options counts, as \KOMAoptions after the class sets it again; a two line
    // chapter heading has its prefix line too)
    const prefix = ko == null || (this.appendix && /\bappendixprefix\b/.test(ko) ? on('appendixprefix') : on('chapterprefix') || /\bheadings\s*=\s*twolinechapter\b/.test(ko));
    const chapLabel = level === 0 && this.opts.chapters && !front && prefix ? (this.appendix ? (de ? 'Anhang' : 'Appendix') : (de ? 'Kapitel' : 'Chapter')) : level === -1 && num ? (de ? 'Teil' : 'Part') : null;
    // the look the preamble gives this heading (titlesec, KOMA-Script), where it is not LaTeX's own
    if (look) this.use('L' + JSON.stringify(look));
    const it = { type: 'h', level, num, inl, star, f: ctx.f, ctx: 'h', s: nd.s, e: nd.e, chapLabel, dir: this.dirOf() };
    if (look) it.look = look;
    // (titlesec's display shape: the number on a line of its own above the title)
    if (look && look.shape === 'display' && num && !chapLabel) it.numBlock = true;
    // run in where the shape is titlesec's runin, or a \paragraph or \subparagraph that the preamble
    // does not set on a line of its own by \@startsection
    if (look ? look.shape === 'runin' : level >= 4 && (this.opts.secShapes || {})[nd.name] !== 'hang') it.runInto = true;
    return { f: ctx.f, s: nd.s, e: nd.e, items: [it], fns, sig: this.sig ? this.sig.join('\u0001') : '' };
  }

  // a heading's look for the page: { size, bf, it, sc, sf, tt, color (as CSS takes it), align,
  // rule, shape } from the preamble, or null where it is LaTeX's own
  headLook(cmd) {
    const O = this.opts, L = (O.heads && O.heads[cmd]) || (O.koma ? defaultLook(cmd, true) : null);
    if (!L) return null;
    const out = { size: L.size, bf: L.bf, it: L.it, sc: L.sc, sf: L.sf, tt: L.tt, align: L.align, rule: !!L.rule, shape: L.shape, num: L.num !== false };
    if (L.color) out.color = this.named(L.color) || L.color;
    return out;
  }

  tocParts(inl) {
    const out = [];
    const walk = (xs) => {
      for (const x of xs) {
        if (x.k === 'seg') out.push(x.t.replace(/\u200B/g, ''));
        else if (x.k === 'chr') out.push(x.text);
        else if (x.k === 'math') out.push({ m: x.tex });
        else if (x.kids) walk(x.kids);
        else if (x.k === 'fn') continue;
        else if (x.text) out.push(x.text);
      }
    };
    walk(inl);
    return out;
  }

  plain(inl) {
    let s = '';
    for (const x of inl) {
      if (x.k === 'seg') s += x.t.replace(/​/g, '');
      else if (x.k === 'chr') s += x.text;
      else if (x.kids) s += this.plain(x.kids);
      else if (x.k === 'math') s += x.tex;
      else if (x.text) s += x.text;
    }
    return s;
  }

  // the page break before a chapter, which \chapter* gives the contents, the lists and the
  // bibliography too (to an odd page where chapters open on the right)
  chapterBreak(f, at, list = false) {
    // (memoir's contents and lists start with \chapterheadstart, space and no new page: on the page
    // they are on, which they make plain; its bibliography is a \chapter* as the others')
    return { f, s: at, e: at, items: list && this.opts.cls === 'memoir' ? this.chapterStart().slice(1) : this.chapterStart(), fns: [], sig: 'cbp' };
  }
  // (and its first page in the plain style, the number at the foot, as \chapter* sets it)
  chapterStart() {
    return [{ type: 'pagebreak', odd: !!this.opts.openright, chapter: true }, { type: 'pagemark', mark: { thisStyle: 'plain' } }];
  }
  // whether a bibliography is a chapter of its own: in a class with chapters, unless biblatex's
  // heading or KOMA-Script's bibliography=leveldown make it a section
  bibChapter(nd, ctx) {
    const O = this.opts;
    if (!O.chapters) return false;
    if (nd.name === 'printbibliography' && nd.args[0] && /\bheading\s*=\s*(none|sub)/.test(this.argText(ctx, nd.args[0]) || '')) return false;
    if (O.koma && /\bbibliography\s*=\s*leveldown/.test(O.komaOpts || '')) return false;
    return true;
  }

  titleBlock(nd, ctx, units) {
    const m = this.meta;
    if (!m.title && !m.author) return null;
    const fns = [];
    const ranges = [];
    // a \title in a preamble file of its own (\input{preamble}) is not a range of this file; one in
    // the text is the block's only where nothing drawn stands between it and \maketitle (the
    // block's range would hold another's)
    const at = (x) => {
      if (x.ctx.f !== ctx.f) return;
      if (x.body && (!units || x.nd.s > nd.s || units.some((u) => u.f === ctx.f && u.e > x.nd.s))) return;
      ranges.push([x.nd.s, x.nd.e]);
    };
    let title = [], authors = [], date = null, subtitle = null;
    this.thanksMode = true;
    if (m.title && m.title.a) {
      // (R2) the subtitle as a class without \subtitle has it: \title{Main\\[0.5ex]\large Sub}, the
      // words after the line break and the size its own line in the title block
      let nodes = m.title.a.nodes;
      const k = m.subtitle ? -1 : nodes.findIndex((n, i) => n.t === 'cmd' && n.name === '\\' && nodes[i + 1] && nodes[i + 1].t === 'cmd' && /^(large|Large|normalsize|small)$/.test(nodes[i + 1].name));
      if (k > 0) { subtitle = this.inl(nodes.slice(k + 2), m.title.ctx, fns); trimInl(subtitle); nodes = nodes.slice(0, k); }
      title = this.inl(nodes, m.title.ctx, fns); at(m.title);
    }
    if (m.subtitle && m.subtitle.a) { subtitle = this.inl(m.subtitle.a.nodes, m.subtitle.ctx, fns); trimInl(subtitle); at(m.subtitle); }
    if (m.author && m.author.a) {
      const a = m.author.a;
      let cur = [];
      const groups = [cur];
      for (const n of a.nodes) {
        if (n.t === 'cmd' && n.name === 'and') { cur = []; groups.push(cur); } else cur.push(n);
      }
      authors = groups.map((g) => { const r = this.inl(g, m.author.ctx, fns); trimInl(r); return r; });
      at(m.author);
    }
    if (m.date) {
      if (m.date.a) { date = this.inl(m.date.a.nodes, m.date.ctx, fns); trimInl(date); at(m.date); }
    // (TeX's own date where the document sets none: words to edit on the page, src/cmd/styles.js
    // autoDateInput writes them as \date{...} at the first key)
    } else date = [{ k: 'chr', text: today(this.opts.lang), cls: 'ttl-auto' }];
    this.thanksMode = false;
    // (what it draws is part of its signature: a \title away from \maketitle is outside the
    // block's range, and the page kept the drawing of the title as it was before a keystroke)
    for (const x of [m.title, m.subtitle, m.author, m.date]) if (x && x.a) this.use('T' + x.ctx.src.slice(x.a.s, x.a.e));
    const s = Math.min(nd.s, ...ranges.map((r) => r[0]));
    const e = Math.max(nd.e, ...ranges.map((r) => r[1]));
    return { f: ctx.f, s, e, items: [{ type: 'title', title, ...(subtitle && subtitle.length ? { subtitle } : {}), authors, date, f: ctx.f, dir: this.dirOf() }], fns, sig: (this.sig || []).join('\u0001') };
  }

  refsBlock(nd, ctx) {
    // Gather bib entries
    const O = this.opts;
    this.ensureBib();
    const list = this.refList();
    let head = O.cls === 'book' || O.cls === 'report' ? 'Bibliography' : 'References';
    // (B9) its title: biblatex's title= option, or \refname (\bibname) as the document sets it
    if (nd.name === 'printbibliography' && nd.args[0]) {
      const m = /(?:^|,)\s*title\s*=\s*(\{[^{}]{0,300}\}|[^,{}]{0,300})/.exec(this.argText(ctx, nd.args[0]).slice(0, 2000));
      if (m) head = texToPlain(m[1].replace(/^\{|\}$/g, '').trim()) || head;
    } else if (nd.name === 'bibliography') {
      const M = this.textMacros.get(O.chapters ? 'bibname' : 'refname');
      if (M && !M.nargs && M.body) head = texToPlain(M.body) || head;
    }
    this.use('B' + head);
    const entries = list.map((r) => ({ label: r.label, runs: r.runs, f: r.e ? r.e.file : null, s: r.e ? r.e.s : 0, e: r.e ? r.e.e : 0, key: r.key }));
    // (everything the page draws of the list is in its signature, so the page keeps a list whose
    // signature is the same: its runs' italics, and where each entry stands in its .bib, which a
    // click on it opens; it was drawn again, 81 elements measured and placed, at every keystroke)
    this.use(JSON.stringify([O.citeStyle === 'numeric', entries.map((x) => [x.label, x.runs.map((r) => [r.t, r.it ? 1 : 0]), x.f, x.s, x.e, x.key])]));
    return { f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'refs', head, entries, numeric: O.citeStyle === 'numeric' }], fns: [], sig: this.sig.join('\u0001') };
  }

  resolveBib(name) {
    name = name.trim();
    const cands = [name, name + '.bib'];
    for (const c of cands) if (this.files.has(c)) return c;
    for (const [k] of this.files) if (k.endsWith('/' + name) || k.endsWith('/' + name + '.bib')) return k;
    return null;
  }

  ensureBib() {
    if (this.bibLoaded) return;
    this.bibLoaded = true;
    const names = new Set(this.bibFiles);
    // Also scan for \bibliography / \addbibresource anywhere in main source.
    for (const [n, t] of this.files) {
      if (WIDGET_FILE.test(n)) continue;
      const re = /\\(?:bibliography|addbibresource)(?:\[[^\]]*\])?\{([^}]*)\}/g;
      let m;
      while ((m = re.exec(t))) for (const b of m[1].split(',')) names.add(b.trim());
    }
    const asked = new Set();
    for (const b of names) {
      const f = this.resolveBib(b);
      if (!f) continue;
      asked.add(f);
      const ents = parsedBib(f, this.files.get(f), asked);
      for (const [k, v] of ents) if (!this.bibEntries.has(k)) this.bibEntries.set(k, v);
    }
    // (a closed project's, or a file the document no longer reads, is let go)
    for (const k of [...BIB_CACHE.keys()]) if (!asked.has(k)) BIB_CACHE.delete(k);
  }

  refList() {
    // entries cited (pass1 order), formatted
    this.ensureBib();
    const O = this.opts;
    const src = this.prev || this;
    let keys = [...src.cites];
    if (src.nociteAll) for (const k of this.bibEntries.keys()) if (!keys.includes(k)) keys.push(k);
    const out = [];
    if (this.thebib) return this.thebib.list;
    for (const k of keys) {
      const e = this.bibEntries.get(k);
      if (!e) continue;
      out.push({ key: k, e, sortKey: (shortAuthors(e) + ' ' + entryYear(e) + ' ' + texToPlain(e.fields.title || '')).toLowerCase() });
    }
    if (O.sort || O.citeStyle === 'authoryear') out.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    // disambiguate author-year
    const groups = new Map();
    for (const r of out) {
      const g = shortAuthors(r.e) + '|' + entryYear(r.e);
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(r);
    }
    for (const g of groups.values()) if (g.length > 1) g.forEach((r, k) => { r.suffix = alph(k + 1); });
    out.forEach((r, k) => {
      r.num = k + 1;
      r.label = O.citeStyle === 'numeric' ? '[' + (k + 1) + ']' : '';
      // (plain.bst's family as TeX prints it, plainnat among them, which Add New Source writes)
      r.runs = !O.biblatex && Object.prototype.hasOwnProperty.call(PLAIN_BST, O.bibstyle) ? formatPlain(r.e, r.suffix || '', PLAIN_BST[O.bibstyle]) : formatEntry(r.e, r.suffix || '');
    });
    return out;
  }

  citeInfo(key) {
    this.ensureBib();
    if (!this._refIndex) {
      this._refIndex = new Map();
      for (const r of this.refList()) this._refIndex.set(r.key, r);
    }
    const r = this._refIndex.get(key);
    if (r) {
      const e = r.e;
      if (!e) return { author: r.author || key, year: r.year || '', num: r.num, ok: true };
      return { author: shortAuthors(e), year: entryYear(e) + (r.suffix || ''), num: r.num, ok: true };
    }
    const e = this.bibEntries.get(key);
    if (e) return { author: shortAuthors(e), year: entryYear(e), num: '?', ok: true };
    if (this.bibItems && this.bibItems.has(key)) { const b = this.bibItems.get(key); return { author: b.author, year: b.year, num: b.num, ok: true }; }
    return { ok: false };
  }

  // ---- environments ---------------------------------------------------------
  envBlock(nd, ctx, env) {
    const name = nd.name;
    const base = name.replace(/\*$/, '');
    if (name === 'letter' && this.opts.cls === 'letter' && nd.nodes) return this.letterBlock(nd, ctx, env);
    // (a document's own definition wins over what the page knows by that name, a built in default
    // theorem, a proof; one that only sets how its paragraphs look keeps that reading below)
    { const ud0 = this.envDefs.get(name); if (ud0 && !this.thms.has(name) && nd.nodes && !(!ud0.nargs && readEnvBegin(ud0.begin))) { const r = this.userEnv(nd, ctx, env, ud0); if (r) return r; } }
    if (nd.math) {
      const it = this.displayMath(nd, ctx, name);
      return { f: ctx.f, s: nd.s, e: nd.e, items: [it], fns: [] };
    }
    if (nd.raw) {
      const text = ctx.src.slice(nd.be, nd.es).replace(/^\n/, '').replace(/\s+$/, '');
      const verb = /verbatim|lstlisting|minted|Verbatim/.test(name);
      if (name === 'comment') return null;
      return { f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'raw', f: ctx.f, s: nd.s, e: nd.e, is: nd.be, ie: nd.es, text, verb, name }], fns: [] };
    }
    if (name === 'document') return this.flow(nd.nodes, ctx, env);
    const wrap = this.dirEnv(nd, ctx);
    if (wrap) {
      // Its paragraphs are the document's own, each a block as in `document`, running the
      // environment's way (flow's caller puts the direction back at its end). An empty one
      // gets a paragraph to type in.
      if (wrap.dir) this.dir = wrap.dir;
      const us = this.flow(nd.nodes, ctx, env);
      return us.length ? us : { f: ctx.f, s: nd.s, e: nd.e, items: [this.emptyPara(ctx, nd.be, env.cls)], fns: [] };
    }
    if (name === 'subequations') {
      this.c.equation++;
      this.subeq = { base: this.withinPrefix('equation') + this.c.equation, n: 0 };
      const saveT = this.lastTarget;
      this.lastTarget = { num: this.subeq.base, kind: 'equation' };
      const us = this.flow(nd.nodes, ctx, { ...env });
      this.subeq = null;
      this.lastTarget = saveT;
      return us.length ? us : null;
    }
    if (LIST_ENVS.has(name)) return this.listBlock(nd, ctx, env);
    // (R4) a list of the document's own, enumitem's \newlist{todolist}{itemize}{2}: a list of its
    // type, labelled by its own \setlist[todolist]; drawn as an unknown environment, its \item
    // were words on the page
    if (this.listsOf().newlist[name]) return this.listBlock(nd, ctx, env);
    if (name === 'abstract') {
      const items = [{ type: 'h', level: 'abs', num: '', inl: [{ k: 'chr', text: 'Abstract' }], star: true, ctx: 'h', f: ctx.f, dir: this.dirOf() }];
      const fns = [];
      const us = this.flow(nd.nodes, ctx, { ...env, top: false, cls: 'abs', ctxKind: 'p', noIndentFirst: false, ...FLUSH });
      for (const u of us) { items.push(...u.items); fns.push(...u.fns); }
      if (items.length === 1) items.push(this.emptyPara(ctx, nd.be, 'abs'));
      return { f: ctx.f, s: nd.s, e: nd.e, items, fns };
    }
    if (name === 'proof') {
      const fns = [];
      const optArg = nd.args[0];
      const lead = [];
      if (optArg) {
        lead.push({ k: 'sty', st: 'it', kids: this.inl(optArg.nodes, ctx, fns), f: ctx.f, s: optArg.s, e: optArg.e, is: optArg.is, ie: optArg.ie });
        lead.push({ k: 'chr', text: '.', cls: 'it' });
      } else lead.push({ k: 'chr', text: this.opts.lang === 'de' ? 'Beweis.' : 'Proof.', cls: 'it' });
      lead.push({ k: 'chr', text: ' ', cls: 'sp' });
      const us = this.flow(nd.nodes, ctx, { ...env, top: false, cls: (env.cls || '') + ' prf', noIndentFirst: true, ...FLUSH });
      const items = [];
      for (const u of us) { items.push(...u.items); fns.push(...u.fns); }
      const first = items.find((x) => x.type === 'p');
      if (first && items[0] === first) { first.lead = lead; first.indent = true; }
      else items.unshift({ type: 'p', inl: [], lead, indent: true, cls: (env.cls || '') + ' prf', ctx: 'p', f: ctx.f, dir: this.dirOf() });
      const last = items[items.length - 1];
      if (last.type === 'p') last.tail = [{ k: 'chr', text: '□', cls: 'qed' }];
      else if (last.type === 'math') last.qed = true;
      return { f: ctx.f, s: nd.s, e: nd.e, items, fns };
    }
    // (a document's own definition that could not be run, Builder.userEnv: drawn as main draws it, the
    // built in theorem of that name where there is one)
    const thm = this.thms.get(name) || this.thms.get(base) || (DEFAULT_THMS[base] ? { title: DEFAULT_THMS[base], counter: base, style: /definition|assumption|example|remark|notation|condition|problem|exercise|question/.test(base) ? 'definition' : 'plain', auto: true } : null);
    if (thm) return this.theorem(nd, ctx, env, thm, name);
    if (['quote', 'quotation', 'verse'].includes(name)) {
      return this.container(nd, ctx, env, { cls: (env.cls || '') + ' quote', noIndentFirst: name !== 'quotation', ...FLUSH });
    }
    // a center holding a \captionof (B8's picture in line with a caption, caption's package):
    // drawn as TeX prints it, a figure's parts with "Figure 1: …" under them, where it is written
    if (['center', 'flushleft', 'flushright'].includes(name) && !env.inMc) {
      const cap = nd.nodes.find((n) => n.t === 'cmd' && n.name === 'captionof' && n.args[0]);
      if (cap) {
        const k = this.argText(ctx, cap.args[0]).trim();
        if (k === 'figure' || k === 'table') {
          // (center's parts centred: null took the class's float default, the left margin, once
          // that default stopped being centred, and a caption added moved the picture left)
          const r = this.floatBlock(nd, ctx, env, k, name === 'center' ? 'center' : name === 'flushleft' ? 'left' : 'right');
          for (const it of r.items) if (it.type === 'float') { it.placement = 'H'; if (env.depth) it.depth = env.depth; }
          return r;
        }
      }
    }
    if (['center', 'flushleft', 'flushright'].includes(name)) {
      // (\centering and its like set \parindent to 0: no paragraph of it is indented)
      return this.container(nd, ctx, env, { align: { center: 'center', flushleft: 'left', flushright: 'right' }[name], noIndentFirst: true, flushAll: true });
    }
    if (/^(figure|table|wrapfigure|wraptable|SCfigure|SCtable|sidewaysfigure|sidewaystable)$/.test(name) && env.inMc) {
      // TeX sets a float inside multicols and throws it away (multicol's warning: Floats and
      // marginpars not allowed): numbered, not in the PDF. The page says so where it stands.
      this.floatBlock(nd, ctx, env);
      const first = ctx.src.slice(nd.s, Math.min(nd.e, nd.s + 200)).split('\n')[0];
      return { f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'raw', f: ctx.f, s: nd.s, e: nd.e, is: nd.be, ie: nd.es, text: first + (nd.e - nd.s > first.length ? ' …' : ''), verb: false, name: name + ' left out of the PDF: TeX takes no float inside multicols', lost: true }], fns: [] };
    }
    // (B2) the paragraph's settings as environments: setspace's and memoir's line spacing,
    // changepage's adjustwidth (a list: its first paragraph unindented), tcolorbox's shading and
    // frame (its paragraphs unindented, as in a minipage), samepage, babel's hyphenrules
    if (name in SPACING_ENV) {
      const k = SPACING_ENV[name], pt = this.opts.pt;
      const v = k === 1 ? 1 : k === 'h' ? ONEHALF[pt] || 1.25 : k === 'd' ? DOUBLE[pt] || 1.667 : parseFloat(this.argText(ctx, nd.args[0]));
      return this.container(nd, ctx, env, v > 0 && v < 10 ? { spread: v } : {});
    }
    if (name === 'adjustwidth' || name === 'adjustwidth*') {
      const L = (a) => { const t = this.argText(ctx, a).trim(); if (!t) return 0; const v = parseLen(t, this.opts.pt); return typeof v === 'number' ? v : 0; };
      const m = env.mx || [0, 0];
      return this.container(nd, ctx, env, { mx: [m[0] + L(nd.args[0]), m[1] + L(nd.args[1])], noIndentFirst: true, ...FLUSH });
    }
    // (KOMA-Script's addmargin[left]{indent}: the indent at both sides, or left and indent at the right)
    if (name === 'addmargin' || name === 'addmargin*') {
      const L = (a) => { const t = a ? this.argText(ctx, a).trim() : ''; if (!t) return 0; const v = parseLen(t, this.opts.pt); return typeof v === 'number' ? v : 0; };
      const m = env.mx || [0, 0], ind = L(nd.args[1]), left = nd.args[0] && nd.args[0].o ? L(nd.args[0]) : ind;
      return this.container(nd, ctx, env, { mx: [m[0] + left, m[1] + ind], noIndentFirst: true, ...FLUSH });
    }
    if (name === 'tcolorbox') return this.boxEnv(nd, ctx, env);
    if (name === 'samepage') return this.container(nd, ctx, env, { keepLines: true });
    if (name === 'hyphenrules') return this.container(nd, ctx, env, this.argText(ctx, nd.args[0]).trim() === 'nohyphenation' ? { nohy: true } : {});
    // (R1) lineno numbers none of its lines, and counts none (src/layout.js eachLine)
    if (name === 'nolinenumbers') { const r = this.container(nd, ctx, env, {}); for (const it of r.items) it.noLn = true; return r; }
    if (/^(figure|table|wrapfigure|wraptable|SCfigure|SCtable|sidewaysfigure|sidewaystable)\*?$/.test(name)) return this.floatBlock(nd, ctx, env);
    // (R4) a float of the document's own (newfloat, float): numbered and captioned under its name
    { const F = this.opts.refs && this.opts.refs.floats, k = name.replace(/\*$/, ''); if (F && Object.prototype.hasOwnProperty.call(F, k)) return this.floatBlock(nd, ctx, env, k); }
    if (/^(tabular|tabularx|tabular\*|tabulary|longtable|array)$/.test(name)) {
      const t = this.tabular(nd, ctx);
      return { f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'float', kind: 'inline', parts: [t], f: ctx.f }], fns: t.fns || [] };
    }
    if (name === 'thebibliography') {
      const u = this.theBib(nd, ctx);
      // (\chapter*{Bibliography} in a report or a book: a page of its own)
      if (u && this.bibChapter(nd, ctx)) u.items.unshift(...this.chapterStart());
      return u;
    }
    if (name === 'tabbing' && !nd.raw && nd.nodes) return this.tabbing(nd, ctx, env);
    if (/^multicols\*?$/.test(name) && !nd.raw && nd.nodes) {
      // multicols: its paragraphs set in columns on the page (src/layout.js), balanced unless
      // starred. Each is a block of its own, as the document's are, so that typing in one draws
      // that one again and not the whole environment.
      const n = Math.max(1, Math.min(10, parseInt(this.argText(ctx, nd.args && nd.args[0]), 10) || 2));
      const ord = (this.mcCount.get(ctx.f) || 0) + 1;
      this.mcCount.set(ctx.f, ord);
      const mc = { n, key: ctx.f + ':mc' + ord, star: name.endsWith('*') };
      // (its optional argument, \begin{multicols}{2}[\section{...}], is set across, before them)
      const pre = nd.args && nd.args[1] && nd.args[1].nodes ? this.flow(nd.args[1].nodes, ctx, env) : [];
      const us = this.flow(nd.nodes, ctx, { ...env, inMc: true });
      const list = us.length ? us : [{ f: ctx.f, s: nd.s, e: nd.e, items: [this.emptyPara(ctx, nd.be, env.cls)], fns: [] }];
      for (const u of list) {
        for (const it of u.items) if (!it.mc) it.mc = mc;
        u.sig = (u.sig || '') + '\u0001mc' + n + ':' + ord + (mc.star ? '*' : '');
      }
      return [...pre, ...list];
    }
    if (name === 'landscape' && !nd.raw && nd.nodes && !env.inMc && !env.land) {
      // (R1) lscape's and pdflscape's landscape: its paragraphs on pages of their own, turned
      // (src/layout.js), each a block of its own as multicols' are
      const ord = (this.lsCount.get(ctx.f) || 0) + 1;
      this.lsCount.set(ctx.f, ord);
      const key = ctx.f + ':ls' + ord;
      const us = this.flow(nd.nodes, ctx, { ...env, land: key });
      const list = us.length ? us : [{ f: ctx.f, s: nd.s, e: nd.e, items: [this.emptyPara(ctx, nd.be, env.cls)], fns: [] }];
      for (const u of list) {
        for (const it of u.items) if (!it.land) it.land = key;
        u.sig = (u.sig || '') + '\u0001ls' + ord;
      }
      return list;
    }
    if (/^(small|footnotesize|scriptsize|large|Large|minipage|landscape|appendices|otherlanguage\*?|titlepage|titlingpage|multicols\*?|adjustbox|threeparttable|tablenotes|acknowledgments|acknowledgements|Form)$/.test(name)) {
      const ex = /^(small|footnotesize|scriptsize|large|Large)$/.test(name) ? { cls: (env.cls || '') + ' z-' + name } : name === 'minipage' ? { ...FLUSH, flushAll: true } : {};
      if (name === 'appendices') { this.appendix = true; if (this.opts.chapters) this.c.chapter = 0; else this.c.section = 0; }
      if (name === 'acknowledgments' || name === 'acknowledgements') {
        const r = this.container(nd, ctx, env, {});
        // the heading is spelt as the environment is: a thesis in British English says Acknowledgements
        if (r) r.items.unshift({ type: 'h', level: 3, num: '', inl: [{ k: 'chr', text: name === 'acknowledgements' ? 'Acknowledgements' : 'Acknowledgments' }], star: true, ctx: 'h', f: ctx.f, dir: this.dirOf() });
        return r;
      }
      const wasBox = this.box;
      if (name === 'minipage') this.box = this.boxIn(ctx, nd.args.filter((x) => x && !x.o).pop());
      let r;
      try { r = this.container(nd, ctx, env, ex); } finally { this.box = wasBox; }
      // (R3) a cover page (titlepage, Insert › Cover Page): a page of its own with no number, as
      // the classes' titlepage sets it; the text after it starts on page 1 in a one sided document
      if ((name === 'titlepage' || name === 'titlingpage') && r && env.top) {
        r.items.unshift({ type: 'pagebreak', column: false }, { type: 'pagemark', mark: { thisStyle: 'empty' } }, { type: 'pagemark', mark: { page: 1 } });
        // (memoir's titlingpage: the text after it on a right hand page, numbered 1 either way)
        const memoir = name === 'titlingpage';
        r.items.push({ type: 'pagebreak', column: false, odd: memoir && !!this.opts.twoside });
        if (!this.opts.twoside || memoir) r.items.push({ type: 'pagemark', mark: { page: 1 } });
      }
      // (a multicols read raw, or nested where a block cannot be cut: one block in columns)
      if (/^multicols\*?$/.test(name) && r) {
        const n = Math.max(1, Math.min(10, parseInt(this.argText(ctx, nd.args && nd.args[0]), 10) || 2));
        for (const it of r.items) if (!it.mc) it.mc = { n, key: ctx.f + ':' + nd.s, star: name.endsWith('*') };
      }
      return r;
    }
    // An environment of the document's own that only formats its paragraphs (a paragraph style:
    // \newenvironment{note}{\par\itshape\color{accent}}{\par}): its paragraphs in that look
    const ud = this.envDefs.get(name), F = ud && !ud.nargs ? readEnvBegin(ud.begin) : null;
    if (F) {
      const r = this.container(nd, ctx, env, { align: F.align || env.align || null, noIndentFirst: false });
      const look = { size: F.size || null, bf: !!F.bf, it: !!F.it, sc: !!F.sc, sf: !!F.sf, tt: !!F.tt, color: F.color ? this.named(F.color) || F.color : null };
      this.use('E' + JSON.stringify(look));
      if (r) for (const it of r.items) if (it.type === 'p') it.look = look;
      if (r) { r.plain = true; return r; }
    }
    // An environment of the document's own whose opening prints words (a heading "Example 1:", an
    // \item[label] of a list it opens): those words drawn before its text, its counter stepped
    // Unknown environment: render content with a small tag.
    const r = this.container(nd, ctx, env, { cls: (env.cls || '') + ' unk' });
    if (r && r.items.length) r.items[0].envTag = name;
    else return { f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'raw', f: ctx.f, s: nd.s, e: nd.e, is: nd.be, ie: nd.es, text: '\\begin{' + name + '}', verb: false, name }], fns: [] };
    return r;
  }

  // An environment of the document's own, run as TeX runs it: its opening, its text and its closing
  // read as one text, the definition's arguments put in (#1 the optional argument given or its
  // default, #2 on the groups the body starts with, which then are no part of the body), and drawn by
  // the same reader as the document's text: a list it opens holds the body's items, a theorem it
  // opens heads them, a heading, a colour, a box, a date in it are drawn as anywhere. The counters
  // it steps are stepped (\stepcounter, \refstepcounter, which a \label inside then names; reset when
  // a \newcounter[parent] parent moved) and printed where \theX, \arabic{X} and the like stand;
  // \ifthenelse with \isempty or \equal takes its branch. What the definition writes is shown, never
  // edited there; the body's words are the file's. null, so the environment is drawn as before, where
  // the definition's own text holds something the page cannot read (an unknown command, a
  // conditional it cannot decide) or prints a bare length.
  userEnv(nd, ctx, env, ud) {
    const active = this.ueActive || (this.ueActive = new Set());
    if (active.has(nd.name) || active.size > 4) return null;
    if (this.envDefAt && this.envDefAt.has(nd.name) && this.envDefAt.get(nd.name).size > 1) return null;
    let B = String(ud.begin || '').slice(0, 4000), E = String(ud.end || '').slice(0, 4000);
    // #1 from the optional argument or its default, #2 on from the groups the body starts with
    const opt = nd.args[0] && nd.args[0].o ? nd.args[0] : null;
    const dflt = opt ? null : this.envDefault(nd.name);
    const argv = [opt ? { text: ctx.src.slice(opt.is, opt.ie), at: opt.is } : { text: dflt || '', at: -1 }];
    const nodes = nd.nodes;
    let k0 = 0, bodyAt = nd.be;
    for (let a = opt || dflt != null ? 1 : 0; a < (ud.nargs || 0); a++) {
      while (k0 < nodes.length && (nodes[k0].t === 'comment' || (nodes[k0].t === 'text' && !ctx.src.slice(nodes[k0].s, nodes[k0].e).trim()))) k0++;
      const g = nodes[k0];
      if (!g || g.t !== 'group') return null;
      argv[a] = { text: ctx.src.slice(g.s + 1, g.e - 1), at: g.s + 1 };
      bodyAt = g.e;
      k0++;
    }
    for (let a = 0; a < (ud.nargs || 0); a++) if (!argv[a]) argv[a] = { text: '', at: -1 };
    // (\ifthenelse{\isempty{#n}}{A}{B} and {\equal{#n}{text}}: decided by what the argument is)
    const brace = (t, k) => { if (t[k] !== '{') return -1; let d = 0; for (let q = k; q < t.length; q++) { if (t[q] === '\\') { q++; continue; } if (t[q] === '{') d++; else if (t[q] === '}' && --d === 0) return q; } return -1; };
    const decide = (t) => {
      for (let guard = 0; guard < 20; guard++) {
        const m = /\\ifthenelse\s*/.exec(t);
        if (!m) return t;
        const c0 = m.index + m[0].length, c1 = brace(t, c0);
        if (c1 < 0) return null;
        const cond = t.slice(c0 + 1, c1).trim(), a0 = c1 + 1 + (/^\s*/.exec(t.slice(c1 + 1))[0].length), a1 = brace(t, a0);
        if (a1 < 0) return null;
        const b0 = a1 + 1 + (/^\s*/.exec(t.slice(a1 + 1))[0].length), b1 = brace(t, b0);
        if (b1 < 0) return null;
        const arg = (x) => { const q = /^#(\d)$/.exec(x.trim()); return q ? (argv[+q[1] - 1] || { text: '' }).text : x; };
        let v;
        let q = /^\\isempty\s*\{([^{}]*)\}$/.exec(cond);
        if (q) v = !arg(q[1]).trim();
        else if ((q = /^\\equal\s*\{([^{}]*)\}\s*\{([^{}]*)\}$/.exec(cond))) v = arg(q[1]).trim() === arg(q[2]).trim();
        else return null;
        t = t.slice(0, m.index) + (v ? t.slice(a0 + 1, a1) : t.slice(b0 + 1, b1)) + t.slice(b1 + 1);
      }
      return null;
    };
    B = decide(B); E = decide(E);
    if (B == null || E == null) return null;
    // the counters it steps, and their numbers where the opening prints them
    const stepped = [], par0 = { section: 1, chapter: 0, subsection: 2, subsubsection: 3 };
    for (const m of B.matchAll(/\\(ref)?stepcounter\s*\{([^{}]{1,40})\}/g)) {
      const name = m[2].trim(), k = 'u:' + name, parent = (this.ucParent || {})[name];
      if (parent) {
        const pv = Object.prototype.hasOwnProperty.call(par0, parent) ? this.secNum(par0[parent]) : String(this.c['u:' + parent] || 0);
        if (this.c[k + '@'] !== pv) { this.c[k] = 0; this.c[k + '@'] = pv; }
      }
      this.c[k] = (this.c[k] || 0) + 1;
      stepped.push({ name, ref: !!m[1], n: this.c[k] });
    }
    const num = (t) => t.replace(/\\the([A-Za-z@]{1,40})/g, (all, name) => { if (this.c['u:' + name] == null) return all; const M = this.textMacros.get('the' + name); return M && !M.nargs ? M.body : '\\arabic{' + name + '}'; })
      .replace(/\\(arabic|roman|Roman|alph|Alph)\s*\{([^{}]{1,40})\}/g, (all, st, name) => (this.c['u:' + name.trim()] == null ? all : this.counterText(this.c['u:' + name.trim()] || 0, st)));
    B = num(B); E = num(E);
    // one text: the opening (its arguments put in), the body as the file has it, the closing
    const src = [], pm = [];
    const put = (t) => {
      for (let k = 0; k < t.length && src.length < 200000; k++) {
        if (t[k] === '#' && /\d/.test(t[k + 1] || '')) {
          const a = argv[+t[k + 1] - 1];
          if (a) for (let j = 0; j < a.text.length; j++) { src.push(a.text[j]); pm.push(a.at < 0 ? -1 : ctx.pm ? ctx.pm[a.at + j] : a.at + j); }
          k++;
          continue;
        }
        src.push(t[k]); pm.push(-1);
      }
    };
    put(B); src.push('\n'); pm.push(-1);
    const bs = src.length;
    for (let p = bodyAt; p < nd.es && src.length < 400000; p++) { src.push(ctx.src[p]); pm.push(ctx.pm ? ctx.pm[p] : p); }
    const be = src.length;
    src.push('\n'); pm.push(-1);
    put(E);
    pm.push(-1);
    const text = src.join(''), sub = { f: ctx.f, src: text, pm: Int32Array.from(pm), userEnv: true };
    let parsed;
    try { parsed = parse(text, { userSigs: this.userSigs }); } catch (e) { return null; }
    const saveT = this.lastTarget, last = stepped.filter((x) => x.ref).pop();
    if (last) this.lastTarget = { num: String(last.n), kind: last.name };
    const warns = this.warn.length;
    active.add(nd.name);
    let us;
    try { us = this.flow(parsed, sub, { ...env, top: false }); } finally { active.delete(nd.name); this.lastTarget = saveT; }
    const items = [], fns = [];
    for (const u of us) { items.push(...u.items); fns.push(...u.fns); }
    // (the definition's own text read safely: no unknown command, source box or bare length from it)
    const fromDef = (x) => x == null || x < 0;
    let unsafe = false;
    const look = (v) => {
      if (unsafe || !v || typeof v !== 'object') return;
      if (Array.isArray(v)) { for (const x of v) look(x); return; }
      if ((v.k === 'chip' && v.ro && !v.plain) || (v.type === 'raw' && fromDef(v.s))) { unsafe = true; return; }
      // (an environment the page does not know, opened by the definition: shown with its tag)
      if (v.envTag && new RegExp('\\\\begin\\s*\\{' + String(v.envTag).replace(/[^A-Za-z0-9@*]/g, '').replace(/\*/g, '\\*') + '\\}').test(B + E)) { unsafe = true; return; }
      if (v.k === 'chr' && /^\s*[-\d.]+\s*(pt|cm|mm|em|ex|in|bp)\s*$/.test(v.text || '')) { unsafe = true; return; }
      for (const k in v) if (k !== 'map' && v[k] && typeof v[k] === 'object') look(v[k]);
    };
    look(items);
    if (unsafe) { this.warn.length = warns; return null; }
    // (what the readers wrote as places in the text they read, not through its map: a list item's
    // places (the list commands work on a list written in the file, not one a definition opens), the
    // caret's places in empty paragraphs and cells, a table's: the file's places, or none)
    const at = (x) => (typeof x === 'number' && x >= 0 && x < sub.pm.length ? sub.pm[x] : -1);
    const fix = (v, depth) => {
      if (!v || typeof v !== 'object' || depth > 40) return;
      if (Array.isArray(v)) { for (let k = 0; k < v.length; k++) { const x = v[k]; if (x && x.k === 'seg' && x.ph && Array.isArray(x.map)) { const m = x.map.map(at); if (m.some((y) => y < 0)) v[k] = { k: 'chr', text: '' }; else x.map = m; } else fix(x, depth + 1); } return; }
      if (v.li) delete v.li;
      if (v.type === 'tabular') { const a = at(v.s), b = at(v.e - 1); if (a >= 0 && b >= 0) { v.s = a; v.e = b + 1; } else { v.s = null; v.e = null; } }
      for (const k in v) if (k !== 'map' && v[k] && typeof v[k] === 'object') fix(v[k], depth + 1);
    };
    fix(items, 0);
    // (a run in heading, \paragraph{Proof:}: its words in bold at the start of the paragraph after
    // it, as TeX runs it in, once; the page's own drawing of run in headings over their paragraph
    // takes a block of their own each)
    for (let k = items.length - 2; k >= 0; k--) {
      const h = items[k], p = items[k + 1];
      if (h.type !== 'h' || h.runIn !== true || !p || p.type !== 'p' || !p.runIn) continue;
      p.lead = [{ k: 'chr', text: (p.runIn.num ? p.runIn.num + ' ' : '') + p.runIn.text, cls: 'bf' }, { k: 'chr', text: '\u2003', cls: 'sp' }, ...(p.lead || [])];
      delete p.runIn;
      p.indent = false;
      items.splice(k, 1);
    }
    this.use('ue' + JSON.stringify(stepped) + B + '\u0001' + E);
    if (!items.length) items.push(this.emptyPara(ctx, nd.be, env.cls));
    return { f: ctx.f, s: nd.s, e: nd.e, items, fns };
  }
  // a \newenvironment's optional argument's default, \newenvironment{name}[n][default], read from the
  // project's files where it is defined (the parser keeps no default for an environment)
  envDefault(name) {
    const C = this.envDflts || (this.envDflts = new Map());
    if (C.has(name)) return C.get(name);
    const re = new RegExp('\\\\(?:re)?newenvironment\\*?\\s*\\{\\s*' + name.replace(/[^A-Za-z0-9@*]/g, '').replace(/\*/g, '\\*') + '\\s*\\}\\s*\\[\\s*\\d\\s*\\]\\s*\\[([^\\]]{0,200})\\]');
    let v = null;
    for (const t of this.files.values()) { if (typeof t !== 'string') continue; const m = re.exec(t.slice(0, 400000)); if (m) { v = m[1]; break; } }
    C.set(name, v);
    return v;
  }

  // (R1) tabbing: each line a paragraph of the page, its fields at the stops (src/layout.js
  // tabStops). \\ ends a line, \kill one that only sets stops (drawn as nothing), \= sets a stop
  // where the line has got to, \> goes to the next; a field's leading spaces are TeX's to drop.
  // The environment is a list to TeX: its topsep above and below it.
  tabbing(nd, ctx, env) {
    const ord = (this.tbCount.get(ctx.f) || 0) + 1;
    this.tbCount.set(ctx.f, ord);
    const key = ctx.f + ':tb' + ord, fns = [];
    // (the parser reads \= as the macron accent, which takes what follows as its letter: here it
    // sets a stop, so the environment's text alone is read again with each \= as \>, a control
    // symbol of the same length taking nothing, its place told apart by the source, and the
    // offsets moved to the file's; the same reading in a full build and an incremental one)
    let nodes = nd.nodes;
    const body = ctx.src.slice(nd.be, nd.es);
    if (body.indexOf('\\=') >= 0) {
      const r = parse(body.replace(/(?<!\\)((?:\\\\)*)\\=/g, '$1\\>'), { userSigs: this.userSigs });
      const ns = Array.isArray(r) ? r : (r && r.nodes) || null;
      if (ns) { shiftNodes(ns, nd.be); nodes = ns; }
    }
    const isSet = (n) => ctx.src[n.s] === '\\' && ctx.src[n.s + 1] === '=';
    const lines = [];
    let cur = { cells: [[]], sets: false, kill: false, s: nd.be };
    let margin = 0;
    const end = (n, kill) => { cur.kill = !!kill; cur.e = n.s; lines.push(cur); cur = { cells: [[]], sets: false, kill: false, s: n.e, margin }; };
    cur.margin = 0;
    for (const n of nodes) {
      if (n.t === 'cmd' && n.name === '\\') { end(n); continue; }
      if (n.t === 'cmd' && n.name === 'kill') { end(n, true); continue; }
      if (n.t === 'cmd' && (n.name === '=' || n.name === '>')) { if (n.name === '=' || isSet(n)) cur.sets = true; cur.cells.push([]); continue; }
      // (\+ and \- move the left margin to the next stop and back for the lines after, \< this
      // line's back by one: its first field starts at that stop)
      // (the parser may give these the group after them as an argument, as an accent takes its
      // letter: what it holds is text of the field, kept, a group as a group)
      const keepArgs = () => { for (const a of n.args || []) if (a && a.nodes) { if (ctx.src[a.s] === '{') cur.cells[cur.cells.length - 1].push({ t: 'group', s: a.s, e: a.e, is: a.is, ie: a.ie, nodes: a.nodes }); else cur.cells[cur.cells.length - 1].push(...a.nodes); } };
      if (n.t === 'cmd' && (n.name === '+' || n.name === '-')) { margin = Math.max(0, margin + (n.name === '+' ? 1 : -1)); keepArgs(); continue; }
      if (n.t === 'cmd' && n.name === '<') { cur.back = (cur.back || 0) + 1; keepArgs(); continue; }
      if (n.t === 'cmd' && /^(?:'|`|pushtabs|poptabs)$/.test(n.name)) { keepArgs(); continue; }
      cur.cells[cur.cells.length - 1].push(n);
    }
    cur.e = nd.es;
    if (cur.cells.length > 1 || cur.cells[0].some((n) => !(n.t === 'text' && !ctx.src.slice(n.s, n.e).trim()) && n.t !== 'comment')) lines.push(cur);
    const items = lines.map((L, k) => {
      const inl = L.cells.map((ns) => {
        const kids = this.inl(ns, ctx, fns);
        // (TeX drops the spaces a field starts with)
        const x = kids[0];
        if (x && x.k === 'seg' && !x.ph) { const m = /^[ ]+/.exec(x.t); if (m) { x.t = x.t.slice(m[0].length); x.map = x.map.slice(m[0].length * 2); } }
        return { k: 'sty', st: 'tab', kids, f: ctx.f };
      });
      const it = { type: 'p', inl, indent: false, cls: (env.cls || '') + ' tabl' + (L.kill ? ' tabk' : ''), ctx: 'tab', f: ctx.f, dir: this.dirOf(), tab: key };
      if (L.sets) it.tabSets = true;
      const lm = Math.max(0, (L.margin || 0) - (L.back || 0));
      if (lm) it.tabFrom = lm;
      if (k === 0) it.sbThm = true;
      if (k === lines.length - 1) it.saThm = true;
      return it;
    });
    if (!items.length) items.push(this.emptyPara(ctx, nd.be, env.cls));
    this.use('tb' + lines.length);
    return { f: ctx.f, s: nd.s, e: nd.e, items, fns };
  }

  // (B2) tcolorbox: its paragraphs on its colback, in its frame; first and last carry the box's
  // padding (Rikuy draws the box as its paragraphs' background and borders)
  boxEnv(nd, ctx, env) {
    const kv = {};
    const opt = nd.args[0] ? this.argText(ctx, nd.args[0]) : '';
    // (braces keep a value's commas: colback={rgb,255:red,231;green,84;blue,128})
    for (const part of splitTop(opt.slice(0, 2000))) { const k = part.indexOf('='); const key = (k < 0 ? part : part.slice(0, k)).trim(); if (key) kv[key] = k < 0 ? true : unbrace(part.slice(k + 1).trim()); }
    const rule = kv.boxrule != null ? parseLen(String(kv.boxrule), this.opts.pt) : 1.42;
    const L = (x, d) => { const v = x != null ? parseLen(String(x), this.opts.pt) : null; return typeof v === 'number' ? v : d; };
    const box = { bg: kv.colback ? this.colorText(String(kv.colback)) : '#F2F2F2', fr: kv.colframe ? this.colorText(String(kv.colframe)) : '#404040', rule: typeof rule === 'number' ? rule : 1.42,
      l: L(kv.left, 11.38) + L(kv.boxsep, 2.85), r: L(kv.right, 11.38) + L(kv.boxsep, 2.85), t: L(kv.top, 5.69) + L(kv.boxsep, 2.85), b: L(kv.bottom, 5.69) + L(kv.boxsep, 2.85), sharp: !!kv['sharp corners'] || kv.arc === '0pt' };
    // (B8's Text Box: a share of the line wide, centred, as width= and center set it)
    const w = typeof kv.width === 'string' ? /^([\d.]*)\s*\\(?:linewidth|textwidth|columnwidth)$/.exec(kv.width.trim()) : null;
    const share = w ? (w[1] === '' ? 1 : parseFloat(w[1])) : null;
    if (share > 0 && share < 1) { box.w = share; box.center = kv.center === true; }
    const r = this.container(nd, ctx, env, { box, noIndentFirst: true, ...FLUSH, flushAll: true });
    const ps = r.items.filter((it) => it.type === 'p');
    if (ps.length) { ps[0].boxFirst = true; ps[ps.length - 1].boxLast = true; }
    return r;
  }
  // a colour as tcolorbox's options write it (a name, red!20): the document's own name resolved
  colorText(t) { return this.named(t) || mixColor(t) || t; }

  // (B2) the stretch a spacing declaration sets: \onehalfspacing, \setstretch{1.15}
  spacingOf(name, nd, ctx) {
    const pt = this.opts.pt;
    if (name === 'onehalfspacing' || name === 'OnehalfSpacing') return ONEHALF[pt] || 1.25;
    if (name === 'doublespacing' || name === 'DoubleSpacing') return DOUBLE[pt] || 1.667;
    if (name === 'singlespacing' || name === 'SingleSpacing') return 1;
    const v = parseFloat(this.argText(ctx, nd.args[0]));
    return v > 0 && v < 10 ? v : null;
  }

  emptyPara(ctx, pos, cls) {
    return { type: 'p', inl: [{ k: 'seg', f: ctx.f, t: '​', map: [pos, pos], ph: true }], indent: false, cls: cls || '', ctx: 'p', f: ctx.f, dir: this.dirOf() };
  }

  // the font switches fontspec's \newfontfamily, \newfontface and their like define in the
  // preamble, with the page's look for each font (read once): { name: look }
  fontFamilies() {
    if (this.fontFams) return this.fontFams;
    this.fontFams = new Map();
    const t = (this.files && this.project && this.files.get(this.project.main)) || '', end = this.docBody ? this.docBody.at : Math.min(t.length, 200000);
    // (read from the preamble alone: the next keystroke's incremental build takes the map as it is)
    this.fontFamsPre = !!this.docBody;
    const re = /\\(?:re)?(?:new|set|provide)fontfamily\s*\{?\s*\\([A-Za-z@]+)\s*\}?\s*(?:\[[^\]]*\]\s*)?\{([^{}]*)\}|\\newfontface\s*\{?\s*\\([A-Za-z@]+)\s*\}?\s*(?:\[[^\]]*\]\s*)?\{([^{}]*)\}/g;
    for (const m of t.slice(0, end).replace(/(^|[^\\])%.*$/gm, '$1').matchAll(re)) this.fontFams.set(m[1] || m[3], fontLook(m[2] || m[4]));
    return this.fontFams;
  }
  // beamer numbers its captions only with \setbeamertemplate{caption}[numbered] (read once)
  beamerNumbered() {
    if (this.beamerNum == null) { const t = (this.files && this.project && this.files.get(this.project.main)) || ''; this.beamerNum = /\\setbeamertemplate\s*\{caption\}\s*\[numbered\]/.test(t.slice(0, 200000)); }
    return this.beamerNum;
  }
  // The box a picture now stands in, with the width argument of one more: { share } of the line
  // or { pt }, nested boxes multiplied; null where it is the line
  boxIn(ctx, a) {
    const t = a ? this.argText(ctx, a).trim() : '';
    const m = /^([\d.]*)\s*\\(linewidth|textwidth|columnwidth|hsize)$/.exec(t), u = /^([\d.]+)\s*(cm|mm|in|pt|bp|em)$/.exec(t);
    const cur = this.box;
    if (m) { const f = m[1] === '' ? 1 : parseFloat(m[1]); if (!Number.isFinite(f)) return cur; return cur && cur.pt ? { pt: cur.pt * f } : { share: (cur ? cur.share : 1) * f }; }
    if (u) return { pt: parseFloat(u[1]) * { cm: 28.4528, mm: 2.84528, in: 72.27, pt: 1, bp: 72.27 / 72, em: 10 }[u[2]] };
    return cur;
  }

  container(nd, ctx, env, ex) {
    const us = this.flow(nd.nodes, ctx, { ...env, top: false, ...ex });
    const items = [], fns = [];
    for (const u of us) { items.push(...u.items); fns.push(...u.fns); }
    if (!items.length) items.push(this.emptyPara(ctx, nd.be, ex.cls));
    return { f: ctx.f, s: nd.s, e: nd.e, items, fns };
  }

  theorem(nd, ctx, env, thm, name) {
    let num = '';
    if (thm.counter) {
      const cnt = thm.counter;
      const n = (this.thmc.get(cnt) || 0) + 1;
      this.thmc.set(cnt, n);
      const w = this.within[cnt] || (this.thms.get(cnt) && this.within[cnt]);
      num = (w ? this.withinPrefix(cnt) : '') + n;
    }
    this.use('t' + name + num);
    const saveT = this.lastTarget;
    this.lastTarget = { num, kind: name.replace(/\*$/, ''), name: thm.title };
    const fns = [];
    const lead = [{ k: 'chr', text: thm.title + (num ? ' ' + num : ''), cls: thm.style === 'remark' ? 'it' : 'bf' }];
    const opt = nd.args[0];
    // (LaTeX's own \newtheorem heads "Theorem 1 (Name)" in bold, with no full stop, and so does
    // ntheorem's plain style; amsthm's add one and set the name upright, in the head's weight elsewhere)
    // (the stop is left out only where LaTeX's own \newtheorem sets the head: a standard class with
    // neither amsthm (the document's, a project .sty's or the class's own) nor a class that sets its
    // theorems itself, acmart's, llncs's and the like keeping their stop)
    // (a built in theorem the document never declared, drawn for an environment the page could not
    // run, keeps the head main draws)
    const ams = !!this.opts.amsthm || !!thm.auto || !/^(article|report|book|extarticle|extreport|extbook|scrartcl|scrreprt|scrbook|memoir)$/.test(this.opts.cls);
    if (opt) {
      const st = !ams ? 'bf' : thm.style === 'plain' ? 'up' : '';
      lead.push({ k: 'chr', text: ' (', cls: st });
      lead.push({ k: 'sty', st, kids: this.inl(opt.nodes, ctx, fns), f: ctx.f, s: opt.s, e: opt.e, is: opt.is, ie: opt.ie });
      lead.push({ k: 'chr', text: ')', cls: st });
    }
    if (ams) lead.push({ k: 'chr', text: '.', cls: thm.style === 'remark' ? 'it' : 'bf' });
    lead.push({ k: 'chr', text: ' ', cls: 'sp' });
    const style = thm.style === 'definition' ? 'thm-def' : thm.style === 'remark' ? 'thm-rem' : 'thm-plain';
    const us = this.flow(nd.nodes, ctx, { ...env, top: false, cls: (env.cls || '') + ' thm ' + style, noIndentFirst: true, ...FLUSH });
    const items = [];
    for (const u of us) { items.push(...u.items); fns.push(...u.fns); }
    const first = items[0];
    // (a list right after the head: TeX sets the head, then the list's first label and words on its
    // line, with amsthm too (\@donoparitem): src/render.js draws them so for a number or a bullet.
    // A description's term or labels of lists nested there: the head a line of its own, the words
    // in TeX's order still)
    if (first && first.type === 'p' && (!first.label || (first.ctx === 'li' && first.labelKind !== 'desc' && !first.outer))) { first.lead = lead; first.indent = false; first.thmFirst = true; }
    else {
      let php = nd.be;
      if (ctx.src[php] === '\n') php++;
      items.unshift({ type: 'p', inl: items.length ? [] : [{ k: 'seg', f: ctx.f, t: '\u200B', map: [php, php], ph: true }], lead, indent: false, cls: (env.cls || '') + ' thm ' + style, ctx: 'p', f: ctx.f, thmFirst: true, dir: this.dirOf() });
    }
    items[0].sbThm = true;
    items[items.length - 1].saThm = true;
    this.lastTarget = saveT;
    return { f: ctx.f, s: nd.s, e: nd.e, items, fns };
  }

  // the preamble's list set up (src/lists.js listSetup), read once
  listsOf() {
    if (this.listCfg) return this.listCfg;
    const cfg = this.listCfg = this.docBody ? listSetup(this.mainCtx.src, this.docBody.at) : listSetup('');
    // (lists of the document's own declared in a .sty or .cls of the project count too, and the list
    // commands edit them as lists: src/lists.js setNewLists)
    for (const [n, t] of this.files || []) {
      if (typeof t !== 'string' || !/\.(sty|cls)$/.test(n) || !/\\newlist/.test(t)) continue;
      const x = listSetup(t, t.length);
      for (const k of Object.keys(x.newlist)) if (!cfg.newlist[k]) { cfg.newlist[k] = x.newlist[k]; cfg.newlistDepth[k] = x.newlistDepth[k]; }
    }
    setNewLists(cfg.newlist, cfg.newlistDepth);
    return cfg;
  }

  listBlock(nd, ctx, env) {
    const name = this.listsOf().newlist[nd.name] || nd.name.replace(/\*$/, '');
    const depth = (env.listDepth || 0) + 1;
    // (pifont's lists: dinglist's and Pilist's items each labelled by the dingbat, dingautolist's
    // and Piautolist's numbered by the dingbats from the one given on, \ref giving the dingbat)
    const pi = /^(ding|Pi)(auto)?list$/.exec(nd.name);
    const piFont = pi && pi[1] === 'Pi' ? this.argText(ctx, nd.args[0]).trim() : 'pzd';
    const piN = pi ? charNum(this.argText(ctx, nd.args[pi[1] === 'Pi' ? 1 : 0])) : NaN;
    const piGlyph = (k) => (piFont === 'pzd' ? zapf(piN + k) : '•');
    const kind = pi ? (pi[2] ? 'enum' : 'item') : /enum/.test(name) ? 'enum' : name === 'description' ? 'desc' : 'item';
    // (LaTeX's own \begin{list}{label}{settings} and trivlist: an item's label its [..] or the list's
    // label, none in a trivlist)
    const own = nd.name === 'list' || nd.name === 'trivlist';
    const ownLabel = nd.name === 'list' && nd.args[0] && !nd.args[0].o ? texToPlain(this.argText(ctx, nd.args[0])).trim() : '';
    // (a list of enumitem's \newlist counts its own depth, \enitdp@<name>: the standard lists' depths
    // are not stepped by it, nor its by them: review B6)
    const ownList = this.listsOf().newlist[nd.name] ? nd.name : null;
    const level = ownList ? ((env.newDepth || {})[ownList] || 0) + 1 : kind === 'enum' ? (env.enumDepth || 0) + 1 : (env.itemDepth || 0) + 1;
    // split by \item
    const items = [], pre = [];
    let cur = null;
    for (const n of nd.nodes) {
      if (n.t === 'cmd' && n.name === 'item') { cur = { cmd: n, nodes: [] }; items.push(cur); }
      else if (cur) cur.nodes.push(n);
      else pre.push(n);
    }
    // beamer's overlay specification (\item<2->, \item<+->[label]) says on which slides an item
    // shows: the page draws every item and leaves it out of the text, its source untouched
    if (this.opts.cls === 'beamer') {
      for (const it of items) {
        const n = it.nodes[0];
        const m = n && n.t === 'text' ? /^<[^<>\n]{1,60}>[ \t]*/.exec(ctx.src.slice(n.s, n.e)) : null;
        if (!m) continue;
        if (n.s + m[0].length < n.e) it.nodes[0] = { ...n, s: n.s + m[0].length }; else it.nodes.shift();
        // \item<+->[a)]: the parser reads \item's [label] only right after its name, so after an
        // overlay it stayed text, drawn as "[a)] Lab" beside a bullet (review N2): made the item's
        // optional argument here, as the parser makes it
        const arg = it.cmd.args[0] ? null : bracketArg(it.nodes, ctx.src);
        if (arg) it.cmd = { ...it.cmd, e: arg.e, args: [arg] };
      }
    }
    // What labels and numbers it, as TeX reads it (src/lists.js, which the list commands share):
    // its options (enumitem's label=, start=, resume, nosep; the enumerate package's "(a)"), its
    // own set up (\def\labelenumi, \setcounter{enumi}, \setlength{\itemsep}), the preamble's
    // \setlist and \renewcommand of \labelitemi or \theenumi, LaTeX's own by level
    const cfg = this.listsOf();
    const a0 = nd.args[0];
    const L = { name: nd.name, kind, s: nd.s, e: nd.e, be: nd.be, es: nd.es, opt: a0 && a0.o !== false ? { s: a0.s, e: a0.e, is: a0.is, ie: a0.ie } : null, setupE: items.length ? items[0].cmd.s : nd.es };
    let F = kind === 'desc' ? null : formatOf(ctx.src, L, cfg, { level, depth });
    const vals = env.enumVals || [], thes = env.enumThe || [];
    let count = 0;
    // enumitem's resume, as TeX keeps it: the count of the numbered list that ended last where this
    // one stands (a list's count is kept in the group its \end closes into: one inside an itemize
    // is gone with it), if it ended at this level; a series' (series=foo, resume=foo) everywhere;
    // resume* takes that list's options too
    const scope = this.enumScope || (this.enumScope = { last: null });
    if (F && kind === 'enum') {
      count = F.start - 1;
      if (F.resume) {
        const last = F.resumeName ? this.enumSeries && this.enumSeries.get(F.resumeName) : scope.last;
        count = last && last.level === level ? last.count : 0;
        if (F.resume === 'resume*' && last && last.F && F.from !== 'opt') F = { ...F, label: last.F.label, from: last.F.from, star: last.F.star, ref: F.ref ?? last.F.ref, theStar: last.F.theStar, sep: F.sep || last.F.sep };
      }
    }
    const first = count + 1;
    const bullet = kind === 'item' ? (own ? ownLabel : pi ? piGlyph(0) : (F && bulletGlyph(F.label)) ?? ['•', '–', '∗', '·'][(level - 1) % 4]) : null;
    // (R2) a picture as the bullet (Define New Bullet › Picture: \includegraphics[height=..]{file}),
    // drawn as the picture, shown and never edited there
    const picM = kind === 'item' && F && F.label && bulletGlyph(F.label) == null ? PIC_LABEL.exec(F.label) : null;
    // (R2) Adjust List Indents: enumitem's leftmargin, labelwidth and labelsep, where TeX's \list puts
    // the text (the margin) and the label's box (its width, labelsep before the text), in em; a
    // list inside one with indents of its own goes in from that one's margin
    let lm = null;
    const I = F && F.indents;
    if ((I && INDENT_KEYS.some((k) => I[k])) || env.lmBase != null) {
      const em = (k) => { const v = I && I[k] ? parseLen(I[k], this.opts.pt) : null; return typeof v === 'number' && isFinite(v) ? Math.max(-20, Math.min(40, v / this.opts.pt)) : null; };
      const left = em('leftmargin') ?? 2.5, sep = em('labelsep') ?? 0.5, w = em('labelwidth') ?? Math.max(0, left - sep);
      const base = env.lmBase ?? [2.5, 2.2, 1.87, 1.7, 1, 1].slice(0, depth - 1).reduce((a, b) => a + b, 0);
      lm = { text: base + left, lab: base + left - sep - w, w, sep };
    }
    // the space between items (enumitem's nosep and itemsep, \setlength{\itemsep}, \tightlist)
    const sep = !F || !F.sep ? null : F.sep === 'nosep' ? 0 : F.sep === 'noitemsep' || F.sep === 'tight' ? 0.2 : itemSep(parseLen(F.sep, this.opts.pt));
    const out = [], fns = [];
    // TeX's \leftmargin of this list by depth, after the lists it stands in; paralist widens a
    // numbered list's where its widest label and \labelsep do not fit (at the fifth level, 1em, a
    // "(a)" does not: its labels stood 8pt left of TeX's). The labels' width is told by their
    // letters as Computer Modern sets them, in em (i, l and stops narrow; "iv." fits 1.7em)
    const LMS = [2.5, 2.2, 1.87, 1.7, 1, 1];
    const cmW = (t) => [...t].reduce((a, c) => a + (/[il.:;,!'|]/.test(c) ? 0.28 : /[()[\]]/.test(c) ? 0.39 : /[mw]/.test(c) ? 0.8 : /[A-Z]/.test(c) ? 0.72 : 0.5), 0);
    let lmHere = LMS[Math.min(5, depth - 1)];
    if (this.opts.paralist && kind === 'enum' && F) { const w = Math.max(0, ...items.map((_, i) => cmW(numText(F.label || '\\arabic*.', F.start + i, vals)))); lmHere = Math.max(lmHere, w + 0.5); }
    const lmChain = [...(env.lmChain || []), lmHere];
    // Words before the first \item (LaTeX's "perhaps a missing \item"): TeX prints them all the
    // same, a paragraph at the list's text margin above its items, and so does the page; they
    // were left out, so what was typed there showed nowhere (src/lists.js keepItemsFirst keeps
    // what is typed out of there)
    if (pre.some((n) => !(n.t === 'comment' || (n.t === 'text' && !ctx.src.slice(n.s, n.e).trim()) || (n.t === 'cmd' && (INVIS.has(n.name) || /^(tightlist|itemsep|label|setcounter|setlength|renewcommand|def|addtocounter)$/.test(n.name)))))) {
      const us = this.flow(pre, ctx, { ...env, ...FLUSH, top: false, listDepth: depth, list: true, ctxKind: 'li', noIndentFirst: true, depth, cls: env.cls || '' });
      for (const u of us) { for (const x of u.items) { if (x.type === 'p' && x.depth == null) x.depth = depth; out.push(x); } fns.push(...u.fns); }
    }
    const outer = scope;
    this.enumScope = { last: outer.last };
    // what a \label in an item refers to: the item's number, or with a label of its own the one
    // before it (such an item steps no counter)
    let listTarget = this.lastTarget;
    items.forEach((it) => {
      const optA = it.cmd.args[0];
      if (!(optA && kind === 'enum')) count++;
      let label = null;
      const saveT = this.lastTarget;
      if (kind === 'enum') {
        let star = F.label || '\\arabic*.';
        if (F.star && env.enumLabel) star = env.enumLabel.replace(/[{}]/g, '') + star;
        const text = pi ? piGlyph(count - 1) : numText(star, count, vals);
        label = [{ k: 'chr', text }];
        // \ref gives enumitem's ref= or its label as written, else LaTeX's \theenumi with the
        // levels above it (1a, 1(a)i), each level's \theenum in its own style
        const own = F.from === 'opt' || F.from === 'setlist';
        const ref = pi ? text : F.ref != null ? numText(F.ref, count, vals) : own ? text : theRef(level, [...vals.slice(0, level - 1), count], [...thes.slice(0, level - 1), F.theStar]);
        if (!optA) listTarget = { num: ref, kind: 'item' };
        this.lastTarget = listTarget;
      }
      if (kind === 'item') label = picM ? [{ k: 'img', f: ctx.f, s: -1, e: -1, ro: true, file: picM[2].trim(), opts: (picM[1] || '').trim(), box: null }] : [{ k: 'chr', text: bullet }];
      if (optA) {
        const kids = this.inl(optA.nodes, ctx, fns);
        if (!kids.length) kids.push({ k: 'seg', f: ctx.f, t: '\u200B', map: [optA.is, optA.is], ph: true });
        label = [{ k: 'sty', st: kind === 'desc' ? 'bf' : '', kids, f: ctx.f, s: optA.s, e: optA.e, is: optA.is, ie: optA.ie }];
      }
      // (the label and the spacing are the block's own: a \setlist in the preamble changes them)
      this.use('L' + count + level + (label && label[0] && label[0].text != null ? label[0].text : picM ? 'img:' + picM[0] : '') + '|' + (sep ?? '') + (lm ? '|' + lm.text + ',' + lm.lab + ',' + lm.w : ''));
      const sub = { ...env, ...FLUSH, top: false, listDepth: depth, list: true, lmBase: lm ? lm.text : env.lmBase, lmChain, enumDepth: kind === 'enum' && !ownList ? level : (env.enumDepth || 0), itemDepth: kind === 'item' && !ownList ? level : (env.itemDepth || 0), newDepth: ownList ? { ...(env.newDepth || {}), [ownList]: level } : env.newDepth, ctxKind: 'li', noIndentFirst: true, depth: depth, cls: (env.cls || ''),
        enumVals: kind === 'enum' ? [...vals.slice(0, level - 1), count] : vals, enumThe: kind === 'enum' ? [...thes.slice(0, level - 1), F.theStar] : thes,
        enumLabel: kind === 'enum' && label && label[0].text != null ? label[0].text : env.enumLabel };
      const us = this.flow(it.nodes, ctx, sub);
      const its = [];
      for (const u of us) { its.push(...u.items); fns.push(...u.fns); }
      // (a list nested at the item's start, its words none: that list's first item keeps its own
      // label and place, and this item's label is drawn on that same line, in its own column, as
      // TeX sets it ("2. (a) Sub"); the nested item's "(a)" was drawn as this item's "2.", and its
      // keys acted on this item. A description's term too: TeX sets "Term 1. Sub" on one line)
      const firstP = its[0] && its[0].type === 'p' && !its[0].li ? its[0] : null;
      // (an item's own label too, \item[Note:]: TeX sets "Note: (a) oscar" on one line)
      // (a description's \item with no term too: TeX's label is the empty term then, as \item[]'s,
      // and the nested list's first label in its line; it stood in its own column, 27 pt right)
      const nestedP = !firstP && its[0] && its[0].type === 'p' && its[0].li && its[0].label && its[0].labelKind !== 'desc' ? its[0] : null;
      const itemEnd = it.nodes.length ? it.nodes[it.nodes.length - 1].e : it.cmd.e;
      const meta = { kind, itemS: it.cmd.s, itemE: itemEnd, listS: nd.s, listE: nd.e, cmdE: it.cmd.e, empty: !its.length };
      if (lm) for (const x of its) if (x.lmPad == null) { x.lmPad = lm.text; if (x === firstP) x.lm = lm; }
      if (firstP) { firstP.label = label; firstP.labelKind = kind; firstP.li = meta; firstP.indent = false; }
      else if (nestedP) nestedP.outer = [{ label: label || [], labelKind: kind, depth, lm, lmChain }, ...(nestedP.outer || [])];
      else {
        let php = optA ? optA.e : it.cmd.ne;
        if (ctx.src[php] === ' ') php++;
        const at = ctx.pm ? ctx.pm[php] : php;
        its.unshift({ type: 'p', inl: [{ k: 'seg', f: ctx.f, t: '\u200B', map: [at, at], ph: true }], label, labelKind: kind, li: meta, indent: false, depth, cls: env.cls || '', ctx: 'li', f: ctx.f, dir: this.dirOf(), ...(lm ? { lmPad: lm.text, lm } : {}) });
      }
      if (sep != null && its[0]) { its[0].liSep = sep; if (F.sep === 'nosep') its[0].liTop = 0; }
      for (const x of its) { if (x.type === 'p' && x.depth == null) x.depth = depth; if (x.type === 'p' && x !== its[0]) x.li = x.li || { ...meta, cont: true }; if (x.type !== 'p') x.depth = depth; if (x.type === 'p' && !x.lmChain && x.depth === depth) x.lmChain = lmChain; }
      out.push(...its);
      this.lastTarget = saveT;
    });
    this.enumScope = outer;
    if (kind === 'enum') {
      const save = { level, count, F };
      outer.last = save;
      if (F && F.series) (this.enumSeries || (this.enumSeries = new Map())).set(F.series, save);
    }
    if (!out.length) out.push({ type: 'p', inl: [{ k: 'chr', text: '' }], depth, indent: false, ctx: 'p', f: ctx.f });
    // (nosep: no space around the list either)
    if (out.length) { out[0].sbList = depth === 1; out[out.length - 1].saList = depth === 1 && !(F && F.sep === 'nosep'); }
    // (Word's numbered list starts at the list's number, in its style: wordast.js)
    if (kind === 'enum' && out[0] && F) out[0].listFmt = wordFmt(F.label, first);
    return { f: ctx.f, s: nd.s, e: nd.e, items: out, fns };
  }

  theBib(nd, ctx) {
    const items = [{ type: 'h', level: 1, num: '', inl: [{ k: 'chr', text: this.opts.cls === 'article' ? 'References' : 'Bibliography' }], star: true, ctx: 'h', f: ctx.f }];
    const fns = [];
    let cur = null; const groups = [];
    for (const n of nd.nodes) {
      if (n.t === 'cmd' && n.name === 'bibitem') { cur = { cmd: n, nodes: [] }; groups.push(cur); }
      else if (cur) cur.nodes.push(n);
    }
    groups.forEach((g, k) => {
      const lab = g.cmd.args[0] ? texToPlain(this.argText(ctx, g.cmd.args[0])) : null;
      const inl = this.inl(g.nodes.filter((n) => !(n.t === 'cmd' && n.name === 'newblock')), ctx, fns);
      trimInl(inl);
      const numeric = this.opts.citeStyle === 'numeric' || !lab;
      items.push({ type: 'p', inl, indent: false, cls: 'bibitem' + (numeric ? ' num' : ''), label: numeric ? [{ k: 'chr', text: '[' + (k + 1) + ']' }] : null, labelKind: 'bib', ctx: 'p', f: ctx.f, depth: numeric ? 1 : 0, dir: this.dirOf() });
    });
    return { f: ctx.f, s: nd.s, e: nd.e, items, fns };
  }

  // \unitlength where a picture stands: the last \setlength{\unitlength}{..} (or \unitlength=..) before
  // it in its file, else in the main file's preamble; 1pt, LaTeX's own, where none is
  unitAt(ctx, at) {
    // (as TeX scopes it: an assignment inside a group or an environment that closed before the
    // picture is gone with it, \setlength{\unitlength}{1mm} in a figure ends with the figure)
    const live = (t, from) => {
      let d = 0;
      for (let k = from; k < t.length; k++) {
        const c = t[k];
        if (c === '\\') { if (t.startsWith('begin', k + 1)) d++; else if (t.startsWith('end', k + 1)) { if (--d < 0) return false; } k++; continue; }
        if (c === '%') { const e = t.indexOf('\n', k); if (e < 0) break; k = e; continue; }
        if (c === '{') d++; else if (c === '}' && --d < 0) return false;
      }
      return true;
    };
    const read = (t) => {
      const re = /\\setlength\s*\{?\s*\\unitlength\s*\}?\s*\{([^{}]{1,40})\}|\\unitlength\s*=\s*([\d.]+\s*[a-z]{2})/g, all = [];
      let m;
      while ((m = re.exec(t)) && all.length < 2000) all.push([m.index + m[0].length, m[1] || m[2]]);
      for (let k = all.length - 1; k >= 0; k--) if (live(t, all[k][0])) return all[k][1];
      return null;
    };
    let v = read(ctx.src.slice(Math.max(0, at - 200000), at));
    if (v == null && ctx.f !== this.project.main) { const t = this.files.get(this.project.main) || ''; const b = t.indexOf('\\begin{document}'); v = read(t.slice(0, b < 0 ? 200000 : Math.min(b, 200000))); }
    const pt = v == null ? 1 : parseLen(v.trim(), this.opts.pt);
    return typeof pt === 'number' && pt > 0 && pt < 1000 ? pt : 1;
  }
  // A picture environment as TeX draws it: its size, and what each \put and \multiput places at its
  // point (lines, arrows, circles, framed, dashed and plain boxes with their words, ovals or parts of
  // them, words set as the text sets them, formulas too), \qbezier's curves, in points from its bottom
  // left corner, each line as thick as \thinlines, \thicklines or \linethickness made it there; groups
  // walked with their own settings; at most 2000 things. Without pict2e LaTeX's circles stop at its
  // fonts' largest: 40pt round, 15pt filled.
  picture(nd, ctx) {
    const ul = this.unitAt(ctx, nd.s), num = (t) => t.split(',').map((x) => parseFloat(x)), fns = [];
    this.use('ul' + ul);
    const [w = 0, h = 0] = nd.args[0] ? num(this.argText(ctx, nd.args[0])) : [];
    const [ox = 0, oy = 0] = nd.args[1] ? num(this.argText(ctx, nd.args[1])) : [];
    const items = [], P2E = !!this.opts.pict2e;
    let lw = 0.4;
    const place = (x, y, a) => {
      const t = ctx.src.slice(a.is, a.ie).trim();
      const g = picObject(t, (x - ox) * ul, (y - oy) * ul, ul, this.opts.pt);
      if (!g || items.length >= 2000) return;
      if (g.t === 'circle' && !P2E) g.r = Math.min(g.r, g.fill ? 7.5 : 20);
      if (g.t === 'text' && a.nodes) { const kids = this.inl(a.nodes, ctx, fns); trimInl(kids); if (kids.some((k) => k.k !== 'seg' && k.k !== 'chr')) g.inl = kids; }
      g.lw = lw;
      items.push(g);
    };
    const walk = (nodes) => {
      for (const n of nodes) {
        if (n.t === 'group' && n.nodes) { const was = lw; walk(n.nodes); lw = was; continue; }
        if (n.t !== 'cmd') continue;
        if (n.name === 'thicklines') { lw = 0.8; continue; }
        if (n.name === 'thinlines') { lw = 0.4; continue; }
        if (n.name === 'linethickness' && n.args[0]) { const v = parseLen(this.argText(ctx, n.args[0]).trim(), this.opts.pt); if (typeof v === 'number' && v >= 0 && v < 100) lw = v; continue; }
        if ((n.name === 'qbezier' || n.name === 'bezier') && n.args.length >= 4) {
          const pts = n.args.slice(-3).map((a) => (a && a.o ? num(this.argText(ctx, a)) : []));
          if (pts.every((q) => q.length === 2 && q.every(Number.isFinite)) && items.length < 2000) items.push({ t: 'qbez', pts: pts.map(([u, v]) => [(u - ox) * ul, (v - oy) * ul]), lw });
          continue;
        }
        if (!n.args[0] || !n.args[0].o) continue;
        const [x, y] = num(this.argText(ctx, n.args[0]));
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        if (n.name === 'put' && n.args[1]) place(x, y, n.args[1]);
        else if (n.name === 'multiput' && n.args[1] && n.args[1].o && n.args[3]) {
          const [dx, dy] = num(this.argText(ctx, n.args[1])), k = Math.min(500, parseInt(this.argText(ctx, n.args[2]), 10) || 0);
          for (let i = 0; i < k && Number.isFinite(dx) && Number.isFinite(dy); i++) place(x + i * dx, y + i * dy, n.args[3]);
        }
      }
    };
    walk(nd.nodes);
    return { w: Math.max(0, w * ul), h: Math.max(0, h * ul), oy: 0, items, fns };
  }

  // The letter class's letter, as letter.cls sets it: \opening puts the sender's address and the
  // date in a block at the right (the date alone without an address), the recipient under it at
  // the left, then the greeting; \closing its words and, six \medskip under them, the signature
  // (\signature, else the sender's name), from the middle of the line where there is an address;
  // \ps as it is, \encl and \cc as "encl: " and "cc: " hanging. The page has no number.
  letterBlock(nd, ctx, env) {
    const items = [], fns = [], m = this.meta;
    // (each letter starts a page of its own, numbered 1: \newpage and \c@page\@ne; on its first page
    // TeX's .00006fil above the letter against \raggedbottom's .0001fil below share what is left)
    this.c.letter = (this.c.letter || 0) + 1;
    if (this.c.letter > 1) items.push({ type: 'pagebreak', odd: false, column: false });
    items.push({ type: 'pagemark', mark: { page: 1 } }, { type: 'space', pt: 0, fill: true, share: 0.375 });
    let seg = [];
    const para = (inl, cls, x = {}) => items.push({ type: 'p', inl, indent: false, cls: 'ltr ' + cls, ctx: 'p', f: ctx.f, dir: this.dirOf(), ...x });
    const flush = () => { if (!seg.length) return; for (const u of this.flow(seg, ctx, { ...env, top: false, noIndentFirst: true })) { items.push(...u.items); fns.push(...u.fns); } seg = []; };
    const arg = (n) => n.args.find((x) => x && !x.o);
    const words = (a, c) => { const r = a ? this.inl(a.nodes, c || ctx, fns) : []; trimInl(r); return r; };
    const metaWords = (x) => (x && x.a ? words(x.a, x.ctx) : []);
    const home = !!(m.address && m.address.a);
    for (const n of nd.nodes) {
      const a = n.t === 'cmd' ? arg(n) : null;
      if (n.t === 'cmd' && n.name === 'opening' && a) {
        flush();
        items.push({ type: 'pagemark', mark: { thisStyle: home ? 'empty' : 'firstpage' } });
        const date = m.date && m.date.a ? metaWords(m.date) : [{ k: 'chr', text: today(this.opts.lang) }];
        para(home ? [...metaWords(m.address), { k: 'br' }, { k: 'br' }, ...date] : date, home ? 'ltr-from' : 'ltr-date');
        const to = nd.args[0] && !nd.args[0].o ? words(nd.args[0]) : [];
        if (to.length) para(to, 'ltr-to');
        para(words(a), 'ltr-open');
        continue;
      }
      if (n.t === 'cmd' && n.name === 'closing' && a) {
        flush();
        const sig = m.signature && m.signature.a ? metaWords(m.signature) : m.name && m.name.a ? metaWords(m.name) : [];
        para([...words(a), { k: 'br' }, ...sig], 'ltr-close' + (home ? ' ltr-half' : ''));
        continue;
      }
      if (n.t === 'cmd' && (n.name === 'ps' || n.name === 'encl' || n.name === 'cc') && a) {
        flush();
        const lab = { encl: 'encl', cc: 'cc' }[n.name];
        para(lab ? [{ k: 'chr', text: lab + ': ' }, ...words(a)] : words(a), 'ltr-' + n.name);
        continue;
      }
      seg.push(n);
    }
    flush();
    if (!items.some((x) => x.type === 'p')) items.push(this.emptyPara(ctx, nd.be, ''));
    this.use('ltr' + home + this.c.letter + JSON.stringify([m.address && m.address.nd.s, m.signature && m.signature.nd.s, m.name && m.name.nd.s, m.date && m.date.nd.s]));
    return { f: ctx.f, s: nd.s, e: nd.e, items, fns };
  }

  floatBlock(nd, ctx, env, kindOver, alignOver) {
    const kind = kindOver || (/table/.test(nd.name) ? 'table' : 'figure');
    const fns = [];
    const parts = [];
    let num = '';
    const saveT = this.lastTarget;
    let align = alignOver || null;
    let para = [];
    // (B7) the settings before a table in the float, drawn with it
    let tset = null;
    const flushP = () => {
      if (!para.length) return;
      const ns = para; para = [];
      if (ns.every((n) => n.t === 'comment' || (n.t === 'text' && !ctx.src.slice(n.s, n.e).trim()) || (n.t === 'cmd' && INVIS.has(n.name)))) {
        for (const n of ns) if (n.t === 'cmd' && n.name === 'label') this.label(this.argText(ctx, n.args[0]), ctx, n.s); else if (n.t === 'cmd' && (n.name === 'index' || n.name === 'addcontentsline')) this.refMark(n, ctx);
        return;
      }
      const inl = this.inl(ns, ctx, fns);
      trimInl(inl);
      if (inl.length) parts.push({ type: 'p', inl, align: align || dflt, indent: false, ctx: 'p', f: ctx.f, dir: this.dirOf() });
    };
    // (with no declaration: the class's own, src/model.js preamble)
    const dflt = this.opts.floatAlign || 'left';
    let subDepth = 0, subN = 0;
    // (R4) how this float's captions are labelled: its own \captionsetup{labelformat=…}, else the
    // preamble's for its kind or for all; a format whose body is #2 (the number) prints the number
    // alone, empty nothing; a float of the document's own under the name it declared
    const RR = this.opts.refs || {};
    if (this.c[kind] == null) this.c[kind] = 0;
    let lf = (RR.capLabel || {})[kind] || (RR.capLabel || {})['*'] || '';
    const capLab = () => {
      const body = lf && (RR.capFormats || {})[lf];
      if (lf === 'empty') return '-';
      if (body != null && body.replace(/\s+/g, '') === '#2') return '';
      const F = RR.floats && Object.prototype.hasOwnProperty.call(RR.floats, kind) ? RR.floats[kind] : null;
      return F ? F.name : undefined;
    };
    // (subfigures, subtables, minipages and \subfloat's boxes stand side by side on a line of the
    // float, as TeX sets boxes in a paragraph: a row of cells, each its share of the line, until a
    // blank line, a \\ or words between them end the line. What stands between two of them is
    // their gap: \hfill spreads the row to the margins, \quad and \hspace a space, a line's end one
    // space)
    let row = null;
    const GAP = /^(hfill|hspace|quad|qquad|enspace|enskip|thinspace|space|,|;|:|medskip|smallskip|bigskip|vfill|centering|label)$/;
    const gapOnly = (ns) => ns.every((x) => x.t === 'comment' || (x.t === 'text' && !ctx.src.slice(x.s, x.e).replace(/~/g, ' ').trim()) || (x.t === 'special' && x.ch === '~') || (x.t === 'cmd' && GAP.test(x.name)));
    const gapOf = (ns) => {
      let em = 0, fill = false;
      for (const x of ns) {
        if (x.t === 'cmd' && (x.name === 'hfill' || (x.name === 'hspace' && /\\(fill|stretch)/.test(this.argText(ctx, x.args[x.args.length - 1]))))) fill = true;
        else if (x.t === 'cmd' && x.name === 'hspace') { const v = parseLen(this.argText(ctx, x.args[x.args.length - 1]), this.opts.pt); if (typeof v === 'number') em += v / this.opts.pt; }
        else if (x.t === 'cmd' && (x.name === 'quad' || x.name === 'qquad')) em += x.name === 'quad' ? 1 : 2;
        else if (x.t === 'cmd' && (x.name === 'enspace' || x.name === 'enskip')) em += 0.5;
        else if ((x.t === 'text' && /\s|~/.test(ctx.src.slice(x.s, x.e))) || (x.t === 'special' && x.ch === '~')) em = Math.max(em, 0.333);
      }
      return { em, fill };
    };
    // one box of the row: what walk draws of its nodes, under its own alignment, as a cell
    const cellOf = (wArg, posArg, body) => {
      const wasBox = this.box, wasAlign = align;
      const t = wArg ? this.argText(ctx, wArg).trim() : '';
      const m = /^([\d.]*)\s*\\(linewidth|textwidth|columnwidth|hsize)$/.exec(t);
      const v = m ? null : t && parseLen(t, this.opts.pt);
      const w = m ? Math.min(100, (m[1] === '' ? 1 : parseFloat(m[1]) || 0) * 100) + '%' : typeof v === 'number' ? (v / this.opts.pt) + 'em' : null;
      // (a cell drawn its own width is its pictures' \linewidth: their share is of it, not of the line)
      if (w) this.box = null; else if (wArg) this.box = this.boxIn(ctx, wArg);
      // (what stands before the box, its gap or words, is the row's to read, not the box's first paragraph)
      const pre = para; para = [];
      const k = parts.length;
      try { body(); flushP(); } finally { this.box = wasBox; align = wasAlign; }
      const inner = parts.splice(k);
      const pos = posArg ? this.argText(ctx, posArg).trim()[0] : null;
      return { parts: inner, w, pos: pos === 't' || pos === 'b' ? pos : 'c', pre };
    };
    const addCell = (cell, n) => {
      const ns = cell.pre || []; delete cell.pre;
      if (row && parts[parts.length - 1] === row && gapOnly(ns)) {
        const g = gapOf(ns);
        // (the line's end a command's optional arguments read past is a space all the same)
        cell.gap = !ns.length && row.e != null && /\s/.test(ctx.src.slice(row.e, n.s)) ? 0.333 : g.em;
        row.e = n.e;
        if (g.fill) row.fill = true;
        row.cells.push(cell);
        return;
      }
      if (gapOnly(ns)) { for (const x of ns) if (x.t === 'cmd' && x.name === 'label') this.label(this.argText(ctx, x.args[0]), ctx, x.s); } else { para = ns; flushP(); }
      row = { type: 'row', cells: [cell], align: align || dflt, fill: gapOnly(ns) && gapOf(ns).fill, e: n.e };
      parts.push(row);
    };
    // a sub caption: (a), (b) in the float; \ref gives 1a (the subfigure package's 1(a)), \subref (a)
    // (the step comes first, so a \label in the caption, or in \subfloat's body before it, is its)
    const subStep = () => {
      subN++;
      const sub = alph(subN);
      this.lastTarget = { num: (num || this.withinPrefix(kind) + (this.c[kind] + 1)) + (this.opts.subfigure ? '(' + sub + ')' : sub), kind, sub };
      this.use('Fs' + subN);
      return sub;
    };
    const subCap = (a1, star, sub) => {
      if (!star && sub == null) sub = subStep();
      const kids = a1 ? this.inl(a1.nodes, ctx, fns) : [];
      if (a1 && !kids.length) kids.push({ k: 'seg', f: ctx.f, t: '\u200b', map: [a1.is, a1.is], ph: true });
      parts.push({ type: 'caption', kind: 'sub', num: star ? '' : sub, ...(star ? { star: true } : {}), inl: kids, f: ctx.f, ctx: 'cap', dir: this.dirOf() });
    };
    const walk = (nodes) => {
      for (const [i, n] of nodes.entries()) {
        if (n.t === 'par') { flushP(); row = null; continue; }
        // (a line's end between boxes, \\: the next box starts a row of its own)
        if (n.t === 'cmd' && (n.name === '\\' || n.name === 'newline') && row && parts[parts.length - 1] === row && gapOnly(para)) { para = []; row = null; continue; }
        // (B2) \centering, \raggedleft, \raggedright; with none TeX sets a float's parts at the left
        // margin (a float's \parindent is 0)
        if (n.t === 'cmd' && (n.name === 'centering' || n.name === 'raggedleft' || n.name === 'raggedright')) { align = n.name === 'centering' ? 'center' : n.name === 'raggedleft' ? 'right' : 'left'; continue; }
        if (n.t === 'env' && (n.name === 'center' || n.name === 'centering' || n.name === 'flushleft' || n.name === 'flushright')) { flushP(); const was = align; align = n.name === 'center' || n.name === 'centering' ? 'center' : n.name === 'flushleft' ? 'left' : 'right'; walk(n.nodes); flushP(); align = was; continue; }
        // (\centerline{...}: its words a centred line of their own)
        if (n.t === 'cmd' && n.name === 'centerline' && n.args && n.args[0] && n.args[0].nodes) { flushP(); const was = align; align = 'center'; para = [...n.args[0].nodes]; flushP(); align = was; continue; }
        if (n.t === 'cmd' && ((n.name === 'caption' && subDepth > 0 && !n.star) || n.name === 'subcaption')) {
          // (B9: subcaption's (a), (b); \ref to it gives 1a, the float's number to come: review M4;
          // \subcaption is \caption inside a subfigure, a sub caption wherever it stands)
          flushP();
          subCap(n.args[1], n.star);
          continue;
        }
        // \subcaptionbox[entry]{caption}[width][pos]{body} (subcaption), \subfloat[entry][caption]{body}
        // (subfig) and \subfigure[caption]{body}, \subtable (subfigure): a box of the row, its caption
        // under it; with no width its caption is as wide as what it holds
        if (n.t === 'cmd' && (n.name === 'subcaptionbox' || n.name === 'subfloat' || n.name === 'subfigure' || n.name === 'subtable') && n.args[n.args.length - 1] && !n.args[n.args.length - 1].o) {
          const box = n.name === 'subcaptionbox';
          const cap = box ? n.args[1] : n.args[1] || n.args[0];
          const body = n.args[n.args.length - 1];
          // (the box stands on what it holds, its caption hanging under it: what they hold lines up,
          // their captions start on one line; each caption wraps to the width of what it holds)
          const cell = cellOf(box ? n.args[2] : null, null, () => { subDepth++; try { const sub = cap ? subStep() : null; walk(body.nodes); flushP(); if (cap) subCap(cap, false, sub); } finally { subDepth--; } });
          cell.pos = 't';
          if (!(box && n.args[2])) cell.tight = true;
          addCell(cell, n);
          continue;
        }
        if (n.t === 'cmd' && n.name === 'captionsetup' && !(n.args[0] && n.args[0].o) && n.args.length) {
          const m = /(?:^|,)\s*labelformat\s*=\s*([A-Za-z-]{1,30})/.exec(this.argText(ctx, n.args[n.args.length - 1]));
          if (m) lf = m[1];
          continue;
        }
        if (n.t === 'cmd' && (n.name === 'caption' || n.name === 'captionof')) {
          flushP();
          const a0 = n.name === 'captionof' ? n.args[2] : n.args[1];
          // (\caption* and \captionof*: no number, no "Figure"; beamer prints "Figure:" unless its
          // caption template is the numbered one)
          if (n.star) {
            const kids = a0 ? this.inl(a0.nodes, ctx, fns) : [];
            if (a0 && !kids.length) kids.push({ k: 'seg', f: ctx.f, t: '​', map: [a0.is, a0.is], ph: true });
            parts.push({ type: 'caption', kind, num: '', star: !!n.star, inl: kids, f: ctx.f, ctx: 'cap', dir: this.dirOf() });
            continue;
          }
          if (!num) {
            this.c[kind]++;
            num = this.withinPrefix(kind) + this.c[kind];
            this.lastTarget = { num, kind };
          }
          this.use('F' + kind + num);
          const a = n.name === 'captionof' ? n.args[2] : n.args[1];
          const kids = a ? this.inl(a.nodes, ctx, fns) : [];
          if (a && !kids.length) kids.push({ k: 'seg', f: ctx.f, t: '​', map: [a.is, a.is], ph: true });
          // (beamer steps the counter, so \ref gives the number, but its caption template prints
          // "Figure:" without it unless it is the numbered one)
          { const lab = capLab(); parts.push({ type: 'caption', kind, num: this.opts.cls === 'beamer' && !this.beamerNumbered() ? '' : num, ...(lab === '-' ? { star: true } : lab != null ? { lab } : {}), inl: kids, f: ctx.f, ctx: 'cap', dir: this.dirOf() }); }
          // (B9) for the list of figures or tables: its short title where it has one
          { const o = n.name === 'captionof' ? n.args[1] : n.args[0], sh = o && o.nodes && a ? this.inl(o.nodes, ctx, []) : null; this.captions.push({ kind, num, text: this.plain(sh || kids), parts: this.tocParts(sh || kids), f: ctx.f, s: n.s }); }
          continue;
        }
        if (n.t === 'env' && /^(tabular|tabularx|tabular\*|tabulary|longtable|array)$/.test(n.name)) { flushP(); const t = this.tabular(n, ctx, fns, tset); if ((align || dflt) !== 'center') t.falign = align || dflt; parts.push(t); continue; }
        // (a size is the table's only where a table follows it in the float: else it is the text's)
        { const st = this.tableSetting(n, ctx); if (st && (st.key !== 'size' || nodes.slice(i + 1, i + 40).some((x) => x.t === 'env' && /^(tabular|tabularx|tabular\*|tabulary|longtable)$/.test(x.name)))) { (tset = tset || {})[st.key] = st.value; continue; } }
        // (B7) a table csvsimple sets from a data file of the project: drawn from the file
        if (n.t === 'cmd' && /^csvauto(book)?tabular$/.test(n.name) && n.args[1]) { const t = this.csvTable(n, ctx); if (t) { flushP(); if ((align || dflt) !== 'center') t.falign = align || dflt; parts.push(t); continue; } }
        if (n.t === 'env' && /^(minipage|subfigure|subtable)$/.test(n.name)) {
          // (a minipage's or a subfigure's pictures are a share of its width, not of the page's)
          const sub = n.name !== 'minipage';
          const wArg = n.args.filter((x) => x && !x.o).pop(), posArg = n.args[0] && n.args[0].o ? n.args[0] : null;
          addCell(cellOf(wArg, posArg, () => { if (sub) subDepth++; try { walk(n.nodes); } finally { if (sub) subDepth--; } }), n);
          continue;
        }
        if (n.t === 'env' && /^(threeparttable|adjustbox|small|footnotesize|scriptsize)$/.test(n.name)) { flushP(); walk(n.nodes); flushP(); continue; }
        // a language or direction environment around a figure's parts: they run its way
        if (n.t === 'env' && this.dirEnv(n, ctx)) { flushP(); const was = this.dir; this.dir = this.dirEnv(n, ctx).dir || was; walk(n.nodes); flushP(); this.dir = was; continue; }
        if (n.t === 'env' && n.name === 'tablenotes') { flushP(); const r = this.container(n, ctx, env, { cls: 'z-footnotesize', noIndentFirst: true }); parts.push(...r.items); fns.push(...r.fns); continue; }
        if (n.t === 'cmd' && n.name === 'resizebox' && n.args[2]) { walk(n.args[2].nodes); continue; }
        if (n.t === 'cmd' && n.name === 'label') { this.label(this.argText(ctx, n.args[0]), ctx, n.s); continue; }
        if (n.t === 'env' && n.math) { flushP(); parts.push(this.displayMath(n, ctx, n.name)); continue; }
        if (n.t === 'math' && n.display) { flushP(); parts.push(this.displayMath(n, ctx, null)); continue; }
        // a TikZ picture in a figure (Shape Format's and Chart Format's Position): drawn as in the
        // text (src/render.js floatPart), its source box where the page cannot draw it
        if (n.t === 'env' && n.name === 'tikzpicture' && !ctx.pm) { flushP(); parts.push({ type: 'raw', f: ctx.f, s: n.s, e: n.e, is: n.be, ie: n.es, name: 'tikzpicture', align: align || dflt }); continue; }
        // (an environment the page shows as its source, algorithmic in an algorithm, a listing in a
        // figure: its source box, as in the text; taken as the words of a paragraph, it was not drawn)
        if (n.t === 'env' && n.raw && n.name !== 'comment' && n.name !== 'tikzpicture') {
          flushP();
          parts.push({ type: 'raw', f: ctx.f, s: n.s, e: n.e, is: n.be, ie: n.es, name: n.name, text: ctx.src.slice(n.be, n.es).replace(/^\n/, '').replace(/\s+$/, ''), verb: /verbatim|lstlisting|minted|Verbatim/.test(n.name), align: 'left' });
          continue;
        }
        para.push(n);
      }
    };
    walk(nd.nodes);
    flushP();
    this.lastTarget = saveT;
    // (a float with a style of its own, algorithm's: its caption first or last wherever \caption
    // stands, its label as the style writes it, its rules: src/refsrc.js)
    const FS = RR.floats && Object.prototype.hasOwnProperty.call(RR.floats, kind) ? RR.floats[kind] : null;
    if (FS && FS.style) {
      const caps = parts.filter((x) => x.type === 'caption'), rest = parts.filter((x) => x.type !== 'caption');
      for (const c of caps) { c.sep = FS.sep; c.bold = FS.bold; }
      parts.length = 0;
      parts.push(...(FS.style === 'ruled' ? [...caps, ...rest] : [...rest, ...caps]));
    }
    if (!parts.length) parts.push({ type: 'p', inl: [{ k: 'chip', f: ctx.f, s: nd.s, e: nd.e, text: kind, title: 'Empty ' + kind }], align: 'center', indent: false, ctx: 'p', f: ctx.f });
    const placement = nd.args[0] ? this.argText(ctx, nd.args[0]) : 'tbp';
    // (a wrapfigure's width: the line its pictures' \linewidth is, B8)
    const wrapW = /^wrap(figure|table)$/.test(nd.name) && nd.args[3] ? this.argText(ctx, nd.args[3]).trim() : null;
    // (R3) its side: r, l, or the outer and inner margins, which a one sided page has right and left
    const sideCh = wrapW && nd.args[1] ? this.argText(ctx, nd.args[1]).trim().toLowerCase()[0] : '';
    const side = wrapW ? ({ r: 'r', l: 'l', o: 'o', i: 'i' }[sideCh] || 'r') : null;
    return { f: ctx.f, s: nd.s, e: nd.e, items: [{ type: 'float', kind, num, parts, f: ctx.f, placement, wide: /\*$/.test(nd.name), wrapW, side, rule: FS && FS.style ? FS.style : null }], fns };
  }

  // set: what stands before the table in its float or group (B7: \rowcolors, \arraystretch,
  // \tabcolsep, \arrayrulewidth, \arrayrulecolor), drawn with it
  tabular(nd, ctx, fnsOut, set) {
    const fns = fnsOut || [];
    const specArg = nd.name === 'tabular*' || nd.name === 'tabularx' || nd.name === 'tabulary' ? nd.args[nd.args.length - 1] : nd.args[1] || nd.args[0];
    const spec = specArg ? this.argText(ctx, specArg) : 'l';
    const cols = parseColSpec(spec);
    const rows = [];
    let row = { cells: [], top: [], s: null };
    let cell = [];
    let pendingRules = [];
    // (where each cell starts: an empty cell, && or & \\, has no node to hold the caret)
    let at = specArg ? specArg.e : nd.s;
    const pushCell = () => { cell.p0 = at; row.cells.push(cell); cell = []; };
    // longtable: a float of its own. It steps the table counter as it starts (\LT@array's
    // \refstepcounter), so a \label anywhere in it gives its number and its \caption rows print
    // "Table n:"; its marks say which rows TeX prints where: the first head (\endfirsthead's, else
    // \endhead's) at the top, the last foot (\endlastfoot's, else \endfoot's) at the end, the other
    // head and foot only where it runs over a page, a \kill row nowhere
    const lt = nd.name === 'longtable', marks = [], saveT = this.lastTarget;
    let ltNum = '';
    if (lt) {
      if (this.c.table == null) this.c.table = 0;
      this.c.table++;
      ltNum = this.withinPrefix('table') + this.c.table;
      this.lastTarget = { num: ltNum, kind: 'table' };
      this.use('Ftable' + ltNum);
    }
    const pushRow = (sepEnd) => {
      pushCell();
      const empty = row.cells.length === 1 && row.cells[0].every((n) => n.t === 'comment' || (n.t === 'text' && !ctx.src.slice(n.s, n.e).trim()));
      row.rulesAbove = pendingRules; pendingRules = [];
      row.e = sepEnd;
      if (!empty || row.rulesAbove.length) rows.push({ ...row, empty });
      row = { cells: [], top: [], s: sepEnd };
    };
    for (const n of nd.nodes) {
      if (n.t === 'special' && n.ch === '&') { pushCell(); at = n.e; continue; }
      if (n.t === 'cmd' && (n.name === '\\' || n.name === 'tabularnewline')) { pushRow(n.e); at = n.e; continue; }
      if (lt && n.t === 'cmd' && n.name === 'kill') { const k = rows.length; pushRow(n.e); at = n.e; if (rows.length > k) rows[k].killed = true; continue; }
      if (n.t === 'cmd' && /^(hline|toprule|midrule|bottomrule|cline|cmidrule|specialrule|addlinespace|morecmidrules|hhline)$/.test(n.name)) {
        if (cell.every((x) => x.t === 'comment' || (x.t === 'text' && !ctx.src.slice(x.s, x.e).trim())) && row.cells.length === 0) {
          const kindR = n.name === 'toprule' || n.name === 'bottomrule' ? 'heavy' : n.name === 'addlinespace' ? 'space' : 'light';
          let range = null;
          if (n.name === 'cline' || n.name === 'cmidrule') {
            const m = /(\d+)\s*-\s*(\d+)/.exec(this.argText(ctx, n.args[n.args.length - 1]));
            if (m) range = [+m[1], +m[2]];
          }
          pendingRules.push({ kind: kindR, range });
          cell = [];
          at = n.e;
          continue;
        }
      }
      // (\noalign{…} between rows, as pandoc writes after each rule, and longtable's markers: no cell's)
      if (n.t === 'cmd' && /^(noalign|endhead|endfirsthead|endfoot|endlastfoot)$/.test(n.name) && row.cells.length === 0 && cell.every((x) => x.t === 'comment' || (x.t === 'text' && !ctx.src.slice(x.s, x.e).trim()))) {
        // (the rules before a mark are the part's it ends: \hline\endfirsthead closes the first head)
        if (lt && n.name !== 'noalign') {
          if (pendingRules.length) { rows.push({ cells: [], top: [], s: at, e: n.s, rulesAbove: pendingRules, empty: true }); pendingRules = []; }
          marks.push({ name: n.name, at: rows.length });
        }
        cell = [];
        at = n.e;
        continue;
      }
      if (row.s == null) row.s = n.s;
      cell.push(n);
    }
    pushCell();
    {
      row.rulesAbove = pendingRules;
      const empty = row.cells.every((c) => c.every((n) => n.t === 'comment' || (n.t === 'text' && !ctx.src.slice(n.s, n.e).trim())));
      // (the last row often has no \\: its end is the last node, so a tracked row still has a span)
      if (row.e == null) {
        let e = row.s || at;
        for (const c of row.cells) for (const n of c) if (n && n.e > e) e = n.e;
        row.e = e;
      }
      if (!empty || pendingRules.length) rows.push({ ...row, empty });
    }
    let order = rows.map((r, i) => i), rep = null;
    if (lt && marks.length) {
      const part = rows.map(() => 'body');
      let from = 0;
      for (const m of marks) { for (let i = from; i < m.at; i++) part[i] = m.name; from = Math.max(from, m.at); }
      const has = (k) => marks.some((m) => m.name === k), foot = has('endlastfoot') ? 'endlastfoot' : 'endfoot';
      const first = (k) => k === 'body' || k === 'endfirsthead' || (k === 'endhead' && !has('endfirsthead'));
      // (the head of every page it runs on to, \endhead's, and the foot of every page but its last,
      // \endfoot's: the layout puts them there)
      rep = { head: order.filter((i) => part[i] === 'endhead'), foot: order.filter((i) => part[i] === 'endfoot') };
      order = order.filter((i) => first(part[i])).concat(order.filter((i) => part[i] === foot));
    }
    // (a longtable's \caption row: "Table n: words" across the table, centred, as \LT@makecaption
    // sets it; \caption* and \caption[]{..} of a head that repeats it, the same number or none)
    const blankN = (x) => x.t === 'comment' || (x.t === 'text' && !ctx.src.slice(x.s, x.e).trim());
    let listed = false;
    const capRow = (r) => {
      if (!lt || r.empty || r.cells.length !== 1) return null;
      const vis = r.cells[0].filter((x) => !blankN(x)), c = vis.find((x) => x.t === 'cmd' && x.name === 'caption');
      if (!c || !vis.every((x) => x === c || (x.t === 'cmd' && x.name === 'label'))) return null;
      for (const x of vis) if (x !== c) this.label(this.argText(ctx, x.args[0]), ctx, x.s);
      const a = c.args[1], kids = a ? this.inl(a.nodes, ctx, fns) : [];
      if (a && !kids.length) kids.push({ k: 'seg', f: ctx.f, t: '\u200b', map: [a.is, a.is], ph: true });
      let capKey = null;
      if (!c.star && !listed && !(c.args[0] && !this.argText(ctx, c.args[0]).trim())) {
        listed = true;
        capKey = 'table:' + ltNum;
        const sh = c.args[0] && c.args[0].nodes ? this.inl(c.args[0].nodes, ctx, []) : null;
        this.captions.push({ kind: 'table', num: ltNum, text: this.plain(sh || kids), parts: this.tocParts(sh || kids), f: ctx.f, s: c.s });
      }
      // (capKey: the list of tables finds the page of the caption it lists by it, App.refPages)
      return { inl: c.star ? kids : [{ k: 'chr', text: 'Table ' + ltNum + ': ', cls: 'caplab' }, ...kids], span: cols.length, align: 'c', bg: null, rowbg: null, cap: true, ...(capKey ? { capKey } : {}) };
    };
    // (the row's source span: Track Changes marks an inserted or deleted row as a row)
    const rowSpan = (r) => (r.s != null && r.e != null && r.e > r.s ? { rs: r.s, re: r.e } : {});
    const rowOut = (i) => {
      const r = rows[i];
      const cap = capRow(r);
      if (cap) return { rules: r.rulesAbove, empty: false, cells: [cap], ...rowSpan(r) };
      // (each cell knows its column, for the column's own bold, colour and alignment)
      let col = 0;
      return { rules: r.rulesAbove, empty: r.empty, cells: r.empty ? [] : r.cells.map((c) => { const x = this.tableCell(c, ctx, fns, col, cols); col += x.span; return x; }), ...rowSpan(r) };
    };
    const outRows = order.filter((i) => !rows[i].killed).map(rowOut);
    // (the repeated rows' notes are the shown rows' own: drawn again, numbered once)
    const repOf = (list) => { if (!list.length) return null; const keep = fns.length, out = list.filter((i) => !rows[i].killed).map(rowOut); fns.length = keep; return out; };
    const repHead = rep ? repOf(rep.head) : null, repFoot = rep ? repOf(rep.foot) : null;
    if (lt) this.lastTarget = saveT;
    // the columns stay in their order; the words in the cells run the way the text around runs
    const t = { type: 'tabular', cols, rows: outRows, f: ctx.f, s: nd.s, e: nd.e, fns, dir: this.dirOf() };
    if (repHead) t.repHead = repHead;
    if (repFoot) t.repFoot = repFoot;
    // (G2) a tabularx's width, which its X columns fill: a share of the line or a length
    if ((nd.name === 'tabularx' || nd.name === 'tabular*') && nd.args[0] && nd.args[0] !== specArg) t.width = this.argText(ctx, nd.args[0]).trim().slice(0, 60);
    if (set) Object.assign(t, set);
    return t;
  }
  // \csvautotabular{file} and \csvautobooktabular{file} (B7), as csvsimple sets them: the file's
  // first line the header, every value centred, rules round the header (booktabs' or \hline and
  // bars). Read only on the page (each cell stands for the command): the data is the file's. At
  // most 200 rows of 40 values; null where the file is not in the project.
  csvTable(nd, ctx) {
    const name = this.argText(ctx, nd.args[1]).trim();
    const text = this.files.get(name) ?? this.files.get(name + '.csv');
    if (text == null || text.length > 2000000) return null;
    const opt = nd.args[0] ? this.argText(ctx, nd.args[0]) : '';
    const sep = /separator\s*=\s*semicolon/.test(opt) ? ';' : /separator\s*=\s*tab/.test(opt) ? '\t' : /separator\s*=\s*space/.test(opt) ? ' ' : ',';
    const rows = csvRows(text, sep);
    if (!rows.length) return null;
    // (a stranger's project may set one big file in many tables: past a budget of cells for the
    // whole document the command stays a command)
    this.csvBudget = (this.csvBudget ?? CSV_BUDGET) - rows.length * Math.max(...rows.map((r) => r.length));
    if (this.csvBudget < 0) return null;
    const n = Math.max(...rows.map((r) => r.length));
    const book = nd.name === 'csvautobooktabular';
    const cols = Array.from({ length: n }, (_, k) => ({ align: 'c', vl: !book && k === 0 ? 1 : 0, vr: book ? 0 : 1 }));
    const cell = (t) => ({ inl: t ? [this.atom(ctx, { k: 'chip', s: nd.s, e: nd.e, text: t, plain: true, title: '\\' + nd.name + '{' + name + '}: from the file' })] : [], span: 1, align: 'c', bg: null, rowbg: null });
    const rule = (kind) => ({ kind, range: null });
    const out = rows.map((r, k) => ({ rules: k === 0 ? [rule(book ? 'heavy' : 'light')] : k === 1 ? [rule('light')] : [], empty: false, cells: Array.from({ length: n }, (_, j) => cell(r[j] || '')) }));
    out.push({ rules: [rule(book ? 'heavy' : 'light')], empty: true, cells: [] });
    this.use('csv' + name + text.length);
    return { type: 'tabular', cols, rows: out, f: ctx.f, s: nd.s, e: nd.e, fns: [], dir: this.dirOf() };
  }
  // A setting written before a table (B7): { key, value } or null
  tableSetting(n, ctx) {
    if (n.t !== 'cmd') return null;
    // (a size for the table's words: \small before it, as Repeat Header Rows carries a float's)
    if (/^(tiny|scriptsize|footnotesize|small|normalsize|large|Large|LARGE|huge|Huge)$/.test(n.name) && !n.args.some(Boolean)) return { key: 'size', value: n.name };
    const a = (k) => (n.args[k] ? this.argText(ctx, n.args[k]).trim() : '');
    if (n.name === 'rowcolors' && n.args.length >= 3) {
      const [st, odd, even] = n.args.filter(Boolean).slice(-3).map((x) => this.argText(ctx, x).trim());
      return { key: 'band', value: { start: parseInt(st, 10) || 1, odd: odd ? this.colorArg(ctx, null, n.args.filter(Boolean).slice(-2)[0]) : null, even: even ? this.colorArg(ctx, null, n.args.filter(Boolean).slice(-1)[0]) : null } };
    }
    if (n.name === 'renewcommand' && n.def && n.def.name === 'arraystretch') return { key: 'stretch', value: parseFloat(n.def.body) || 1 };
    if (n.name === 'setlength') {
      const k = a(0).replace(/^\\/, '');
      if (k === 'tabcolsep' || k === 'arrayrulewidth' || k === 'extrarowheight') return { key: k, value: a(1) };
    }
    if (n.name === 'arrayrulecolor' && n.args.length) return { key: 'rulecolor', value: this.colorArg(ctx, n.args.length > 1 ? n.args[0] : null, n.args[n.args.length - 1]) };
    return null;
  }

  // A list in a table cell, for the page to draw (read only: a cell's words are edited on the
  // page, a list in it as source). Only a plain one: \item after \item, before the first nothing
  // but space and the settings pandoc writes, no footnote (its number is the page's to give).
  // Anything else is left to what the page did before. build: its items' inlines, else whether.
  cellList(nd, ctx, build) {
    const items = [];
    for (const n of nd.nodes) {
      if (n.t === 'cmd' && n.name === 'item') { if (n.args.some(Boolean)) return null; items.push([]); continue; }
      if (items.length) { items[items.length - 1].push(n); continue; }
      if (n.t === 'comment' || (n.t === 'text' && !ctx.src.slice(n.s, n.e).trim()) || (n.t === 'cmd' && /^(tightlist|def|setcounter|setlength)$/.test(n.name))) continue;
      return null;
    }
    if (!items.length || hasCmd(nd.nodes, 'footnote')) return null;
    if (!build) return true;
    return { ordered: nd.name === 'enumerate', items: items.map((ns) => { const inl = this.inl(ns, ctx, []); trimInl(inl); return inl; }) };
  }

  tableCell(nodes, ctx, fns, ci, cols) {
    // (where the cell starts, kept before the filter below makes another array)
    const p0 = nodes.p0;
    let bg = null, rowbg = null;
    nodes = nodes.filter((n) => {
      if (n.t === 'cmd' && (n.name === 'cellcolor' || n.name === 'rowcolor') && n.args.length) {
        const c = this.colorArg(ctx, n.args.length > 1 ? n.args[0] : null, n.args[n.args.length - 1]);
        if (n.name === 'cellcolor') bg = c; else rowbg = c;
        return false;
      }
      return !(n.t === 'cmd' && /^(columncolor|rowcolors|arrayrulecolor|hiderowcolors|showrowcolors)$/.test(n.name));
    });
    // detect \multicolumn / \multirow
    const vis = nodes.filter((n) => !(n.t === 'comment' || (n.t === 'text' && !ctx.src.slice(n.s, n.e).trim())));
    let span = 1, align = (cols[ci] && cols[ci].align) || 'l', inner = nodes, pos = null, rowsN = 1, rot = 0, vpos = null;
    if (vis.length === 1 && vis[0].t === 'cmd' && vis[0].name === 'multicolumn' && vis[0].args[2]) {
      const mc = vis[0];
      span = parseInt(this.argText(ctx, mc.args[0]), 10) || 1;
      const sp = parseColSpec(this.argText(ctx, mc.args[1]));
      if (sp[0]) align = sp[0].align;
      inner = mc.args[2].nodes;
      pos = mc.args[2].is;
    } else if (vis.length === 1 && vis[0].t === 'cmd' && vis[0].name === 'multirow') {
      const a = vis[0].args.filter(Boolean).pop();
      inner = a.nodes; pos = a.is;
    }
    // (B7) a \multirow inside the \multicolumn too, and how many rows it covers
    // (\multirow[vpos]{n}[struts]{width}[move]{text}); words turned whole by \rotatebox{90} or {270}
    const own = (ns) => ns.filter((n) => !(n.t === 'comment' || (n.t === 'text' && !ctx.src.slice(n.s, n.e).trim())));
    let iv = own(inner), mr = vis.length === 1 && vis[0].t === 'cmd' && vis[0].name === 'multirow' ? vis[0] : null;
    if (!mr && iv.length === 1 && iv[0].t === 'cmd' && iv[0].name === 'multirow' && iv[0].args[5]) { mr = iv[0]; inner = mr.args[5].nodes; pos = mr.args[5].is; iv = own(inner); }
    if (mr && mr.args[1]) {
      rowsN = parseInt(this.argText(ctx, mr.args[1]), 10) || 1;
      if (mr.args[0]) vpos = this.argText(ctx, mr.args[0]).trim();
    }
    if (iv.length === 1 && iv[0].t === 'cmd' && iv[0].name === 'rotatebox' && iv[0].args[2]) {
      const ang = ((parseInt(this.argText(ctx, iv[0].args[1]), 10) % 360) + 360) % 360;
      if (ang === 90 || ang === 270) { rot = ang; inner = iv[0].args[2].nodes; pos = iv[0].args[2].is; }
    }
    this.inCell++;
    let inl;
    try { inl = this.inl(inner, ctx, fns); } finally { this.inCell--; }
    trimInl(inl);
    if (!inl.length) {
      // (a cell of spaces only: what is typed there goes after its line's end, or after the
      // space after its &, so "& x &" and a new row's "\nx &" come out as a person writes them)
      let p = pos != null ? pos : (nodes.length ? nodes[0].s : p0 != null ? p0 : null);
      // (the spaces around it, the ones a command before it took in too, at most 200 each way)
      if (pos == null && p != null && nodes.every((n) => n.t === 'text' && !ctx.src.slice(n.s, n.e).trim())) {
        const src = ctx.src;
        let a = p, z = nodes.length ? nodes[nodes.length - 1].e : p;
        while (a > 0 && a > p - 200 && /[ \t\r\n]/.test(src[a - 1])) a--;
        while (z < src.length && z < p + 200 && /[ \t\r\n]/.test(src[z])) z++;
        const t = src.slice(a, z), nl = t.lastIndexOf('\n');
        p = a + (nl >= 0 ? nl + 1 : t[0] === ' ' ? 1 : 0);
      }
      if (p != null) inl.push({ k: 'seg', f: ctx.f, t: '​', map: [p, p], ph: true });
    }
    const col = cols[ci] || {};
    const out = { inl, span, align, bg: bg || (col.bg ? (col.bg.model ? colorValue(col.bg.model, col.bg.value) || col.bg.value : this.named(col.bg.value) || col.bg.value) : null), rowbg };
    if (rowsN > 1) out.rows = Math.min(rowsN, 200);
    if (rot) out.rot = rot;
    if (vpos) out.vpos = vpos;
    if (col.bold) out.bold = true;
    if (span === 1 && col.palign) out.palign = col.palign;
    if (col.valign) out.valign = col.valign;
    return out;
  }

  // ---- display math -----------------------------------------------------------
  displayMath(nd, ctx, envName) {
    const inner = ctx.src.slice(nd.raw ? nd.be : nd.is, nd.raw ? nd.es : nd.ie);
    const is = nd.raw ? nd.be : nd.is, ie = nd.raw ? nd.es : nd.ie;
    const env = envName || (nd.delim === '$$' ? '$$' : '\\[');
    const base = env.replace(/\*$/, '');
    const star = /\*$/.test(env) || env === '$$' || env === '\\[' || base === 'displaymath' || base === 'math';
    let rows = [];
    let multi = ['align', 'flalign', 'eqnarray', 'alignat', 'gather', 'multline'].includes(base);
    const tags = [];
    const out = [];
    if (multi) {
      const rs = splitRows(inner);
      // amsmath's \intertext{words} (\shortintertext) at a row's start: a line of text across the
      // display between its rows, as TeX sets it. KaTeX knows neither, and written as \text{} (as
      // tex keeps it, for Word and the rest) the words stood inside the row, before its formula.
      // The rows on each side are drawn as displays of their own, the words between (parts).
      const inter = new Map();
      rs.forEach((r, k) => {
        const m = /^\s*\\(?:short)?intertext\s*\{([^{}]*)\}/.exec(inner.slice(r.s, r.e));
        if (m) inter.set(k, m[1]);
      });
      rs.forEach((r, k) => {
        let t = inner.slice(r.s, r.e);
        const info = this.rowInfo(t, ctx);
        t = info.tex;
        let tag = null;
        if (base === 'multline') {
          if (k === rs.length - 1 && !star && !info.notag) tag = info.tag ?? this.eqNumber();
          else if (info.tag) tag = info.tag;
        } else if (info.tag != null) tag = info.tag;
        else if (!star && !info.notag && t.trim() !== '') tag = this.eqNumber();
        for (const key of info.labels) { this.lastTarget = { num: tag || '', kind: 'equation' }; this.label(key, ctx, nd.s); }
        if (base === 'eqnarray') t = t.replace(/&\s*([^&]*?)\s*&/, '&$1 ');
        out.push(t + (tag != null ? ' \\tag{' + tag + '}' : ''));
        if (tag != null) tags.push(tag);
      });
      let envOut = base === 'gather' || base === 'multline' ? 'gather*' : base === 'alignat' ? 'alignat*' : 'align*';
      let tex;
      if (base === 'alignat') {
        const m = /^\s*\{\s*(\d+)\s*\}/.exec(ctx.src.slice(nd.nameEnd, nd.be));
        tex = '\\begin{alignat*}{' + (m ? m[1] : (nd.args[0] ? this.argText(ctx, nd.args[0]) : '1')) + '}' + out.join('\\\\') + '\\end{alignat*}';
      } else tex = '\\begin{' + envOut + '}' + out.join('\\\\') + '\\end{' + envOut + '}';
      this.use('M' + tags.join(','));
      let parts = null;
      if (inter.size && base !== 'alignat') {
        parts = [];
        let from = 0;
        const cut = (k) => { const t = out[k], w = '\\text{' + inter.get(k) + '}', i = t.indexOf(w); return i >= 0 && !t.slice(0, i).trim() ? t.slice(i + w.length) : null; };
        const rows = (a, b) => { const g = []; for (let j = a; j < b; j++) { const t = inter.has(j) ? cut(j) : out[j]; if (t == null) return false; if (t.trim()) g.push(t); } if (g.length) parts.push({ tex: '\\begin{' + envOut + '}' + g.join('\\\\') + '\\end{' + envOut + '}' }); return true; };
        let ok = true;
        for (const k of [...inter.keys()].sort((x, y) => x - y)) { ok = ok && rows(from, k); parts.push({ text: inter.get(k) }); from = k; }
        ok = ok && rows(from, out.length);
        if (!ok) parts = null;
        else this.use('I' + JSON.stringify([...inter]));
      }
      return { type: 'math', f: ctx.f, s: nd.s, e: nd.e, is, ie, env, tex, tags, ...(parts ? { parts } : {}) };
    }
    const info = this.rowInfo(inner, ctx);
    let tag = info.tag;
    if (tag == null && !star && !info.notag) tag = this.eqNumber();
    for (const key of info.labels) { this.lastTarget = { num: tag || '', kind: 'equation' }; this.label(key, ctx, nd.s); }
    const tex = info.tex + (tag != null ? ' \\tag{' + tag + '}' : '');
    if (tag != null) tags.push(tag);
    this.use('M' + tags.join(','));
    return { type: 'math', f: ctx.f, s: nd.s, e: nd.e, is, ie, env, tex, tags };
  }

  rowInfo(t, ctx) {
    const labels = [];
    let tag = null, notag = false;
    t = t.replace(/\\label\s*\{([^}]*)\}/g, (m, k) => { labels.push(k); return ''; });
    t = t.replace(/\\(nonumber|notag)\b/g, () => { notag = true; return ''; });
    t = t.replace(/\\tag\*?\s*\{([^}]*)\}/g, (m, k) => { tag = k; return ''; });
    t = this.mathRefs(t);
    return { tex: t, labels, tag, notag };
  }

  mathRefs(t) {
    t = t.replace(/\\(eqref|ref|cref|Cref|autoref)\s*\{([^}]*)\}/g, (m, cmd, key) => {
      const L = this.lookupLabel(key.split(',')[0]);
      this.use('r' + key + (L ? L.num : '?'));
      const n = L ? L.num : '??';
      return cmd === 'eqref' ? '\\text{(' + n + ')}' : '\\text{' + n + '}';
    });
    t = t.replace(/\\intertext\s*\{([^}]*)\}/g, '\\text{$1}');
    t = t.replace(/\\(shortintertext)\s*\{([^}]*)\}/g, '\\text{$2}');
    // KaTeX takes \textcolor{#RRGGBB}{..} and CSS names: a colour given by its numbers
    // (\textcolor[HTML]{C00000}) or defined in the preamble goes in as its value
    if (t.includes('color')) t = t.replace(/\\(textcolor|color|colorbox)\s*(?:\[([^\]{}]*)\])?\s*\{([^{}]*)\}/g, (m, cmd, model, spec) => {
      const v = model != null ? colorValue(model, spec) : this.named(spec.trim());
      return v ? '\\' + cmd + '{' + v + '}' : m;
    });
    return t;
  }

  // ---- inline conversion --------------------------------------------------------
  // (inlDepth: how deep the lines' groups stand, so an unclosed $ that ran out of its group is
  // forgotten at its paragraph's end: dollarOpen, below)
  inl(nodes, ctx, fns, out = []) {
    this.inlDepth = (this.inlDepth || 0) + 1;
    try { const r = this.inlBody(nodes, ctx, fns, out); if (this.opts.fnpct) fnpctSwap(r); return r; } finally { if (!--this.inlDepth) this.dollarOpen = false; }
  }
  inlBody(nodes, ctx, fns, out = []) {
    const acc = new Acc(out, ctx);
    // \selectlanguage{arabic} in the middle of a line (and bidi's \setRTL): the words after it,
    // up to the next one or the line's end, turn. They are one run beside the others, a wrapper
    // only where they run another way than the line did at its start (base); `out` is then the
    // run's own list. The direction stays for what follows (flow reads it for the next
    // paragraph) until the group or the environment it is in ends. Runs are made here in the
    // loop, never by a call per switch: 550 switches in one paragraph overflowed the stack.
    const top = out, base = this.dir;
    let run = null;
    const closeRun = () => {
      if (!run) return;
      if (run.kids.some((x) => x.k !== 'seg' || x.t.trim())) top.push(run); else top.push(...run.kids);
      run = null;
    };
    for (let k = 0; k < nodes.length; k++) {
      const nd = nodes[k];
      // (an unclosed $ in the group or the format just before: TeX takes its closing brace out,
      // "Extra }, or forgotten $", and reads on in math to the paragraph's end: the rest drawn as
      // that formula, as at the top: verification W4)
      if (this.dollarOpen) {
        this.dollarOpen = false;
        const pv = nodes[k - 1];
        if (pv && (pv.t === 'group' || (pv.t === 'cmd' && /^(?:text(?:bf|it|sl|sc|tt|sf|rm|up|md|normal|color|superscript|subscript)|emph|underline|enquote)$/.test(pv.name)))) {
          let e = nodes[nodes.length - 1].e;
          while (e > nd.s && /\s/.test(ctx.src[e - 1])) e--;
          if (e > nd.s) {
            acc.flush();
            out.push(this.atom(ctx, { k: 'math', s: nd.s, e, is: nd.s, ie: e, tex: this.mathRefs(ctx.src.slice(nd.s, e)), display: false, unclosed: true }));
            this.use('m');
            this.dollarOpen = true;
            break;
          }
          this.dollarOpen = true;
        }
      }
      // (a register's assignment inside a line or a group, {\fboxsep=0pt\fbox{..}}: its value is no
      // text, as at a paragraph's start (flow); it was drawn "=0pt": review N4)
      if (nd.t === 'cmd' && ASSIGN.has(nd.name) && nodes[k + 1] && nodes[k + 1].t === 'text') {
        const nx = nodes[k + 1], m = ASSIGN_VALUE.exec(ctx.src.slice(nx.s, Math.min(nx.e, nx.s + 80)));
        if (m) { nodes = nodes.slice(); if (nx.s + m[0].length < nx.e) nodes[k + 1] = { ...nx, s: nx.s + m[0].length }; else nodes.splice(k + 1, 1); }
      }
      const decl = nd.t === 'cmd' ? this.declDir(nd, ctx) : null;
      if (decl) {
        if (decl === this.dir) continue;
        acc.flush();
        closeRun();
        this.dir = decl;
        if (decl !== base) run = { k: 'sty', st: 'dir', dir: decl, kids: [], f: ctx.f, decl: true };
        out = acc.out = run ? run.kids : top;
        continue;
      }
      switch (nd.t) {
        case 'text': this.text(nd, ctx, acc); break;
        // (a blank line in a footnote: a paragraph of its own, drawn as a break, see footnote below)
        // (par: a paragraph of its own, which Word gets as one: src/wordast.js)
        case 'par': if (this.fnPar) { acc.flush(); out.push(this.atom(ctx, { k: 'br', s: nd.s, e: nd.e, par: true })); } else acc.ch(' ', nd.s, nd.e); break;
        case 'comment': acc.flush(); break;
        case 'special': {
          // (a $ with no closing $: TeX reads on in math to the paragraph's end and stops there,
          // "Missing $ inserted"; drawn so, a formula to there marked as the error, where
          // it drew a "$" chip and the words after it as text)
          if (nd.ch === '$' && nd.err) {
            // (and past the group it stands in, to the paragraph's end: the loop above, a level out)
            this.dollarOpen = true;
            let e = k + 1 < nodes.length ? nodes[nodes.length - 1].e : nd.e;
            while (e > nd.e && /\s/.test(ctx.src[e - 1])) e--;
            if (e > nd.e) {
              acc.flush();
              out.push(this.atom(ctx, { k: 'math', s: nd.s, e, is: nd.e, ie: e, tex: this.mathRefs(ctx.src.slice(nd.e, e)), display: false, unclosed: true }));
              this.use('m');
              k = nodes.length;
              break;
            }
          }
          if (nd.ch === '~') acc.ch(' ', nd.s, nd.e);
          else { acc.flush(); out.push(this.chip(ctx, nd.s, nd.e, nd.ch, nd.err ? 'Unbalanced ' + nd.ch : 'Special character ' + nd.ch + ' is only valid in math or tables', true)); }
          break;
        }
        case 'stray': acc.flush(); out.push(this.chip(ctx, nd.s, nd.e, /^begin/.test(nd.name) ? '\\' + nd.name : '\\end{' + nd.name + '}', /^begin/.test(nd.name) ? 'Environment is never closed' : 'Unmatched \\end', true)); break;
        case 'math': {
          acc.flush();
          const tex = this.mathRefs(ctx.src.slice(nd.is, nd.ie).replace(/\\label\s*\{[^}]*\}/g, ''));
          out.push(this.atom(ctx, { k: 'math', s: nd.s, e: nd.e, is: nd.is, ie: nd.ie, tex, display: false }));
          this.use('m');
          break;
        }
        case 'verb': {
          acc.flush();
          // (\lstinline and \mintinline: typed in where they stand, as before they were read as
          // code, in a typewriter run whose letters are the source's one for one; \verb an atom)
          if (/^\\(?:lstinline|mintinline)(?![A-Za-z])/.test(ctx.src.slice(nd.s, nd.s + 12))) {
            const kids = [], code = new Acc(kids, ctx);
            for (let p = nd.is; p < nd.ie; p++) code.ch(ctx.src[p], p, p + 1);
            code.flush();
            if (!kids.length) kids.push(this.ph(ctx, nd.is));
            out.push(this.styAtom(ctx, { k: 'sty', st: 'tt', kids, s: nd.s, e: nd.e, is: nd.is, ie: nd.ie, cmd: 'lstinline' }));
          } else out.push(this.atom(ctx, { k: 'verb', s: nd.s, e: nd.e, text: ctx.src.slice(nd.is, nd.ie) }));
          break;
        }
        case 'group': {
          acc.flush();
          if (!nd.nodes.length) break;
          // (a \selectlanguage inside the group ends with it)
          const dirWas = this.dir;
          const kids = this.inl(nd.nodes, ctx, fns);
          this.dir = dirWas;
          out.push(...kids);
          break;
        }
        case 'env': {
          acc.flush();
          if (nd.name === 'math') {
            const tex = this.mathRefs(ctx.src.slice(nd.be, nd.es));
            out.push(this.atom(ctx, { k: 'math', s: nd.s, e: nd.e, is: nd.be, ie: nd.es, tex, display: false }));
          } else if (/^(tabular|array)$/.test(nd.name)) {
            // in a table's cell the inner table is drawn (read only; edited as source)
            const table = this.inCell && nd.name === 'tabular' && nd.nodes && !hasCmd(nd.nodes, 'footnote') ? this.tabular(nd, ctx, []) : null;
            if (table && table.rows.some((r) => !r.empty)) out.push(this.atom(ctx, { k: 'chip', s: nd.s, e: nd.e, text: 'table', title: 'A table in a table cell. Click to edit its source.', plain: true, table }));
            else out.push(this.chip(ctx, nd.s, nd.e, 'table', 'Inline tabular'));
          } else if (nd.name === 'picture' && nd.nodes) {
            const pic = this.picture(nd, ctx);
            fns.push(...pic.fns); delete pic.fns;
            out.push(this.atom(ctx, { k: 'pic', s: nd.s, e: nd.e, ...pic }));
          } else if (this.inCell && /^(itemize|enumerate)$/.test(nd.name) && nd.nodes && this.cellList(nd, ctx)) {
            out.push(this.atom(ctx, { k: 'chip', s: nd.s, e: nd.e, text: 'list', title: 'A list in a table cell. Click to edit its source.', plain: true, list: this.cellList(nd, ctx, true) }));
          } else {
            // In a line of text. A language or direction environment turns its words (the page
            // keeps it as a wrapper, so Enter inside it closes and opens it again as for \textbf);
            // CJK and every other environment show their text as it is.
            const wrap = nd.nodes ? this.dirEnv(nd, ctx) : null;
            const dirWas = this.dir;
            const turn = wrap && wrap.dir && !(wrap.dir === 'ltr' && dirWas === 'ltr');
            if (turn) this.dir = wrap.dir;
            const kids = nd.nodes ? this.inl(nd.nodes, ctx, fns) : [];
            this.dir = dirWas;
            if (turn) {
              if (!kids.length) kids.push(this.ph(ctx, nd.be));
              out.push(this.styAtom(ctx, { k: 'sty', st: 'dir', dir: wrap.dir, kids, s: nd.s, e: nd.e, is: nd.be, ie: nd.es, cmd: nd.name }));
            } else out.push(...kids);
          }
          break;
        }
        case 'cmd': {
          const consumed = this.cmd(nd, ctx, fns, acc, out, nodes, k);
          if (consumed) { closeRun(); return top; }
          // (the rest of an unbraced \input's name, which the parser left as the next text)
          if (this._inputEat) {
            const eat = this._inputEat;
            this._inputEat = null;
            if (eat.cut) { nodes = nodes.slice(); nodes[eat.cut] = { ...nodes[eat.cut], s: eat.end }; k = eat.cut - 1; }
            else k += eat.skip;
          }
          break;
        }
        default: break;
      }
    }
    acc.flush();
    closeRun();
    return top;
  }

  chip(ctx, s, e, text, title, err) { return this.atom(ctx, { k: 'chip', s, e, text, title, err: !!err }); }

  atom(ctx, a) {
    a.f = ctx.f;
    if (ctx.pm) {
      const s = ctx.pm[a.s], e = ctx.pm[a.e - 1];
      // made by a macro's own text (its \newcommand body, not an argument): nothing of it is in
      // the file at the call site, so it is shown but not edited there. Its inner range is cleared
      // too: left as offsets into the macro's text, an edit of the formula wrote them into the file
      // at those numbers (\documentcla+1ss).
      if (s < 0 || e < 0) { a.ro = true; a.s = -1; a.e = -1; if (a.is != null) { a.is = -1; a.ie = -1; } }
      else { a.s = s; a.e = e + 1; if (a.is != null) { a.is = ctx.pm[a.is]; a.ie = ctx.pm[a.ie - 1] + 1; if (a.is < 0 || a.ie <= 0) a.ro = true; } }
    }
    return a;
  }

  text(nd, ctx, acc) {
    const de = this.opts.lang === 'de';
    // (RUST-PLAN B3: the Rust text runs where the page loaded them; text under a macro's position
    // map stays JavaScript)
    if (NATIVE_RUNS && !ctx.pm && !acc.ctx.pm && NATIVE_RUNS.text(ctx.src, nd.s, nd.e, de, acc)) return;
    textRun(ctx.src, nd.s, nd.e, de, acc);
  }

  cmd(nd, ctx, fns, acc, out, nodes, k) {
    const name = nd.name;
    const A = (i) => this.argText(ctx, nd.args[i]);
    if (nd.accent) {
      const a = nd.args[0];
      let base = '';
      if (a) {
        if (a.nodes.length === 1 && a.nodes[0].t === 'cmd' && a.nodes[0].name in CHARS) base = CHARS[a.nodes[0].name];
        else base = texToPlain(ctx.src.slice(a.is, a.ie));
      }
      if (base === 'ı') base = 'i';
      if (base === 'ȷ') base = 'j';
      const ch = base ? (base.slice(0, 1) + ACCENTS[name]).normalize('NFC') + base.slice(1) : ACCENTS[name];
      acc.ch(ch, nd.s, nd.e);
      return false;
    }
    if (name in CHARS && !(this.textMacros.has(name))) {
      const v = CHARS[name];
      if (v.length >= 1 && v.length <= 2) acc.ch(v, nd.s, nd.e);
      return false;
    }
    // (\par and \endgraf in a footnote: a paragraph of its own there, as a blank line is; Enter
    // writes \endgraf where the footnote stands in another command's braces, see app.js enter)
    if (name === '\\' || name === 'newline' || name === 'linebreak' || (this.fnPar && (name === 'par' || name === 'endgraf'))) {
      acc.flush();
      if (this.inTable) return false;
      out.push(this.atom(ctx, { k: 'br', s: nd.s, e: nd.e, ...(name === 'par' || name === 'endgraf' ? { par: true } : {}) }));
      return false;
    }
    const turn = this.dirCmd(nd, ctx);
    if (turn) {
      acc.flush();
      const [d, a] = turn;
      // left to right inside left to right changes nothing: its words are words of the line
      if (d === 'ltr' && this.dir === 'ltr') { out.push(...this.inl(a.nodes, ctx, fns)); return false; }
      const dirWas = this.dir;
      this.dir = d;
      const kids = this.inl(a.nodes, ctx, fns);
      this.dir = dirWas;
      if (!kids.length) kids.push(this.ph(ctx, a.is));
      out.push(this.styAtom(ctx, { k: 'sty', st: 'dir', dir: d, kids, s: nd.s, e: nd.e, is: a.is, ie: a.ie, cmd: name }));
      return false;
    }
    // graphicx's \scalebox{x}[y]{...} around a picture and \rotatebox[...]{angle}{...}: drawn scaled
    // and turned (B8: Flip Vertical writes \scalebox{1}[-1]{...}); a \scalebox of words is the Font
    // group's below
    const onlyPic = (g, d = 0) => {
      const sol = g && g.nodes ? g.nodes.filter((x) => !(x.t === 'text' && !ctx.src.slice(x.s, x.e).trim()) && x.t !== 'comment') : [];
      if (sol.length !== 1 || sol[0].t !== 'cmd' || d > 20) return false;
      if (sol[0].name === 'includegraphics') return true;
      return /^(reflectbox|scalebox|rotatebox|fbox)$/.test(sol[0].name) && onlyPic(sol[0].args.filter((x) => x && !x.o).pop(), d + 1);
    };
    if ((name === 'rotatebox' || (name === 'scalebox' && onlyPic(nd.args.filter((x) => x && !x.o).pop()))) && nd.args.filter((x) => x && !x.o).length >= 2) {
      acc.flush();
      const ms = nd.args.filter((x) => x && !x.o), a = ms[ms.length - 1];
      const n1 = parseFloat(this.argText(ctx, ms[0])), o = name === 'scalebox' ? nd.args.find((x) => x && x.o) : null;
      const xf = name === 'scalebox' ? { sx: Number.isFinite(n1) ? n1 : 1, sy: o && Number.isFinite(parseFloat(this.argText(ctx, o))) ? parseFloat(this.argText(ctx, o)) : (Number.isFinite(n1) ? n1 : 1) } : { rot: Number.isFinite(n1) ? n1 : 0 };
      const kids = this.inl(a.nodes, ctx, fns);
      if (!kids.length) kids.push(this.ph(ctx, a.is));
      if (xf.sx != null && (Math.abs(xf.sx) !== 1 || Math.abs(xf.sy) !== 1)) {
        const put = (ks, d) => { for (const y of ks) { if (d > 20) return; if (y.k === 'img') y.outer = { sx: Math.abs(xf.sx) * ((y.outer && y.outer.sx) || 1), sy: Math.abs(xf.sy) * ((y.outer && y.outer.sy) || 1) }; else if (y.kids) put(y.kids, d + 1); } };
        put(kids, 0);
      }
      out.push(this.styAtom(ctx, { k: 'sty', st: 'xf', xf, kids, s: nd.s, e: nd.e, is: a.is, ie: a.ie, cmd: name }));
      return false;
    }
    // a size or a family for the rest of the group, as the Font group writes them:
    // {\fontsize{14}{17}\selectfont ...}, {\fontfamily{ppl}\selectfont ...}, {\fontspec{TeX Gyre Pagella} ...}
    if ((name === 'fontsize' && nd.args[1]) || (name === 'fontfamily' && nd.args[0]) || (name === 'fontspec' && nd.args[1])) {
      acc.flush();
      const kids = this.inl(nodes.slice(k + 1), ctx, fns);
      if (name === 'fontsize') { const pt = parseFloat(A(0)); out.push({ k: 'sty', st: 'fs', fs: pt > 0 && pt < 400 ? pt : null, kids, f: ctx.f, decl: true }); }
      else { const look = fontLook(A(name === 'fontspec' ? 1 : 0)); out.push({ k: 'sty', st: look ? 'ff-' + look : 'ff', kids, f: ctx.f, decl: true }); }
      return true;
    }
    // a family fontspec's \newfontfamily\headfont{TeX Gyre Heros} named (XeLaTeX and LuaLaTeX
    // documents): {\headfont words} switches the font for the rest of the group, as \fontspec does,
    // not a command the page does not know
    // (\headfont{words} too: the braces are a group of the text, not an argument, as TeX reads them)
    if (this.fontFamilies().has(name) && nd.args.every((a) => a && a.nodes && !a.o)) {
      acc.flush();
      const kids = [];
      for (const a of nd.args) this.inl(a.nodes, ctx, fns, kids);
      this.inl(nodes.slice(k + 1), ctx, fns, kids);
      const look = this.fontFamilies().get(name);
      out.push({ k: 'sty', st: look ? 'ff-' + look : 'ff', kids, f: ctx.f, decl: true });
      return true;
    }
    // ruby (luatexja-ruby, the ruby package): the reading above its base, as the title the page shows
    if (name === 'ruby' && nd.args[1] && nd.args[2]) {
      acc.flush();
      const a = nd.args[1], kids = this.inl(a.nodes, ctx, fns);
      if (!kids.length) kids.push(this.ph(ctx, a.is));
      out.push(this.styAtom(ctx, { k: 'sty', st: 'ruby', kids, s: nd.s, e: nd.e, is: a.is, ie: a.ie, cmd: name, title: texToPlain(A(2)).replace(/\|/g, '') }));
      return false;
    }
    // a run moved up or down, or scaled across: \raisebox{2pt}{..}, \scalebox{1.2}[1]{..}
    if ((name === 'raisebox' || name === 'scalebox') && nd.args[0] && nd.args[nd.args.length - 1]) {
      acc.flush();
      const a = nd.args[nd.args.length - 1], kids = this.inl(a.nodes, ctx, fns);
      if (!kids.length) kids.push(this.ph(ctx, a.is));
      const v = name === 'raisebox' ? parseLen(A(0), this.opts.pt) : parseFloat(A(0));
      const x = { k: 'sty', st: name === 'raisebox' ? 'raise' : 'scale', kids, s: nd.s, e: nd.e, is: a.is, ie: a.ie, cmd: name };
      if (typeof v === 'number' && Number.isFinite(v)) x[name === 'raisebox' ? 'raise' : 'scale'] = v;
      out.push(this.styAtom(ctx, x));
      return false;
    }
    if (name in STY && nd.args.some(Boolean)) {
      acc.flush();
      const a = nd.args.filter(Boolean).pop();
      if (name === 'foreignlanguage') { out.push(...this.inl(a.nodes, ctx, fns)); return false; }
      const kids = this.inl(a.nodes, ctx, fns);
      if (!kids.length) kids.push(this.ph(ctx, a.is));
      const x = { k: 'sty', st: STY[name], kids, s: nd.s, e: nd.e, is: a.is, ie: a.ie, cmd: name };
      // the highlighter's colour (\hl[green]{..}, the Font group's \hl); microtype's tracking
      // (xcolor's own names as their values: the highlighter is drawn in the colour TeX prints)
      if (name === 'hl' && nd.args[0] && nd.args[0] !== a) { const c = this.colorArg(ctx, null, nd.args[0]); x.color = Object.hasOwn(XC, c) ? '#' + XC[c] : c; }
      // (an underline in a colour of its own, \culine{red}{..}: the line's colour, not the words')
      if (name === 'culine' && nd.args[0] && nd.args[0] !== a) x.color = this.colorArg(ctx, null, nd.args[0]);
      if (name === 'textls') { const t = nd.args[0] && nd.args[0] !== a ? parseFloat(A(0)) : 100; if (Number.isFinite(t)) x.ls = t; }
      // (an \fbox with no gap: \fboxsep set to 0pt just before it, as Picture Border writes it;
      // an \fbox around one minipage, Insert › Text Box: a box of the minipage's width)
      if (name === 'fbox') { const sol = a.nodes.filter((n) => !(n.t === 'text' && !ctx.src.slice(n.s, n.e).trim()) && n.t !== 'comment'); if (sol.length === 1 && sol[0].t === 'env' && sol[0].name === 'minipage') { const wa = sol[0].args.filter((z) => z && !z.o).pop(); x.mp = wa ? this.argText(ctx, wa).trim().slice(0, 80) : '\\linewidth'; } }
      if (name === 'fbox' && /\\fboxsep(=0(pt)?|\}?\{0(pt|cm|mm|bp)?\})$/.test(ctx.src.slice(Math.max(0, nd.s - 160), nd.s).replace(/\\setlength\{?\\fboxrule\}?\{[^{}]{0,30}\}|\\fboxrule=?[0-9.]+\s*(pt|bp|mm|cm|in)|\\color(\[[^\]]{0,10}\])?\{[^{}]{0,40}\}|\s+/g, ''))) x.tight = true;
      // (R3) the border's weight, \setlength{\fboxrule}{1pt} before it in its group (Picture Border's arrow)
      if (name === 'fbox') { const r = /\\setlength\{?\\fboxrule\}?\{([^{}]{1,30})\}\s*$/.exec(ctx.src.slice(Math.max(0, nd.s - 160), nd.s).replace(/\\color(\[[^\]]{0,10}\])?\{[^{}]{0,40}\}\s*$/, '')); const v = r ? parseLen(r[1], this.opts.pt) : null; if (typeof v === 'number' && v >= 0) x.rule = Math.min(20, v); }
      out.push(this.styAtom(ctx, x));
      return false;
    }
    if (name in DECL) {
      acc.flush();
      const rest = nodes.slice(k + 1);
      const kids = this.inl(rest, ctx, fns);
      out.push({ k: 'sty', st: DECL[name], kids, f: ctx.f, decl: true });
      return true;
    }
    if (name === 'color' && nd.args[1]) {
      acc.flush();
      const rest = nodes.slice(k + 1);
      const kids = this.inl(rest, ctx, fns);
      out.push({ k: 'sty', st: 'color', color: this.colorArg(ctx, nd.args[0], nd.args[1]), kids, f: ctx.f, decl: true });
      return true;
    }
    if ((name === 'textcolor' || name === 'colorbox') && nd.args[2]) {
      acc.flush();
      const a = nd.args[2];
      const kids = this.inl(a.nodes, ctx, fns);
      if (!kids.length) kids.push(this.ph(ctx, a.is));
      out.push(this.styAtom(ctx, { k: 'sty', st: name === 'colorbox' ? 'bg' : 'color', color: this.colorArg(ctx, nd.args[0], nd.args[1]), kids, s: nd.s, e: nd.e, is: a.is, ie: a.ie, cmd: name }));
      return false;
    }
    if (name === 'footnote' || (name === 'thanks')) {
      acc.flush();
      const a = name === 'footnote' ? nd.args[1] : nd.args[0];
      let num;
      if (name === 'thanks' || this.thanksMode) { this.c.thanks++; num = FN_SYMS[(this.c.thanks - 1) % FN_SYMS.length]; }
      else if (nd.args[0]) { num = texToPlain(A(0)); }
      // (numbered within the chapter or section where the preamble says so: 1.1, review L10)
      else { this.c.footnote++; num = this.withinPrefix('footnote') + this.counterText(this.c.footnote, this.opts.fnStyle); }
      this.use('f' + num);
      const saveT = this.lastTarget;
      this.lastTarget = { num, kind: 'footnote' };
      // A blank line in a footnote starts a paragraph of its own there, as TeX sets it and as Enter
      // in a footnote writes it: drawn as a break. It was drawn as a space, the paragraphs ran
      // together, and after Enter the caret had no place in the footnote: it showed in the text
      // after the mark while what was typed next went on in the footnote. An empty last paragraph
      // gets a place for the caret.
      const fnWas = this.fnPar;
      this.fnPar = true;
      const kids = a ? this.inl(a.nodes, ctx, fns) : [];
      this.fnPar = fnWas;
      trimInl(kids);
      if (a && !kids.length) kids.push(this.ph(ctx, a.is));
      else if (a && kids[kids.length - 1].k === 'br') kids.push(this.ph(ctx, a.ie));
      this.lastTarget = saveT;
      const th = name === 'thanks' || !!this.thanksMode;
      const mark = this.atom(ctx, { k: 'fn', s: nd.s, e: nd.e, num, is: a ? a.is : null, ie: a ? a.ie : null, ...(th ? { th: true } : {}) });
      if (this.opts.fnMultiple && !th && out.length && out[out.length - 1].k === 'fn') out.push({ k: 'chr', text: ',', cls: 'fnsep' });
      out.push(mark);
      fns.push({ num, inl: kids, f: ctx.f, mark, dir: this.dirOf(), ...(th ? { th: true } : {}) });
      return false;
    }
    if (name === 'footnotemark') { acc.flush(); this.c.footnote++; out.push(this.atom(ctx, { k: 'fn', s: nd.s, e: nd.e, num: this.withinPrefix('footnote') + this.counterText(this.c.footnote, this.opts.fnStyle) })); return false; }
    if (name === 'footnotetext') {
      acc.flush();
      const a = nd.args[1];
      // (its paragraphs drawn apart, as \footnote's are)
      const fnWas = this.fnPar;
      this.fnPar = true;
      const kids = a ? this.inl(a.nodes, ctx, fns) : [];
      this.fnPar = fnWas;
      fns.push({ num: this.withinPrefix('footnote') + this.counterText(this.c.footnote, this.opts.fnStyle), inl: kids, f: ctx.f, dir: this.dirOf() });
      return false;
    }
    // (round 5) biblatex's multi-cites, \parencites(pre)(post)[pre][post]{key}..: one citation,
    // each group with its notes, as biblatex prints it ("(A 2001, p. 1; B 2002)"); parser.js reads
    // the groups (SIG, 'pp' and up to ten 'oog')
    if (MULTI_CITES.test(name)) {
      acc.flush();
      const T = (a) => (a ? texToPlain(this.argText(ctx, a)) : '');
      const groups = [];
      for (let q = 2; q + 2 < nd.args.length && nd.args[q + 2]; q += 3) {
        const keys = this.argText(ctx, nd.args[q + 2]).split(',').map((x) => x.trim()).filter(Boolean);
        const o1 = nd.args[q], o2 = nd.args[q + 1];
        groups.push({ keys, pre: o1 && o2 ? T(o1) : '', post: o2 ? T(o2) : T(o1) });
      }
      const all = groups.flatMap((g) => g.keys);
      for (const key of all) if (!this.citeSet.has(key)) { this.citeSet.add(key); this.cites.push(key); }
      const gp = nd.args[0] && nd.args[1] ? T(nd.args[0]) : '', gq = nd.args[1] ? T(nd.args[1]) : T(nd.args[0]);
      const { text, missing } = this.multiCiteText(name, groups, gp, gq);
      this.use('c' + text);
      out.push(this.atom(ctx, { k: 'cite', s: nd.s, e: nd.e, text, keys: all, cmd: name, missing }));
      return false;
    }
    if (CITE_CMDS.has(name)) {
      acc.flush();
      const keysRaw = A(2) || A(0);
      const keyArg = nd.args[2] || nd.args[nd.args.length - 1];
      const keys = (keyArg ? this.argText(ctx, keyArg) : '').split(',').map((s) => s.trim()).filter(Boolean);
      for (const key of keys) if (!this.citeSet.has(key)) { this.citeSet.add(key); this.cites.push(key); }
      const pre = nd.args[0] && nd.args[1] ? texToPlain(A(0)) : '';
      const post = nd.args[1] ? texToPlain(A(1)) : (nd.args[0] ? texToPlain(A(0)) : '');
      const r = this.citeText(name, keys, pre, post);
      this.use('c' + r.text + (r.sup ? '^' + r.sup : ''));
      out.push(this.atom(ctx, { k: 'cite', s: nd.s, e: nd.e, text: r.text, keys, cmd: name + (nd.star ? '*' : ''), missing: r.missing, ...(r.sup ? { sup: r.sup, unskip: !!r.unskip } : {}) }));
      return false;
    }
    if (name === 'nocite') {
      for (const key of A(0).split(',').map((s) => s.trim())) {
        if (key === '*') this.nociteAll = true;
        else if (key && !this.citeSet.has(key)) { this.citeSet.add(key); this.cites.push(key); }
      }
      return false;
    }
    // (R3) Word's fields and document properties as TeX prints them (src/fields.js): a page's
    // number and the pages' count are filled in by the layout once it knows the pages
    const fld = fieldText(this, name, nd, A);
    if (fld) { acc.flush(); this.use('F' + fld.text); out.push(this.atom(ctx, { k: 'chip', s: nd.s, e: nd.e, plain: true, ...fld })); return false; }
    if (REF_CMDS.has(name)) {
      acc.flush();
      const keys = A(0).split(',').map((s) => s.trim()).filter(Boolean);
      const parts = keys.map((key) => {
        const L = this.lookupLabel(key);
        this.use('r' + key + (L ? L.num + L.kind : '?'));
        return { key, L };
      });
      const text = this.refText(name, parts);
      // (\pageref: the number of the page its label is on, written in once the pages are laid out,
      // App.refPages, as TeX writes it from the .aux)
      // (cleveref's \cpageref and \Cpageref: "page" and the number)
      const pc = /^[cC]pageref$/.test(name);
      const pg = (name === 'pageref' || pc) && parts.length === 1 && parts[0].L && parts[0].L.at != null;
      out.push(this.atom(ctx, { k: 'ref', s: nd.s, e: nd.e, text: pg ? '?' : pc ? '??' : text, key: A(0).trim(), cmd: name, missing: parts.some((p) => !p.L), ...(pg ? { pg: true, ...(pc ? { pre: name === 'Cpageref' ? 'Page ' : 'page ' } : {}) } : {}) }));
      return false;
    }
    if (name === 'label') { this.label(A(0), ctx, nd.s); return false; }
    // (round 5) a file read in where words go (in a figure, a cell, a line): its name is no words of
    // the page but one thing, as a paragraph's own \input is when its file is not here. Drawn as
    // words, Bold over a figure made \input{fi\textbf{gures/plot}} and TeX found no file (the
    // corpus's pdfa-paper)
    if ((name === 'input' || name === 'include') && nd.args[0] && nd.args[0].nodes) {
      acc.flush();
      const rest = this.inputRest(ctx, nd, k, nodes);
      if (rest) this._inputEat = rest;
      const path = rest ? rest.name : this.fileArg(ctx, nd), here = this.resolveFile(path, ctx.f, false);
      const end = rest ? rest.end : nd.e;
      out.push(this.atom(ctx, { k: 'chip', s: nd.s, e: end, text: '\\' + name + '{' + path + '}', title: here ? 'The file ' + path + ', read in here' : 'File not loaded. Open it alongside the main file.', err: !here }));
      return false;
    }
    // (R1) a running head's mark: nothing in the text (src/layout.js marks)
    if (name === 'markboth' || name === 'markright') return false;
    if (name === 'index' || name === 'addcontentsline') { this.refMark(nd, ctx); return false; }
    if (name === 'endnote') {
      // (B9) a mark in the text; its words where \printendnotes or \theendnotes prints them
      acc.flush();
      const a = nd.args[1];
      let num;
      if (nd.args[0]) num = texToPlain(A(0));
      else { this.c.endnote = (this.c.endnote || 0) + 1; num = this.counterText(this.c.endnote, this.opts.enStyle); }
      this.use('n' + num);
      const kids = a ? this.inl(a.nodes, ctx, []) : [];
      out.push(this.atom(ctx, { k: 'en', s: nd.s, e: nd.e, num, is: a ? a.is : null, ie: a ? a.ie : null }));
      this.endnotes.push({ num, text: this.plain(kids), parts: this.tocParts(kids), f: ctx.f, s: nd.s });
      return false;
    }
    if (name === 'url' || name === 'nolinkurl') {
      acc.flush();
      out.push(this.atom(ctx, { k: 'url', s: nd.s, e: nd.e, text: A(0), url: A(0) }));
      return false;
    }
    if (name === 'href' && nd.args[1]) {
      acc.flush();
      const a = nd.args[1];
      const kids = this.inl(a.nodes, ctx, fns);
      if (!kids.length) kids.push(this.ph(ctx, a.is));
      out.push(this.styAtom(ctx, { k: 'sty', st: 'link', url: A(0), kids, s: nd.s, e: nd.e, is: a.is, ie: a.ie, cmd: name }));
      return false;
    }
    if (name === 'hyperref' && nd.args[1]) {
      acc.flush();
      const a = nd.args[1];
      out.push(...this.inl(a.nodes, ctx, fns));
      return false;
    }
    if (name === 'hyperlink' && nd.args[1]) { acc.flush(); out.push(...this.inl(nd.args[1].nodes, ctx, fns)); return false; }
    if (name === 'hypertarget' && nd.args[1]) { acc.flush(); out.push(...this.inl(nd.args[1].nodes, ctx, fns)); return false; }
    if (name === 'includegraphics') {
      acc.flush();
      const file = A(1).trim();
      const opts = A(0);
      out.push(this.atom(ctx, { k: 'img', s: nd.s, e: nd.e, file, opts, box: this.box || null }));
      return false;
    }
    // fontawesome5's \faIcon{name} (Insert › Icons): one atom, drawn as the icon
    if ((name === 'faIcon' || name === 'faIcon*') && nd.args.some((x) => x && !x.o)) {
      acc.flush();
      out.push(this.atom(ctx, { k: 'icon', s: nd.s, e: nd.e, name: A(nd.args[0] && nd.args[0].o ? 1 : 0).trim().slice(0, 60) }));
      return false;
    }
    // smartdiagram's \smartdiagram[kind]{items} (Insert › SmartArt): one atom, drawn as its boxes
    if (name === 'smartdiagram' && nd.args.some((x) => x && !x.o)) {
      acc.flush();
      const o = nd.args.find((x) => x && x.o), m = nd.args.filter((x) => x && !x.o).pop();
      // (its \smartdiagramset just before it, SmartArt Design's colours: the page draws them; ss is
      // where it starts, so the object a selection takes in is both)
      const k0 = ctx.pm ? -1 : ctx.src.lastIndexOf('\\smartdiagramset', nd.s), sm = k0 >= 0 && nd.s - k0 < 2000 ? /\\smartdiagramset\s*\{((?:[^{}]|\{[^{}]*\})*)\}\s*$/y.exec(ctx.src.slice(k0, nd.s)) : null;
      out.push(this.atom(ctx, { k: 'smart', s: nd.s, e: nd.e, kind: o ? this.argText(ctx, o).trim().slice(0, 60) : 'flow diagram', items: ctx.src.slice(m.is, m.ie).slice(0, 4000), set: sm ? sm[1] : '', ss: sm ? k0 : nd.s, se: ctx.pm ? nd.e : smartEnd(ctx.src, nd.e) }));
      return false;
    }
    // lettrine's \lettrine[options]{T}{his} (Insert › Drop Cap): the letter dropped over its lines,
    // the rest of the word in small capitals, both typed in place
    if (name === 'lettrine' && nd.args.filter((x) => x && !x.o).length >= 2) {
      acc.flush();
      const ms = nd.args.filter((x) => x && !x.o), o = nd.args.find((x) => x && x.o);
      const ot = o ? this.argText(ctx, o) : '';
      const ln = /(?:^|,)\s*lines\s*=\s*(\d+)/.exec(ot), hang = /(?:^|,)\s*lhang\s*=\s*([\d.]+)/.exec(ot);
      const k1 = this.inl(ms[0].nodes, ctx, fns), k2 = this.inl(ms[1].nodes, ctx, fns);
      if (!k1.length) k1.push(this.ph(ctx, ms[0].is));
      const y = this.styAtom(ctx, { k: 'sty', st: 'dropcap', kids: k1, s: nd.s, e: nd.e, is: ms[0].is, ie: ms[0].ie, cmd: name });
      y.lines = ln ? Math.max(2, Math.min(10, +ln[1])) : 2;
      if (hang && +hang[1] > 0) y.hang = Math.min(1, +hang[1]);
      out.push(y);
      if (k2.length) out.push(this.styAtom(ctx, { k: 'sty', st: 'sc', kids: k2, s: ms[1].s, e: ms[1].e, is: ms[1].is, ie: ms[1].ie, cmd: 'lettrine' }));
      return false;
    }
    // (R3) hyperref's form fields (Word's content controls, src/forms.js): the label, then the box
    // the PDF reader fills in, as wide as hyperref makes it
    if ((name === 'TextField' || name === 'CheckBox' || name === 'ChoiceMenu') && nd.args.some((x) => x && !x.o)) {
      acc.flush();
      const o = nd.args.find((x) => x && x.o), ms = nd.args.filter((x) => x && !x.o);
      const F = readField(name, o ? this.argText(ctx, o) : '');
      const w = F.width ? parseLen(F.width, this.opts.pt) : null;
      const wpt = typeof w === 'number' ? Math.min(800, Math.max(4, w)) : w && w.rel ? 345 * Math.min(1, w.rel) : F.kind === 'check' ? null : F.kind === 'text' || F.kind === 'date' ? 85.4 : 86;
      const choices = name === 'ChoiceMenu' && ms[1] ? texToPlain(ctx.src.slice(ms[1].is, Math.min(ms[1].ie, ms[1].is + 2000))).split(',').map((x) => x.trim()).slice(0, 50) : [];
      out.push(this.atom(ctx, { k: 'form', s: nd.s, e: nd.e, kind: F.kind, label: texToPlain(this.argText(ctx, ms[0])).trim().slice(0, 200), wpt, value: F.value || choices[0] || '', checked: F.checked, choices }));
      return false;
    }
    if (name === 'rikuywidget') {
      // a live figure (rikuy.sty): TeX prints the fallback image, the page runs the widget. Its
      // file's signature is part of the block's key, so a widget edited in the source pane is
      // drawn again from its new text.
      acc.flush();
      const file = A(1).trim();
      const wfile = widgetPath(this.files, this.project.main, file);
      const wsig = wfile ? hashText(this.files.get(wfile)) : '';
      this.use('W' + (wfile || '-' + file) + ':' + wsig);
      out.push(this.atom(ctx, { k: 'widget', s: nd.s, e: nd.e, file, wfile, wsig, fallback: A(2).trim(), opts: A(0) }));
      return false;
    }
    if (name === 'ensuremath') {
      acc.flush();
      const a = nd.args[0];
      if (a) out.push(this.atom(ctx, { k: 'math', s: nd.s, e: nd.e, is: a.is, ie: a.ie, tex: this.mathRefs(ctx.src.slice(a.is, a.ie)), display: false }));
      return false;
    }
    if (name === 'LaTeX' || name === 'TeX' || name === 'LaTeXe' || name === 'BibTeX' || name === 'XeLaTeX' || name === 'pdfLaTeX' || name === 'LuaLaTeX') {
      acc.flush();
      out.push(this.atom(ctx, { k: 'logo', s: nd.s, e: nd.e, text: name }));
      return false;
    }
    if (name === 'today') { acc.flush(); out.push(this.atom(ctx, { k: 'chip', s: nd.s, e: nd.e, text: today(this.opts.lang), plain: true })); return false; }
    if (name === 'hspace' || name === 'hfill' || name === 'quad' || name === 'qquad') {
      acc.flush();
      let w = '1em';
      if (name === 'hspace') { const v = parseLen(A(0), this.opts.pt); w = typeof v === 'number' ? (v / this.opts.pt) + 'em' : '1em'; }
      if (name === 'hfill') w = 'fill';
      out.push(this.atom(ctx, { k: 'sp', s: nd.s, e: nd.e, w }));
      return false;
    }
    // pifont: \ding{n} and \Pisymbol{pzd}{n} are the dingbat; \dingfill and \Pifill its leaders, one
    // every 0.2in across the gap (\leaders\hbox{\makebox[0.2in]{..}}\hfill)
    if (name === 'ding' || name === 'dingfill' || ((name === 'Pisymbol' || name === 'Pifill') && A(0).trim() === 'pzd')) {
      const cn = charNum(A(name[0] === 'P' ? 1 : 0)), g = zapf(cn);
      if (Number.isFinite(cn)) {
        acc.flush();
        if (/fill$/.test(name)) out.push(this.atom(ctx, { k: 'sp', s: nd.s, e: nd.e, w: 'fill', glyph: g, tile: 14.454 / this.opts.pt }));
        else out.push(this.atom(ctx, { k: 'chip', s: nd.s, e: nd.e, text: g, plain: true, title: ctx.src.slice(nd.s, nd.e) }));
        return false;
      }
    }
    // blindtext's \blindtext[n]: its filler n times in the paragraph, in the document's language
    if (name === 'blindtext') {
      acc.flush();
      const n = Math.max(1, Math.min(50, parseInt(nd.args[0] && nd.args[0].o ? this.argText(ctx, nd.args[0]) : '1', 10) || 1));
      const T = blindOf(this.opts);
      this.use('bt' + T.lang + n);
      out.push({ k: 'mac', f: ctx.f, s: nd.s, e: nd.e, name, kids: blindWords(Array(n).fill(T.text).join(' ')) });
      return false;
    }
    // (picture mode's \line(a,b){l} and \vector in a line of text: a box as wide as the line goes
    // across, the line drawn from the baseline, as TeX sets it)
    if ((name === 'line' || name === 'vector') && nd.args[0] && nd.args[0].o && nd.args[1] && !nd.args[1].o) {
      acc.flush();
      const ul = this.unitAt(ctx, nd.s), g = picLine(name, 0, 0, this.argText(ctx, nd.args[0]), this.argText(ctx, nd.args[1]), ul);
      if (g) {
        this.use('ul' + ul);
        // (a box at least as tall as the line is thick, the line's middle 0.2pt over the baseline)
        const x0 = Math.min(g.x1, g.x2), y0 = Math.min(0, g.y1, g.y2) - 0.2, y1 = Math.max(0, g.y1, g.y2) + 0.2;
        out.push(this.atom(ctx, { k: 'pic', s: nd.s, e: nd.e, w: Math.abs(g.x2 - g.x1), h: y1 - y0, oy: -y0 - 0.2, items: [{ ...g, x1: g.x1 - x0, x2: g.x2 - x0, y1: g.y1 - y0, y2: g.y2 - y0 }] }));
        return false;
      }
    }
    if (name === 'hrulefill' || name === 'dotfill') {
      acc.flush();
      out.push(this.atom(ctx, { k: 'sp', s: nd.s, e: nd.e, w: 'fill', rule: name === 'hrulefill', dots: name === 'dotfill' }));
      return false;
    }
    if (name === 'rule') {
      acc.flush();
      // (\rule[raise]{width}{height}: the optional raise first when it is there)
      const m = nd.args.filter((x) => x && !x.o), o = nd.args[0] && nd.args[0].o ? this.argText(ctx, nd.args[0]) : '';
      out.push(this.atom(ctx, { k: 'rule', s: nd.s, e: nd.e, w: m[0] ? this.argText(ctx, m[0]) : '', h: m[1] ? this.argText(ctx, m[1]) : '', raise: o }));
      return false;
    }
    if (SI_CMDS.has(name)) {
      acc.flush();
      const args = { opt: A(0), a: A(1), b: A(2), c: A(3) };
      const tex = siTex(name, args, this.siOpts, this.siUnits, this.opts.lang);
      out.push(this.atom(ctx, { k: 'math', s: nd.s, e: nd.e, tex, display: false, si: true }));
      return false;
    }
    if (name === 'ce' || name === 'pu' || name === 'ch') {
      // chemformula's \ch reads like mhchem's \ce
      acc.flush();
      const t = name === 'ch' ? '\\ce{' + A(1) + '}' : '\\' + name + '{' + A(0) + '}';
      out.push(this.atom(ctx, { k: 'math', s: nd.s, e: nd.e, tex: t, display: false, chem: true }));
      return false;
    }
    if (name === 'item') {
      acc.flush();
      out.push(this.chip(ctx, nd.s, nd.e, '\\item', '\\item outside a list', true));
      return false;
    }
    if (name === 'caption' || name === 'captionof') {
      // caption outside float: render as paragraph content
      acc.flush();
      const a = name === 'captionof' ? nd.args[2] : nd.args[1];
      if (a) out.push(...this.inl(a.nodes, ctx, fns));
      return false;
    }
    // vertical space inside a line (\title{\vspace{-1.5em}...}, a box's \smallskip) has no width: TeX
    // ends the paragraph or ignores it, and the page shows nothing either
    if (INVIS.has(name) || nd.def || name === 'vspace' || name === 'smallskip' || name === 'medskip' || name === 'bigskip' || this.pdfInfoOnly(name)) return false;
    // (marginnote's \marginnote[left page's text]{text}[offset]: its offset after the text, drawn as words "[0cm]")
    if (name === 'marginpar' || name === 'todo' || name === 'marginnote') {
      acc.flush();
      const a = nd.args.find((x) => x && !x.o);
      out.push(this.atom(ctx, { k: 'chip', s: nd.s, e: nd.e, text: name === 'todo' ? 'TODO' : 'margin', title: a ? texToPlain(ctx.src.slice(a.is, a.ie)) : '', note: true }));
      return false;
    }
    // User text macros
    const M = this.textMacros.get(name);
    if (M && this.depthLimit < 8) {
      acc.flush();
      this.depthLimit++;
      try {
        const exp = expandMacro(ctx, nd, M);
        // (at: where the call stands in the file, for what the macro's own text writes there, a \label)
        const sub = { f: ctx.f, src: exp.src, pm: exp.pm, at: ctx.pm ? ctx.at ?? -1 : nd.s };
        const subNodes = parse(exp.src, { userSigs: this.userSigs });
        const kids = this.inl(subNodes, sub, fns);
        this.use('x' + name);
        out.push({ k: 'mac', f: ctx.f, s: nd.s, e: nd.e, kids, name, ro: !!ctx.pm });
      } finally { this.depthLimit--; }
      return false;
    }
    if (/^(textbf|emph)$/.test(name)) return false;
    // a command that reads a file or a database into the PDF: one block, so its name is not edited as text
    const FC = FILE_CMDS[name];
    if (FC) {
      acc.flush();
      const file = FC[1] >= 0 && nd.args[FC[1]] ? texToPlain(this.argText(ctx, nd.args[FC[1]])).trim() : '';
      out.push(this.chip(ctx, nd.s, nd.e, FC[0] + (file ? ' ' + file : ''), '\\' + name + ': set in the PDF. Click to edit the command.'));
      return false;
    }
    // (R4) \ac{KDE}, \gls{slp}: the argument is an entry's key, which TeX writes out as the entry's
    // words. Drawn as words of the text, a word typed after them went into the key ("Glossary entry
    // `SLP Zqc' has not been defined"); a field of its own, the key shown, as \ref's number is
    if (this.opts.gls && GLS_CMDS.test(name)) {
      const a = nd.args.find((x) => x && !x.o);
      if (a) {
        acc.flush();
        if (!GLS_SILENT.test(name)) out.push(this.atom(ctx, { k: 'chip', s: nd.s, e: nd.e, text: texToPlain(this.argText(ctx, a)).trim(), plain: true, title: '\\' + name + ': an entry of the acronyms or the glossary, written out by TeX in the PDF' }));
        return false;
      }
    }
    // Unknown command
    acc.flush();
    const lastM = nd.args.filter((a) => a && !a.o).pop();
    if (lastM && lastM.nodes && lastM.nodes.length && !lastM.raw) {
      // (a \parbox's pictures are a share of its width)
      const wasBox = this.box;
      if (name === 'parbox') { const ms = nd.args.filter((x) => x && !x.o); if (ms.length >= 2) this.box = this.boxIn(ctx, ms[ms.length - 2]); }
      let kids;
      try { kids = this.inl(lastM.nodes, ctx, fns); } finally { this.box = wasBox; }
      out.push(this.styAtom(ctx, { k: 'sty', st: 'unk', kids, s: nd.s, e: nd.e, is: lastM.is, ie: lastM.ie, cmd: name, title: '\\' + name }));
      if (!this.knownWarn) this.knownWarn = new Set();
      return false;
    }
    if (!nd.args.length && /^(hfil|hss|vss|break|nobreak|allowbreak|ignorespaces|unskip|par|xspace|@|maketitle|selectfont|fontsize|usefont|fontfamily)$/.test(name)) return false;
    this.warn.push('\\' + name);
    out.push(this.chip(ctx, nd.s, nd.e, '\\' + name + (nd.star ? '*' : ''), UNKNOWN));
    return false;
  }

  ph(ctx, pos) {
    const p = ctx.pm ? ctx.pm[pos] : pos;
    if (p == null || p < 0) return { k: 'chr', text: '' };
    return { k: 'seg', f: ctx.f, t: '​', map: [p, p], ph: true };
  }

  styAtom(ctx, a) {
    a.f = ctx.f;
    if (ctx.pm) {
      const m = (x) => (x == null ? null : (ctx.pm[x] ?? -1));
      a.s = m(a.s); a.e = a.e != null ? m(a.e - 1) + 1 : null; a.is = m(a.is); a.ie = a.ie != null ? m(a.ie - 1) + 1 : null;
      if (a.s < 0 || a.is < 0) a.ro = true;
    }
    return a;
  }

  // (round 5) a multi-cite as biblatex prints it: its groups each with their notes, the global
  // notes round all of them; \textcites' groups "Smith (see 2001, p. 12) and Jones (2002)",
  // numeric's groups apart by commas, authoryear's by semicolons, a name and its year by a space
  // (biblatex's own; checked against TeX's PDF with biber)
  multiCiteText(name, groups, gp, gq) {
    const base = name.toLowerCase().replace(/s$/, ''), num = this.opts.citeStyle === 'numeric';
    const P = (s) => (s ? s + ' ' : ''), Q = (s) => (s ? ', ' + s : '');
    let missing = false;
    const info = (k) => { const x = { k, ...this.citeInfo(k) }; if (!x.ok) missing = true; return x; };
    const A = (x) => (x.ok ? x.author : x.k + '?'), Y = (x) => (x.ok ? x.year : '?'), N = (x) => (x.ok ? x.num : '?');
    let text;
    if (base === 'textcite') {
      const parts = groups.flatMap((g) => g.keys.map(info).map((x, i, all) => A(x) + (num ? ' [' : ' (') + (i === 0 ? P(g.pre) : '') + (num ? N(x) : Y(x)) + (i === all.length - 1 ? Q(g.post) : '') + (num ? ']' : ')')));
      text = P(gp) + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts.join('')) + Q(gq);
    } else if (base === 'supercite' && num) {
      text = P(gp) + groups.flatMap((g) => g.keys.map(info).map(N)).join(',') + Q(gq);
    } else {
      const parts = groups.map((g) => P(g.pre) + g.keys.map(info).map((x) => (num ? N(x) : A(x) + ' ' + Y(x))).join(num ? ', ' : '; ') + Q(g.post));
      const inner = P(gp) + parts.join(num ? ', ' : '; ') + Q(gq);
      text = num ? '[' + inner + ']' : base === 'cite' ? inner : '(' + inner + ')';
    }
    if (/^[A-Z]/.test(name)) text = text.charAt(0).toUpperCase() + text.slice(1);
    if (!groups.some((g) => g.keys.length)) text = '[?]';
    return { text, missing };
  }

  citeText(cmd, keys, pre, post) {
    const O = this.opts;
    const infos = keys.map((k) => ({ k, ...this.citeInfo(k) }));
    const missing = infos.some((x) => !x.ok);
    const cap = /^[A-Z]/.test(cmd);
    const c = cmd.toLowerCase();
    const sep = O.aysep === '' ? ' ' : O.aysep + ' ';
    // (natbib's brackets and the mark between citations, as its options or style set them)
    const [op, cl, cs] = O.natbib && !O.biblatex ? [O.natOpen, O.natClose, O.natSep + ' '] : ['(', ')', '; '];
    const A = (x) => (x.ok ? x.author : x.k + '?');
    const Y = (x) => (x.ok ? x.year : '?');
    let text;
    const P = (s) => (s ? s + ' ' : '');
    const Q = (s) => (s ? ', ' + s : '');
    const nat = O.natbib && !O.biblatex;
    if (nat && O.citeStyle === 'numeric' && !['citeauthor', 'citeyear', 'citeyearpar'].includes(c)) {
      // natbib's numbers as it prints them: its brackets and mark, sorted and runs of three or more
      // made a range where its options say so; superscript in its super mode, the brackets and the
      // mark there with no space, the space before it taken (natCite)
      const N = (x) => (x.ok ? x.num : '?');
      let list = infos.map(N);
      if (O.natSort) list = [...list].sort((u, v) => (+u || 1e9) - (+v || 1e9));
      if (O.natCmprs) list = compressNums(list);
      const sp = O.natSup ? '' : ' ';
      if (c === 'citet' || c === 'textcite') {
        // (the author natbib reads from the .bbl: none from plain's and the other standard styles)
        const who = (x) => (NAT_NUMBERED_BST.has(O.bibstyle) ? '(author?)' : A(x));
        const parts = infos.map((x) => [who(x), op + N(x) + cl]);
        if (O.natSup) return { text: parts.map((x) => x[0]).join(cs), sup: parts.map((x) => x[1]).join(cs), missing };
        text = parts.map(([w, n]) => w + ' ' + n).join(cs);
      } else if (c === 'citenum') text = list.join(O.natSep + sp);
      else {
        const t = op + P(pre) + list.join(O.natSep + sp) + Q(post) + cl;
        if (O.natSup && !pre && !post && /^(?:citep|cite|parencite|autocite|smartcite)$/.test(c)) return { text: '', sup: t, unskip: true, missing };
        text = t;
      }
    } else if (O.citeStyle === 'numeric' && !['citeauthor', 'citeyear', 'citeyearpar', 'citet', 'textcite'].includes(c)) {
      const nums = infos.map((x) => (x.ok ? x.num : '?'));
      text = '[' + P(pre) + nums.join(', ') + Q(post) + ']';
      if (c === 'citenum') text = nums.join(', ');
    } else if (O.citeStyle === 'numeric' && (c === 'citet' || c === 'textcite')) {
      text = infos.map((x) => A(x) + ' [' + (x.ok ? x.num : '?') + ']').join(', ');
    } else {
      switch (c) {
        case 'citet': case 'cite': case 'textcite':
          text = infos.map((x, i) => A(x) + ' ' + op + Y(x) + (i === infos.length - 1 ? Q(post) : '') + cl).join(cs);
          break;
        case 'citep': case 'parencite': case 'autocite': case 'footcite': case 'smartcite':
          text = op + P(pre) + infos.map((x) => A(x) + sep + Y(x)).join(cs) + Q(post) + cl;
          break;
        case 'citealt': text = P(pre) + infos.map((x) => A(x) + ' ' + Y(x)).join(cs) + Q(post); break;
        case 'citealp': text = P(pre) + infos.map((x) => A(x) + sep + Y(x)).join(cs) + Q(post); break;
        case 'citeauthor': text = infos.map(A).join(cs); break;
        case 'citeyear': text = infos.map(Y).join(cs); break;
        case 'citeyearpar': text = op + infos.map(Y).join(cs) + cl; break;
        default: text = op + infos.map((x) => A(x) + sep + Y(x)).join(cs) + cl;
      }
    }
    if (cap) text = text.charAt(0).toUpperCase() + text.slice(1);
    if (!keys.length) text = '[?]';
    return { text, missing };
  }

  refText(cmd, parts) {
    const names = this.opts.cleveref ? {
      equation: ['eq.', 'Equation'], section: ['section', 'Section'], subsection: ['section', 'Section'], subsubsection: ['section', 'Section'],
      figure: ['fig.', 'Figure'], table: ['table', 'Table'], item: ['item', 'Item'], footnote: ['footnote', 'Footnote'], appendix: ['appendix', 'Appendix']
    } : {
      equation: ['eq.', 'Equation'], section: ['section', 'Section'], subsection: ['section', 'Section'], subsubsection: ['section', 'Section'],
      figure: ['Figure', 'Figure'], table: ['Table', 'Table'], item: ['item', 'Item'], footnote: ['footnote', 'Footnote'], appendix: ['Appendix', 'Appendix']
    };
    const fmt = (p) => {
      if (!p.L) return '??';
      const L = p.L;
      const n = L.num || '??';
      if (cmd === 'eqref') return '(' + n + ')';
        // (subcaption's prints the letter alone, subfig's and the subfigure package's in parentheses)
      if (cmd === 'subref') return L.sub ? (this.opts.subcaption ? L.sub : '(' + L.sub + ')') : n;
      if (cmd === 'ref' || cmd === 'pageref' || cmd === 'vref' || cmd === 'labelcref') return n;
      if (cmd === 'nameref') return n;
      let nm = names[L.name === 'appendix' ? 'appendix' : L.kind];
      if (!nm) { const t = (L.name || L.kind || ''); nm = [t.toLowerCase(), t.charAt(0).toUpperCase() + t.slice(1)]; }
      let word = cmd === 'Cref' || cmd === 'autoref' || cmd === 'Vref' ? nm[1] : nm[0];
      // cleveref's capitalise option: Fig. 3.2 and Chapter 3, mid sentence too
      if (this.opts.crefCap && word) word = word.charAt(0).toUpperCase() + word.slice(1);
      const num = L.kind === 'equation' ? '(' + n + ')' : n;
      return (word ? word + ' ' : '') + num;
    };
    return parts.map(fmt).join(', ');
  }

  result() {
    // Attach volatile flags and keys.
    const blocks = this.blocks.map((u) => {
      const src = this.files.get(u.f) || '';
      const key = u.f + '\u0000' + src.slice(u.s, u.e) + '\u0000' + (u.sig || '') + '\u0000' + u.items.map((x) => x.type).join(',');
      return { ...u, key };
    });
    const r = {
      opts: this.opts,
      blocks,
      labels: this.labels,
      headings: this.headings,
      tocExtra: this.tocExtra,
      captions: this.captions,
      endnotes: this.endnotes,
      indexEntries: this.indexEntries,
      refsSig: this.refsSig(),
      ixAt: this.ixAt ?? null,
      ixFile: this.ixFile ?? null,
      mathMacros: this.mathMacros,
      textMacros: this.textMacros,
      siOpts: this.siOpts,
      siUnits: this.siUnits,
      warn: [...new Set(this.warn)],
      words: this.words,
      bibEntries: (this.ensureBib(), this.bibEntries),
      cites: this.cites,
      nociteAll: this.nociteAll,
      fragment: !!this.fragment,
      sizes: SIZE_SETS[this.opts.pt] || (this.opts.pt > 12 ? SIZE_SETS[14] : this.opts.pt < 10 ? SIZE_SETS[9] : SIZE_SETS[10]),
      thms: this.thms,
      // (the document's own environments and colours, for the Styles pane and Modify Style)
      envDefs: this.envDefs,
      colors: this.colors,
      docBody: this.docBody || null
    };
    // what the next keystroke's incremental build compares against (not part of the model)
    // (with the \bibitem list a citation reads, which the model does not carry)
    if (this.parsed && this.parsed.has(this.project.main)) {
      const f = this.project.main, tree = this.parsed.get(f), doc = markTopUnits(r.blocks, f, tree);
      const tocIdx = [];
      let mono = true;
      for (let i = 0; i < r.blocks.length; i++) {
        const u = r.blocks[i];
        if (mono && (u.f !== f || (i > 0 && (u.s < r.blocks[i - 1].s || u.e < r.blocks[i - 1].e)))) mono = false;
        for (const x of u.items) if (x.type === 'toc' && !x.lof) { tocIdx.push(i); break; }
      }
      Object.defineProperty(r, '_incr', { value: { main: f, files: new Map(this.files), tree, doc, sigKey: this.userSigKey, userSigs: this.userSigs, keys: Object.keys(r), bibItems: this.bibItems || null, fontFams: this.fontFamsPre ? this.fontFams : null, tocIdx: tocIdx.length ? tocIdx : null, mono } });
    }
    return r;
  }
}

// A node opened and never closed (a group, an optional argument, an environment, or a command
// whose last argument is one of those) holds the rest of its text as the parser reads it, blank
// lines and all. Cut at its first blank line: { node: the part before it, rest: the nodes after
// it }, or null where n is closed or holds no blank line of its own.
function cutOpen(src, n) {
  if (!n) return null;
  if (n.t === 'cmd') {
    const args = n.args || [];
    let k = args.length - 1;
    while (k >= 0 && !args[k]) k--;
    const a = args[k];
    if (!a || !a.nodes || a.raw) return null;
    const r = cutOpen(src, { ...a, t: a.o ? 'opt' : 'group' });
    if (!r) return null;
    const next = [...args];
    next[k] = { ...a, e: r.node.e, ie: r.node.e, nodes: r.node.nodes };
    return { node: { ...n, e: r.node.e, args: next, cut: true }, rest: r.rest };
  }
  const closed = n.t === 'group' ? src[n.e - 1] === '}' : n.t === 'opt' ? src[n.e - 1] === ']' : n.t === 'env' ? !!n.raw || n.e > n.es : true;
  if (closed || !n.nodes || !n.nodes.length) return null;
  const kids = n.nodes, q = kids.findIndex((x) => x.t === 'par');
  if (q >= 0) { const at = kids[q].s; return { node: { ...n, e: at, ie: at, es: at, nodes: kids.slice(0, q), cut: true }, rest: kids.slice(q) }; }
  const r = cutOpen(src, kids[kids.length - 1]);
  return r && { node: { ...n, e: r.node.e, ie: r.node.e, es: r.node.e, nodes: [...kids.slice(0, -1), r.node], cut: true }, rest: r.rest };
}

// Where a \verb, or a command's argument read as it is (\url{, \href{), runs over a blank line,
// the place of that blank line; else -1. TeX ends the paragraph there with an error.
function rawCut(src, n) {
  const BLANK = /\n[ \t]*\n/;
  if (!n) return -1;
  if (n.t === 'verb') { const k = src.slice(n.s, n.e).search(BLANK); return k < 0 ? -1 : n.s + k; }
  if (n.t === 'cmd') for (const a of n.args || []) if (a && a.raw) { const k = src.slice(a.s, a.e).search(BLANK); if (k >= 0) return a.s + k; }
  return -1;
}

// (R1) a parse of part of a file moved to where that part stands in it: every offset of its nodes
// and their arguments
// (every offset the parser sets: ne is where a command's name ends. The walk visits each node once,
// so it is as long as the text and needs no cap: a cut one would leave nodes half moved)
const NODE_OFFSETS = ['s', 'e', 'is', 'ie', 'bs', 'be', 'es', 'nameEnd', 'ne'];
export function shiftNodes(ns, d) {
  // (an object reached twice, were the parser ever to share one, is moved once; a cycle ends)
  const stack = [ns], seen = new Set();
  while (stack.length) {
    const x = stack.pop();
    if (!x || typeof x !== 'object' || seen.has(x)) continue;
    seen.add(x);
    if (Array.isArray(x)) { for (const y of x) stack.push(y); continue; }
    for (const k of NODE_OFFSETS) if (typeof x[k] === 'number') x[k] += d;
    if (x.nodes) stack.push(x.nodes);
    if (x.args) stack.push(x.args);
  }
}

// A text node's characters as the page shows them (spaces folded, dashes, TeX's quotes, German
// shorthands, surrogate pairs kept whole), each with its source range, into acc. The reference the
// Rust text runs (rust/runs, src/runsnative.js) are held to.
function textRun(src, s, e, de, acc) {
  let k = s;
  while (k < e) {
    const c = src[k];
    if (isWS(c)) { let j = k; while (j < e && isWS(src[j])) j++; acc.ch(' ', k, j); k = j; continue; }
    if (c === '-' && src[k + 1] === '-' && k + 1 < e) {
      if (src[k + 2] === '-' && k + 2 < e) { acc.ch('—', k, k + 3); k += 3; } else { acc.ch('–', k, k + 2); k += 2; }
      continue;
    }
    if (c === '`') { if (src[k + 1] === '`' && k + 1 < e) { acc.ch('“', k, k + 2); k += 2; } else { acc.ch('‘', k, k + 1); k++; } continue; }
    if (c === "'") { if (src[k + 1] === "'" && k + 1 < e) { acc.ch('”', k, k + 2); k += 2; } else { acc.ch('’', k, k + 1); k++; } continue; }
    if ((c === '?' || c === '!') && src[k + 1] === '`' && k + 1 < e) { acc.ch(c === '?' ? '¿' : '¡', k, k + 2); k += 2; continue; }
    if (c === '"') {
      if (de && k + 1 < e) {
        const d = src[k + 1];
        const um = { a: 'ä', o: 'ö', u: 'ü', A: 'Ä', O: 'Ö', U: 'Ü', s: 'ß', '`': '„', "'": '“', '-': '', '=': '-', '|': '' }[d];
        if (um !== undefined) { if (um) acc.ch(um, k, k + 2); k += 2; continue; }
      }
      acc.ch('”', k, k + 1); k++; continue;
    }
    const code = src.charCodeAt(k);
    if (code >= 0xD800 && code < 0xDC00 && k + 1 < e) { acc.ch(src.slice(k, k + 2), k, k + 2); k += 2; continue; }
    acc.ch(c, k, k + 1); k++;
  }
}

// Accumulates characters into editable segments.
class Acc {
  constructor(out, ctx) { this.out = out; this.ctx = ctx; this.seg = null; }
  ch(c, s, e) {
    const pm = this.ctx.pm;
    let a = s, b = e;
    if (pm) {
      a = pm[s]; const bb = pm[e - 1];
      if (a == null || a < 0 || bb == null || bb < 0) {
        this.flush();
        const last = this.out[this.out.length - 1];
        if (last && last.k === 'chr' && !last.cls) last.text += c; else this.out.push({ k: 'chr', text: c });
        return;
      }
      b = bb + 1;
    }
    if (!this.seg) this.seg = { k: 'seg', f: this.ctx.f, t: '', map: [] };
    for (let i = 0; i < c.length; i++) { this.seg.t += c[i]; this.seg.map.push(a, b); }
  }
  // n characters at once, t, their ranges M[p .. p + 2n) (the Rust text runs; no position map)
  add(t, M, p, n) {
    if (!this.seg) this.seg = { k: 'seg', f: this.ctx.f, t: '', map: [] };
    this.seg.t += t;
    const m = this.seg.map;
    for (let i = p, end = p + 2 * n; i < end; i++) m.push(M[i]);
  }
  flush() { if (this.seg) { this.out.push(this.seg); this.seg = null; } }
}

// Trim leading/trailing visible whitespace from an inline list (TeX drops them).
function trimInl(inl) {
  const first = (arr) => {
    for (const x of arr) {
      if (x.k === 'seg') {
        const m = /^[ ]+/.exec(x.t);
        if (m && !x.ph) { x.t = x.t.slice(m[0].length); x.map = x.map.slice(m[0].length * 2); }
        if (x.t.length) return true;
        continue;
      }
      if (x.k === 'sty' && !x.decl) return true;
      if (x.k === 'sty' && x.decl) { if (first(x.kids)) return true; continue; }
      if (x.k === 'chr' && x.text === '') continue;
      return true;
    }
    return false;
  };
  const last = (arr) => {
    for (let i = arr.length - 1; i >= 0; i--) {
      const x = arr[i];
      if (x.k === 'seg') {
        const m = /[ ]+$/.exec(x.t);
        if (m && !x.ph) { x.t = x.t.slice(0, x.t.length - m[0].length); x.map = x.map.slice(0, x.t.length * 2); }
        if (x.t.length) return true;
        continue;
      }
      if (x.k === 'sty' && x.decl) { if (last(x.kids)) return true; continue; }
      return true;
    }
    return false;
  };
  first(inl);
  last(inl);
  for (let i = inl.length - 1; i >= 0; i--) if (inl[i].k === 'seg' && !inl[i].t.length) inl.splice(i, 1);
}

function today(lang) {
  const d = new Date();
  const M = {
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
    es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
  };
  if (lang === 'de') return d.getDate() + '. ' + M.de[d.getMonth()] + ' ' + d.getFullYear();
  if (lang === 'es') return d.getDate() + ' de ' + M.es[d.getMonth()] + ' de ' + d.getFullYear();
  return M.en[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
}

// the space before an item, in em, for an \itemsep of v pt (LaTeX's own, 4pt, and \parsep's 4pt
// draw as 0.45 em)
const itemSep = (v) => Math.max(0, Math.min(3, 0.45 * ((typeof v === 'number' ? v : 4) + 4) / 8));
// LaTeX's \ref of an item of a numbered list at a level: \theenumi with the levels above it
// (\p@enumii is \theenumi: 1a; \p@enumiii is \theenumi(\theenumii): 1(a)i)
function theRef(level, v, stars = []) {
  const DEF = ['\\arabic*', '\\alph*', '\\roman*', '\\Alph*'];
  const t = [0, 1, 2, 3].map((i) => numText(stars[i] || DEF[i], v[i] || 0));
  if (level === 1) return t[0];
  if (level === 2) return t[0] + t[1];
  if (level === 3) return t[0] + '(' + t[1] + ')' + t[2];
  return t[0] + '(' + t[1] + ')' + t[2] + t[3];
}
// a numbered list's style as pandoc's OrderedList names it: [start, style, delimiter]
function wordFmt(star, start) {
  const m = /^(\()?\\(arabic|alph|Alph|roman|Roman)\*([.)])?$/.exec(String(star || '').replace(/\s+/g, ''));
  if (!m) return null;
  const style = { arabic: 'Decimal', alph: 'LowerAlpha', Alph: 'UpperAlpha', roman: 'LowerRoman', Roman: 'UpperRoman' }[m[2]];
  return [Math.max(1, start || 1), { t: style }, { t: m[1] && m[3] === ')' ? 'TwoParens' : m[3] === ')' ? 'OneParen' : m[3] === '.' ? 'Period' : 'DefaultDelim' }];
}

function enumLabel(n, level, fmt) {
  const val = (kind) => ({ arabic: String(n), alph: alph(n), Alph: alph(n).toUpperCase(), roman: roman(n), Roman: roman(n).toUpperCase() }[kind]);
  if (fmt) {
    let f = fmt;
    if (/\\(arabic|alph|Alph|roman|Roman)\*/.test(f)) {
      const lab = f.replace(/\\(arabic|alph|Alph|roman|Roman)\*/g, (m, k) => val(k)).replace(/[{}]/g, '').replace(/\\(textbf|textit|emph)\s*/g, '');
      return { label: lab, ref: lab.replace(/[.)]$/, '') };
    }
    // enumerate package style: (a), i., A)
    const m = /([aAiI1])/.exec(f);
    if (m) {
      const k = { a: 'alph', A: 'Alph', i: 'roman', I: 'Roman', 1: 'arabic' }[m[1]];
      const lab = f.replace(m[1], val(k));
      return { label: lab, ref: val(k) };
    }
  }
  if (level === 1) return { label: n + '.', ref: String(n) };
  if (level === 2) return { label: '(' + alph(n) + ')', ref: alph(n) };
  if (level === 3) return { label: roman(n) + '.', ref: roman(n) };
  return { label: alph(n).toUpperCase() + '.', ref: alph(n).toUpperCase() };
}

function parseColSpec(spec) {
  const cols = [];
  let k = 0;
  let pendingLeft = 0, pre = '';
  // (what >{…} sets in a column: bold, a background, a paragraph column's alignment; B7)
  const take = (col) => {
    if (pre) {
      if (/\\(bfseries|bf)(?![A-Za-z])/.test(pre)) col.bold = true;
      const cc = /\\columncolor(\[[^\]]*\])?\{([^{}]*)\}/.exec(pre);
      if (cc) col.bg = { model: cc[1] ? cc[1].slice(1, -1) : null, value: cc[2] };
      if (col.align === 'p' || col.x) col.palign = /\\centering/.test(pre) ? 'c' : /\\raggedleft/.test(pre) ? 'r' : /\\raggedright/.test(pre) ? 'l' : null;
    }
    pre = '';
    return col;
  };
  const s = spec.replace(/\s+/g, '');
  while (k < s.length) {
    const c = s[k];
    if (c === '|') { if (cols.length) cols[cols.length - 1].vr = (cols[cols.length - 1].vr || 0) + 1; else pendingLeft++; k++; continue; }
    if (c === '>') { k++; if (s[k] === '{') { const e = skipBrace(s, k); pre += s.slice(k + 1, e - 1); k = e; } continue; }
    if (c === '@' || c === '!' || c === '<') { k++; if (s[k] === '{') k = skipBrace(s, k); continue; }
    if (c === '*') {
      k++;
      let n = 1, sub = '';
      if (s[k] === '{') { const e = skipBrace(s, k); n = parseInt(s.slice(k + 1, e - 1), 10) || 1; k = e; }
      if (s[k] === '{') { const e = skipBrace(s, k); sub = s.slice(k + 1, e - 1); k = e; }
      // (B7: a stranger's *{3000000}{c} took seconds and *{100}{*{100}{*{100}{c}}} more: the
      // columns stop at 1000, as a page could never show more)
      const one = parseColSpec(sub);
      for (let r = 0; r < n && cols.length < 1000; r++) cols.push(...one.slice(0, 1000 - cols.length).map((x) => ({ ...x })));
      continue;
    }
    if ('lcrXLCRJS'.includes(c)) { cols.push(take({ align: c === 'c' || c === 'C' || c === 'S' ? 'c' : c === 'r' || c === 'R' ? 'r' : 'l', vl: cols.length === 0 ? pendingLeft : 0, x: c === 'X' })); k++; continue; }
    if ('pmb'.includes(c)) {
      k++;
      let w = null;
      if (s[k] === '{') { const e = skipBrace(s, k); w = s.slice(k + 1, e - 1); k = e; }
      cols.push(take({ align: 'p', w, vl: cols.length === 0 ? pendingLeft : 0, valign: c === 'm' ? 'm' : c === 'b' ? 'b' : null }));
      continue;
    }
    k++;
  }
  if (!cols.length) cols.push({ align: 'l' });
  return cols;
}
function skipBrace(s, k) {
  let d = 0;
  for (; k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}') { d--; if (d === 0) return k + 1; } }
  return s.length;
}

// Expand a user macro call keeping a map from expanded text back to source.
function expandMacro(ctx, nd, M) {
  const src = ctx.src;
  const args = [];
  let ai = 0;
  const all = nd.args || [];
  if (M.dflt != null) {
    const o = all[0];
    if (o && o.o) args.push({ text: src.slice(o.is, o.ie), at: o.is });
    else args.push({ text: M.dflt, at: -1 });
    ai = 1;
  }
  for (let k = ai; k < all.length; k++) {
    const a = all[k];
    if (!a) { args.push({ text: '', at: -1 }); continue; }
    args.push({ text: src.slice(a.is, a.ie), at: a.is });
  }
  let out = '';
  const pm = [];
  const body = M.body;
  const outerPm = ctx.pm;
  for (let k = 0; k < body.length; k++) {
    const c = body[k];
    if (c === '#' && /\d/.test(body[k + 1] || '')) {
      const n = +body[k + 1] - 1;
      const a = args[n];
      if (a) {
        for (let j = 0; j < a.text.length; j++) {
          out += a.text[j];
          const p = a.at < 0 ? -1 : a.at + j;
          pm.push(p < 0 ? -1 : (outerPm ? outerPm[p] : p));
        }
      }
      k++;
      continue;
    }
    out += c; pm.push(-1);
  }
  pm.push(-1);
  return { src: out, pm: Int32Array.from(pm) };
}

export { trimInl, parseColSpec, enumLabel, today, textRun, Acc };
