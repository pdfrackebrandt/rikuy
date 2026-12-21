// Oracle & contract tests for rust/ui (tex/vendor/ui/rikuy-ui.wasm.b64, RUST-PLAN B-UI Phase 1).
// Holds Rust/Wasm JSON-for-JSON identical to the JavaScript ribbon paint-list reference across
// all ribbon tabs, formatting & cursor contexts, gallery states, layout packing, responsive fit
// plans, touch fold-set searches, 600+ seeded random state vectors, planted wrong-answer check,
// forceJs toggle, and planted Wasm trap fallback.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadUi, unloadUi, uiOn, uiLoaded, uiStats, setUiForceJs, uiForceJs,
  nativePlanRove, nativePlanSync, nativePlanGallery, nativePlanPack,
  nativePlanTwoLines, nativePlanFit, nativePlanFoldSets,
  nativePlanSearch, nativePlanOutline, nativePlanStatus,
} from '../src/uinative.js';
import {
  jsPlanSearch, planSearch, jsPlanOutline, planOutline, jsPlanStatus, planStatus,
} from '../src/ui/plan.js';
import {
  jsPlanRove, jsPlanSync, jsPlanGallery, jsPlanPack,
  jsPlanTwoLines, jsPlanFit, jsPlanFoldSets,
  planRove, planSync, planGallery, planPack,
  planTwoLines, planFit, planFoldSets,
} from '../src/ribbon/paint.js';
import { TABS } from '../src/ribbon/order.js';
import { LAYOUT, readLine } from '../src/ribbon/layout.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WASM_B64 = path.join(ROOT, 'tex/vendor/ui/rikuy-ui.wasm.b64');
const WASM = Buffer.from(fs.readFileSync(WASM_B64, 'utf8'), 'base64');

assert.equal(WASM.subarray(0, 4).toString('hex'), '0061736d', 'rikuy-ui.wasm.b64 must decode to Wasm');
assert.equal(await loadUi(WASM), true, 'loadUi(WASM) must succeed');
assert.equal(uiOn(), true, 'uiOn() must be true after load');
assert.equal(uiLoaded(), true, 'uiLoaded() must be true after load');

// Seeded xorshift32 PRNG for deterministic fuzzing
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17; s >>>= 0;
    s ^= s << 5; s >>>= 0;
    return s / 0x100000000;
  };
}

let checks = 0;
function eq(label, jsRes, rsRes) {
  assert.equal(JSON.stringify(rsRes), JSON.stringify(jsRes), label);
  checks++;
}

// 1. Contextual tabs + command buttons + roving tabindex (planSync & planRove)
{
  const scenarios = [
    {
      name: 'paragraph/home',
      activeCtxIdx: -1,
      ctxTabs: Array.from({ length: 7 }, () => ({ currentlyHidden: true, active: false })),
      buttons: [
        { enabled: true, hasSplit: false, menuWhenOff: false, pressed: true },
        { enabled: true, hasSplit: true, menuWhenOff: false, pressed: false },
        { enabled: false, hasSplit: true, menuWhenOff: true, pressed: null },
        { enabled: false, hasSplit: true, menuWhenOff: false, pressed: null },
      ],
      rove: [
        { visible: false, off: false, isStop: false },
        { visible: true, off: true, isStop: true },
        { visible: true, off: false, isStop: false },
      ],
    },
    {
      name: 'table-leave/gone',
      activeCtxIdx: 0,
      ctxTabs: [
        { currentlyHidden: false, active: false },
        { currentlyHidden: false, active: false },
        { currentlyHidden: true, active: false },
      ],
      buttons: Array.from({ length: 51 }, (_, i) => ({
        enabled: i % 3 !== 0,
        hasSplit: i % 5 === 0,
        menuWhenOff: i % 10 === 0,
        pressed: i % 4 === 0 ? true : i % 4 === 1 ? false : null,
      })),
      rove: Array.from({ length: 20 }, (_, i) => ({
        visible: i >= 3,
        off: i < 5,
        isStop: i === 12,
      })),
    },
    {
      name: 'ctx-already-hidden/no-gone',
      activeCtxIdx: 1,
      ctxTabs: [
        { currentlyHidden: true, active: true },
        { currentlyHidden: true, active: false },
      ],
      buttons: [],
      rove: [],
    },
    {
      name: 'readonly/source-mode',
      activeCtxIdx: -1,
      ctxTabs: [{ currentlyHidden: false, active: false }],
      buttons: Array.from({ length: 336 }, (_, i) => ({
        enabled: false,
        hasSplit: i % 7 === 0,
        menuWhenOff: i % 14 === 0,
        pressed: null,
      })),
      rove: Array.from({ length: 40 }, () => ({ visible: true, off: true, isStop: false })),
    },
  ];
  for (const sc of scenarios) {
    eq('sync:' + sc.name, jsPlanSync(sc), nativePlanSync(sc));
    eq('rove:' + sc.name, jsPlanRove(sc.rove), nativePlanRove(sc.rove));
  }
}

// 2. Styles gallery & #rb-style select (planGallery)
{
  const articleLevels = [1, 2, 3, 4, 5, -99];
  const reportLevels = [0, 1, 2, 3, 4, 5];
  const sampleOpts = [
    { kind: 0, isCurrent: true, inTo: true },
    { kind: 1, isCurrent: false, inTo: false },
    { kind: 0, isCurrent: false, inTo: true },
    { kind: 0, isCurrent: false, inTo: false },
    { kind: 2, isCurrent: false, inTo: false },
    { kind: 3, isCurrent: false, inTo: false },
    { kind: 3, isCurrent: false, inTo: false },
  ];
  const galleryCases = [
    {
      name: 'article-plain-6tiles',
      on: true, code: false, rbFollow: true, hasWidths: true,
      nTiles: 6, rbStart: 0, prevListN: -1, toSize: 5, currentSlot: 0,
      hasValMask: 0b1101111111, hiddenMask: 0, inToMask: 0b1100011101,
      usedLevelsMask: 0b00000100, levelCodes: articleLevels,
      widths: [58, 52, 74, 74, 74, 74, 74, 0, 56, 54],
      options: sampleOpts,
    },
    {
      name: 'report-h4-unlocked-3tiles-latex-reorder',
      on: true, code: false, rbFollow: true, hasWidths: true,
      nTiles: 3, rbStart: 3, prevListN: 6, toSize: 7, currentSlot: 5,
      hasValMask: 0b1111111111, hiddenMask: 0b0000000000, inToMask: 0b1111111101,
      usedLevelsMask: 0b00011110, levelCodes: reportLevels,
      widths: [58, 52, 74, 74, 74, 74, 74, 74, 56, 54],
      options: sampleOpts.map((o, i) => i === 1 ? { ...o, isCurrent: true } : o),
    },
    {
      name: 'code-armed-no-at-no-widths',
      on: false, code: true, rbFollow: false, hasWidths: false,
      nTiles: 5, rbStart: 2, prevListN: 7, toSize: 1, currentSlot: 8,
      hasValMask: 0b1101111111, hiddenMask: 0b1000000000, inToMask: 0b0100000000,
      usedLevelsMask: 0, levelCodes: articleLevels,
      widths: null,
      options: sampleOpts.map((o, i) => i === 4 ? { ...o, isCurrent: true } : o),
    },
    {
      name: 'readonly-empty-to',
      on: false, code: false, rbFollow: false, hasWidths: false,
      nTiles: 4, rbStart: 99, prevListN: 5, toSize: 0, currentSlot: -1,
      hasValMask: 0b1100011111, hiddenMask: 0b0000000100, inToMask: 0,
      usedLevelsMask: 0, levelCodes: articleLevels,
      widths: null,
      options: sampleOpts,
    },
  ];
  for (const gc of galleryCases) {
    eq('gallery:' + gc.name, jsPlanGallery(gc), nativePlanGallery(gc));
  }
}

// 3. Real ribbon layout packing & two-line button labels (planPack & planTwoLines)
for (const [tabId, groups] of Object.entries(LAYOUT)) {
  for (const [grpId, lines] of Object.entries(groups)) {
    const parsed = [];
    let brk = false;
    for (const s of lines) {
      const l = readLine(s);
      if (l.brk) { brk = true; continue; }
      parsed.push({ big: l.size === 'L' || l.size === 'T', brk });
      brk = false;
      if (l.shown) eq('twoLines:' + tabId + '/' + grpId + '/' + l.id, jsPlanTwoLines(l.shown), nativePlanTwoLines(l.shown));
    }
    eq('pack:' + tabId + '/' + grpId + '/wide', jsPlanPack(parsed, false), nativePlanPack(parsed, false));
    eq('pack:' + tabId + '/' + grpId + '/small', jsPlanPack(parsed, true), nativePlanPack(parsed, true));
  }
}
for (const label of ['', 'Bold', 'Table of Contents', 'Insert Citation', 'Update Table of Contents', 'A B C D E F', 'Ελληνικά κείμενο δοκιμή', 'Left  Right']) {
  eq('twoLines:' + label, jsPlanTwoLines(label), nativePlanTwoLines(label));
}

// 4. Responsive fit planner across every real tab in TABS under all viewport flag combinations
for (const T of TABS) {
  const groups = T.groups.map((g) => ({
    rank: g.rank,
    spare: !!g.spare,
    lay: !!(LAYOUT[T.id] && LAYOUT[T.id][g.id]),
    itemCount: LAYOUT[T.id] && LAYOUT[T.id][g.id] ? LAYOUT[T.id][g.id].filter((s) => s !== '|').length : 4,
  }));
  const gal = T.id === 'home';
  for (const wide of [false, true]) {
    for (const wideLay of [false, true]) {
      for (const foldsGroups of [false, true]) {
        const flags = { gal, wide, wideLay, foldsGroups };
        eq('fit:' + T.id + '/' + wide + '/' + wideLay + '/' + foldsGroups, jsPlanFit(groups, flags), nativePlanFit(groups, flags));
      }
    }
  }
}

// 5. Fold-set subset search edge cases
eq('foldSets:empty', jsPlanFoldSets([], 50), nativePlanFoldSets([], 50));
eq('foldSets:>12', jsPlanFoldSets(Array.from({ length: 13 }, (_, i) => ({ gain: 30, c: 2, n: 1, at: i })), 50), nativePlanFoldSets(Array.from({ length: 13 }, (_, i) => ({ gain: 30, c: 2, n: 1, at: i })), 50));

// 6. 600+ seeded random state vectors spanning all 7 functions
{
  const rnd = makeRng(0x20261220);
  const ri = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));

  for (let t = 0; t < 150; t++) {
    const nCtx = ri(0, 9), nBtns = ri(0, 60), nRove = ri(0, 40);
    const input = {
      activeCtxIdx: rnd() < 0.4 && nCtx > 0 ? ri(0, nCtx - 1) : -1,
      ctxTabs: Array.from({ length: nCtx }, () => ({ currentlyHidden: rnd() < 0.5, active: rnd() < 0.5 })),
      buttons: Array.from({ length: nBtns }, () => {
        const pr = rnd();
        return {
          enabled: rnd() < 0.7,
          hasSplit: rnd() < 0.3,
          menuWhenOff: rnd() < 0.25,
          pressed: pr < 0.33 ? null : pr < 0.66 ? false : true,
        };
      }),
      rove: Array.from({ length: nRove }, () => ({
        visible: rnd() < 0.75,
        off: rnd() < 0.3,
        isStop: false,
      })),
    };
    if (nRove > 0 && rnd() < 0.7) input.rove[ri(0, nRove - 1)].isStop = true;
    eq('fuzz:sync:' + t, jsPlanSync(input), nativePlanSync(input));
    eq('fuzz:rove:' + t, jsPlanRove(input.rove), nativePlanRove(input.rove));
  }

  for (let t = 0; t < 150; t++) {
    const hasValMask = (ri(1, 0x3ff) | 1);
    const nOpts = ri(0, 18);
    const input = {
      on: rnd() < 0.75,
      code: rnd() < 0.25,
      rbFollow: rnd() < 0.5,
      hasWidths: rnd() < 0.7,
      nTiles: ri(3, 6),
      rbStart: ri(0, 9),
      prevListN: rnd() < 0.2 ? -1 : ri(0, 10),
      toSize: ri(0, 10),
      currentSlot: rnd() < 0.15 ? -1 : ri(0, 9),
      hasValMask,
      hiddenMask: ri(0, 0x3ff),
      inToMask: ri(0, 0x3ff),
      usedLevelsMask: ri(0, 0x7f),
      levelCodes: Array.from({ length: 6 }, () => rnd() < 0.15 ? -99 : ri(-1, 5)),
      widths: Array.from({ length: 10 }, () => Math.round(rnd() * 900) / 10),
      options: Array.from({ length: nOpts }, () => ({
        kind: ri(0, 3),
        isCurrent: rnd() < 0.15,
        inTo: rnd() < 0.5,
      })),
    };
    eq('fuzz:gallery:' + t, jsPlanGallery(input), nativePlanGallery(input));
  }

  for (let t = 0; t < 100; t++) {
    const len = ri(0, 24);
    const items = Array.from({ length: len }, () => ({ big: rnd() < 0.35, brk: rnd() < 0.2 }));
    eq('fuzz:pack:wide:' + t, jsPlanPack(items, false), nativePlanPack(items, false));
    eq('fuzz:pack:small:' + t, jsPlanPack(items, true), nativePlanPack(items, true));
  }

  for (let t = 0; t < 100; t++) {
    const nG = ri(0, 10);
    const groups = Array.from({ length: nG }, () => ({
      rank: ri(1, 9),
      spare: rnd() < 0.2,
      lay: rnd() < 0.5,
      itemCount: ri(0, 12),
    }));
    const flags = {
      gal: rnd() < 0.35,
      wide: rnd() < 0.5,
      wideLay: rnd() < 0.5,
      foldsGroups: rnd() < 0.7,
    };
    eq('fuzz:fit:' + t, jsPlanFit(groups, flags), nativePlanFit(groups, flags));
  }

  for (let t = 0; t < 100; t++) {
    const nG = ri(1, 10);
    const gs = Array.from({ length: nG }, (_, i) => ({
      gain: Math.round((5 + rnd() * 140) * 100) / 100,
      c: ri(0, 14),
      n: ri(0, 10),
      at: i,
    }));
    const need = Math.round((10 + rnd() * 260) * 100) / 100;
    eq('fuzz:foldSets:' + t, jsPlanFoldSets(gs, need), nativePlanFoldSets(gs, need));
  }
}

// 6b. B-UI Phase 2: planSearch, planOutline, planStatus deterministic & seeded fuzz oracle
{
  // Realistic command catalog (names, synonyms, palette entries, diacritics, digits, multi-word)
  const baseCatalog = [
    { order: 1, names: ['Bold', 'Strong', 'Heavy'] },
    { order: 2, names: ['Italic', 'Emphasis', 'Slant'] },
    { order: 3, names: ['Bulleted list', 'Bullets', 'Unordered list', 'itemize'] },
    { order: 4, names: ['Numbered list', 'Numbers', 'Ordered list', 'enumerate'] },
    { order: 5, names: ['Table', 'Insert table', 'Grid', 'tabular'] },
    { order: 6, names: ['Table of Contents', 'Contents', 'TOC', 'Outline'] },
    { order: 7, names: ['Track Changes', 'Revision marks', 'Changes'] },
    { order: 8, names: ['Equation', 'Math', 'Formula', 'Display equation'] },
    { order: 9, names: ['Insert Citation', 'Cite', 'Reference', 'Bibliography'] },
    { order: 10, names: ['Heading 1', 'Section', 'Title 1'] },
    { order: 11, names: ['Heading 2', 'Subsection', 'Title 2'] },
    { order: 12, names: ['Heading 3', 'Subsubsection', 'Title 3'] },
    { order: 13, names: ['Résumé Template', 'CV', 'Café Style'] },
    { order: 14, names: ['C++ Code Block', 'Code listing', 'Verbatim'] },
    { order: 15, names: ['Insert Figure', 'Picture', 'Image', 'Graphic'] },
    { order: 16, names: ['Word Count', 'Statistics', 'Characters'] },
    { order: 17, names: ['Find and Replace', 'Search and replace', 'Substitute'] },
    { order: 18, names: ['Page Setup', 'Margins', 'Paper size', 'Orientation'] },
    { order: 19, names: ['Line Spacing', 'Paragraph spacing', 'Leading'] },
    { order: 20, names: ['Footnote', 'Insert footnote', 'Endnote'] },
  ];
  const catalog = baseCatalog.map((e) => ({ ...e, recentIdx: -1 }));

  const fixedQueries = [
    '', '   ', 'bul', 'tbl', 'insrt', 'eqn', 'toc', 'tc', 'heading2', 'Heading 2',
    'café', 'cafe', 'résumé', 'resume', 'c++', '+', 'bold', 'table of contents',
    'insert citation', 'list bul', 'a b c d e f g h i j k', 'zzz-nomatch', 'h', '2',
    'word count', 'find replace', 'p s', 'section', 'tabular', 'foo foo',
  ];
  for (const q of fixedQueries) {
    for (const max of [0, 1, 5, 12, 60]) {
      eq('search:' + q + ':m' + max, jsPlanSearch(q, catalog, max), nativePlanSearch(q, catalog, max));
    }
  }
  // Recency boost & order tie-breaking
  const withRecent = baseCatalog.map((e, i) => ({ ...e, recentIdx: i === 5 ? 0 : i === 4 ? 1 : i === 10 ? 2 : i === 11 ? 3 : i === 12 ? 4 : i === 0 ? 9 : -1 }));
  for (const q of ['table', 'heading', 't', 'bold', 'toc', 'tbl']) {
    eq('search:recent:' + q, jsPlanSearch(q, withRecent, 12), nativePlanSearch(q, withRecent, 12));
  }

  // Seeded fuzz for planSearch
  let seed2 = 0x51a7b2c3;
  const rnd2 = () => {
    seed2 = (seed2 + 0x6d2b79f5) | 0;
    let t = Math.imul(seed2 ^ (seed2 >>> 15), 1 | seed2);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const ri2 = (a, b) => a + Math.floor(rnd2() * (b - a + 1));
  const tokens = ['bul', 'tbl', 'toc', 'tc', 'eq', 'eqn', 'head', 'heading', '1', '2', '3', 'insert', 'list', 'table', 'word', 'cite', 'fig', 'page', 'café', 'c++', 'sp', 'fn', 'nd', 'z'];
  for (let t = 0; t < 150; t++) {
    const nW = ri2(0, 4);
    const q = Array.from({ length: nW }, () => tokens[ri2(0, tokens.length - 1)]).join(rnd2() < 0.2 ? '' : ' ');
    const entries = baseCatalog.map((e) => ({
      order: e.order,
      names: e.names,
      recentIdx: rnd2() < 0.25 ? ri2(0, 12) : -1,
    }));
    const max = ri2(1, 20);
    eq('fuzz:search:' + t, jsPlanSearch(q, entries, max), nativePlanSearch(q, entries, max));
  }

  // planOutline deterministic cases
  const outlineTree = [
    { isHeading: true, level: 1, valid: true, collapsed: false, connected: true, top: -200, fileId: 0, offset: 10, filterMatch: false },
    { isHeading: false, level: 0, valid: true, collapsed: false, connected: false, top: 0, fileId: 0, offset: 40, filterMatch: false },
    { isHeading: true, level: 2, valid: true, collapsed: true, connected: true, top: -50, fileId: 0, offset: 100, filterMatch: false },
    { isHeading: true, level: 3, valid: true, collapsed: false, connected: true, top: 40, fileId: 0, offset: 200, filterMatch: true },
    { isHeading: false, level: 0, valid: true, collapsed: false, connected: false, top: 0, fileId: 0, offset: 260, filterMatch: false },
    { isHeading: true, level: 2, valid: true, collapsed: false, connected: true, top: 180, fileId: 0, offset: 350, filterMatch: false },
    { isHeading: true, level: 1, valid: true, collapsed: true, connected: false, top: 10, fileId: 1, offset: 50, filterMatch: false },
    { isHeading: true, level: 2, valid: true, collapsed: false, connected: true, top: 500, fileId: 1, offset: 120, filterMatch: true },
    { isHeading: true, level: 1, valid: false, collapsed: false, connected: true, top: -10, fileId: 0, offset: -1, filterMatch: true },
  ];
  for (const levels of [1, 2, 3, 5, 9]) {
    for (const withText of [false, true]) {
      for (const filterActive of [false, true]) {
        eq(
          'outline:vp:l' + levels + ':t' + (+withText) + ':f' + (+filterActive),
          jsPlanOutline(outlineTree, { levels, withText, activeMode: 1, threshold: 120, filterActive }),
          nativePlanOutline(outlineTree, { levels, withText, activeMode: 1, threshold: 120, filterActive })
        );
        eq(
          'outline:caret:l' + levels + ':t' + (+withText) + ':f' + (+filterActive),
          jsPlanOutline(outlineTree, { levels, withText, activeMode: 2, caretFile: 0, caretOffset: 250, filterActive }),
          nativePlanOutline(outlineTree, { levels, withText, activeMode: 2, caretFile: 0, caretOffset: 250, filterActive })
        );
      }
    }
  }
  eq('outline:empty', jsPlanOutline([], { levels: 3, withText: false }), nativePlanOutline([], { levels: 3, withText: false }));

  // Seeded fuzz for planOutline
  for (let t = 0; t < 150; t++) {
    const nRows = ri2(0, 45);
    const rows = Array.from({ length: nRows }, (_, i) => {
      const isHeading = rnd2() < 0.65;
      return {
        isHeading,
        level: isHeading ? ri2(1, 6) : 0,
        valid: rnd2() < 0.92,
        collapsed: isHeading && rnd2() < 0.25,
        connected: rnd2() < 0.85,
        filterMatch: rnd2() < 0.2,
        fileId: ri2(0, 2),
        offset: i * 100 + ri2(0, 90),
        top: Math.round((rnd2() * 1200 - 400) * 10) / 10,
      };
    });
    const opts = {
      levels: [1, 2, 3, 4, 5, 9][ri2(0, 5)],
      withText: rnd2() < 0.5,
      activeMode: ri2(0, 2),
      filterActive: rnd2() < 0.25,
      threshold: Math.round((rnd2() * 400 - 100) * 10) / 10,
      caretFile: ri2(0, 2),
      caretOffset: ri2(0, 5000),
    };
    eq('fuzz:outline:' + t, jsPlanOutline(rows, opts), nativePlanOutline(rows, opts));
  }

  // planStatus deterministic cases
  const saveStates = ['kept', 'saved', 'partial', 'failed', 'dirty', 'custom'];
  const texKinds = ['none', 'idle', 'index', 'engine', 'compile-engine', 'core', 'fetch', 'pass', 'driver', 'tool', 'tool-fetch', 'bibtex', 'biber-fetch', 'biber'];
  const engines = [0, 'pdflatex', 'xelatex', 'lualatex', 'latex'];
  for (const saveState of saveStates) {
    for (const singleFile of [false, true]) {
      const input = {
        pageCount: 12, rawPage: 3, totalWords: 12345, selWords: 42, hasSelection: singleFile,
        totalProblems: singleFile ? 0 : 3, seriousProblems: singleFile ? 0 : 1,
        singleFile, saveState, customSave: saveState === 'custom' ? (singleFile ? 'Saved in this browser' : 'Syncing...') : '',
        texKind: 'idle', px: 96 / 72.27 * 1.25, pxPerPt: 96 / 72.27,
      };
      eq('status:save:' + saveState + ':' + (+singleFile), jsPlanStatus(input), nativePlanStatus(input));
    }
  }
  for (const texKind of texKinds) {
    for (const texEngine of engines) {
      const input = {
        pageCount: 1, rawPage: 0, totalWords: 0, selWords: 0, hasSelection: false,
        totalProblems: 1, seriousProblems: 0, singleFile: true, saveState: 'kept',
        texKind, texEngine, passNo: 2, gotBytes: 4560000, totalBytes: 38200000,
        tool: texKind === 'driver' ? '' : 'bibtex', px: 96 / 72.27 * 0.1, pxPerPt: 96 / 72.27,
      };
      eq('status:tex:' + texKind + ':' + texEngine, jsPlanStatus(input), nativePlanStatus(input));
    }
  }
  // Seeded fuzz for planStatus
  for (let t = 0; t < 150; t++) {
    const input = {
      pageCount: ri2(0, 500),
      rawPage: ri2(0, 510),
      totalWords: ri2(0, 2000000),
      selWords: ri2(0, 50000),
      hasSelection: rnd2() < 0.4,
      totalProblems: ri2(0, 25),
      seriousProblems: ri2(0, 10),
      singleFile: rnd2() < 0.5,
      saveState: saveStates[ri2(0, saveStates.length - 1)],
      customSave: ['', '  Kept in this browser  ', 'Saved in this browser', 'Downloading 12 MB'][ri2(0, 3)],
      texKind: texKinds[ri2(0, texKinds.length - 1)],
      texEngine: engines[ri2(0, engines.length - 1)],
      passNo: ri2(0, 5),
      gotBytes: Math.round(rnd2() * 6e7),
      totalBytes: rnd2() < 0.1 ? 0 : Math.round(1e5 + rnd2() * 8e7),
      tool: ['', 'asy', 'dvips', 'xdvipdfmx', 'makeindex'][ri2(0, 4)],
      px: (96 / 72.27) * (0.15 + rnd2() * 4.5),
      pxPerPt: 96 / 72.27,
    };
    eq('fuzz:status:' + t, jsPlanStatus(input), nativePlanStatus(input));
  }
}

// 7. forceJs toggle: runs JS without calling Wasm, then re-enables Wasm
{
  const before = uiStats.calls;
  setUiForceJs(true);
  assert.equal(uiForceJs(), true);
  assert.equal(uiOn(), false);
  const r1 = planTwoLines('Table of Contents');
  assert.equal(r1, 8);
  assert.equal(uiStats.calls, before, 'forceJs must bypass Wasm');
  setUiForceJs(false);
  assert.equal(uiOn(), true);
  const r2 = planTwoLines('Table of Contents');
  assert.equal(r2, 8);
  assert.equal(uiStats.calls, before + 1, 'disabling forceJs must resume Wasm');
}

// 8. Planted wrong answer must be caught by the oracle
{
  const good = jsPlanTwoLines('Table of Contents');
  const plantedWrong = good + 1;
  let caught = false;
  try { eq('planted-wrong', good, plantedWrong); } catch { caught = true; }
  assert.equal(caught, true, 'oracle must catch a planted wrong answer');
}

// 9. Planted Wasm trap disables the module for the session (uiStats.traps === 1) and falls back to JS
{
  const { instance } = await WebAssembly.instantiate(WASM, {});
  const badExports = {
    ...instance.exports,
    plan_sync() { throw new WebAssembly.RuntimeError('planted trap'); },
  };
  assert.equal(await loadUi(WASM, { exports: badExports }), true);
  assert.equal(uiStats.traps, 0);
  const sample = {
    activeCtxIdx: -1,
    ctxTabs: [{ currentlyHidden: true, active: true }],
    buttons: [{ enabled: true, hasSplit: false, menuWhenOff: false, pressed: true }],
    rove: [{ visible: true, off: false, isStop: true }],
  };
  const res = planSync(sample);
  assert.equal(uiStats.traps, 1, 'trap must increment uiStats.traps to 1');
  assert.equal(uiOn(), false, 'trap must disable Wasm for the session');
  assert.equal(JSON.stringify(res), JSON.stringify(jsPlanSync(sample)), 'JS fallback must return exact answer after trap');
  assert.equal(planTwoLines('Insert Citation'), jsPlanTwoLines('Insert Citation'));
  assert.equal(uiStats.traps, 1);
  unloadUi();

  // Also verify Phase 2 trap fallback (plan_search, plan_outline, plan_status)
  const badPhase2 = {
    ...instance.exports,
    plan_search() { throw new WebAssembly.RuntimeError('planted search trap'); },
    plan_outline() { throw new WebAssembly.RuntimeError('planted outline trap'); },
    plan_status() { throw new WebAssembly.RuntimeError('planted status trap'); },
  };
  const trapsBefore = uiStats.traps;
  assert.equal(await loadUi(WASM, { exports: badPhase2 }), true);
  const sEntries = [{ order: 1, recentIdx: -1, names: ['Table', 'tabular'] }];
  assert.equal(JSON.stringify(planSearch('tbl', sEntries, 5)), JSON.stringify(jsPlanSearch('tbl', sEntries, 5)));
  assert.equal(uiStats.traps, trapsBefore + 1, 'plan_search trap must increment uiStats.traps');
  assert.equal(uiOn(), false);
  // Subsequent calls to planOutline & planStatus fall back cleanly to JS without trapping again
  const oRows = [{ isHeading: true, level: 1, valid: true, collapsed: false }];
  assert.equal(JSON.stringify(planOutline(oRows, { levels: 3 })), JSON.stringify(jsPlanOutline(oRows, { levels: 3 })));
  const stIn = { pageCount: 4, rawPage: 2, totalWords: 1200, px: 96 / 72.27, pxPerPt: 96 / 72.27 };
  assert.equal(JSON.stringify(planStatus(stIn)), JSON.stringify(jsPlanStatus(stIn)));
  assert.equal(uiStats.traps, trapsBefore + 1);
  unloadUi();
}

console.log('ui_rust.test.mjs: ' + checks + ' oracle checks + forceJs + planted-wrong + trap-fallback passed');
