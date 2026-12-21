// Power-user UI/UX wave 39: Beamer & Presentation Polish (Tell Me only).
//   - Insert Beamer Two-Column Layout (selection goes into the left column)
//   - Toggle [<+->] Incremental Reveal on Enclosing itemize / enumerate
//   - Insert Beamer Block Box (block / alertblock / exampleblock, optional title) modal
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { bracketEnd, scanBlocks, enclosingBlock } from './tikzergo.js';
import { mk } from './dom.js';

const eolOf = (src) => (src.includes('\r\n') ? '\r\n' : '\n');

// Place a block of lines at [a, b]: on a line that holds only whitespace (before a and after b)
// it replaces that line's content; otherwise it goes on new lines after the caret line.
function placeBlock(src, a, b, lines, indentExtra) {
  const eol = eolOf(src);
  const ls = src.lastIndexOf('\n', a - 1) + 1;
  const indent = /^[ \t]*/.exec(src.slice(ls))[0];
  const block = lines.map((l) => (l ? indent + (indentExtra || '') + l : '')).join(eol);
  let le = src.indexOf('\n', b);
  if (le < 0) le = src.length;
  const ownLine = !src.slice(ls, a).trim();
  const restBlank = !src.slice(b, le).trim();
  if (ownLine && restBlank) return { s: ls + indent.length, e: Math.max(b, le), t: block.slice(indent.length), indent, lead: 0 };
  return { s: a, e: b, t: src.slice(a, b) + eol + block + eol + indent, indent, lead: src.slice(a, b).length + eol.length };
}

// ---- 1. Two-column layout ----------------------------------------------------------------------

export function insertBeamerColumnsEdit(src, a, b) {
  const sel = src.slice(a, b);
  const hasSel = b > a && sel.trim().length > 0;
  const left = hasSel ? sel.replace(/^\s*\n/, '').replace(/\s+$/, '').split(/\r?\n/).map((l) => l.trim()) : [''];
  const lines = [
    '\\begin{columns}[T]',
    '\\begin{column}{0.48\\textwidth}',
    ...left,
    '\\end{column}',
    '\\begin{column}{0.48\\textwidth}',
    '',
    '\\end{column}',
    '\\end{columns}',
  ];
  const pl = placeBlock(src, a, b, lines, '');
  // caret: in the empty left column when nothing was selected, else in the empty right column
  const base = pl.s + pl.lead;
  const text = pl.t.slice(pl.lead);
  let caret;
  if (!hasSel) {
    const i = text.indexOf('\\begin{column}{0.48\\textwidth}') + '\\begin{column}{0.48\\textwidth}'.length + eolOf(src).length;
    caret = base + i;
  } else {
    const first = text.indexOf('\\begin{column}{0.48\\textwidth}');
    const second = text.indexOf('\\begin{column}{0.48\\textwidth}', first + 1) + '\\begin{column}{0.48\\textwidth}'.length + eolOf(src).length;
    caret = base + second;
  }
  return { edit: { s: pl.s, e: pl.e, t: pl.t }, caret, wrapped: hasSel };
}

// ---- 2. Toggle [<+->] on lists -----------------------------------------------------------------

const LIST_ENVS = ['itemize', 'enumerate', 'description'];

// Read the optional overlay / options right after \begin{itemize}: may be <...> and/or [...].
function listHeader(masked, beginNameEnd) {
  let k = beginNameEnd;
  let overlay = null, opt = null;
  for (let guard = 0; guard < 2; guard++) {
    let j = k;
    while (masked[j] === ' ' || masked[j] === '\t') j++;
    if (!overlay && masked[j] === '<') {
      const close = masked.indexOf('>', j);
      if (close < 0) break;
      overlay = { s: j, e: close + 1 };
      k = close + 1;
      continue;
    }
    if (!opt && masked[j] === '[') {
      const close = bracketEnd(masked, j);
      if (close < 0) break;
      opt = { s: j, e: close + 1 };
      k = close + 1;
      continue;
    }
    break;
  }
  return { overlay, opt, end: k };
}

export function toggleBeamerPauseItemsEdit(src, pos) {
  const masked = maskIgnoredExtended(src);
  const blk = enclosingBlock(src, pos, LIST_ENVS, masked);
  if (!blk) return { error: 'no-list' };
  const h = listHeader(masked, blk.beginNameEnd);
  // overlay syntax <...> already there
  if (h.overlay) {
    const inner = src.slice(h.overlay.s + 1, h.overlay.e - 1).trim();
    if (inner === '+-' || inner === '+') {
      let s = h.overlay.s;
      if (/[ \t]/.test(src[s - 1] || '') && s - 1 >= blk.beginNameEnd) s--;
      const e = h.overlay.e;
      return { edits: [{ s, e, t: '' }], caret: pos >= e ? pos - (e - s) : pos > s ? s : pos, action: 'remove', name: blk.name };
    }
  }
  if (h.opt) {
    const inner = src.slice(h.opt.s + 1, h.opt.e - 1);
    const m = /<\s*\+\s*-\s*>/.exec(inner);
    if (m) {
      // remove <+-> from the option list
      const parts = inner.split(',');
      const kept = parts.filter((p) => !/^<\s*\+\s*-?\s*>$/.test(p.trim()));
      let s = h.opt.s, e = h.opt.e, t;
      if (!kept.length || !kept.join(',').trim()) { t = ''; if (/[ \t]/.test(src[s - 1] || '') && s - 1 >= blk.beginNameEnd) s--; }
      else t = '[' + kept.map((p) => p.trim()).join(', ') + ']';
      return { edits: [{ s, e, t }], caret: pos >= e ? pos + t.length - (e - s) : pos > s ? s + t.length : pos, action: 'remove', name: blk.name };
    }
    const t = '[<+->' + (inner.trim() ? ', ' + inner.trim() : '') + ']';
    return { edits: [{ s: h.opt.s, e: h.opt.e, t }], caret: pos >= h.opt.e ? pos + t.length - (h.opt.e - h.opt.s) : pos > h.opt.s ? h.opt.s + t.length : pos, action: 'add', name: blk.name };
  }
  const at = h.overlay ? h.overlay.e : blk.beginNameEnd;
  const t = '[<+->]';
  return { edits: [{ s: at, e: at, t }], caret: pos >= at ? pos + t.length : pos, action: 'add', name: blk.name };
}

// ---- 3. Beamer block box -----------------------------------------------------------------------

export const BEAMER_BLOCKS = ['block', 'alertblock', 'exampleblock'];

export function insertBeamerBlockEdit(src, a, b, kind, title) {
  const k = BEAMER_BLOCKS.includes(kind) ? kind : 'block';
  const ttl = String(title == null ? '' : title).trim();
  const eol = eolOf(src);
  const sel = src.slice(a, b);
  const hasSel = b > a && sel.trim().length > 0;
  const bodyLines = hasSel ? sel.replace(/^\s*\n/, '').replace(/\s+$/, '').split(/\r?\n/).map((l) => l.trim()) : [''];
  const lines = ['\\begin{' + k + '}{' + ttl + '}', ...bodyLines.map((l) => (l ? '  ' + l : '')), '\\end{' + k + '}'];
  const pl = placeBlock(src, a, b, lines, '');
  const base = pl.s + pl.lead;
  const text = pl.t.slice(pl.lead);
  let caret, selOut = null;
  const openLen = ('\\begin{' + k + '}{').length;
  if (!ttl) {
    // caret inside the empty title braces, ready to type the title
    caret = base + openLen;
  } else if (!hasSel) {
    caret = base + ('\\begin{' + k + '}{' + ttl + '}').length + eol.length;
  } else {
    caret = base + text.length;
  }
  void selOut;
  return { edit: { s: pl.s, e: pl.e, t: pl.t }, caret, sel: selOut, kind: k, wrapped: hasSel, title: ttl };
}

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b };
}

const BLOCK_LABELS = { block: 'block (standard)', alertblock: 'alertblock (alert)', exampleblock: 'exampleblock (example)' };

export function openBeamerBlockModal(app, cur, onInsert) {
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-dlg pop-beamer-block', 'Insert Beamer Block');
  if (!p) return false;
  const W = Math.min(440, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 64, bottom: 64, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const form = mk('div', 'beamer-block-form');
  form.style.display = 'grid';
  form.style.gridTemplateColumns = 'auto 1fr';
  form.style.gap = '8px 12px';
  form.style.alignItems = 'center';
  form.style.padding = '8px 4px';
  const lab = mk('label', '', 'Block type');
  lab.htmlFor = 'beamer-block-kind';
  const selEl = mk('select');
  selEl.id = 'beamer-block-kind';
  selEl.setAttribute('aria-label', 'Block type');
  for (const k of BEAMER_BLOCKS) {
    const o = mk('option', '', BLOCK_LABELS[k]);
    o.value = k;
    selEl.append(o);
  }
  selEl.value = 'block';
  const tlab = mk('label', '', 'Title (optional)');
  tlab.htmlFor = 'beamer-block-title';
  const titleIn = mk('input');
  titleIn.type = 'text';
  titleIn.id = 'beamer-block-title';
  titleIn.placeholder = 'Block title';
  titleIn.setAttribute('aria-label', 'Block title (optional)');
  form.append(lab, selEl, tlab, titleIn);
  p.append(form);

  const foot = mk('div', 'dlg-foot');
  foot.style.display = 'flex';
  foot.style.justifyContent = 'flex-end';
  foot.style.gap = '8px';
  foot.style.marginTop = '8px';
  const cancel = mk('button', 'btn ghost sm', 'Cancel');
  cancel.type = 'button';
  const ok = mk('button', 'btn primary sm', 'Insert');
  ok.type = 'button';
  ok.id = 'beamer-block-insert';
  const doInsert = () => {
    const kind = selEl.value;
    const title = titleIn.value;
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    onInsert(cur, kind, title);
  };
  cancel.addEventListener('click', () => app.closePop());
  ok.addEventListener('click', doInsert);
  p.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target !== cancel && e.target.tagName !== 'BUTTON') { e.preventDefault(); doInsert(); }
  });
  foot.append(cancel, ok);
  p.append(foot);
  app.positionPop();
  requestAnimationFrame(() => { selEl.focus({ preventScroll: true }); });
  return true;
}

export { scanBlocks };
