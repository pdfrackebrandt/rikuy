// Every batch's commands, one module each: a batch edits its own module alone, and one module
// calls another's command by its id (run(app, 'bold') in src/commands.js), never by importing it.
// Their methods join App's prototype (src/app.js), the frame's first.

import { joinMethods } from '../commands.js';
import * as frame from './frame.js';
import * as font from './font.js';          // B1 character formatting
import * as para from './para.js';          // B2 paragraphs
import * as lists from './lists.js';        // B3 lists
import * as styles from './styles.js';      // B4 styles
import * as find from './find.js';          // B5 find and the outline
import * as page from './page.js';          // B6 the page
import * as table from './table.js';        // B7 tables
import * as picture from './picture.js';    // B8 pictures and objects
import * as refs from './refs.js';          // B9 references
import * as review from './review.js';      // B10 review and proofing
import * as proofing from './proofing.js';  // R4 thesaurus and grammar
import * as insert from './insert.js';      // B11 inserting, the clipboard, AutoCorrect
import * as file from './file.js';          // B12 File, View, Help
import * as view from './view.js';
import * as help from './help.js';
import * as equation from './equation.js';  // B13 equations
import * as parts from './parts.js';        // R3 cover pages, Quick Parts and fields, form fields
import * as move from './move.js';          // R3 drag to move
import * as typing from './typing.js';      // Word's keys that type or move text (Alt+X, accents, Spike, F2)
import * as research from './research.js';  // Frontier, to come (References › Research)
import * as wordgaps from './wordgaps.js';  // task 67: Word's buttons Rikuy lacked (the document's)
import * as objects from './objects.js';    // formatting a drawing, a chart or a SmartArt after it is in
import * as picfx from './picfx.js';        // Corrections, Color, Transparency, Compress Pictures (C in WebAssembly)
import * as motion from './motion.js';      // task 71: File › Options › Animations, Animated caret
import * as graphs from './graphs.js';      // task 70 interactive graphs: Graph this, the web page
import * as placeholders from './placeholders.js'; // a template's placeholders selected whole, typed over
import * as powerux5 from './powerux5.js';  // power-user wave 5: shortcuts cheat sheet, jump history, quick switch file
import * as powerux8 from './powerux8.js';  // power-user wave 8: source sync, progressive expand/shrink selection, paragraph move, peek card
import * as powerux9 from './powerux9.js';  // power-user wave 9: symbol palette, comment/TODO nav, plain text copy, compile/error jump
import * as powerux10 from './powerux10.js'; // power-user wave 10: quick style picker, paragraph pins, academic text transforms
import * as powerux11 from './powerux11.js'; // power-user wave 11: ref/citation inspector, wrap picker, inline math toggle, zen mode & typewriter scroll
import * as powerux12 from './powerux12.js'; // power-user wave 12: quick add BibTeX, whole-section refactoring, outline word counts & markdown copy
import * as powerux13 from './powerux13.js'; // power-user wave 13: smart rename symbol, preamble/package manager, table/equation transforms
import * as powerux14 from './powerux14.js'; // power-user wave 14: academic snippet palette, unified element navigator & smart comment toggle
import * as powerux16 from './powerux16.js'; // power-user wave 16: macro inspector, typography lint, cited BibTeX & MWE copy
import * as powerux17 from './powerux17.js'; // power-user wave 17: section focus, auto-semantic label, writing target & sprint
import * as powerux18 from './powerux18.js'; // power-user wave 18: footnote/endnote conversions, table column alignments & numeric row sorting, draft snapshots & diff
import * as powerux15 from './powerux15.js'; // power-user wave 15: project-wide search & replace, math delimiters/pairs, environment unwrap/rename
import * as copylatex from './copylatex.js';      // power-user wave 6: Copy as LaTeX
import * as powerux6 from './powerux6.js';          // power-user wave 6: Insert Macro
import * as powerux21 from './powerux21.js';        // power-user wave 21: floats, lists, revision markup & prose inspector
import * as powerux19 from './powerux19.js'; // power-user wave 19: BibTeX cleaner, math transforms & matrix builder, review mode & extractors
import * as powerux20 from './powerux20.js'; // power-user wave 20: multi-file input tools, citation cycling & cleveref, & aligner & comment stripper
import * as powerux24 from './powerux24.js'; // power-user wave 24: table CSV/TSV & Markdown I/O, math delimiter modernizers, journal-ready LaTeX modernizers
import * as powerux25 from './powerux25.js'; // power-user wave 25: ref/cite tie-up, blind submission & layout, preamble hygiene
import * as powerux22 from './powerux22.js';        // power-user wave 22: equation & align ergonomics, table columns, submission checklist
import * as powerux27 from './powerux27.js';        // power-user wave 27: matrix & delimiter sizing, smart list manipulation, citations/figures/blockquotes

import * as powerux23 from './powerux23.js'; // power-user wave 23: custom macro expander, smart theorem/proof ergonomics, structural jumps & whitespace hygiene
import * as powerux28 from './powerux28.js';        // power-user wave 28: table ergonomics, environment & math refactoring, academic writing polish
import * as powerux29 from './powerux29.js'; // power-user wave 29: math styles, label hygiene & revision highlights
import * as powerux30 from './powerux30.js';        // power-user wave 30: bibliography & citation tools, float/caption ergonomics, number/math-text/assumption helpers
import * as powerux31 from './powerux31.js'; // power-user wave 31: prose & heading ergonomics, code & algorithm ergonomics, submission diagnostics
import * as powerux34 from './powerux34.js';
import * as powerux35 from './powerux35.js'; // power-user wave 35: math fraction/aligned ergonomics, subfigure/width/caption audits, list/appendix helpers // power-user wave 34: citation ergonomics, table row/column editing, minipages & arXiv publishing polish
import * as powerux33 from './powerux33.js';        // power-user wave 33: math row splitting & \nonumber, cleveref/duplicate/rename labels, preamble package audit/sort/setup

import * as powerux36 from './powerux36.js'; // power-user wave 36: math operators/macros/accents, theorem/proof/cases, double-spacing/lineno/overfull audit
import * as powerux32 from './powerux32.js'; // power-user wave 32: Beamer frames, table totals & siunitx columns, file-ref audit & cleanup
import * as powerux37 from './powerux37.js'; // power-user wave 37: matrix power, footnotes & editorial notes, BibTeX hygiene
import * as powerux38 from './powerux38.js'; // power-user wave 38: regression tables/significance stars/SE parens, math delimiter size/font/optimization, section extract/inline/word balance
import * as powerux41 from './powerux41.js'; // power-user wave 41: algorithms & pseudocode, code listings & inline code, appendix/abstract/keywords & JEL
import * as powerux40 from './powerux40.js'; // power-user wave 40: table column flow, math limits & scripts, submission QA
import * as powerux39 from './powerux39.js'; // power-user wave 39: TikZ diagram templates/scale/audit, Beamer columns/pause items/blocks, repeated words/unmatched delimiters/whitespace
import * as powerux44 from './powerux44.js'; // power-user wave 44: table cells & rows, environments wrapping, PDF metadata & URLs
import * as powerux45 from './powerux45.js'; // power-user wave 45: section headings & labels, emphasis/quotes/prose audit, package order & preamble setup

import * as powerux42 from './powerux42.js'; // power-user wave 42: figures & subfigures, lists & enumeration, math environments & equation hygiene
import * as powerux46 from './powerux46.js'; // power-user wave 46: theorems & proofs, footnotes & margin notes, bibliography & .bib hygiene
import * as powerux47 from './powerux47.js'; // power-user wave 47: custom macros, cross-refs & label hygiene, Beamer presentation polish
import * as powerux48 from './powerux48.js'; // power-user wave 48: matrices & linear algebra, siunitx numbers/units, glossaries & arXiv export prep
import * as powerux43 from './powerux43.js'; // power-user wave 43: citation ergonomics, page geometry/margins/landscape, color highlights/todos
import * as powerux50 from './powerux50.js'; // power-user wave 50: TikZ/PGFPlots diagrams, algorithms & code listings, multi-file appendices & dependencies
import * as powerux49 from './powerux49.js'; // power-user wave 49: empirical tables & float audit, block quotes/footnote cites/TeX spacing, referee responses/disclosures/outline depth
import * as powerux52 from './powerux52.js'; // power-user wave 52: URLs/mailto/hyperref links, typography ties & math operators, assumptions/notation/custom symbols
import * as powerux51 from './powerux51.js'; // power-user wave 51: environment tags, math delimiters/fractions/cases, working-paper front matter
import * as powerux54 from './powerux54.js'; // power-user wave 54: Beamer frames & columns, BibTeX entries & citation audit, proof qedhere/lemma & label audit
import * as powerux53 from './powerux53.js'; // power-user wave 53: regression specs & equation audit, subfigures/graphics width/figure audit, list ergonomics
import * as powerux55 from './powerux55.js'; // power-user wave 55: footnotes & note hygiene, LaTeX grid alignment & column audit, section heading refactoring
import * as powerux56 from './powerux56.js'; // power-user wave 56: appendix & robustness scaffolds, preamble hygiene, submission readiness
import * as powerux57 from './powerux57.js'; // power-user wave 57: multi-file input/include hygiene, algorithm & listing scaffolds/audit, cleveref & citation style hygiene
import * as powerux58 from './powerux58.js'; // power-user wave 58: matrix brackets/transpose, siunitx numbers/percents/ranges, TikZ/PGFPlots scaffolds & audit
import * as powerux59 from './powerux59.js'; // power-user wave 59: inline/display math ergonomics, theorem declarations, glossary & index hygiene
import * as powerux60 from './powerux60.js'; // power-user wave 60: hyperlinks/DOIs/URLs, piecewise cases & equation/align toggling, frontmatter JEL/authors
import * as powerux62 from './powerux62.js'; // power-user wave 62: expectation/hypothesis scaffolds & operator audit, landscape/page-break layout, graphicspath & bibliography setup
import * as powerux61 from './powerux61.js'; // power-user wave 61: quotes/dashes/spacing hygiene, float placement & label order, referee-response & revision markers
import * as powerux63 from './powerux63.js'; // power-user wave 63: booktabs panels & table notes, math delimiter sizing, custom macros & operators
import * as powerux65 from './powerux65.js'; // power-user wave 65: set/calculus notation, nearest-label refs & unreferenced floats, Latin abbreviations & prose
import * as powerux66 from './powerux66.js'; // power-user wave 66: cmidrule spans & column alignment, vector/norm/inner-product notation, TOC & document structure
import * as powerux67 from './powerux67.js'; // power-user wave 67: causal/econometric notation, equation star & notag hygiene, Unicode & deprecated packages
import * as powerux64 from './powerux64.js'; // power-user wave 64: optimization/Lagrangian scaffolds & math-script audit, section slug labels & hierarchy, Beamer blocks/overlays/fragile
import * as powerux69 from './powerux69.js'; // power-user wave 69: derivative notation, interval & range notation, Greek letters in math
import * as powerux68 from './powerux68.js'; // power-user wave 68: probability & distribution notation, tcolorbox callouts, subfiles / standalone structure
import * as powerux70 from './powerux70.js'; // power-user wave 70: binomial coefficient notation, radical & root notation, logic, quantifier & implication notation
import * as powerux71 from './powerux71.js'; // power-user wave 71: floor & ceiling notation, modulo & congruence notation, asymptotic (Landau) notation
import * as powerux72 from './powerux72.js'; // power-user wave 72: limit notation, integral notation, ellipsis & dots in math
import * as powerux73 from './powerux73.js'; // power-user wave 73: inequality notation, infinity notation, underbrace & overbrace annotations
import * as powerux74 from './powerux74.js'; // power-user wave 74: summation & product notation, approximation & equivalence relations, set membership & inclusion notation
import * as powerux75 from './powerux75.js'; // power-user wave 75: set operation notation, function arrow & map notation, blackboard number set notation
import * as powerux76 from './powerux76.js'; // power-user wave 76: plus-minus & sign notation, multiplication operator notation, perpendicular & parallel relation
import * as powerux77 from './powerux77.js'; // power-user wave 77: circled & direct-sum operator notation, definition & assignment relation notation, logical conjunction & disjunction notation
import * as powerux78 from './powerux78.js'; // power-user wave 78: empty set notation, therefore & because notation, precedence (partial-order) relation
import * as powerux79 from './powerux79.js'; // power-user wave 79: logical negation notation, existence quantifier notation, vertical arrow notation
import * as powerux80 from './powerux80.js'; // power-user wave 80: angle notation, turnstile (provability) relation, dagger (footnote-mark) symbol
import * as powerux81 from './powerux81.js'; // power-user wave 81: nabla (gradient) notation, triangle symbol, harpoon arrow notation
import * as powerux82 from './powerux82.js'; // power-user wave 82: degree symbol notation, diagonal arrow notation, real & imaginary part notation
import * as powerux83 from './powerux83.js'; // power-user wave 83: top & bottom symbol notation, division sign notation, much less & much greater notation
import * as powerux84 from './powerux84.js'; // power-user wave 84: star & heavy-dot operator notation, musical accidental notation, square & diamond symbol notation
import * as powerux85 from './powerux85.js'; // power-user wave 85: Hebrew letter symbol notation, script letter symbol (ell, h-bar, Weierstrass p) notation, card suit symbol notation
import * as powerux86 from './powerux86.js'; // power-user wave 86: complement symbol notation, surd symbol notation, dotless i & j notation
import * as powerux87 from './powerux87.js'; // power-user wave 87: boxed operator notation, square cup & square cap notation, squiggly arrow notation
import * as powerux88 from './powerux88.js'; // power-user wave 88: semidirect product operator notation, smile & frown symbol notation, wreath product & amalgamation notation
import * as powerux89 from './powerux89.js'; // power-user wave 89: loop arrow notation, paired arrow notation, multimap, bowtie & pitchfork notation
import * as powerux90 from './powerux90.js'; // power-user wave 90: negated arrow notation, circular arrow notation, dotted & bumpy equality notation
import * as powerux91 from './powerux91.js'; // power-user wave 91: bent arrow notation, triple arrow notation, curly logical operator notation
import * as powerux92 from './powerux92.js'; // power-user wave 92: parallel vertical arrow notation, square subset relation notation, barred logical operator notation
import * as powerux93 from './powerux93.js'; // power-user wave 93: curve arrow notation, vertical harpoon notation, two-headed arrow notation
import * as powerux94 from './powerux94.js'; // power-user wave 94: tailed arrow notation, dashed arrow notation, less-similar relation notation
import * as powerux95 from './powerux95.js'; // power-user wave 95: curly precedence relation notation, slanted less / greater relation notation, rising & falling dotted equality notation
import * as powerux96 from './powerux96.js'; // power-user wave 96: short mid / parallel relation notation, triangle relation notation, reversed similarity relation notation
import * as powerux97 from './powerux97.js'; // power-user wave 97: extended subset relation notation, curly precedence-or-equal relation notation, circle equality relation notation
import * as powerux98 from './powerux98.js'; // power-user wave 98: small set minus notation, backwards epsilon relation notation, variant proportional-to relation notation
import * as powerux99 from './powerux99.js'; // power-user wave 99: less-dot / greater-dot relation notation, double intersection / union notation, divide-on-times operator notation
import * as powerux100 from './powerux100.js'; // power-user wave 100: negated slanted less / greater relation notation, double less / greater-or-equal relation notation, double less / greater-not-equal relation notation
import * as powerux101 from './powerux101.js'; // power-user wave 101: precedence / succession not-equal relation notation, less / greater not-similar relation notation, not less / greater similar relation notation
import * as powerux102 from './powerux102.js'; // power-user wave 102: negated triangle left/right relation notation, negated triangle left/right equal relation notation, negated triangle family relation notation
import * as powerux103 from './powerux103.js'; // power-user wave 103: between relation notation, geometrically equal relation notation, backwards prime symbol notation
import * as powerux104 from './powerux104.js'; // power-user wave 104: h-slash symbol notation, mho symbol notation, eth symbol notation
import * as powerux105 from './powerux105.js'; // power-user wave 105: less-equal-greater / greater-equal-less relation notation, not double less/greater-or-equal relation notation, triple contour integral notation
import * as powerux106 from './powerux106.js'; // power-user wave 106: negated short mid relation notation, negated short parallel relation notation, negated short mid / parallel family notation
import * as powerux107 from './powerux107.js'; // power-user wave 107: double turnstile (forces) notation, negated double turnstile notation, double turnstile family notation
import * as powerux108 from './powerux108.js'; // power-user wave 108: negated precedence-or-equal relation notation, precedence / succession not-similar relation notation, negated precedence family relation notation
import * as powerux109 from './powerux109.js'; // power-user wave 109: thick similarity relation notation, thick approx & not-approx relation notation, not-approx & thick similarity family relation notation
import * as powerux110 from './powerux110.js'; // power-user wave 110: vertical negated inequality relation notation, not-approximately inequality relation notation, vertical negated inequality family relation notation
import * as powerux111 from './powerux111.js'; // power-user wave 111: lower corner delimiter notation, upper corner delimiter notation, corner quote notation
import * as powerux112 from './powerux112.js'; // power-user wave 112: diagonal-up stroke notation, diagonal-down stroke notation, crossed diagonal strokes notation
import * as powerux113 from './powerux113.js'; // power-user wave 113: F-turned (Finv) symbol notation, turned-G (Game) symbol notation, circled-S symbol notation
import * as powerux114 from './powerux114.js'; // power-user wave 114: double proper subset-not-equal relation notation, variant proper subset relation notation, variant proper superset relation notation
import * as powerux115 from './powerux115.js'; // power-user wave 115: intercal (transpose) operator notation, digamma symbol notation, black lozenge symbol notation
import * as powerux116 from './powerux116.js'; // power-user wave 116: black triangle symbol notation, black down triangle symbol notation, center dot operator notation
import * as powerux117 from './powerux117.js'; // power-user wave 117: strict square subset relation notation, not subset relation notation, does not divide relation notation
import * as powerux118 from './powerux118.js'; // power-user wave 118: approximately equal relation notation, big star symbol notation, big circle symbol notation
import * as powerux119 from './powerux119.js'; // power-user wave 119: check mark symbol notation, not congruent relation notation, not similar relation notation
import * as powerux120 from './powerux120.js'; // power-user wave 120: Maltese cross symbol notation, circled R symbol notation, precedence approximation relation notation
import * as powerux121 from './powerux121.js'; // power-user wave 121: succession approximation relation notation, left normal subgroup operator notation, open box symbol notation
import * as powerux122 from './powerux122.js'; // power-user wave 122: very much less relation notation, very much greater relation notation, double subset relation notation
import * as powerux123 from './powerux123.js'; // power-user wave 123: double superset relation notation, black triangle left symbol notation, black triangle right symbol notation
import * as powerux124 from './powerux124.js'; // power-user wave 124: right normal subgroup operator notation, left normal subgroup or equal operator notation, right normal subgroup or equal operator notation
import * as powerux125 from './powerux125.js'; // power-user wave 125: asymptotic equality relation notation, does not prove turnstile notation, left hook arrow notation
import * as powerux126 from './powerux126.js'; // power-user wave 126: less but not equal relation notation, greater but not equal relation notation, circled asterisk operator notation
import * as powerux127 from './powerux127.js'; // power-user wave 127: neither less nor equal relation notation, neither greater nor equal relation notation, circled dash operator notation
import * as powerux128 from './powerux128.js'; // power-user wave 128: precedence not approximately relation notation, succession not approximately relation notation, less-greater relation notation
import * as powerux129 from './powerux129.js'; // power-user wave 129: not less relation notation, not greater relation notation, does not precede relation notation
import * as powerux130 from './powerux130.js'; // power-user wave 130: does not succeed relation notation, multiset union operator notation, big multiset union operator notation
import * as powerux131 from './powerux131.js'; // power-user wave 131: restriction symbol notation, small integral operator notation, big circled times operator notation
import * as powerux132 from './powerux132.js'; // power-user wave 132: quadruple integral operator notation, big circled plus operator notation, big circled dot operator notation
import * as powerux133 from './powerux133.js'; // power-user wave 133: blackboard bold k symbol notation, black square symbol notation, quadruple dot accent notation
import * as powerux134 from './powerux134.js'; // power-user wave 134: double contour integral notation, big square cap notation, clockwise contour integral notation
import * as powerux135 from './powerux135.js'; // power-user wave 135: lightning symbol notation, checked symbol notation, yen symbol notation
import * as powerux136 from './powerux136.js'; // power-user wave 136: smiley symbol notation, frownie symbol notation, bell symbol notation
import * as powerux137 from './powerux137.js'; // power-user wave 137: sun symbol notation, left moon symbol notation, eighth note symbol notation
import * as powerux138 from './powerux138.js'; // power-user wave 138: diameter symbol notation, permil symbol notation, phone symbol notation
import * as powerux139 from './powerux139.js'; // power-user wave 139: female symbol notation, male symbol notation, david star symbol notation
import * as powerux140 from './powerux140.js'; // power-user wave 140: two notes symbol notation, biohazard symbol notation, yin yang symbol notation
import * as powerux141 from './powerux141.js'; // power-user wave 141: clock symbol notation, ankh symbol notation, football symbol notation
import * as powerux142 from './powerux142.js'; // power-user wave 142: recycling symbol notation, bicycle symbol notation, wheelchair symbol notation
import * as powerux143 from './powerux143.js'; // power-user wave 143: jupiter symbol notation, mercury symbol notation, uranus symbol notation
import * as powerux144 from './powerux144.js'; // power-user wave 144: aries symbol notation, gemini symbol notation, leo symbol notation
import * as powerux145 from './powerux145.js'; // power-user wave 145: libra symbol notation, sagittarius symbol notation, aquarius symbol notation
import * as powerux146 from './powerux146.js'; // power-user wave 146: peace dove symbol notation, frowny face symbol notation, mobile phone symbol notation
import * as powerux147 from './powerux147.js'; // power-user wave 147: pointing hand symbol notation, conclusion symbol notation, checked box symbol notation
import * as powerux148 from './powerux148.js'; // power-user wave 148: heart symbol notation, cross symbol notation, computer mouse symbol notation
import * as powerux149 from './powerux149.js'; // power-user wave 149: keyboard symbol notation, printer symbol notation, letter symbol notation
import * as powerux150 from './powerux150.js'; // power-user wave 150: info symbol notation, man face symbol notation, woman face symbol notation
import * as powerux151 from './powerux151.js'; // power-user wave 151: bouquet symbol notation, gents room symbol notation, hollow box symbol notation
import * as powerux152 from './powerux152.js'; // power-user wave 152: industry symbol notation, neutral symbol notation, mine sign symbol notation
import * as powerux153 from './powerux153.js'; // power-user wave 153: stop sign symbol notation, beam symbol notation, eyes dollar symbol notation
import * as powerux154 from './powerux154.js'; // power-user wave 154: CE sign symbol notation, BO logo symbol notation, X box symbol notation
import * as powerux155 from './powerux155.js'; // power-user wave 155: rewind symbol notation, forward symbol notation, earth symbol notation
import * as powerux156 from './powerux156.js'; // power-user wave 156: left scissors symbol notation, right scissors symbol notation, cutting line symbol notation
import * as powerux157 from './powerux157.js'; // power-user wave 157: ironing symbol notation, wash cotton symbol notation, move up symbol notation
import * as powerux158 from './powerux158.js'; // power-user wave 158: bleach symbol notation, tumbler symbol notation, hand wash symbol notation
import * as powerux159 from './powerux159.js'; // power-user wave 159: cleaning symbol notation, left torque symbol notation, explosion safe symbol notation
import * as powerux160 from './powerux160.js'; // power-user wave 160: fixed bearing symbol notation, no chemical cleaning symbol notation, packing waste symbol notation
import * as powerux161 from './powerux161.js'; // power-user wave 161: venus symbol notation, mars symbol notation, estimated sign symbol notation
import * as powerux162 from './powerux162.js'; // power-user wave 162: circle steel symbol notation, square steel symbol notation, flat steel symbol notation
import * as powerux163 from './powerux163.js'; // power-user wave 163: hexagon steel symbol notation, rectangle steel symbol notation, L steel symbol notation
import * as powerux164 from './powerux164.js'; // power-user wave 164: square pipe symbol notation, rectangle pipe symbol notation, circle pipe symbol notation
import * as powerux165 from './powerux165.js'; // power-user wave 165: T steel symbol notation, double T steel symbol notation, rounded L steel symbol notation
import * as powerux166 from './powerux166.js'; // power-user wave 166: rounded T steel symbol notation, rounded double T steel symbol notation, octagon steel symbol notation
import * as powerux167 from './powerux167.js'; // power-user wave 167: loose bearing symbol notation, writing hand symbol notation, celtic cross symbol notation
import * as powerux168 from './powerux168.js'; // power-user wave 168: no wash symbol notation, fax symbol notation, deleatur symbol notation
import * as powerux169 from './powerux169.js'; // power-user wave 169: angle sign symbol notation, multiplication dot symbol notation, to top symbol notation
import * as powerux170 from './powerux170.js'; // power-user wave 170: line load symbol notation, serial port symbol notation, parallel port symbol notation
import * as powerux171 from './powerux171.js'; // power-user wave 171: ascending node symbol notation, descending node symbol notation, opposition symbol notation
import * as powerux172 from './powerux172.js'; // power-user wave 172: gluon symbol notation, photon symbol notation, left turn symbol notation
import * as powerux173 from './powerux173.js'; // power-user wave 173: right turn symbol notation, thorn symbol notation, inverted e symbol notation
import * as powerux174 from './powerux174.js'; // power-user wave 174: open o symbol notation, wasy lozenge symbol notation, wasy therefore symbol notation
import * as powerux175 from './powerux175.js'; // power-user wave 175: cent sign symbol notation, APL star symbol notation, filled circle symbol notation
import * as powerux176 from './powerux176.js'; // power-user wave 176: saturn symbol notation, neptune symbol notation, pluto symbol notation
import * as powerux177 from './powerux177.js'; // power-user wave 177: taurus symbol notation, virgo symbol notation, scorpio symbol notation
import * as powerux178 from './powerux178.js'; // power-user wave 178: cancer symbol notation, capricornus symbol notation, pisces symbol notation
import * as powerux179 from './powerux179.js'; // power-user wave 179: full moon symbol notation, new moon symbol notation, vernal symbol notation
import * as powerux180 from './powerux180.js'; // power-user wave 180: apl box symbol notation, apl inverse symbol notation, apl up symbol notation
import * as powerux181 from './powerux181.js'; // power-user wave 181: left half circle symbol notation, right half circle symbol notation, atari box symbol notation
import * as powerux182 from './powerux182.js'; // power-user wave 182: pentagon symbol notation, hexagon symbol notation, half note symbol notation
import * as powerux183 from './powerux183.js'; // power-user wave 183: pointer symbol notation, long s symbol notation, wasy euro symbol notation
import * as powerux184 from './powerux184.js'; // power-user wave 184: full note symbol notation, broken vertical bar symbol notation, wasy paragraph symbol notation
import * as powerux185 from './powerux185.js'; // power-user wave 185: apl input symbol notation, apl up arrow box symbol notation, apl left arrow box symbol notation
import * as powerux186 from './powerux186.js'; // power-user wave 186: apl down arrow box symbol notation, apl right arrow box symbol notation, var hex star symbol notation
import * as powerux187 from './powerux187.js'; // power-user wave 187: left circle symbol notation, right circle symbol notation, apl minus symbol notation
import * as powerux188 from './powerux188.js'; // power-user wave 188: logof symbol notation, left half filled circle symbol notation, right half filled circle symbol notation
import * as powerux189 from './powerux189.js'; // power-user wave 189: apple command symbol notation, reversed not symbol notation, marvosym right arrow symbol notation
import * as powerux190 from './powerux190.js'; // power-user wave 190: marvosym down arrow symbol notation, marvosym equivalence symbol notation, marvosym divides symbol notation
import * as powerux191 from './powerux191.js'; // power-user wave 191: circled a symbol notation, arrow over symbol notation, bar over symbol notation
import * as powerux192 from './powerux192.js'; // power-user wave 192: marvosym congruent symbol notation, marvosym corresponds symbol notation, marvosym divides not symbol notation
import * as powerux193 from './powerux193.js'; // power-user wave 193: marvosym not congruent symbol notation, marvosym larger or equal symbol notation, marvosym less or equal symbol notation
import * as powerux194 from './powerux194.js'; // power-user wave 194: marvosym minus symbol notation, marvosym multiplication symbol notation, marvosym division symbol notation
import * as powerux195 from './powerux195.js'; // power-user wave 195: marvosym plus symbol notation, wasy HF symbol notation, wasy VHF symbol notation
import * as powerux196 from './powerux196.js'; // power-user wave 196: wasy not slash symbol notation, wasy not backslash symbol notation, wasy agemo symbol notation
import * as powerux197 from './powerux197.js'; // power-user wave 197: marvosym female female symbol notation, marvosym female male symbol notation, marvosym male male symbol notation
import * as powerux198 from './powerux198.js'; // power-user wave 198: marvosym wash at forty symbol notation, marvosym wash at sixty symbol notation, marvosym wash at ninety five symbol notation
import * as powerux199 from './powerux199.js'; // power-user wave 199: marvosym short thirty wash symbol notation, marvosym short fifty wash symbol notation, marvosym special forty wash symbol notation
import * as powerux200 from './powerux200.js'; // power-user wave 200: marvosym fax symbol notation, marvosym email ct symbol notation, marvosym striking through symbol notation
import * as powerux201 from './powerux201.js'; // power-user wave 201: marvosym short sixty wash symbol notation, marvosym short forty wash symbol notation, marvosym short ninety five wash symbol notation
import * as powerux202 from './powerux202.js'; // power-user wave 202: marvosym wash synthetics symbol notation, marvosym wash wool symbol notation, marvosym no ironing symbol notation
import * as powerux203 from './powerux203.js'; // power-user wave 203: marvosym laserbeam symbol notation, marvosym coffeecup symbol notation, marvosym radioactivity symbol notation
import * as powerux204 from './powerux204.js'; // power-user wave 204: marvosym mundus symbol notation, marvosym ladiesroom symbol notation, marvosym hermaphrodite symbol notation
import * as powerux205 from './powerux205.js'; // power-user wave 205: wasy bowtie symbol notation, wasy square symbol notation, wasy varangle symbol notation
import * as powerux206 from './powerux206.js'; // power-user wave 206: wasy octagon symbol notation, wasy black smiley symbol notation, wasy quarter note symbol notation
import * as powerux207 from './powerux207.js'; // power-user wave 207: wasy conjunction symbol notation, wasy inverse diameter symbol notation, wasy kreuz symbol notation
import * as powerux208 from './powerux208.js'; // power-user wave 208: marvosym bat symbol notation, marvosym valve symbol notation, marvosym crossed box symbol notation
import * as powerux209 from './powerux209.js'; // power-user wave 209: marvosym no tumbler symbol notation, marvosym cleaning a symbol notation, marvosym bse free symbol notation
import * as powerux210 from './powerux210.js'; // power-user wave 210: wasy recorder symbol notation, wasy currency symbol notation, wasy ac symbol notation
import * as powerux211 from './powerux211.js'; // power-user wave 211: wasy apl log symbol notation, wasy apl down symbol notation, wasy apl comment symbol notation
import * as powerux212 from './powerux212.js'; // power-user wave 212: marvosym cleaning p symbol notation, marvosym cleaning f symbol notation, marvosym cleaning ff symbol notation
import * as powerux213 from './powerux213.js'; // power-user wave 213: marvosym move down symbol notation, marvosym to bottom symbol notation, marvosym rewind to start symbol notation
import * as powerux214 from './powerux214.js'; // power-user wave 214: marvosym forward to end symbol notation, marvosym forward to index symbol notation, marvosym rewind to index symbol notation
import * as powerux215 from './powerux215.js'; // power-user wave 215: marvosym courier euro symbol notation, marvosym helvetica euro symbol notation, marvosym times euro symbol notation
import * as powerux216 from './powerux216.js'; // power-user wave 216: marvosym dingbat euro symbol notation, marvosym MALE symbol notation, marvosym FEMALE symbol notation
import * as powerux217 from './powerux217.js'; // power-user wave 217: marvosym HERMAPHRODITE symbol notation, marvosym IRONING symbol notation, marvosym lowercase ironing symbol notation
import * as powerux218 from './powerux218.js'; // power-user wave 218: dangerous bend symbol notation, left handed dangerous bend symbol notation, reversed video dangerous bend symbol notation
import * as powerux219 from './powerux219.js'; // power-user wave 219: manfnt star symbol notation, manfnt cube symbol notation, manfnt cone symbol notation
import * as powerux220 from './powerux220.js'; // power-user wave 220: manfnt kidney symbol notation, manfnt errata arrow symbol notation, manfnt concentric circles symbol notation
import * as powerux221 from './powerux221.js'; // power-user wave 221: manfnt quarter circle symbol notation, manfnt filled quarter circle symbol notation, manfnt quadrifolium symbol notation
import * as powerux222 from './powerux222.js'; // power-user wave 222: manfnt triangle up symbol notation, manfnt triangle right symbol notation, manfnt triangle down symbol notation
import * as powerux223 from './powerux223.js'; // power-user wave 223: manfnt horizontal pen nib symbol notation, manfnt vertical pen nib symbol notation, manfnt tilted pen nib symbol notation
import * as powerux224 from './powerux224.js'; // power-user wave 224: manfnt pen kidney symbol notation, manfnt left handed pen kidney symbol notation, manfnt bold kidney symbol notation
import * as powerux225 from './powerux225.js'; // power-user wave 225: marvosym florin symbol notation, marvosym cleaning pp symbol notation, wasy propto symbol notation
import * as powerux226 from './powerux226.js'; // power-user wave 226: textcomp born symbol notation, textcomp died symbol notation, textcomp married symbol notation
import * as powerux227 from './powerux227.js'; // power-user wave 227: textcomp divorced symbol notation, textcomp leaf symbol notation, textcomp musical note symbol notation
import * as powerux228 from './powerux228.js'; // power-user wave 228: textcomp interrobang symbol notation, textcomp inverted interrobang symbol notation, textcomp recipe symbol notation
import * as powerux229 from './powerux229.js'; // power-user wave 229: textcomp reference mark symbol notation, textcomp left quill bracket symbol notation, textcomp right quill bracket symbol notation
import * as powerux230 from './powerux230.js'; // power-user wave 230: textcomp copyleft symbol notation, textcomp circled p symbol notation, textcomp service mark symbol notation
import * as powerux231 from './powerux231.js'; // power-user wave 231: textcomp won symbol notation, textcomp naira symbol notation, textcomp peso symbol notation
import * as powerux232 from './powerux232.js'; // power-user wave 232: textcomp lira symbol notation, textcomp baht symbol notation, textcomp dong symbol notation
import * as powerux233 from './powerux233.js'; // power-user wave 233: textcomp guarani symbol notation, textcomp colon sign symbol notation, textcomp discount symbol notation
import * as powerux234 from './powerux234.js'; // power-user wave 234: textcomp per ten thousand symbol notation, textcomp section sign symbol notation, textcomp feminine ordinal symbol notation
import * as powerux235 from './powerux235.js'; // power-user wave 235: textcomp masculine ordinal symbol notation, textcomp superscript one symbol notation, textcomp superscript two symbol notation
import * as powerux236 from './powerux236.js'; // power-user wave 236: textcomp superscript three symbol notation, textcomp ohm symbol notation, textcomp celsius symbol notation
import * as powerux237 from './powerux237.js'; // power-user wave 237: textcomp sterling symbol notation, textcomp blank symbol notation, textcomp one half symbol notation
import * as powerux238 from './powerux238.js'; // power-user wave 238: textcomp one quarter symbol notation, textcomp three quarters symbol notation, textcomp numero symbol notation
import * as powerux239 from './powerux239.js'; // power-user wave 239: textcomp period centered symbol notation, textcomp fraction solidus symbol notation, textcomp ascii breve symbol notation
import * as powerux240 from './powerux240.js'; // power-user wave 240: textcomp ascii caron symbol notation, textcomp left double bracket symbol notation, textcomp right double bracket symbol notation
import * as powerux241 from './powerux241.js'; // power-user wave 241: textcomp left angle bracket symbol notation, textcomp right angle bracket symbol notation, textcomp straight base quote symbol notation
import * as powerux242 from './powerux242.js'; // power-user wave 242: textcomp straight double base quote symbol notation, textcomp ascii acute symbol notation, textcomp ascii dieresis symbol notation
import * as powerux243 from './powerux243.js'; // power-user wave 243: textcomp ascii grave symbol notation, textcomp double acute symbol notation, textcomp double grave symbol notation
import * as powerux244 from './powerux244.js'; // power-user wave 244: textcomp mu symbol notation, textcomp low tilde symbol notation, textcomp double hyphen symbol notation
import * as powerux245 from './powerux245.js'; // power-user wave 245: textcomp double vertical bar symbol notation, textcomp ascii tilde symbol notation, textcomp ascii macron symbol notation
import * as powerux246 from './powerux246.js'; // power-user wave 246: textcomp copyright symbol notation, textcomp registered symbol notation, textcomp trademark symbol notation
import * as powerux247 from './powerux247.js'; // power-user wave 247: textcomp pilcrow symbol notation, textcomp logical not symbol notation, textcomp times symbol notation
import * as powerux248 from './powerux248.js'; // power-user wave 248: textcomp division symbol notation, textcomp plus minus symbol notation, textcomp surd symbol notation
import * as powerux249 from './powerux249.js'; // power-user wave 249: textcomp minus symbol notation, textcomp double dagger symbol notation, textcomp up arrow symbol notation
import * as powerux250 from './powerux250.js'; // power-user wave 250: textcomp down arrow symbol notation, textcomp left arrow symbol notation, textcomp old style cent symbol notation
import * as powerux251 from './powerux251.js'; // power-user wave 251: textcomp right arrow symbol notation, textcomp currency symbol notation, textcomp florin symbol notation
import * as powerux252 from './powerux252.js'; // power-user wave 252: textcomp centered asterisk symbol notation, textcomp mho symbol notation, textcomp old style dollar symbol notation
import * as powerux253 from './powerux253.js'; // power-user wave 253: textcomp big circle symbol notation, textcomp three quarters emdash symbol notation, textcomp broken bar symbol notation
import * as powerux254 from './powerux254.js'; // power-user wave 254: textcomp zero oldstyle symbol notation, textcomp dagger symbol notation, textcomp degree symbol notation
import * as powerux255 from './powerux255.js'; // power-user wave 255: textcomp cent symbol notation, textcomp euro symbol notation, textcomp estimated symbol notation
import * as powerux256 from './powerux256.js'; // power-user wave 256: left guillemet notation, left single guillemet notation, left double quotation mark notation
import * as powerux257 from './powerux257.js'; // power-user wave 257: left single quotation mark notation, double low quotation mark notation, math section sign notation
import * as powerux258 from './powerux258.js'; // power-user wave 258: math paragraph sign notation, right guillemet notation, right single guillemet notation
import * as powerux259 from './powerux259.js'; // power-user wave 259: right double quotation mark notation, right single quotation mark notation, single low quotation mark notation
import * as powerux260 from './powerux260.js'; // power-user wave 260: textcomp one oldstyle symbol notation, textcomp two oldstyle symbol notation, textcomp three oldstyle symbol notation
import * as powerux261 from './powerux261.js'; // power-user wave 261: textcomp four oldstyle symbol notation, textcomp five oldstyle symbol notation, textcomp six oldstyle symbol notation
import * as powerux262 from './powerux262.js'; // power-user wave 262: textcomp seven oldstyle symbol notation, textcomp eight oldstyle symbol notation, textcomp nine oldstyle symbol notation
import * as powerux263 from './powerux263.js'; // power-user wave 263: marvosym zero symbol notation, marvosym one symbol notation, marvosym two symbol notation
import * as powerux264 from './powerux264.js'; // power-user wave 264: marvosym three symbol notation, marvosym four symbol notation, marvosym five symbol notation
import * as powerux265 from './powerux265.js'; // power-user wave 265: marvosym six symbol notation, marvosym seven symbol notation, marvosym eight symbol notation
import * as powerux266 from './powerux266.js'; // power-user wave 266: marvosym nine symbol notation, marvosym at symbol notation, marvosym comma symbol notation
import * as powerux267 from './powerux267.js'; // power-user wave 267: marvosym period symbol notation, marvosym left bracket symbol notation, marvosym right bracket symbol notation
import * as powerux268 from './powerux268.js'; // power-user wave 268: text marvosym zero symbol notation, text marvosym one symbol notation, text marvosym two symbol notation
import * as powerux269 from './powerux269.js'; // power-user wave 269: text marvosym three symbol notation, text marvosym four symbol notation, text marvosym five symbol notation
import * as powerux270 from './powerux270.js'; // power-user wave 270: text marvosym six symbol notation, text marvosym seven symbol notation, text marvosym eight symbol notation
import * as powerux271 from './powerux271.js'; // power-user wave 271: text marvosym nine symbol notation, text marvosym at symbol notation, text marvosym comma symbol notation
import * as powerux272 from './powerux272.js'; // power-user wave 272: text marvosym period symbol notation, text marvosym plus symbol notation, text marvosym minus symbol notation
import * as powerux273 from './powerux273.js'; // power-user wave 273: text marvosym division symbol notation, manfnt concentric diamond symbol notation, manfnt rotated quadrifolium symbol notation
import * as powerux274 from './powerux274.js'; // power-user wave 274: wasy down arrow symbol notation, wasy up arrow symbol notation, wasy left arrow symbol notation
import * as powerux275 from './powerux275.js'; // power-user wave 275: wasy right arrow symbol notation, wasy approx less or equal symbol notation, wasy approx greater or equal symbol notation
import * as powerux276 from './powerux276.js'; // power-user wave 276: wasy open circle symbol notation, manfnt rotated quarter circle symbol notation, manfnt impossible cube symbol notation
import * as powerux277 from './powerux277.js'; // power-user wave 277: diagonal dots symbol notation, vertical dots symbol notation, long left arrow symbol notation
import * as powerux278 from './powerux278.js'; // power-user wave 278: long left right arrow symbol notation, long left double arrow symbol notation, long maps to symbol notation
import * as powerux279 from './powerux279.js'; // power-user wave 279: long left right double arrow symbol notation, implied by symbol notation, gets arrow symbol notation
import * as powerux280 from './powerux280.js'; // power-user wave 280: big curly vee symbol notation, big curly wedge symbol notation, big parallel symbol notation
import * as powerux281 from './powerux281.js'; // power-user wave 281: box ast symbol notation, big interleave symbol notation, big n plus symbol notation
import * as powerux282 from './powerux282.js'; // power-user wave 282: box bar symbol notation, box circle symbol notation, box slash symbol notation
import * as powerux283 from './powerux283.js'; // power-user wave 283: box empty symbol notation, box backslash symbol notation, box box symbol notation
import * as powerux284 from './powerux284.js'; // power-user wave 284: varo plus symbol notation, varo times symbol notation, varo minus symbol notation
import * as powerux285 from './powerux285.js'; // power-user wave 285: varo slash symbol notation, varo dot symbol notation, big box symbol notation
import * as powerux286 from './powerux286.js'; // power-user wave 286: varo ast symbol notation, varo bar symbol notation, varo circle symbol notation
import * as powerux287 from './powerux287.js'; // power-user wave 287: varo backslash symbol notation, varo less than symbol notation, varo greater than symbol notation
import * as powerux288 from './powerux288.js'; // power-user wave 288: varo vee symbol notation, varo wedge symbol notation, stmaryrd y left symbol notation
import * as powerux289 from './powerux289.js'; // power-user wave 289: stmaryrd y right symbol notation, stmaryrd y up symbol notation, stmaryrd y down symbol notation
import * as powerux290 from './powerux290.js'; // power-user wave 290: stmaryrd baro symbol notation, stmaryrd tall oblong symbol notation, stmaryrd bin ampersand symbol notation
import * as powerux291 from './powerux291.js'; // power-user wave 291: stmaryrd bindnasrepma symbol notation, stmaryrd oblong symbol notation, stmaryrd sslash symbol notation
import * as powerux292 from './powerux292.js'; // power-user wave 292: stmaryrd bbslash symbol notation, stmaryrd minuso symbol notation, stmaryrd moo symbol notation
import * as powerux293 from './powerux293.js'; // power-user wave 293: stmaryrd vartimes symbol notation, stmaryrd fat slash symbol notation, stmaryrd left slice symbol notation
import * as powerux294 from './powerux294.js'; // power-user wave 294: stmaryrd right slice symbol notation, stmaryrd fat backslash symbol notation, stmaryrd fat semi symbol notation
import * as powerux295 from './powerux295.js'; // power-user wave 295: stmaryrd short left arrow symbol notation, stmaryrd short right arrow symbol notation, stmaryrd short up arrow symbol notation
import * as powerux296 from './powerux296.js'; // power-user wave 296: stmaryrd short down arrow symbol notation, stmaryrd var big circ symbol notation, stmaryrd var curly vee symbol notation
import * as powerux297 from './powerux297.js'; // power-user wave 297: stmaryrd var curly wedge symbol notation, stmaryrd in plus symbol notation, stmaryrd ni plus symbol notation
import * as powerux298 from './powerux298.js'; // power-user wave 298: stmaryrd lbag symbol notation, stmaryrd rbag symbol notation, stmaryrd subset plus symbol notation
import * as powerux299 from './powerux299.js'; // power-user wave 299: stmaryrd supset plus symbol notation, stmaryrd subset plus eq symbol notation, stmaryrd supset plus eq symbol notation
import * as powerux300 from './powerux300.js'; // power-user wave 300: stmaryrd triangle left eq slant symbol notation, stmaryrd triangle right eq slant symbol notation, stmaryrd obslash symbol notation
import * as powerux301 from './powerux301.js'; // power-user wave 301: stmaryrd oless than symbol notation, stmaryrd ogreater than symbol notation, stmaryrd ovee symbol notation
import * as powerux302 from './powerux302.js'; // power-user wave 302: stmaryrd owedge symbol notation, stmaryrd llfloor symbol notation, stmaryrd rrfloor symbol notation
import * as powerux303 from './powerux303.js'; // power-user wave 303: stmaryrd llceil symbol notation, stmaryrd rrceil symbol notation, stmaryrd llparenthesis symbol notation
import * as powerux304 from './powerux304.js'; // power-user wave 304: stmaryrd rrparenthesis symbol notation, stmaryrd merge symbol notation, stmaryrd nnearrow symbol notation
import * as powerux305 from './powerux305.js'; // power-user wave 305: stmaryrd nnwarrow symbol notation, stmaryrd ssearrow symbol notation, stmaryrd sswarrow symbol notation
import * as powerux306 from './powerux306.js'; // power-user wave 306: stmaryrd left arrow triangle symbol notation, stmaryrd right arrow triangle symbol notation, stmaryrd left right arrow triangle symbol notation
import * as powerux307 from './powerux307.js'; // power-user wave 307: stmaryrd left right arrow eq symbol notation, stmaryrd ntriangle left eq slant symbol notation, stmaryrd ntriangle right eq slant symbol notation
import * as powerux308 from './powerux308.js'; // power-user wave 308: stmaryrd big Lbag symbol notation, stmaryrd big Rbag symbol notation, stmaryrd arrow not symbol notation
import * as powerux309 from './powerux309.js'; // power-user wave 309: stmaryrd big arrow not symbol notation, stmaryrd maps from char symbol notation, stmaryrd maps to char symbol notation
import * as powerux310 from './powerux310.js'; // power-user wave 310: stmaryrd curly vee up arrow symbol notation, stmaryrd curly vee down arrow symbol notation, stmaryrd curly wedge up arrow symbol notation
import * as powerux311 from './powerux311.js'; // power-user wave 311: stmaryrd curly wedge down arrow symbol notation, esint dots int symbol notation, esint fint symbol notation
import * as powerux312 from './powerux312.js'; // power-user wave 312: esint land down int symbol notation, esint land up int symbol notation, esint square double int symbol notation
import * as powerux313 from './powerux313.js'; // power-user wave 313: esint square int symbol notation, esint var oint clockwise symbol notation, esint var oint counterclockwise symbol notation
import * as powerux314 from './powerux314.js'; // power-user wave 314: wasysym LHD symbol notation, wasysym RHD symbol notation, wasysym text LHD symbol notation
import * as powerux315 from './powerux315.js'; // power-user wave 315: wasysym text RHD symbol notation, wasysym var oint symbol notation, wasysym earth symbol notation
import * as powerux316 from './powerux316.js'; // power-user wave 316: halloweenmath pumpkin symbol notation, halloweenmath skull symbol notation, halloweenmath math ghost symbol notation
import * as powerux317 from './powerux317.js'; // power-user wave 317: halloweenmath math bat symbol notation, halloweenmath math witch symbol notation, halloweenmath math cloud symbol notation
import * as powerux318 from './powerux318.js'; // power-user wave 318: keystroke enter symbol notation, keystroke tab symbol notation, keystroke esc symbol notation
import * as powerux319 from './powerux319.js'; // power-user wave 319: keystroke shift symbol notation, keystroke ctrl symbol notation, keystroke alt symbol notation
import * as powerux320 from './powerux320.js'; // power-user wave 320: keystroke del symbol notation, keystroke home symbol notation, keystroke end symbol notation
import * as powerux321 from './powerux321.js'; // power-user wave 321: keystroke ins symbol notation, keystroke pgup symbol notation, keystroke pgdown symbol notation
import * as powerux322 from './powerux322.js'; // power-user wave 322: keystroke prtsc symbol notation, keystroke scroll symbol notation, keystroke break symbol notation
import * as powerux323 from './powerux323.js'; // power-user wave 323: keystroke spacebar symbol notation, keystroke bspace symbol notation, keystroke altgr symbol notation
import * as powerux324 from './powerux324.js'; // power-user wave 324: keystroke numlock symbol notation, keystroke uarrow symbol notation, keystroke darrow symbol notation
import * as powerux325 from './powerux325.js'; // power-user wave 325: keystroke larrow symbol notation, keystroke rarrow symbol notation, halloweenmath big pumpkin symbol notation
import * as powerux326 from './powerux326.js'; // power-user wave 326: halloweenmath reverse math witch symbol notation, halloweenmath reverse math cloud symbol notation, halloweenmath math left bat symbol notation
import * as powerux327 from './powerux327.js'; // power-user wave 327: halloweenmath math right bat symbol notation, halloweenmath math left ghost symbol notation, halloweenmath math right ghost symbol notation
import * as powerux328 from './powerux328.js'; // power-user wave 328: halloweenmath big skull symbol notation, halloweenmath left broom symbol notation, halloweenmath right broom symbol notation
import * as powerux329 from './powerux329.js'; // power-user wave 329: halloweenmath extensible left broom symbol notation, halloweenmath extensible right broom symbol notation, halloweenmath left pitchfork symbol notation
import * as powerux330 from './powerux330.js'; // power-user wave 330: halloweenmath right pitchfork symbol notation, halloweenmath over bat symbol notation, halloweenmath under bat symbol notation
import * as powerux331 from './powerux331.js'; // power-user wave 331: halloweenmath extensible left pitchfork symbol notation, halloweenmath extensible right pitchfork symbol notation, halloweenmath over left broom symbol notation
import * as powerux332 from './powerux332.js'; // power-user wave 332: halloweenmath over right broom symbol notation, halloweenmath under left broom symbol notation, halloweenmath under right broom symbol notation
import * as powerux333 from './powerux333.js'; // power-user wave 333: halloweenmath over left pitchfork symbol notation, halloweenmath over right pitchfork symbol notation, halloweenmath under left pitchfork symbol notation
import * as powerux334 from './powerux334.js'; // power-user wave 334: halloweenmath under right pitchfork symbol notation, halloweenmath extensible left witch on broom symbol notation, halloweenmath extensible right witch on broom symbol notation
import * as powerux335 from './powerux335.js'; // power-user wave 335: halloweenmath extensible left witch on pitchfork symbol notation, halloweenmath extensible right witch on pitchfork symbol notation, halloweenmath overscript left arrow symbol notation
import * as powerux336 from './powerux336.js'; // power-user wave 336: halloweenmath overscript right arrow symbol notation, halloweenmath overscript left right arrow symbol notation, halloweenmath underscript left arrow symbol notation
import * as powerux337 from './powerux337.js'; // power-user wave 337: halloweenmath underscript right arrow symbol notation, halloweenmath underscript left right arrow symbol notation, halloweenmath overscript left broom symbol notation
import * as powerux338 from './powerux338.js'; // power-user wave 338: halloweenmath overscript right broom symbol notation, halloweenmath underscript left broom symbol notation, halloweenmath underscript right broom symbol notation
import * as powerux339 from './powerux339.js'; // power-user wave 339: halloweenmath overscript left pitchfork symbol notation, halloweenmath overscript right pitchfork symbol notation, halloweenmath underscript left pitchfork symbol notation
import * as powerux340 from './powerux340.js'; // power-user wave 340: halloweenmath underscript right pitchfork symbol notation, halloweenmath over left witch on broom symbol notation, halloweenmath over right witch on broom symbol notation
import * as powerux341 from './powerux341.js'; // power-user wave 341: halloweenmath under left witch on broom symbol notation, halloweenmath under right witch on broom symbol notation, halloweenmath over left witch on pitchfork symbol notation
import * as powerux342 from './powerux342.js'; // power-user wave 342: halloweenmath over right witch on pitchfork symbol notation, halloweenmath under left witch on pitchfork symbol notation, halloweenmath under right witch on pitchfork symbol notation
import * as powerux343 from './powerux343.js'; // power-user wave 343: halloweenmath over left swishing ghost symbol notation, halloweenmath over right swishing ghost symbol notation, halloweenmath under left swishing ghost symbol notation
import * as powerux344 from './powerux344.js'; // power-user wave 344: halloweenmath under right swishing ghost symbol notation, halloweenmath over left fluttering bat symbol notation, halloweenmath over right fluttering bat symbol notation
import * as powerux345 from './powerux345.js'; // power-user wave 345: halloweenmath under left fluttering bat symbol notation, halloweenmath under right fluttering bat symbol notation, halloweenmath extensible left swishing ghost symbol notation
import * as powerux346 from './powerux346.js'; // power-user wave 346: halloweenmath extensible right swishing ghost symbol notation, halloweenmath extensible left fluttering bat symbol notation, halloweenmath extensible right fluttering bat symbol notation
import * as powerux347 from './powerux347.js'; // power-user wave 347: eurosym official euro symbol notation, eurosym euro bars symbol notation, eurosym euro bars narrow symbol notation
import * as powerux348 from './powerux348.js'; // power-user wave 348: eurosym euro bars wide symbol notation, eurosym generic euro symbol notation, eurosym generic euro narrow symbol notation
import * as powerux349 from './powerux349.js'; // power-user wave 349: eurosym generic euro wide symbol notation, trsym horizontal transform symbol notation, trsym inverse horizontal transform symbol notation
import * as powerux350 from './powerux350.js'; // power-user wave 350: trsym vertical transform symbol notation, trsym inverse vertical transform symbol notation, txfonts variant blackboard bold k symbol notation
import * as powerux351 from './powerux351.js'; // power-user wave 351: pxfonts double contour clockwise integral symbol notation, pxfonts double contour counterclockwise integral symbol notation, pxfonts triple contour clockwise integral symbol notation
import * as powerux352 from './powerux352.js'; // power-user wave 352: pxfonts triple contour counterclockwise integral symbol notation, pxfonts variant double contour clockwise integral symbol notation, pxfonts variant double contour counterclockwise integral symbol notation
import * as powerux353 from './powerux353.js'; // power-user wave 353: pxfonts variant triple contour clockwise integral symbol notation, pxfonts variant triple contour counterclockwise integral symbol notation, pxfonts square triple integral symbol notation
import * as powerux354 from './powerux354.js'; // power-user wave 354: txfonts mapped from symbol notation, txfonts double mapped from symbol notation, txfonts long mapped from symbol notation
import * as powerux355 from './powerux355.js'; // power-user wave 355: txfonts long double mapped from symbol notation, txfonts multi mapped from symbol notation, txfonts multi double mapped from symbol notation
import * as powerux356 from './powerux356.js'; // power-user wave 356: txfonts multi mapped to symbol notation, txfonts multi double mapped to symbol notation, txfonts mapped to symbol notation
import * as powerux357 from './powerux357.js'; // power-user wave 357: txfonts long multi mapped from symbol notation, txfonts long multi double mapped from symbol notation, txfonts long multi mapped to symbol notation
import * as powerux358 from './powerux358.js'; // power-user wave 358: txfonts long multi double mapped to symbol notation, txfonts circled bar symbol notation, txfonts circled dot left symbol notation
import * as powerux359 from './powerux359.js'; // power-user wave 359: txfonts circled dot right symbol notation, txfonts circle left symbol notation, txfonts circle right symbol notation
import * as powerux360 from './powerux360.js'; // power-user wave 360: txfonts multimap both symbol notation, txfonts multimap dot symbol notation, txfonts multimap dot both symbol notation
import * as powerux361 from './powerux361.js'; // power-user wave 361: txfonts multimap dot both a symbol notation, txfonts multimap dot both b symbol notation, txfonts multimap inverse symbol notation
import * as powerux362 from './powerux362.js'; // power-user wave 362: txfonts multimap dot inverse symbol notation, txfonts box dot left symbol notation, txfonts box dot right symbol notation
import * as powerux363 from './powerux363.js'; // power-user wave 363: txfonts box dot left arrow symbol notation, txfonts box dot right arrow symbol notation, txfonts box left symbol notation
import * as powerux364 from './powerux364.js'; // power-user wave 364: txfonts box right symbol notation, txfonts box left arrow symbol notation, txfonts box right arrow symbol notation
import * as powerux365 from './powerux365.js'; // power-user wave 365: txfonts diamond dot symbol notation, txfonts diamond dot left symbol notation, txfonts diamond dot right symbol notation
import * as powerux366 from './powerux366.js'; // power-user wave 366: txfonts diamond dot left arrow symbol notation, txfonts diamond dot right arrow symbol notation, txfonts diamond left symbol notation
import * as powerux367 from './powerux367.js'; // power-user wave 367: txfonts diamond right symbol notation, txfonts diamond left arrow symbol notation, txfonts diamond right arrow symbol notation
import * as powerux368 from './powerux368.js'; // power-user wave 368: txfonts diamond black symbol notation, txfonts square cap plus symbol notation, txfonts square cup plus symbol notation
import * as powerux369 from './powerux369.js'; // power-user wave 369: txfonts open times symbol notation, txfonts lambda bar symbol notation, txfonts lambda slash symbol notation
import * as powerux370 from './powerux370.js'; // power-user wave 370: txfonts variant product symbol notation, txfonts variant parallel symbol notation, txfonts variant parallel inverse symbol notation
import * as powerux371 from './powerux371.js'; // power-user wave 371: txfonts strict if symbol notation, txfonts strict fi symbol notation, txfonts strict iff symbol notation
import * as powerux372 from './powerux372.js'; // power-user wave 372: txfonts left join symbol notation, txfonts right join symbol notation, txfonts open join symbol notation
import * as powerux373 from './powerux373.js'; // power-user wave 373: txfonts left squiggly arrow symbol notation, txfonts dashed left right arrow symbol notation, txfonts medium bullet symbol notation
import * as powerux374 from './powerux374.js'; // power-user wave 374: txfonts medium circle symbol notation, txfonts left right times symbol notation, txfonts colon approx symbol notation
import * as powerux375 from './powerux375.js'; // power-user wave 375: txfonts colon sim symbol notation, txfonts northeast double arrow symbol notation, txfonts northwest double arrow symbol notation
import * as powerux376 from './powerux376.js'; // power-user wave 376: txfonts southeast double arrow symbol notation, txfonts southwest double arrow symbol notation, txfonts negated two head right arrow symbol notation
import * as powerux377 from './powerux377.js'; // power-user wave 377: txfonts negated two head left arrow symbol notation, txfonts double colon approx symbol notation, txfonts double colon sim symbol notation
import * as powerux378 from './powerux378.js'; // power-user wave 378: txfonts big square cap plus symbol notation, txfonts big square cup plus symbol notation, txfonts double colon equals symbol notation
import * as powerux379 from './powerux379.js'; // power-user wave 379: txfonts equals double colon symbol notation, txfonts double colon dash symbol notation, txfonts dash double colon symbol notation
import * as powerux380 from './powerux380.js'; // power-user wave 380: txfonts upright alpha symbol notation, txfonts upright beta symbol notation, txfonts upright gamma symbol notation
import * as powerux381 from './powerux381.js'; // power-user wave 381: txfonts upright delta symbol notation, txfonts upright epsilon symbol notation, txfonts upright zeta symbol notation
import * as powerux382 from './powerux382.js'; // power-user wave 382: txfonts upright eta symbol notation, txfonts upright theta symbol notation, txfonts upright iota symbol notation
import * as powerux383 from './powerux383.js'; // power-user wave 383: txfonts upright kappa symbol notation, txfonts upright lambda symbol notation, txfonts upright mu symbol notation
import * as powerux384 from './powerux384.js'; // power-user wave 384: txfonts upright nu symbol notation, txfonts upright xi symbol notation, txfonts upright pi symbol notation
// (a method name two modules both add throws here: test/commands.test.mjs imports this file)
export const methods = joinMethods({}, Object.fromEntries(Object.entries({ frame, font, para, lists, styles, find, page, table, picture, refs, review, proofing, insert, file, view, help, equation, parts, move, typing, research, wordgaps, objects, picfx, graphs, motion, placeholders, powerux5, powerux9, powerux8, powerux10, powerux11, powerux12, powerux13, powerux14, powerux16, powerux17, powerux15, powerux18, copylatex, powerux6, powerux21, powerux19, powerux20, powerux24, powerux25, powerux22, powerux27, powerux23, powerux28, powerux29, powerux30, powerux31, powerux34, powerux35, powerux33, powerux36, powerux32, powerux37, powerux38, powerux41, powerux40, powerux39, powerux44, powerux45, powerux42, powerux46, powerux47, powerux48, powerux43, powerux50, powerux49, powerux52, powerux51, powerux54, powerux53, powerux55, powerux56, powerux57, powerux58, powerux59, powerux60, powerux62, powerux61, powerux63, powerux65, powerux66, powerux67, powerux64, powerux69, powerux68, powerux70, powerux71, powerux72, powerux73, powerux74, powerux75, powerux76, powerux77, powerux78, powerux79, powerux80, powerux81, powerux82, powerux83, powerux84, powerux85, powerux86, powerux87, powerux88, powerux89, powerux90, powerux91, powerux92, powerux93, powerux94, powerux95, powerux96, powerux97, powerux98, powerux99, powerux100, powerux101, powerux102, powerux103, powerux104, powerux105, powerux106, powerux107, powerux108, powerux109, powerux110, powerux111, powerux112, powerux113, powerux114, powerux115, powerux116, powerux117, powerux118, powerux119, powerux120, powerux121, powerux122, powerux123, powerux124, powerux125, powerux126, powerux127, powerux128, powerux129, powerux130, powerux131, powerux132, powerux133, powerux134, powerux135, powerux136, powerux137, powerux138, powerux139, powerux140, powerux141, powerux142, powerux143, powerux144, powerux145, powerux146, powerux147, powerux148, powerux149, powerux150, powerux151, powerux152, powerux153, powerux154, powerux155, powerux156, powerux157, powerux158, powerux159, powerux160, powerux161, powerux162, powerux163, powerux164, powerux165, powerux166, powerux167, powerux168, powerux169, powerux170, powerux171, powerux172, powerux173, powerux180, powerux181, powerux182, powerux183, powerux184, powerux185, powerux186, powerux187, powerux188, powerux189, powerux190, powerux191, powerux192, powerux193, powerux194, powerux195, powerux196, powerux197, powerux198, powerux199, powerux200, powerux201, powerux202, powerux203, powerux204, powerux205, powerux206, powerux207, powerux208, powerux209, powerux210, powerux211, powerux212, powerux213, powerux214, powerux215, powerux216, powerux217, powerux218, powerux219, powerux220, powerux221, powerux222, powerux223, powerux224, powerux225, powerux226, powerux227, powerux228, powerux229, powerux230, powerux231, powerux232, powerux233, powerux234, powerux235, powerux236, powerux237, powerux238, powerux239, powerux240, powerux241, powerux242, powerux243, powerux244, powerux245, powerux246, powerux247, powerux248, powerux249, powerux250, powerux251, powerux252, powerux253, powerux254, powerux255, powerux256, powerux257, powerux258, powerux259, powerux260, powerux261, powerux262, powerux263, powerux264, powerux265, powerux266, powerux267, powerux268, powerux269, powerux270, powerux271, powerux272, powerux273, powerux274, powerux275, powerux276, powerux277, powerux278, powerux279, powerux280, powerux281, powerux282, powerux283, powerux284, powerux285, powerux286, powerux287, powerux288, powerux289, powerux290, powerux291, powerux292, powerux293, powerux294, powerux295, powerux296, powerux297, powerux298, powerux299, powerux300, powerux301, powerux302, powerux303, powerux304, powerux305, powerux306, powerux307, powerux308, powerux309, powerux310, powerux311, powerux312, powerux313, powerux314, powerux315, powerux316, powerux317, powerux318, powerux319, powerux320, powerux321, powerux322, powerux323, powerux324, powerux325, powerux326, powerux327, powerux328, powerux329, powerux330, powerux331, powerux332, powerux333, powerux334, powerux335, powerux336, powerux337, powerux338, powerux339, powerux340, powerux341, powerux342, powerux343, powerux344, powerux345, powerux346, powerux347, powerux348, powerux349, powerux350, powerux351, powerux352, powerux353, powerux354, powerux355, powerux356, powerux357, powerux358, powerux359, powerux360, powerux361, powerux362, powerux363, powerux364, powerux365, powerux366, powerux367, powerux368, powerux369, powerux370, powerux371, powerux372, powerux373, powerux374, powerux375, powerux376, powerux377, powerux378, powerux379, powerux380, powerux381, powerux382, powerux383, powerux384 }).map(([k, m]) => ['src/cmd/' + k + '.js', m.methods || {}])));
