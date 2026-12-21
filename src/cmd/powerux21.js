// Power-user UI/UX wave 21 (Tell Me / Command Registry only — no new keyboard chords):
// 1. Academic Float Ergonomics: Wrap in Figure Float, Wrap in Table Float,
//    Cycle Float Placement Specifier, Toggle Full-Width Float (*)
// 2. Smart List & Enumeration Conversions: Convert Lines to Itemize / Enumerate,
//    Unwrap List to Paragraphs, Cycle List Environment
// 3. Referee R&R Revision Markup & Prose Inspector: Mark Selection as Revision Addition /
//    Deletion, Accept / Reject All Revision Markups, Prose Repetition & Long-Sentence Inspector

import { register } from '../commands.js';
import {
  wrapInFigureFloat,
  wrapInTableFloat,
  cycleFloatPlacement,
  toggleFloatStarred,
  convertLinesToItemize,
  convertLinesToEnumerate,
  unwrapListToParagraphs,
  cycleListEnvironment,
  markRevisionAddition,
  markRevisionDeletion,
  acceptAllRevisions,
  rejectAllRevisions,
  openProseInspector,
} from '../ui/powerux21.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);

register([
  {
    id: 'wrap-in-figure-float',
    name: 'Wrap in Figure Float',
    title: 'Wrap the selection or the \\includegraphics line in a figure float with \\centering, \\caption{} and a fig: label',
    synonyms: ['Figure Float', 'Make Figure', 'Wrap Figure', 'Float Graphic', 'Add Figure Environment'],
    when: hasFiles,
    run: (app, _args, at) => wrapInFigureFloat(app, at),
  },
  {
    id: 'wrap-in-table-float',
    name: 'Wrap in Table Float',
    title: 'Wrap the selection or the enclosing tabular in a table float with \\centering, \\caption{} and a tab: label',
    synonyms: ['Table Float', 'Make Table Float', 'Wrap Table', 'Float Tabular', 'Add Table Environment'],
    when: hasFiles,
    run: (app, _args, at) => wrapInTableFloat(app, at),
  },
  {
    id: 'cycle-float-placement',
    name: 'Cycle Float Placement Specifier',
    title: 'Cycle the enclosing float placement: [htbp] → [t] → [b] → [p] → [H] → [htbp] (adds \\usepackage{float} for [H])',
    synonyms: ['Float Placement', 'Cycle Placement', 'Float Position', 'htbp', 'Placement Specifier'],
    when: hasFiles,
    run: (app, _args, at) => cycleFloatPlacement(app, at),
  },
  {
    id: 'toggle-float-starred',
    name: 'Toggle Full-Width Float (*)',
    title: 'Toggle the enclosing figure ↔ figure* or table ↔ table* (full-width float in two-column layouts)',
    synonyms: ['Full Width Float', 'Starred Float', 'Figure Star', 'Table Star', 'Two Column Float', 'Span Columns'],
    when: hasFiles,
    run: (app, _args, at) => toggleFloatStarred(app, at),
  },
  {
    id: 'convert-lines-to-itemize',
    name: 'Convert Lines to Itemize',
    title: 'Convert the selected lines (or the current paragraph lines) into an itemize list, stripping bullets',
    synonyms: ['Lines to Itemize', 'Lines to Bullet List', 'Make Bullet List', 'Bullets from Lines'],
    when: hasFiles,
    run: (app, _args, at) => convertLinesToItemize(app, at),
  },
  {
    id: 'convert-lines-to-enumerate',
    name: 'Convert Lines to Enumerate',
    title: 'Convert the selected lines (or the current paragraph lines) into an enumerate list, stripping numbers',
    synonyms: ['Lines to Enumerate', 'Lines to Numbered List', 'Make Numbered List', 'Number Lines'],
    when: hasFiles,
    run: (app, _args, at) => convertLinesToEnumerate(app, at),
  },
  {
    id: 'unwrap-list-to-paragraphs',
    name: 'Unwrap List to Paragraphs',
    title: 'Unwrap the enclosing itemize, enumerate or description list back into plain lines',
    synonyms: ['List to Paragraphs', 'Unwrap List', 'Remove List', 'Flatten List'],
    when: hasFiles,
    run: (app, _args, at) => unwrapListToParagraphs(app, at),
  },
  {
    id: 'cycle-list-environment',
    name: 'Cycle List Environment',
    title: 'Cycle the enclosing list: itemize → enumerate → description → itemize',
    synonyms: ['Cycle List', 'Switch List Type', 'Toggle List Type', 'Itemize to Enumerate'],
    when: hasFiles,
    run: (app, _args, at) => cycleListEnvironment(app, at),
  },
  {
    id: 'mark-revision-addition',
    name: 'Mark Selection as Revision Addition',
    title: 'Wrap the selection in \\textcolor{blue}{...} for a revision response (adds \\usepackage{xcolor} if needed)',
    synonyms: ['Revision Addition', 'Mark Addition', 'Blue Revision', 'R&R Addition', 'Referee Addition'],
    when: hasFiles,
    run: (app, _args, at) => markRevisionAddition(app, at),
  },
  {
    id: 'mark-revision-deletion',
    name: 'Mark Selection as Revision Deletion',
    title: 'Wrap the selection in \\sout{...} for a revision response (adds \\usepackage[normalem]{ulem} if needed)',
    synonyms: ['Revision Deletion', 'Mark Deletion', 'Strike Revision', 'R&R Deletion', 'Referee Deletion'],
    when: hasFiles,
    run: (app, _args, at) => markRevisionDeletion(app, at),
  },
  {
    id: 'accept-all-revisions',
    name: 'Accept All Revision Markups',
    title: 'Keep all \\textcolor{blue}{...} additions and delete all \\sout{...} deletions in the document body',
    synonyms: ['Accept Revisions', 'Accept All Changes', 'Finalize Revisions', 'Clean Revision Markup'],
    when: hasFiles,
    run: (app, _args, at) => acceptAllRevisions(app, at),
  },
  {
    id: 'reject-all-revisions',
    name: 'Reject All Revision Markups',
    title: 'Delete all \\textcolor{blue}{...} additions and restore all \\sout{...} deletions in the document body',
    synonyms: ['Reject Revisions', 'Reject All Changes', 'Revert Revisions', 'Undo Revision Markup'],
    when: hasFiles,
    run: (app, _args, at) => rejectAllRevisions(app, at),
  },
  {
    id: 'inspect-prose-style',
    name: 'Prose Repetition & Long-Sentence Inspector',
    title: 'Find duplicate adjacent words, sentences over 40 words and overused content words, with Jump and Fix',
    synonyms: ['Prose Inspector', 'Duplicate Words', 'Repeated Words', 'Long Sentences', 'Overused Words', 'Style Inspector'],
    dialog: true,
    when: hasFiles,
    run: (app, _args, at) => openProseInspector(app, at),
  },
]);

export const methods = {};
