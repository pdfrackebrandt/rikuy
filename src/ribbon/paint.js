// Pure-data paint-list interface for Rikuy's ribbon (RUST-PLAN B-UI Phase 1).
//
// Each function computes the exact paint list from a plain-data state snapshot.
// When the Rust/Wasm module (src/uinative.js, rust/ui) is loaded and active, Rust
// computes the paint list; otherwise (before idle load, after a trap, or when forced
// to JS for dual-mode testing) the JavaScript reference implementation runs.

import {
  nativePlanRove,
  nativePlanSync,
  nativePlanGallery,
  nativePlanPack,
  nativePlanTwoLines,
  nativePlanFit,
  nativePlanFoldSets,
} from '../uinative.js';

export function jsPlanRove(controls) {
  let first = -1;
  for (let i = 0; i < controls.length; i++) {
    const c = controls[i];
    if (c.visible && !c.off) {
      if (c.isStop) return i;
      if (first < 0) first = i;
    }
  }
  return first;
}

export function jsPlanSync(input) {
  const ctxTabs = input.ctxTabs || [];
  const buttons = input.buttons || [];
  const rove = input.rove || [];
  const activeCtxIdx = input.activeCtxIdx ?? -1;
  let gone = false;
  const ctx = new Array(ctxTabs.length);
  for (let i = 0; i < ctxTabs.length; i++) {
    const t = ctxTabs[i];
    const wantHidden = !t.active;
    const changed = !!t.currentlyHidden !== wantHidden;
    if (changed && !t.active && i === activeCtxIdx) gone = true;
    ctx[i] = {
      optHidden: wantHidden,
      optDisabled: wantHidden,
      tabHidden: wantHidden,
      tabChanged: changed,
    };
  }
  const btnsOut = new Array(buttons.length);
  for (let i = 0; i < buttons.length; i++) {
    const b = buttons[i];
    const off = !b.enabled;
    btnsOut[i] = {
      disabled: off,
      splitDisabled: !!(b.hasSplit && off && !b.menuWhenOff),
      ariaPressed: b.pressed === true ? 'true' : b.pressed === false ? 'false' : null,
    };
  }
  return { gone, roveCur: jsPlanRove(rove), ctx, buttons: btnsOut };
}

export function jsPlanGallery(input) {
  const on = !!input.on;
  const code = !!input.code;
  const rbFollow = !!input.rbFollow;
  const hasWidths = !!input.hasWidths;
  const n = input.nTiles > 0 ? input.nTiles : 6;
  const rbStartIn = Math.max(0, input.rbStart || 0);
  const prevListN = input.prevListN ?? -1;
  const toSize = input.toSize ?? 0;
  const currentSlot = input.currentSlot ?? -1;
  const hasValMask = input.hasValMask ?? 0;
  const hiddenMask = input.hiddenMask ?? 0;
  const inToMask = input.inToMask ?? 0;
  const usedLevelsMask = input.usedLevelsMask ?? 0;
  const lc = input.levelCodes || [-99, -99, -99, -99, -99, -99];
  const widths = input.widths || [];
  const opts = input.options || [];

  const list = [];
  for (let s = 0; s < 10; s++) {
    if (!(hasValMask & (1 << s))) continue;
    let show = true;
    if (s === currentSlot) show = true;
    else if (hiddenMask & (1 << s)) show = false;
    else if (s === 1) show = false;
    else if (s >= 5 && s <= 7) {
      const lvl = lc[s - 3];
      show = lvl >= -1 && lvl <= 5 && !!(usedLevelsMask & (1 << (lvl + 1)));
    }
    if (show) list.push(s);
  }

  const latexIdx = list.indexOf(8);
  if (latexIdx >= n && n >= 1) {
    list.splice(n - 1, 0, ...list.splice(latexIdx, 1));
  }

  const starts = [];
  for (let k = 0; k < list.length - n; k += n) starts.push(k);
  starts.push(Math.max(0, list.length - n));

  let start = Math.min(rbStartIn, starts[starts.length - 1]);
  if (!starts.includes(start)) {
    let best = starts[0];
    for (const x of starts) if (x <= start) best = x;
    start = best;
  }
  const at = currentSlot >= 0 ? list.indexOf(currentSlot) : -1;
  if (rbFollow && at >= 0 && (at < start || at >= start + n)) {
    let best = starts[0];
    for (const x of starts) if (x <= at) best = x;
    start = best;
  }

  let viewMask = 0;
  for (let i = start; i < Math.min(start + n, list.length); i++) viewMask |= (1 << list[i]);

  const order = [...list];
  for (let s = 0; s < 10; s++) if (!list.includes(s)) order.push(s);

  const tiles = new Array(10);
  for (let s = 0; s < 10; s++) {
    const hasVal = !!(hasValMask & (1 << s));
    const isCur = hasVal && s === currentSlot;
    const inTo = hasVal && !!(inToMask & (1 << s));
    const can = hasVal && on && (inTo || (isCur && toSize > 0));
    tiles[s] = {
      hidden: !(viewMask & (1 << s)),
      ariaPressed: isCur,
      ariaDisabled: !can,
      showWhy: !(can || isCur),
    };
  }

  let rowWidth = -1;
  if (hasWidths) {
    let maxW = 0, first = true;
    for (const k of starts) {
      let sum = 0;
      for (let j = k; j < Math.min(k + n, list.length); j++) sum += widths[list[j]] || 0;
      if (first || sum > maxW) { maxW = sum; first = false; }
    }
    rowWidth = maxW + 2 * (n - 1);
  }

  const paged = starts.length > 1;
  const listChanged = prevListN >= 0 && prevListN !== list.length;
  const upDisabled = !paged || start === starts[0];
  const downDisabled = !paged || start === starts[starts.length - 1];
  const selectDisabled = (!on && !code) || toSize === 0;

  const optsOut = new Array(opts.length);
  for (let i = 0; i < opts.length; i++) {
    const o = opts[i];
    if (o.kind === 3) {
      optsOut[i] = { skip: true, hidden: false, disabled: false, writeHidden: false };
    } else if (o.kind === 1) {
      const x = !o.isCurrent && !o.inTo;
      optsOut[i] = { skip: false, hidden: x, disabled: x, writeHidden: true };
    } else if (o.kind === 2) {
      const x = !o.isCurrent;
      optsOut[i] = { skip: false, hidden: x, disabled: x, writeHidden: true };
    } else {
      optsOut[i] = { skip: false, hidden: false, disabled: !o.isCurrent && !o.inTo, writeHidden: false };
    }
  }

  return {
    newStart: start,
    listLen: list.length,
    startsLen: starts.length,
    paged,
    listChanged,
    upDisabled,
    downDisabled,
    selectDisabled,
    rowWidth,
    order,
    tiles,
    options: optsOut,
  };
}

export function jsPlanPack(items, small) {
  let n = 0, row = 3;
  const brk = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.brk) row = 3;
    if (!small && it.big) { n++; row = 3; continue; }
    if (small && !it.big && (i === 0 || items[i - 1].big || it.brk) && row < 3) {
      let len = 0;
      for (let j = i; j < items.length && !items[j].big && (j === i || !items[j].brk); j++) len++;
      if (row + Math.min(len, 3) > 3) { brk.push(i); row = 3; }
    }
    if (row >= 3) { n++; row = 0; }
    row++;
  }
  return { n: Math.max(n, 1), brk };
}

export function jsPlanTwoLines(t) {
  let bestM = Infinity, bestPos = -1;
  for (let i = 0; i < t.length; i++) {
    if (t.charCodeAt(i) === 32) {
      const m = Math.max(i, t.length - i - 1);
      if (m < bestM) { bestM = m; bestPos = i; }
    }
  }
  return bestPos;
}

export function jsPlanFit(groups, flags) {
  const indexed = groups.map((g, idx) => ({ ...g, idx }));
  const byRank = (arr) => arr.sort((x, y) => x.rank - y.rank || y.idx - x.idx);
  const steps = [];
  if (flags.foldsGroups) {
    for (const g of byRank(indexed.filter((g) => g.spare))) {
      steps.push({ kind: 'spareFold', arg: g.idx, chain: null, spare: true });
    }
  }
  steps.push({ kind: 'rb-nolab', arg: 0, chain: null, spare: false });
  const lay = flags.wideLay ? byRank(indexed.filter((g) => g.lay)) : [];
  const named = lay.filter((g) => g.itemCount > 1);
  for (const g of lay) steps.push({ kind: 'small', arg: g.idx, chain: 'names', spare: false });
  const home = !lay.length && !!flags.gal && !!flags.wide;
  for (const g of named) if (g.rank < 4) steps.push({ kind: 'bare', arg: g.idx, chain: 'names', spare: false });
  if (flags.gal && flags.wide) {
    for (const n of [5, 4, 3]) steps.push({ kind: 'tiles', arg: n, chain: 'names', spare: false });
  }
  if (lay.length) steps.push({ kind: 'rb-dl1', arg: 0, chain: 'names', spare: false });
  for (const g of named) if (g.rank >= 4) steps.push({ kind: 'bare', arg: g.idx, chain: 'names', spare: false });
  steps.push({ kind: 'rb-fold', arg: 0, chain: 'names', spare: false });
  if (flags.gal && flags.wide) steps.push({ kind: 'rb-narrow', arg: 0, chain: 'names', spare: false });
  if (home) steps.push({ kind: 'rb-dl1', arg: 0, chain: 'names', spare: false });
  else if (!lay.length) steps.push({ kind: 'rb-dl1', arg: 0, chain: null, spare: false });
  const order = flags.foldsGroups ? byRank(indexed.filter((g) => !g.spare)).map((g) => g.idx) : [];
  return { steps, order };
}

export function jsPlanFoldSets(gs, need) {
  if (!gs.length || gs.length > 12) return [];
  const seen = new Set(), sets = [];
  for (const slack of [0, 24]) {
    const out = [];
    for (let m = 1; m < (1 << gs.length); m++) {
      let gain = 0, c = 0, n = 0, k = 0, at = 0;
      for (let i = 0; i < gs.length; i++) if (m & (1 << i)) { gain += gs[i].gain; c += gs[i].c; n += gs[i].n; k++; at += gs[i].at; }
      if (gain >= need + slack) out.push({ m, c, n, k, at, gain });
    }
    const lean = out.filter((x) => gs.every((y, i) => !(x.m & (1 << i)) || x.gain - y.gain < need + slack));
    lean.sort((x, y) => x.c - y.c || x.n - y.n || x.k - y.k || x.at - y.at || x.m - y.m);
    for (const x of lean.slice(0, 24)) if (!seen.has(x.m)) { seen.add(x.m); sets.push(x.m); }
  }
  return sets;
}

export const planRove = (controls) => nativePlanRove(controls) ?? jsPlanRove(controls);
export const planSync = (input) => nativePlanSync(input) ?? jsPlanSync(input);
export const planGallery = (input) => nativePlanGallery(input) ?? jsPlanGallery(input);
export const planPack = (items, small) => nativePlanPack(items, small) ?? jsPlanPack(items, small);
export const planTwoLines = (text) => nativePlanTwoLines(text) ?? jsPlanTwoLines(text);
export const planFit = (groups, flags) => nativePlanFit(groups, flags) ?? jsPlanFit(groups, flags);
export const planFoldSets = (gs, need) => nativePlanFoldSets(gs, need) ?? jsPlanFoldSets(gs, need);
