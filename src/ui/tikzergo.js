// Power-user UI/UX wave 39: TikZ & Diagram Ergonomics (Tell Me only).
//   - Insert TikZ Diagram Template (flowchart / axes-plot / comm-diagram / tree) modal
//   - Toggle Scale Option on Enclosing tikzpicture (plain -> 0.8 -> 1.2 -> 0.6 -> plain)
//   - Audit tikzpicture / tikzcd Blocks (modal with index, line, options, node/draw count, Jump)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { mk } from './dom.js';

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

export function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos && i < src.length; i++) if (src[i] === '\n') n++;
  return n;
}

function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// Read a balanced [...] starting at open (which holds '['), honouring nested [] and {}.
export function bracketEnd(masked, open) {
  let depth = 0, brace = 0;
  for (let i = open; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') brace++;
    else if (c === '}') brace = Math.max(0, brace - 1);
    else if (brace === 0 && c === '[') depth++;
    else if (brace === 0 && c === ']') { depth--; if (depth === 0) return i; }
  }
  return -1;
}

// Split an option list on top-level commas.
export function splitOptions(text) {
  const out = [];
  let depth = 0, brace = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') brace++;
    else if (c === '}') brace = Math.max(0, brace - 1);
    else if (brace === 0 && c === '[') depth++;
    else if (brace === 0 && c === ']') depth = Math.max(0, depth - 1);
    else if (c === ',' && depth === 0 && brace === 0) { out.push(text.slice(start, i)); start = i + 1; }
  }
  out.push(text.slice(start));
  return out.map((x) => x.trim()).filter((x) => x.length);
}

// All \begin{env}...\end{env} blocks for the given env names, nested ones included.
// [{ name, s, beginNameEnd, optS, optE, opt, bodyS, bodyE, e }]
export function scanBlocks(src, names, maskedIn) {
  const masked = maskedIn || maskIgnoredExtended(src);
  const re = new RegExp('\\\\(begin|end)\\s*\\{(' + names.map(esc).join('|') + ')\\}', 'g');
  const stack = [];
  const out = [];
  for (let m; (m = re.exec(masked));) {
    const name = m[2];
    if (m[1] === 'begin') {
      const rawEnd = m.index + m[0].length;
      let k = rawEnd;
      while (masked[k] === ' ' || masked[k] === '\t') k++;
      let optS = -1, optE = -1;
      if (masked[k] === '[') {
        const close = bracketEnd(masked, k);
        if (close > 0) { optS = k; optE = close + 1; }
      }
      stack.push({ name, s: m.index, beginNameEnd: rawEnd, optS, optE, opt: optS >= 0 ? src.slice(optS + 1, optE - 1) : null, bodyS: optE > 0 ? optE : rawEnd });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].name === name) {
          const open = stack[i];
          stack.splice(i, 1);
          out.push({ ...open, bodyE: m.index, e: m.index + m[0].length });
          break;
        }
      }
    }
  }
  return out.sort((a, b) => a.s - b.s);
}

// Innermost block of names containing pos (the caret may sit on \begin or \end).
export function enclosingBlock(src, pos, names, maskedIn) {
  const blocks = scanBlocks(src, names, maskedIn).filter((b) => b.s <= pos && pos <= b.e);
  blocks.sort((a, b) => (a.e - a.s) - (b.e - b.s));
  return blocks[0] || null;
}

export function preambleEndOf(masked) {
  const bd = /\\begin\s*\{document\}/.exec(masked);
  return bd ? bd.index : -1;
}

// Which of the wanted packages are missing from the preamble (tikz counts as present when
// pgfplots / tikz-cd / circuitikz load it). Returns [] when the file has no preamble of its own.
export function missingPackages(src, wanted) {
  const masked = maskIgnoredExtended(src);
  const pe = preambleEndOf(masked);
  if (pe < 0 && !/\\documentclass/.test(masked)) return [];
  const pre = masked.slice(0, pe < 0 ? masked.length : pe);
  const have = new Set();
  const re = /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g;
  for (let m; (m = re.exec(pre));) for (const p of m[1].split(',')) if (p.trim()) have.add(p.trim());
  if (have.has('pgfplots') || have.has('tikz-cd') || have.has('circuitikz')) have.add('tikz');
  return wanted.filter((p) => !have.has(p));
}

// ---- 1. Insert TikZ Diagram Template -----------------------------------------------------------

export const TIKZ_PRESETS = ['flowchart', 'axes-plot', 'comm-diagram', 'tree'];

export const TIKZ_CAPTIONS = { flowchart: 'Flowchart', 'axes-plot': 'Plot', 'comm-diagram': 'Commutative diagram', tree: 'Tree' };

export function tikzPresetBody(preset) {
  switch (preset) {
    case 'axes-plot':
      return [
        '\\begin{tikzpicture}',
        '  \\begin{axis}[xlabel={$x$}, ylabel={$f(x)$}, grid=major]',
        '    \\addplot[domain=-2:2, samples=50] {x^2};',
        '  \\end{axis}',
        '\\end{tikzpicture}',
      ];
    case 'comm-diagram':
      return [
        '\\begin{tikzpicture}[every node/.style={inner sep=4pt}]',
        '  \\node (A) at (0,0) {$A$};',
        '  \\node (B) at (3,0) {$B$};',
        '  \\node (C) at (0,-2) {$C$};',
        '  \\node (D) at (3,-2) {$D$};',
        '  \\draw[->] (A) -- node[above] {$f$} (B);',
        '  \\draw[->] (A) -- node[left] {$g$} (C);',
        '  \\draw[->] (B) -- node[right] {$h$} (D);',
        '  \\draw[->] (C) -- node[below] {$k$} (D);',
        '\\end{tikzpicture}',
      ];
    case 'tree':
      return [
        '\\begin{tikzpicture}[level distance=1.2cm, level 1/.style={sibling distance=3cm}, level 2/.style={sibling distance=1.5cm}, every node/.style={circle, draw}]',
        '  \\node {A}',
        '    child { node {B}',
        '      child { node {D} }',
        '      child { node {E} }',
        '    }',
        '    child { node {C} };',
        '\\end{tikzpicture}',
      ];
    case 'flowchart':
    default:
      return [
        '\\begin{tikzpicture}[every node/.style={draw, rounded corners, minimum width=2.2cm, minimum height=0.8cm}, >=stealth]',
        '  \\node (start) at (0,0) {Start};',
        '  \\node (process) at (0,-1.6) {Process};',
        '  \\node (decide) at (0,-3.2) {Decision?};',
        '  \\node (end) at (0,-4.8) {End};',
        '  \\draw[->] (start) -- (process);',
        '  \\draw[->] (process) -- (decide);',
        '  \\draw[->] (decide) -- (end);',
        '\\end{tikzpicture}',
      ];
  }
}

export function insertTikzTemplateEdit(src, a, b, preset) {
  const p = TIKZ_PRESETS.includes(preset) ? preset : 'flowchart';
  const masked = maskIgnoredExtended(src);
  const inFigure = !!enclosingBlock(src, a, ['figure', 'figure*', 'wrapfigure', 'SCfigure'], masked);
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const ls = src.lastIndexOf('\n', a - 1) + 1;
  const indent = /^[ \t]*/.exec(src.slice(ls))[0];
  const body = tikzPresetBody(p);
  let lines;
  if (inFigure) lines = body;
  else lines = ['\\begin{figure}[htbp]', '  \\centering', ...body.map((l) => '  ' + l), '  \\caption{' + TIKZ_CAPTIONS[p] + '}', '  \\label{fig:' + p + '}', '\\end{figure}'];
  const block = lines.map((l) => indent + l).join(eol);
  const ownLine = !src.slice(ls, a).trim();
  let le = src.indexOf('\n', b);
  if (le < 0) le = src.length;
  const restBlank = !src.slice(b, le).trim();
  let s = a, e = b, t;
  if (ownLine && restBlank) {
    // the caret line holds nothing but whitespace (and the selection, if any): take its content
    s = ls + indent.length;
    e = Math.max(b, le);
    t = block.slice(indent.length);
  } else {
    s = a;
    e = b;
    t = eol + block + eol + indent;
    if (b > a) t = src.slice(a, b) + t; // keep selected text, put the diagram after it
  }
  let caret, sel = null;
  if (!inFigure) {
    const ci = t.indexOf('\\caption{') + '\\caption{'.length;
    sel = { a: s + ci, b: s + ci + TIKZ_CAPTIONS[p].length };
    caret = sel.b;
  } else {
    caret = s + t.length;
  }
  return { edit: { s, e, t }, caret, sel, inFigure, preset: p, pkgs: p === 'axes-plot' ? ['tikz', 'pgfplots'] : ['tikz'] };
}

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b };
}

const PRESET_LABELS = {
  flowchart: 'Flowchart (start, process, decision, end)',
  'axes-plot': 'Axes plot (pgfplots)',
  'comm-diagram': 'Commutative diagram (A, B, C, D)',
  tree: 'Tree (root with children)',
};

export function openTikzTemplateModal(app, cur, onInsert) {
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-dlg pop-tikz-template', 'Insert TikZ Diagram Template');
  if (!p) return false;
  const W = Math.min(520, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 64, bottom: 64, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const form = mk('div', 'tikz-tpl-form');
  form.style.display = 'grid';
  form.style.gridTemplateColumns = 'auto 1fr';
  form.style.gap = '8px 12px';
  form.style.alignItems = 'center';
  form.style.padding = '8px 4px';
  const lab = mk('label', '', 'Diagram preset');
  lab.htmlFor = 'tikz-tpl-preset';
  const selEl = mk('select');
  selEl.id = 'tikz-tpl-preset';
  selEl.setAttribute('aria-label', 'Diagram preset');
  for (const k of TIKZ_PRESETS) {
    const o = mk('option', '', PRESET_LABELS[k]);
    o.value = k;
    selEl.append(o);
  }
  selEl.value = 'flowchart';
  form.append(lab, selEl);
  p.append(form);

  const preview = mk('pre', 'tikz-tpl-preview');
  preview.id = 'tikz-tpl-preview';
  preview.style.margin = '4px';
  preview.style.whiteSpace = 'pre';
  preview.style.overflowX = 'auto';
  preview.style.maxHeight = '320px';
  preview.style.fontSize = '12px';
  const refresh = () => { preview.textContent = tikzPresetBody(selEl.value).join('\n'); };
  selEl.addEventListener('change', refresh);
  refresh();
  p.append(preview);

  const foot = mk('div', 'dlg-foot');
  foot.style.display = 'flex';
  foot.style.justifyContent = 'flex-end';
  foot.style.gap = '8px';
  const cancel = mk('button', 'btn ghost sm', 'Cancel');
  cancel.type = 'button';
  const ok = mk('button', 'btn primary sm', 'Insert');
  ok.type = 'button';
  ok.id = 'tikz-tpl-insert';
  const doInsert = () => {
    const preset = selEl.value;
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();
    onInsert(cur, preset);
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

// ---- 2. Toggle Scale Option --------------------------------------------------------------------

const SCALE_CYCLE = [null, '0.8', '1.2', '0.6'];

function normScale(v) {
  const n = parseFloat(v);
  if (!Number.isFinite(n)) return String(v).trim();
  return String(n);
}

function adjust(pos, s, e, tlen) {
  if (pos <= s) return pos;
  if (pos >= e) return pos + tlen - (e - s);
  return s + tlen;
}

export function toggleTikzScaleEdit(src, pos) {
  const masked = maskIgnoredExtended(src);
  const blk = enclosingBlock(src, pos, ['tikzpicture'], masked);
  if (!blk) return { error: 'no-tikz' };
  const steps = SCALE_CYCLE.map((x) => (x == null ? null : normScale(x)));
  if (blk.optS < 0) {
    const t = '[scale=0.8]';
    return { edits: [{ s: blk.beginNameEnd, e: blk.beginNameEnd, t }], caret: adjust(pos, blk.beginNameEnd, blk.beginNameEnd, t.length), from: 'plain', to: '0.8' };
  }
  const opts = splitOptions(blk.opt);
  const idx = opts.findIndex((o) => /^scale\s*=/.test(o));
  const curVal = idx >= 0 ? normScale(opts[idx].replace(/^scale\s*=\s*/, '')) : null;
  let at = steps.indexOf(curVal);
  if (at < 0) at = 0; // an unknown scale goes back to plain
  const nextIdx = (at + 1) % steps.length;
  const next = SCALE_CYCLE[nextIdx];
  const rest = opts.filter((_, i) => i !== idx);
  let newOpts;
  if (next == null) newOpts = rest;
  else if (idx >= 0) newOpts = opts.map((o, i) => (i === idx ? 'scale=' + next : o));
  else newOpts = ['scale=' + next, ...rest];
  let s = blk.optS, e = blk.optE, t;
  if (!newOpts.length) {
    t = '';
    if (s > blk.beginNameEnd && /^[ \t]+$/.test(src.slice(blk.beginNameEnd, s))) s = blk.beginNameEnd;
  } else t = '[' + newOpts.join(', ') + ']';
  const caret = adjust(pos, s, e, t.length);
  return { edits: [{ s, e, t }], caret, from: curVal == null ? 'plain' : curVal, to: next == null ? 'plain' : next };
}

// ---- 3. Audit tikzpicture Blocks ---------------------------------------------------------------

export function scanTikzBlocks(src) {
  const masked = maskIgnoredExtended(src);
  const blocks = scanBlocks(src, ['tikzpicture', 'tikzcd'], masked);
  return blocks.map((b, i) => {
    const body = masked.slice(b.bodyS, b.bodyE);
    const nodes = (body.match(/\\node(?![A-Za-z])/g) || []).length + (body.match(/\bchild\s*\{?\s*node(?![A-Za-z])/g) || []).length;
    const draws = (body.match(/\\(?:draw|path|fill|filldraw|shade)(?![A-Za-z])/g) || []).length;
    const plots = (body.match(/\\addplot(?![A-Za-z])/g) || []).length;
    const arrows = b.name === 'tikzcd' ? (body.match(/\\arrow(?![A-Za-z])/g) || []).length : 0;
    const cells = b.name === 'tikzcd'
      ? body.split(/\\\\/).reduce((n, row) => n + row.split(/(?<!\\)&/).filter((c) => c.replace(/\\arrow\s*(?:\[[^\]]*\])?\s*(?:\{[^{}]*\})?/g, '').trim()).length, 0)
      : 0;
    return {
      index: i + 1, name: b.name, s: b.s, line: lineOf(src, b.s), options: b.opt == null ? '' : b.opt.trim(),
      nodes: b.name === 'tikzcd' ? cells : nodes, draws: b.name === 'tikzcd' ? arrows : draws, plots,
    };
  });
}

async function jumpTo(app, kept, f, p) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  if (app.pop) app.closePop();
  const onPage = app.renderer && app.renderer.blocks && app.renderer.blocks.some((B) => B.f === f && B.e > B.s);
  const srcOn = typeof document !== 'undefined' && document.body.classList.contains('src-on');
  if (f !== app.main && !onPage && app.reveal) {
    await app.reveal(f, p, true);
    return;
  }
  if (srcOn && app.reveal && (app.srcFile || app.main) !== f) {
    await app.reveal(f, p, true);
    return;
  }
  if (app.root) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
}

export function openTikzBlocksAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  const file = f || app.cur || app.main;
  const src = app.src(file);
  if (typeof src !== 'string') return false;
  const blocks = scanTikzBlocks(src);
  if (!blocks.length) { toast(app, 'No tikzpicture or tikzcd blocks found.'); return false; }
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-tikz-blocks', 'TikZ Diagram Blocks');
  if (!p) return false;
  const W = Math.min(560, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summary = mk('div', 'chk-summary', blocks.length + ' TikZ block' + (blocks.length === 1 ? '' : 's') + ' in ' + file);
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);
  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'TikZ blocks');
  p.append(list);
  const rows = [];
  let selIdx = 0;
  blocks.forEach((b) => {
    const row = mk('div', 'chk-row');
    row.setAttribute('role', 'option');
    row.dataset.index = String(b.index);
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    const counts = b.name === 'tikzcd'
      ? b.nodes + ' cell' + (b.nodes === 1 ? '' : 's') + ' · ' + b.draws + ' arrow' + (b.draws === 1 ? '' : 's')
      : b.nodes + ' node' + (b.nodes === 1 ? '' : 's') + ' · ' + b.draws + ' draw' + (b.draws === 1 ? '' : 's') + (b.plots ? ' · ' + b.plots + ' plot' + (b.plots === 1 ? '' : 's') : '');
    main.append(
      mk('div', 'chk-title', '#' + b.index + '  \\begin{' + b.name + '}' + (b.options ? '[' + b.options + ']' : '')),
      mk('div', 'chk-detail', 'line ' + b.line + ' · options: ' + (b.options ? b.options : '(none)') + ' · ' + counts),
    );
    row.append(main);
    const go = () => jumpTo(app, kept, file, b.s);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to ' + b.name + ' block ' + b.index + ' on line ' + b.line);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    rows.push({ el: row, go });
  });
  const syncSel = () => rows.forEach((r, i) => {
    r.el.classList.toggle('on', i === selIdx);
    r.el.setAttribute('aria-selected', i === selIdx ? 'true' : 'false');
    r.el.tabIndex = i === selIdx ? 0 : -1;
  });
  const foot = mk('div', 'chk-foot');
  foot.append(document.createTextNode('Up/Down to select · Enter to jump · Esc to close'));
  p.append(foot);
  p.addEventListener('keydown', (e) => {
    if (!rows.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
      syncSel();
      rows[selIdx].el.focus({ preventScroll: true });
      rows[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      rows[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (rows.length) rows[0].el.focus({ preventScroll: true }); });
  return true;
}
