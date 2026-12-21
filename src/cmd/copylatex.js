// Power-user wave 6: Copy as LaTeX for whatever the caret is on, on the typeset page.
//
// The selection's underlying LaTeX when words are selected; else the equation the caret is in or
// beside (or that is open in its field); else the whole table the caret is in; else the paragraph,
// heading, theorem, proof or other environment the caret stands in. Nothing changes in the
// document: the LaTeX goes to the clipboard, and a toast says what was copied.
//
// Key: Ctrl+Alt+Shift+C (free in the registry and test/keys.test.mjs; Ctrl+Alt+C is Copy
// Formatting, Alt+Shift+C Quick Insert Citation).

import { register } from '../commands.js';
import { atomOfEl } from '../editor.js';

// the clipboard, as the equation's copies do it (src/cmd/equation.js eqClip)
async function clip(app, text, what) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    ta.remove();
  }
  app.copiedLatex = text;
  app.toast(ok ? 'Copied LaTeX' + (what ? ' (' + what + ')' : '') + '.' : 'Copy was blocked here. Open the source pane and select the text.');
  return ok;
}

// the braces and brackets of the source, skipping escaped ones and comments: balanced?
function balanced(t) {
  let depth = 0;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '%') { while (i < t.length && t[i] !== '\n') i++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth < 0) return false; }
  }
  return depth === 0;
}

const TABLE_ENVS = 'tabular|tabular\\*|tabularx|longtable|array';

// the outermost table environment (or table float round it) holding [a, b) of src, or null
function tableAround(src, a, b) {
  const re = new RegExp('\\\\begin\\s*\\{(table\\*?|' + TABLE_ENVS + ')\\}', 'g');
  let best = null;
  for (let m, k = 0; (m = re.exec(src)) && k < 5000; k++) {
    const name = m[1];
    // its \end, counting nested ones of the same name
    const open = new RegExp('\\\\(begin|end)\\s*\\{' + name.replace('*', '\\*') + '\\}', 'g');
    open.lastIndex = m.index;
    let depth = 0, end = -1;
    for (let n; (n = open.exec(src));) {
      depth += n[1] === 'begin' ? 1 : -1;
      if (depth === 0) { end = n.index + n[0].length; break; }
    }
    if (end < 0) continue;
    if (m.index <= a && b <= end && (!best || m.index > best.s || (m.index === best.s && end < best.e))) best = { s: m.index, e: end, name };
  }
  if (!best) return null;
  // a tabular in a table float: the float, caption and all
  if (!/^table/.test(best.name)) {
    const outer = tableAroundFloat(src, best.s, best.e);
    if (outer) return outer;
  }
  return best;
}
function tableAroundFloat(src, a, b) {
  const re = /\\begin\s*\{(table\*?)\}/g;
  for (let m; (m = re.exec(src));) {
    const end = src.indexOf('\\end{' + m[1] + '}', m.index);
    if (end > 0 && m.index <= a && b <= end + m[1].length + 6) return { s: m.index, e: end + m[1].length + 6, name: m[1] };
  }
  return null;
}

// the math atom whose source holds p, or that p stands right beside, or null
function mathNear(app, f, p, beside) {
  for (const B of app.renderer.blocks) {
    if (B.f !== f) continue;
    for (const a of B.atoms || []) {
      if (a.kind !== 'math' || a.s == null) continue;
      const s = B.base + a.s, e = B.base + a.e;
      if (s < p && p < e) return { s, e };
      if (beside && (p === s || p === e)) return { s, e };
    }
  }
  return null;
}

function blockAt(app, f, p) {
  let best = null;
  for (const B of app.renderer.blocks) {
    if (B.f !== f || !(B.s <= p && p <= B.e)) continue;
    if (!best || B.e - B.s < best.e - best.s) best = B;
  }
  return best;
}

function kindOfBlock(t) {
  const s = t.trim();
  if (/^\\begin\s*\{/.test(s)) { const m = /^\\begin\s*\{([^}]*)\}/.exec(s); return m ? m[1].replace(/\*$/, '') : 'environment'; }
  if (/^\\(part|chapter|section|subsection|subsubsection|paragraph|subparagraph)\*?\s*[{[]/.test(s)) return 'heading';
  if (/^\\\[|^\$\$/.test(s)) return 'equation';
  if (/^\\begin\s*\{(itemize|enumerate|description)\}/.test(s)) return 'list';
  return 'paragraph';
}

// what Copy as LaTeX copies now: { text, what } or null
export function latexToCopy(app) {
  // an equation open in its field
  const P = app.eqPop && app.eqPop();
  if (P && app.eqTarget) {
    const T = app.eqTarget();
    if (T && T.info) return { text: app.src(T.f).slice(T.s, T.e), what: 'equation' };
  }
  const c = app.caretNow();
  if (!c || c.ghost) return null;
  const src = app.src(c.f);
  const a = Math.min(c.a, c.b), b = Math.max(c.a, c.b);
  if (!c.collapsed && a !== b) {
    const S = app.atomSelected && app.atomSelected();
    if (S && S.info.a.kind === 'math') return { text: src.slice(S.info.s, S.info.e), what: 'equation' };
    let t = src.slice(a, b);
    // a selection that cuts a format's braces (\textbf{qu|ick}) keeps the format, as Copy does
    if (!balanced(t) && app.copyLatex) { try { t = app.copyLatex(c) || t; } catch (e) { /* the slice */ } }
    return { text: t, what: 'selection' };
  }
  const sel = getSelection();
  const n = sel.rangeCount ? sel.anchorNode : null, el = n && (n.nodeType === 1 ? n : n.parentElement);
  const inFoot = !!(el && el.closest && el.closest('.fn'));
  const inCell = !!(el && el.closest && el.closest('td, th'));
  // an equation the caret is in (a display shown as its source) or right beside
  if (!inFoot) {
    const m = mathNear(app, c.f, c.a, true);
    if (m) return { text: src.slice(m.s, m.e), what: 'equation' };
  }
  if (inCell) {
    const T = tableAround(src, c.a, c.a);
    if (T) return { text: src.slice(T.s, T.e), what: 'table' };
  }
  if (inFoot) {
    const F = app.footnoteHere && app.footnoteHere();
    if (F) return { text: src.slice(F.s, F.e), what: 'footnote' };
  }
  const B = blockAt(app, c.f, c.a);
  if (!B) return null;
  const t = src.slice(B.s, B.e).replace(/^\s+/, '').replace(/\s+$/, '');
  if (!t) return null;
  const kind = kindOfBlock(t);
  return { text: t, what: /^(tabular|tabularx|longtable|table|array)$/.test(kind) ? 'table' : kind };
}

export async function copyAsLatex(app) {
  const X = latexToCopy(app);
  if (!X) { app.toast('Nothing to copy here.'); return false; }
  return clip(app, X.text, X.what);
}

register(
  { id: 'copy-as-latex', name: 'Copy as LaTeX', menuName: 'Copy as LaTeX',
    title: 'Copies the LaTeX source of the selection, or of the equation, table, footnote, heading or paragraph at the caret (Ctrl+Alt+Shift+C)',
    synonyms: ['Copy LaTeX', 'Copy source', 'Copy underlying LaTeX', 'LaTeX of this'],
    keys: ['Ctrl+Alt+Shift+C'],
    menu: { selection: 93, table: 75, list: 75, heading: 80, text: 93 },
    when: (app) => !!latexToCopy(app) || !!(app.eqPop && app.eqPop()),
    whyNot: () => 'Click in the text first.',
    run: (app) => copyAsLatex(app) },
);

export const methods = {};
