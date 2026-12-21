// Power-user UI/UX wave 39: Manuscript QA & Clean LaTeX (Tell Me only).
//   - Audit Repeated Words (the the, is is) modal with Jump and Fix All
//   - Audit Unmatched Delimiters ({ }, \left/\right, \begin/\end) modal with Jump
//   - Normalize Whitespace & Blank Lines (trailing spaces, 3+ blank lines -> 1)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { mk } from './dom.js';

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function isEscaped(s, idx) {
  let bs = 0;
  for (let k = idx - 1; k >= 0 && s[k] === '\\'; k--) bs++;
  return (bs & 1) === 1;
}

function bodyStart(masked) {
  const bd = /\\begin\s*\{document\}/.exec(masked);
  return bd ? bd.index + bd[0].length : 0;
}

function bodyEnd(masked, start) {
  const e = masked.lastIndexOf('\\end{document}');
  return e > start ? e : masked.length;
}

// Blank out (spaces, keeping newlines) every range [s, e).
function blankRanges(chars, ranges) {
  for (const [s, e] of ranges) for (let i = s; i < e; i++) if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
}

const MATH_ENVS = ['equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*', 'eqnarray', 'eqnarray*',
  'displaymath', 'math', 'flalign', 'flalign*', 'alignat', 'alignat*', 'eqnarray', 'dmath', 'dmath*'];

// Mask comments, verbatim, \verb (maskIgnoredExtended) plus math regions and inline verbatim-like
// arguments (\url, \href's first arg, \lstinline, \mintinline). Offsets preserved.
export function maskProse(src, opts = {}) {
  const base = maskIgnoredExtended(src);
  const chars = [...base];
  const ranges = [];
  // math environments
  const envRe = /\\(begin|end)\s*\{([^{}]+)\}/g;
  const stack = [];
  for (let m; (m = envRe.exec(base));) {
    const name = m[2].trim();
    if (m[1] === 'begin') stack.push({ name, s: m.index });
    else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === name) {
          if (MATH_ENVS.includes(name)) ranges.push([stack[k].s, m.index + m[0].length]);
          stack.splice(k, 1);
          break;
        }
      }
    }
  }
  // $...$, $$...$$, \(...\), \[...\]
  let i = 0;
  while (i < base.length) {
    if (base[i] === '\\') {
      const n = base[i + 1];
      if (n === '(' || n === '[') {
        const close = n === '(' ? '\\)' : '\\]';
        const e = base.indexOf(close, i + 2);
        const end = e < 0 ? base.length : e + 2;
        ranges.push([i, end]);
        i = end;
        continue;
      }
      i += 2;
      continue;
    }
    if (base[i] === '$') {
      const dd = base[i + 1] === '$';
      const open = dd ? '$$' : '$';
      let j = i + open.length;
      while (j < base.length) {
        if (base[j] === '\\') { j += 2; continue; }
        if (base[j] === '$' && (!dd || base[j + 1] === '$')) break;
        if (!dd && base[j] === '\n' && base[j + 1] === '\n') break; // runaway $
        j++;
      }
      const end = Math.min(base.length, j + open.length);
      ranges.push([i, end]);
      i = end;
      continue;
    }
    i++;
  }
  // inline verbatim-like commands
  const inl = /\\(lstinline|mintinline|url|path|href)(?![A-Za-z])/g;
  for (let m; (m = inl.exec(base));) {
    let k = m.index + m[0].length;
    if (m[1] === 'lstinline' || m[1] === 'mintinline') {
      if (m[1] === 'mintinline' && base[k] === '{') { const c = base.indexOf('}', k); if (c < 0) continue; k = c + 1; }
      if (base[k] === '[') { const c = base.indexOf(']', k); if (c >= 0) k = c + 1; }
      const d = base[k];
      if (!d || /\s/.test(d)) continue;
      let e;
      if (d === '{') { e = base.indexOf('}', k); } else e = base.indexOf(d, k + 1);
      if (e < 0) continue;
      ranges.push([m.index, e + 1]);
    } else {
      while (base[k] === ' ') k++;
      if (base[k] !== '{') continue;
      let depth = 0, e = k;
      for (; e < base.length; e++) {
        if (base[e] === '\\') { e++; continue; }
        if (base[e] === '{') depth++;
        else if (base[e] === '}') { depth--; if (!depth) break; }
      }
      ranges.push([m.index, Math.min(base.length, e + 1)]);
    }
  }
  for (const [a, b] of ranges) for (let i = a; i < b; i++) if (chars[i] !== '\n' && chars[i] !== '\n') chars[i] = '\u0001';
  void opts;
  return chars.join('');
}

// ---- 1. Repeated words -------------------------------------------------------------------------


// Hits: [{ s, e, word, line, snippet }] where [s, e) covers the second (and further) repeats
// together with the whitespace before them, so removing it leaves the first occurrence.
export function findRepeatedWords(src) {
  const masked = maskProse(src);
  const bs = bodyStart(maskIgnoredExtended(src));
  const chars = [...masked];
  // blank command names (and their star), e.g. \the
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] === '\\') {
      let j = i + 1;
      if (j < chars.length && /[A-Za-z@]/.test(chars[j])) { while (j < chars.length && /[A-Za-z@]/.test(chars[j])) { chars[j] = '\u0001'; j++; } if (chars[j] === '*') chars[j] = '\u0001'; }
      else if (j < chars.length) { chars[j] = '\u0001'; j++; }
      chars[i] = '\u0001';
      i = j - 1;
    }
  }
  // blank label-like arguments of \label, \ref, \cite..., \includegraphics, \input, \begin, \end etc: their braces content
  const argRe = /\\(label|ref|eqref|cref|Cref|autoref|pageref|cite[a-zA-Z]*|[a-zA-Z]*cite[a-zA-Z]*|includegraphics|input|include|bibliography|bibliographystyle|usepackage|begin|end|url|hyperref|nameref|vref|subfile)\*?\s*(?:\[[^\]]*\])?\s*\{/g;
  const raw = maskIgnoredExtended(src);
  for (let m; (m = argRe.exec(raw));) {
    let depth = 0, k = m.index + m[0].length - 1;
    for (; k < raw.length; k++) {
      if (raw[k] === '\\') { k++; continue; }
      if (raw[k] === '{') depth++;
      else if (raw[k] === '}') { depth--; if (!depth) break; }
    }
    for (let q = m.index + m[0].length - 1; q <= k && q < chars.length; q++) if (chars[q] !== '\n') chars[q] = ' ';
  }
  const text = chars.join('');
  const wordRe = /[A-Za-z\u00C0-\u024F]+(?:['\u2019][A-Za-z\u00C0-\u024F]+)?/g;
  wordRe.lastIndex = bs;
  const words = [];
  for (let m; (m = wordRe.exec(text));) words.push({ s: m.index, e: m.index + m[0].length, w: m[0] });
  const hits = [];
  let i = 0;
  while (i < words.length) {
    let j = i;
    while (j + 1 < words.length) {
      const gap = text.slice(words[j].e, words[j + 1].s);
      if (!/^[ \t\n\r~]+$/.test(gap) || /\n[ \t\r]*\n/.test(gap)) break;
      if (words[j + 1].w.toLowerCase() !== words[i].w.toLowerCase()) break;
      j++;
    }
    if (j > i) {
      const s = words[i].e;
      const e = words[j].e;
      const ls = src.lastIndexOf('\n', words[i].s - 1) + 1;
      let le = src.indexOf('\n', e);
      if (le < 0) le = src.length;
      hits.push({ s, e, word: words[i].w, count: j - i + 1, line: lineOf(src, words[i].s), snippet: src.slice(ls, le).trim().slice(0, 120), at: words[i].s });
      i = j + 1;
    } else i++;
  }
  return hits;
}

export function fixRepeatedWordsEdits(src) {
  const hits = findRepeatedWords(src);
  return { edits: hits.map((h) => ({ s: h.s, e: h.e, t: '' })), count: hits.length };
}

// ---- 2. Unmatched delimiters -------------------------------------------------------------------

export function findUnmatchedDelimiters(src) {
  const masked = maskIgnoredExtended(src);
  const bs = bodyStart(masked);
  const be = bodyEnd(masked, bs);
  const issues = [];
  const add = (pos, kind, detail) => issues.push({ pos, kind, detail, line: lineOf(src, pos) });

  // braces
  const braces = [];
  // \left / \right
  const lr = [];
  // environments
  const envs = [];
  let i = bs;
  while (i < be) {
    const c = masked[i];
    if (c === '\\') {
      const rest = masked.slice(i, i + 20);
      let m = /^\\(left|right)(?![A-Za-z])/.exec(rest);
      if (m) {
        lr.push({ s: i, dir: m[1] });
        i += m[0].length;
        continue;
      }
      m = /^\\(begin|end)\s*\{([^{}]+)\}/.exec(rest) || /^\\(begin|end)\s*\{([^{}]+)\}/.exec(masked.slice(i, i + 200));
      if (m) {
        const name = m[2].trim();
        if (m[1] === 'begin') envs.push({ s: i, name });
        else {
          let k = envs.length - 1;
          while (k >= 0 && envs[k].name !== name) k--;
          if (k < 0) add(i, 'unmatched-end', '\\end{' + name + '} has no matching \\begin{' + name + '}');
          else {
            // anything opened after the matching begin and still open is unclosed
            for (let q = envs.length - 1; q > k; q--) add(envs[q].s, 'unmatched-begin', '\\begin{' + envs[q].name + '} is closed by \\end{' + name + '}');
            envs.length = k;
          }
        }
        i += m[0].length;
        continue;
      }
      i += 2; // escaped char (\{ \} \% \\ ...) or command name
      continue;
    }
    if (c === '{') braces.push(i);
    else if (c === '}') {
      if (braces.length) braces.pop();
      else add(i, 'unmatched-close-brace', 'extra }');
    }
    i++;
  }
  for (const p of braces) add(p, 'unmatched-open-brace', 'unclosed {');
  for (const e of envs) add(e.s, 'unmatched-begin', '\\begin{' + e.name + '} has no matching \\end{' + e.name + '}');

  // \left / \right pairing
  const lstack = [];
  for (const d of lr) {
    if (d.dir === 'left') lstack.push(d);
    else if (lstack.length) lstack.pop();
    else add(d.s, 'unmatched-right', '\\right without \\left');
  }
  for (const d of lstack) add(d.s, 'unmatched-left', '\\left without \\right');

  issues.sort((a, b) => a.pos - b.pos);
  return issues;
}

// ---- 3. Whitespace & blank lines ---------------------------------------------------------------

const VERB_LINE_ENVS = /^\s*\\(begin|end)\s*\{(verbatim\*?|Verbatim\*?|lstlisting|minted|alltt|comment|filecontents\*?)\}/;

export function normalizeWhitespaceEdits(src) {
  // split into lines keeping track of offsets
  const lines = [];
  let start = 0;
  for (let i = 0; i <= src.length; i++) {
    if (i === src.length || src[i] === '\n') {
      lines.push({ s: start, e: i, text: src.slice(start, i) });
      start = i + 1;
      if (i === src.length) break;
    }
  }
  if (lines.length && lines[lines.length - 1].s === src.length && src.endsWith('\n')) lines.pop();
  const inVerb = new Array(lines.length).fill(false);
  let verb = false;
  lines.forEach((ln, k) => {
    const m = VERB_LINE_ENVS.exec(ln.text.replace(/\r$/, ''));
    if (m && m[1] === 'begin') { verb = true; inVerb[k] = true; return; }
    if (m && m[1] === 'end') { inVerb[k] = true; verb = false; return; }
    inVerb[k] = verb;
  });
  const isBlank = (k) => !inVerb[k] && /^[ \t\r]*$/.test(lines[k].text);
  const edits = [];
  let trimmed = 0, runs = 0;
  let k = 0;
  while (k < lines.length) {
    if (isBlank(k)) {
      let j = k;
      while (j < lines.length && isBlank(j)) j++;
      const n = j - k;
      if (n >= 3) {
        // keep one blank line: remove lines k+1 .. j-1 entirely (including their newlines)
        const s = lines[k + 1].s;
        const e = j < lines.length ? lines[j].s : src.length;
        edits.push({ s, e, t: '' });
        runs++;
      } else {
        for (let q = k; q < j; q++) {
          const t = lines[q].text;
          const core = t.replace(/\r$/, '');
          if (/[ \t]+$/.test(core)) { edits.push({ s: lines[q].s, e: lines[q].s + core.length, t: '' }); trimmed++; }
        }
      }
      k = j;
      continue;
    }
    if (!inVerb[k]) {
      const t = lines[k].text;
      const core = t.replace(/\r$/, '');
      const m = /[ \t]+$/.exec(core);
      if (m) { edits.push({ s: lines[k].s + m.index, e: lines[k].s + core.length, t: '' }); trimmed++; }
    }
    k++;
  }
  edits.sort((a, b) => a.s - b.s);
  return { edits, trimmed, runs };
}

// ---- modals ------------------------------------------------------------------------------------

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b };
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

function checklist(app, cls, title, summaryText, items, extraButtons) {
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist ' + cls, title);
  if (!p) return false;
  const W = Math.min(580, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;
  const summary = mk('div', 'chk-summary', summaryText);
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);
  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', title);
  p.append(list);
  const rows = [];
  let selIdx = 0;
  for (const it of items) {
    const row = mk('div', 'chk-row');
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.append(mk('div', 'chk-title', it.title), mk('div', 'chk-detail', it.detail));
    row.append(main);
    const go = () => jumpTo(app, kept, it.f, it.pos);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to line ' + it.line);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    rows.push({ el: row, go });
  }
  const syncSel = () => rows.forEach((r, i) => {
    r.el.classList.toggle('on', i === selIdx);
    r.el.setAttribute('aria-selected', i === selIdx ? 'true' : 'false');
    r.el.tabIndex = i === selIdx ? 0 : -1;
  });
  const foot = mk('div', 'chk-foot');
  foot.style.display = 'flex';
  foot.style.justifyContent = 'space-between';
  foot.style.alignItems = 'center';
  foot.style.gap = '8px';
  foot.append(mk('span', '', 'Up/Down to select · Enter to jump · Esc to close'));
  if (extraButtons) for (const b of extraButtons) {
    const btn = mk('button', 'btn primary sm', b.label);
    btn.type = 'button';
    if (b.id) btn.id = b.id;
    btn.addEventListener('click', () => { if (app.pop) app.pop.returnCaret = null; app.closePop(); b.run(); });
    foot.append(btn);
  }
  p.append(foot);
  p.addEventListener('keydown', (e) => {
    if (!rows.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
      syncSel();
      rows[selIdx].el.focus({ preventScroll: true });
      rows[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && !(e.target && e.target.tagName === 'BUTTON' && !e.target.classList.contains('chk-jump'))) {
      e.preventDefault();
      rows[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (rows.length) rows[0].el.focus({ preventScroll: true }); });
  return true;
}

function currentFile(app) {
  const c = app.caretNow && app.caretNow();
  if (c && !c.ghost && c.f && app.files.has(c.f)) return c.f;
  return app.cur && app.files.has(app.cur) ? app.cur : app.main;
}

export function openRepeatedWordsAudit(app, onFixAll) {
  if (!app || !app.files || !app.files.size) return false;
  const f = currentFile(app);
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const hits = findRepeatedWords(src);
  if (!hits.length) { toast(app, 'No repeated words found.'); return false; }
  return checklist(app, 'pop-repeated-words', 'Repeated Words',
    hits.length + ' repeated word' + (hits.length === 1 ? '' : 's') + ' in ' + f,
    hits.map((h) => ({ f, pos: h.at, line: h.line, title: '"' + h.word + '" repeated' + (h.count > 2 ? ' ' + h.count + ' times' : ''), detail: 'line ' + h.line + ' · ' + h.snippet })),
    [{ label: 'Fix All', id: 'repeated-words-fix-all', run: () => onFixAll && onFixAll(f) }]);
}

const KIND_LABEL = {
  'unmatched-open-brace': 'Unclosed {',
  'unmatched-close-brace': 'Extra }',
  'unmatched-left': '\\left without \\right',
  'unmatched-right': '\\right without \\left',
  'unmatched-begin': 'Unclosed environment',
  'unmatched-end': 'Unmatched \\end',
};

export function openUnmatchedDelimitersAudit(app) {
  if (!app || !app.files || !app.files.size) return false;
  const f = currentFile(app);
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const issues = findUnmatchedDelimiters(src);
  if (!issues.length) { toast(app, 'All braces, \\left/\\right and environments are balanced.'); return true; }
  return checklist(app, 'pop-unmatched-delims', 'Unmatched Delimiters',
    issues.length + ' delimiter issue' + (issues.length === 1 ? '' : 's') + ' in ' + f,
    issues.map((h) => {
      const ls = src.lastIndexOf('\n', h.pos - 1) + 1;
      let le = src.indexOf('\n', h.pos);
      if (le < 0) le = src.length;
      return { f, pos: h.pos, line: h.line, title: KIND_LABEL[h.kind] || h.kind, detail: 'line ' + h.line + ' · ' + h.detail + ' · ' + src.slice(ls, le).trim().slice(0, 100) };
    }));
}
