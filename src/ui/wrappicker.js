// Wrap Selection Picker (Alt+Shift+W) & Toggle Inline Math (Ctrl+Alt+Shift+E) (power-user wave 11).
// Wraps the current selection (or word under caret if collapsed) in common LaTeX commands,
// delimiters, or environments — or a custom \command{...} / \begin{env}...\end{env} — in a
// single atomic Undo step. Toggle Inline Math wraps or cleanly unwraps $...$ in one Undo step.

import { mk } from './dom.js';

export const WRAP_PRESETS = [
  { id: 'emph', label: '\\emph{...}', desc: 'Emphasis (italic)', before: '\\emph{', after: '}' },
  { id: 'textbf', label: '\\textbf{...}', desc: 'Bold text', before: '\\textbf{', after: '}' },
  { id: 'texttt', label: '\\texttt{...}', desc: 'Monospace / code', before: '\\texttt{', after: '}' },
  { id: 'underline', label: '\\underline{...}', desc: 'Underline', before: '\\underline{', after: '}' },
  { id: 'inline-math', label: '$...$', desc: 'Inline math', before: '$', after: '$' },
  { id: 'display-math', label: '\\[ ... \\]', desc: 'Display math', before: '\\[ ', after: ' \\]' },
  { id: 'left-paren', label: '\\left( ... \\right)', desc: 'Scaled parentheses', before: '\\left( ', after: ' \\right)' },
  { id: 'left-brack', label: '\\left[ ... \\right]', desc: 'Scaled brackets', before: '\\left[ ', after: ' \\right]' },
  { id: 'left-brace', label: '\\left\\{ ... \\right\\}', desc: 'Scaled braces', before: '\\left\\{ ', after: ' \\right\\}' },
  { id: 'quotes', label: "``...''", desc: 'LaTeX double quotes', before: '``', after: "''" },
  { id: 'text', label: '\\text{...}', desc: 'Text inside math', before: '\\text{', after: '}' },
  { id: 'mathrm', label: '\\mathrm{...}', desc: 'Roman math', before: '\\mathrm{', after: '}' },
  { id: 'mathbf', label: '\\mathbf{...}', desc: 'Bold math', before: '\\mathbf{', after: '}' },
  { id: 'mathbb', label: '\\mathbb{...}', desc: 'Blackboard bold', before: '\\mathbb{', after: '}' },
  { id: 'mathcal', label: '\\mathcal{...}', desc: 'Calligraphic math', before: '\\mathcal{', after: '}' },
];

const WORD_CH = /[\p{L}\p{N}_-]/u;

function findWordSpan(src, pos) {
  const n = src.length;
  let a = pos, b = pos;
  if (a < n && WORD_CH.test(src[a])) {
    while (a > 0 && WORD_CH.test(src[a - 1])) a--;
    while (b < n && WORD_CH.test(src[b])) b++;
    return { a, b };
  }
  if (a > 0 && WORD_CH.test(src[a - 1])) {
    a--;
    while (a > 0 && WORD_CH.test(src[a - 1])) a--;
    return { a, b };
  }
  return { a: pos, b: pos };
}

function targetSpan(app, at) {
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (!c || c.ghost || c.f == null) return null;
  const src = app.src(c.f);
  if (src == null) return null;
  if (!c.collapsed && c.b > c.a) {
    return { f: c.f, a: c.a, b: c.b, src, collapsed: false, orig: { f: c.f, selA: c.a, selB: c.b } };
  }
  const w = findWordSpan(src, c.a);
  return { f: c.f, a: w.a, b: w.b, src, collapsed: true, orig: { f: c.f, p: c.a, bias: 1 } };
}

function applyWrap(app, span, before, after) {
  const inner = span.src.slice(span.a, span.b);
  const replacement = before + inner + after;
  const caretPos = inner.length
    ? span.a + before.length + inner.length + after.length
    : span.a + before.length;
  app.closeGroup();
  app.commit([{ f: span.f, s: span.a, e: span.b, t: replacement }], { f: span.f, p: caretPos, bias: 1 }, 'wrap');
  app.closeGroup();
  return true;
}

function customEntriesFor(raw) {
  const q = raw.trim();
  if (!q) return [];
  const out = [];
  // \begin{env} or env:name
  const envMatch = q.match(/^(?:\\?begin\{([A-Za-z][A-Za-z0-9*]*)\}?|env:([A-Za-z][A-Za-z0-9*]*))$/);
  if (envMatch) {
    const env = envMatch[1] || envMatch[2];
    out.push({
      id: 'custom-env:' + env,
      label: '\\begin{' + env + '}...\\end{' + env + '}',
      desc: 'Custom environment',
      before: '\\begin{' + env + '}\n',
      after: '\n\\end{' + env + '}',
      custom: true,
    });
    return out;
  }
  // \cmd or plain name
  const cmdMatch = q.match(/^(\\?)([A-Za-z][A-Za-z0-9*]*)$/);
  if (cmdMatch) {
    const hadSlash = !!cmdMatch[1];
    const name = cmdMatch[2];
    out.push({
      id: 'custom-cmd:' + name,
      label: '\\' + name + '{...}',
      desc: 'Custom LaTeX command',
      before: '\\' + name + '{',
      after: '}',
      custom: true,
    });
    if (!hadSlash) {
      out.push({
        id: 'custom-env:' + name,
        label: '\\begin{' + name + '}...\\end{' + name + '}',
        desc: 'Custom LaTeX environment',
        before: '\\begin{' + name + '}\n',
        after: '\n\\end{' + name + '}',
        custom: true,
      });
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

export function openWrapPicker(app, at) {
  const span = targetSpan(app, at);
  if (!span) return false;

  const rect = caretAnchorRect(app);
  const p = app.makePop(null, 'pop-wrap', 'Wrap Selection');
  app.pop.rect = rect;
  app.pop.returnCaret = span.orig;

  const previewText = span.src.slice(span.a, span.b);
  const head = mk('div', 'wrap-target', previewText ? 'Wrapping: "' + previewText.slice(0, 48) + (previewText.length > 48 ? '…' : '') + '"' : 'Insert wrapper at caret');
  p.append(head);

  const inp = mk('input', 'code wrap-q');
  inp.type = 'text';
  inp.id = 'pop-wrap-q';
  inp.placeholder = 'Filter or type \\command or environment…';
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.setAttribute('aria-label', 'Filter wrappers or type custom LaTeX command');
  p.append(inp);

  const list = mk('div', 'wrap-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'LaTeX wrappers');
  p.append(list);

  const foot = mk('div', 'wrap-foot', 'Up/Down to select · Enter to wrap · Esc to cancel');
  p.append(foot);

  let items = [];
  let selIdx = 0;

  const choose = (it) => {
    if (!it) return;
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    applyWrap(app, span, it.before, it.after);
  };

  const render = () => {
    const raw = inp.value.trim();
    const q = raw.toLowerCase();
    const matched = WRAP_PRESETS.filter((w) => {
      if (!q) return true;
      return (w.label + ' ' + w.desc + ' ' + w.id).toLowerCase().includes(q);
    });
    const custom = customEntriesFor(raw).filter((c) => !matched.some((m) => m.label === c.label));
    items = [...matched, ...custom];
    if (selIdx >= items.length) selIdx = Math.max(0, items.length - 1);
    list.textContent = '';

    if (!items.length) {
      list.append(mk('div', 'wrap-empty', 'No matching wrapper. Type a command name like textsc or env:quote.'));
      return;
    }

    items.forEach((it, idx) => {
      const row = mk('button', 'wrap-item' + (idx === selIdx ? ' on' : ''));
      row.type = 'button';
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', idx === selIdx ? 'true' : 'false');
      row.dataset.wrapId = it.id;
      row.append(mk('span', 'wrap-lbl mono', it.label));
      row.append(mk('span', 'wrap-desc', it.desc));
      row.addEventListener('click', () => choose(it));
      list.append(row);
    });
  };

  const syncSel = () => {
    const rows = list.querySelectorAll('.wrap-item');
    rows.forEach((r, idx) => {
      r.classList.toggle('on', idx === selIdx);
      r.setAttribute('aria-selected', idx === selIdx ? 'true' : 'false');
    });
    const cur = rows[selIdx];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  };

  inp.addEventListener('input', () => { selIdx = 0; render(); });
  p.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length) { selIdx = (selIdx + 1) % items.length; syncSel(); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length) { selIdx = (selIdx - 1 + items.length) % items.length; syncSel(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (items[selIdx]) choose(items[selIdx]);
    }
  });

  render();
  app.positionPop();
  requestAnimationFrame(() => inp.focus());
  return true;
}

// Find an enclosing single-dollar $...$ inline math span around [a, b] in src, if any.
function findEnclosingInlineMath(src, a, b) {
  // 1. Exact selection is $...$ (single dollars, not $$)
  if (b - a >= 2 && src[a] === '$' && src[b - 1] === '$' && src[a + 1] !== '$' && src[b - 2] !== '$') {
    return { s: a, e: b };
  }
  // 2. Immediately surrounded by single $ on both sides
  if (a > 0 && b < src.length && src[a - 1] === '$' && src[b] === '$'
      && src[a - 2] !== '$' && src[a - 2] !== '\\' && src[b + 1] !== '$') {
    return { s: a - 1, e: b + 1 };
  }
  // 3. Scan the enclosing paragraph/line window for balanced single-$ inline math containing [a, b]
  const paraStart = Math.max(0, src.lastIndexOf('\n\n', Math.max(0, a - 1)));
  const paraEndIdx = src.indexOf('\n\n', b);
  const paraEnd = paraEndIdx < 0 ? src.length : paraEndIdx;
  let open = -1;
  for (let i = paraStart; i < paraEnd; i++) {
    if (src[i] === '\\') { i++; continue; }
    if (src[i] === '$') {
      if (src[i + 1] === '$') { i++; continue; } // skip $$...$$
      if (open < 0) {
        open = i;
      } else {
        const close = i + 1;
        if (open <= a && b <= close) return { s: open, e: close };
        open = -1;
      }
    }
  }
  return null;
}

export function toggleInlineMath(app, at) {
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (!c || c.ghost || c.f == null) return false;
  const src = app.src(c.f);
  if (src == null) return false;

  // Check if an inline-math atom is selected
  const selAtom = app.atomSelected && app.atomSelected();
  if (selAtom && selAtom.info && selAtom.info.f === c.f) {
    const raw = src.slice(selAtom.info.s, selAtom.info.e);
    if (raw.length >= 2 && raw[0] === '$' && raw[raw.length - 1] === '$' && raw[1] !== '$') {
      const inner = raw.slice(1, -1);
      app.closeGroup();
      app.commit(
        [{ f: c.f, s: selAtom.info.s, e: selAtom.info.e, t: inner }],
        { f: c.f, p: selAtom.info.s + inner.length, bias: 1 },
        'toggle-math'
      );
      app.closeGroup();
      return true;
    }
  }

  // Check if caret/selection is already wrapped in $...$
  const enc = findEnclosingInlineMath(src, c.a, c.b);
  if (enc) {
    const inner = src.slice(enc.s + 1, enc.e - 1);
    app.closeGroup();
    app.commit(
      [{ f: c.f, s: enc.s, e: enc.e, t: inner }],
      { f: c.f, p: enc.s + inner.length, bias: 1 },
      'toggle-math'
    );
    app.closeGroup();
    return true;
  }

  // Otherwise wrap selection or word under caret in $...$
  const span = targetSpan(app, at);
  if (!span) return false;
  const inner = span.src.slice(span.a, span.b);
  const replacement = '$' + inner + '$';
  const caretPos = inner.length ? span.a + replacement.length : span.a + 1;
  app.closeGroup();
  app.commit([{ f: span.f, s: span.a, e: span.b, t: replacement }], { f: span.f, p: caretPos, bias: 1 }, 'toggle-math');
  app.closeGroup();
  return true;
}
