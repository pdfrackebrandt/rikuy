// Power-user UI/UX wave 36: Submission & Journal Formatting Polish (Tell Me only).
//   - Toggle Double-Spacing (setspace \doublespacing)
//   - Toggle Referee Line Numbers (lineno \linenumbers)
//   - Audit Long Unbreakable Inline Math & Wide Tables (Modal)

import { maskIgnored } from './refinspector.js';
import { mk } from './dom.js';

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function lineOf(src, pos) {
  let n = 1;
  for (let i = 0; i < pos; i++) if (src[i] === '\n') n++;
  return n;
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

function wholeLineSpan(src, start, end) {
  const lineStart = src.lastIndexOf('\n', start - 1) + 1;
  const nl = src.indexOf('\n', end);
  const lineEnd = nl < 0 ? src.length : nl;
  const before = src.slice(lineStart, start);
  const after = src.slice(end, lineEnd);
  if (/^[ \t]*$/.test(before) && /^[ \t]*$/.test(after)) {
    return { s: lineStart, e: nl < 0 ? lineEnd : lineEnd + 1 };
  }
  return { s: start, e: end };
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

// 1. Toggle Double-Spacing (setspace \doublespacing)
export function toggleDoubleSpacingEdit(src) {
  const masked = maskIgnored(src);
  const beginDoc = /\\begin\s*\{document\}/.exec(masked);
  const preambleEnd = beginDoc ? beginDoc.index : src.length;
  const maskedPreamble = masked.slice(0, preambleEnd);

  const dsRe = /\\doublespacing(?![A-Za-z])/g;
  const dsMatches = [];
  for (let m; (m = dsRe.exec(maskedPreamble));) {
    dsMatches.push(wholeLineSpan(src, m.index, m.index + m[0].length));
  }

  if (dsMatches.length > 0) {
    const edits = dsMatches.map((sp) => ({ s: sp.s, e: sp.e, t: '' }));
    // Remove standalone \usepackage{setspace} if no other setspace commands are used
    const otherSetspace = /\\(?:onehalfspacing|singlespacing|setstretch)(?![A-Za-z])|\\begin\s*\{spacing\}/.test(masked);
    if (!otherSetspace) {
      const pkgRe = /\\usepackage(?:\[[^\]]*\])?\{\s*setspace\s*\}/g;
      for (let m; (m = pkgRe.exec(maskedPreamble));) {
        const sp = wholeLineSpan(src, m.index, m.index + m[0].length);
        if (!edits.some((e) => !(sp.e <= e.s || sp.s >= e.e))) {
          edits.push({ s: sp.s, e: sp.e, t: '' });
        }
      }
    }
    return { edits, enabled: false };
  }

  // Turn ON
  const hasSetspace = /\\usepackage(?:\[[^\]]*\])?\{[^}]*\bsetspace\b[^}]*\}/.test(maskedPreamble);
  const insPos = beginDoc ? beginDoc.index : 0;
  const before = src.slice(0, insPos);
  const prefix = before.length === 0 || before.endsWith('\n') ? '' : '\n';
  const lines = hasSetspace ? '\\doublespacing\n' : '\\usepackage{setspace}\n\\doublespacing\n';
  return {
    edits: [{ s: insPos, e: insPos, t: prefix + lines }],
    enabled: true,
  };
}

// 2. Toggle Referee Line Numbers (lineno \linenumbers)
export function toggleLineNumbersEdit(src) {
  const masked = maskIgnored(src);
  const beginDoc = /\\begin\s*\{document\}/.exec(masked);
  const preambleEnd = beginDoc ? beginDoc.index : src.length;
  const maskedPreamble = masked.slice(0, preambleEnd);

  const lnRe = /\\linenumbers(?![A-Za-z])/g;
  const lnMatches = [];
  for (let m; (m = lnRe.exec(masked));) {
    lnMatches.push(wholeLineSpan(src, m.index, m.index + m[0].length));
  }
  const pkgRe = /\\usepackage(?:\[[^\]]*\])?\{\s*lineno\s*\}/g;
  const pkgMatches = [];
  for (let m; (m = pkgRe.exec(maskedPreamble));) {
    pkgMatches.push(wholeLineSpan(src, m.index, m.index + m[0].length));
  }

  if (lnMatches.length > 0 || pkgMatches.length > 0) {
    const edits = [];
    const addNonOverlapping = (sp) => {
      if (!edits.some((e) => !(sp.e <= e.s || sp.s >= e.e))) {
        edits.push({ s: sp.s, e: sp.e, t: '' });
      }
    };
    for (const sp of lnMatches) addNonOverlapping(sp);
    const otherLineno = /\\(?:runninglinenumbers|pagewiselinenumbers|modulolinenumbers)(?![A-Za-z])/.test(masked);
    if (!otherLineno) {
      for (const sp of pkgMatches) addNonOverlapping(sp);
    }
    return { edits, enabled: false };
  }

  // Turn ON
  const hasLineno = /\\usepackage(?:\[[^\]]*\])?\{[^}]*\blineno\b[^}]*\}/.test(maskedPreamble);
  const edits = [];
  if (beginDoc) {
    if (!hasLineno) {
      const before = src.slice(0, beginDoc.index);
      const prefix = before.length === 0 || before.endsWith('\n') ? '' : '\n';
      edits.push({ s: beginDoc.index, e: beginDoc.index, t: prefix + '\\usepackage{lineno}\n' });
    }
    const afterPos = beginDoc.index + beginDoc[0].length;
    const after = src.slice(afterPos);
    const ins = after.startsWith('\n') ? '\n\\linenumbers' : '\n\\linenumbers\n';
    edits.push({ s: afterPos, e: afterPos, t: ins });
  } else {
    edits.push({ s: 0, e: 0, t: (hasLineno ? '' : '\\usepackage{lineno}\n') + '\\linenumbers\n' });
  }
  return { edits, enabled: true };
}

// 3. Audit Long Unbreakable Inline Math & Wide Tables (Modal)
export function countTabularColumns(colspec) {
  let count = 0;
  let i = 0;
  while (i < colspec.length) {
    const c = colspec[i];
    if (/\s|\|/.test(c)) { i++; continue; }
    if (c === '*') {
      i++;
      while (i < colspec.length && /\s/.test(colspec[i])) i++;
      if (colspec[i] === '{') {
        const nClose = matchDelim(colspec, i, '{', '}');
        if (nClose < 0) break;
        const n = parseInt(colspec.slice(i + 1, nClose).trim(), 10) || 0;
        i = nClose + 1;
        while (i < colspec.length && /\s/.test(colspec[i])) i++;
        if (colspec[i] === '{') {
          const sClose = matchDelim(colspec, i, '{', '}');
          if (sClose < 0) break;
          count += n * countTabularColumns(colspec.slice(i + 1, sClose));
          i = sClose + 1;
          continue;
        }
      }
      continue;
    }
    if (c === '@' || c === '!' || c === '>' || c === '<') {
      i++;
      while (i < colspec.length && /\s/.test(colspec[i])) i++;
      if (colspec[i] === '{') {
        const close = matchDelim(colspec, i, '{', '}');
        i = close < 0 ? colspec.length : close + 1;
      }
      continue;
    }
    if ((c === 'p' || c === 'm' || c === 'b') && colspec[i + 1] === '{') {
      count++;
      const close = matchDelim(colspec, i + 1, '{', '}');
      i = close < 0 ? colspec.length : close + 1;
      continue;
    }
    if (c === 'S' && colspec[i + 1] === '[') {
      count++;
      const close = matchDelim(colspec, i + 1, '[', ']');
      i = close < 0 ? colspec.length : close + 1;
      continue;
    }
    if (/[A-Za-z]/.test(c)) {
      count++;
      i++;
      if (colspec[i] === '{') {
        const close = matchDelim(colspec, i, '{', '}');
        if (close > i) i = close + 1;
      }
      continue;
    }
    i++;
  }
  return count;
}

export function auditOverfullRiskLines(src) {
  const masked = maskIgnored(src);
  const beginDoc = /\\begin\s*\{document\}/.exec(masked);
  const bodyStart = beginDoc ? beginDoc.index + beginDoc[0].length : 0;
  const risks = [];

  // A. Long inline math: $ ... $ > 80 chars (excluding $$ ... $$)
  let i = bodyStart;
  while (i < masked.length) {
    if (masked[i] === '\\') { i += 2; continue; }
    if (masked[i] === '$') {
      if (masked[i + 1] === '$') {
        // Skip display math $$ ... $$
        let j = i + 2;
        while (j < masked.length - 1) {
          if (masked[j] === '\\') { j += 2; continue; }
          if (masked[j] === '$' && masked[j + 1] === '$') { j += 2; break; }
          j++;
        }
        i = j;
        continue;
      }
      let j = i + 1;
      while (j < masked.length) {
        if (masked[j] === '\\') { j += 2; continue; }
        if (masked[j] === '$') break;
        j++;
      }
      if (j < masked.length && masked[j] === '$') {
        const inner = src.slice(i + 1, j);
        if (inner.length > 80) {
          const line = lineOf(src, i);
          const preview = inner.replace(/\s+/g, ' ').trim().slice(0, 64);
          risks.push({
            kind: 'long-inline-math',
            pos: i,
            line,
            length: inner.length,
            title: 'Line ' + line + ': long inline math (' + inner.length + ' chars)',
            detail: '$' + preview + (inner.length > 64 ? '\u2026' : '') + '$',
          });
        }
        i = j + 1;
        continue;
      }
    }
    i++;
  }

  // B. Long \texttt{...} / \url{...} > 60 chars
  const ttRe = /\\(texttt|url)\s*\{/g;
  ttRe.lastIndex = bodyStart;
  for (let m; (m = ttRe.exec(masked));) {
    const braceOpen = m.index + m[0].length - 1;
    const close = matchDelim(masked, braceOpen, '{', '}');
    if (close < 0) continue;
    const inner = src.slice(braceOpen + 1, close);
    if (inner.length > 60) {
      const line = lineOf(src, m.index);
      const preview = inner.replace(/\s+/g, ' ').trim().slice(0, 56);
      risks.push({
        kind: 'long-tt-url',
        pos: m.index,
        line,
        cmd: m[1],
        length: inner.length,
        title: 'Line ' + line + ': long \\' + m[1] + '{...} (' + inner.length + ' chars)',
        detail: preview + (inner.length > 56 ? '\u2026' : ''),
      });
    }
  }

  // C. Wide tabular environments (>= 7 columns without resizebox/scriptsize/footnotesize/small)
  const tabRe = /\\begin\s*\{(tabular\*?|tabularx)\}/g;
  tabRe.lastIndex = bodyStart;
  const protectRe = /\\(?:resizebox|scriptsize|footnotesize|small)(?![A-Za-z])/;
  for (let m; (m = tabRe.exec(masked));) {
    const env = m[1];
    let k = m.index + m[0].length;
    while (k < masked.length && /\s/.test(masked[k])) k++;
    // tabular* and tabularx take a {width} argument before optional [pos] and {colspec}
    if (env === 'tabular*' || env === 'tabularx') {
      if (masked[k] !== '{') continue;
      const wClose = matchDelim(masked, k, '{', '}');
      if (wClose < 0) continue;
      k = wClose + 1;
      while (k < masked.length && /\s/.test(masked[k])) k++;
    }
    if (masked[k] === '[') {
      const oClose = matchDelim(masked, k, '[', ']');
      if (oClose < 0) continue;
      k = oClose + 1;
      while (k < masked.length && /\s/.test(masked[k])) k++;
    }
    if (masked[k] !== '{') continue;
    const cClose = matchDelim(masked, k, '{', '}');
    if (cClose < 0) continue;
    const colspec = src.slice(k + 1, cClose);
    const cols = countTabularColumns(colspec);
    if (cols < 7) continue;

    // Check enclosing table environment or preceding 240 chars for protection
    const lookbackStart = Math.max(bodyStart, m.index - 240);
    let contextSlice = masked.slice(lookbackStart, m.index);
    const tableBeginIdx = masked.lastIndexOf('\\begin{table', m.index);
    if (tableBeginIdx >= bodyStart) {
      const tableEndBetween = masked.indexOf('\\end{table', tableBeginIdx);
      if (tableEndBetween < 0 || tableEndBetween > m.index) {
        contextSlice = masked.slice(tableBeginIdx, m.index);
      }
    }
    if (protectRe.test(contextSlice)) continue;

    const line = lineOf(src, m.index);
    risks.push({
      kind: 'wide-tabular',
      pos: m.index,
      line,
      cols,
      env,
      title: 'Line ' + line + ': wide ' + env + ' (' + cols + ' columns)',
      detail: 'Unprotected wide table; consider \\resizebox{\\textwidth}{!}{...} or \\small / \\footnotesize / \\scriptsize.',
    });
  }

  risks.sort((x, y) => x.pos - y.pos);
  return risks;
}

export function openOverfullRiskAuditModal(app) {
  if (!app || !app.files || !app.files.size) return false;
  const f = app.cur || app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;

  const risks = auditOverfullRiskLines(src);
  if (!risks.length) {
    toast(app, 'No overfull-hbox risks found in inline math, \\texttt/\\url, or tables.');
    return true;
  }

  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-overfull-audit', 'Overfull-Hbox Risk Audit');
  if (!p) return false;
  const W = Math.min(580, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summary = mk(
    'div',
    'chk-summary',
    risks.length + ' overfull-hbox risk' + (risks.length === 1 ? '' : 's') + ' found'
  );
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);

  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Overfull-hbox risk items');
  p.append(list);

  const ui = [];
  let selIdx = 0;
  for (const it of risks) {
    const row = mk('div', 'chk-row overfull-row');
    row.dataset.kind = it.kind;
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.append(mk('div', 'chk-title', it.title), mk('div', 'chk-detail', it.detail));
    row.append(main);
    const go = () => jumpTo(app, kept, f, it.pos);
    const btn = mk('button', 'chk-jump', 'Jump');
    btn.type = 'button';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Jump to ' + it.title);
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
      e.preventDefault();
      ui[selIdx].go();
    }
  });
  syncSel();
  app.positionPop();
  requestAnimationFrame(() => { if (ui.length) ui[0].el.focus({ preventScroll: true }); });
  return true;
}
