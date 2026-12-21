// Power-user UI/UX wave 10:
// 1. Quick Style / Paragraph Type Picker (Ctrl+Alt+Q)
// 2. Document Jump Pins / Paragraph Bookmarks (Ctrl+Alt+L toggle, Ctrl+Alt+Shift+M picker, Next/Prev Pin)
// 3. Academic Power Text Transforms:
//    - Cycle Case (Math/Citation/Footnote-Safe) (Ctrl+Alt+X)
//    - Join / Unwrap Hard-Wrapped Lines (Ctrl+Alt+U)
//    - Sort Ascending (A–Z) & Sort Descending (Z–A)

import { register, run, onInstall } from '../commands.js';
import { openStylePicker } from '../ui/stylepicker.js';
import { toggleParagraphPin, openPinPicker, stepPin, syncPinMarkers } from '../ui/pinpicker.js';
import { cycleCaseAcademic, unwrapHardLines } from '../texttransforms.js';

const CASE_LABELS = {
  lower: 'lowercase',
  title: 'Title Case',
  upper: 'UPPERCASE',
  sentence: 'Sentence case',
};

register(
  {
    id: 'quick-style-picker',
    name: 'Quick Style Picker',
    title: 'Quick Style / Paragraph Type Picker: switch paragraph style, list, or theorem environment (Ctrl+Alt+Q)',
    synonyms: ['Style picker', 'Paragraph style', 'Paragraph type', 'Change style', 'Theorem style', 'Quick style', 'Environment picker'],
    keys: ['Ctrl+Alt+Q'],
    keyScope: 'app',
    dialog: true,
    when: (app) => !!(app && app.root),
    run: (app) => app.openQuickStylePicker(),
  },
  {
    id: 'toggle-pin',
    name: 'Toggle Paragraph Pin',
    title: 'Pin or unpin the current paragraph as a lightweight jump bookmark (Ctrl+Alt+L)',
    synonyms: ['Pin paragraph', 'Bookmark paragraph', 'Toggle bookmark', 'Paragraph pin', 'Jump pin'],
    keys: ['Ctrl+Alt+L'],
    keyScope: 'app',
    when: (app) => !!(app && app.root),
    run: (app) => app.toggleParagraphPin(),
  },
  {
    id: 'jump-to-pin',
    name: 'Jump to Paragraph Pin',
    title: 'Open searchable picker of pinned paragraphs and jump to one (Ctrl+Alt+Shift+M)',
    synonyms: ['Jump to pin', 'Paragraph pins', 'List pins', 'Bookmarks', 'Go to pin', 'Go to bookmark'],
    keys: ['Ctrl+Alt+Shift+M'],
    keyScope: 'app',
    dialog: true,
    when: (app) => !!(app && app.root),
    run: (app) => app.openPinPicker(),
  },
  {
    id: 'next-pin',
    name: 'Next Paragraph Pin',
    title: 'Jump to the next pinned paragraph in the document',
    synonyms: ['Next pin', 'Next bookmark', 'Jump next pin'],
    keyScope: 'app',
    when: (app) => !!(app && app.root),
    run: (app) => app.nextParagraphPin(1),
  },
  {
    id: 'prev-pin',
    name: 'Previous Paragraph Pin',
    title: 'Jump to the previous pinned paragraph in the document',
    synonyms: ['Previous pin', 'Prev pin', 'Previous bookmark', 'Jump previous pin'],
    keyScope: 'app',
    when: (app) => !!(app && app.root),
    run: (app) => app.nextParagraphPin(-1),
  },
  {
    id: 'cycle-case-academic',
    name: 'Cycle Case (Math-Safe)',
    title: 'Cycle selected text (or word under caret) through lowercase, Title Case, UPPERCASE, Sentence case while preserving math, citations, refs & footnotes (Ctrl+Alt+X)',
    synonyms: ['Cycle case', 'Title case', 'Sentence case', 'Uppercase', 'Lowercase', 'Change case academic'],
    keys: ['Ctrl+Alt+X'],
    keyScope: 'page',
    when: (app, at) => !!(at && at.c && !at.c.ghost),
    whyNot: () => 'Click in the text of the page first.',
    run: (app) => app.cycleCaseAcademic(),
  },
  {
    id: 'unwrap-lines',
    name: 'Join / Unwrap Hard-Wrapped Lines',
    title: 'Join selected paragraphs or hard-wrapped lines into one clean paragraph, safely de-hyphenating broken words (Ctrl+Alt+U)',
    synonyms: ['Unwrap lines', 'Join lines', 'Join paragraphs', 'De-hyphenate', 'Reflow paragraph', 'Fix PDF paste'],
    keys: ['Ctrl+Alt+U'],
    keyScope: 'page',
    when: (app, at) => !!(at && at.c && !at.c.ghost),
    whyNot: () => 'Click in or select paragraphs on the page first.',
    run: (app) => app.unwrapHardLines(),
  },
  {
    id: 'sort-asc',
    name: 'Sort Ascending (A–Z)',
    title: 'Sort selected paragraphs or list items ascending (A–Z, natural numeric-aware order)',
    synonyms: ['Sort A-Z', 'Sort ascending', 'Alphabetize ascending', 'Sort items ascending', 'Sort paragraphs ascending'],
    keyScope: 'page',
    when: (app, at) => !!(app && app.sortTarget && app.sortTarget(at)),
    whyNot: () => 'Put the caret in a list, or select two or more paragraphs.',
    run: (app) => { const ok = run(app, 'sort', { type: 'text', order: 'ascending', caseSensitive: false }); if (ok && app.rebuild) { app.forceRender = true; app.rebuild(app.caretNow()); } return ok; },
  },
  {
    id: 'sort-desc',
    name: 'Sort Descending (Z–A)',
    title: 'Sort selected paragraphs or list items descending (Z–A, natural numeric-aware order)',
    synonyms: ['Sort Z-A', 'Sort descending', 'Alphabetize descending', 'Sort items descending', 'Sort paragraphs descending'],
    keyScope: 'page',
    when: (app, at) => !!(app && app.sortTarget && app.sortTarget(at)),
    whyNot: () => 'Put the caret in a list, or select two or more paragraphs.',
    run: (app) => { const ok = run(app, 'sort', { type: 'text', order: 'descending', caseSensitive: false }); if (ok && app.rebuild) { app.forceRender = true; app.rebuild(app.caretNow()); } return ok; },
  }
);

onInstall((app) => {
  if (!app || app._pinSyncInstalled) return;
  app._pinSyncInstalled = true;
  if (typeof app.rebuild === 'function') {
    const orig = app.rebuild;
    app.rebuild = function (...args) {
      const r = orig.apply(this, args);
      try { syncPinMarkers(this); } catch (e) { /* non-fatal */ }
      return r;
    };
  }
});

export const methods = {
  openQuickStylePicker() {
    openStylePicker(this);
    return true;
  },

  toggleParagraphPin() {
    return toggleParagraphPin(this);
  },

  openPinPicker() {
    openPinPicker(this);
    return true;
  },

  nextParagraphPin(dir = 1) {
    return stepPin(this, dir);
  },

  syncParagraphPins() {
    syncPinMarkers(this);
  },

  cycleCaseAcademic() {
    const c = this.caretNow ? this.caretNow() : null;
    if (!c || c.ghost || !c.f) return false;
    const text = this.src(c.f);
    if (text == null) return false;
    const res = cycleCaseAcademic(text, c.a, c.b);
    if (!res) {
      this.toast('No plain text to change case here.');
      return false;
    }
    const caret = c.collapsed
      ? { f: c.f, p: Math.max(res.s, Math.min(c.a, res.s + res.t.length)), bias: 1 }
      : { f: c.f, p: res.s, selA: res.s, selB: res.s + res.t.length };
    this.commit([{ f: c.f, s: res.s, e: res.e, t: res.t }], caret, '');
    this.toast('Case: ' + (CASE_LABELS[res.mode] || res.mode));
    return true;
  },

  unwrapHardLines() {
    const c = this.caretNow ? this.caretNow() : null;
    if (!c || c.ghost || !c.f) return false;
    const text = this.src(c.f);
    if (text == null) return false;
    let a = c.a;
    let b = c.b;
    if (c.collapsed) {
      const blocks = (this.renderer && this.renderer.blocks) || [];
      const B = blocks.find((x) => x.f === c.f && c.a >= x.s && c.a <= x.e);
      if (!B) {
        this.toast('No hard-wrapped lines to join here.');
        return false;
      }
      a = B.s;
      b = B.e;
      while (a < b && /\s/.test(text[a])) a++;
      while (b > a && /\s/.test(text[b - 1])) b--;
    }
    const res = unwrapHardLines(text, a, b);
    if (!res) {
      this.toast('No hard-wrapped lines to join here.');
      return false;
    }
    const caret = c.collapsed
      ? { f: c.f, p: res.s + res.t.length, bias: -1 }
      : { f: c.f, p: res.s, selA: res.s, selB: res.s + res.t.length };
    this.commit([{ f: c.f, s: res.s, e: res.e, t: res.t }], caret, '');
    this.toast('Joined lines into one paragraph.');
    return true;
  },
};
