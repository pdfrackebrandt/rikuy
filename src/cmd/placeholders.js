// Placeholders as Word's are (src/placeholders.js names them in the document): a click in one, or
// the caret coming into it by the arrows, selects it whole, so that what is typed replaces it; typed
// over, it leaves the mark line, in the same step (one Undo gives both back). A template's
// "Your name" clicked and typed into read "YoPedrour name". Only the main file is looked at: the
// templates and Learn Rikuy are one file each, and every other document pays one string search
// per change of its text.

import { onInstall, onInsertText } from '../commands.js';
import { readPlaceholders, placeholderAt, placeholderIs, typeOverEdits } from '../placeholders.js';

let seen = { t: null, P: null };
const marks = (t) => { if (seen.t !== t) seen = { t, P: readPlaceholders(t) }; return seen.P; };

onInstall((app) => {
  // (on a press, once the button is up: the selection a drag makes is the person's own)
  let down = false;
  const pick = () => {
    const s = getSelection();
    if (!s.rangeCount || !s.isCollapsed) return;
    const t = app.src(app.main), P = t && marks(t);
    if (!P) return;
    const c = app.caretNow();
    if (!c || c.ghost || !c.collapsed || c.f !== app.main) return;
    const ph = placeholderAt(t, c.a, P);
    if (ph) app.restoreCaret({ f: c.f, selA: ph.s, selB: ph.e });
  };
  window.addEventListener('pointerdown', (e) => { down = e.button === 0; }, true);
  window.addEventListener('pointerup', () => { if (down) { down = false; setTimeout(pick, 0); } }, true);
  document.addEventListener('selectionchange', () => { if (!down) pick(); });
});

onInsertText((app, data, range) => {
  const c = app.caretNow();
  if (!data || !c || c.ghost || (c.collapsed && !range)) return;
  const f = range ? range.f : c.f, a = range ? range.a : c.a, b = range ? range.b : c.b;
  if (f !== app.main) return;
  const t = app.src(f), P = marks(t), ph = P && placeholderIs(t, a, b, P);
  if (!ph) return;
  const tex = app.escapeAt(f, a, data, b), { edits, shift } = typeOverEdits(t, ph, tex, P);
  app.commit(edits.map((x) => ({ f, ...x })), { f, p: a + shift + tex.length, bias: -1 }, 'replace');
  return true;
});
