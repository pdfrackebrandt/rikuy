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
  search: 0,
  outline: 0,
  status: 0,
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

const te = new TextEncoder();
const td = new TextDecoder();

const NON_ASCII = /[^\x00-\x7f]/;
const normNfd = (s) => {
  const str = String(s == null ? '' : s);
  return NON_ASCII.test(str) ? str.toLowerCase().normalize('NFD') : str;
};

// WeakMap cache of UTF-8 encoded command names for static command catalogs (keyed by entries array).
// order and recentIdx are always refreshed per call so mutated scores/recency are never stale.
const searchCatalogCache = new WeakMap();

function encodeSearchCatalog(entries) {
  const n = entries.length;
  const cached = searchCatalogCache.get(entries);
  if (cached && cached.n === n) return cached;
  let total = 0;
  const encNames = new Array(n);
  for (let i = 0; i < n; i++) {
    const names = entries[i].names || [];
    const m = names.length;
    const arr = new Array(m);
    total += 10; // order(4) + recentIdx(4) + nNames(2)
    for (let j = 0; j < m; j++) {
      const b = te.encode(normNfd(names[j]));
      arr[j] = b;
      total += 2 + b.length;
    }
    encNames[i] = arr;
  }
  const buf = new Uint8Array(total);
  const dv = new DataView(buf.buffer);
  const offsets = new Uint32Array(n);
  let pos = 0;
  for (let i = 0; i < n; i++) {
    offsets[i] = pos;
    const arr = encNames[i];
    dv.setInt32(pos, entries[i].order | 0, true);
    dv.setInt32(pos + 4, -1, true);
    dv.setUint16(pos + 8, arr.length & 0xffff, true);
    pos += 10;
    for (let j = 0; j < arr.length; j++) {
      const b = arr[j];
      dv.setUint16(pos, b.length & 0xffff, true);
      pos += 2;
      buf.set(b, pos);
      pos += b.length;
    }
  }
  const rec = { n, buf, offsets };
  searchCatalogCache.set(entries, rec);
  return rec;
}

export function nativePlanSearch(query, entries, max = 12) {
  if (!x || forceJs) return null;
  try {
    const qBytes = te.encode(normNfd(query));
    const n = entries.length;
    const cat = encodeSearchCatalog(entries);
    const cap = 12 + qBytes.length + cat.buf.length;
    const p = x.prep(cap);
    if (!p) return null;
    const dv = new DataView(x.memory.buffer, p, cap);
    const u8 = new Uint8Array(x.memory.buffer, p, cap);
    dv.setUint32(0, Math.max(0, max | 0), true);
    dv.setUint32(4, qBytes.length, true);
    dv.setUint32(8, n, true);
    u8.set(qBytes, 12);
    const base = 12 + qBytes.length;
    u8.set(cat.buf, base);
    const offs = cat.offsets;
    for (let i = 0; i < n; i++) {
      const e = entries[i];
      const o = base + offs[i];
      dv.setInt32(o, e.order | 0, true);
      dv.setInt32(o + 4, e.recentIdx == null ? -1 : (e.recentIdx | 0), true);
    }
    if (x.plan_search(p, cap) !== 0) return null;
    const op = x.out_ptr(), ol = x.out_len();
    const odv = new DataView(x.memory.buffer, op, ol);
    const nHits = odv.getUint32(0, true);
    const hits = new Array(nHits);
    for (let i = 0; i < nHits; i++) {
      const o = 4 + i * 8;
      hits[i] = {
        idx: odv.getUint32(o, true),
        score: odv.getInt32(o + 4, true) / 2,
      };
    }
    uiStats.calls++;
    uiStats.search++;
    return hits;
  } catch (err) { off(); return null; }
}

export function nativePlanOutline(rows, opts = {}) {
  if (!x || forceJs) return null;
  try {
    const n = rows.length;
    const cap = 28 + n * 24;
    const p = x.prep(cap);
    if (!p) return null;
    const dv = new DataView(x.memory.buffer, p, cap);
    const u8 = new Uint8Array(x.memory.buffer, p, cap);
    const levels = opts.levels == null ? 9 : (opts.levels >>> 0);
    const withText = opts.withText ? 1 : 0;
    const activeMode = opts.activeMode ? (opts.activeMode & 3) : 0;
    const filterActive = opts.filterActive ? 8 : 0;
    dv.setUint32(0, levels, true);
    dv.setUint32(4, withText | (activeMode << 1) | filterActive, true);
    dv.setFloat64(8, opts.threshold == null ? 0 : +opts.threshold, true);
    dv.setInt32(16, opts.caretFile == null ? 0 : (opts.caretFile | 0), true);
    dv.setInt32(20, opts.caretOffset == null ? 0 : (opts.caretOffset | 0), true);
    dv.setUint32(24, n, true);
    for (let i = 0; i < n; i++) {
      const r = rows[i];
      const o = 28 + i * 24;
      const rf =
        (r.isHeading ? 1 : 0) |
        (r.collapsed ? 2 : 0) |
        (r.valid !== false ? 4 : 0) |
        (r.connected ? 8 : 0) |
        (r.filterMatch ? 16 : 0);
      u8[o] = rf;
      u8[o + 1] = r.level ? (r.level & 0xff) : 0;
      u8[o + 2] = 0;
      u8[o + 3] = 0;
      dv.setInt32(o + 4, r.fileId | 0, true);
      dv.setInt32(o + 8, r.offset | 0, true);
      dv.setInt32(o + 12, 0, true);
      dv.setFloat64(o + 16, r.top == null ? 0 : +r.top, true);
    }
    if (x.plan_outline(p, cap) !== 0) return null;
    const op = x.out_ptr(), ol = x.out_len();
    const odv = new DataView(x.memory.buffer, op, ol);
    const ou8 = new Uint8Array(x.memory.buffer, op, ol);
    const nVis = odv.getUint32(0, true);
    const topLevel = odv.getUint32(4, true);
    const empty = odv.getUint32(8, true) !== 0;
    const activeVisIdx = odv.getInt32(12, true);
    const activeHeadIdx = odv.getInt32(16, true);
    const visible = new Array(nVis);
    for (let i = 0; i < nVis; i++) {
      const o = 20 + i * 8;
      const vf = ou8[o + 7];
      visible[i] = {
        rowIdx: odv.getUint32(o, true),
        indent: ou8[o + 4],
        ariaLevel: ou8[o + 5],
        levelClass: ou8[o + 6],
        isHeading: (vf & 1) !== 0,
        hasToggle: (vf & 2) !== 0,
        collapsed: (vf & 4) !== 0,
      };
    }
    uiStats.calls++;
    uiStats.outline++;
    return { topLevel, empty, activeVisIdx, activeHeadIdx, visible };
  } catch (err) { off(); return null; }
}

const SAVE_STATE_CODE = { kept: 0, saved: 1, partial: 2, failed: 3, dirty: 4, custom: 5 };
const TEX_KIND_CODE = {
  none: 0,
  idle: 0,
  index: 1,
  engine: 2,
  'compile-engine': 3,
  core: 4,
  fetch: 5,
  pass: 6,
  driver: 7,
  tool: 8,
  'tool-fetch': 9,
  bibtex: 10,
  'biber-fetch': 11,
  biber: 12,
};
const TEX_ENGINE_CODE = { pdflatex: 1, xelatex: 2, lualatex: 3, latex: 4 };

export function nativePlanStatus(input = {}) {
  if (!x || forceJs) return null;
  try {
    const toolBytes = input.tool ? te.encode(String(input.tool)) : new Uint8Array(0);
    const customSaveBytes = input.customSave != null ? te.encode(String(input.customSave)) : new Uint8Array(0);
    const cap = 76 + toolBytes.length + customSaveBytes.length;
    const p = x.prep(cap);
    if (!p) return null;
    const dv = new DataView(x.memory.buffer, p, cap);
    const u8 = new Uint8Array(x.memory.buffer, p, cap);
    dv.setUint32(0, Math.max(0, input.pageCount | 0), true);
    dv.setUint32(4, Math.max(0, input.rawPage | 0), true);
    dv.setUint32(8, Math.max(0, input.totalWords | 0), true);
    dv.setUint32(12, Math.max(0, input.selWords | 0), true);
    dv.setUint32(16, Math.max(0, input.totalProblems | 0), true);
    dv.setUint32(20, Math.max(0, input.seriousProblems | 0), true);
    const flags = (input.hasSelection ? 1 : 0) | (input.singleFile ? 2 : 0);
    dv.setUint32(24, flags, true);
    u8[28] = typeof input.saveState === 'number' ? input.saveState : (SAVE_STATE_CODE[input.saveState] ?? 0);
    u8[29] = typeof input.texKind === 'number' ? input.texKind : (TEX_KIND_CODE[input.texKind] ?? 0);
    u8[30] = typeof input.texEngine === 'number' ? input.texEngine : (TEX_ENGINE_CODE[input.texEngine] ?? 0);
    u8[31] = 0;
    dv.setUint32(32, Math.max(0, input.passNo | 0), true);
    dv.setFloat64(36, input.gotBytes == null ? 0 : +input.gotBytes, true);
    dv.setFloat64(44, input.totalBytes == null ? 0 : +input.totalBytes, true);
    dv.setFloat64(52, input.px == null ? (96 / 72.27) : +input.px, true);
    dv.setFloat64(60, input.pxPerPt == null ? (96 / 72.27) : +input.pxPerPt, true);
    dv.setUint32(68, toolBytes.length, true);
    dv.setUint32(72, customSaveBytes.length, true);
    if (toolBytes.length) u8.set(toolBytes, 76);
    if (customSaveBytes.length) u8.set(customSaveBytes, 76 + toolBytes.length);

    if (x.plan_status(p, cap) !== 0) return null;
    const op = x.out_ptr(), ol = x.out_len();
    const odv = new DataView(x.memory.buffer, op, ol);
    const ou8 = new Uint8Array(x.memory.buffer, op, ol);
    const pageNum = odv.getUint32(0, true);
    const zoomPct = odv.getInt32(4, true);
    const zoomSlider = odv.getInt32(8, true);
    const texProgressPct = odv.getInt32(12, true);
    const outFlags = odv.getUint32(16, true);
    let r = 20;
    const rdStr = () => {
      const len = odv.getUint32(r, true);
      r += 4;
      const s = td.decode(ou8.subarray(r, r + len));
      r += len;
      return s;
    };
    const pageText = rdStr();
    const wordsText = rdStr();
    const warnText = rdStr();
    const navBadge = rdStr();
    const saveText = rdStr();
    const texLabel = rdStr();
    const texAnnounce = rdStr();
    const zoomText = rdStr();
    uiStats.calls++;
    uiStats.status++;
    return {
      pageNum,
      pageText,
      wordsText,
      warnHidden: (outFlags & 1) !== 0,
      warnText,
      navBadge,
      saveText,
      saveQuiet: (outFlags & 2) !== 0,
      texLabel,
      texAnnounce,
      texProgressPct,
      texBarHidden: (outFlags & 4) !== 0,
      texBarBusy: (outFlags & 8) !== 0,
      zoomPct,
      zoomSlider,
      zoomText,
    };
  } catch (err) { off(); return null; }
}

// bytes: the module. Resolves to true when it runs.
// (o.exports: the tests' hook, a module's exports with a call swapped to trap)
export async function loadUi(bytes, o) {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = o && o.exports ? o.exports : instance.exports;
    for (const f of ['prep', 'out_ptr', 'out_len', 'plan_rove', 'plan_sync', 'plan_gallery', 'plan_pack', 'plan_two_lines', 'plan_fit', 'plan_fold_sets', 'plan_search', 'plan_outline', 'plan_status']) {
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
