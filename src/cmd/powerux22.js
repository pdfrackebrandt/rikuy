// Power-user UI/UX wave 22 (Tell Me / Command Registry only — no new keyboard chords):
// 1. Academic Equation & Align Ergonomics: Toggle Equation Numbering (*), Toggle Line Numbering
//    (\notag) in Align, Split Display Equation into Multi-line align
// 2. Smart Table Column Power Operations: Move Table Column Left / Right, Duplicate Table Column,
//    Delete Table Column
// 3. Pre-Submission Academic Checklist

import { register } from '../commands.js';
import {
  toggleEquationNumbering,
  toggleAlignLineNotag,
  splitEquationToAlign,
  moveTableColumnLeft,
  moveTableColumnRight,
  duplicateTableColumn,
  deleteTableColumn,
  openPresubmissionChecklist,
} from '../ui/powerux22.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

register([
  {
    id: 'toggle-equation-numbering',
    name: 'Toggle Equation Numbering (*)',
    title: 'Toggle the enclosing equation, align, gather, multline, flalign or alignat between numbered and starred',
    synonyms: ['Equation Numbering', 'Star Equation', 'Unnumbered Equation', 'Numbered Equation', 'Toggle Starred Equation'],
    when: hasFiles,
    run: (app, _args, at) => toggleEquationNumbering(app, at),
  },
  {
    id: 'toggle-align-line-notag',
    name: 'Toggle Line Numbering (\\notag) in Align',
    title: 'Suppress or restore the number of the current row in a numbered align, gather, flalign or alignat with \\notag',
    synonyms: ['Notag', 'Suppress Line Number', 'Row Number', 'No Number This Line', 'Toggle notag'],
    when: hasFiles,
    run: (app, _args, at) => toggleAlignLineNotag(app, at),
  },
  {
    id: 'split-equation-to-align',
    name: 'Split Display Equation into Multi-line align',
    title: 'Split a single-line equation, equation* or \\[...\\] at its = (or + / -) signs into an align with &= markers, keeping \\label',
    synonyms: ['Split Equation', 'Equation to Align', 'Multi-line Equation', 'Break Equation', 'Align Split'],
    when: hasFiles,
    run: (app, _args, at) => splitEquationToAlign(app, at),
  },
  {
    id: 'move-table-column-left',
    name: 'Move Table Column Left',
    title: 'Swap the active table column with the one to its left, in the column specification and every row',
    synonyms: ['Column Left', 'Shift Column Left', 'Swap Column Left', 'Move Column Left'],
    when: hasFiles,
    run: (app, _args, at) => moveTableColumnLeft(app, at),
  },
  {
    id: 'move-table-column-right',
    name: 'Move Table Column Right',
    title: 'Swap the active table column with the one to its right, in the column specification and every row',
    synonyms: ['Column Right', 'Shift Column Right', 'Swap Column Right', 'Move Column Right'],
    when: hasFiles,
    run: (app, _args, at) => moveTableColumnRight(app, at),
  },
  {
    id: 'duplicate-table-column',
    name: 'Duplicate Table Column',
    title: 'Duplicate the active table column right after itself, in the column specification and every row',
    synonyms: ['Copy Column', 'Clone Column', 'Duplicate Column'],
    when: hasFiles,
    run: (app, _args, at) => duplicateTableColumn(app, at),
  },
  {
    id: 'delete-table-column',
    name: 'Delete Table Column',
    title: 'Delete the active table column from the column specification and every row',
    synonyms: ['Remove Column', 'Delete Column', 'Drop Column'],
    when: hasFiles,
    run: (app, _args, at) => deleteTableColumn(app, at),
  },
  {
    id: 'run-presubmission-checklist',
    name: 'Pre-Submission Academic Checklist',
    title: 'Audit title, author, abstract, TODO markers, revision markups, unresolved references, unbalanced environments and unused .bib entries',
    synonyms: ['Submission Checklist', 'Preflight Check', 'Journal Readiness', 'arXiv Checklist', 'Thesis Checklist', 'Checklist'],
    dialog: true,
    when: hasFiles,
    run: (app, _args, at) => openPresubmissionChecklist(app, at),
  },
]);

export const methods = {};
