// Power-user UI/UX wave 12:
// 1. Quick Add BibTeX Entry Dialog (Ctrl+Alt+Shift+A)
// 2. Whole-Section Structural Refactoring:
//    - Move Section Up / Move Section Down (Ctrl+Alt+Shift+ArrowUp / Ctrl+Alt+Shift+ArrowDown)
//    - Promote Section Level / Demote Section Level (Tell Me & command registry)
// 3. Outline Section Word Counts Toggle & Copy Document Outline (Markdown)

import { register } from '../commands.js';
import { openQuickBibDialog } from '../ui/quickbib.js';
import { headingAt, under, NAME, MAX_LEVEL } from '../outline.js';
import { blockRuns } from '../spell/words.js';
import { unitBase } from '../model.js';

const WC_STORAGE_KEY = 'rikuy.outlineWordCounts';
const WORDS = /[\p{L}\p{N}][\p{L}\p{N}\p{M}\u200c\u200d'’-]*/gu;
const countWords = (t) => (String(t || '').match(WORDS) || []).length;

function readWcPref() {
  try { return localStorage.getItem(WC_STORAGE_KEY) === '1'; } catch { return false; }
}
function writeWcPref(on) {
  try { localStorage.setItem(WC_STORAGE_KEY, on ? '1' : '0'); } catch { /* ignore */ }
}

const hasSection = (app, at) => app.containingSectionIndex(at) >= 0;
const canMoveSec = (dir) => (app, at) => {
  const k = app.containingSectionIndex(at);
  return k >= 0 && !!app.sectionMove(k, dir);
};
const canPromoteSec = (delta) => (app, at) => {
  const k = app.containingSectionIndex(at);
  return k >= 0 && !!app.sectionPromoteEdits(k, delta);
};

register(
  // 1. Quick Add BibTeX Entry Dialog
  {
    id: 'quick-add-bibtex',
    name: 'Quick Add BibTeX Entry',
    title: 'Add a BibTeX entry via structured form or raw BibTeX paste and optionally insert \\cite{key} (Ctrl+Alt+Shift+A)',
    synonyms: ['Add BibTeX', 'New BibTeX entry', 'BibTeX', 'Add reference', 'Insert citation', 'Quick bibliography', 'Paste BibTeX'],
    keys: ['Ctrl+Alt+Shift+A'],
    keyScope: 'app',
    when: (app) => !!(app.model && app.files && app.files.size),
    run: (app) => openQuickBibDialog(app),
  },

  // 2. Whole-Section Structural Refactoring
  {
    id: 'move-section-up',
    name: 'Move Section Up',
    title: 'Move the entire containing section (heading, body, and nested subsections) above the previous sibling section (Ctrl+Alt+Shift+Up)',
    synonyms: ['Move whole section up', 'Reorder section up', 'Swap section up', 'Section up'],
    keys: ['Ctrl+Alt+Shift+ArrowUp'],
    when: canMoveSec(-1),
    whyNot: (app, at) => hasSection(app, at) ? 'No previous sibling section of the same level to swap with.' : 'Place the caret inside a section first.',
    run: (app, _args, at) => app.moveWholeSection(-1, at),
  },
  {
    id: 'move-section-down',
    name: 'Move Section Down',
    title: 'Move the entire containing section (heading, body, and nested subsections) below the next sibling section (Ctrl+Alt+Shift+Down)',
    synonyms: ['Move whole section down', 'Reorder section down', 'Swap section down', 'Section down'],
    keys: ['Ctrl+Alt+Shift+ArrowDown'],
    when: canMoveSec(1),
    whyNot: (app, at) => hasSection(app, at) ? 'No next sibling section of the same level to swap with.' : 'Place the caret inside a section first.',
    run: (app, _args, at) => app.moveWholeSection(1, at),
  },
  {
    id: 'promote-section-level',
    name: 'Promote Section Level',
    title: 'Promote the containing section and its nested subsections by one heading level (e.g. \\subsection to \\section)',
    synonyms: ['Promote section', 'Outdent section', 'Raise heading level', 'Section level up', 'Subsection to section'],
    when: canPromoteSec(-1),
    whyNot: (app, at) => hasSection(app, at) ? 'This section is already at the highest heading level.' : 'Place the caret inside a section first.',
    run: (app, _args, at) => app.promoteWholeSection(-1, at),
  },
  {
    id: 'demote-section-level',
    name: 'Demote Section Level',
    title: 'Demote the containing section and its nested subsections by one heading level (e.g. \\section to \\subsection)',
    synonyms: ['Demote section', 'Indent section', 'Lower heading level', 'Section level down', 'Section to subsection'],
    when: canPromoteSec(1),
    whyNot: (app, at) => hasSection(app, at) ? 'This section is already at the deepest heading level.' : 'Place the caret inside a section first.',
    run: (app, _args, at) => app.promoteWholeSection(1, at),
  },

  // 3. Outline Section Word Counts & Copy Outline as Markdown
  {
    id: 'toggle-outline-word-counts',
    name: 'Toggle Outline Word Counts',
    title: 'Show or hide per-section word counts in the Outline pane',
    synonyms: ['Outline word counts', 'Section word counts', 'Show section words', 'Word count in outline'],
    when: () => true,
    on: (app) => app.outlineWordCountsOn(),
    run: (app) => app.toggleOutlineWordCounts(),
  },
  {
    id: 'copy-outline-markdown',
    name: 'Copy Document Outline (Markdown)',
    title: 'Copy the document heading hierarchy as a Markdown outline to the clipboard',
    synonyms: ['Copy outline', 'Export outline markdown', 'Markdown outline', 'Copy headings'],
    when: (app) => !!(app.model && app.model.headings && app.model.headings.length),
    whyNot: () => 'This document has no headings to copy.',
    run: (app) => app.copyOutlineMarkdown(),
  }
);

export const methods = {
  // Index in model.headings of the section containing the caret (whether on the heading or inside its body)
  containingSectionIndex(at) {
    if (!this.model || !this.model.headings || !this.model.headings.length) return -1;
    const direct = this.headingIndexAt ? this.headingIndexAt(at) : -1;
    if (direct >= 0) return direct;
    const c = (at && at.c && at.c.f != null) ? at.c : this.caretNow();
    const f = c && c.f != null ? c.f : (at && at.B ? at.B.f : null);
    const pos = c && c.a != null ? c.a : (at && at.B ? at.B.s : -1);
    if (f == null || pos < 0) return -1;
    const H = this.model.headings;
    let best = -1;
    for (let i = 0; i < H.length; i++) {
      const h = H[i];
      if (h.f === f && h.s >= 0 && h.s <= pos) best = i;
    }
    if (best < 0) return -1;
    const range = this.sectionOf ? this.sectionOf(best) : null;
    if (range && pos > range.e) return -1;
    return best;
  },

  // Edits to promote (-1) or demote (+1) section k and cascade proportionally to nested children,
  // stopping cleanly at min (\chapter or \section) and MAX_LEVEL (\subparagraph).
  sectionPromoteEdits(k, delta) {
    if (k < 0 || !this.model || !this.model.headings || !this.model.headings[k]) return null;
    const H = this.headsList();
    const min = this.model.opts && this.model.opts.chapters ? 0 : 1;
    const root = H[k];
    const rootAt = headingAt(this.src(root.f), root.s);
    if (!rootAt) return null;
    const rootTo = rootAt.level + delta;
    if (rootTo < min || rootTo > MAX_LEVEL) return null;

    const edits = [{ f: root.f, s: rootAt.s + 1, e: rootAt.e, t: NAME[rootTo] }];
    for (const j of under(H, k)) {
      const x = H[j];
      const at = headingAt(this.src(x.f), x.s);
      if (!at) continue;
      const to = Math.max(min, Math.min(MAX_LEVEL, at.level + delta));
      if (to !== at.level) {
        edits.push({ f: x.f, s: at.s + 1, e: at.e, t: NAME[to] });
      }
    }
    return edits;
  },

  // Move whole containing section up (-1) or down (+1) in one atomic Undo step
  moveWholeSection(dir, at) {
    const k = this.containingSectionIndex(at);
    if (k < 0) return false;
    const r = this.sectionMove(k, dir);
    if (!r) return false;
    const c = (at && at.c && at.c.f != null) ? at.c : this.caretNow();
    this.commitMove(r, c, dir);
    return true;
  },

  // Promote (-1) or demote (+1) whole containing section & children in one atomic Undo step
  promoteWholeSection(delta, at) {
    const k = this.containingSectionIndex(at);
    if (k < 0) return false;
    const edits = this.sectionPromoteEdits(k, delta);
    if (!edits || !edits.length) return false;
    const c = (at && at.c && at.c.f != null) ? at.c : this.caretNow();
    let newCaret = null;
    if (c && c.f != null) {
      let shift = 0;
      for (const ed of edits) {
        if (ed.f === c.f && ed.s < c.a) shift += ed.t.length - (ed.e - ed.s);
      }
      newCaret = { f: c.f, p: c.a + shift, bias: 1 };
    }
    this.closeGroup();
    this.commit(edits, newCaret, 'outline');
    this.closeGroup();
    return true;
  },

  // Outline section word counts preference (OFF by default, persisted in localStorage)
  outlineWordCountsOn() {
    if (this._outlineWc == null) this._outlineWc = readWcPref();
    return !!this._outlineWc;
  },

  toggleOutlineWordCounts(force) {
    const next = typeof force === 'boolean' ? force : !this.outlineWordCountsOn();
    this._outlineWc = next;
    writeWcPref(next);
    if (this.nv && this.nv.T && this.nv.T.wc) {
      this.nv.T.wc.classList.toggle('on', next);
      this.nv.T.wc.setAttribute('aria-pressed', next ? 'true' : 'false');
    }
    if (this.navOpen && this.navOpen('outline') && (this.navView || 'headings') === 'headings') {
      this.paintHeadings();
    }
    this.toast(next ? 'Outline word counts shown' : 'Outline word counts hidden');
    return next;
  },

  // Per-section total word counts (including heading, body blocks, and nested child subsections)
  sectionWordCounts() {
    const H = (this.model && this.model.headings) || [];
    if (!H.length) return [];
    const blocks = (this.model && this.model.blocks) || [];
    const blockWordCache = [];
    for (const B of blocks) {
      const k = unitBase(B);
      let n = 0;
      for (const r of blockRuns(k, { code: true, notes: true, noMap: true })) n += countWords(r.text);
      blockWordCache.push({ f: B.f, s: B.s, e: B.e, n });
    }
    return H.map((h, idx) => {
      const range = this.sectionOf ? this.sectionOf(idx) : null;
      if (!range) return 0;
      let total = 0;
      for (const bw of blockWordCache) {
        if (bw.f === range.f && bw.s >= range.s && bw.s < range.e) total += bw.n;
      }
      return total;
    });
  },

  // Build Markdown heading outline (appending word counts when Outline Word Counts is ON)
  outlineMarkdown() {
    const H = (this.model && this.model.headings) || [];
    if (!H.length) return '';
    const minLevel = Math.min(...H.map((h) => h.level));
    const showWc = this.outlineWordCountsOn();
    const counts = showWc ? this.sectionWordCounts() : null;
    const lines = H.map((h, idx) => {
      const depth = Math.max(1, Math.min(6, h.level - minLevel + 1));
      const title = (h.text || '').trim() || '(Untitled)';
      const wc = counts ? ' (' + counts[idx] + 'w)' : '';
      return '#'.repeat(depth) + ' ' + title + wc;
    });
    return lines.join('\n');
  },

  // Copy Markdown outline to clipboard with confirmation toast
  copyOutlineMarkdown() {
    const md = this.outlineMarkdown();
    if (!md) {
      this.toast('No headings to copy');
      return false;
    }
    this._lastOutlineMarkdown = md;
    const n = (this.model && this.model.headings ? this.model.headings.length : 0);
    const done = () => this.toast('Copied outline (' + n + ' ' + (n === 1 ? 'heading' : 'headings') + ') as Markdown');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(md).then(done, () => {
        try {
          const ta = document.createElement('textarea');
          ta.value = md;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.append(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        } catch { /* ignore */ }
        done();
      });
    } else {
      try {
        const ta = document.createElement('textarea');
        ta.value = md;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.append(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      } catch { /* ignore */ }
      done();
    }
    return true;
  },
};
