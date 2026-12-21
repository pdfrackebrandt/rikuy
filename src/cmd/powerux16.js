// Power-user UI/UX wave 16:
// 1. Project Macro & Notation Inspector (Ctrl+Alt+Shift+G) — scan project macros, usage counts,
//    insert at caret, jump to definition (with jumpHistory), and inline Define New Macro.
// 2. Academic LaTeX Typography Lint & One-Click Fixer (Ctrl+Alt+Shift+Y) — detects straight quotes,
//    missing ~ ties, raw ..., bare math operators, and double spaces; Jump, Fix One, atomic Fix All.
// 3. Power-User Copy Helpers (Tell Me & Cheat Sheet) — Copy Cited BibTeX Entries & Copy Minimal LaTeX MWE.

import { register } from '../commands.js';
import { openMacroInspector } from '../ui/macroinspector.js';
import { openLatexLint } from '../ui/latexlint.js';
import { copyCitedBibtex, copyMinimalMwe } from '../ui/copyhelpers.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

register([
  {
    id: 'macro-inspector',
    name: 'Project Macro & Notation Inspector',
    title: 'Inspect all project LaTeX macros and math operators, view usage counts, insert at caret, jump to definition, or define new macros (Ctrl+Alt+Shift+G)',
    synonyms: ['Macro inspector', 'Notation inspector', 'LaTeX macros', 'Define macro', 'Newcommand', 'Math operators', 'Project macros'],
    keys: ['Ctrl+Alt+Shift+G'],
    keyScope: 'app',
    when: hasFiles,
    run: (app) => openMacroInspector(app),
  },
  {
    id: 'latex-typography-lint',
    name: 'LaTeX Typography Lint',
    title: 'Scan document for publication LaTeX typography issues (straight quotes, missing ~ ties, raw ..., bare math operators, double spaces) with one-click fixes (Ctrl+Alt+Shift+Y)',
    synonyms: ['Typography lint', 'LaTeX lint', 'Lint LaTeX', 'Fix typography', 'Publication lint', 'Straight quotes', 'Non-breaking tie', 'Bare math operators'],
    keys: ['Ctrl+Alt+Shift+Y'],
    keyScope: 'app',
    when: hasFiles,
    run: (app) => openLatexLint(app),
  },
  {
    id: 'copy-cited-bibtex',
    name: 'Copy Cited BibTeX Entries',
    title: 'Extract and copy only the BibTeX entries cited in the active document to the clipboard',
    synonyms: ['Copy cited bib', 'Export cited BibTeX', 'Cited references BibTeX', 'Subset BibTeX'],
    when: hasFiles,
    run: (app) => copyCitedBibtex(app),
  },
  {
    id: 'copy-minimal-mwe',
    name: 'Copy Minimal LaTeX MWE',
    title: 'Copy a self-contained minimal working example (preamble + current selection or section) to the clipboard',
    synonyms: ['Copy MWE', 'Minimal working example', 'Copy minimal example', 'LaTeX MWE', 'Self-contained LaTeX'],
    when: hasFiles,
    run: (app) => copyMinimalMwe(app),
  },
]);

export const methods = {};
