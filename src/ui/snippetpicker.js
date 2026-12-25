// Quick Academic Snippet & Custom Template Palette (Power-user wave 14):
// - Searchable keyboard popover (Ctrl+Alt+Shift+N) with Built-in Academic Snippets (8 curated
//   LaTeX templates) and Custom User Snippets persisted in localStorage.
// - "Save Selection as Custom Snippet" button inside the palette and standalone Tell Me command.
// - Single atomic Undo step insertion placing the caret cleanly inside the inserted block.
// - Esc closes the popover and restores the exact prior caret/selection.

import { mk } from './dom.js';

export const CUSTOM_SNIPPETS_KEY = 'rikuy.customSnippets.v1';

const CURSOR = '{{CURSOR}}';

export const BUILTIN_SNIPPETS = [
  {
    id: 'booktabs-regression',
    name: 'Booktabs Regression Table',
    category: 'builtin',
    desc: '3-column booktabs regression table with caption, label & table note',
    keywords: 'table regression booktabs toprule midrule bottomrule econometrics columns',
    body: [
      '\\begin{table}[htbp]',
      '  \\centering',
      '  \\caption{' + CURSOR + 'Regression Results}',
      '  \\label{tab:regression}',
      '  \\begin{tabular}{lccc}',
      '    \\toprule',
      '    Variable & (1) OLS & (2) FE & (3) IV \\\\',
      '    \\midrule',
      '    Treatment & 0.142*** & 0.118** & 0.131** \\\\',
      '              & (0.041)  & (0.048) & (0.055) \\\\',
      '    Controls  & No       & Yes     & Yes     \\\\',
      '    \\midrule',
      '    Observations & 1,240 & 1,240 & 1,240 \\\\',
      '    $R^2$        & 0.31  & 0.48  & 0.44  \\\\',
      '    \\bottomrule',
      '  \\end{tabular}',
      '  \\par\\smallskip',
      '  {\\footnotesize\\emph{Notes:} Standard errors in parentheses. * $p<0.10$, ** $p<0.05$, *** $p<0.01$.}',
      '\\end{table}',
    ].join('\n'),
  },
  {
    id: 'subfigure-grid-2x2',
    name: '2\u00d72 Subfigure Grid',
    category: 'builtin',
    desc: 'Figure with 2x2 subfigure/minipage panel layout, caption & label',
    keywords: 'figure subfigure subcaption grid 2x2 panels minipage plot',
    body: [
      '\\begin{figure}[htbp]',
      '  \\centering',
      '  \\begin{minipage}[b]{0.47\\textwidth}',
      '    \\centering',
      '    % \\includegraphics[width=\\linewidth]{panel_a}',
      '    \\subcaption{Panel A: ' + CURSOR + 'Baseline}',
      '    \\label{fig:grid-a}',
      '  \\end{minipage}\\hfill',
      '  \\begin{minipage}[b]{0.47\\textwidth}',
      '    \\centering',
      '    % \\includegraphics[width=\\linewidth]{panel_b}',
      '    \\subcaption{Panel B: Robustness}',
      '    \\label{fig:grid-b}',
      '  \\end{minipage}',
      '  \\par\\medskip',
      '  \\begin{minipage}[b]{0.47\\textwidth}',
      '    \\centering',
      '    % \\includegraphics[width=\\linewidth]{panel_c}',
      '    \\subcaption{Panel C: Heterogeneity}',
      '    \\label{fig:grid-c}',
      '  \\end{minipage}\\hfill',
      '  \\begin{minipage}[b]{0.47\\textwidth}',
      '    \\centering',
      '    % \\includegraphics[width=\\linewidth]{panel_d}',
      '    \\subcaption{Panel D: Placebo}',
      '    \\label{fig:grid-d}',
      '  \\end{minipage}',
      '  \\caption{Four-panel comparison across specifications.}',
      '  \\label{fig:grid}',
      '\\end{figure}',
    ].join('\n'),
  },
  {
    id: 'theorem-proof-pair',
    name: 'Theorem + Proof Pair',
    category: 'builtin',
    desc: 'Theorem environment paired with its proof environment',
    keywords: 'theorem proof lemma proposition math formal',
    body: [
      '\\begin{theorem}\\label{thm:main}',
      '  ' + CURSOR + 'Under Assumptions 1 and 2, the estimator is consistent and asymptotically normal.',
      '\\end{theorem}',
      '',
      '\\begin{proof}',
      '  By the law of large numbers and the continuous mapping theorem, the result follows.',
      '\\end{proof}',
    ].join('\n'),
  },
  {
    id: 'piecewise-cases-eq',
    name: 'Piecewise Cases Equation',
    category: 'builtin',
    desc: 'Numbered display equation with cases environment',
    keywords: 'equation cases piecewise math display function',
    body: [
      '\\begin{equation}\\label{eq:piecewise}',
      '  f(x) = \\begin{cases}',
      '    ' + CURSOR + 'x^2 & \\text{if } x \\ge 0, \\\\',
      '    -x  & \\text{if } x < 0.',
      '  \\end{cases}',
      '\\end{equation}',
    ].join('\n'),
  },
  {
    id: 'algorithm-pseudocode',
    name: 'Algorithm / Pseudocode Block',
    category: 'builtin',
    desc: 'Structured algorithm float with inputs, outputs & iterative steps',
    keywords: 'algorithm algorithmic pseudocode procedure loop cs',
    body: [
      '\\begin{algorithm}[htbp]',
      '  \\caption{' + CURSOR + 'Iterative Estimation Procedure}',
      '  \\label{alg:estimation}',
      '  \\begin{algorithmic}[1]',
      '    \\Require Data $\\{(x_i, y_i)\\}_{i=1}^n$, tolerance $\\varepsilon > 0$',
      '    \\Ensure Parameter estimate $\\hat{\\theta}$',
      '    \\State Initialize $\\theta^{(0)} \\gets 0$, $t \\gets 0$',
      '    \\While{$\\|\\theta^{(t+1)} - \\theta^{(t)}\\| > \\varepsilon$}',
      '      \\State Update $\\theta^{(t+1)} \\gets \\theta^{(t)} - \\eta \\nabla \\mathcal{L}(\\theta^{(t)})$',
      '      \\State $t \\gets t + 1$',
      '    \\EndWhile',
      '    \\State \\Return $\\hat{\\theta} = \\theta^{(t)}$',
      '  \\end{algorithmic}',
      '\\end{algorithm}',
    ].join('\n'),
  },
  {
    id: 'two-column-minipage',
    name: 'Two-Column Side-by-Side Minipage',
    category: 'builtin',
    desc: 'Balanced side-by-side minipage blocks across text width',
    keywords: 'minipage two column side by side layout parallel',
    body: [
      '\\noindent',
      '\\begin{minipage}[t]{0.48\\textwidth}',
      '  ' + CURSOR + 'Left column content.',
      '\\end{minipage}\\hfill',
      '\\begin{minipage}[t]{0.48\\textwidth}',
      '  Right column content.',
      '\\end{minipage}',
    ].join('\n'),
  },
  {
    id: 'matrix-system-eq',
    name: 'Matrix / System of Equations',
    category: 'builtin',
    desc: 'Matrix system with pmatrix and aligned equations',
    keywords: 'matrix pmatrix system linear algebra aligned equation math',
    body: [
      '\\begin{equation}\\label{eq:system}',
      '  \\begin{aligned}',
      '    \\begin{pmatrix}',
      '      ' + CURSOR + 'a & b \\\\',
      '      c & d',
      '    \\end{pmatrix}',
      '    \\begin{pmatrix}',
      '      x \\\\',
      '      y',
      '    \\end{pmatrix}',
      '    = \\begin{pmatrix}',
      '      e \\\\',
      '      f',
      '    \\end{pmatrix}',
      '  \\end{aligned}',
      '\\end{equation}',
    ].join('\n'),
  },
  {
    id: 'abstract-keywords',
    name: 'Structured Abstract + Keywords Block',
    category: 'builtin',
    desc: 'Abstract environment followed by JEL/Keywords line',
    keywords: 'abstract keywords jel summary paper frontmatter',
    body: [
      '\\begin{abstract}',
      '  ' + CURSOR + 'We study the causal impact of ... and show that ...',
      '\\end{abstract}',
      '',
      '\\noindent\\textbf{Keywords:} causal inference, empirical methods, policy evaluation.',
    ].join('\n'),
  },
];

export function loadCustomSnippets() {
  try {
    const raw = localStorage.getItem(CUSTOM_SNIPPETS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string' && typeof s.body === 'string');
  } catch {
    return [];
  }
}

export function saveCustomSnippets(list) {
  try {
    if (!list || !list.length) localStorage.removeItem(CUSTOM_SNIPPETS_KEY);
    else localStorage.setItem(CUSTOM_SNIPPETS_KEY, JSON.stringify(list));
  } catch { /* storage unavailable */ }
}

export function addCustomSnippet(name, body, desc = '') {
  const cleanName = String(name || '').trim();
  const cleanBody = String(body || '');
  if (!cleanName || !cleanBody.trim()) return null;
  const list = loadCustomSnippets();
  const item = {
    id: 'custom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
    name: cleanName,
    category: 'custom',
    desc: String(desc || '').trim() || 'Custom user snippet',
    keywords: 'custom user template',
    body: cleanBody,
  };
  list.unshift(item);
  saveCustomSnippets(list);
  return item;
}

export function deleteCustomSnippet(id) {
  const list = loadCustomSnippets();
  const next = list.filter((s) => s.id !== id);
  if (next.length === list.length) return false;
  saveCustomSnippets(next);
  return true;
}

function getSelectedLatex(app) {
  // Check CodeMirror focus first
  if (app.cm && app.cm.hasFocus && app.cm.hasFocus()) {
    const sel = app.cm.getSelection();
    if (sel) return sel;
  }
  const c = app.caretNow && app.caretNow();
  if (c && !c.ghost && c.f != null && !c.collapsed && c.b > c.a) {
    const s = app.src(c.f) || '';
    return s.slice(c.a, c.b);
  }
  return '';
}

function resolveInsertTarget(app, kept, inSrc) {
  if (inSrc && app.cm) {
    return { mode: 'cm' };
  }
  const f = (kept && kept.f && app.files.get(kept.f) != null) ? kept.f : app.main;
  const src = app.src(f) || '';
  if (kept && kept.selA != null && kept.selB != null) {
    const a = Math.max(0, Math.min(kept.selA, src.length));
    const b = Math.max(a, Math.min(kept.selB, src.length));
    return { mode: 'page', f, s: a, e: b, src };
  }
  if (kept && kept.p != null) {
    const p = Math.max(0, Math.min(kept.p, src.length));
    return { mode: 'page', f, s: p, e: p, src };
  }
  // Fallback: before \end{document} or end of main file
  const endDoc = src.lastIndexOf('\\end{document}');
  const p = endDoc >= 0 ? endDoc : src.length;
  return { mode: 'page', f, s: p, e: p, src };
}

export function insertSnippetTemplate(app, snippet, target) {
  if (!app || !snippet) return false;
  const rawBody = String(snippet.body || '');
  const markerIdx = rawBody.indexOf(CURSOR);
  const cleanBody = markerIdx >= 0 ? rawBody.replace(CURSOR, '') : rawBody;
  const relCaret = markerIdx >= 0 ? markerIdx : cleanBody.length;

  if (target && target.mode === 'cm' && app.cm) {
    const doc = app.cm.getDoc();
    const from = doc.getCursor('from');
    const to = doc.getCursor('to');
    const startIdx = doc.indexFromPos(from);
    doc.replaceRange(cleanBody, from, to, 'snippet');
    const nextPos = doc.posFromIndex(startIdx + relCaret);
    doc.setCursor(nextPos);
    app.cm.focus();
    if (app.toast) app.toast('Inserted snippet: ' + snippet.name);
    return true;
  }

  const tgt = target && target.mode === 'page'
    ? target
    : resolveInsertTarget(app, null, false);
  const { f, s, e, src } = tgt;
  const isBlock = cleanBody.includes('\n');
  let prefix = '';
  let suffix = '';
  if (isBlock) {
    const before = src.slice(0, s);
    const after = src.slice(e);
    if (before.length && !before.endsWith('\n\n')) {
      prefix = before.endsWith('\n') ? '\n' : '\n\n';
    }
    if (after.length && !after.startsWith('\n\n')) {
      suffix = after.startsWith('\n') ? '\n' : '\n\n';
    }
  }
  const text = prefix + cleanBody + suffix;
  const caretPos = s + prefix.length + relCaret;

  app.closeGroup();
  app.commit([{ f, s, e, t: text }], { f, p: caretPos, bias: 1 }, 'snippet');
  app.closeGroup();
  app.root.focus({ preventScroll: true });
  if (app.scrollToCaret) app.scrollToCaret();
  if (app.toast) app.toast('Inserted snippet: ' + snippet.name);
  return true;
}

export function openSnippetPalette(app, opts = {}) {
  const inSrc = !!(app.cm && app.cm.hasFocus && app.cm.hasFocus());
  const c = app.caretNow && app.caretNow();
  const kept = c && !c.ghost && c.f != null
    ? (c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b })
    : null;
  const initialSelection = getSelectedLatex(app);
  const target = resolveInsertTarget(app, kept, inSrc);

  const p = app.makePop(null, 'pop-snip', 'Academic Snippet Palette');
  if (!p) return false;
  if (app.pop) {
    const w = Math.min(560, (typeof innerWidth !== 'undefined' ? innerWidth : 1024) - 24);
    const l = Math.max(12, Math.round(((typeof innerWidth !== 'undefined' ? innerWidth : 1024) - w) / 2));
    app.pop.rect = { left: l, top: 88, right: l + w, bottom: 108 };
    app.pop.returnCaret = kept;
  }
  if (!p) return false;

  const restoreFocus = () => {
    if (inSrc && app.cm) {
      app.cm.focus();
    } else if (kept && app.files.get(kept.f) != null) {
      app.root.focus({ preventScroll: true });
      app.restoreCaret(kept, true);
      if (app.scrollToCaret) app.scrollToCaret();
    } else {
      app.root.focus({ preventScroll: true });
    }
  };

  // Top bar: search + Save Selection button
  const topRow = mk('div', 'snip-top');
  const inp = mk('input', 'snip-q');
  inp.type = 'search';
  inp.placeholder = 'Search snippets (e.g. regression, theorem, subfigure, matrix)…';
  inp.setAttribute('aria-label', 'Filter academic snippets');

  const saveToggleBtn = mk('button', 'btn snip-save-btn', 'Save Selection as Custom Snippet');
  saveToggleBtn.type = 'button';
  topRow.append(inp, saveToggleBtn);

  // Category filter pills
  const tabs = mk('div', 'snip-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Snippet categories');
  let activeCat = 'all';

  const makeTab = (id, label) => {
    const b = mk('button', 'snip-pill' + (id === activeCat ? ' on' : ''), label);
    b.type = 'button';
    b.dataset.cat = id;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', id === activeCat ? 'true' : 'false');
    b.addEventListener('click', () => {
      activeCat = id;
      for (const el of tabs.querySelectorAll('.snip-pill')) {
        const on = el.dataset.cat === activeCat;
        el.classList.toggle('on', on);
        el.setAttribute('aria-selected', on ? 'true' : 'false');
      }
      idx = 0;
      draw();
      inp.focus();
    });
    return b;
  };
  const tabAll = makeTab('all', 'All');
  const tabBuiltin = makeTab('builtin', 'Built-in');
  const tabCustom = makeTab('custom', 'Custom');
  tabs.append(tabAll, tabBuiltin, tabCustom);

  // Inline "Save Selection as Custom Snippet" form (hidden by default unless opts.saveMode)
  const form = mk('div', 'snip-form');
  form.hidden = !opts.saveMode;
  const formTitle = mk('div', 'snip-form-h', 'Save Custom Snippet');
  const nameInput = mk('input', 'snip-in');
  nameInput.type = 'text';
  nameInput.placeholder = 'Snippet name (e.g. My Regression Table)';
  nameInput.setAttribute('aria-label', 'Custom snippet name');
  const bodyArea = mk('textarea', 'snip-ta');
  bodyArea.rows = 4;
  bodyArea.placeholder = 'LaTeX template body… (optional {{CURSOR}} marks caret placement)';
  bodyArea.setAttribute('aria-label', 'Custom snippet LaTeX body');
  bodyArea.value = initialSelection;
  const formErr = mk('div', 'snip-err');
  formErr.hidden = true;
  const formActions = mk('div', 'snip-form-act');
  const cancelSaveBtn = mk('button', 'btn', 'Cancel');
  cancelSaveBtn.type = 'button';
  const confirmSaveBtn = mk('button', 'btn pri', 'Save Snippet');
  confirmSaveBtn.type = 'button';
  formActions.append(cancelSaveBtn, confirmSaveBtn);
  form.append(formTitle, nameInput, bodyArea, formErr, formActions);

  // List container
  const listEl = mk('div', 'snip-list');
  listEl.setAttribute('role', 'listbox');
  listEl.setAttribute('aria-label', 'Snippets');

  // Preview pane
  const previewEl = mk('pre', 'snip-prev');
  previewEl.setAttribute('aria-label', 'Snippet LaTeX preview');

  const foot = mk('div', 'snip-foot', 'Enter inserts snippet \u00b7 \u2191/\u2193 navigate \u00b7 Esc closes');

  p.append(topRow, tabs, form, listEl, previewEl, foot);

  let items = [];
  let idx = 0;

  const allSnippets = () => {
    const custom = loadCustomSnippets();
    return [...custom, ...BUILTIN_SNIPPETS];
  };

  const updateTabCounts = () => {
    const custom = loadCustomSnippets();
    tabAll.textContent = 'All (' + (BUILTIN_SNIPPETS.length + custom.length) + ')';
    tabBuiltin.textContent = 'Built-in (' + BUILTIN_SNIPPETS.length + ')';
    tabCustom.textContent = 'Custom (' + custom.length + ')';
  };

  const updatePreview = () => {
    const cur = items[idx];
    if (!cur) {
      previewEl.textContent = '';
      previewEl.hidden = true;
      return;
    }
    previewEl.hidden = false;
    previewEl.textContent = cur.body.replace(CURSOR, '|');
  };

  const paintSelection = () => {
    const rows = listEl.querySelectorAll('.snip-row');
    rows.forEach((row, i) => {
      const on = i === idx;
      row.classList.toggle('on', on);
      row.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) row.scrollIntoView({ block: 'nearest' });
    });
    updatePreview();
  };

  const choose = (snippet) => {
    if (!snippet) return;
    if (app.pop) app.pop.returnCaret = null;
    app.closePop(true);
    insertSnippetTemplate(app, snippet, target);
  };

  const draw = () => {
    updateTabCounts();
    const q = inp.value.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const pool = allSnippets().filter((s) => activeCat === 'all' || s.category === activeCat);
    items = pool.filter((s) => {
      if (!tokens.length) return true;
      const hay = (s.name + ' ' + (s.desc || '') + ' ' + (s.keywords || '') + ' ' + s.category).toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
    if (idx >= items.length) idx = Math.max(0, items.length - 1);
    listEl.replaceChildren();
    if (!items.length) {
      const msg = activeCat === 'custom'
        ? 'No custom snippets yet. Click "Save Selection as Custom Snippet" to create one.'
        : 'No snippets match "' + inp.value.trim() + '".';
      listEl.append(mk('div', 'snip-empty', msg));
      updatePreview();
      return;
    }
    items.forEach((s, i) => {
      const row = mk('div', 'snip-row' + (i === idx ? ' on' : ''));
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', i === idx ? 'true' : 'false');
      row.dataset.id = s.id;

      const main = mk('button', 'snip-item');
      main.type = 'button';
      const head = mk('div', 'snip-item-h');
      head.append(mk('span', 'snip-name', s.name));
      // A badge marks the exception only: a custom snippet. Built-in is the default.
      if (s.category === 'custom') head.append(mk('span', 'snip-badge snip-badge-custom', 'Custom'));
      const desc = mk('div', 'snip-desc', s.desc || '');
      main.append(head, desc);
      main.addEventListener('click', () => choose(s));
      main.addEventListener('mouseenter', () => { idx = i; paintSelection(); });
      row.append(main);

      if (s.category === 'custom') {
        const del = mk('button', 'snip-del', '\u00d7');
        del.type = 'button';
        del.title = 'Delete custom snippet';
        del.setAttribute('aria-label', 'Delete custom snippet ' + s.name);
        del.addEventListener('click', (e) => {
          e.stopPropagation();
          deleteCustomSnippet(s.id);
          if (app.toast) app.toast('Deleted custom snippet: ' + s.name);
          draw();
        });
        row.append(del);
      }

      listEl.append(row);
    });
    updatePreview();
  };

  const openSaveForm = () => {
    form.hidden = false;
    formErr.hidden = true;
    if (!bodyArea.value.trim() && initialSelection) bodyArea.value = initialSelection;
    nameInput.focus();
  };

  const closeSaveForm = () => {
    form.hidden = true;
    formErr.hidden = true;
    inp.focus();
  };

  saveToggleBtn.addEventListener('click', () => {
    if (form.hidden) openSaveForm();
    else closeSaveForm();
  });

  cancelSaveBtn.addEventListener('click', closeSaveForm);

  const commitCustomSave = () => {
    const nm = nameInput.value.trim();
    const bd = bodyArea.value;
    if (!nm) {
      formErr.textContent = 'Please enter a snippet name.';
      formErr.hidden = false;
      nameInput.focus();
      return;
    }
    if (!bd.trim()) {
      formErr.textContent = 'Snippet LaTeX body cannot be empty.';
      formErr.hidden = false;
      bodyArea.focus();
      return;
    }
    const created = addCustomSnippet(nm, bd);
    if (!created) return;
    nameInput.value = '';
    bodyArea.value = '';
    form.hidden = true;
    formErr.hidden = true;
    activeCat = 'all';
    for (const el of tabs.querySelectorAll('.snip-pill')) {
      const on = el.dataset.cat === 'all';
      el.classList.toggle('on', on);
      el.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    idx = 0;
    draw();
    if (app.toast) app.toast('Saved custom snippet: ' + created.name);
    inp.focus();
  };

  confirmSaveBtn.addEventListener('click', commitCustomSave);
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); commitCustomSave(); }
  });

  inp.addEventListener('input', () => { idx = 0; draw(); });

  p.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (!form.hidden && !opts.saveMode) {
        closeSaveForm();
        return;
      }
      app.closePop(true);
      restoreFocus();
      return;
    }
    if (!form.hidden) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length) { idx = (idx + 1) % items.length; paintSelection(); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length) { idx = (idx - 1 + items.length) % items.length; paintSelection(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (items[idx]) choose(items[idx]);
    }
  });

  draw();
  app.positionPop();
  if (opts.saveMode) {
    nameInput.focus();
  } else {
    inp.focus();
  }
  return true;
}
