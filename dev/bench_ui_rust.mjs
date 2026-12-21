// Benchmark: JS vs Rust/Wasm for rust/ui (ribbon state & paint-list engine, crossing included).
// Run: node dev/bench_ui_rust.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import {
  loadUi, nativePlanRove, nativePlanSync, nativePlanGallery,
  nativePlanPack, nativePlanTwoLines, nativePlanFit, nativePlanFoldSets,
  nativePlanSearch, nativePlanOutline, nativePlanStatus,
} from '../src/uinative.js';
import { jsPlanSearch, jsPlanOutline, jsPlanStatus } from '../src/ui/plan.js';
import {
  jsPlanRove, jsPlanSync, jsPlanGallery, jsPlanPack,
  jsPlanTwoLines, jsPlanFit, jsPlanFoldSets,
} from '../src/ribbon/paint.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WASM = Buffer.from(fs.readFileSync(path.join(ROOT, 'tex/vendor/ui/rikuy-ui.wasm.b64'), 'utf8'), 'base64');
if (!(await loadUi(WASM))) throw new Error('loadUi failed');

function bench(name, jsFn, rsFn, inner = 200, runs = 21) {
  for (let i = 0; i < 20; i++) { jsFn(); rsFn(); }
  const jt = [], rt = [];
  for (let r = 0; r < runs; r++) {
    let t0 = performance.now();
    for (let i = 0; i < inner; i++) jsFn();
    jt.push((performance.now() - t0) / inner);
    t0 = performance.now();
    for (let i = 0; i < inner; i++) rsFn();
    rt.push((performance.now() - t0) / inner);
  }
  jt.sort((a, b) => a - b);
  rt.sort((a, b) => a - b);
  const jm = jt[runs >> 1], rm = rt[runs >> 1];
  const ratio = jm / rm;
  console.log(name.padEnd(36) + ' JS: ' + (jm * 1000).toFixed(2).padStart(8) + ' us | Rust: ' + (rm * 1000).toFixed(2).padStart(8) + ' us | ' + ratio.toFixed(2) + 'x');
}

const syncOpen = {
  activeCtxIdx: -1,
  ctxTabs: Array.from({ length: 7 }, () => ({ currentlyHidden: true, active: false })),
  buttons: Array.from({ length: 51 }, (_, i) => ({ enabled: i % 4 !== 0, hasSplit: i % 6 === 0, menuWhenOff: i % 12 === 0, pressed: i % 3 === 0 ? true : i % 3 === 1 ? false : null })),
  rove: [],
};
const syncAll = {
  ...syncOpen,
  buttons: Array.from({ length: 336 }, (_, i) => ({ enabled: i % 4 !== 0, hasSplit: i % 6 === 0, menuWhenOff: i % 12 === 0, pressed: i % 3 === 0 ? true : i % 3 === 1 ? false : null })),
};
const rove90 = Array.from({ length: 90 }, (_, i) => ({ visible: i % 5 !== 0, off: i % 4 === 0, isStop: i === 42 }));
const galleryCase = {
  on: true, code: false, rbFollow: true, hasWidths: true,
  nTiles: 6, rbStart: 0, prevListN: 6, toSize: 7, currentSlot: 5,
  hasValMask: 0b1111111111, hiddenMask: 0, inToMask: 0b1111111101,
  usedLevelsMask: 0b00011110, levelCodes: [0, 1, 2, 3, 4, 5],
  widths: [58, 52, 74, 74, 74, 74, 74, 74, 56, 54],
  options: Array.from({ length: 16 }, (_, i) => ({ kind: i === 1 ? 1 : i === 13 ? 2 : i >= 14 ? 3 : 0, isCurrent: i === 0, inTo: i % 2 === 0 })),
};
const packItems = Array.from({ length: 18 }, (_, i) => ({ big: i % 4 === 0, brk: i % 6 === 0 }));
const fitGroups = Array.from({ length: 9 }, (_, i) => ({ rank: (i * 3) % 9 + 1, spare: i === 4, lay: i !== 3, itemCount: 5 }));
const fitFlags = { gal: false, wide: true, wideLay: true, foldsGroups: true };
const fold8 = Array.from({ length: 8 }, (_, i) => ({ gain: 32 + i * 11.5, c: 2 + (i % 4), n: 1 + (i % 3), at: i }));
const fold10 = Array.from({ length: 10 }, (_, i) => ({ gain: 28 + i * 9.5, c: 2 + (i % 5), n: 1 + (i % 3), at: i }));

console.log('Node ' + process.version + ', rikuy-ui.wasm ' + WASM.length + ' bytes (medians of 21 runs, Wasm crossing included):');
bench('planSync (51 open-tab buttons)', () => jsPlanSync(syncOpen), () => nativePlanSync(syncOpen), 500);
bench('planSync (336 all-tab buttons)', () => jsPlanSync(syncAll), () => nativePlanSync(syncAll), 200);
bench('planRove (90 controls)', () => jsPlanRove(rove90), () => nativePlanRove(rove90), 500);
bench('planGallery (10 tiles + 16 opts)', () => jsPlanGallery(galleryCase), () => nativePlanGallery(galleryCase), 500);
bench('planPack (18 items, small)', () => jsPlanPack(packItems, true), () => nativePlanPack(packItems, true), 500);
bench('planTwoLines ("Table of Contents")', () => jsPlanTwoLines('Table of Contents'), () => nativePlanTwoLines('Table of Contents'), 1000);
bench('planFit (9 groups, laid-out)', () => jsPlanFit(fitGroups, fitFlags), () => nativePlanFit(fitGroups, fitFlags), 500);
bench('planFoldSets (8 groups, 2^8)', () => jsPlanFoldSets(fold8, 120), () => nativePlanFoldSets(fold8, 120), 100);
bench('planFoldSets (10 groups, 2^10)', () => jsPlanFoldSets(fold10, 180), () => nativePlanFoldSets(fold10, 180), 25);

// Phase 2 fixtures
const search250 = Array.from({ length: 250 }, (_, i) => ({
  order: i,
  recentIdx: i < 10 ? i : -1,
  names: [
    ['Bold', 'Italic', 'Table of Contents', 'Insert Table', 'Bulleted list', 'Heading ' + ((i % 4) + 1), 'Equation', 'Insert Citation', 'Track Changes', 'Page Setup'][i % 10] + (i >= 10 ? ' ' + i : ''),
    'Synonym ' + (i % 17),
    'Alt ' + (i % 23),
  ],
}));
const outline200 = Array.from({ length: 200 }, (_, i) => ({
  isHeading: i % 3 === 0,
  level: (i % 4) + 1,
  valid: true,
  collapsed: i % 15 === 0,
  connected: true,
  filterMatch: i % 11 === 0,
  fileId: 0,
  offset: i * 120,
  top: i * 35 - 500,
}));
const outline1000 = Array.from({ length: 1000 }, (_, i) => ({
  isHeading: i % 3 === 0,
  level: (i % 4) + 1,
  valid: true,
  collapsed: i % 24 === 0,
  connected: true,
  filterMatch: i % 19 === 0,
  fileId: 0,
  offset: i * 120,
  top: i * 35 - 500,
}));
const statusCase = {
  pageCount: 42, rawPage: 17, totalWords: 18432, selWords: 312, hasSelection: true,
  totalProblems: 3, seriousProblems: 1, singleFile: false, saveState: 'partial',
  texKind: 'engine', texEngine: 'pdflatex', passNo: 2, gotBytes: 8420000, totalBytes: 42100000,
  tool: 'bibtex', px: (96 / 72.27) * 1.25, pxPerPt: 96 / 72.27,
};

bench('planSearch (250 cmds, "tbl")', () => jsPlanSearch('tbl', search250, 12), () => nativePlanSearch('tbl', search250, 12), 100);
bench('planSearch (250 cmds, "insert table")', () => jsPlanSearch('insert table', search250, 12), () => nativePlanSearch('insert table', search250, 12), 100);
bench('planOutline (200 rows, caret)', () => jsPlanOutline(outline200, { levels: 9, withText: true, activeMode: 2, caretFile: 0, caretOffset: 12000 }), () => nativePlanOutline(outline200, { levels: 9, withText: true, activeMode: 2, caretFile: 0, caretOffset: 12000 }), 500);
bench('planOutline (1000 rows, caret)', () => jsPlanOutline(outline1000, { levels: 9, withText: true, activeMode: 2, caretFile: 0, caretOffset: 60000 }), () => nativePlanOutline(outline1000, { levels: 9, withText: true, activeMode: 2, caretFile: 0, caretOffset: 60000 }), 100);
bench('planStatus (full status bar)', () => jsPlanStatus(statusCase), () => nativePlanStatus(statusCase), 500);
