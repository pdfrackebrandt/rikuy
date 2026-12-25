// Academic LaTeX Typography Lint & One-Click Fixer (power-user wave 16).
// Scans the active document body (strictly skipping preamble, % comments, and verbatim/lstlisting/minted)
// for 5 high-signal publication LaTeX issues, with Jump (recording jumpHistory), Fix One, and atomic Fix All.

import { preambleEnd } from '../preamble.js';
import { mk } from './dom.js';

const VERBATIM_ENVS = new Set([
  'verbatim', 'verbatim*', 'lstlisting', 'minted',
  'Verbatim', 'BVerbatim', 'LVerbatim', 'comment',
  'filecontents', 'filecontents*',
]);

const MATH_ENVS = new Set([
  'equation', 'equation*', 'align', 'align*', 'gather', 'gather*',
  'multline', 'multline*', 'flalign', 'flalign*', 'eqnarray', 'eqnarray*',
  'math', 'displaymath', 'alignat', 'alignat*',
]);

const SKIP_ARG_CMDS = new Set([
  'url', 'label', 'ref', 'eqref', 'cref', 'Cref', 'pageref', 'autoref',
  'input', 'include', 'bibliography', 'bibliographystyle', 'addbibresource',
  'includegraphics', 'begin', 'end', 'cite', 'citet', 'citep', 'citealt',
  'citealp', 'citeauthor', 'citeyear', 'autocite', 'textcite', 'parencite',
  'footcite', 'nocite', 'href',
]);

const MATH_TEXT_CMDS = new Set([
  'text', 'textrm', 'textbf', 'textit', 'texttt', 'textsf', 'mathrm',
  'mathbf', 'mathit', 'mathsf', 'mathtt', 'operatorname', 'label', 'tag',
  'begin', 'end', 'mbox', 'hbox',
]);

const BARE_MATH_OPS = new Set([
  'sin', 'cos', 'tan', 'log', 'ln', 'exp', 'lim', 'max', 'min',
]);

export const LINT_KINDS = [
  { id: 'all', label: 'All' },
  { id: 'quotes', label: 'Quotes' },
  { id: 'tie', label: 'Ties (~)' },
  { id: 'ellipsis', label: 'Ellipsis' },
  { id: 'math-op', label: 'Math Ops' },
  { id: 'double-space', label: 'Spaces' },
];

function isEscaped(src, idx) {
  let bs = 0;
  for (let i = idx - 1; i >= 0 && src[i] === '\\'; i--) bs++;
  return (bs & 1) === 1;
}

function readBalanced(src, start, openCh = '{', closeCh = '}') {
  if (start >= src.length || src[start] !== openCh) return null;
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (ch === openCh && !isEscaped(src, i)) depth++;
    else if (ch === closeCh && !isEscaped(src, i)) {
      depth--;
      if (depth === 0) return { start, end: i + 1 };
    }
  }
  return null;
}

function buildLineStarts(src) {
  const starts = [0];
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '\n') starts.push(i + 1);
  }
  return starts;
}

function lineOf(starts, offset) {
  let lo = 0, hi = starts.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (starts[mid] <= offset) lo = mid + 1;
    else hi = mid - 1;
  }
  return Math.max(1, hi + 1);
}

// Classify every index in document body into: 0 = ignored (preamble/comment/verbatim/skip-arg), 1 = prose, 2 = math.
function classifyBody(src) {
  const n = src.length;
  const zone = new Uint8Array(n); // 0 = ignored
  const pe = preambleEnd(src);
  let i = 0;
  if (pe >= 0) {
    const m = /\\begin\{document\}/.exec(src.slice(pe));
    i = m ? pe + m.index + m[0].length : pe;
  }

  let mathMode = null; // null | '$' | '$$' | '\(' | '\[' | envName
  let endDocIdx = src.lastIndexOf('\\end{document}');
  const limit = endDocIdx >= i ? endDocIdx : n;

  while (i < limit) {
    const ch = src[i];

    // % comments
    if (ch === '%' && !isEscaped(src, i)) {
      while (i < limit && src[i] !== '\n' && src[i] !== '\r') i++;
      continue;
    }

    // Backslash constructs
    if (ch === '\\' && !isEscaped(src, i)) {
      // Inline \verb
      const vm = /^\\verb\*?([^\sA-Za-z])/.exec(src.slice(i, i + 16));
      if (vm) {
        const delim = vm[1];
        const end = src.indexOf(delim, i + vm[0].length);
        i = end >= 0 ? end + 1 : Math.min(limit, src.indexOf('\n', i) >= 0 ? src.indexOf('\n', i) : limit);
        continue;
      }
      // Inline \lstinline
      const lm = /^\\lstinline(?:\[[^\]]*\])?([^\sA-Za-z{])/.exec(src.slice(i, i + 40));
      if (lm) {
        const delim = lm[1];
        const end = src.indexOf(delim, i + lm[0].length);
        i = end >= 0 ? end + 1 : Math.min(limit, src.indexOf('\n', i) >= 0 ? src.indexOf('\n', i) : limit);
        continue;
      }
      // \( and \) and \[ and \]
      if (src[i + 1] === '(' && !mathMode) {
        mathMode = '\\(';
        i += 2;
        continue;
      }
      if (src[i + 1] === ')' && mathMode === '\\(') {
        mathMode = null;
        i += 2;
        continue;
      }
      if (src[i + 1] === '[' && !mathMode) {
        mathMode = '\\[';
        i += 2;
        continue;
      }
      if (src[i + 1] === ']' && mathMode === '\\[') {
        mathMode = null;
        i += 2;
        continue;
      }
      // \begin{...}
      if (src.startsWith('\\begin{', i)) {
        const close = src.indexOf('}', i + 7);
        if (close > i + 7) {
          const env = src.slice(i + 7, close).trim();
          if (VERBATIM_ENVS.has(env)) {
            const endTag = '\\end{' + env + '}';
            const endIdx = src.indexOf(endTag, close + 1);
            i = endIdx >= 0 ? endIdx + endTag.length : limit;
            continue;
          }
          if (MATH_ENVS.has(env) && !mathMode) {
            mathMode = env;
          }
          i = close + 1;
          continue;
        }
      }
      // \end{...}
      if (src.startsWith('\\end{', i)) {
        const close = src.indexOf('}', i + 5);
        if (close > i + 5) {
          const env = src.slice(i + 5, close).trim();
          if (mathMode === env) mathMode = null;
          i = close + 1;
          continue;
        }
      }

      // Commands whose brace argument should not be linted
      const cm = /^\\([A-Za-z@]+)\*?/.exec(src.slice(i, i + 32));
      if (cm) {
        const cmd = cm[1];
        if (mathMode && MATH_TEXT_CMDS.has(cmd)) {
          let p = i + cm[0].length;
          while (p < limit && /[ \t]/.test(src[p])) p++;
          if (src[p] === '{') {
            const grp = readBalanced(src, p, '{', '}');
            if (grp) {
              i = grp.end;
              continue;
            }
          }
        }
        if (!mathMode && SKIP_ARG_CMDS.has(cmd)) {
          // Keep the command itself marked as prose (so tie check sees \ref / \cite),
          // but skip its [...] and {...} argument(s)!
          for (let k = i; k < i + cm[0].length && k < limit; k++) zone[k] = 1;
          let p = i + cm[0].length;
          while (p < limit && /[ \t]/.test(src[p])) p++;
          // optional [...] arguments
          for (let opt = 0; opt < 2 && src[p] === '['; opt++) {
            const og = readBalanced(src, p, '[', ']');
            if (!og) break;
            p = og.end;
            while (p < limit && /[ \t]/.test(src[p])) p++;
          }
          if (src[p] === '{') {
            const grp = readBalanced(src, p, '{', '}');
            if (grp) {
              i = grp.end;
              continue;
            }
          }
          i = p;
          continue;
        }
      }
    }

    // $ and $$ math toggles
    if (ch === '$' && !isEscaped(src, i)) {
      if (src[i + 1] === '$' && !isEscaped(src, i + 1)) {
        if (!mathMode) mathMode = '$$';
        else if (mathMode === '$$') mathMode = null;
        i += 2;
        continue;
      } else {
        if (!mathMode) mathMode = '$';
        else if (mathMode === '$') mathMode = null;
        i += 1;
        continue;
      }
    }

    zone[i] = mathMode ? 2 : 1;
    i++;
  }

  return zone;
}

export function scanLatexTypography(src, f = 'main.tex') {
  if (typeof src !== 'string' || !src.length) return [];
  const zone = classifyBody(src);
  const lineStarts = buildLineStarts(src);
  const issues = [];
  const n = src.length;

  // 1. Straight double quotes "..." in prose
  {
    let i = 0;
    while (i < n) {
      if (zone[i] === 1 && src[i] === '"' && !isEscaped(src, i)) {
        // Find matching closing " in same paragraph
        let j = i + 1;
        let found = -1;
        while (j < n) {
          if (src[j] === '\n' && src[j + 1] === '\n') break;
          if (zone[j] === 1 && src[j] === '"' && !isEscaped(src, j)) {
            found = j;
            break;
          }
          j++;
        }
        if (found > i + 1) {
          const inner = src.slice(i + 1, found);
          const preview = inner.length > 26 ? inner.slice(0, 25) + '…' : inner;
          issues.push({
            kind: 'quotes',
            badge: 'Quotes',
            f,
            s: i,
            e: found + 1,
            line: lineOf(lineStarts, i),
            orig: '"' + preview + '"',
            replacement: '``' + inner + "''",
            // Atomic non-overlapping sub-edits so quotes never collide with inner issues in Fix All
            subEdits: [
              { s: i, e: i + 1, t: '``' },
              { s: found, e: found + 1, t: "''" },
            ],
            message: 'Straight quotes "' + preview + '" → ``' + preview + "''",
          });
          i = found + 1;
          continue;
        }
      }
      i++;
    }
  }

  // 2. Plain space instead of ~ before \ref / \eqref / \cref / \Cref / \cite*
  {
    const tieRe = /([A-Za-z0-9.)\]])([ \t]+)(\\(?:eq|c|C|page|auto)?ref(?![A-Za-z@])|\\(?:text|paren|auto|foot|full|super|smart)?cite[a-z*]*?(?![A-Za-z@]))/g;
    let m;
    while ((m = tieRe.exec(src)) !== null) {
      const spaceStart = m.index + m[1].length;
      const spaceEnd = spaceStart + m[2].length;
      const cmdStart = spaceEnd;
      if (zone[spaceStart] !== 1 || zone[cmdStart] !== 1) continue;
      issues.push({
        kind: 'tie',
        badge: 'Tie (~)',
        f,
        s: spaceStart,
        e: spaceEnd,
        line: lineOf(lineStarts, spaceStart),
        orig: m[1] + ' ' + m[3],
        replacement: '~',
        message: 'Use non-breaking tie: ' + m[1] + '~' + m[3],
      });
    }
  }

  // 3. Raw three-dot ellipsis ... in prose
  {
    let i = 0;
    while (i < n - 2) {
      if (
        zone[i] === 1 && zone[i + 1] === 1 && zone[i + 2] === 1 &&
        src[i] === '.' && src[i + 1] === '.' && src[i + 2] === '.' &&
        (i === 0 || src[i - 1] !== '.') &&
        (i + 3 >= n || src[i + 3] !== '.')
      ) {
        issues.push({
          kind: 'ellipsis',
          badge: 'Ellipsis',
          f,
          s: i,
          e: i + 3,
          line: lineOf(lineStarts, i),
          orig: '...',
          replacement: '\\ldots',
          message: 'Raw ellipsis ... → \\ldots',
        });
        i += 3;
        continue;
      }
      i++;
    }
  }

  // 4. Bare math operators inside math mode without leading \
  {
    const opRe = /\b(sin|cos|tan|log|ln|exp|lim|max|min)\b/g;
    let m;
    while ((m = opRe.exec(src)) !== null) {
      const idx = m.index;
      const op = m[1];
      if (!BARE_MATH_OPS.has(op)) continue;
      if (zone[idx] !== 2) continue;
      if (idx > 0 && src[idx - 1] === '\\') continue;
      issues.push({
        kind: 'math-op',
        badge: 'Math Op',
        f,
        s: idx,
        e: idx + op.length,
        line: lineOf(lineStarts, idx),
        orig: op,
        replacement: '\\' + op,
        message: 'Bare math operator ' + op + ' → \\' + op,
      });
    }
  }

  // 5. Accidental double spaces in prose (never line-leading indentation)
  {
    let i = 0;
    while (i < n - 1) {
      if (zone[i] === 1 && src[i] === ' ' && src[i + 1] === ' ') {
        let j = i;
        while (j < n && zone[j] === 1 && src[j] === ' ') j++;
        const prev = i > 0 ? src[i - 1] : '\n';
        const next = j < n ? src[j] : '\n';
        const afterNonWs = prev !== '\n' && prev !== '\r' && prev !== ' ' && prev !== '\t';
        const beforeContent = next !== '\n' && next !== '\r' && next !== '%' && next !== '';
        if (afterNonWs && beforeContent) {
          issues.push({
            kind: 'double-space',
            badge: 'Space',
            f,
            s: i,
            e: j,
            line: lineOf(lineStarts, i),
            orig: ' '.repeat(j - i),
            replacement: ' ',
            message: 'Double space (' + (j - i) + ' spaces) → single space',
          });
        }
        i = j;
        continue;
      }
      i++;
    }
  }

  issues.sort((a, b) => a.s - b.s || a.e - b.e);
  return issues;
}

export function applyLintFixes(app, file, issues) {
  if (!app || !issues || !issues.length) return 0;
  const rawEdits = [];
  for (const iss of issues) {
    if (iss.subEdits) {
      for (const sub of iss.subEdits) rawEdits.push({ f: file, s: sub.s, e: sub.e, t: sub.t });
    } else {
      rawEdits.push({ f: file, s: iss.s, e: iss.e, t: iss.replacement });
    }
  }
  // Sort descending by s and drop any overlapping ranges safely
  rawEdits.sort((a, b) => b.s - a.s || b.e - a.e);
  const safe = [];
  let minStart = Infinity;
  for (const ed of rawEdits) {
    if (ed.e <= minStart) {
      safe.push(ed);
      minStart = ed.s;
    }
  }
  if (!safe.length) return 0;

  app.closeGroup();
  app.commit(safe, null, 'latex-lint');
  app.closeGroup();
  return issues.length;
}

function jumpToIssue(app, issue, beforeSpot) {
  if (!app || !issue || app.files.get(issue.f) == null) return false;
  if (app.jumpHistory && beforeSpot) {
    app.jumpHistory.record(beforeSpot);
  }
  if (app.pop) app.pop.returnCaret = null;
  app.closePop();

  app.root.focus({ preventScroll: true });
  app.restoreCaret({ f: issue.f, selA: issue.s, selB: issue.e }, true);
  if (app.goTo) app.goTo(issue.f, issue.s);
  if (app.scrollToCaret) app.scrollToCaret();
  if (document.body.classList.contains('src-on') && app.reveal) {
    app.reveal(issue.f, issue.s, false);
  }
  if (app.toast) app.toast('Jumped to ' + issue.badge + ' (line ' + issue.line + ')');
  return true;
}

export function openLatexLint(app) {
  if (!app || !app.files || !app.files.size) return false;
  const activeFile = app.cur || app.main;
  if (typeof app.src(activeFile) !== 'string') return false;

  const c = app.caretNow && app.caretNow();
  const kept = c && !c.ghost && c.f != null
    ? (c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b })
    : null;
  const beforeSpot = c && !c.ghost && c.f != null
    ? { f: c.f, p: c.a, selA: c.collapsed ? undefined : c.a, selB: c.collapsed ? undefined : c.b }
    : (app.jumpHistory && app.jumpHistory.last) || null;

  const p = app.makePop(null, 'pop-lint', 'LaTeX Typography Lint');
  if (!p) return false;
  if (app.pop) {
    const w = Math.min(580, (typeof innerWidth !== 'undefined' ? innerWidth : 1024) - 24);
    const l = Math.max(12, Math.round(((typeof innerWidth !== 'undefined' ? innerWidth : 1024) - w) / 2));
    app.pop.rect = { left: l, top: 82, right: l + w, bottom: 102 };
    app.pop.returnCaret = kept;
  }

  const restoreFocus = () => {
    if (kept && app.files.get(kept.f) != null) {
      app.root.focus({ preventScroll: true });
      app.restoreCaret(kept, true);
      if (app.scrollToCaret) app.scrollToCaret();
    } else {
      app.root.focus({ preventScroll: true });
    }
  };

  const head = mk('div', 'lint-head');
  // The dialog's own header already names it; this line only carries the count.
  const titleEl = mk('span', 'lint-title', '');
  const fixAllBtn = mk('button', 'lint-fixall', 'Fix All');
  fixAllBtn.type = 'button';
  fixAllBtn.dataset.action = 'fix-all';
  head.append(titleEl, fixAllBtn);
  p.append(head);

  const tabsEl = mk('div', 'lint-tabs');
  tabsEl.setAttribute('role', 'tablist');
  tabsEl.setAttribute('aria-label', 'Filter typography issues');
  p.append(tabsEl);

  const listEl = mk('div', 'lint-list');
  listEl.setAttribute('role', 'listbox');
  listEl.setAttribute('aria-label', 'Typography lint issues');
  p.append(listEl);

  const foot = mk('div', 'lint-foot', 'Up/Down to select · Enter to jump · F to fix one · Esc to close');
  p.append(foot);

  let activeKind = 'all';
  let allIssues = [];
  let filtered = [];
  let idx = 0;

  const syncSel = () => {
    const rows = listEl.querySelectorAll('.lint-row');
    rows.forEach((r, i) => {
      r.classList.toggle('on', i === idx);
      r.setAttribute('aria-selected', i === idx ? 'true' : 'false');
    });
    const cur = rows[idx];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  };

  const render = () => {
    const src = app.src(activeFile) || '';
    allIssues = scanLatexTypography(src, activeFile);

    const counts = { all: allIssues.length, quotes: 0, tie: 0, ellipsis: 0, 'math-op': 0, 'double-space': 0 };
    for (const iss of allIssues) counts[iss.kind] = (counts[iss.kind] || 0) + 1;

    titleEl.textContent = allIssues.length + (allIssues.length === 1 ? ' issue' : ' issues');
    fixAllBtn.textContent = 'Fix All (' + allIssues.length + ')';
    fixAllBtn.disabled = allIssues.length === 0;

    tabsEl.textContent = '';
    for (const k of LINT_KINDS) {
      const btn = mk('button', 'lint-pill' + (activeKind === k.id ? ' on' : ''), k.label + ' (' + (counts[k.id] || 0) + ')');
      btn.type = 'button';
      btn.dataset.kind = k.id;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', activeKind === k.id ? 'true' : 'false');
      btn.addEventListener('click', () => {
        activeKind = k.id;
        idx = 0;
        render();
      });
      tabsEl.append(btn);
    }

    filtered = activeKind === 'all' ? allIssues : allIssues.filter((iss) => iss.kind === activeKind);
    if (idx >= filtered.length) idx = Math.max(0, filtered.length - 1);

    listEl.textContent = '';
    if (!filtered.length) {
      listEl.append(mk('div', 'lint-empty', allIssues.length === 0
        ? 'No typography issues found — document looks publication-ready.'
        : 'No issues in this category.'));
      return;
    }

    filtered.forEach((iss, i) => {
      const row = mk('div', 'lint-row' + (i === idx ? ' on' : ''));
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', i === idx ? 'true' : 'false');
      row.dataset.kind = iss.kind;

      const info = mk('div', 'lint-row-info');
      const top = mk('div', 'lint-row-top');
      top.append(mk('span', 'lint-badge lint-badge-' + iss.kind, iss.badge));
      top.append(mk('span', 'lint-loc mono', 'L' + iss.line));
      const msg = mk('div', 'lint-msg', iss.message);
      info.append(top, msg);
      info.addEventListener('click', () => jumpToIssue(app, iss, beforeSpot));

      const acts = mk('div', 'lint-row-acts');
      const jmpBtn = mk('button', 'lint-act', 'Jump');
      jmpBtn.type = 'button';
      jmpBtn.dataset.action = 'jump';
      jmpBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        jumpToIssue(app, iss, beforeSpot);
      });
      const fixBtn = mk('button', 'lint-act lint-act-fix', 'Fix');
      fixBtn.type = 'button';
      fixBtn.dataset.action = 'fix';
      fixBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        applyLintFixes(app, activeFile, [iss]);
        if (app.toast) app.toast('Fixed ' + iss.badge.toLowerCase() + ' on line ' + iss.line);
        render();
      });
      acts.append(jmpBtn, fixBtn);

      row.append(info, acts);
      listEl.append(row);
    });
  };

  fixAllBtn.addEventListener('click', () => {
    if (!allIssues.length) return;
    const count = applyLintFixes(app, activeFile, allIssues);
    if (app.toast) app.toast('Fixed ' + count + ' typography ' + (count === 1 ? 'issue' : 'issues'));
    render();
  });

  p.tabIndex = -1;
  p.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      app.closePop();
      restoreFocus();
    } else if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (filtered.length) {
        idx = (idx + 1) % filtered.length;
        syncSel();
      }
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (filtered.length) {
        idx = (idx - 1 + filtered.length) % filtered.length;
        syncSel();
      }
    } else if (ev.key === 'Enter') {
      const targetBtn = ev.target && ev.target.closest && ev.target.closest('button');
      if (targetBtn && targetBtn.dataset.action) return; // let button click run
      ev.preventDefault();
      const chosen = filtered[idx];
      if (chosen) jumpToIssue(app, chosen, beforeSpot);
    } else if ((ev.key === 'f' || ev.key === 'F') && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      ev.preventDefault();
      const chosen = filtered[idx];
      if (chosen) {
        applyLintFixes(app, activeFile, [chosen]);
        if (app.toast) app.toast('Fixed ' + chosen.badge.toLowerCase() + ' on line ' + chosen.line);
        render();
      }
    }
  });

  render();
  app.positionPop();
  setTimeout(() => p.focus(), 0);
  return true;
}
