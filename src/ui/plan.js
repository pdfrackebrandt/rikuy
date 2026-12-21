// Pure-data UI decision engines for Rikuy (RUST-PLAN B-UI Phase 2):
// - planSearch: command/label search & ranking (Tell Me Alt+Q, QAT dialog, Customize Keyboard)
// - planOutline: navigation pane / outline tree visibility, collapse, filter & active heading resolution
// - planStatus: status bar & TeX compile status indicators (page X of Y, words, problems, save, TeX, zoom)
//
// When rust/ui (src/uinative.js) is loaded and active, Rust computes the plan;
// otherwise (before idle load, after a trap, or when forceJs is enabled) the JS reference runs.

import { nativePlanSearch, nativePlanOutline, nativePlanStatus } from '../uinative.js';

// ---- planSearch -----------------------------------------------------------------------------

const fold = (s) =>
  String(s == null ? '' : s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9+]+/g, ' ')
    .replace(/([a-z])([0-9])/g, '$1 $2')
    .trim();

const inOrder = (w, p) => {
  if (w.length < 2 || p[0] !== w[0]) return false;
  let k = 0;
  for (const ch of p) if (ch === w[k] && ++k === w.length) return true;
  return false;
};

export function jsPlanSearch(query, entries, max = 12) {
  const words = fold(query).split(' ').filter(Boolean).slice(0, 8);
  if (!words.length || !max || !entries.length) return [];
  const joined = words.join(' ');
  const out = [];
  for (let idx = 0; idx < entries.length; idx++) {
    const e = entries[idx];
    const names = e.names || [];
    let best = 0;
    for (let i = 0; i < names.length; i++) {
      const f = fold(names[i]);
      if (!f) continue;
      const parts = f.split(' ');
      const own = i === 0 ? 5 : 0;
      if (words.every((w) => parts.some((p) => p.startsWith(w)))) {
        const whole = f === joined ? 4 : parts[0].startsWith(words[0]) ? 2 : 1;
        best = Math.max(best, whole * 10 + own - Math.min(4, parts.length - words.length));
        continue;
      }
      if (
        words.length === 1 &&
        words[0].length >= 2 &&
        parts.length >= words[0].length &&
        parts.map((p) => p[0]).join('').startsWith(words[0])
      ) {
        best = Math.max(best, 8 + own);
        continue;
      }
      if (words.every((w) => parts.some((p) => p.startsWith(w) || inOrder(w, p)))) {
        best = Math.max(best, 4 + own - Math.min(3, parts.length - words.length));
      }
    }
    if (!best) continue;
    const r = e.recentIdx == null ? -1 : e.recentIdx;
    const score = best + (r >= 0 ? 8 - Math.min(4, r) / 2 : 0);
    out.push({ idx, score, order: e.order | 0 });
  }
  out.sort((a, b) => b.score - a.score || a.order - b.order || a.idx - b.idx);
  return out.slice(0, max).map((x) => ({ idx: x.idx, score: x.score }));
}

export function planSearch(query, entries, max = 12) {
  return nativePlanSearch(query, entries, max) ?? jsPlanSearch(query, entries, max);
}

// ---- planOutline ----------------------------------------------------------------------------

export function jsPlanOutline(rows, opts = {}) {
  const levels = opts.levels == null ? 9 : opts.levels;
  const withText = !!opts.withText;
  const activeMode = opts.activeMode || 0;
  const filterActive = !!opts.filterActive;
  const threshold = opts.threshold == null ? 0 : +opts.threshold;
  const caretFile = opts.caretFile == null ? 0 : (opts.caretFile | 0);
  const caretOffset = opts.caretOffset == null ? 0 : (opts.caretOffset | 0);

  let kept = [];
  let topLevel = 255;
  let hasHeading = false;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (r.isHeading) {
      if (r.valid === false || r.level > levels) continue;
      hasHeading = true;
      if (r.level < topLevel) topLevel = r.level;
    } else if (!withText) {
      continue;
    }
    kept.push({ r, origIdx: i });
  }
  if (!hasHeading) topLevel = 1;

  if (filterActive && kept.length) {
    const keepMask = new Array(kept.length).fill(false);
    let needAncestorBelow = null;
    for (let i = kept.length - 1; i >= 0; i--) {
      const r = kept[i].r;
      if (r.filterMatch) {
        keepMask[i] = true;
        needAncestorBelow = r.isHeading
          ? needAncestorBelow == null ? r.level : Math.min(needAncestorBelow, r.level)
          : 255;
      } else if (r.isHeading && needAncestorBelow != null && r.level < needAncestorBelow) {
        keepMask[i] = true;
        needAncestorBelow = r.level;
      }
    }
    kept = kept.filter((_, i) => keepMask[i]);
    hasHeading = false;
    topLevel = 255;
    for (const item of kept) {
      if (item.r.isHeading) {
        hasHeading = true;
        if (item.r.level < topLevel) topLevel = item.r.level;
      }
    }
    if (!hasHeading) topLevel = 1;
  }

  const empty = !hasHeading && !withText;
  if (empty || !kept.length) {
    return { topLevel, empty, activeVisIdx: -1, activeHeadIdx: -1, visible: [] };
  }

  const visible = [];
  let hideTo = null;
  let depth = 0;
  let activeVisIdx = -1;
  let activeHeadIdx = -1;
  let headCounter = 0;

  for (let i = 0; i < kept.length; i++) {
    const { r, origIdx } = kept[i];
    if (r.isHeading) {
      if (hideTo != null && r.level <= hideTo) hideTo = null;
      depth = Math.min(5, Math.max(0, r.level - topLevel));
    }
    if (!filterActive && hideTo != null) continue;

    const visIdx = visible.length;
    if (r.isHeading) {
      const nxt = i + 1 < kept.length ? kept[i + 1].r : null;
      const hasToggle = !!nxt && !(nxt.isHeading && nxt.level <= r.level);
      const collapsed = !filterActive && hasToggle && !!r.collapsed;
      const levelClass = Math.min(3, Math.max(0, r.level - topLevel));
      visible.push({
        rowIdx: origIdx,
        indent: depth,
        ariaLevel: depth + 1,
        levelClass,
        isHeading: true,
        hasToggle,
        collapsed,
      });
      const isActive =
        activeMode === 1 ? !!r.connected && +r.top < threshold
          : activeMode === 2 ? (r.fileId | 0) === caretFile && (r.offset | 0) <= caretOffset
          : false;
      if (isActive) {
        activeVisIdx = visIdx;
        activeHeadIdx = headCounter;
      }
      headCounter++;
      if (collapsed) hideTo = r.level;
    } else {
      visible.push({
        rowIdx: origIdx,
        indent: depth + 1,
        ariaLevel: depth + 2,
        levelClass: 0,
        isHeading: false,
        hasToggle: false,
        collapsed: false,
      });
    }
  }
  return { topLevel, empty, activeVisIdx, activeHeadIdx, visible };
}

export function planOutline(rows, opts = {}) {
  return nativePlanOutline(rows, opts) ?? jsPlanOutline(rows, opts);
}

// ---- planStatus -----------------------------------------------------------------------------

const ENGINE_LABEL = {
  pdflatex: 'pdfLaTeX',
  xelatex: 'XeLaTeX',
  lualatex: 'LuaLaTeX',
  latex: 'LaTeX (dvips)',
};
const ENGINE_BY_CODE = [null, 'pdfLaTeX', 'XeLaTeX', 'LuaLaTeX', 'LaTeX (dvips)'];
const SAVE_BY_CODE = ['kept', 'saved', 'partial', 'failed', 'dirty', 'custom'];
const TEX_BY_CODE = [
  'idle', 'index', 'engine', 'compile-engine', 'core', 'fetch',
  'pass', 'driver', 'tool', 'tool-fetch', 'bibtex', 'biber-fetch', 'biber',
];

const fmtComma = (n) => Math.max(0, n | 0).toLocaleString('en-US');
const fmtMB = (b) => {
  const v = Number.isFinite(b) && b >= 0 ? b : 0;
  return (v / 1e6).toFixed(v < 1e7 ? 1 : 0) + ' MB';
};

export function jsPlanStatus(input = {}) {
  const pageCount = Math.max(0, input.pageCount | 0);
  const rawPage = Math.max(0, input.rawPage | 0);
  const pageNum = Math.min(pageCount, rawPage || 1);
  const pageText = 'Page ' + pageNum + ' of ' + pageCount;

  const totalWords = Math.max(0, input.totalWords | 0);
  const selWords = Math.max(0, input.selWords | 0);
  const totalFmt = fmtComma(totalWords);
  const wordsText = input.hasSelection
    ? fmtComma(selWords) + ' of ' + totalFmt + ' words'
    : totalFmt + ' words';

  const totalProblems = Math.max(0, input.totalProblems | 0);
  const seriousProblems = Math.max(0, input.seriousProblems | 0);
  const warnHidden = totalProblems === 0;
  const warnText = seriousProblems
    ? seriousProblems + (seriousProblems === 1 ? ' problem' : ' problems')
    : totalProblems + (totalProblems === 1 ? ' command shown as source' : ' commands shown as source');
  const navBadge = totalProblems ? String(totalProblems) : '';

  const saveState = typeof input.saveState === 'number'
    ? (SAVE_BY_CODE[input.saveState] || 'custom')
    : (input.saveState || 'kept');
  const outName = input.singleFile ? 'the .tex' : 'the .zip';
  let saveText, saveQuiet;
  if (saveState === 'kept') {
    saveText = 'Kept in this browser'; saveQuiet = true;
  } else if (saveState === 'saved') {
    saveText = 'Saved in this browser'; saveQuiet = true;
  } else if (saveState === 'partial') {
    saveText = 'Text kept in this browser, figures not. Save ' + outName + '.'; saveQuiet = false;
  } else if (saveState === 'failed') {
    saveText = 'Not kept in this browser. Save ' + outName + '.'; saveQuiet = false;
  } else if (saveState === 'dirty') {
    saveText = 'Unsaved changes'; saveQuiet = false;
  } else {
    saveText = input.customSave == null ? '' : String(input.customSave);
    const t = saveText.trim();
    saveQuiet = !t || t === 'Kept in this browser' || t === 'Saved in this browser';
  }

  const texKind = typeof input.texKind === 'number'
    ? (TEX_BY_CODE[input.texKind] || 'idle')
    : (input.texKind || 'idle');
  const eng = typeof input.texEngine === 'number'
    ? ENGINE_BY_CODE[input.texEngine]
    : (ENGINE_LABEL[input.texEngine] || null);
  const passNo = Math.max(0, input.passNo | 0);
  const gotBytes = input.gotBytes == null ? 0 : +input.gotBytes;
  const totalBytes = input.totalBytes == null ? 0 : +input.totalBytes;
  const tool = input.tool == null ? '' : String(input.tool);

  let texLabel = 'LaTeX';
  let texAnnounce = null;
  let texProgressPct = -1;
  let texBarHidden = false;
  let texBarBusy = true;

  if (texKind === 'idle' || texKind === 'none') {
    texLabel = 'LaTeX'; texBarHidden = true; texBarBusy = false;
  } else if (texKind === 'index') {
    texLabel = 'Starting TeX\u2026';
  } else if (texKind === 'engine') {
    texLabel = 'Downloading TeX Live, once: ' + fmtMB(gotBytes) + ' of ' + fmtMB(totalBytes);
    texAnnounce = 'Downloading TeX Live, once\u2026';
    if (totalBytes > 0 && Number.isFinite(gotBytes) && Number.isFinite(totalBytes)) {
      texProgressPct = Math.round((gotBytes / totalBytes) * 100);
      texBarBusy = false;
    }
  } else if (texKind === 'compile-engine') {
    texLabel = 'Preparing TeX\u2026';
  } else if (texKind === 'core') {
    texLabel = 'Loading LaTeX\u2026';
  } else if (texKind === 'fetch') {
    texLabel = 'Fetching packages\u2026';
  } else if (texKind === 'pass') {
    texLabel = (eng ? eng + ': t' : 'T') + 'ypesetting' + (passNo > 1 ? ', pass ' + passNo : '') + '\u2026';
  } else if (texKind === 'driver') {
    texLabel = 'Writing the PDF (' + (tool || 'xdvipdfmx') + ')\u2026';
  } else if (texKind === 'tool') {
    texLabel = 'Running ' + tool + '\u2026';
  } else if (texKind === 'tool-fetch') {
    texLabel = 'Fetching ' + tool + ', once\u2026';
  } else if (texKind === 'bibtex') {
    texLabel = 'Bibliography\u2026';
  } else if (texKind === 'biber-fetch') {
    texLabel = 'Fetching biber for biblatex, once\u2026';
  } else if (texKind === 'biber') {
    texLabel = 'Bibliography (biber)\u2026';
  } else {
    texLabel = 'LaTeX'; texBarHidden = true; texBarBusy = false;
  }
  if (texAnnounce == null) texAnnounce = texLabel;

  const px = input.px == null ? (96 / 72.27) : +input.px;
  const pxPerPt = input.pxPerPt == null ? (96 / 72.27) : +input.pxPerPt;
  const zoomPct = pxPerPt > 0 && Number.isFinite(px) && Number.isFinite(pxPerPt)
    ? Math.round((px / pxPerPt) * 100)
    : 100;
  const zoomSlider = Math.max(25, Math.min(400, zoomPct));
  const zoomText = zoomPct + '%';

  return {
    pageNum,
    pageText,
    wordsText,
    warnHidden,
    warnText,
    navBadge,
    saveText,
    saveQuiet,
    texLabel,
    texAnnounce,
    texProgressPct,
    texBarHidden,
    texBarBusy,
    zoomPct,
    zoomSlider,
    zoomText,
  };
}

export function planStatus(input = {}) {
  return nativePlanStatus(input) ?? jsPlanStatus(input);
}
