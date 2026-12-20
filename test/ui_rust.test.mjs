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
} from '../src/uinative.js';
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
}

console.log('ui_rust.test.mjs: ' + checks + ' oracle checks + forceJs + planted-wrong + trap-fallback passed');
