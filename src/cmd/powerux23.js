// Power-user UI/UX wave 23 (Tell Me / Command Registry only — no new keyboard chords):
// 1. Custom Macro Expander / Inliner: Expand Custom Macro at Caret, Expand All Uses of Macro at Caret
// 2. Smart Theorem & Proof Ergonomics: Insert Matching Proof, Move Proof to Appendix,
//    Toggle Numbered / Starred Theorem Environment
// 3. Structural Jumps & Submission Hygiene: Jump to Preamble, Jump to Document Body,
//    Jump to Bibliography, Insert or Jump to Abstract & Keywords,
//    Normalize Blank Lines & Trailing Whitespace

import { register } from '../commands.js';
import { expandMacroAtCaret, expandAllMacroUses } from '../ui/macroexpand.js';
import { insertMatchingProof, moveProofToAppendix, toggleTheoremStarred } from '../ui/proofpower.js';
import {
  jumpToPreamble,
  jumpToDocumentBody,
  jumpToBibliography,
  insertOrJumpAbstract,
  normalizeWhitespace,
} from '../ui/structpower.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

register([
  {
    id: 'expand-macro-at-caret',
    name: 'Expand Custom Macro at Caret',
    title: 'Inline the user-defined \\macro invocation at the caret with its parsed arguments (single Undo)',
    synonyms: ['Expand Macro', 'Inline Macro', 'Inline Custom Macro', 'Unroll Macro', 'Macro Expand'],
    when: hasFiles,
    run: (app, _args, at) => expandMacroAtCaret(app, at),
  },
  {
    id: 'expand-all-macro-uses',
    name: 'Expand All Uses of Macro at Caret',
    title: 'Inline every body occurrence of the custom \\macro under the caret in the active file (single Undo)',
    synonyms: ['Expand All Macro Uses', 'Inline All Uses of Macro', 'Inline All Macro', 'Unroll All Macro Uses'],
    when: hasFiles,
    run: (app, _args, at) => expandAllMacroUses(app, at),
  },
  {
    id: 'insert-matching-proof',
    name: 'Insert Matching Proof',
    title: 'Jump to the existing proof of this theorem, or add a semantic label, amsthm, and \\begin{proof} right after it',
    synonyms: ['Insert Proof', 'Add Matching Proof', 'Jump to Proof', 'Theorem Proof', 'Create Proof'],
    when: hasFiles,
    run: (app, _args, at) => insertMatchingProof(app, at),
  },
  {
    id: 'move-proof-to-appendix',
    name: 'Move Proof to Appendix',
    title: 'Move the enclosing \\begin{proof} to \\appendix / \\section{Proofs} and leave an inline Appendix pointer',
    synonyms: ['Proof to Appendix', 'Extract Proof to Appendix', 'Defer Proof to Appendix', 'Appendix Proof'],
    when: hasFiles,
    run: (app, _args, at) => moveProofToAppendix(app, at),
  },
  {
    id: 'toggle-theorem-starred',
    name: 'Toggle Numbered / Starred Theorem Environment',
    title: 'Toggle the enclosing theorem, lemma, proposition, corollary, definition, remark, example, claim or conjecture between numbered and starred (*)',
    synonyms: ['Toggle Starred Theorem', 'Numbered Theorem', 'Unnumbered Theorem', 'Theorem Star', 'Star Theorem Environment'],
    when: hasFiles,
    run: (app, _args, at) => toggleTheoremStarred(app, at),
  },
  {
    id: 'jump-to-preamble',
    name: 'Jump to Preamble',
    title: 'Move the caret to the end of the preamble just before \\begin{document} (Ctrl+Alt+Left returns)',
    synonyms: ['Go to Preamble', 'Preamble', 'Open Preamble', 'Edit Preamble'],
    when: hasFiles,
    run: (app, _args, at) => jumpToPreamble(app, at),
  },
  {
    id: 'jump-to-document-body',
    name: 'Jump to Document Body',
    title: 'Move the caret to the start of the document body right after \\begin{document} (Ctrl+Alt+Left returns)',
    synonyms: ['Go to Document Body', 'Start of Document', 'Document Body', 'Begin Document'],
    when: hasFiles,
    run: (app, _args, at) => jumpToDocumentBody(app, at),
  },
  {
    id: 'jump-to-bibliography',
    name: 'Jump to Bibliography',
    title: 'Move the caret to \\bibliography, \\printbibliography, or \\begin{thebibliography} (Ctrl+Alt+Left returns)',
    synonyms: ['Go to Bibliography', 'Jump to References', 'Bibliography Section', 'Printbibliography'],
    when: hasFiles,
    run: (app, _args, at) => jumpToBibliography(app, at),
  },
  {
    id: 'insert-or-jump-abstract',
    name: 'Insert or Jump to Abstract & Keywords',
    title: 'Jump to \\begin{abstract} if present, or insert an abstract and keywords block after \\maketitle / \\begin{document}',
    synonyms: ['Abstract', 'Jump to Abstract', 'Insert Abstract', 'Abstract and Keywords', 'Add Abstract'],
    when: hasFiles,
    run: (app, _args, at) => insertOrJumpAbstract(app, at),
  },
  {
    id: 'normalize-whitespace',
    name: 'Normalize Blank Lines & Trailing Whitespace',
    title: 'Strip trailing spaces/tabs and collapse 3+ newlines to a single blank line, preserving verbatim environments',
    synonyms: ['Clean Whitespace', 'Strip Trailing Whitespace', 'Collapse Blank Lines', 'Normalize Blank Lines', 'Trim Trailing Spaces', 'Submission Hygiene'],
    when: hasFiles,
    run: (app, _args, at) => normalizeWhitespace(app, at),
  },
]);

export const methods = {};
