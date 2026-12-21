// Power-user UI/UX wave 18 (Tell Me / Command Registry — zero shortcut collisions):
// 1. Smart Footnote & Endnote Conversions:
//    - Convert Selection to Footnote
//    - Unwrap Footnote to Inline Text
//    - Convert Document Footnotes to Endnotes / Convert Endnotes to Footnotes
// 2. Academic Table Column Alignment & Numeric Row Sorting:
//    - Edit Table Column Alignments (l / c / r / S + auto \\usepackage{siunitx})
//    - Sort Table Rows Ascending / Descending (numeric-aware, preserving header rows)
// 3. Draft Snapshot & Diff Compare (localStorage-backed):
//    - Save Named Draft Snapshot
//    - Compare Current Draft Against Snapshot

import { register } from '../commands.js';
import {
  convertSelectionToFootnote,
  unwrapFootnoteToInline,
  convertFootnotesToEndnotes,
  convertEndnotesToFootnotes,
} from '../ui/footnotes.js';
import {
  openTableColumnAlignPopover,
  sortTableRows,
} from '../ui/tablepower.js';
import {
  openSaveSnapshotPrompt,
  openCompareSnapshotModal,
} from '../ui/snapshots.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const tableCtx = (app, at) => {
  if (!at || !at.cell || !at.c || at.c.ghost) return null;
  const m = at.memo || (at.memo = {});
  if (!('table' in m)) {
    try { m.table = app.tableHere(at); } catch { m.table = null; }
  }
  return m.table;
};

register([
  {
    id: 'convert-selection-to-footnote',
    name: 'Convert Selection to Footnote',
    title: 'Wrap the selected prose cleanly into \footnote{...} attached to the preceding word',
    synonyms: ['Selection to Footnote', 'Make Footnote from Selection', 'Wrap in Footnote', 'Move Selection to Footnote'],
    when: hasFiles,
    run: (app, _args, at) => convertSelectionToFootnote(app, at),
  },
  {
    id: 'unwrap-footnote-to-inline',
    name: 'Unwrap Footnote to Inline Text',
    title: 'Promote the \footnote{...} or \\endnote{...} at the caret back into inline parenthetical prose (...)',
    synonyms: ['Footnote to Inline', 'Unwrap Footnote', 'Inline Footnote', 'Flatten Footnote', 'Remove Footnote Wrapper'],
    when: hasFiles,
    run: (app, _args, at) => unwrapFootnoteToInline(app, at),
  },
  {
    id: 'convert-footnotes-to-endnotes',
    name: 'Convert Document Footnotes to Endnotes',
    title: 'Convert all \footnote{...} in the document body to \\endnote{...} and add \\usepackage{endnotes} + \theendnotes',
    synonyms: ['Footnotes to Endnotes', 'Switch to Endnotes', 'Make Endnotes', 'Endnotes Conversion'],
    when: hasFiles,
    run: (app, _args, at) => convertFootnotesToEndnotes(app, at),
  },
  {
    id: 'convert-endnotes-to-footnotes',
    name: 'Convert Endnotes to Footnotes',
    title: 'Convert all \\endnote{...} in the document body back to \footnote{...} and remove \theendnotes',
    synonyms: ['Endnotes to Footnotes', 'Switch to Footnotes', 'Restore Footnotes'],
    when: hasFiles,
    run: (app, _args, at) => convertEndnotesToFootnotes(app, at),
  },
  {
    id: 'edit-table-column-alignments',
    name: 'Edit Table Column Alignments',
    menuName: 'Column Alignments…',
    title: 'Edit tabular column alignments (l, c, r, S decimal/siunitx) with header previews',
    synonyms: ['Table Column Alignment', 'Column Spec', 'Decimal Align', 'siunitx', 'Align Columns', 'Table Alignment'],
    menu: { table: 92 },
    dialog: true,
    when: (app, at) => !!tableCtx(app, at),
    whyNot: () => 'Put the caret in a table cell first.',
    run: (app, _args, at) => openTableColumnAlignPopover(app, at),
  },
  {
    id: 'sort-table-rows-asc',
    name: 'Sort Table Rows Ascending',
    menuName: 'Sort Rows Ascending',
    title: 'Sort tabular data rows ascending by the active column (numeric-aware, keeping header row fixed)',
    synonyms: ['Sort Table Ascending', 'Sort Column Ascending', 'Sort Table A-Z', 'Sort Table Numerically'],
    menu: { table: 93 },
    when: (app, at) => !!tableCtx(app, at),
    whyNot: () => 'Put the caret in a table cell first.',
    run: (app, _args, at) => sortTableRows(app, at, 'asc'),
  },
  {
    id: 'sort-table-rows-desc',
    name: 'Sort Table Rows Descending',
    menuName: 'Sort Rows Descending',
    title: 'Sort tabular data rows descending by the active column (numeric-aware, keeping header row fixed)',
    synonyms: ['Sort Table Descending', 'Sort Column Descending', 'Sort Table Z-A', 'Reverse Sort Table'],
    menu: { table: 94 },
    when: (app, at) => !!tableCtx(app, at),
    whyNot: () => 'Put the caret in a table cell first.',
    run: (app, _args, at) => sortTableRows(app, at, 'desc'),
  },
  {
    id: 'save-draft-snapshot',
    name: 'Save Named Draft Snapshot',
    title: 'Save a named local snapshot of the current document with timestamp and word count',
    synonyms: ['Save Snapshot', 'Draft Snapshot', 'Checkpoint Draft', 'Bookmark Version', 'Create Snapshot'],
    dialog: true,
    when: hasFiles,
    run: (app, _args, at) => openSaveSnapshotPrompt(app, at),
  },
  {
    id: 'compare-draft-snapshot',
    name: 'Compare Current Draft Against Snapshot',
    title: 'Compare the active document against saved snapshots with word-count delta, paragraph diff, jump, and restore',
    synonyms: ['Compare Snapshot', 'Draft Diff', 'Snapshot History', 'Diff Against Snapshot', 'Restore Snapshot', 'Version Compare'],
    dialog: true,
    when: hasFiles,
    run: (app, _args, at) => openCompareSnapshotModal(app, at),
  },
]);

export const methods = {};
