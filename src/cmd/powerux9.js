// Power-user wave 9:
// 1. Searchable LaTeX Symbol & Operator Palette (Ctrl+Alt+S)
// 2. Next / Previous Comment or TODO Navigation (Ctrl+Alt+] / Ctrl+Alt+[)
// 3. Copy Clean Plain Text (Ctrl+Alt+Shift+T, context menu), Quick Compile PDF (Ctrl+Alt+B),
//    and Jump to First Build Error in Source (Ctrl+Alt+E).

import { register, onInstall, command } from '../commands.js';
import { matches, boundChords, macUA } from '../keys.js';
import { openSymbolPicker } from '../ui/symbolpicker.js';

const always = () => true;

// ---- Pure helper: strip LaTeX markup to clean readable plain text -------------------------------
const MATH_MAP = [
  ['\\\\alpha', 'α'], ['\\\\beta', 'β'], ['\\\\gamma', 'γ'], ['\\\\delta', 'δ'],
  ['\\\\varepsilon', 'ε'], ['\\\\epsilon', 'ε'], ['\\\\theta', 'θ'], ['\\\\lambda', 'λ'],
  ['\\\\mu', 'μ'], ['\\\\pi', 'π'], ['\\\\rho', 'ρ'], ['\\\\sigma', 'σ'],
  ['\\\\tau', 'τ'], ['\\\\phi', 'φ'], ['\\\\varphi', 'φ'], ['\\\\omega', 'ω'],
  ['\\\\Delta', 'Δ'], ['\\\\Sigma', 'Σ'], ['\\\\Omega', 'Ω'], ['\\\\Gamma', 'Γ'],
  ['\\\\infty', '∞'], ['\\\\times', '×'], ['\\\\cdot', '·'], ['\\\\pm', '±'],
  ['\\\\leq', '≤'], ['\\\\le', '≤'], ['\\\\geq', '≥'], ['\\\\ge', '≥'],
  ['\\\\neq', '≠'], ['\\\\ne', '≠'], ['\\\\approx', '≈'], ['\\\\equiv', '≡'],
  ['\\\\sim', '∼'], ['\\\\in', '∈'], ['\\\\notin', '∉'], ['\\\\subset', '⊂'],
  ['\\\\subseteq', '⊆'], ['\\\\cup', '∪'], ['\\\\cap', '∩'], ['\\\\forall', '∀'],
  ['\\\\exists', '∃'], ['\\\\implies', '⇒'], ['\\\\iff', '⇔'], ['\\\\to', '→'],
  ['\\\\rightarrow', '→'], ['\\\\leftarrow', '←'], ['\\\\partial', '∂'], ['\\\\nabla', '∇'],
  ['\\\\ldots', '…'], ['\\\\dots', '…'], ['\\\\cdots', '⋯'], ['\\\\mathbb\\{R\\}', 'ℝ'],
  ['\\\\mathbb\\{E\\}', '𝔼'], ['\\\\mathbb\\{P\\}', 'ℙ'], ['\\\\mathbb\\{N\\}', 'ℕ'],
  ['\\\\mathbb\\{Z\\}', 'ℤ'],
];

function stripCommentLines(s) {
  return s.split(/\r?\n/).map((line) => {
    let out = '';
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '%' && (i === 0 || line[i - 1] !== '\\')) break;
      out += line[i];
    }
    return out;
  }).join('\n');
}

function unwrapCommand(s, names) {
  const re = new RegExp('\\\\(?:' + names.join('|') + ')\\*?(?:\\[[^\\]]*\\])?\\{', 'g');
  let cur = s;
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    let out = '', i = 0;
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(cur))) {
      out += cur.slice(i, m.index);
      let j = m.index + m[0].length, depth = 1;
      while (j < cur.length && depth > 0) {
        if (cur[j] === '\\' && j + 1 < cur.length) { j += 2; continue; }
        if (cur[j] === '{') depth++;
        else if (cur[j] === '}') depth--;
        j++;
      }
      out += cur.slice(m.index + m[0].length, Math.max(m.index + m[0].length, j - 1));
      i = j;
      re.lastIndex = j;
      changed = true;
    }
    out += cur.slice(i);
    cur = out;
    if (!changed) break;
  }
  return cur;
}

function removeCommandWithArgs(s, names) {
  const re = new RegExp('\\\\(?:' + names.join('|') + ')\\*?(?:\\[[^\\]]*\\])?\\{', 'g');
  let out = '', i = 0, m;
  while ((m = re.exec(s))) {
    out += s.slice(i, m.index);
    let j = m.index + m[0].length, depth = 1;
    while (j < s.length && depth > 0) {
      if (s[j] === '\\' && j + 1 < s.length) { j += 2; continue; }
      if (s[j] === '{') depth++;
      else if (s[j] === '}') depth--;
      j++;
    }
    i = j;
    re.lastIndex = j;
  }
  return out + s.slice(i);
}

export function stripLatexToPlainText(tex) {
  let s = String(tex || '');
  // If full document, take only the body between \begin{document} and \end{document}
  const bd = s.indexOf('\\begin{document}');
  if (bd >= 0) {
    s = s.slice(bd + '\\begin{document}'.length);
    const ed = s.lastIndexOf('\\end{document}');
    if (ed >= 0) s = s.slice(0, ed);
  }

  // Strip TeX comments (keeping escaped \%)
  s = stripCommentLines(s);

  // Drop non-prose commands and their arguments
  s = removeCommandWithArgs(s, [
    'label', 'ref', 'eqref', 'pageref', 'autoref', 'cref', 'Cref',
    'cite', 'citep', 'citet', 'autocite', 'parencite', 'textcite', 'nocite',
    'todo', 'bibliography', 'bibliographystyle', 'usepackage', 'documentclass',
    'newcommand', 'renewcommand', 'DeclareMathOperator', 'vspace', 'hspace',
    'includegraphics', 'input', 'include',
  ]);

  // \href{url}{text} -> text
  s = s.replace(/\\href\{[^}]*\}\{([^}]*)\}/g, '$1');
  // \frac{a}{b} -> (a)/(b)
  s = s.replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)');
  // \sqrt{x} -> √(x)
  s = s.replace(/\\sqrt(?:\[[^\]]*\])?\{([^{}]*)\}/g, '√($1)');

  // Unwrap formatting, headings, and prose wrappers
  s = unwrapCommand(s, [
    'textbf', 'textit', 'emph', 'underline', 'texttt', 'textsc', 'textrm', 'textsf',
    'text', 'mathrm', 'mathbf', 'mathit', 'mathcal', 'operatorname',
    'section', 'subsection', 'subsubsection', 'paragraph', 'subparagraph',
    'chapter', 'part', 'title', 'author', 'caption', 'footnote', 'url', 'enquote',
  ]);

  // Convert \item to bullet prefix and strip \begin{...}/\end{...}
  s = s.replace(/\\item(?:\[([^\]]*)\])?\s*/g, (_, opt) => (opt ? opt + ' ' : '- '));
  s = s.replace(/\\(?:begin|end)\{[^}]*\}(?:\[[^\]]*\])?/g, '');

  // Replace common math symbols with readable Unicode
  for (const [pat, rep] of MATH_MAP) {
    s = s.replace(new RegExp(pat + '(?![A-Za-z])', 'g'), rep);
  }

  // Strip math delimiters ($...$, $$...$$, \(...\), \[...\])
  s = s.replace(/\$\$([\s\S]*?)\$\$/g, '$1');
  s = s.replace(/\\\[([\s\S]*?)\\\]/g, '$1');
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, '$1');
  s = s.replace(/(?<!\\)\$([^$]+)(?<!\\)\$/g, '$1');

  // Escaped characters & TeX punctuation
  s = s.replace(/\\\\(?:\[[^\]]*\])?/g, '\n');
  s = s.replace(/\\([%&$#_{}])/g, '$1');
  s = s.replace(/---/g, '—').replace(/--/g, '–');
  s = s.replace(/``/g, '“').replace(/''/g, '”');
  s = s.replace(/~/g, ' ');

  // Strip any remaining unknown LaTeX commands and stray braces
  s = s.replace(/\\[A-Za-z@]+\*?/g, '');
  s = s.replace(/[{}]/g, '');

  // Normalize whitespace
  s = s.replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n');
  s = s.replace(/[ \t]{2,}/g, ' ');
  s = s.replace(/ +([.,;:!?])/g, '$1');
  s = s.replace(/\n{3,}/g, '\n\n');
  return s.trim();
}

// ---- Collect review comments, \todo{...}, % TODO, and % FIXME markers --------------------------
export function collectCommentsAndTodos(app) {
  const items = [];
  const seen = new Set();
  const add = (item) => {
    const key = item.f + ':' + item.pos + ':' + item.kind;
    if (seen.has(key)) return;
    seen.add(key);
    items.push(item);
  };

  // 1. Rikuy review comments (from src/cmd/review.js / src/share.js)
  const commentLines = new Set();
  const reviewComments = app.allComments ? app.allComments() : [];
  for (const t of reviewComments) {
    commentLines.add(t.f + ':' + t.s);
    add({
      f: t.f,
      pos: typeof t.as === 'number' ? t.as : t.s,
      srcPos: t.s,
      end: typeof t.ae === 'number' ? t.ae : t.e,
      kind: 'comment',
      tag: 'Comment',
      preview: String(t.body || '').trim(),
      comment: t,
    });
  }

  // 2. Scan all .tex files for \todo{...} and % TODO / % FIXME markers
  const files = app.files ? [...app.files.entries()] : [];
  for (const [f, text] of files) {
    if (!/\.tex$/i.test(f) || typeof text !== 'string') continue;

    // \todo[opt]{body}
    const todoRe = /\\todo(?:\[[^\]]*\])?\{([^}]*)\}/g;
    let m;
    while ((m = todoRe.exec(text))) {
      // Skip if inside a % comment earlier on the same line
      const lineStart = text.lastIndexOf('\n', m.index) + 1;
      const before = text.slice(lineStart, m.index);
      if (/(^|[^\\])%/.test(before)) continue;
      add({
        f,
        pos: m.index,
        srcPos: m.index,
        end: m.index + m[0].length,
        kind: 'todo',
        tag: 'TODO',
        preview: m[1].trim() || '\\todo',
      });
    }

    // % TODO / % FIXME comment markers
    let offset = 0;
    const lines = text.split('\n');
    for (const line of lines) {
      if (!commentLines.has(f + ':' + offset)) {
        // Find first unescaped %
        let pct = -1;
        for (let i = 0; i < line.length; i++) {
          if (line[i] === '%' && (i === 0 || line[i - 1] !== '\\')) { pct = i; break; }
        }
        if (pct >= 0) {
          const body = line.slice(pct + 1);
          const tm = /\b(TODO|FIXME)\b[:\s-]*(.*)/i.exec(body);
          if (tm) {
            const tag = tm[1].toUpperCase();
            add({
              f,
              pos: offset + pct,
              srcPos: offset + pct,
              end: offset + line.length,
              kind: 'todo',
              tag,
              preview: (tm[2] || '').trim() || tag,
            });
          }
        }
      }
      offset += line.length + 1;
    }
  }

  // Sort: main file first, then alphabetical by file, then by source position
  items.sort((a, b) => {
    if (a.f !== b.f) {
      if (a.f === app.main) return -1;
      if (b.f === app.main) return 1;
      return a.f.localeCompare(b.f);
    }
    return a.pos - b.pos;
  });

  return items;
}

function lineToOffset(text, lineNum) {
  if (!text || !lineNum || lineNum <= 1) return 0;
  let line = 1;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\n') {
      line++;
      if (line === lineNum) return i + 1;
    }
  }
  return text.length;
}

async function writeClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) { /* fall back to execCommand */ }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand && document.execCommand('copy');
    document.body.removeChild(ta);
    return !!ok;
  } catch (e) {
    return false;
  }
}

// ---- Command registration -----------------------------------------------------------------------
register(
  {
    id: 'symbol-palette',
    name: 'Insert Symbol / Math Operator',
    title: 'Searchable LaTeX symbol and operator palette with recents (Ctrl+Alt+S)',
    synonyms: ['Symbol palette', 'Math symbol', 'Greek letter', 'LaTeX symbol', 'Operator palette', 'Insert symbol', 'Insert math symbol'],
    keys: ['Ctrl+Alt+S'],
    keyScope: 'app',
    dialog: true,
    when: always,
    run: (app) => openSymbolPicker(app),
  },
  {
    id: 'next-comment-todo',
    name: 'Next Comment or TODO',
    title: 'Jump to the next review comment, \\todo, % TODO, or % FIXME marker (Ctrl+Alt+])',
    synonyms: ['Next TODO', 'Next FIXME', 'Next comment', 'Jump to TODO', 'Cycle TODOs'],
    keys: ['Ctrl+Alt+]'],
    keyScope: 'app',
    when: always,
    run: (app) => app.jumpCommentOrTodo(1),
  },
  {
    id: 'prev-comment-todo',
    name: 'Previous Comment or TODO',
    title: 'Jump to the previous review comment, \\todo, % TODO, or % FIXME marker (Ctrl+Alt+[)',
    synonyms: ['Previous TODO', 'Previous FIXME', 'Previous comment', 'Prev TODO'],
    keys: ['Ctrl+Alt+['],
    keyScope: 'app',
    when: always,
    run: (app) => app.jumpCommentOrTodo(-1),
  },
  {
    id: 'copy-plain-text',
    name: 'Copy Clean Plain Text',
    menuName: 'Copy Clean Plain Text',
    title: 'Copy selection (or current paragraph / document) stripped of LaTeX markup as clean plain text (Ctrl+Alt+Shift+T)',
    synonyms: ['Copy plain text', 'Plain text copy', 'Strip LaTeX', 'Copy without LaTeX', 'Copy abstract text'],
    keys: ['Ctrl+Alt+Shift+T'],
    keyScope: 'app',
    menu: { text: 85 },
    when: always,
    run: (app) => app.copyCleanPlainText(),
  },
  {
    id: 'quick-compile-pdf',
    name: 'Quick Compile PDF',
    title: 'Compile the project to PDF and show the PDF pane (Ctrl+Alt+B)',
    synonyms: ['Compile PDF', 'Build PDF', 'Recompile PDF', 'Typeset PDF', 'Run pdflatex'],
    keys: ['Ctrl+Alt+B'],
    keyScope: 'app',
    when: always,
    run: (app) => app.quickCompilePdf(),
  },
  {
    id: 'jump-first-error',
    name: 'Jump to First Build Error in Source',
    title: 'Open the LaTeX source pane at the first build error or problem line (Ctrl+Alt+E)',
    synonyms: ['First error', 'Build error', 'Compile error', 'Error line', 'Jump to error', 'Go to error in source'],
    keys: ['Ctrl+Alt+E'],
    keyScope: 'app',
    when: always,
    run: (app) => app.jumpFirstBuildError(),
  },
);

// Allow Ctrl+Alt+S (symbol-palette) to open even while focus is inside an equation popover
onInstall((app) => {
  if (app._powerux9Installed) return;
  app._powerux9Installed = true;
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || app.composing || !(app.eqPop && app.eqPop())) return;
    const c = command('symbol-palette');
    if (!c) return;
    const mac = macUA();
    const chords = boundChords(c, mac);
    if (!chords.some((ch) => matches(ch, e, mac))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openSymbolPicker(app);
  }, true);
});

export const methods = {
  jumpCommentOrTodo(dir = 1) {
    const items = collectCommentsAndTodos(this);
    if (!items.length) {
      this._todoNavIdx = -1;
      this.toast('No comments or TODOs in document');
      return false;
    }

    const c = this.caretNow ? this.caretNow() : null;
    const here = c && !c.ghost && c.f != null ? { f: c.f, p: c.collapsed ? c.a : c.a } : null;
    let idx = -1;

    // If we just navigated via jumpCommentOrTodo and the caret hasn't moved elsewhere, step cleanly
    const last = this._todoNavState;
    const stayed = last && last.total === items.length && here && last.landF === here.f && Math.abs(last.landP - here.p) <= 2;
    if (stayed) {
      idx = (last.idx + dir + items.length) % items.length;
    } else if (here) {
      const ord = (f, p) => [f === this.main ? '' : f, p];
      const cmp = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]);
      const me = ord(here.f, here.p);
      if (dir > 0) {
        idx = items.findIndex((x) => cmp(ord(x.f, x.pos), me) > 0 && !(x.f === here.f && x.pos <= here.p && here.p <= x.end));
        if (idx < 0) idx = 0;
      } else {
        for (let i = items.length - 1; i >= 0; i--) {
          const x = items[i];
          if (cmp(ord(x.f, x.pos), me) < 0 && !(x.f === here.f && x.pos <= here.p && here.p <= x.end)) { idx = i; break; }
        }
        if (idx < 0) idx = items.length - 1;
      }
    } else {
      idx = dir > 0 ? 0 : items.length - 1;
    }

    const item = items[idx];
    this._todoNavIdx = idx;

    // Record jump history before moving
    if (this.jumpHistory && typeof this.jumpHistory.record === 'function') {
      this.jumpHistory.record();
    }

    // Choose a visible caret landing position on the page for comments/TODOs
    let landP = item.pos;
    if (item.kind === 'todo' && this.renderer && Array.isArray(this.renderer.blocks)) {
      const blocks = this.renderer.blocks.filter((B) => B.f === item.f && B.e > B.s);
      const covering = blocks.find((B) => B.s <= item.pos && item.pos < B.e);
      if (!covering) {
        const after = blocks.find((B) => B.s >= item.pos);
        const before = [...blocks].reverse().find((B) => B.e <= item.pos);
        const pick = after || before;
        if (pick) landP = pick.s;
      }
    }

    this.goTo(item.f, landP);
    if (this.restoreCaret) this.restoreCaret({ f: item.f, p: landP, bias: 1 }, true);
    if (item.comment && this.flashComment) this.flashComment(item.comment);
    if (document.body.classList.contains('src-on') && this.reveal) {
      this.reveal(item.f, item.srcPos, false);
    }

    const afterCaret = this.caretNow ? this.caretNow() : null;
    this._todoNavState = {
      idx,
      total: items.length,
      landF: afterCaret && !afterCaret.ghost ? afterCaret.f : item.f,
      landP: afterCaret && !afterCaret.ghost ? afterCaret.a : landP,
    };

    const snippet = item.preview ? ': ' + item.preview.slice(0, 60) + (item.preview.length > 60 ? '…' : '') : '';
    const msg = item.tag + ' ' + (idx + 1) + ' of ' + items.length + snippet;
    this.toast(msg, 3500);
    return true;
  },

  async copyCleanPlainText() {
    let raw = '';
    let scope = 'document';
    const c = this.caretNow ? this.caretNow() : null;
    if (c && !c.ghost && !c.collapsed) {
      if (c.crossFile) {
        const sel = getSelection();
        raw = sel ? sel.toString() : '';
      } else {
        raw = (this.src(c.f) || '').slice(c.a, c.b);
      }
      scope = 'selection';
    } else if (c && !c.ghost && c.f != null) {
      const full = this.src(c.f) || '';
      // Extract current paragraph bounded by blank lines or \begin/\end{document}
      let start = full.lastIndexOf('\n\n', Math.max(0, c.a - 1));
      start = start < 0 ? 0 : start + 2;
      let end = full.indexOf('\n\n', c.a);
      end = end < 0 ? full.length : end;
      const para = full.slice(start, end);
      const cleanedPara = stripLatexToPlainText(para);
      if (cleanedPara) {
        raw = para;
        scope = 'paragraph';
      } else {
        raw = full;
        scope = 'document';
      }
    } else {
      raw = this.src(this.main) || '';
      scope = 'document';
    }

    const clean = stripLatexToPlainText(raw);
    if (!clean) {
      this._lastPlainTextCopy = '';
      this.toast('Nothing to copy as plain text.');
      return false;
    }

    this._lastPlainTextCopy = clean;
    const copied = await writeClipboard(clean);
    const label = scope === 'selection' ? 'selection' : scope === 'paragraph' ? 'paragraph' : 'document';
    this.toast(
      copied
        ? 'Copied clean plain text (' + label + ', ' + clean.length + ' chars).'
        : 'Prepared clean plain text (' + label + ', ' + clean.length + ' chars); clipboard unavailable.',
      3500
    );
    return true;
  },

  quickCompilePdf() {
    if (this.compiling) {
      this.toast('PDF compile already in progress.');
      return true;
    }
    if (!document.body.classList.contains('pdf-on') && this.togglePdf) {
      this.togglePdf(true, true);
    }
    if (this.pdfPane) this.pdfPane();
    this.toast('Compiling PDF…', 2500);
    if (this.compilePdf) this.compilePdf({ clean: false });
    return true;
  },

  async jumpFirstBuildError() {
    const probs = this.computeProblems ? this.computeProblems() : (this.problems || []);
    this.problems = probs;
    if (!probs.length) {
      this.toast('No build errors or problems found.');
      return false;
    }
    const target = probs.find((x) => x.sev === 'error') || probs.find((x) => x.sev === 'warn') || probs[0];
    const f = target.f || this.main;
    const text = this.src(f) || '';
    const p = typeof target.p === 'number'
      ? Math.max(0, Math.min(target.p, text.length))
      : lineToOffset(text, target.line);

    if (this.jumpHistory && typeof this.jumpHistory.record === 'function') {
      this.jumpHistory.record();
    }
    if (this.reveal) {
      await this.reveal(f, p, true);
    }
    const loc = f + (target.line ? ':' + target.line : '');
    const kind = target.sev === 'error' ? 'Build error' : 'Problem';
    this.toast(kind + ' at ' + loc + ' — ' + target.msg, 4500);
    return true;
  },
};
