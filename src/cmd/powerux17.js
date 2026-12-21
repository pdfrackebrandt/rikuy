// Power-user UI/UX wave 17:
// 1. Narrow / Focus Current Section (Ctrl+Alt+Shift+H) — visually isolates the active top-level
//    \section (hoisting from \subsection) without mutating the document, with a crisp exit banner.
// 2. Auto-Generate Semantic \label & Copy Reference (Ctrl+Alt+Shift+V) — inspects caret context (section,
//    table, figure, numbered equation, theorem-like env), inserts collision-free \label{...} in one
//    Undo step (or reuses existing label), and copies \ref{...} or \eqref{...}.
// 3. Writing Target & Focus Sprint Tracker (Ctrl+Alt+Shift+Q) — optional session/document word goal and
//    Pomodoro sprint timer (OFF by default; zero status-bar chrome when inactive; persisted in localStorage).

import { register } from '../commands.js';
import { toggleSectionFocus, isSectionFocusActive, applySectionFocus } from '../ui/sectionfocus.js';
import { autoGenerateSemanticLabel } from '../ui/autolabel.js';
import { openWritingSprint, syncWritingSprint } from '../ui/writingsprint.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const hasHeadingsOrFocus = (app) => !!(app && (isSectionFocusActive(app) || (app.model && app.model.headings && app.model.headings.length)));

register([
  {
    id: 'toggle-section-focus',
    name: 'Focus Current Section',
    title: 'Narrow the editor to the active top-level section (hiding sibling sections visually without altering the document) or return to the full document (Ctrl+Alt+Shift+H)',
    synonyms: ['Narrow to section', 'Focus section', 'Section focus', 'Hoist section', 'Show only current section', 'Show full document', 'Exit section focus', 'Widen document'],
    keys: ['Ctrl+Alt+Shift+H'],
    keyScope: 'app',
    when: hasHeadingsOrFocus,
    on: (app) => isSectionFocusActive(app),
    whyNot: () => 'This document has no sections to focus.',
    run: (app, _args, at) => toggleSectionFocus(app, at),
  },
  {
    id: 'auto-semantic-label',
    name: 'Auto-Generate Semantic Label',
    title: 'Generate a collision-free semantic \\label{...} for the current section, equation, table, figure, or theorem and copy its \\ref / \\eqref (Ctrl+Alt+Shift+V)',
    synonyms: ['Auto label', 'Generate label', 'Semantic label', 'Insert semantic label', 'Smart label', 'Auto-generate label', 'Copy ref', 'Copy eqref'],
    keys: ['Ctrl+Alt+Shift+V'],
    keyScope: 'app',
    when: hasFiles,
    run: (app, _args, at) => autoGenerateSemanticLabel(app, at),
  },
  {
    id: 'writing-sprint',
    name: 'Writing Target & Focus Sprint',
    title: 'Set a session or document word count goal and an optional focus sprint timer in the status bar (Ctrl+Alt+Shift+Q)',
    synonyms: ['Writing goal', 'Word goal', 'Writing target', 'Focus sprint', 'Pomodoro', 'Session words', 'Sprint timer', 'Word count goal', 'Daily target'],
    keys: ['Ctrl+Alt+Shift+Q'],
    keyScope: 'app',
    when: hasFiles,
    run: (app) => openWritingSprint(app),
  },
]);

export const methods = {
  syncSectionFocus() {
    applySectionFocus(this);
  },
  syncWritingSprint(totalWords) {
    syncWritingSprint(this, totalWords);
  },
};
