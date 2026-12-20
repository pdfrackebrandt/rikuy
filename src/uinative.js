// Ribbon state & paint-list engine in Rust (rust/ui, built to tex/vendor/ui/rikuy-ui.wasm.b64,
// base64 text; RUST-PLAN B-UI Phase 1):
// - Contextual tabs, command button states & roving tabindex (plan_sync, plan_rove)
// - Styles gallery & narrow style select paint list (plan_gallery)
// - Laid-out group column packing & large-button two-line wrapping (plan_pack, plan_two_lines)
// - Responsive ribbon fit step planner & touch-screen fold-set search (plan_fit, plan_fold_sets)
//
// Until the module is loaded, where it fails, or when forceJs is enabled for dual-mode testing,
// src/ribbon/paint.js runs its JavaScript implementation, which is also what test/ui_rust.test.mjs
// holds the Rust to. A WebAssembly trap turns the module off for the session (uiStats.traps) and
// JavaScript answers from then on.

let x = null;
let forceJs = false;

export const uiStats = {
  calls: 0,
  traps: 0,
  sync: 0,
  rove: 0,
  gallery: 0,
  pack: 0,
  twoLines: 0,
  fit: 0,
  foldSets: 0,
};

export const uiOn = () => !!x && !forceJs;
export const uiLoaded = () => !!x;
export const setUiForceJs = (v) => { forceJs = !!v; };
export const uiForceJs = () => forceJs;

const off = () => { x = null; uiStats.traps++; };

const FIT_STEP_KINDS = [
  'spareFold',
  'rb-nolab',
  'small',
  'bare',
  'tiles',
  'rb-dl1',
  'rb-fold',
  'rb-narrow',
];

export function nativePlanRove(controls) {
  if (!x || forceJs) return null;
  try {
    const n = controls.length;
    if (n === 0) { uiStats.calls++; uiStats.rove++; return -1; }
    const p = x.prep(n);
    if (!p) return null;
    const u8 = new Uint8Array(x.memory.buffer, p, n);
    for (let i = 0; i < n; i++) {
      const c = controls[i];
      u8[i] = (c.visible ? 1 : 0) | (c.off ? 2 : 0) | (c.isStop ? 4 : 0);
    }
    const res = x.plan_rove(p, n);
    uiStats.calls++;
    uiStats.rove++;
    return res;
  } catch (err) { off(); return null; }
}

export function nativePlanSync(input) {
  if (!x || forceJs) return null;
  try {
    const ctxTabs = input.ctxTabs || [];
    const buttons = input.buttons || [];
    const rove = input.rove || [];
    const nCtx = ctxTabs.length, nBtns = buttons.length, nRove = rove.length;
    const cap = 16 + nCtx + nBtns + nRove;
    const p = x.prep(cap);
    if (!p) return null;
    const dv = new DataView(x.memory.buffer, p, cap);
    dv.setInt32(0, input.activeCtxIdx ?? -1, true);
    dv.setUint32(4, nCtx, true);
    dv.setUint32(8, nBtns, true);
    dv.setUint32(12, nRove, true);
    const u8 = new Uint8Array(x.memory.buffer, p, cap);
    let o = 16;
    for (let i = 0; i < nCtx; i++) {
      const t = ctxTabs[i];
      u8[o++] = (t.currentlyHidden ? 1 : 0) | (t.active ? 2 : 0);
    }
    for (let i = 0; i < nBtns; i++) {
      const b = buttons[i];
      const pr = b.pressed === true ? 2 : b.pressed === false ? 1 : 0;
      u8[o++] = (b.enabled ? 1 : 0) | (b.hasSplit ? 2 : 0) | (b.menuWhenOff ? 4 : 0) | (pr << 3);
    }
    for (let i = 0; i < nRove; i++) {
      const r = rove[i];
      u8[o++] = (r.visible ? 1 : 0) | (r.off ? 2 : 0) | (r.isStop ? 4 : 0);
    }
    if (x.plan_sync(p, cap) !== 0) return null;
    const op = x.out_ptr(), ol = x.out_len();
    const odv = new DataView(x.memory.buffer, op, ol);
    const ou8 = new Uint8Array(x.memory.buffer, op, ol);
    const gone = odv.getInt32(0, true) !== 0;
    const roveCur = odv.getInt32(4, true);
    let r = 8;
    const ctxOut = new Array(nCtx);
    for (let i = 0; i < nCtx; i++) {
      const v = ou8[r++];
      ctxOut[i] = {
        optHidden: (v & 1) !== 0,
        optDisabled: (v & 2) !== 0,
        tabHidden: (v & 4) !== 0,
        tabChanged: (v & 8) !== 0,
      };
    }
    const btnsOut = new Array(nBtns);
    for (let i = 0; i < nBtns; i++) {
      const v = ou8[r++];
      const pr = (v >> 2) & 3;
      btnsOut[i] = {
        disabled: (v & 1) !== 0,
        splitDisabled: (v & 2) !== 0,
        ariaPressed: pr === 2 ? 'true' : pr === 1 ? 'false' : null,
      };
    }
    uiStats.calls++;
    uiStats.sync++;
    return { gone, roveCur, ctx: ctxOut, buttons: btnsOut };
  } catch (err) { off(); return null; }
}

export function nativePlanGallery(input) {
  if (!x || forceJs) return null;
  try {
    const opts = input.options || [];
    const nOpts = opts.length;
    const cap = 132 + nOpts;
    const p = x.prep(cap);
    if (!p) return null;
    const dv = new DataView(x.memory.buffer, p, cap);
    const u8 = new Uint8Array(x.memory.buffer, p, cap);
    const flags =
      (input.on ? 1 : 0) |
      (input.code ? 2 : 0) |
      (input.rbFollow ? 4 : 0) |
      (input.hasWidths ? 8 : 0);
    dv.setUint32(0, flags, true);
    dv.setInt32(4, input.nTiles ?? 6, true);
    dv.setInt32(8, input.rbStart ?? 0, true);
    dv.setInt32(12, input.prevListN ?? -1, true);
    dv.setInt32(16, input.toSize ?? 0, true);
    dv.setInt32(20, input.currentSlot ?? -1, true);
    dv.setUint32(24, input.hasValMask ?? 0, true);
    dv.setUint32(28, input.hiddenMask ?? 0, true);
    dv.setUint32(32, input.inToMask ?? 0, true);
    dv.setUint32(36, input.usedLevelsMask ?? 0, true);
    const lc = input.levelCodes || [-99, -99, -99, -99, -99, -99];
    for (let k = 0; k < 6; k++) dv.setInt8(40 + k, lc[k] ?? -99);
    const ws = input.widths;
    if (input.hasWidths && ws) {
      for (let s = 0; s < 10; s++) dv.setFloat64(48 + s * 8, ws[s] || 0, true);
    }
    dv.setUint32(128, nOpts, true);
    for (let i = 0; i < nOpts; i++) {
      const o = opts[i];
      u8[132 + i] = (o.kind & 3) | (o.isCurrent ? 4 : 0) | (o.inTo ? 8 : 0);
    }
    if (x.plan_gallery(p, cap) !== 0) return null;
    const op = x.out_ptr(), ol = x.out_len();
    const odv = new DataView(x.memory.buffer, op, ol);
    const ou8 = new Uint8Array(x.memory.buffer, op, ol);
    const newStart = odv.getInt32(0, true);
    const listLen = odv.getInt32(4, true);
    const startsLen = odv.getInt32(8, true);
    const flagsOut = odv.getUint32(12, true);
    const rowWidth = odv.getFloat64(16, true);
    const order = new Array(10);
    for (let i = 0; i < 10; i++) order[i] = ou8[24 + i];
    const tiles = new Array(10);
    for (let s = 0; s < 10; s++) {
      const tb = ou8[34 + s];
      tiles[s] = {
        hidden: (tb & 1) !== 0,
        ariaPressed: (tb & 2) !== 0,
        ariaDisabled: (tb & 4) !== 0,
        showWhy: (tb & 8) !== 0,
      };
    }
    const optsOut = new Array(nOpts);
    for (let i = 0; i < nOpts; i++) {
      const ob = ou8[44 + i];
      optsOut[i] = {
        skip: (ob & 1) !== 0,
        hidden: (ob & 2) !== 0,
        disabled: (ob & 4) !== 0,
        writeHidden: (ob & 8) !== 0,
      };
    }
    uiStats.calls++;
    uiStats.gallery++;
    return {
      newStart,
      listLen,
      startsLen,
      paged: (flagsOut & 1) !== 0,
      listChanged: (flagsOut & 2) !== 0,
      upDisabled: (flagsOut & 4) !== 0,
      downDisabled: (flagsOut & 8) !== 0,
      selectDisabled: (flagsOut & 16) !== 0,
      rowWidth,
      order,
      tiles,
      options: optsOut,
    };
  } catch (err) { off(); return null; }
}

export function nativePlanPack(items, small) {
  if (!x || forceJs) return null;
  try {
    const n = items.length;
    const p = x.prep(Math.max(n, 1));
    if (!p) return null;
    const u8 = new Uint8Array(x.memory.buffer, p, n);
    for (let i = 0; i < n; i++) {
      const it = items[i];
      u8[i] = (it.big ? 1 : 0) | (it.brk ? 2 : 0);
    }
    if (x.plan_pack(p, n, small ? 1 : 0) !== 0) return null;
    const op = x.out_ptr(), ol = x.out_len();
    const odv = new DataView(x.memory.buffer, op, ol);
    const cols = odv.getUint32(0, true);
    const brkCount = odv.getUint32(4, true);
    const brk = new Array(brkCount);
    for (let i = 0; i < brkCount; i++) brk[i] = odv.getUint32(8 + i * 4, true);
    uiStats.calls++;
    uiStats.pack++;
    return { n: cols, brk };
  } catch (err) { off(); return null; }
}

export function nativePlanTwoLines(text) {
  if (!x || forceJs || typeof text !== 'string') return null;
  try {
    const len = text.length;
    const p = x.prep(Math.max(len * 2, 2));
    if (!p) return null;
    const u16 = new Uint16Array(x.memory.buffer, p, len);
    for (let i = 0; i < len; i++) u16[i] = text.charCodeAt(i);
    const split = x.plan_two_lines(p, len);
    uiStats.calls++;
    uiStats.twoLines++;
    return split;
  } catch (err) { off(); return null; }
}

export function nativePlanFit(groups, flags) {
  if (!x || forceJs) return null;
  try {
    const n = groups.length;
    const cap = 8 + n * 8;
    const p = x.prep(cap);
    if (!p) return null;
    const dv = new DataView(x.memory.buffer, p, cap);
    const f =
      (flags.gal ? 1 : 0) |
      (flags.wide ? 2 : 0) |
      (flags.wideLay ? 4 : 0) |
      (flags.foldsGroups ? 8 : 0);
    dv.setUint32(0, f, true);
    dv.setUint32(4, n, true);
    for (let i = 0; i < n; i++) {
      const g = groups[i], off = 8 + i * 8;
      dv.setInt32(off, g.rank | 0, true);
      dv.setUint16(off + 4, g.itemCount & 0xffff, true);
      dv.setUint8(off + 6, (g.spare ? 1 : 0) | (g.lay ? 2 : 0));
      dv.setUint8(off + 7, 0);
    }
    if (x.plan_fit(p, cap) !== 0) return null;
    const op = x.out_ptr(), ol = x.out_len();
    const odv = new DataView(x.memory.buffer, op, ol);
    const ou8 = new Uint8Array(x.memory.buffer, op, ol);
    const nSteps = odv.getUint32(0, true);
    const nOrder = odv.getUint32(4, true);
    const steps = new Array(nSteps);
    let r = 8;
    for (let i = 0; i < nSteps; i++) {
      steps[i] = {
        kind: FIT_STEP_KINDS[ou8[r]],
        arg: ou8[r + 1],
        chain: ou8[r + 2] ? 'names' : null,
        spare: ou8[r + 3] !== 0,
      };
      r += 4;
    }
    const order = new Array(nOrder);
    for (let i = 0; i < nOrder; i++) {
      order[i] = odv.getUint32(r + i * 4, true);
    }
    uiStats.calls++;
    uiStats.fit++;
    return { steps, order };
  } catch (err) { off(); return null; }
}

export function nativePlanFoldSets(gs, need) {
  if (!x || forceJs) return null;
  try {
    const n = gs.length;
    const cap = 16 + n * 24;
    const p = x.prep(cap);
    if (!p) return null;
    const dv = new DataView(x.memory.buffer, p, cap);
    dv.setFloat64(0, need, true);
    dv.setUint32(8, n, true);
    dv.setUint32(12, 0, true);
    for (let i = 0; i < n; i++) {
      const g = gs[i], off = 16 + i * 24;
      dv.setFloat64(off, g.gain, true);
      dv.setInt32(off + 8, g.c | 0, true);
      dv.setInt32(off + 12, g.n | 0, true);
      dv.setInt32(off + 16, g.at | 0, true);
      dv.setInt32(off + 20, 0, true);
    }
    if (x.plan_fold_sets(p, cap) !== 0) return null;
    const op = x.out_ptr(), ol = x.out_len();
    const odv = new DataView(x.memory.buffer, op, ol);
    const nMasks = odv.getUint32(0, true);
    const masks = new Array(nMasks);
    for (let i = 0; i < nMasks; i++) masks[i] = odv.getUint32(4 + i * 4, true);
    uiStats.calls++;
    uiStats.foldSets++;
    return masks;
  } catch (err) { off(); return null; }
}

// bytes: the module. Resolves to true when it runs.
// (o.exports: the tests' hook, a module's exports with a call swapped to trap)
export async function loadUi(bytes, o) {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = o && o.exports ? o.exports : instance.exports;
    for (const f of ['prep', 'out_ptr', 'out_len', 'plan_rove', 'plan_sync', 'plan_gallery', 'plan_pack', 'plan_two_lines', 'plan_fit', 'plan_fold_sets']) {
      if (typeof e[f] !== 'function') return false;
    }
    if (!(e.memory instanceof WebAssembly.Memory)) return false;
    x = e;
    return true;
  } catch (err) {
    x = null;
    return false;
  }
}

export function unloadUi() { x = null; }
