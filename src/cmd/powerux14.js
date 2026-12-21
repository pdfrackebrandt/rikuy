// Power-user UI/UX wave 14:
// 1. Quick Academic Snippet & Custom Template Palette (Ctrl+Alt+Shift+N) + Save Selection as Custom Snippet
// 2. Unified Element Navigator — Jump to Figure / Table / Equation / Footnote (Ctrl+Alt+Shift+O)
//    + Next / Previous Display Equation & Next / Previous Figure or Table
// 3. Smart Comment / Uncomment Selection or Line (Ctrl+Alt+Shift+L) in LaTeX source & visual editor

import { register } from '../commands.js';
import { openSnippetPalette } from '../ui/snippetpicker.js';
import { openElementNavigator, jumpRelativeElement } from '../ui/elementnav.js';
import { smartToggleComment } from '../ui/smartcomment.js';

const always = () => true;

const canComment = (app, at) => {
  if (app && app.cm && app.cm.hasFocus && app.cm.hasFocus()) return true;
  if (typeof document !== 'undefined' && document.activeElement && document.activeElement.closest && document.activeElement.closest('#srcpane')) return true;
  if (at && at.c && !at.c.ghost) return true;
  const c = app && app.caretNow && app.caretNow();
  return !!(c && !c.ghost && c.f != null);
};

register([
  {
    id: 'snippet-palette',
    name: 'Academic Snippet Palette',
    title: 'Open the searchable academic snippet and custom template palette (Ctrl+Alt+Shift+N)',
    synonyms: ['Insert snippet', 'Academic snippet', 'Custom template', 'LaTeX template', 'Booktabs table', 'Subfigure grid', 'Theorem proof', 'Snippets'],
    keys: ['Ctrl+Alt+Shift+N'],
    keyScope: 'app',
    when: always,
    run: (app) => openSnippetPalette(app),
  },
  {
    id: 'save-custom-snippet',
    name: 'Save Selection as Custom Snippet',
    title: 'Save the currently selected text or LaTeX as a reusable custom snippet',
    synonyms: ['New custom snippet', 'Create snippet', 'Save template', 'Custom snippet'],
    when: always,
    run: (app) => openSnippetPalette(app, { saveMode: true }),
  },
  {
    id: 'element-navigator',
    name: 'Element Navigator',
    title: 'Jump to any Figure, Table, Display Equation, or Footnote in the document (Ctrl+Alt+Shift+O)',
    synonyms: ['Jump to figure', 'Jump to table', 'Jump to equation', 'Jump to footnote', 'List of figures', 'List of tables', 'Unified element navigator'],
    keys: ['Ctrl+Alt+Shift+O'],
    keyScope: 'app',
    when: always,
    run: (app) => openElementNavigator(app),
  },
  {
    id: 'next-display-equation',
    name: 'Next Display Equation',
    title: 'Jump to the next display equation in the document',
    synonyms: ['Jump to next equation', 'Forward equation'],
    when: always,
    run: (app) => jumpRelativeElement(app, ['equation'], 1),
  },
  {
    id: 'prev-display-equation',
    name: 'Previous Display Equation',
    title: 'Jump to the previous display equation in the document',
    synonyms: ['Jump to previous equation', 'Back equation'],
    when: always,
    run: (app) => jumpRelativeElement(app, ['equation'], -1),
  },
  {
    id: 'next-figure-table',
    name: 'Next Figure or Table',
    title: 'Jump to the next figure or table float in the document',
    synonyms: ['Next float', 'Next figure', 'Next table'],
    when: always,
    run: (app) => jumpRelativeElement(app, ['figure', 'table'], 1),
  },
  {
    id: 'prev-figure-table',
    name: 'Previous Figure or Table',
    title: 'Jump to the previous figure or table float in the document',
    synonyms: ['Previous float', 'Previous figure', 'Previous table'],
    when: always,
    run: (app) => jumpRelativeElement(app, ['figure', 'table'], -1),
  },
  {
    id: 'smart-comment-toggle',
    name: 'Toggle Comment',
    title: 'Smart comment or uncomment selected lines in LaTeX source or selection/paragraph in the editor (Ctrl+Alt+Shift+L)',
    synonyms: ['Comment line', 'Uncomment line', 'Comment selection', 'Uncomment selection', 'Smart comment', 'LaTeX comment', 'Toggle LaTeX comment'],
    keys: ['Ctrl+Alt+Shift+L'],
    keyScope: 'app',
    when: canComment,
    whyNot: () => 'Put the caret in the document or LaTeX source pane first.',
    run: (app) => smartToggleComment(app),
  },
]);

export const methods = {};
