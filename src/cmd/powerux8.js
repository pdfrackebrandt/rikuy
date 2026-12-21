// Power-user wave 8:
// 1. Caret <-> LaTeX Source Sync & Split-Pane Ergonomics
//    - Toggle / Focus LaTeX Source Pane (Ctrl+Alt+\, plus Esc inside #srcpane bounces back to page)
//    - Sync Caret to LaTeX Source (Ctrl+Alt+Shift+J) and Sync Source Line to Page (Ctrl+Alt+Shift+K)
//    - Source Pane Width presets (30%, 50%, 70%; cycle with Ctrl+Alt+W, persisted in localStorage)
// 2. Progressive Expand / Shrink Selection & Structural Paragraph Move
//    - Expand Selection (Ctrl+Alt+Shift+ArrowRight): caret -> word -> inline construct -> sentence -> paragraph -> section
//    - Shrink Selection Step (Ctrl+Alt+Shift+ArrowLeft): pops exact recorded selection stack
//    - Move Paragraph Up / Down (Ctrl+Alt+ArrowUp / Ctrl+Alt+ArrowDown) & Duplicate Paragraph (Ctrl+Alt+Shift+D)
// 3. Inline Peek Card for Citations & Cross-References (Alt+F12, Alt+Q, context menu)

import { register } from '../commands.js';
import { hitSource } from '../find.js';
import { sectionRange, swapEdit, eolOf } from '../outline.js';
import { detectPeekTarget, openPeekCard } from '../ui/peek.js';

const always = () => true;
const SRC_WIDTH_KEY = 'rikuy.srcPaneWidthPct';
const WIDTH_PRESETS = [30, 50, 70];
const LEAD_RE = /(?:\\(?:noindent|indent|medskip|smallskip|bigskip|par)(?![A-Za-z@])\s*|\\vspace\*?\{[^{}]{0,40}\}\s*)+$/;
const INLINE_RE = /\$[^$\n]+\$|\\\([^\n]+?\\\)|\\(?:cite|citep|citet|citealt|citealp|citeauthor|citeyear|citeyearpar|autocite|textcite|parencite|footcite|fullcite|nocite|supercite|smartcite|ref|eqref|pageref|cref|Cref|autoref|nameref|vref|Vref|label)\*?\s*(?:\[[^\]]*\]\s*)*\{[^{}]*\}/g;

function readWidthPreset() {
  try {
    const v = Number(localStorage.getItem(SRC_WIDTH_KEY));
    return WIDTH_PRESETS.includes(v) ? v : null;
  } catch {
    return null;
  }
}

function saveWidthPreset(pct) {
  try { localStorage.setItem(SRC_WIDTH_KEY, String(pct)); } catch {}
}

function applySourceWidth(app, pct, silent = false) {
  if (typeof document === 'undefined') return false;
  const pane = document.getElementById('srcpane');
  if (!pane) return false;
  const vw = window.innerWidth || 1280;
  const px = Math.max(260, Math.round(vw * (pct / 100)));
  pane.style.width = px + 'px';
  pane.dataset.widthPct = String(pct);
  saveWidthPreset(pct);
  if (app && app.prefs) app.prefs.srcW = px;
  if (app && app.cm) setTimeout(() => app.cm && app.cm.refresh(), 20);
  if (app && app.computePx && app.relayout) {
    setTimeout(() => { if (app.computePx()) app.relayout(true); }, 30);
  }
  if (!silent && app && app.toast) app.toast('Source pane width: ' + pct + '%');
  return true;
}

function sourceCursor(app) {
  const f = app.srcFile || app.main;
  if (app.cm) {
    const doc = app.cm.getDoc();
    return { f, p: doc.indexFromPos(doc.getCursor()) };
  }
  if (app.cmFallback) {
    return { f, p: app.cmFallback.selectionStart || 0 };
  }
  return { f, p: 0 };
}

function clampToEditablePagePos(app, f, p) {
  const blocks = (app.renderer && app.renderer.blocks || []).filter((B) => B.f === f && B.e > B.s);
  if (!blocks.length) return null;
  for (const B of blocks) {
    if (p >= B.s && p <= B.e) return p;
  }
  let best = blocks[0], bestDist = Math.min(Math.abs(p - best.s), Math.abs(p - best.e));
  for (const B of blocks) {
    const d = Math.min(Math.abs(p - B.s), Math.abs(p - B.e));
    if (d < bestDist) { best = B; bestDist = d; }
  }
  return p < best.s ? best.s : Math.max(best.s, best.e - 1);
}

function flashBlockAt(app, f, p) {
  if (!app.index || !app.index.find) return;
  const r = app.index.find(f, p, -1);
  let el = r && r.entry ? r.entry.span : null;
  if (!el && app.renderer && app.renderer.blocks) {
    for (const B of app.renderer.blocks) {
      if (B.f === f && B.s <= p && p <= B.e) { el = B.items[0] && B.items[0].el; break; }
    }
  }
  const it = el && el.isConnected ? (el.closest('.it') || el) : null;
  if (!it) return;
  it.classList.remove('sync-flash');
  void it.offsetWidth;
  it.classList.add('sync-flash');
  setTimeout(() => it.classList.remove('sync-flash'), 800);
}

function syncSourceToPage(app, { fromEsc = false } = {}) {
  if (app.srcRebuild && app.srcRebuild.pending && app.srcRebuild.pending()) {
    app.srcRebuild.flush();
  }
  const { f, p } = sourceCursor(app);
  const targetP = clampToEditablePagePos(app, f, p);
  app.root.focus({ preventScroll: true });
  if (targetP != null) {
    app.restoreCaret({ f, p: targetP, bias: 1 }, true);
    if (app.scrollToCaret) app.scrollToCaret();
    flashBlockAt(app, f, targetP);
  }
  if (fromEsc) app._escFromSrc = true;
  return true;
}

async function syncCaretToSource(app, { focus = false } = {}) {
  const c = (app.caretNow && app.caretNow()) || null;
  const f = (c && !c.ghost && c.f) || app.main;
  const p = (c && !c.ghost && c.a != null) ? c.a : 0;
  if (!document.body.classList.contains('src-on')) {
    await app.toggleSource(true);
  }
  await app.ensureCM();
  const saved = readWidthPreset();
  if (saved) applySourceWidth(app, saved, true);
  await app.reveal(f, p, focus);
  if (!focus && app.cm) {
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(p));
    app.root.focus({ preventScroll: true });
  }
  return true;
}

async function toggleFocusSourcePane(app) {
  const act = document.activeElement;
  const inSrc = !!(act && act.closest && act.closest('#srcpane'));
  if (inSrc && !document.body.classList.contains('view-latex')) {
    return syncSourceToPage(app);
  }
  return syncCaretToSource(app, { focus: true });
}

function isHeadingBlock(B) {
  return !!(B && B.items && B.items.some((it) => it.el && it.el.dataset && it.el.dataset.ctx === 'h'));
}

function isMovableParagraph(app, at) {
  if (!at || !at.B || !at.c || at.c.ghost || at.cell) return false;
  if (at.ctx === 'h' || isHeadingBlock(at.B)) return false;
  if (at.it && at.it.dataset && at.it.dataset.li) return false;
  const B = at.B, src = app.src(B.f) || '';
  if (B.items.length > 1 && (/^\s*\\begin\s*\{/.test(src.slice(B.s, B.s + 40)) || !B.items.every((it) => it.el.dataset.ctx === 'p' || it.kind === 'math'))) {
    return false;
  }
  return true;
}

function paragraphSpanWithLead(src, B, floor) {
  const g = src.slice(Math.max(floor, B.s - 200), B.s);
  const m = LEAD_RE.exec(g);
  return { s: m ? B.s - m[0].length : B.s, e: B.e };
}

function moveParagraphSibling(app, at, dir) {
  if (!isMovableParagraph(app, at)) return false;
  const B = at.B, src = app.src(B.f) || '';
  const bs = app.renderer.blocks;
  const i = bs.indexOf(B);
  const o = bs[i + dir];
  if (i < 0 || !o || o.f !== B.f) return false;
  if (isHeadingBlock(o)) return false;
  if (o.items.length > 1 && (/^\s*\\begin\s*\{/.test(src.slice(o.s, o.s + 40)) || !o.items.every((it) => it.el.dataset.ctx === 'p' || it.kind === 'math'))) {
    return false;
  }

  const prev = bs[i - 1 + (dir < 0 ? -1 : 0)];
  const floorPrev = prev && prev.f === B.f ? prev.e : 0;
  const me = paragraphSpanWithLead(src, B, dir < 0 ? o.e : floorPrev);
  const sib = paragraphSpanWithLead(src, o, dir < 0 ? floorPrev : B.e);
  const edit = dir < 0 ? swapEdit(src, B.f, sib, me) : swapEdit(src, B.f, me, sib);
  if (!edit) return false;

  let ps = me.s;
  while (ps < me.e && /\s/.test(src[ps])) ps++;
  const meText = src.slice(ps, me.e).trim();
  const rel = Math.max(0, Math.min(meText.length, at.c.a - ps));
  const atInNew = dir < 0 ? edit.t.indexOf(meText) : edit.t.lastIndexOf(meText);
  const newCaretP = edit.s + (atInNew >= 0 ? atInNew : 0) + rel;

  app.closeGroup();
  app.commit([edit], { f: B.f, p: newCaretP, bias: 1 }, 'para-move');
  app.closeGroup();
  return true;
}

function duplicateParagraphAt(app, at) {
  if (!isMovableParagraph(app, at)) return false;
  const B = at.B, src = app.src(B.f) || '';
  const bs = app.renderer.blocks;
  const i = bs.indexOf(B);
  const prev = i > 0 ? bs[i - 1] : null;
  const floor = prev && prev.f === B.f ? prev.e : 0;
  const span = paragraphSpanWithLead(src, B, floor);
  let s = span.s, e = span.e;
  while (s < e && /\s/.test(src[s])) s++;
  while (e > s && /\s/.test(src[e - 1])) e--;
  if (e <= s) return false;

  const chunk = src.slice(s, e);
  const nl = eolOf(src);
  const ins = nl + nl + chunk;
  const rel = Math.max(0, Math.min(chunk.length, at.c.a - s));
  const newCaretP = e + nl.length * 2 + rel;

  app.closeGroup();
  app.commit([{ f: B.f, s: e, e, t: ins }], { f: B.f, p: newCaretP, bias: 1 }, 'para-dup');
  app.closeGroup();
  return true;
}

// Compute progressive expansion candidates strictly in order:
// word -> inline math / citation / cross-ref / label -> sentence -> paragraph -> containing section.
function expansionCandidates(app, at, c) {
  const out = [];
  const src = app.src(c.f) || '';
  const P = app.paraAt ? app.paraAt(at) : null;

  // 1. Word
  if (P) {
    const text = P.T.text.slice(P.a, P.b);
    const x = Math.max(0, Math.min(P.x - P.a, text.length));
    let a = -1, b = -1;
    let seg = null;
    try { seg = new Intl.Segmenter((app.model && app.model.opts && app.model.opts.lang) || 'en', { granularity: 'word' }); } catch {}
    if (seg) {
      for (const k of [x, x - 1]) {
        if (k < 0 || k >= text.length) continue;
        const s = seg.segment(text).containing(k);
        if (s && s.isWordLike) { a = P.a + s.index; b = a + s.segment.length; break; }
      }
    } else {
      let i = x, j = x;
      while (i > 0 && /[\p{L}\p{N}]/u.test(text[i - 1])) i--;
      while (j < text.length && /[\p{L}\p{N}]/u.test(text[j])) j++;
      if (j > i) { a = P.a + i; b = P.a + j; }
    }
    if (a >= 0) {
      const hs = hitSource(P.B, P.T, a, b);
      if (hs && hs.f === c.f) out.push({ a: hs.s, b: hs.e, label: 'word' });
    }
  }

  // 2. Inline math / citation / cross-ref / label enclosing or touching [c.a, c.b]
  const lo = Math.max(0, c.a - 300), hi = Math.min(src.length, c.b + 300);
  const win = src.slice(lo, hi);
  INLINE_RE.lastIndex = 0;
  let bestInline = null;
  for (let m; (m = INLINE_RE.exec(win));) {
    const s = lo + m.index, e = s + m[0].length;
    if (s <= c.a && c.b <= e) {
      if (!bestInline || (e - s) < (bestInline.b - bestInline.a)) bestInline = { a: s, b: e, label: 'inline' };
    }
  }
  if (bestInline) out.push(bestInline);

  // 3. Sentence
  if (P) {
    const text = P.T.text.slice(P.a, P.b);
    const x = Math.max(0, Math.min(P.x - P.a, text.length));
    let sa = -1, sb = -1;
    let seg = null;
    try { seg = new Intl.Segmenter((app.model && app.model.opts && app.model.opts.lang) || 'en', { granularity: 'sentence' }); } catch {}
    if (seg) {
      for (const k of [x, x - 1]) {
        if (k < 0 || k >= text.length) continue;
        const s = seg.segment(text).containing(k);
        if (s) {
          let u = s.index, v = s.index + s.segment.length;
          while (v > u && /\s/.test(text[v - 1])) v--;
          if (v > u) { sa = P.a + u; sb = P.a + v; break; }
        }
      }
    } else {
      let i = x, j = x;
      while (i > 0 && !/[.!?]/.test(text[i - 1])) i--;
      while (i < text.length && /\s/.test(text[i])) i++;
      while (j < text.length && !/[.!?]/.test(text[j])) j++;
      if (j < text.length) j++;
      if (j > i) { sa = P.a + i; sb = P.a + j; }
    }
    if (sa >= 0) {
      const hs = hitSource(P.B, P.T, sa, sb);
      if (hs && hs.f === c.f) out.push({ a: hs.s, b: hs.e, label: 'sentence' });
    }
  }

  // 4. Paragraph
  if (P) {
    let u = P.a, v = P.b;
    while (u < v && /\s/.test(P.T.text[u])) u++;
    while (v > u && /\s/.test(P.T.text[v - 1])) v--;
    if (v > u) {
      const hs = hitSource(P.B, P.T, u, v);
      if (hs && hs.f === c.f) out.push({ a: hs.s, b: hs.e, label: 'paragraph' });
    }
  }
  if (at && at.B && at.B.f === c.f) {
    let s = at.B.s, e = at.B.e;
    while (s < e && /\s/.test(src[s])) s++;
    while (e > s && /\s/.test(src[e - 1])) e--;
    if (e > s) out.push({ a: s, b: e, label: 'paragraph' });
  }

  // 5. Containing section (enclosing heading through end of section before next same/higher heading)
  if (app.headsList && app.bodyEnd) {
    const H = app.headsList();
    let k = -1;
    for (let i = 0; i < H.length; i++) {
      if (H[i].f === c.f && H[i].s <= c.a) k = i;
    }
    if (k >= 0) {
      const rng = sectionRange(src, H, k, app.bodyEnd(c.f));
      if (rng && rng.f === c.f && rng.e > rng.s) {
        out.push({ a: rng.s, b: rng.e, label: 'section' });
      }
    }
  }

  return out;
}

function expandSelectionStep(app, at) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return false;
  const last = app._selLast;
  if (!last || last.f !== c.f || last.a !== c.a || last.b !== c.b) {
    app._selStack = [];
  }
  if (!app._selStack) app._selStack = [];

  const cands = expansionCandidates(app, at || (app.ribbonAt && app.ribbonAt()), c);
  for (const cand of cands) {
    if (cand.a <= c.a && cand.b >= c.b && (cand.a < c.a || cand.b > c.b)) {
      app.restoreCaret({ f: c.f, selA: cand.a, selB: cand.b }, true);
      const now = app.caretNow && app.caretNow();
      if (now && !now.ghost && now.f === c.f && (now.a < c.a || now.b > c.b)) {
        app._selStack.push({ f: c.f, a: c.a, b: c.b, collapsed: c.collapsed });
        app._selLast = { f: now.f, a: now.a, b: now.b };
        return true;
      }
      // Restore previous selection if DOM clamping prevented strict growth, then try next candidate
      app.restoreCaret(c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b }, true);
    }
  }
  return false;
}

function shrinkSelectionStep(app) {
  if (!app._selStack || !app._selStack.length) return false;
  const prev = app._selStack.pop();
  app._selLast = app._selStack.length ? { f: prev.f, a: prev.a, b: prev.b } : null;
  app.restoreCaret(
    prev.collapsed ? { f: prev.f, p: prev.a, bias: 1 } : { f: prev.f, selA: prev.a, selB: prev.b },
    true
  );
  return true;
}

// Install lightweight browser-side ergonomics listeners once (no touchpoint needed in src/app.js).
if (typeof document !== 'undefined' && !window.__rikuyPowerUx8Installed) {
  window.__rikuyPowerUx8Installed = true;

  document.addEventListener('keydown', (e) => {
    const app = window.rikuy;
    if (!app) return;

    if (app._escFromSrc) {
      if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        app._escFromSrc = false;
        e.stopImmediatePropagation();
        return;
      }
      if (e.key !== 'Shift' && e.key !== 'Control' && e.key !== 'Alt' && e.key !== 'Meta') {
        app._escFromSrc = false;
      }
    }

    const inSrc = !!(e.target && e.target.closest && e.target.closest('#srcpane'));
    if (inSrc) {
      if (e.key === 'Escape' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        const hint = document.getElementById('src-hint');
        if ((hint && !hint.hidden) || app.pop || document.body.classList.contains('view-latex')) return;
        e.preventDefault();
        e.stopPropagation();
        syncSourceToPage(app, { fromEsc: true });
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.key === '\\') {
        e.preventDefault();
        e.stopImmediatePropagation();
        syncSourceToPage(app);
        return;
      }
    }

    if (app._selStack && app._selStack.length) {
      const isExpandOrShrink = (e.ctrlKey || e.metaKey) && e.altKey && e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft');
      const isModifierOnly = /^(Shift|Control|Alt|Meta)$/.test(e.key);
      if (!isExpandOrShrink && !isModifierOnly) {
        app._selStack = [];
        app._selLast = null;
      }
    }
  }, true);

  document.addEventListener('pointerdown', () => {
    const app = window.rikuy;
    if (!app) return;
    app._escFromSrc = false;
    if (app._selStack && app._selStack.length) {
      app._selStack = [];
      app._selLast = null;
    }
  }, true);

  document.addEventListener('beforeinput', () => {
    const app = window.rikuy;
    if (app && app._selStack && app._selStack.length) {
      app._selStack = [];
      app._selLast = null;
    }
  }, true);

  if (typeof MutationObserver !== 'undefined') {
    const obs = new MutationObserver(() => {
      if (document.body.classList.contains('src-on')) {
        const pct = readWidthPreset();
        if (pct) applySourceWidth(window.rikuy, pct, true);
      }
    });
    const startObs = () => {
      if (document.body) obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    };
    if (document.body) startObs();
    else document.addEventListener('DOMContentLoaded', startObs, { once: true });
  }
}

register(
  // Feature 1: Caret <-> LaTeX Source Sync & Split-Pane Ergonomics
  {
    id: 'focus-latex-source',
    name: 'Toggle / Focus LaTeX Source Pane',
    title: 'Jump to the LaTeX source line matching the caret and focus the source pane; press again or Esc to return to the page (Ctrl+Alt+\\)',
    synonyms: ['Focus source', 'Focus LaTeX source', 'Switch to source', 'Bounce to source', 'Source focus'],
    keys: ['Ctrl+Alt+\\'],
    keyScope: 'app',
    when: always,
    run: (app) => toggleFocusSourcePane(app)
  },
  {
    id: 'sync-caret-to-source',
    name: 'Sync Caret to LaTeX Source',
    title: 'Reveal and highlight the LaTeX source line matching the current page caret (Ctrl+Alt+Shift+J)',
    synonyms: ['Sync to source', 'Reveal caret in source', 'Page to source'],
    keys: ['Ctrl+Alt+Shift+J'],
    keyScope: 'app',
    when: always,
    run: (app) => syncCaretToSource(app, { focus: false })
  },
  {
    id: 'sync-source-to-page',
    name: 'Sync Source Line to Page',
    title: 'Jump from the current LaTeX source cursor to the corresponding page position (Ctrl+Alt+Shift+K)',
    synonyms: ['Sync to page', 'Source to page', 'Jump to page from source'],
    keys: ['Ctrl+Alt+Shift+K'],
    keyScope: 'app',
    when: () => typeof document !== 'undefined' && document.body.classList.contains('src-on'),
    whyNot: () => 'Open the LaTeX source pane first.',
    run: (app) => syncSourceToPage(app)
  },
  {
    id: 'source-pane-width-cycle',
    name: 'Cycle Source Pane Width',
    title: 'Cycle the split LaTeX source pane width between 30%, 50%, and 70% (Ctrl+Alt+W)',
    synonyms: ['Source width', 'Split width', 'Resize source pane', 'Source pane presets'],
    keys: ['Ctrl+Alt+W'],
    keyScope: 'app',
    when: always,
    run: async (app) => {
      if (!document.body.classList.contains('src-on')) await app.toggleSource(true);
      const cur = readWidthPreset();
      const idx = cur == null ? 0 : (WIDTH_PRESETS.indexOf(cur) + 1) % WIDTH_PRESETS.length;
      return applySourceWidth(app, WIDTH_PRESETS[idx]);
    }
  },
  {
    id: 'source-pane-width-30',
    name: 'Source Pane Width 30%',
    title: 'Set the split LaTeX source pane width to 30%',
    synonyms: ['Narrow source pane', 'Source width 30'],
    when: always,
    run: async (app) => {
      if (!document.body.classList.contains('src-on')) await app.toggleSource(true);
      return applySourceWidth(app, 30);
    }
  },
  {
    id: 'source-pane-width-50',
    name: 'Source Pane Width 50%',
    title: 'Set the split LaTeX source pane width to 50%',
    synonyms: ['Half source pane', 'Balanced split', 'Source width 50'],
    when: always,
    run: async (app) => {
      if (!document.body.classList.contains('src-on')) await app.toggleSource(true);
      return applySourceWidth(app, 50);
    }
  },
  {
    id: 'source-pane-width-70',
    name: 'Source Pane Width 70%',
    title: 'Set the split LaTeX source pane width to 70%',
    synonyms: ['Wide source pane', 'Source width 70'],
    when: always,
    run: async (app) => {
      if (!document.body.classList.contains('src-on')) await app.toggleSource(true);
      return applySourceWidth(app, 70);
    }
  },

  // Feature 2: Progressive Expand / Shrink Selection & Structural Paragraph Move
  {
    id: 'expand-selection',
    name: 'Expand Selection',
    title: 'Progressively expand selection: word, inline construct, sentence, paragraph, containing section (Ctrl+Alt+Shift+ArrowRight)',
    synonyms: ['Grow selection', 'Smart select', 'Progressive selection', 'Select enclosing'],
    keys: ['Ctrl+Alt+Shift+ArrowRight'],
    keyScope: 'page',
    when: (app, at) => !!(at && at.c && !at.c.ghost),
    whyNot: () => 'Put the caret in the document text first.',
    run: (app, _args, at) => expandSelectionStep(app, at)
  },
  {
    id: 'shrink-selection-step',
    name: 'Shrink Selection Step',
    title: 'Step selection back down the exact expand-selection stack (Ctrl+Alt+Shift+ArrowLeft)',
    synonyms: ['Contract selection', 'Shrink selection', 'Previous selection'],
    keys: ['Ctrl+Alt+Shift+ArrowLeft'],
    keyScope: 'page',
    when: (app) => !!(app._selStack && app._selStack.length),
    whyNot: () => 'Expand selection first before shrinking.',
    run: (app) => shrinkSelectionStep(app)
  },
  {
    id: 'move-paragraph-up',
    name: 'Move Paragraph Up',
    title: 'Swap the current paragraph with the sibling paragraph above it as a single Undo step (Ctrl+Alt+ArrowUp)',
    synonyms: ['Swap paragraph up', 'Paragraph up'],
    keys: ['Ctrl+Alt+ArrowUp'],
    keyScope: 'page',
    when: (app, at) => {
      if (!isMovableParagraph(app, at)) return false;
      const bs = app.renderer && app.renderer.blocks || [];
      const i = bs.indexOf(at.B);
      const o = bs[i - 1];
      return !!(i > 0 && o && o.f === at.B.f && !isHeadingBlock(o));
    },
    whyNot: () => 'Put the caret in a paragraph that has a sibling paragraph above it.',
    run: (app, _args, at) => moveParagraphSibling(app, at || app.ribbonAt(), -1)
  },
  {
    id: 'move-paragraph-down',
    name: 'Move Paragraph Down',
    title: 'Swap the current paragraph with the sibling paragraph below it as a single Undo step (Ctrl+Alt+ArrowDown)',
    synonyms: ['Swap paragraph down', 'Paragraph down'],
    keys: ['Ctrl+Alt+ArrowDown'],
    keyScope: 'page',
    when: (app, at) => {
      if (!isMovableParagraph(app, at)) return false;
      const bs = app.renderer && app.renderer.blocks || [];
      const i = bs.indexOf(at.B);
      const o = bs[i + 1];
      return !!(i >= 0 && o && o.f === at.B.f && !isHeadingBlock(o));
    },
    whyNot: () => 'Put the caret in a paragraph that has a sibling paragraph below it.',
    run: (app, _args, at) => moveParagraphSibling(app, at || app.ribbonAt(), 1)
  },
  {
    id: 'duplicate-paragraph',
    name: 'Duplicate Paragraph',
    title: 'Duplicate the current paragraph immediately below it as a single Undo step (Ctrl+Alt+Shift+D)',
    synonyms: ['Clone paragraph', 'Copy paragraph below'],
    keys: ['Ctrl+Alt+Shift+D'],
    keyScope: 'page',
    when: (app, at) => isMovableParagraph(app, at),
    whyNot: () => 'Put the caret in a paragraph first.',
    run: (app, _args, at) => duplicateParagraphAt(app, at || app.ribbonAt())
  },

  // Feature 3: Inline Peek Card for Citations & Cross-References
  {
    id: 'peek-definition',
    name: 'Peek Definition / Reference',
    menuName: 'Peek Definition',
    title: 'Preview the citation, cross-reference target, or label references under the caret (Alt+F12)',
    synonyms: ['Peek citation', 'Peek reference', 'Peek label', 'Preview citation', 'Preview reference'],
    keys: ['Alt+F12'],
    keyScope: 'page',
    menu: { peek: 10 },
    when: (app, at) => !!detectPeekTarget(app, at),
    whyNot: () => 'Put the caret on a \\cite, \\ref, \\eqref, \\pageref, or \\label.',
    run: (app, _args, at) => openPeekCard(app, at)
  }
);

export const methods = {
  peekTarget(at) {
    return detectPeekTarget(this, at);
  },
  openPeekCard(at) {
    return openPeekCard(this, at);
  }
};
