// Inline Peek Card for Citations & Cross-References (power-user wave 8).
// Shows a crisp, lightweight floating peek card anchored near the caret for:
//   - \cite{key} (and natbib/biblatex cite variants): bibliography entry + raw BibTeX snippet
//   - \ref{lbl}, \eqref{lbl}, \pageref{lbl}, \cref{lbl}, \autoref{lbl}: target snippet + page number
//   - \label{lbl}: count + clickable/keyboard-navigable list of all references across the document
// Keyboard-first: Enter jumps to target (recording jump history if installed), Up/Down navigates
// references for \label, Esc closes and restores the caret exactly where it was.

import { parseBib, texToPlain, shortAuthors, entryYear } from '../bib.js';
import { labelPreview } from '../find.js';
import { mk } from './dom.js';

const CITE_CMD = /^(?:cite|citep|citet|citealt|citealp|citeauthor|citeyear|citeyearpar|autocite|textcite|parencite|footcite|fullcite|nocite|supercite|smartcite)\*?$/;
const REF_CMD = /^(?:ref|eqref|pageref|cref|Cref|autoref|nameref|vref|Vref|cpageref|Cpageref)\*?$/;
const CMD_RE = /\\([A-Za-z]+\*?)\s*(?:\[[^\]]*\]\s*)*\{([^{}]*)\}/g;

function isCommented(src, pos) {
  const nl = src.lastIndexOf('\n', pos - 1);
  const line = src.slice(nl + 1, pos);
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '\\') { i++; continue; }
    if (line[i] === '%') return true;
  }
  return false;
}

// Detect a \cite{...}, \ref{...}/\eqref{...}/\pageref{...}, or \label{...} at or touching the caret.
export function detectPeekTarget(app, at) {
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (!c || c.ghost || c.f == null) return null;
  const f = c.f;
  const src = app.src(f);
  if (!src) return null;

  // 1. If an atom is selected (e.g. via Shift+Arrow over a rendered ref/cite), inspect its exact span first.
  const selAtom = app.atomSelected && app.atomSelected();
  if (selAtom && selAtom.info && selAtom.info.f === f) {
    const raw = src.slice(selAtom.info.s, selAtom.info.e);
    CMD_RE.lastIndex = 0;
    const m = CMD_RE.exec(raw);
    if (m) {
      const cmd = m[1], arg = m[2];
      const keys = arg.split(',').map((x) => x.trim()).filter(Boolean);
      if (keys.length) {
        if (CITE_CMD.test(cmd)) return { kind: 'cite', cmd, keys, key: keys[0], f, s: selAtom.info.s, e: selAtom.info.e };
        if (REF_CMD.test(cmd)) return { kind: 'ref', cmd, keys, key: keys[0], f, s: selAtom.info.s, e: selAtom.info.e };
        if (cmd === 'label') return { kind: 'label', cmd, keys, key: keys[0], f, s: selAtom.info.s, e: selAtom.info.e };
      }
    }
  }

  // 2. Scan a local window around [c.a, c.b] in the LaTeX source for any cite/ref/label command
  // that encloses or directly touches the caret/selection.
  const lo = Math.max(0, c.a - 240);
  const hi = Math.min(src.length, c.b + 240);
  const win = src.slice(lo, hi);
  let best = null;
  CMD_RE.lastIndex = 0;
  for (let m; (m = CMD_RE.exec(win));) {
    const s = lo + m.index, e = s + m[0].length;
    if (isCommented(src, s)) continue;
    const cmd = m[1];
    const kind = CITE_CMD.test(cmd) ? 'cite' : REF_CMD.test(cmd) ? 'ref' : cmd === 'label' ? 'label' : null;
    if (!kind) continue;
    const touches = (s <= c.b && e >= c.a);
    if (!touches) continue;
    const keys = m[2].split(',').map((x) => x.trim()).filter(Boolean);
    if (!keys.length) continue;
    const cand = { kind, cmd, keys, key: keys[0], f, s, e };
    const score = (s < c.a && c.b < e) ? 2 : (s <= c.a && c.b <= e) ? 1 : 0;
    if (!best || score > best.score) best = { cand, score };
  }
  if (best) return best.cand;

  // 3. Fallback: if caret is inside a heading/equation/theorem/figure/table with a \label{...}, peek that label.
  const lh = app.labelHere && app.labelHere(at);
  if (lh && lh.key) {
    return { kind: 'label', cmd: 'label', keys: [lh.key], key: lh.key, f: lh.f, s: lh.p, e: lh.p + lh.key.length + 8 };
  }

  return null;
}

// Find the 1-based page number of a (file, offset) position in the rendered WYSIWYG pages.
function pageNumberFor(app, f, p) {
  if (!app.root) return null;
  let el = null;
  if (app.index && app.index.find) {
    const r = app.index.find(f, p, -1);
    if (r && r.entry && r.entry.span && r.entry.span.isConnected) el = r.entry.span;
  }
  if (!el && app.renderer && app.renderer.blocks) {
    for (const B of app.renderer.blocks) {
      if (B.f === f && B.s <= p && p <= B.e) {
        const it = B.items && B.items[0] && B.items[0].el;
        if (it && it.isConnected) { el = it; break; }
      }
    }
  }
  if (!el) return null;
  const pg = el.closest && el.closest('.page');
  if (!pg) return null;
  const pages = [...app.root.querySelectorAll('.page')];
  const idx = pages.indexOf(pg);
  return idx >= 0 ? idx + 1 : null;
}

// Locate a BibTeX entry (parsed + raw snippet + file/offset) or a \bibitem{key} in .tex files.
function findBibEntry(app, key) {
  const want = String(key || '').trim();
  const modelEntry = app.model && app.model.bibEntries ? app.model.bibEntries.get(want) : null;

  for (const [f, text] of app.files.entries()) {
    if (!/\.bib$/i.test(f)) continue;
    const map = parseBib(text, f);
    let parsed = map.get(want);
    if (!parsed) {
      for (const [k, v] of map.entries()) {
        if (k.toLowerCase() === want.toLowerCase()) { parsed = v; break; }
      }
    }
    if (parsed) {
      const s = parsed.s != null ? parsed.s : 0;
      const e = parsed.e != null ? parsed.e : text.length;
      const raw = text.slice(s, e).trim();
      return { kind: 'bib', f, s, e, entry: parsed || modelEntry, raw };
    }
  }

  // Fallback: \bibitem{key} inside any .tex file
  const bibItemRe = /\\bibitem(?:\[[^\]]*\])?\s*\{([^}]*)\}/g;
  for (const [f, text] of app.files.entries()) {
    if (!/\.tex$/i.test(f)) continue;
    bibItemRe.lastIndex = 0;
    for (let m; (m = bibItemRe.exec(text));) {
      if (m[1].trim() === want) {
        const s = m.index;
        const next = text.indexOf('\\bibitem', s + m[0].length);
        const endBib = text.indexOf('\\end{thebibliography}', s + m[0].length);
        const e = Math.min(next > 0 ? next : text.length, endBib > 0 ? endBib : text.length, s + 400);
        const raw = text.slice(s, e).trim();
        return { kind: 'bibitem', f, s, e, entry: modelEntry, raw };
      }
    }
  }

  if (modelEntry) return { kind: 'model', f: null, s: 0, e: 0, entry: modelEntry, raw: '' };
  return null;
}

// Find all references (\ref, \eqref, \pageref, \cref, \autoref, ...) to a given label key across all .tex files.
function findReferencesToLabel(app, key) {
  const out = [];
  for (const [f, text] of app.files.entries()) {
    if (!/\.tex$/i.test(f)) continue;
    CMD_RE.lastIndex = 0;
    for (let m; (m = CMD_RE.exec(text));) {
      const cmd = m[1];
      if (!REF_CMD.test(cmd)) continue;
      if (isCommented(text, m.index)) continue;
      const keys = m[2].split(',').map((x) => x.trim());
      if (!keys.includes(key)) continue;
      const s = m.index;
      const lineStart = text.lastIndexOf('\n', s - 1) + 1;
      const lineEndIdx = text.indexOf('\n', s);
      const lineEnd = lineEndIdx < 0 ? text.length : lineEndIdx;
      const line = text.slice(0, s).split('\n').length;
      const excerpt = text.slice(lineStart, lineEnd).trim().slice(0, 120);
      const page = pageNumberFor(app, f, s);
      out.push({ f, s, e: s + m[0].length, cmd, line, page, excerpt });
    }
  }
  return out;
}

function caretAnchorRect(app) {
  const sel = getSelection();
  if (sel && sel.rangeCount && app.root && app.root.contains(sel.anchorNode)) {
    const r = sel.getRangeAt(0).getBoundingClientRect();
    if (r && (r.width || r.height || r.top || r.left)) return r;
  }
  const box = app.root ? app.root.getBoundingClientRect() : { left: 80, top: 80, right: 300, bottom: 100 };
  return { left: box.left + 40, top: Math.max(60, box.top + 40), right: box.left + 40, bottom: Math.max(80, box.top + 60), width: 0, height: 20 };
}

function recordJumpBefore(app, kept) {
  if (app.jumpHistory && app.jumpHistory.record && kept) {
    app.jumpHistory.record({
      f: kept.f,
      p: kept.selA != null ? kept.selA : kept.p,
      ...(kept.selA != null ? { selA: kept.selA, selB: kept.selB } : {})
    });
  }
}

export function openPeekCard(app, at) {
  const target = detectPeekTarget(app, at);
  if (!target) {
    app.toast('Put the caret on a \\cite, \\ref, \\eqref, \\pageref, or \\label to peek.');
    return false;
  }

  const c = (at && at.c) || (app.caretNow && app.caretNow());
  const kept = c && !c.ghost && c.f != null
    ? (c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, p: c.a, selA: c.a, selB: c.b })
    : { f: target.f, p: target.s, bias: 1 };

  const title = target.kind === 'cite'
    ? 'Peek Citation'
    : target.kind === 'ref'
      ? 'Peek Reference'
      : 'Peek Label References';

  const pop = app.makePop(null, 'pop-peek', title);
  pop.setAttribute('data-peek-kind', target.kind);
  pop.setAttribute('data-peek-key', target.key);
  pop.tabIndex = -1;

  const anchor = caretAnchorRect(app);
  app.pop.rect = {
    left: anchor.left,
    right: anchor.right,
    top: anchor.top,
    bottom: anchor.bottom + 4,
    width: anchor.width,
    height: anchor.height
  };
  app.pop.returnCaret = kept;

  let jumpAction = null;
  const rows = [];
  let activeRow = 0;

  const closeAndRestore = () => {
    app.closePop(true);
    if (kept && kept.f != null && app.restoreCaret) {
      app.root.focus({ preventScroll: true });
      app.restoreCaret(kept, true);
    }
  };

  if (target.kind === 'cite') {
    const found = findBibEntry(app, target.key);
    const meta = mk('div', 'peek-meta');
    meta.append(mk('span', 'peek-badge', 'Citation'), mk('code', 'peek-key', '\\' + target.cmd + '{' + target.key + '}'));
    if (found && found.f) meta.append(mk('span', 'peek-loc', found.f));
    pop.append(meta);

    if (found && (found.entry || found.raw)) {
      const e = found.entry;
      const fields = (e && e.fields) || {};
      const authors = e ? (shortAuthors(e) || texToPlain(fields.author || fields.editor || '')) : '';
      const year = e ? (entryYear(e) || texToPlain(fields.year || '')) : '';
      const entryTitle = texToPlain(fields.title || '');
      const venue = texToPlain(fields.journal || fields.booktitle || fields.publisher || fields.institution || fields.school || '');

      const card = mk('div', 'peek-body');
      if (entryTitle) card.append(mk('div', 'peek-title', entryTitle));
      const subParts = [authors, year ? '(' + year + ')' : '', venue].filter(Boolean);
      if (subParts.length) card.append(mk('div', 'peek-sub', subParts.join(' · ')));
      if (found.raw) {
        const pre = mk('pre', 'peek-bib', found.raw.slice(0, 600));
        card.append(pre);
      }
      pop.append(card);

      if (found.f) {
        jumpAction = async () => {
          app.closePop(false);
          recordJumpBefore(app, kept);
          if (found.kind === 'bib') {
            await app.reveal(found.f, found.s, true);
          } else {
            app.goTo(found.f, found.s);
            app.restoreCaret({ f: found.f, p: found.s, bias: 1 }, true);
          }
        };
      }
    } else {
      pop.append(mk('div', 'peek-empty', 'No bibliography entry found for "' + target.key + '".'));
    }
  } else if (target.kind === 'ref') {
    const places = app.labelPlaces ? app.labelPlaces() : new Map();
    const loc = places.get(target.key) || null;
    const info = app.model && app.model.labels ? app.model.labels.get(target.key) : null;
    const pageNum = loc ? pageNumberFor(app, loc.f, loc.p) : null;

    const meta = mk('div', 'peek-meta');
    const kindLabel = info && info.kind ? info.kind.charAt(0).toUpperCase() + info.kind.slice(1) : 'Target';
    meta.append(
      mk('span', 'peek-badge', kindLabel + (info && info.num ? ' ' + info.num : '')),
      mk('code', 'peek-key', '\\label{' + target.key + '}')
    );
    if (pageNum != null) meta.append(mk('span', 'peek-page', 'Page ' + pageNum));
    pop.append(meta);

    if (loc) {
      const targetSrc = app.src(loc.f) || '';
      const pv = labelPreview(targetSrc, loc.p, (info && info.kind) || '');
      const card = mk('div', 'peek-body');
      if (pv && pv.math && app.renderer && app.renderer.katex) {
        const mathBox = mk('div', 'peek-math');
        const kr = app.renderer.katex(pv.math, false);
        if (kr && !kr.err) mathBox.innerHTML = kr.html;
        else mathBox.textContent = pv.math;
        card.append(mathBox);
      } else if (pv && pv.text) {
        card.append(mk('div', 'peek-title', pv.text));
      }
      const lineStart = targetSrc.lastIndexOf('\n', loc.p - 1) + 1;
      const snippetEnd = Math.min(targetSrc.length, loc.p + 180);
      const snippet = targetSrc.slice(Math.max(0, lineStart), snippetEnd).split('\n').slice(0, 3).join('\n').trim();
      if (snippet) card.append(mk('pre', 'peek-bib', snippet));
      pop.append(card);

      jumpAction = () => {
        app.closePop(false);
        recordJumpBefore(app, kept);
        app.goTo(loc.f, loc.p);
        app.restoreCaret({ f: loc.f, p: loc.p, bias: 1 }, true);
      };
    } else {
      pop.append(mk('div', 'peek-empty', 'No \\label{' + target.key + '} found in this project.'));
    }
  } else {
    const refs = findReferencesToLabel(app, target.key);
    const meta = mk('div', 'peek-meta');
    meta.append(
      mk('span', 'peek-badge', 'Label'),
      mk('code', 'peek-key', '\\label{' + target.key + '}'),
      mk('span', 'peek-count', refs.length + (refs.length === 1 ? ' reference' : ' references'))
    );
    pop.append(meta);

    if (refs.length) {
      const list = mk('div', 'peek-list');
      list.setAttribute('role', 'listbox');
      list.setAttribute('aria-label', 'References to ' + target.key);
      const jumpToRef = (r) => {
        app.closePop(false);
        recordJumpBefore(app, kept);
        app.goTo(r.f, r.s);
        app.restoreCaret({ f: r.f, p: r.s, bias: 1 }, true);
      };
      refs.forEach((r, idx) => {
        const b = mk('button', 'peek-row' + (idx === 0 ? ' on' : ''));
        b.type = 'button';
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', String(idx === 0));
        const head = mk('div', 'peek-row-h');
        head.append(mk('code', 'peek-row-cmd', '\\' + r.cmd + '{' + target.key + '}'));
        const locBits = [r.f + ':' + r.line];
        if (r.page != null) locBits.push('p. ' + r.page);
        head.append(mk('span', 'peek-row-loc', locBits.join(' · ')));
        b.append(head, mk('div', 'peek-row-ex', r.excerpt));
        b.addEventListener('click', () => jumpToRef(r));
        rows.push({ el: b, ref: r, jump: () => jumpToRef(r) });
        list.append(b);
      });
      pop.append(list);
      jumpAction = () => rows[activeRow] && rows[activeRow].jump();
    } else {
      pop.append(mk('div', 'peek-empty', 'No references to \\label{' + target.key + '} in this document.'));
    }
  }

  const foot = mk('div', 'peek-foot');
  const hints = [];
  if (rows.length > 1) hints.push('↑/↓ select');
  if (jumpAction) hints.push('Enter jump');
  hints.push('Esc close');
  foot.textContent = hints.join(' · ');
  pop.append(foot);

  const highlightRow = (idx) => {
    activeRow = (idx + rows.length) % rows.length;
    rows.forEach((r, i) => {
      r.el.classList.toggle('on', i === activeRow);
      r.el.setAttribute('aria-selected', String(i === activeRow));
    });
    if (rows[activeRow]) rows[activeRow].el.scrollIntoView({ block: 'nearest' });
  };

  pop.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeAndRestore();
      return;
    }
    if (e.key === 'ArrowDown' && rows.length) {
      e.preventDefault();
      e.stopPropagation();
      highlightRow(activeRow + 1);
      return;
    }
    if (e.key === 'ArrowUp' && rows.length) {
      e.preventDefault();
      e.stopPropagation();
      highlightRow(activeRow - 1);
      return;
    }
    if (e.key === 'Enter' && jumpAction) {
      e.preventDefault();
      e.stopPropagation();
      jumpAction();
    }
  });

  app.positionPop();
  pop.focus({ preventScroll: true });
  return true;
}
