// Power-user wave 6: Insert Macro (the document's preamble macros, src/ui/macroinsert.js).
// Key: Alt+Shift+M (free in the registry and test/keys.test.mjs). A Mac's Control+Shift+M is Word
// for Mac's Increase Indent, so there it is Control+Option+Shift+M.

import { register } from '../commands.js';
import { openMacroInsert } from '../ui/macroinsert.js';

register(
  { id: 'insert-macro', name: 'Insert Macro', title: 'The document\'s own macros (\newcommand, \DeclareMathOperator, \def) in a list at the caret, filtered as you type (Alt+Shift+M)',
    synonyms: ['Macro', 'Custom command', 'Preamble macros', 'Insert command', 'Math operator'],
    keys: ['Alt+Shift+M'], mac: { 'Alt+Shift+M': 'Control+Alt+Shift+M' },
    when: (app, at) => !!at && !(at.c.ghost && app.ghost && app.ghost.tex),
    whyNot: () => 'Click in the text first.',
    run: (app) => openMacroInsert(app) },
);

export const methods = {};
