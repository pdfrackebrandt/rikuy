// Power-user UI/UX wave 36: Macro, Notation & Symbol Ergonomics (Tell Me only).
//   - Insert \DeclareMathOperator in Preamble from Selection / Word
//   - Audit Custom Macros Used vs. Defined in Preamble (Modal)
//   - Cycle Math Accent on Symbol at Caret (\hat -> \tilde -> \bar -> \vec -> \dot -> plain)

import { maskIgnored } from './refinspector.js';
import { mk } from './dom.js';

export const MATH_ACCENTS = ['hat', 'tilde', 'bar', 'vec', 'dot'];

const LIMIT_OPERATORS = {
  argmax: 'arg\\,max',
  argmin: 'arg\\,min',
  plim: 'plim',
  esssup: 'ess\\,sup',
  essinf: 'ess\\,inf',
  clim: 'clim',
  liminf: 'lim\\,inf',
  limsup: 'lim\\,sup',
};

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos; i++) if (src[i] === '\n') n++;
  return n;
}

function escapeRe(s) {
  return s.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
}

function matchDelim(src, open, openCh, closeCh) {
  if (src[open] !== openCh) return -1;
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') { i++; continue; }
    if (c === openCh) depth++;
    else if (c === closeCh) { depth--; if (depth === 0) return i; }
  }
  return -1;
}

function keptCaret(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  if (c.collapsed) return { f: c.f, p: c.p, bias: 1 };
  return { f: c.f, selA: Math.min(c.a, c.b), selB: Math.max(c.a, c.b) };
}

async function jumpTo(app, kept, f, p) {
  if (app.jumpHistory && app.jumpHistory.record && kept) app.jumpHistory.record({ ...kept });
  if (app.pop) app.pop.returnCaret = null;
  if (app.pop) app.closePop();
  const onPage = app.renderer && app.renderer.blocks && app.renderer.blocks.some((B) => B.f === f && B.e > B.s);
  const srcOn = typeof document !== 'undefined' && document.body.classList.contains('src-on');
  if (f !== app.main && !onPage && app.reveal) { await app.reveal(f, p, srcOn || true); return; }
  if (srcOn && app.reveal && (app.srcFile || app.main) !== f) { await app.reveal(f, p, true); return; }
  if (app.root) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p, bias: 1 }, true);
  if (app.scrollToCaret) app.scrollToCaret();
}

// 1. Insert \DeclareMathOperator in Preamble from Selection / Word
export function insertDeclareMathOperatorEdit(src, a, b) {
  let lo = Math.min(a, b);
  let hi = Math.max(a, b);
  let hasSlash = false;

  if (hi > lo) {
    while (lo < hi && /\s/.test(src[lo])) lo++;
    while (hi > lo && /\s/.test(src[hi - 1])) hi--;
    if (src[lo] === '\\') { hasSlash = true; lo++; }
    else if (lo > 0 && src[lo - 1] === '\\') { hasSlash = true; }
  } else {
    let s = lo;
    let e = lo;
    while (s > 0 && /[A-Za-z]/.test(src[s - 1])) s--;
    while (e < src.length && /[A-Za-z]/.test(src[e])) e++;
    lo = s;
    hi = e;
    if (lo > 0 && src[lo - 1] === '\\') hasSlash = true;
  }

  const name = src.slice(lo, hi);
  if (!/^[A-Za-z]+$/.test(name)) {
    return { error: 'Place the caret on or select an alphabetic operator name (e.g. argmax, Var, diag).' };
  }

  const masked = maskIgnored(src);
  const beginDoc = /\\begin\s*\{document\}/.exec(masked);
  const preambleEnd = beginDoc ? beginDoc.index : src.length;
  const maskedPreamble = masked.slice(0, preambleEnd);

  const declRe = new RegExp('\\\\DeclareMathOperator\\*?\\s*\\{?\\\\' + escapeRe(name) + '(?![A-Za-z])');
  const alreadyDeclared = declRe.test(maskedPreamble);

  if (alreadyDeclared && hasSlash) {
    return { error: '\\' + name + ' is already declared in the preamble and prefixed at the caret.' };
  }

  const star = Object.prototype.hasOwnProperty.call(LIMIT_OPERATORS, name);
  const display = star ? LIMIT_OPERATORS[name] : name;
  const declLine = '\\DeclareMathOperator' + (star ? '*' : '') + '{\\' + name + '}{' + display + '}';

  const edits = [];
  let deltaBeforeBody = 0;

  if (!alreadyDeclared) {
    const insPos = beginDoc ? beginDoc.index : 0;
    const before = src.slice(0, insPos);
    const prefix = before.length === 0 || before.endsWith('\n') ? '' : '\n';
    const insText = prefix + declLine + '\n';
    edits.push({ s: insPos, e: insPos, t: insText });
    if (insPos <= lo) deltaBeforeBody += insText.length;
  }

  let caret;
  if (!hasSlash) {
    const repl = '\\' + name;
    edits.push({ s: lo, e: hi, t: repl });
    caret = lo + deltaBeforeBody + repl.length;
  } else {
    caret = hi + deltaBeforeBody;
  }

  const hasAmsmath = /\\usepackage(?:\[[^\]]*\])?\{[^}]*\b(?:amsmath|mathtools)\b[^}]*\}/.test(maskedPreamble);
  return {
    edits,
    name,
    star,
    display,
    declared: !alreadyDeclared,
    replaced: !hasSlash,
    needsAmsmath: !hasAmsmath,
    caret,
  };
}

// 2. Audit Custom Macros Used vs. Defined in Preamble (Modal)
export function scanCustomMacros(src) {
  const masked = maskIgnored(src);
  const beginDoc = /\\begin\s*\{document\}/.exec(masked);
  const preambleEnd = beginDoc ? beginDoc.index : src.length;
  const bodyStart = beginDoc ? beginDoc.index + beginDoc[0].length : 0;
  const maskedPreamble = masked.slice(0, preambleEnd);
  const maskedBody = beginDoc ? masked.slice(bodyStart) : '';

  const macros = [];
  const re = /\\(newcommand|renewcommand|providecommand|DeclareMathOperator)(\*?)(?![A-Za-z])/g;
  for (let m; (m = re.exec(maskedPreamble));) {
    const kind = m[1] + m[2];
    const start = m.index;
    let k = start + m[0].length;
    while (k < preambleEnd && /\s/.test(maskedPreamble[k])) k++;

    let name = '';
    if (maskedPreamble[k] === '{') {
      const close = matchDelim(maskedPreamble, k, '{', '}');
      if (close < 0) continue;
      const inner = src.slice(k + 1, close).trim();
      const nm = /^\\([A-Za-z]+|[^A-Za-z\s])$/.exec(inner);
      if (!nm) continue;
      name = nm[1];
      k = close + 1;
    } else if (maskedPreamble[k] === '\\') {
      const nm = /^\\([A-Za-z]+|[^A-Za-z\s])/.exec(src.slice(k));
      if (!nm) continue;
      name = nm[1];
      k += nm[0].length;
    } else {
      continue;
    }

    let end = -1;
    if (m[1] === 'DeclareMathOperator') {
      while (k < preambleEnd && /\s/.test(maskedPreamble[k])) k++;
      if (maskedPreamble[k] !== '{') continue;
      const close = matchDelim(maskedPreamble, k, '{', '}');
      if (close < 0) continue;
      end = close + 1;
    } else {
      // Optional [nargs] and optional [default]
      for (let opt = 0; opt < 2; opt++) {
        while (k < preambleEnd && /\s/.test(maskedPreamble[k])) k++;
        if (maskedPreamble[k] === '[') {
          const close = matchDelim(maskedPreamble, k, '[', ']');
          if (close < 0) { end = -1; break; }
          k = close + 1;
        } else {
          break;
        }
      }
      while (k < preambleEnd && /\s/.test(maskedPreamble[k])) k++;
      if (maskedPreamble[k] !== '{') continue;
      const close = matchDelim(maskedPreamble, k, '{', '}');
      if (close < 0) continue;
      end = close + 1;
    }

    // Compute whole-line removal span when definition is alone on its line
    let remStart = start;
    let remEnd = end;
    const lineStart = src.lastIndexOf('\n', start - 1) + 1;
    const nl = src.indexOf('\n', end);
    const lineEnd = nl < 0 ? src.length : nl;
    const beforeOnLine = src.slice(lineStart, start);
    const afterOnLine = src.slice(end, lineEnd);
    if (/^[ \t]*$/.test(beforeOnLine) && /^[ \t]*$/.test(afterOnLine)) {
      remStart = lineStart;
      remEnd = nl < 0 ? lineEnd : lineEnd + 1;
    }

    // Count uses in document body (ignoring comments)
    let uses = 0;
    if (maskedBody) {
      const useRe = /^[A-Za-z]+$/.test(name)
        ? new RegExp('\\\\' + escapeRe(name) + '(?![A-Za-z])', 'g')
        : new RegExp('\\\\' + escapeRe(name), 'g');
      const matches = maskedBody.match(useRe);
      uses = matches ? matches.length : 0;
    }

    macros.push({
      name,
      cmd: '\\' + name,
      kind: '\\' + kind,
      start,
      end,
      remStart,
      remEnd,
      line: lineOf(src, start),
      uses,
    });
    re.lastIndex = end;
  }

  return macros;
}

export function removeUnusedMacrosEdit(src) {
  const macros = scanCustomMacros(src);
  const unused = macros.filter((m) => m.uses === 0);
  if (!unused.length) return { error: 'No unused custom macros to remove.' };
  const edits = unused.map((m) => ({ s: m.remStart, e: m.remEnd, t: '' }));
  return { edits, removed: unused.length, names: unused.map((m) => m.cmd) };
}

export function openUnusedMacrosAuditModal(app, commitFn) {
  if (!app || !app.files || !app.files.size) return false;
  const f = app.cur || app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;

  const macros = scanCustomMacros(src);
  if (!macros.length) {
    toast(app, 'No custom macros found in the preamble.');
    return true;
  }

  const unused = macros.filter((m) => m.uses === 0);
  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-macro-audit', 'Custom Macro Usage Audit');
  if (!p) return false;
  const W = Math.min(580, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summary = mk(
    'div',
    'chk-summary',
    macros.length + ' custom macro' + (macros.length === 1 ? '' : 's') + ' in preamble \u00b7 ' +
      (unused.length ? unused.length + ' unused in body' : 'all used in body')
  );
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);

  if (unused.length > 0 && commitFn) {
    const bar = mk('div', 'chk-row macro-audit-actions');
    const info = mk('div', 'chk-main');
    info.append(mk('div', 'chk-detail', 'Remove all ' + unused.length + ' unused preamble definition' + (unused.length === 1 ? '' : 's') + ' in one Undo step.'));
    const remBtn = mk('button', 'chk-jump macro-remove-unused', 'Remove Unused Definitions');
    remBtn.type = 'button';
    remBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const curSrc = app.src(f);
      const res = removeUnusedMacrosEdit(curSrc);
      if (app.pop) app.pop.returnCaret = null;
      if (app.pop) app.closePop();
      if (res.error) { toast(app, res.error); return; }
      commitFn(app, { f, a: kept && kept.p != null ? kept.p : 0, b: kept && kept.p != null ? kept.p : 0, fromSource: false }, res.edits, 'remove-unused-custom-macros');
      toast(app, 'Removed ' + res.removed + ' unused macro definition' + (res.removed === 1 ? '' : 's') + '.');
    });
    bar.append(info, remBtn);
    p.append(bar);
  }

  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Custom preamble macros');
  p.append(list);

  // Show unused macros first so power users spot them immediately
  const ordered = [...macros].sort((x, y) => (x.uses === 0 ? 0 : 1) - (y.uses === 0 ? 0 : 1) || x.start - y.start);
  const ui = [];
  let selIdx = 0;
  for (const m of ordered) {
    const isUnused = m.uses === 0;
    const row = mk('div', 'chk-row macro-audit-row' + (isUnused ? ' macro-unused' : ' macro-used'));
    row.dataset.macro = m.name;
    row.dataset.unused = isUnused ? '1' : '0';
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.append(
      mk('div', 'chk-title', m.cmd + (isUnused ? '  [UNUSED]' : '')),
      mk('div', 'chk-detail', (isUnused ? '0 uses' : m.uses + ' use' + (m.uses === 1 ? '' : 's')) + ' \u00b7 ' + m.kind + ' \u00b7 line ' + m.line)
    );
    row.append(main);
    const go = () => jumpTo(app, kept, f, m.start);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to ' + m.cmd);
    btn.addEventListener('click', (e) => { e.stopPropagation(); go(); });
    row.append(btn);
    row.addEventListener('click', () => go());
    list.append(row);
    ui.push({ el: row, go });
  }

  const syncSel = () => ui.forEach((r, i) => {
    r.el.classList.toggle('on', i === selIdx);
    r.el.setAttribute('aria-selected', i === selIdx ? 'true' : 'false');
    r.el.tabIndex = i === selIdx ? 0 : -1;
  });

  p.append(mk('div', 'chk-foot', 'Up/Down to select \u00b7 Enter to jump \u00b7 Esc to close'));
  p.addEventListener('keydown', (e) => {
    if (!ui.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : ui.length - 1)) % ui.length;
      syncSel();
      ui[selIdx].el.focus({ preventScroll: true });
      ui[selIdx].el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      if (document.activeElement && document.activeElement.classList.contains('macro-remove-unused')) return;
      e.preventDefault();
      ui[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (ui.length) ui[0].el.focus({ preventScroll: true }); });
  return true;
}

// 3. Cycle Math Accent on Symbol at Caret (\hat -> \tilde -> \bar -> \vec -> \dot -> plain)
function findEnclosingAccent(src, lo, hi) {
  const masked = maskIgnored(src);
  const re = /\\(hat|tilde|bar|vec|dot)(?![A-Za-z])/g;
  let best = null;
  for (let m; (m = re.exec(masked));) {
    const start = m.index;
    const name = m[1];
    let k = start + m[0].length;
    while (k < masked.length && /[ \t]/.test(masked[k])) k++;
    if (masked[k] !== '{') continue;
    const close = matchDelim(masked, k, '{', '}');
    if (close < 0) continue;
    const end = close + 1;
    if (start <= lo && hi <= end) {
      if (!best || (end - start) < (best.end - best.start)) {
        best = { start, end, name, inner: src.slice(k + 1, close) };
      }
    }
  }
  return best;
}

function findSymbolAtCaret(src, pos) {
  // Check if caret is on or immediately after a \command (e.g. \alpha, \theta)
  let s = pos;
  let e = pos;
  while (s > 0 && /[A-Za-z]/.test(src[s - 1])) s--;
  while (e < src.length && /[A-Za-z]/.test(src[e])) e++;
  if (s > 0 && src[s - 1] === '\\' && e > s) {
    return { s: s - 1, e };
  }
  // Single alphanumeric symbol: prefer character at caret if inside a token, or right before caret
  if (pos > 0 && /[A-Za-z0-9]/.test(src[pos - 1]) && (pos >= src.length || !/[A-Za-z0-9]/.test(src[pos]))) {
    return { s: pos - 1, e: pos };
  }
  if (pos < src.length && /[A-Za-z0-9]/.test(src[pos])) {
    return { s: pos, e: pos + 1 };
  }
  if (pos > 0 && /[A-Za-z0-9]/.test(src[pos - 1])) {
    return { s: pos - 1, e: pos };
  }
  return null;
}

export function cycleMathAccentEdit(src, a, b) {
  let lo = Math.min(a, b);
  let hi = Math.max(a, b);

  // Check if caret/selection is inside or matching an existing math accent
  const enc = findEnclosingAccent(src, lo, hi);
  if (enc) {
    const idx = MATH_ACCENTS.indexOf(enc.name);
    const next = idx >= 0 && idx < MATH_ACCENTS.length - 1 ? MATH_ACCENTS[idx + 1] : null;
    if (next) {
      const repl = '\\' + next + '{' + enc.inner + '}';
      return {
        edits: [{ s: enc.start, e: enc.end, t: repl }],
        oldAccent: enc.name,
        nextAccent: next,
        caret: enc.start + ('\\' + next + '{').length + enc.inner.length,
      };
    }
    return {
      edits: [{ s: enc.start, e: enc.end, t: enc.inner }],
      oldAccent: enc.name,
      nextAccent: null,
      caret: enc.start + enc.inner.length,
    };
  }

  // Non-empty selection: wrap trimmed selection in \hat{...}
  if (hi > lo) {
    while (lo < hi && /\s/.test(src[lo])) lo++;
    while (hi > lo && /\s/.test(src[hi - 1])) hi--;
    if (hi > lo) {
      const inner = src.slice(lo, hi);
      const repl = '\\hat{' + inner + '}';
      return {
        edits: [{ s: lo, e: hi, t: repl }],
        oldAccent: null,
        nextAccent: 'hat',
        caret: lo + '\\hat{'.length + inner.length,
      };
    }
  }

  // Collapsed caret: find single symbol or Greek command
  const sym = findSymbolAtCaret(src, lo);
  if (!sym) {
    return { error: 'Place the caret on a symbol (e.g. x, \\theta) or select an expression to accent.' };
  }
  const inner = src.slice(sym.s, sym.e);
  const repl = '\\hat{' + inner + '}';
  return {
    edits: [{ s: sym.s, e: sym.e, t: repl }],
    oldAccent: null,
    nextAccent: 'hat',
    caret: sym.s + '\\hat{'.length + inner.length,
  };
}
