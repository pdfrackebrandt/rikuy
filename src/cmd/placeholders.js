// Placeholders as Word's are (src/placeholders.js marks them where they stand): a click in one, or
// the caret coming into it by the arrows, selects it whole, so that what is typed replaces it. Any
// edit that touches it, typed, pasted, deleted, composed or merged, takes its mark off in the same
// step, one Undo giving both back. A template's "Your name" clicked and typed into read
// "YoPedrour name". Only the main file is looked at: the templates and Learn Rikuy are one file
// each, and every other document pays one string search per change of its text.

import { onInstall } from '../commands.js';
import { readPlaceholders, placeholderAt, touched, pastMarks } from '../placeholders.js';

let seen = { t: null, P: [] };
const marks = (t) => { if (seen.t !== t) seen = { t, P: readPlaceholders(t) }; return seen.P; };

onInstall((app) => {
  // (on a press, once the button is up: the selection a drag makes is the person's own)
  let down = false;
  const pick = () => {
    const s = getSelection();
    if (!s.rangeCount || !s.isCollapsed) return;
    const t = app.src(app.main), P = t ? marks(t) : [];
    if (!P.length) return;
    const c = app.caretNow();
    if (!c || c.ghost || !c.collapsed || c.f !== app.main) return;
    const ph = placeholderAt(t, c.a, P);
    if (ph) app.restoreCaret({ f: c.f, selA: ph.s, selB: ph.e });
  };
  window.addEventListener('pointerdown', (e) => { down = e.button === 0; }, true);
  window.addEventListener('pointerup', () => { if (down) { down = false; setTimeout(pick, 0); } }, true);
  document.addEventListener('selectionchange', () => { if (!down) pick(); });

  // Every edit passes here: the marks of the placeholders it touches go with it. (Undo, Redo, a
  // version or a change put back bring their own text, marks and all)
  const commit = app.commit;
  app.commit = function commitMarked(edits, caret, kind, blobs) {
    if (Array.isArray(edits) && edits.length && !/^(restore|reject|other-tab)$/.test(kind || '')) {
      const extra = [], gone = new Map();
      for (const f of new Set(edits.map((x) => x.f))) {
        const t = this.files.get(f), P = typeof t === 'string' ? marks(t) : [];
        if (!P.length) continue;
        const T = touched(P, edits.filter((x) => x.f === f));
        for (const g of T) extra.push({ f, ...g.edit });
        if (T.length) gone.set(f, T);
      }
      if (extra.length) {
        edits = [...edits, ...extra];
        const G = caret && gone.get(caret.f);
        if (G) { caret = { ...caret }; for (const k of ['p', 'selA', 'selB']) if (caret[k] != null) caret[k] = pastMarks(caret[k], G); }
      }
    }
    return commit.call(this, edits, caret, kind, blobs);
  };
});
