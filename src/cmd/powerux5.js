// Power-user wave 5: the keyboard shortcuts cheat sheet, the caret's jump history (Go Back to
// Previous Location, Go Forward to Next Location) and Quick Switch File. Keys checked free in the
// registry and test/keys.test.mjs: Ctrl+Alt+/ (cheat sheet), Ctrl+Alt+Left / Ctrl+Alt+Right (back /
// forward: Alt+Left and Alt+Right are a Mac's word moves), Ctrl+Alt+Shift+P (switch file: Ctrl+P is
// Go to File and Print, Ctrl+Shift+P Font Size, Alt+Shift+P the page number).

import { register } from '../commands.js';
import { openShortcutsSheet } from '../ui/shortcuts.js';
import { openFileSwitcher } from '../ui/fileswitcher.js';

const always = () => true;

register(
  { id: 'shortcuts-sheet', name: 'Keyboard Shortcuts Cheat Sheet', title: 'Every key of Rikuy, grouped and searchable, as this computer has them (Ctrl+Alt+/)',
    synonyms: ['Shortcuts list', 'Cheat sheet', 'Keys list', 'Hotkeys', 'Shortcut search'], keys: ['Ctrl+Alt+/'], keyScope: 'app', dialog: true,
    when: always, run: (app) => openShortcutsSheet(app) },
  { id: 'jump-back', name: 'Go Back to Previous Location', title: 'The caret back to where it was before the last jump: Go To, a heading, a page, a cross reference, the outline (Ctrl+Alt+Left)',
    synonyms: ['Go Back', 'Jump back', 'Previous location', 'Back'], keys: ['Ctrl+Alt+ArrowLeft'], keyScope: 'app',
    when: (app) => !!(app.jumpHistory && app.jumpHistory.back.length), whyNot: () => 'No jump yet to go back from.', run: (app) => app.jumpBack && app.jumpBack() },
  { id: 'jump-forward', name: 'Go Forward to Next Location', title: 'The caret forward again to where it was before Go Back to Previous Location (Ctrl+Alt+Right)',
    synonyms: ['Go Forward', 'Jump forward', 'Next location', 'Forward'], keys: ['Ctrl+Alt+ArrowRight'], keyScope: 'app',
    when: (app) => !!(app.jumpHistory && app.jumpHistory.fwd.length), whyNot: () => 'Nothing to go forward to: go back first.', run: (app) => app.jumpForward && app.jumpForward() },
  { id: 'quick-switch-file', name: 'Quick Switch File', title: 'Switch to a file of the project by a few letters, the files opened last first (Ctrl+Alt+Shift+P)',
    synonyms: ['Switch file', 'Project files', 'Quick open file', 'Files of the project'], keys: ['Ctrl+Alt+Shift+P'], keyScope: 'app', dialog: true,
    when: always, run: (app) => openFileSwitcher(app) },
);

export const methods = {};
