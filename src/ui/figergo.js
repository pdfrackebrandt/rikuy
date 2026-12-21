// Power-user UI/UX wave 35: Graphics, Subfigures & Caption Audits (Tell Me only).
//   - Insert 2-Panel Side-by-Side Subfigure Block (subcaption)
//   - Cycle \includegraphics Width Preset (0.5\textwidth -> 0.75\textwidth -> 0.9\textwidth -> \linewidth)
//   - Audit Figures & Tables Missing Captions/Labels or Bad Label Order (Modal)

import { maskIgnored } from './refinspector.js';
import { mk } from './dom.js';

export const WIDTH_PRESETS = ['0.5\\textwidth', '0.75\\textwidth', '0.9\\textwidth', '\\linewidth'];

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

// 1. Insert 2-Panel Side-by-Side Subfigure Block (subcaption)
export function insertSubfigureGridEdit(src, a, b) {
  const masked = maskIgnored(src);
  let lo = Math.min(a, b);
  let hi = Math.max(a, b);

  // If caret is in the preamble, insert right after \begin{document}
  const beginDoc = /\\begin\s*\{document\}/.exec(masked);
  if (beginDoc && lo < beginDoc.index + beginDoc[0].length) {
    lo = beginDoc.index + beginDoc[0].length;
    hi = lo;
  }

  const block = [
    '\\begin{figure}[htbp]',
    '  \\centering',
    '  \\begin{subfigure}[t]{0.48\\textwidth}',
    '    \\centering',
    '    \\includegraphics[width=\\linewidth]{example-image-a}',
    '    \\caption{First panel caption.}',
    '    \\label{fig:sub-a}',
    '  \\end{subfigure}\\hfill',
    '  \\begin{subfigure}[t]{0.48\\textwidth}',
    '    \\centering',
    '    \\includegraphics[width=\\linewidth]{example-image-b}',
    '    \\caption{Second panel caption.}',
    '    \\label{fig:sub-b}',
    '  \\end{subfigure}',
    '  \\caption{Overall two-panel figure caption.}',
    '  \\label{fig:two-panel}',
    '\\end{figure}',
  ].join('\n');

  const before = src.slice(0, lo);
  const after = src.slice(hi);
  const prefix = before.length === 0 ? '' : (before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n');
  const suffix = after.length === 0 ? '\n' : (after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n');
  const text = prefix + block + suffix;

  const hasSubcaption = /\\usepackage(?:\[[^\]]*\])?\{[^}]*\bsubcaption\b[^}]*\}/.test(masked);
  const caretOffset = lo + prefix.length + block.indexOf('example-image-a');
  return {
    edits: [{ s: lo, e: hi, t: text }],
    needsSubcaption: !hasSubcaption,
    caret: caretOffset,
  };
}

// Scan all \includegraphics[*][opts]{path} commands in src.
export function scanIncludegraphics(src) {
  const masked = maskIgnored(src);
  const re = /\\includegraphics\*?/g;
  const out = [];
  for (let m; (m = re.exec(masked));) {
    const cmdStart = m.index;
    let k = cmdStart + m[0].length;
    while (k < masked.length && /[ \t]/.test(masked[k])) k++;
    let optStart = -1;
    let optEnd = -1;
    if (masked[k] === '[') {
      const close = matchDelim(masked, k, '[', ']');
      if (close < 0) continue;
      optStart = k;
      optEnd = close;
      k = close + 1;
      while (k < masked.length && /[ \t]/.test(masked[k])) k++;
    }
    if (masked[k] !== '{') continue;
    const pathClose = matchDelim(masked, k, '{', '}');
    if (pathClose < 0) continue;
    out.push({
      cmdStart,
      cmdEnd: pathClose + 1,
      optStart,
      optEnd,
      pathOpen: k,
      pathClose,
    });
  }
  return out;
}

// Split key=value options by top-level commas (preserving braces like trim={1 2 3 4}).
function splitOptions(raw) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c === '\\') { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}') depth = Math.max(0, depth - 1);
    else if (c === ',' && depth === 0) {
      parts.push({ s: start, e: i, text: raw.slice(start, i) });
      start = i + 1;
    }
  }
  parts.push({ s: start, e: raw.length, text: raw.slice(start) });
  return parts;
}

// 2. Cycle \includegraphics Width Preset
export function cycleIncludegraphicsWidthEdit(src, a, b) {
  const cmds = scanIncludegraphics(src);
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);

  // First check enclosing or overlapping \includegraphics
  let target = null;
  for (const c of cmds) {
    if (c.cmdStart <= lo && hi <= c.cmdEnd) { target = c; break; }
  }
  if (!target && hi > lo) {
    for (const c of cmds) {
      if (c.cmdStart < hi && c.cmdEnd > lo) { target = c; break; }
    }
  }
  // Fallback: any \includegraphics on the same line as the caret
  if (!target) {
    const lineStart = src.lastIndexOf('\n', lo - 1) + 1;
    const nl = src.indexOf('\n', lo);
    const lineEnd = nl < 0 ? src.length : nl;
    for (const c of cmds) {
      if (c.cmdStart >= lineStart && c.cmdStart <= lineEnd) { target = c; break; }
    }
  }
  if (!target) {
    return { error: 'Place the caret on a line with \\includegraphics{...} first.' };
  }

  // Case A: no [...] options yet -> insert [width=0.75\textwidth]
  if (target.optStart < 0) {
    const preset = '0.75\\textwidth';
    const ins = '[width=' + preset + ']';
    return {
      edits: [{ s: target.pathOpen, e: target.pathOpen, t: ins }],
      oldWidth: null,
      nextWidth: preset,
      caret: target.pathOpen + ins.length,
    };
  }

  // Case B: [...] options exist
  const rawOpts = src.slice(target.optStart + 1, target.optEnd);
  const trimmedOpts = rawOpts.trim();
  if (!trimmedOpts) {
    const preset = '0.75\\textwidth';
    const ins = 'width=' + preset;
    return {
      edits: [{ s: target.optStart + 1, e: target.optEnd, t: ins }],
      oldWidth: null,
      nextWidth: preset,
      caret: target.optStart + 1 + ins.length,
    };
  }

  const parts = splitOptions(rawOpts);
  for (const part of parts) {
    const m = /^(\s*width\s*=\s*)([\s\S]*?)(\s*)$/.exec(part.text);
    if (m) {
      const oldVal = m[2].trim();
      const idx = WIDTH_PRESETS.indexOf(oldVal);
      const nextWidth = idx >= 0 ? WIDTH_PRESETS[(idx + 1) % WIDTH_PRESETS.length] : WIDTH_PRESETS[0];
      const valStart = target.optStart + 1 + part.s + m[1].length;
      const valEnd = target.optStart + 1 + part.e - m[3].length;
      return {
        edits: [{ s: valStart, e: valEnd, t: nextWidth }],
        oldWidth: oldVal,
        nextWidth,
        caret: valStart + nextWidth.length,
      };
    }
  }

  // Has options (e.g. keepaspectratio, clip) but no width=... yet
  const preset = '0.75\\textwidth';
  const ins = 'width=' + preset + ', ';
  const insertAt = target.optStart + 1;
  return {
    edits: [{ s: insertAt, e: insertAt, t: ins }],
    oldWidth: null,
    nextWidth: preset,
    caret: insertAt + ins.length,
  };
}

// Replace inner subfigure/subtable blocks with spaces so outer float caption/label checks aren't fooled.
function maskInnerSubfloats(maskedSlice) {
  const re = /\\(begin|end)\s*\{(subfigure|subtable)\*?\}/g;
  const arr = maskedSlice.split('');
  const stack = [];
  for (let m; (m = re.exec(maskedSlice));) {
    if (m[1] === 'begin') {
      stack.push(m.index);
    } else if (stack.length) {
      const start = stack.pop();
      const end = m.index + m[0].length;
      for (let i = start; i < end; i++) {
        if (arr[i] !== '\n') arr[i] = ' ';
      }
    }
  }
  return arr.join('');
}

// 3. Audit Figures & Tables Missing Captions/Labels or Bad Label Order
export function auditFigureCaptionsLabels(src) {
  const masked = maskIgnored(src);
  const re = /\\(begin|end)\s*\{(figure\*?|table\*?)\}/g;
  const stack = [];
  const floats = [];
  for (let m; (m = re.exec(masked));) {
    const kind = m[1];
    const env = m[2];
    if (kind === 'begin') {
      stack.push({ env, start: m.index, bodyStart: m.index + m[0].length });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].env === env) {
          const open = stack.splice(i, 1)[0];
          floats.push({
            env,
            start: open.start,
            bodyStart: open.bodyStart,
            bodyEnd: m.index,
            end: m.index + m[0].length,
            line: lineOf(src, open.start),
          });
          break;
        }
      }
    }
  }
  floats.sort((x, y) => x.start - y.start);

  const issues = [];
  for (const fl of floats) {
    const outer = maskInnerSubfloats(masked.slice(fl.bodyStart, fl.bodyEnd));
    const capMatch = /\\caption\*?(?:\s*\[[^\]]*\])?\s*\{/.exec(outer);
    const labMatch = /\\label\s*\{/.exec(outer);
    if (!capMatch) {
      issues.push({
        kind: 'missing-caption',
        env: fl.env,
        pos: fl.start,
        line: fl.line,
        title: fl.env + ' (line ' + fl.line + '): missing \\caption{...}',
        detail: 'Add a \\caption{...} before \\label{...} so LaTeX can number this float.',
      });
    }
    if (!labMatch) {
      issues.push({
        kind: 'missing-label',
        env: fl.env,
        pos: fl.start,
        line: fl.line,
        title: fl.env + ' (line ' + fl.line + '): missing \\label{...}',
        detail: 'Add a \\label{...} after \\caption{...} so this float can be cross-referenced.',
      });
    }
    if (capMatch && labMatch && labMatch.index < capMatch.index) {
      const labPos = fl.bodyStart + labMatch.index;
      const labLine = lineOf(src, labPos);
      issues.push({
        kind: 'label-before-caption',
        env: fl.env,
        pos: labPos,
        line: labLine,
        title: fl.env + ' (line ' + labLine + '): \\label appears before \\caption',
        detail: 'Move \\label{...} after \\caption{...}; otherwise \\ref points to the enclosing section.',
      });
    }
  }
  return { floats, issues };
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

export function openFigureCaptionAuditModal(app) {
  if (!app || !app.files || !app.files.size) return false;
  const f = app.cur || app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const { floats, issues } = auditFigureCaptionsLabels(src);
  if (!floats.length) {
    toast(app, 'No figure or table environments found in this document.');
    return true;
  }
  if (!issues.length) {
    toast(app, (floats.length === 1 ? '1 figure/table float has' : 'All ' + floats.length + ' figure/table floats have') + ' captions and labels in the right order.');
    return true;
  }

  const kept = keptCaret(app);
  const p = app.makePop(null, 'pop-checklist pop-fig-audit', 'Figure & Table Caption/Label Audit');
  if (!p) return false;
  const W = Math.min(560, window.innerWidth - 16);
  app.pop.rect = { left: window.innerWidth / 2 - W / 2, right: window.innerWidth / 2 + W / 2, top: 56, bottom: 56, width: W, height: 0 };
  if (kept) app.pop.returnCaret = kept;

  const summary = mk(
    'div',
    'chk-summary',
    issues.length + ' issue' + (issues.length === 1 ? '' : 's') + ' across ' + floats.length + ' float' + (floats.length === 1 ? '' : 's')
  );
  summary.setAttribute('aria-live', 'polite');
  p.append(summary);

  const list = mk('div', 'chk-list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Figure and table caption/label audit issues');
  p.append(list);

  const ui = [];
  let selIdx = 0;
  for (const it of issues) {
    const row = mk('div', 'chk-row fig-audit-row');
    row.dataset.kind = it.kind;
    row.setAttribute('role', 'option');
    row.tabIndex = -1;
    const main = mk('div', 'chk-main');
    main.append(
      mk('div', 'chk-title', it.title),
      mk('div', 'chk-detail', it.detail)
    );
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
