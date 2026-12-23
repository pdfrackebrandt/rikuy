// Rikuy layout: measure flow items once, paginate arithmetically, and
// touch only the pages whose contents changed.

import { clusterEdge } from './editor.js';
import { BASE_COLORS, DVIPS_COLORS } from './ui/kit.js';
import { builtinSlots, lenPt as lenPtOf } from './pagesrc.js';
import { lineOn, breakParagraphs, measureFontCanvas } from './linenative.js';

// Hybrid rust/line fast-load constants and pure helpers (B11b).
export const HYBRID_MIN_ITEMS = 150;
export const HYBRID_EXACT_WINDOW = 60;
export const HYBRID_REFINE_SLICE = 100;
const PLAIN_P_CLASSES = new Set(['it', 'p', 'ind', 'cont', 'al-left', 'al-right', 'al-center', 'al-justify', 'nohy']);

// Eligibility gate: only single-font plain body paragraphs with no inline styling runs, atoms,
// math, footnotes, \hfill, wrapped floats, ghosts, custom paraLook styles, or rowSplit qualify.
export function isHybridEligible(it) {
  if (!it || it.kind !== 'p') return false;
  if (it.rowSplit || it.wrapFloat || it.wrapOf || it.ghost || it.isFloat || it.fill) return false;
  if (it.fnIdx && it.fnIdx.length) return false;
  const el = it.el;
  if (!el || !el.classList) return false;
  if (el.dataset && el.dataset.ctx && el.dataset.ctx !== 'p') return false;
  if (el.dir === 'rtl') return false;
  for (let i = 0; i < el.classList.length; i++) {
    if (!PLAIN_P_CLASSES.has(el.classList[i])) return false;
  }
  const st = el.style;
  if (st && st.cssText) {
    if (st.length > 1 || (st.length === 1 && st[0] !== 'margin-top')) return false;
  }
  let hasText = false;
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 3) {
      if (n.data && n.data.trim()) hasText = true;
      continue;
    }
    if (n.nodeType === 1) {
      const tag = n.tagName;
      if ((tag !== 'SPAN' && tag !== 'span') || n.className !== 't') return false;
      if (n.childElementCount > 0) return false;
      if (n.style && n.style.cssText) return false;
      if (n.textContent && n.textContent.trim()) hasText = true;
      continue;
    }
    return false;
  }
  return hasText;
}

export function syntheticLines(lineCount, lineHeight) {
  if (!(lineCount >= 2) || !(lineHeight > 0)) return null;
  const out = new Array(lineCount);
  for (let k = 0; k < lineCount; k++) out[k] = { t: k * lineHeight, b: (k + 1) * lineHeight };
  return out;
}

function sameLines(la, lb) {
  if (!la && !lb) return true;
  if (!la || !lb || la.length !== lb.length) return false;
  for (let k = 0; k < la.length; k++) if (Math.abs(la[k].t - lb[k].t) >= 0.01) return false;
  return true;
}

const EPS = 1.5;
const IN = 72.27;
// letters of scripts that are hyphened where a word is cut
const HYPHENED = /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Armenian}\p{Script=Georgian}]/u;

// The page as LaTeX lays it out (pt): the paper (its size by name or given, turned for
// landscape), the text block and where it sits, the head and the foot, the columns. With geometry
// loaded its keys decide as geometry does (a margin given alone keeps the other at its default,
// the text block is 0.7 of the paper where nothing says otherwise, the rest split 1:1 across and
// 2:3 down, 2:3 inside to outside on two sided pages); without it the standard classes' own
// sums (size10.clo and its like). test/page.test.mjs holds these against TeX's own numbers.
const PAPERS = { a0: [2383.94, 3370.39], a1: [1683.78, 2383.94], a2: [1193.48, 1683.78], a3: [845.05, 1193.48], a4: [597.51, 845.05], a5: [421.10, 597.51], a6: [298.75, 421.10],
  b0: [2845.28, 4023.21], b1: [2011.61, 2845.28], b2: [1422.64, 2011.61], b3: [1004.38, 1422.64], b4: [711.32, 1004.38], b5: [500.77, 711.32], b6: [355.66, 500.77],
  letter: [614.295, 794.97], legal: [614.295, 1011.78], executive: [523.96, 758.84] };
const UNITS = { pt: 1, bp: 72.27 / 72, mm: 72.27 / 25.4, cm: 72.27 / 2.54, in: 72.27, pc: 12, dd: 1238 / 1157, cc: 12 * 1238 / 1157, sp: 1 / 65536 };
function len(v, rel) {
  if (v == null || v === true) return null;
  const m = /^\s*\{?\s*(-?(?:\d+(?:\.\d*)?|\.\d+))\s*(pt|bp|mm|cm|in|pc|dd|cc|sp|\\paperwidth|\\paperheight)?\s*\}?\s*$/.exec(String(v).slice(0, 60));
  if (!m) return null;
  const x = parseFloat(m[1]), u = m[2] || 'pt';
  if (u[0] === '\\') return rel ? x * (u === '\\paperheight' ? rel.h : rel.w) : null;
  return x * UNITS[u];
}
// {a,b} or a: the two of a pair (hmargin={1cm,2cm})
function pair(v) {
  if (v == null || v === true) return [null, null];
  const t = String(v).trim().replace(/^\{|\}$/g, '');
  const k = t.indexOf(',');
  return k < 0 ? [t, t] : [t.slice(0, k), t.slice(k + 1)];
}
const ratioOf = (v, d) => { const m = /^\{?(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)/.exec(String(v || '').slice(0, 40).replace(/\s+/g, '')); return m && +m[1] + +m[2] > 0 ? +m[1] / (+m[1] + +m[2]) : d; };
const trunc = (x) => (x < 0 ? Math.ceil(x) : Math.floor(x));
export function paperSize(opts) {
  // (geometry's pass ignores its keys: the class's paper stands)
  const geo = (!opts.geoPass && opts.geo) || {};
  let w, h;
  const named = Object.keys(geo).map((k) => /^([a-c][0-6]|letter|legal|executive)paper$/.exec(k)).filter(Boolean).pop();
  const pn = geo.paper || geo.papername;
  const name = named ? named[1] : pn ? String(pn).replace(/paper$/, '') : opts.paper;
  [w, h] = PAPERS[name] || PAPERS.letter;
  const pw = len(geo.paperwidth), ph = len(geo.paperheight);
  if (geo.papersize) { const [a, b] = pair(geo.papersize); if (len(a) && len(b)) { w = len(a); h = len(b); } }
  if (pw) w = pw;
  if (ph) h = ph;
  const land = geo.landscape === true || (opts.landscape && geo.portrait !== true);
  if (land && h > w) [w, h] = [h, w];
  return { w, h, land: !!land };
}

// The sheet the PDF has: LaTeX's paper where something sets the PDF's size from it (geometry, with
// or without pass, hyperref, KOMA's typearea, memoir, beamer: opts.media), else A4 upright,
// whatever the class's paper: TeX Live's engines start every PDF on A4 (pdfTeX, XeTeX and LuaTeX
// measured), and the class's text block then sits on it from the top left as TeX puts it.
const A4 = { w: PAPERS.a4[0], h: PAPERS.a4[1], land: false };
export function sheetSize(opts) {
  // (the PDF itself, where one was made of this set up: its first page; beamer's slides are not
  // laid out as slides here, so they keep the paper the class sums are made for)
  const P = opts.pdfSheet;
  if (P && opts.cls !== 'beamer' && P.w > 50 && P.h > 50) return { w: P.w, h: P.h, land: P.w > P.h, pdf: true };
  return opts.media || opts.geometry ? paperSize(opts) : A4;
}

export function geometry(opts) {
  // (a base size beyond 10, 11 and 12pt, extarticle's or KOMA's: src/model.js gives its measures)
  const X = opts.ext;
  const pt = X ? X.fs : opts.pt || 10;
  const bs = X ? X.bs : { 10: 12, 11: 13.6, 12: 14.5 }[pt] || 12;
  const tw0 = X ? X.tw : { 10: 345, 11: 360, 12: 390 }[pt] || 345;
  const P = paperSize(opts);
  const geo = (!opts.geoPass && opts.geo) || {};
  const cols = opts.twocolumn ? 2 : 1;
  const two = geo.twoside === true || (!!opts.twoside && geo.asymmetric !== true);
  let hh = 12, hs = 25, fs = 30;
  if (len(geo.headheight) != null) hh = len(geo.headheight);
  if (len(geo.headsep) != null) hs = len(geo.headsep);
  if (len(geo.footskip) != null) fs = len(geo.footskip);
  if (geo.nohead || geo.noheadfoot) { hh = 0; hs = 0; }
  if (geo.nofoot || geo.noheadfoot) fs = 0;
  let tw, th, ml, mlE, mt;
  if (opts.geometry && !opts.geoPass) {
    const rel = { w: P.w, h: P.h };
    const L = (v) => len(v, rel);
    const b = L(geo.bindingoffset) || 0;
    const [mh, mv] = pair(geo.margin);
    const [hl, hr] = pair(geo.hmargin), [vt, vb] = pair(geo.vmargin);
    const first = (...v) => { for (const x of v) { const y = L(x); if (y != null) return y; } return null; };
    let left = first(geo.left, geo.lmargin, geo.inner, hl, mh), right = first(geo.right, geo.rmargin, geo.outer, hr, mh);
    let top = first(geo.top, geo.tmargin, vt, mv), bottom = first(geo.bottom, geo.bmargin, vb, mv);
    const [bw, bh] = pair(geo.body || geo.text);
    let width = first(geo.textwidth, geo.width, bw);
    let height = first(geo.textheight, geo.height, bh);
    if (height == null && geo.lines && /^\d+$/.test(String(geo.lines).trim())) height = (+geo.lines - 1) * bs * (opts.spread || 1) + pt;
    const [sh, sv] = pair(geo.scale);
    const hscale = parseFloat(geo.hscale) || parseFloat(sh) || 0.7, vscale = parseFloat(geo.vscale) || parseFloat(sv) || 0.7;
    const hr0 = geo.centering || geo.hcentering ? 0.5 : ratioOf(geo.hmarginratio || pair(geo.marginratio)[0] || pair(geo.ratio)[0], two ? 0.4 : 0.5);
    const vr0 = geo.centering || geo.vcentering ? 0.5 : ratioOf(geo.vmarginratio || pair(geo.marginratio)[1] || pair(geo.ratio)[1], 0.4);
    // across
    const W = P.w - b;
    const solve = (A, a, z, size, scale, r, base, given) => {
      if (size != null && a != null) return [a, size, A - a - size];
      if (size != null && z != null) return [A - z - size, size, z];
      if (a != null && z != null) return [a, A - a - z, z];
      if (size != null) return [(A - size) * r, size, (A - size) * (1 - r)];
      const s0 = scale * base, d = [(A - s0) * r, s0, (A - s0) * (1 - r)];
      // (one margin alone: the other by the ratio where one is given, else the first of the
      // defaults, as geometry 5 does)
      if (a != null) { const o = given ? a * (1 - r) / r : d[0]; return [a, A - a - o, o]; }
      if (z != null) { const o = given ? z * r / (1 - r) : d[0]; return [o, A - o - z, z]; }
      return d;
    };
    const [l, w, r] = solve(W, left, right, width, hscale, hr0, P.w, !!(geo.hmarginratio || geo.marginratio || geo.ratio));
    tw = w; ml = b + l; mlE = two ? r : b + l;
    // down: the body holds the head and the foot where geometry is told to include them
    const incH = geo.includehead || geo.includeheadfoot || geo.includeall, incF = geo.includefoot || geo.includeheadfoot || geo.includeall;
    const extra = (incH ? hh + hs : 0) + (incF ? fs : 0);
    const [t, bd] = solve(P.h, top, bottom, height != null ? height + extra : null, vscale, vr0, P.h, !!(geo.vmarginratio || geo.marginratio || geo.ratio));
    th = bd - extra; mt = t + (incH ? hh + hs : 0);
  } else if (opts.margins) {
    const M = opts.margins;
    tw = P.w - M.l - M.r; th = P.h - M.t - M.b; ml = mlE = M.l; mt = M.t;
  } else {
    // the standard classes: the text block from the base size, the margins from the paper
    tw = Math.min(P.w - 2 * IN, tw0 * cols);
    tw = trunc(tw);
    th = Math.floor((P.h - 3.5 * IN) / bs) * bs + pt;
    // (letter.cls: its own height of text, \topmargin 27pt, \headsep 45pt, \footskip 25pt)
    const L = opts.cls === 'letter' && !X ? { 10: 550, 11: 541.4, 12: 548.5 }[pt] : null;
    if (L) { th = L; hs = 45; fs = 25; }
    if (two) { ml = IN + trunc(0.4 * (P.w - tw) - IN); mlE = IN + trunc(0.6 * (P.w - tw) - IN); }
    else ml = mlE = IN + trunc((P.w - tw) / 2 - IN);
    const topmargin = L ? 27 : trunc((P.h - 2 * IN - hh - hs - th - fs) / 2);
    mt = IN + topmargin + hh + hs;
  }
  const pg = opts.page || {};
  // \headsep and \footskip set in the preamble where the class lays the page out: the header and
  // the footer move; the text too, unless \topmargin moved the other way (src/pagesrc.js
  // headFootEdits writes it so)
  const HL = (!opts.geometry || opts.geoPass) && pg.lengths;
  if (HL && HL.headsep) {
    // (each in order: one by hand moves the text, \addtolength{\topmargin}{\headsep} round one keeps it)
    for (const x of HL.headsep.steps || [HL.headsep]) {
      const to = x.add ? hs + x.pt : x.pt;
      if (!x.keep) mt += to - hs;
      hs = to;
    }
  }
  if (HL && HL.footskip) { if (HL.footskip.pt != null) fs = HL.footskip.pt; for (const d of HL.footskip.adds || []) fs += d; }
  const colsep = pg.colsep != null ? pg.colsep : len(geo.columnsep) != null ? len(geo.columnsep) : pt === 10 ? 10 : 10;
  // (hyphenation rides along: a change of it measures the lines again, src/app.js layoutPass)
  // pw, ph: the sheet; paperW, paperH: LaTeX's \paperwidth and \paperheight, which the class's
  // margins are worked out from (they differ where nothing sets the PDF's size)
  const S = sheetSize(opts);
  return { pw: S.w, ph: S.h, paperW: P.w, paperH: P.h, media: S !== A4, ml, mlE, mt, tw, th, footskip: fs, headsep: hs, headheight: hh, bs, pt, cols, twoside: two, colsep, colrule: pg.colrule || 0, land: S.land, hyph: pg.hyph || 'auto' };
}

// wrapfigure's i and o. On a one-sided page, inside is left and outside is right. On a
// two-sided page, inside is the left of an odd page and the right of an even page.
export function resolvedWrap(side, odd, twoside) {
  if (side === 'l' || side === 'r') return side;
  if (side !== 'i' && side !== 'o') return 'r';
  if (!twoside) return side === 'i' ? 'l' : 'r';
  const inner = odd ? 'l' : 'r';
  return side === 'i' ? inner : (inner === 'l' ? 'r' : 'l');
}

export class Layout {
  constructor(root, host) {
    this.root = root;     // contenteditable container of pages
    this.host = host;     // hidden measuring flow
    this.pages = [];      // [{el, flow, fns, folio, sig}]
    this.px = 1.33;
    this.g = null;
    this.planCache = null;
    this.hosts = new Map(); // measuring flows as wide as a column, by the number of columns
    this.page = {};       // the page's set up beyond its size (model.opts.page: src/pagesrc.js)
    this.hybridEnabled = true;
    this.hybridStats = { estimatedCount: 0, refinedCount: 0, hybridPasses: 0, hybridMs: 0 };
    this._fontCache = new Map();
    this._refineHandle = null;
    this._refineIsIdle = false;
  }

  getFontMetrics(fontCss) {
    if (!fontCss) return null;
    let m = this._fontCache.get(fontCss);
    if (m !== undefined) return m;
    try { m = measureFontCanvas(fontCss); } catch (e) { m = null; }
    this._fontCache.set(fontCss, m);
    return m;
  }

  viewportAnchorIndex(items) {
    if (!this.pages.length || !this.root) return 0;
    let sc = this.root.parentElement;
    while (sc && sc !== document.body && sc.scrollHeight <= sc.clientHeight + 2) sc = sc.parentElement;
    if (!sc || sc.scrollTop <= 100) return 0;
    const top = sc.scrollTop;
    if (this.g && this.g.web) {
      return sc.scrollHeight > 0 ? Math.floor(items.length * Math.min(1, top / sc.scrollHeight)) : 0;
    }
    for (let k = 0; k < this.pages.length; k++) {
      const P = this.pages[k];
      if (!P || !P.el) continue;
      if (P.el.offsetTop + P.el.offsetHeight >= top) {
        const first = P.entries && P.entries[0] && P.entries[0].it;
        if (first) {
          const idx = items.indexOf(first);
          if (idx >= 0) return idx;
        }
        break;
      }
    }
    return sc.scrollHeight > 0 ? Math.floor(items.length * Math.min(1, top / sc.scrollHeight)) : 0;
  }

  cancelRefine() {
    if (this._refineHandle == null) return;
    if (this._refineIsIdle && typeof cancelIdleCallback === 'function') cancelIdleCallback(this._refineHandle);
    else clearTimeout(this._refineHandle);
    this._refineHandle = null;
    this._refineIsIdle = false;
  }

  refineBatch(items, limit = HYBRID_REFINE_SLICE) {
    if (!items || !items.length) {
      this.hybridStats.estimatedCount = 0;
      return { refined: 0, remaining: 0, changed: false };
    }
    const slice = [];
    let totalEst = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.estimated) {
        totalEst++;
        if (slice.length < limit) slice.push(it);
      }
    }
    if (!slice.length) {
      this.hybridStats.estimatedCount = 0;
      return { refined: 0, remaining: 0, changed: false };
    }
    const saved = new Array(slice.length);
    for (let i = 0; i < slice.length; i++) {
      const it = slice[i];
      saved[i] = {
        oldH: it.h,
        oldLines: it.lines,
        oldPadAfter: it.padAfter,
        wasSplit: it._pg == null || it._pg < 0,
        oldMv: it.mv || 0,
        parent: it.el ? it.el.parentNode : null,
        next: it.el ? it.el.nextSibling : null,
        marginTop: it.el ? it.el.style.marginTop : '',
      };
      it.measured = false;
      it.estimated = false;
    }
    this.measure(slice, [], true);
    let changed = false;
    for (let i = 0; i < slice.length; i++) {
      const it = slice[i], r = saved[i];
      if (Math.abs(it.h - r.oldH) >= 0.01 || it.padAfter !== r.oldPadAfter || (r.wasSplit && !sameLines(r.oldLines, it.lines)) || (it.late && it.late.size > 0)) {
        changed = true;
        break;
      }
    }
    if (!changed) {
      // Restore elements in reverse order so nextSibling references stay valid when adjacent siblings are refined.
      for (let i = slice.length - 1; i >= 0; i--) {
        const it = slice[i], r = saved[i];
        it.mv = r.oldMv;
        if (r.parent && it.el) {
          it.el.style.marginTop = r.marginTop;
          r.parent.insertBefore(it.el, r.next);
        }
      }
      if (this.host && this.host.flow && this.host.flow.firstChild) this.host.flow.replaceChildren();
      for (const h of this.hosts.values()) if (h.firstChild) h.replaceChildren();
    }
    const remaining = totalEst - slice.length;
    this.hybridStats.refinedCount += slice.length;
    this.hybridStats.estimatedCount = remaining;
    return { refined: slice.length, remaining, changed };
  }

  scheduleRefine(onStep) {
    this.cancelRefine();
    const step = () => {
      this._refineHandle = null;
      this._refineIsIdle = false;
      const remaining = onStep();
      if (remaining > 0) this.scheduleRefine(onStep);
    };
    if (typeof requestIdleCallback === 'function') {
      this._refineIsIdle = true;
      this._refineHandle = requestIdleCallback(step, { timeout: 250 });
    } else {
      this._refineIsIdle = false;
      this._refineHandle = setTimeout(step, 16);
    }
  }

  setGeometry(g, px, sheet, sizes, opts) {
    this.g = g;
    this.px = px;
    this.opts = opts;
    this.page = opts.page || {};
    const S = sheet.style;
    const lh = g.bs * (opts.spread || 1);
    S.setProperty('--pt', px);
    S.setProperty('--fs', (g.pt * px) + 'px');
    S.setProperty('--lh', (lh * px) + 'px');
    S.setProperty('--lhr', (lh / g.pt).toFixed(4));
    // (cut: the left margin a phone leaves out of view, src/cmd/view.js marginCut; the even pages of a
    // two sided document have another left margin, so another width then)
    const cl = g.cut ? g.cut.l : 0, ce = g.cut ? g.cut.e : 0;
    S.setProperty('--pw', ((g.pw - cl) * px) + 'px');
    S.setProperty('--pwe', ((g.pw - ce) * px) + 'px');
    S.setProperty('--ph', (g.ph * px) + 'px');
    S.setProperty('--ml', ((g.ml - cl) * px) + 'px');
    // (a two sided document's even pages have the outer margin on the left)
    S.setProperty('--mle', (((g.mlE ?? g.ml) - ce) * px) + 'px');
    S.setProperty('--mt', (g.mt * px) + 'px');
    S.setProperty('--tw', (g.tw * px) + 'px');
    S.setProperty('--th', (g.th * px) + 'px');
    S.setProperty('--footskip', (g.footskip * px) + 'px');
    S.setProperty('--headsep', ((g.headsep ?? 25) * px) + 'px');
    S.setProperty('--colsep', ((g.colsep ?? 10) * px) + 'px');
    S.setProperty('--colrule', ((g.colrule || 0) * px) + 'px');
    S.setProperty('--parindent', ((opts.parindent ?? 15) * px) + 'px');
    for (const [k, v] of Object.entries(sizes)) S.setProperty('--z-' + k, v);
    const fnRatio = sizes.footnotesize;
    S.setProperty('--fnlh', ((opts.ext && opts.ext.fnbs) || { 10: 9.5, 11: 11, 12: 12 }[g.pt] || 9.5) / (g.pt * fnRatio));
    // \usepackage[none]{hyphenat}: the page breaks no word either
    sheet.classList.toggle('nohyph', this.page.hyph === 'none');
    for (const h of this.hosts.values()) h.remove();
    this.hosts.clear();
    for (const p of this.pages) p.sig = null;
  }

  // ---- columns ----------------------------------------------------------------------------
  // How many columns an item is set in: its multicols', else the document's (twocolumn), but the
  // title and a float of the page's width (figure*) run across
  colsOf(it) {
    // (R1: a landscape page's text in one column, as wide as the page is long)
    if (it.land) return 'L';
    if (it.cols > 1) return it.cols;
    if (this.g && this.g.cols > 1 && !spans(it)) return this.g.cols;
    return 1;
  }
  colW(k) { return (this.g.tw - (k - 1) * (this.g.colsep ?? 10)) / k; }
  hostFor(k) {
    if (k !== 'L' && k <= 1) return this.host.flow;
    let h = this.hosts.get(k);
    if (!h || !h.isConnected) {
      h = document.createElement('div');
      h.className = 'flow mcol';
      h.style.width = ((k === 'L' ? this.g.th : this.colW(k)) * this.px) + 'px';
      this.host.flow.parentNode.appendChild(h);
      this.hosts.set(k, h);
    }
    return h;
  }
  // Footnotes of a landscape page are as wide as its text (the portrait page's text height).
  // Measured in the portrait host they wrap an extra line, and the page then breaks earlier
  // than TeX where a footnote and an [h] float share a turned page (R1 L4).
  fnHost(wide) {
    if (!wide) return this.host.fns;
    let h = this.hosts.get('LF');
    if (!h || !h.isConnected) {
      h = document.createElement('div');
      h.className = 'fns';
      h.style.cssText = 'position:absolute;left:0;top:0;width:' + (this.g.th * this.px) + 'px';
      this.host.flow.parentNode.appendChild(h);
      this.hosts.set('LF', h);
    }
    return h;
  }

  // Measure items (and their footnotes) that lack metrics.
  // (R3) A wrapfigure and the paragraph after it, as wrapfig sets them: the figure at the side of
  // the paragraph's first lines and the words beside it (a CSS float in the paragraph, measured
  // with it), the paragraph cut across pages only below the figure. A figure taller than its
  // paragraph goes on beside the paragraphs after it, as wrapfig's line count does: each gets an
  // empty float of what is left (wrapGhosts). Returns the items to lay out (the figure is in its
  // paragraph's); pairs that no longer stand (the figure gone, a paragraph changed) part.
  wrapPairs(items) {
    let any = false;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.wrapSide || it.wrapOf || it.wrapIn) { any = true; break; }
    }
    if (!any) return items;
    const unpair = (P) => {
      if (P.wrapOf && P.wrapOf.el.parentNode === P.el) P.wrapOf.el.remove();
      P.wrapOf = null; P.wrapFloat = null; P.overhang = 0; P.measured = false; P.pieces = null;
      P.el.classList.remove('has-wrap'); P.el.style.height = '';
    };
    // (every item first, the first of all too: a pair whose figure went parts)
    items.forEach((P, k) => { if (P.wrapOf && P.wrapOf !== items[k - 1]) unpair(P); });
    const out = [];
    for (let i = 0; i < items.length; i++) {
      const W = items[i], P = items[i + 1];
      if (W.wrapIn && W.wrapIn !== P) W.wrapIn = null;
      if (W.wrapSide && P && P.kind === 'p' && !P.isFloat && oneCol(this.colsOf(P)) && this.colsOf(W) === this.colsOf(P)) {
        if (P.ghost) this.setGhost(P, null);
        if (W.el.parentNode !== P.el || P.el.firstChild !== W.el) {
          W.el.classList.add('wrap-in', 'wrap-' + resolvedWrap(W.wrapSide, true, !!(this.g && this.g.twoside)));
          W.el.style.marginTop = '';
          P.el.prepend(W.el);
          P.el.classList.add('has-wrap');
          P.measured = false; P.pieces = null;
        }
        P.wrapOf = W; P.wrapFloat = W.el; W.wrapIn = P;
        continue;
      }
      if (W.wrapSide && W.el.classList.contains('wrap-in')) { W.el.classList.remove('wrap-in', 'wrap-l', 'wrap-r'); W.measured = false; }
      out.push(W);
    }
    return out;
  }
  // an item's empty float of h px at a side, w px wide (null: none), measured again when it changes
  setGhost(Q, g) {
    const key = g ? g.side + ':' + Math.round(g.w) + ':' + Math.round(g.h) : '';
    if ((Q.ghostKey || '') === key) return false;
    Q.ghostKey = key; Q.ghost = null; Q.wrapFloat = null; Q.overhang = 0;
    Q.el.classList.remove('has-ghost', 'ghost-l'); Q.el.style.height = '';
    Q.el.style.removeProperty('--gw'); Q.el.style.removeProperty('--gh');
    // (a ::before of the paragraph, not an element: the caret has nothing to stop at)
    if (g) {
      Q.el.classList.add('has-ghost');
      if (g.side === 'l') Q.el.classList.add('ghost-l');
      Q.el.style.setProperty('--gw', Math.round(g.w) + 'px'); Q.el.style.setProperty('--gh', Math.round(g.h) + 'px');
      Q.ghost = { w: Math.round(g.w), h: Math.round(g.h), side: g.side }; Q.wrapFloat = Q.ghost;
    }
    Q.measured = false; Q.pieces = null;
    return true;
  }
  // A wrapped item measured: its lines beside the float are one (a cut goes below the float, the
  // float with the first piece); where the float reaches below its words, the item ends with its
  // words and the rest of the float is left over for the items after it (overhang, in px)
  wrapMeasure(it, r) {
    const F = it.wrapFloat, G = F && F === it.ghost ? F : null;
    if (!F || (!G && F.parentNode !== it.el)) { it.overhang = 0; return; }
    const fr = G ? null : F.getBoundingClientRect(), mb = G ? 0 : parseFloat(getComputedStyle(F).marginBottom) || 0;
    const fb = G ? G.h : fr.bottom + mb - r.top;
    // the words' bottom: every text of the item but the float's
    let tb = 0;
    const rg = document.createRange(), tw = document.createTreeWalker(it.el, NodeFilter.SHOW_TEXT);
    for (let n; (n = tw.nextNode());) {
      if ((!G && F.contains(n)) || !n.data.trim()) continue;
      rg.selectNodeContents(n);
      for (const q of rg.getClientRects()) if (q.height > 0) tb = Math.max(tb, q.bottom - r.top);
    }
    if (fb > tb + 1) {
      it.el.style.height = Math.max(1, tb).toFixed(2) + 'px';
      it.h = it.el.getBoundingClientRect().height;
      it.lines = null;
      it.overhang = fb - it.h;
      it.wrapW = G ? G.w : fr.width + (parseFloat(getComputedStyle(F).marginLeft) || 0) + (parseFloat(getComputedStyle(F).marginRight) || 0);
      it.wrapSideOf = G ? G.side : F.classList.contains('wrap-l') ? 'l' : 'r';
      return;
    }
    it.overhang = 0;
    if (it.lines) {
      const below = it.lines.filter((l) => l.t >= fb - 0.5);
      it.lines = below.length ? [{ t: 0, b: below[0].t }, ...below] : null;
      if (it.lines && it.lines.length < 2) it.lines = null;
    }
  }
  // the floats left over, beside the paragraphs after a wrapped one (a few, while one is left)
  wrapGhosts(items) {
    const want = new Map();
    for (let k = 0; k < items.length; k++) {
      const P = items[k];
      if (!P.wrapOf || !(P.overhang > 1)) continue;
      let left = P.overhang;
      for (let j = k + 1; j < items.length && j <= k + 8 && left > 1; j++) {
        const Q = items[j];
        if (Q.kind !== 'p' || Q.isFloat || Q.wrapOf || this.colsOf(Q) !== this.colsOf(P)) break;
        const h = left - (Q.sb || 0);
        if (h <= 1) break;
        const g = { h, w: P.wrapW, side: P.wrapSideOf };
        want.set(Q, g);
        this.setGhost(Q, g);
        if (!Q.measured) this.measure([Q], [], true);
        // (what is left of the float under this paragraph's words, for the next)
        left = Q.overhang > 1 ? Q.overhang : 0;
      }
    }
    for (const it of items) if (it.ghost && !want.has(it)) { this.setGhost(it, null); this.measure([it], [], true); }
  }

  measure(items, fns, inner) {
    const host = this.host;
    let todo = items.filter((it) => !it.measured);
    const fnTodo = fns.filter((f) => !f.measured);
    if (!todo.length && !fnTodo.length) { if (!inner) this.wrapGhosts(items); return; }
    // Hybrid fast-load (B11b): on large unmeasured batches, keep viewport + buffer on exact DOM
    // and estimate eligible offscreen plain paragraphs in one rust/line Wasm call.
    if (!inner && this.hybridEnabled && lineOn() && todo.length >= HYBRID_MIN_ITEMS && typeof getComputedStyle === 'function' && host && host.flow) {
      const cs = getComputedStyle(host.flow);
      const fontCss = (cs.fontStyle || 'normal') + ' ' + (cs.fontWeight || '400') + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      const metrics = this.getFontMetrics(fontCss);
      const lineH = parseFloat(cs.lineHeight) || ((this.g.bs * ((this.opts && this.opts.spread) || 1)) * this.px);
      if (metrics && lineH > 0) {
        const anchor = this.viewportAnchorIndex(items);
        const winStart = anchor > 0 ? Math.max(0, anchor - 20) : 0;
        const winEnd = Math.min(items.length, anchor + HYBRID_EXACT_WINDOW);
        const exactSet = new Set();
        for (let i = winStart; i < winEnd; i++) exactSet.add(items[i]);
        const domTodo = [], estTodo = [];
        for (let i = 0; i < todo.length; i++) {
          const it = todo[i];
          if (!exactSet.has(it) && isHybridEligible(it)) estTodo.push(it);
          else domTodo.push(it);
        }
        if (estTodo.length > 0) {
          const t0 = performance.now();
          const parindent = (this.opts && this.opts.parindent != null ? this.opts.parindent : 15) * this.px;
          const paras = new Array(estTodo.length);
          for (let i = 0; i < estTodo.length; i++) {
            const it = estTodo[i];
            const k = this.colsOf(it);
            const boxWidth = (k === 'L' ? this.g.th : k > 1 ? this.colW(k) : this.g.tw) * this.px;
            const firstIndent = (it.el.classList.contains('ind') && !it.el.classList.contains('cont')) ? parindent : 0;
            paras[i] = { text: it.el.textContent, boxWidth, lineHeight: lineH, firstIndent, hangIndent: 0, padV: 0, flags: 0 };
          }
          const res = breakParagraphs(metrics, paras);
          if (res && res.heights && res.counts) {
            const ptPx = this.g.pt * this.px;
            for (let i = 0; i < estTodo.length; i++) {
              const it = estTodo[i];
              const lc = res.counts[i * 3];
              it.h = res.heights[i];
              it.lines = syntheticLines(lc, lineH);
              it.fnLine = [];
              it.sb = it.sb0 = (it.sbEm || 0) * ptPx;
              it.padAfter = 0;
              it.measured = true;
              it.estimated = true;
              it.mv = (it.mv || 0) + 1;
              it.pieces = null;
              it.late = null;
            }
            this.hybridStats.hybridPasses++;
            this.hybridStats.hybridMs += performance.now() - t0;
            todo = domTodo;
          }
        }
      }
    }
    for (const it of todo) if (it.wrapFloat) it.el.style.height = '';
    const frags = new Map();
    for (const it of todo) {
      it.el.style.marginTop = '';
      const k = this.colsOf(it);
      if (!frags.has(k)) frags.set(k, document.createDocumentFragment());
      frags.get(k).appendChild(it.el);
    }
    for (const [k, f] of frags) this.hostFor(k).appendChild(f);
    // (R1) \hfill, \dotfill and \hrulefill to the margin, as TeX stretches them
    for (const it of todo) if (it.el.querySelector('.a-sp.fill')) fillLines(it.el);
    // (\intertext's groups of rows on one set of columns)
    for (const it of todo) if (it.el.classList.contains('dm') && it.el.querySelector(':scope > .intertext')) alignRows(it.el);
    // (R1) a tabbing's fields at its stops: those of the last line that set them before
    tabStops(todo, this.stops || (this.stops = new Map()));
    // (a footnote cited from a landscape item is set on a landscape page)
    const landFns = new Set();
    for (const it of items) if (it.land && it.fnIdx && it.block) for (const fi of it.fnIdx) { const f = it.block.fns[fi]; if (f) landFns.add(f); }
    const port = [], wide = [];
    for (const f of fnTodo) (landFns.has(f) ? wide : port).push(f);
    const take = (list, box) => { if (!list.length) return; const frag = document.createDocumentFragment(); for (const f of list) frag.appendChild(f.el); box.appendChild(frag); };
    take(port, host.fns);
    take(wide, this.fnHost(true));
    for (const it of todo) {
      const r = it.el.getBoundingClientRect();
      it.h = r.height;
      it.lines = it.rowSplit ? rowBoxes(it.el, r.top, r.height) : it.splittable ? lineBoxes(it.el, r.top, r.height) : null;
      // (a longtable's head and foot for the pages it runs on to: how tall they are, shown for the
      // measure and hidden again; a piece after the first holds the head, one before the last the foot)
      if (it.rowSplit) {
        const rep = [...it.el.querySelectorAll('tr.lt-rh, tr.lt-rf')];
        it.repH = it.repF = 0;
        if (rep.length) {
          for (const x of rep) x.classList.add('lt-show');
          for (const x of rep) { const h = x.getBoundingClientRect().height; if (x.classList.contains('lt-rh')) it.repH += h; else it.repF += h; }
          for (const x of rep) x.classList.remove('lt-show');
        }
      }
      // (a paragraph with a wrapped figure in it: cut below the figure only)
      if (it.wrapFloat) this.wrapMeasure(it, r);
      if (it.lines && it.lines.length < 2) it.lines = null;
      it.fnLine = [];
      if (it.fnIdx && it.fnIdx.length) {
        const marks = it.el.querySelectorAll('.fnm');
        for (const m of marks) {
          const mr = m.getBoundingClientRect();
          const cy = (mr.top + mr.bottom) / 2 - r.top;
          let li = 0;
          if (it.lines) for (let k = 0; k < it.lines.length; k++) if (cy >= it.lines[k].t) li = k;
          it.fnLine.push(li);
        }
      }
      it.sb = it.sb0 = (it.sbEm || 0) * this.g.pt * this.px;
      // (the space a list or a theorem leaves after it, its padding, which plan() lets the next
      // block's space before it take in)
      it.padAfter = it.el.classList.contains('pad-after') ? parseFloat(getComputedStyle(it.el).paddingBottom) || 0 : 0;
      it.measured = true;
      it.estimated = false;
      it.mv = (it.mv || 0) + 1;
      it.pieces = null;
      // a picture not loaded yet was measured at no height: the item is measured again when it
      // loads (App, the sheet's load listener)
      it.late = null;
      for (const im of it.el.querySelectorAll('img')) if (!im.complete) (it.late || (it.late = new Set())).add(im);
    }
    for (const f of fnTodo) { f.h = f.el.getBoundingClientRect().height + 1; f.measured = true; }
    if (!inner) {
      this.wrapGhosts(items);
      let est = 0;
      for (let i = 0; i < items.length; i++) if (items[i].estimated) est++;
      this.hybridStats.estimatedCount = est;
    }
  }

  // Items whose size changed after they were placed (a live figure that asked for a height):
  // measured again, and their pages rewritten even if the plan keeps them where they were, since
  // measuring takes an item out of its page.
  invalidate(its) {
    for (const it of its) { it.measured = false; it.estimated = false; it.pieces = null; }
    for (const P of this.pages) if (P.entries && P.entries.some((e) => its.includes(e.it))) P.sig = null;
  }

  // Pure pagination over measured items. A page: { entries, fns, used, fnH, marks, bands } and,
  // once closed, its number (num, fmt) and style. Paragraphs in columns (a two column document,
  // multicols) are set in bands of columns: filled one after another and, in multicols, balanced
  // where the environment ends on the page.
  plan(items) {
    // TeX's \addvspace: the space a list or a theorem leaves after it and the space the next
    // block asks before it are one, the larger of the two, not both. Two lists apart stood 1.6em
    // apart and TeX's 0.8em; after nested lists' ends, a list 19 pt below TeX's (test/lists.py
    // r5_fuzz). Worked out each plan, as a block's neighbour may change without it
    for (let k = 0; k < items.length; k++) { const it = items[k]; if (it.sb0 == null) continue; const P = items[k - 1]; it.sb = Math.max(0, it.sb0 - ((P && P.padAfter) || 0)); }
    // (R1: a landscape page's text is as tall as the portrait page's is wide)
    // (R1) TeX's first line on a page stands \topskip (the font's size) below the text's top, not a
    // whole line: a page holds (height - topskip) / baselineskip + 1 lines, a line more than a
    // page of lines each a baselineskip tall where LaTeX's classes make the height just that
    const top = Math.max(0, (this.g.bs || 12) * ((this.opts && this.opts.spread) || 1) - (this.g.pt || 10)) * this.px;
    // (the plan takes a piece up to EPS past its height; the allowance leaves TeX's page no such room)
    const H0 = this.g.th * this.px + top - (top ? EPS : 0), HL = this.g.tw * this.px + top - (top ? EPS : 0);
    let H = H0, land = null;
    const fnSep = this.g.pt * 1.1 * this.px;
    const two = !!this.g.twoside;
    const pages = [];
    let page = null;
    const deferred = [];
    const cnt = { num: 1, fmt: (this.opts && this.opts.numbering) || 'arabic', style: this.page.style || 'plain' };
    const newPage = () => { page = { entries: [], fns: [], used: 0, fnH: 0, marks: [] }; if (land) page.land = land; };
    const avail = () => H - page.used - page.fnH;
    const fnCost = (list) => (list.length ? (page.fns.length ? 0 : fnSep) + list.reduce((s, f) => s + f.h, 0) : 0);
    const pieceH = (it, a, b) => {
      const top = a === 0 || !it.lines ? 0 : it.lines[a].t;
      const bot = b == null || !it.lines ? it.h : it.lines[b].t;
      return bot - top + (a > 0 && it.repH ? it.repH : 0) + (b != null && it.repF ? it.repF : 0);
    };
    const fnsOf = (it, a, b) => {
      if (!it.fnIdx || !it.fnIdx.length) return [];
      const out = [];
      it.fnIdx.forEach((fi, j) => {
        const line = it.fnLine[j] ?? 0;
        if (line >= a && (b == null || line < b)) { const f = it.block.fns[fi]; if (f) out.push(f); }
      });
      return out;
    };
    // (the title on a page of its own, as report and book set it and titlepage asks, is empty)
    const titleStyle = this.opts && (this.opts.titlepage || /^(report|book|scrreprt|scrbook)$/.test(this.opts.cls || '')) ? 'empty' : 'plain';
    const markOf = (it) => {
      // the title's page and a chapter's first page take the plain style, as \maketitle and
      // \chapter say
      if (it.kind === 'title') page.marks.push({ thisStyle: titleStyle });
      else if (it.kind === 'h' && it.level === 0 && this.opts && this.opts.chapters) page.marks.push({ thisStyle: 'plain' });
    };
    const put = (it, a, b, sb) => {
      const fl = fnsOf(it, a, b);
      const cost = fnCost(fl);
      page.entries.push({ it, a, b, sb });
      page.used += sb + pieceH(it, a, b);
      page.fns.push(...fl);
      page.fnH += cost;
      if (a === 0) markOf(it);
    };
    // its number and style, from the marks on it (\pagenumbering starts again at 1)
    const number = (pg) => {
      for (const m of pg.marks) {
        if (m.numbering) { cnt.fmt = m.numbering; cnt.num = 1; }
        if (m.page != null) cnt.num = m.page;
        if (m.pageAdd) cnt.num += m.pageAdd;
        if (m.style) cnt.style = m.style;
        if (m.thisStyle) pg.thisStyle = m.thisStyle;
      }
      pg.num = cnt.num; pg.fmt = cnt.fmt; pg.style = cnt.style;
      cnt.num++;
    };
    const close = () => {
      number(page);
      pages.push(page);
      newPage();
      while (deferred.length) {
        const f = deferred[0];
        const sb = page.entries.length ? f.sb : 0;
        if (sb + f.h + fnCost(fnsOf(f, 0, null)) <= avail() + EPS || !page.entries.length) { put(f, 0, null, sb); deferred.shift(); }
        else break;
      }
    };
    // \cleardoublepage in a two sided document: the next page is odd, with a blank one before it
    const blankPage = (style) => {
      const b = { entries: [], fns: [], used: 0, fnH: 0, marks: style ? [{ thisStyle: style }] : [], blank: true };
      number(b);
      pages.push(b);
    };
    // (memoir's and KOMA-Script's \cleardoublepage leave the blank page with no head and no number,
    // the cleared style and cleardoublepage=empty, or plain where KOMA's option says so (the last
    // one given counts); the standard classes' keep the page's style)
    const O = this.opts || {}, kc = [...String(O.komaOpts || '').matchAll(/\bcleardoublepage\s*=\s*(\w+)/g)].pop();
    const cleared = O.cls === 'memoir' ? 'empty' : O.koma ? (!kc || kc[1] === 'empty' ? 'empty' : kc[1] === 'plain' ? 'plain' : null) : null;
    const toOdd = () => { if (two && !(cnt.num % 2)) blankPage(cleared); };
    // \ifodd\value{page}\hbox{}\clearpage\fi: on a page of the other parity, that page ends (an
    // empty one is left blank), so the text goes on on the next
    const parity = (want) => {
      const odd = cnt.num % 2 === 1;
      if (want === 'even' ? !odd : odd) return;
      if (page.entries.length || deferred.length) close(); else blankPage();
    };
    // ---- bands of columns ----
    // the run of items set in k columns from items[i]: [i, j)
    const runEnd = (i, k, region) => {
      let j = i + 1, last = i;
      for (; j < items.length; j++) {
        const x = items[j];
        if (x.kind === 'break' || x.kind === 'mark') continue;
        if (this.colsOf(x) !== k || (x.region || null) !== region) break;
        last = j;
      }
      return last + 1;
    };
    // Fill k columns of height T from pos ({ i, a } in run): { cols, hs, end, done, page (a page break ended it) }
    const fill = (run, pos, k, T) => {
      const cols = [], hs = [];
      let i = pos.i, a = pos.a, pageBreak = false, par = null;
      for (let c = 0; c < k; c++) {
        const col = [];
        let used = 0;
        while (i < run.length) {
          const it = run[i];
          if (it.kind === 'mark') { col.push({ mark: it.mark }); i++; continue; }
          if (it.kind === 'break') {
            i++;
            // (\columnbreak ends a column; \newpage ends a column of a two column page, but the
            // page in multicols, as TeX does; Even and Odd page end the band, placeBand decides)
            if (it.only || (it.column && !it.region)) break;
            if (it.parity) { par = it.parity; break; }
            pageBreak = true;
            break;
          }
          const sb = used > 0 && a === 0 ? it.sb : 0;
          const need = sb + pieceH(it, a, null);
          if (used + need <= T + EPS || (!col.length && !(it.lines && it.lines.length - a >= 2))) { col.push({ it, a, b: null, sb }); used += need; i++; a = 0; continue; }
          if (it.lines && it.lines.length - a >= 2) {
            let best = -1;
            for (let b = a + 1; b < it.lines.length; b++) { if (used + sb + pieceH(it, a, b) <= T + EPS) best = b; else break; }
            if (best >= 0 && col.length && best - a < 2) best = -1;
            if (best < 0 && !col.length) best = a + 1;
            if (best > a) { col.push({ it, a, b: best, sb }); used += sb + pieceH(it, a, best); a = best; }
          }
          break;
        }
        cols.push(col); hs.push(used);
        if (pageBreak || par) break;
      }
      while (cols.length < k) { cols.push([]); hs.push(0); }
      return { cols, hs, end: { i, a }, done: i >= run.length, page: pageBreak, parity: par };
    };
    const placeBand = (run, k, balance) => {
      const sep = (it) => (it.region ? 12 * this.px : 0);
      let pos = { i: 0, a: 0 };
      let first = true;
      while (pos.i < run.length) {
        // (the multicols environment has \multicolsep above it and below it)
        const gapTop = first && page.entries.length ? sep(run[0]) : 0;
        let A = avail() - gapTop;
        if (A < this.g.bs * this.px * 1.5 && page.entries.length) { close(); continue; }
        let F = fill(run, pos, k, A);
        // (the band's footnotes go under it on the page: the columns are as much shorter, filled
        // again until what they hold and its footnotes fit)
        let cap = A;
        for (let n = 0; n < 4; n++) {
          const f = fnCost(F.cols.flat().filter((e) => e.it).flatMap((e) => fnsOf(e.it, e.a, e.b)));
          if (Math.max(0, ...F.hs) <= A - f + EPS || A - f <= this.g.bs * this.px) { cap = Math.min(cap, A - f); break; }
          cap = A - f;
          F = fill(run, pos, k, cap);
        }
        if (F.done && balance && !F.page) {
          let lo = 0, hi = cap;
          for (let n = 0; n < 16 && hi - lo > 0.5; n++) {
            const mid = (lo + hi) / 2;
            const G = fill(run, pos, k, mid);
            if (G.done) { hi = mid; } else lo = mid;
          }
          F = fill(run, pos, k, hi);
        }
        // (a band that holds nothing, as after \clearpage where Even page starts: none drawn)
        if (F.parity && !F.cols.some((c) => c.length)) { pos = F.end; parity(F.parity); first = false; continue; }
        const h = (F.done && (balance || F.page)) || F.parity ? Math.max(...F.hs) : Math.max(cap, ...F.hs);
        const band = { k, cols: [] };
        page.used += gapTop;
        F.cols.forEach((col, c) => {
          const list = [];
          for (const e of col) {
            if (e.mark) { page.marks.push(e.mark.markR != null ? { ...e.mark, at: page.entries.length } : e.mark); continue; }
            const en = { it: e.it, a: e.a, b: e.b, sb: e.sb, band, col: c };
            page.entries.push(en);
            list.push(en);
            const fl = fnsOf(e.it, e.a, e.b);
            page.fnH += fnCost(fl);
            page.fns.push(...fl);
            if (e.a === 0) markOf(e.it);
          }
          band.cols.push(list);
        });
        band.h = h; band.top = page.used;
        page.used += h;
        (page.bands || (page.bands = [])).push(band);
        pos = F.end;
        first = false;
        if (F.parity) parity(F.parity);
        else if (!F.done || F.page) close();
        else if (run[0].region) page.used += 12 * this.px;
      }
    };
    // (R1) TeX's choice between a page break that leaves a club or widow line (its penalty) and
    // one a line earlier (the badness of the page stretched by what that leaves): the later break
    // where they cost the same; stretch is the page's paragraph gaps' (\parskip's 1 pt each) and
    // its headings' (about 5 pt each)
    const pen = this.page.pen || { widow: 150, club: 150, flush: false };
    const takes = (p, short, it) => {
      if (p >= 10000) return false;
      if (!pen.flush || short <= 0.5) return p <= 0;
      const heads = page.entries.filter((e) => e.it.kind === 'h').length;
      const stretch = (Math.max(0, page.entries.length - heads) + 5 * heads) * this.px;
      const bad = stretch <= 0 ? 10000 : Math.min(10000, 100 * Math.pow(short / stretch, 3));
      return p <= bad;
    };
    // pdflscape's landscape begins and ends with \clearpage: the floats waiting go first, its
    // text starts a page of its own and the text after it another
    const clearAll = () => {
      if (page.entries.length || deferred.length) close();
      for (let n = 0; deferred.length && n < 1000; n++) close();
      if (page.entries.length) close();
    };
    newPage();
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if ((it.land || null) !== land) {
        clearAll();
        land = it.land || null;
        H = land ? HL : H0;
        if (land) page.land = land; else delete page.land;
      }
      if (it.kind === 'mark') { page.marks.push(it.mark.markR != null ? { ...it.mark, at: page.entries.length } : it.mark); continue; }
      if (it.kind === 'break') {
        if (it.only) continue;
        if (it.parity) { parity(it.parity); continue; }
        if (page.entries.length || deferred.length) close();
        if (it.odd) toOdd();
        continue;
      }
      const k = this.colsOf(it);
      if (k !== 'L' && k > 1) {
        const j = runEnd(i, k, it.region || null);
        placeBand(items.slice(i, j), k, it.region ? it.balance !== false : false);
        i = j - 1;
        continue;
      }
      if (it.isFloat && !/H/.test(it.placement)) {
        if (deferred.length) { deferred.push(it); continue; }
        const sb = page.entries.length ? it.sb : 0;
        if (sb + it.h + fnCost(fnsOf(it, 0, null)) <= avail() + EPS || !page.entries.length) { put(it, 0, null, sb); continue; }
        deferred.push(it);
        continue;
      }
      let a = 0;
      let guard = 0;
      while (guard++ < 500) {
        const empty = !page.entries.length;
        const sb = empty || a > 0 ? 0 : it.sb;
        const need = sb + pieceH(it, a, null) + fnCost(fnsOf(it, a, null));
        if (need <= avail() + EPS) {
          if (it.keepNext && !empty) {
            const nx = items[i + 1];
            if (nx && nx.kind !== 'break' && nx.kind !== 'mark') {
              const nmin = nx.lines && nx.lines.length > 1 ? nx.lines[Math.min(2, nx.lines.length - 1)].t : nx.isFloat ? 0 : Math.min(nx.h, H * 0.9);
              if (need + nx.sb + nmin > avail() + EPS) { close(); continue; }
            }
          }
          put(it, a, null, sb);
          break;
        }
        if (it.lines && it.lines.length - a >= 2) {
          const n = it.lines.length;
          let best = -1;
          for (let b = a + 1; b < n; b++) {
            const cost = sb + pieceH(it, a, b) + fnCost(fnsOf(it, a, b));
            if (cost <= avail() + EPS) best = b; else break;
          }
          // (R1) a paragraph's first line alone at the foot (club) or its last alone at the next
          // page's top (widow), as TeX weighs them: its penalty against how badly the page would
          // stretch to its foot without that line (a ragged page never badly, so 150 keeps them
          // off, 0 lets them be; 10000 never)
          const lineH = (it.lines[1].t - it.lines[0].t) || this.g.bs * this.px;
          if (best >= 0 && !empty && best - a < 2 && !(a === 0 && takes(pen.club, avail(), it))) best = -1;
          if (best >= 0 && n - best < 2 && best - a > 2 && !takes(pen.widow, lineH, it)) best -= 1;
          if (best > a) { put(it, a, best, sb); close(); a = best; continue; }
        }
        if (empty) { put(it, a, null, sb); break; }
        close();
      }
    }
    if (land) { clearAll(); land = null; H = H0; delete page.land; }
    while (deferred.length) { if (page.entries.length) close(); else { const f = deferred.shift(); put(f, 0, null, 0); } }
    if (page.entries.length || !pages.length) { number(page); pages.push(page); }
    return pages;
  }

  // Build split pieces of an item for the given cut lines.
  pieces(it, cuts) {
    const key = cuts.join(',');
    if (it.pieces && it.pieces.key === key) return it.pieces.map;
    const clone = it.el.cloneNode(true);
    clone.style.marginTop = '';
    this.hostFor(this.colsOf(it)).appendChild(clone);
    const top = clone.getBoundingClientRect().top;
    const units = it.rowSplit ? [...clone.querySelectorAll('tr:not(.lt-rh):not(.lt-rf)')].map((el) => ({ el })) : collectUnits(clone);
    // A cut falls where a line starts, so between two characters as a reader sees them; a unit
    // is a code unit, and the first one of a line whose box can be measured may be the second of
    // its cluster (a vowel sign, a virama, half a pair). The cut goes to the cluster's start.
    const pos = cuts.map((k) => { const p = findUnit(units, it.lines[k].t, top); return p && p.node && p.i > 0 ? { node: p.node, i: clusterEdge(p.node.data, p.i, -1) } : p; });
    const map = new Map();
    const parts = [];
    for (let n = pos.length - 1; n >= 0; n--) {
      const p = pos[n];
      const r = document.createRange();
      if (!p) continue;
      if (p.node) r.setStart(p.node, p.i); else r.setStartBefore(p.el);
      r.setEnd(clone, clone.childNodes.length);
      const frag = r.extractContents();
      const part = clone.cloneNode(false);
      part.appendChild(frag);
      if (p.node && p.i > 0) {
        const sp = part.querySelector('span.t');
        if (sp) sp.dataset.o = (+(sp.dataset.o || 0)) + p.i;
      }
      // hyphen if split inside a word
      // (not between Chinese, Japanese or Korean characters, where a line may end anywhere, nor
      // in Arabic, Hebrew or India's scripts, which take no hyphen, nor in a LaTeX paragraph's
      // source, where a hyphen would read as a character of it)
      if (p.node && p.i > 0 && !clone.classList.contains('tex') && HYPHENED.test(p.node.data[p.i - 1] || '') && HYPHENED.test((part.querySelector('span.t') || {}).textContent?.[0] || '')) {
        const h = document.createElement('span');
        h.className = 'chr hy';
        h.contentEditable = 'false';
        h.textContent = '-';
        clone.appendChild(h);
      }
      part.classList.add('split-b');
      parts.unshift({ k: cuts[n], el: part });
      clone.classList.add('split-a');
    }
    clone.remove();
    // (a longtable: its head at the top of every piece after the first, its foot at the foot of
    // every piece before the last, as TeX repeats them)
    if (it.rowSplit && (it.repH || it.repF)) {
      const rows = (k) => [...it.el.querySelectorAll('tr.' + k)].map((x) => { const c = x.cloneNode(true); c.classList.remove(k); c.classList.add('lt-show', 'lt-again'); return c; });
      const all = [clone, ...parts.map((p) => p.el)];
      all.forEach((el, k) => {
        const tb = el.querySelector('tbody');
        if (!tb) return;
        if (k > 0) tb.prepend(...rows('lt-rh'));
        if (k < all.length - 1) tb.append(...rows('lt-rf'));
      });
    }
    map.set(0, clone);
    for (const p of parts) map.set(p.k, p.el);
    // the head keeps split-a; intermediates have both classes already
    it.pieces = { key, map };
    return map;
  }

  pageSig(pg, k, fill) {
    let s = '';
    const es = pg.entries;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (i) s += ',';
      s += e.it.uid + ':' + (e.it.mv || 0) + ':' + e.a + ':' + (e.b ?? '') + ':' + e.sb.toFixed(1);
      if (e.band) s += ':' + e.col + ':' + e.band.h.toFixed(1);
    }
    s += '|';
    const fs = pg.fns;
    for (let i = 0; i < fs.length; i++) { if (i) s += ','; s += fs[i].uid; }
    return s + '|' + (k + 1) + '|' + fill.toFixed(1);
  }

  layoutKey() {
    const o = this.opts || {};
    return JSON.stringify([this.page, o.numbering, o.titlepage, o.cls, o.chapters, this.docInfo()]) + '|' + this.chromeBase();
  }

  // Incremental in-place fast path when a few simple unsplit items changed and their measured
  // height, spacing and line boxes are identical: swaps only those DOM elements on their pages,
  // skipping full plan() and 861-page apply(). Returns null to fall back whenever anything differs.
  trySwap(prevItems, items, fns) {
    const plan = this.lastPlan;
    if (!plan || !prevItems || prevItems.length !== items.length || this.pages.length !== plan.length) return null;
    if (this.page && this.page.lineno && this.page.lineno.on) return null;
    for (let i = 0; i < fns.length; i++) if (!fns[i].measured) return null;
    const diff = [];
    for (let i = 0; i < items.length; i++) {
      const a = prevItems[i], b = items[i];
      if (a !== b) {
        if (diff.length >= 4) return null;
        diff.push(i);
      } else if (!b.measured) return null;
    }
    if (!diff.length) return null;
    if (this.layoutKey() !== this.lastLayoutKey) return null;
    const needsMarks = this.needsMarks();
    const simple = (it) => !it.isFloat && !it.fill && it.fillShare == null && !it.wrapSide && !it.wrapOf && !it.wrapFloat && !it.ghost && !it.land && !it.region && !it.rowSplit && it.kind !== 'mark' && it.kind !== 'break' && !(it.fnIdx && it.fnIdx.length) && !(it.overhang > 1) && !it.estimated;
    const todo = [];
    for (let j = 0; j < diff.length; j++) {
      const i = diff[j], oldIt = prevItems[i], newIt = items[i];
      if (!simple(oldIt) || !simple(newIt)) return null;
      if (oldIt.kind !== newIt.kind || oldIt.level !== newIt.level || !!oldIt.keepNext !== !!newIt.keepNext) return null;
      if (needsMarks && (oldIt.kind === 'h' || oldIt.kind === 'title')) return null;
      const c = this.colsOf(oldIt);
      if (c !== this.colsOf(newIt) || (c !== 'L' && c > 1)) return null;
      const pgIdx = oldIt._pg, eIdx = oldIt._ei;
      if (pgIdx == null || pgIdx < 0 || pgIdx >= plan.length) return null;
      const pg = plan[pgIdx], P = this.pages[pgIdx];
      if (!pg || !P || !pg.entries || eIdx < 0 || eIdx >= pg.entries.length) return null;
      const e = pg.entries[eIdx];
      if (e.it !== oldIt || e.a !== 0 || e.b != null || e.band) return null;
      if (!oldIt.el || oldIt.el.parentNode !== P.flow) return null;
      if (!newIt.measured) todo.push(newIt);
    }
    if (todo.length) this.measure(todo, [], true);

    for (let j = 0; j < diff.length; j++) {
      const i = diff[j], oldIt = prevItems[i], newIt = items[i];
      if (Math.abs(newIt.h - oldIt.h) >= 0.01) return null;
      if (newIt.sb0 !== oldIt.sb0 || newIt.padAfter !== oldIt.padAfter) return null;
      if (!sameLines(oldIt.lines, newIt.lines)) return null;
      if (newIt.late && newIt.late.size) return null;
    }
    const total = plan.length ? fmtNum(plan[plan.length - 1].num, plan[plan.length - 1].fmt) : '1';
    for (let j = 0; j < diff.length; j++) {
      const i = diff[j], oldIt = prevItems[i], newIt = items[i];
      const pgIdx = oldIt._pg, eIdx = oldIt._ei;
      const pg = plan[pgIdx], P = this.pages[pgIdx], e = pg.entries[eIdx];
      e.it = newIt;
      newIt._pg = pgIdx;
      newIt._ei = eIdx;
      newIt.sb = oldIt.sb;
      newIt.el.style.marginTop = e.sb ? e.sb.toFixed(2) + 'px' : '';
      oldIt.el.replaceWith(newIt.el);
      P.sig = this.pageSig(pg, pgIdx, this.fillOf(pg));
      const pnum = fmtNum(pg.num, pg.fmt);
      P.fSig = pnum + '|' + total;
      fillFields(P.el, pnum, total);
    }
    if (this.host.flow.firstChild) this.host.flow.replaceChildren();
    return plan;
  }

  apply(plan) {
    // cut lists per item
    const cuts = new Map();
    for (const pg of plan) for (const e of pg.entries) if (e.b != null) {
      if (!cuts.has(e.it)) cuts.set(e.it, new Set());
      cuts.get(e.it).add(e.b);
    }
    const pieceEl = (e) => {
      if (e.a === 0 && e.b == null) return e.it.el;
      const cs = [...(cuts.get(e.it) || [])].sort((x, y) => x - y);
      const map = this.pieces(e.it, cs);
      return map.get(e.a) || e.it.el;
    };
    const changed = [];
    // (marks only where a header shows one: a plain page's number needs none)
    const marks = this.needsMarks() ? this.marks(plan) : null;
    const ln = this.page.lineno && this.page.lineno.on ? this.lineStarts(plan) : null;
    const total = plan.length ? fmtNum(plan[plan.length - 1].num, plan[plan.length - 1].fmt) : '1';
    this.info = this.docInfo();
    const base = this.chromeBase();
    plan.forEach((pg, k) => {
      const es = pg.entries;
      for (let ei = 0; ei < es.length; ei++) {
        const e = es[ei];
        if (e.a === 0 && e.b == null && !e.band) { e.it._pg = k; e.it._ei = ei; }
        else { e.it._pg = -1; e.it._ei = -1; }
      }
      const fill = this.fillOf(pg);
      // (mv: how often the item was measured, which takes its element out of the page it was on:
      // a page of the same items is drawn again when one of them was measured since)
      const sig = this.pageSig(pg, k, fill);
      let P = this.pages[k];
      if (!P) { P = this.makePage(); this.pages.push(P); this.root.appendChild(P.el); }
      // (the header, the footer and the page's numbers are drawn again on their own)
      const mk = marks ? marks[k] : NO_MARKS;
      const chrome = this.chromeSig(pg, mk, total, base) + '|' + k + (pg.land ? '|L' : '');
      if (P.chrome !== chrome) { P.chrome = chrome; this.drawChrome(P, pg, mk, total, k); this.turn(P, pg); }
      if (P.sig === sig) { if (ln && P.lnSig !== ln[k] + '|' + chrome + sig) this.lineNumbers(P, pg, ln[k]); else if (!ln && P.ln) { P.ln.remove(); P.ln = null; } return; }
      P.sig = sig;
      changed.push(k);
      const els = [];
      let band = null;
      for (const e of es) {
        const el = pieceEl(e);
        el.style.marginTop = e.sb ? e.sb.toFixed(2) + 'px' : '';
        let fh = fill;
        if (e.it.fillShare != null) { let fc = 0; for (let j = 0; j < es.length; j++) if (es[j].it.fill) fc++; fh = fill * fc * e.it.fillShare; }
        el.style.height = e.it.fill && fh ? fh.toFixed(2) + 'px' : e.it.fill ? '' : el.style.height;
        if (!e.band) { els.push(el); band = null; continue; }
        if (band !== e.band) {
          band = e.band;
          const b = document.createElement('div');
          b.className = 'mcb';
          b.contentEditable = 'inherit';
          b.style.setProperty('--n', band.k);
          b.style.height = band.h.toFixed(2) + 'px';
          if (band.top && els.length) b.style.marginTop = '';
          band.el = b;
          band.colEls = band.cols.map(() => { const c = document.createElement('div'); c.className = 'mcc'; b.appendChild(c); return c; });
          els.push(b);
        }
        band.colEls[e.col].appendChild(el);
      }
      // (the space above a multicols band, and below it before what follows)
      this.bandGaps(pg, els);
      placeChildren(P.flow, els);
      if (pg.fns.length) { P.fns.hidden = false; P.fns.replaceChildren(P.rule, ...pg.fns.map((f) => f.el)); }
      else { P.fns.hidden = true; P.fns.replaceChildren(); }
      P.entries = es;
      if (ln) this.lineNumbers(P, pg, ln[k]);
      else if (P.ln) { P.ln.remove(); P.ln = null; }
    });
    while (this.pages.length > plan.length) { const P = this.pages.pop(); P.el.remove(); }
    // (R3) the fields in the text (src/fields.js): the number of the page each is on, the pages' count
    const chSet = changed.length ? new Set(changed) : null;
    this.pages.forEach((P, k) => {
      const pg = plan[k];
      if (!pg) return;
      const pnum = fmtNum(pg.num, pg.fmt), fSig = pnum + '|' + total;
      if ((chSet && chSet.has(k)) || P.fSig !== fSig) { P.fSig = fSig; fillFields(P.el, pnum, total); }
    });
    this.host.flow.replaceChildren();
    this.host.fns.replaceChildren();
    for (const h of this.hosts.values()) h.replaceChildren();
    this.lastPlan = plan;
    this.lastLayoutKey = this.layoutKey();
    return changed;
  }

  // what \vspace*{\fill} gets on a page: what the page has left, shared among its fills
  fillOf(pg) {
    if (this.g.web) return 0;
    let n = 0;
    const es = pg.entries;
    for (let i = 0; i < es.length; i++) if (es[i].it.fill) n++;
    // (Web Layout's one long sheet has no foot for a fill to reach: src/cmd/view.js)
    if (!n) return 0;
    return Math.max(0, ((pg.land ? this.g.tw : this.g.th) * this.px - pg.used - pg.fnH) / n);
  }
  // (R1) A page of pdflscape's landscape as a reader sees it (pdflscape turns it a quarter to the
  // right in the PDF): the sheet on its side; the text block where the portrait page's was, turned,
  // its left margin the portrait page's bottom one and its top the left one (the inner one of an
  // even page); the header and footer where TeX set them, upright on the portrait page, so
  // running down the right and the left side
  turn(P, pg) {
    const el = P.el, g = this.g, px = this.px, VARS = ['--pw', '--pwe', '--ph', '--ml', '--mle', '--mt', '--tw', '--th'];
    const on = !!pg.land;
    el.classList.toggle('land', on);
    for (const x of [P.hd, P.ft]) { x.style.left = x.style.top = x.style.width = x.style.transform = x.style.transformOrigin = ''; }
    if (!on) { for (const v of VARS) el.style.removeProperty(v); return; }
    const even = el.classList.contains('even'), side = (even ? g.mlE ?? g.ml : g.ml);
    const set = (v, pt) => el.style.setProperty(v, (pt * px) + 'px');
    // (its left margin out of view on a phone too, but for 6 px: its lines are longer than the portrait ones)
    const ml = g.ph - g.mt - g.th, cut = g.cut ? Math.max(0, ml - 6 / px) : 0;
    set('--pw', g.ph - cut); set('--pwe', g.ph - cut); set('--ph', g.pw); set('--ml', ml - cut); set('--mle', ml - cut); set('--mt', side); set('--tw', g.th); set('--th', g.tw);
    const place = (x, top) => { x.style.left = ((g.ph - cut - top) * px).toFixed(2) + 'px'; x.style.top = (side * px).toFixed(2) + 'px'; x.style.width = (g.tw * px).toFixed(2) + 'px'; x.style.transformOrigin = '0 0'; x.style.transform = 'rotate(90deg)'; };
    place(P.hd, g.mt - (g.headsep ?? 25) - g.pt);
    place(P.ft, g.mt + g.th + g.footskip - g.pt);
    if (P.wm) P.wm.style.transform = P.wm.style.transform.replace(/rotate\((-?[\d.]+)deg\)/, (m, a) => 'rotate(' + (+a + 90) + 'deg)');
  }
  // the space between bands and the paragraphs beside them (pg.used counted it)
  bandGaps(pg, els) {
    if (!pg.bands) return;
    for (const b of pg.bands) {
      const k = els.indexOf(b.el);
      if (k < 0) continue;
      const first = b.cols.flat()[0];
      const region = first && first.it.region;
      if (region && k > 0) b.el.style.marginTop = (12 * this.px).toFixed(2) + 'px';
      if (region && els[k + 1]) els[k + 1].style.marginTop = ((parseFloat(els[k + 1].style.marginTop) || 0) + 12 * this.px).toFixed(2) + 'px';
    }
  }

  // ---- the page's chrome: header, footer, numbers, watermark, colour, border, line numbers ----
  // Each page's marks for headers: \leftmark (the last chapter's or section's by the page's end)
  // and \rightmark (the first lower heading's on the page, else the one before; a higher heading
  // empties it), as the marks are made: fancyhdr's and the standard classes' headings put the
  // number and the title in capitals (CHAPTER 1. TITLE, 1.2. SECTION in a book, 2 SECTION and
  // 2.1 Subsection in an article, an em between), a one sided headings page has the top level's
  // alone as its right mark, KOMA-Script's keep the title's case; a heading without a number
  // (\section*) makes none
  marks(plan) {
    const chap = !!(this.opts && this.opts.chapters), top = chap ? 0 : 1, two = !!this.g.twoside;
    const P = this.page || {};
    const kind = P.kind === 'koma' && P.style !== 'headings' ? 'koma' : P.kind === 'fancy' && !/^(my)?headings$/.test(P.style || '') ? 'fancy' : 'headings';
    const oneRight = kind === 'headings' && !two;
    const fmt = (h, lvl) => {
      if (!h.num) return null;
      if (kind === 'koma') return h.num + '\u2002' + h.title;
      if (chap) return (lvl === 0 ? (h.label ? h.label + ' ' : '') + h.num + '.\u2002' + h.title : h.num + '.\u2002' + h.title).toUpperCase();
      return lvl === 0 ? (h.num + '\u2003' + h.title).toUpperCase() : h.num + '\u2003' + h.title;
    };
    // (myheadings: the headings make no marks, only \markboth and \markright written by hand,
    // which count with any style, each where it stands among the page's entries)
    const my = P.style === 'myheadings';
    let left = '', right = '';
    return plan.map((pg) => {
      let firstRight = null;
      const ev = [];
      pg.entries.forEach((e, i) => { if (!my && e.it.kind === 'h' && e.a === 0 && typeof e.it.level === 'number') ev.push([i, 1, e]); });
      for (const m of pg.marks) if (m.markR != null) ev.push([m.at ?? 0, 0, m]);
      if (ev.length > 1) ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      for (const [, k, x] of ev) {
        if (k === 0) {
          if (x.markL != null) left = markText(x.markL);
          right = markText(x.markR);
          if (firstRight === null) firstRight = right;
          continue;
        }
        const lvl = x.it.level - top;
        if (lvl !== 0 && lvl !== 1) continue;
        const m = fmt(headParts(x.it), lvl);
        if (m == null) continue;
        if (lvl === 0 && !oneRight) { left = m; right = ''; if (firstRight === null) firstRight = ''; }
        else if (lvl === 0 || !oneRight) { right = m; if (firstRight === null) firstRight = m; }
      }
      return { left, right: firstRight !== null ? firstRight : right };
    });
  }
  // whether any style the pages may take shows a mark (\leftmark, \rightmark, KOMA's \headmark)
  needsMarks() {
    const P = this.page || {};
    if (/headings$/.test(P.style || '')) return true;
    if (P.marksKey !== P.styles) { P.marksKey = P.styles; P.marksNeed = /(?:left|right|head)mark/.test(JSON.stringify(P.styles || {})); }
    return P.marksNeed;
  }
  // the style a page takes: \thispagestyle's, else the one in force; one neither the source nor
  // LaTeX defines is plain
  styleOf(pg) {
    const s = pg.thisStyle || pg.style || this.page.style || 'plain';
    return (this.page.styles && this.page.styles[s]) || /^(plain|empty|headings|myheadings)$/.test(s) ? s : 'plain';
  }
  chromeSig(pg, mk, total, base) {
    return [pg.num, pg.fmt, this.styleOf(pg), mk.left, mk.right, total, pg.blank ? 1 : 0, base].join('|');
  }
  // what every page's chrome depends on beyond its own numbers and marks, once per pass
  chromeBase() {
    const P = this.page;
    return [JSON.stringify(P.styles || null), P.style, JSON.stringify(P.wm || null), JSON.stringify(P.color || null), JSON.stringify(P.border || null), this.g.twoside ? 1 : 0, this.px, JSON.stringify(this.info || null)].join('|');
  }
  // the title, author, date and file name a header names (\thetitle, \theauthor, \thedate,
  // \jobname) as text; \and between authors as a comma, LaTeX's \today where no \date is
  docInfo() {
    const D = (this.opts && this.opts.docInfo) || {};
    const t = (x) => (x == null ? '' : markText(String(x).replace(/\\and(?![A-Za-z@])/g, ', ')));
    return { title: t(D.title), author: t(D.author), date: D.date != null ? t(D.date) : t('\\today'), job: (this.opts && this.opts.job) || '' };
  }
  // the slots of a page by its style: [left, centre, right] of the head and of the foot, as TeX
  // text, and the rules under the head and over the foot; null for the empty style
  slotsFor(pg) {
    const st = this.styleOf(pg), two = !!this.g.twoside, side = two && pg.num % 2 === 0 ? 'E' : 'O';
    const S = this.page.styles && this.page.styles[st];
    if (!S && st === 'empty') return null;
    const slots = S ? S.slots : builtinSlots(st, two);
    const of = (w) => ['L', 'C', 'R'].map((c) => slots[w + side + c] || '');
    return { head: of('H'), foot: of('F'), headrule: S ? S.headrule || 0 : 0, footrule: S ? S.footrule || 0 : 0 };
  }
  drawChrome(P, pg, mk, total, k) {
    const S = this.slotsFor(pg);
    const even = this.g.twoside && pg.num % 2 === 0;
    // (KOMA's \headmark: the left mark on even pages, the right one on odd)
    const ctx = { page: fmtNum(pg.num, pg.fmt), total, left: mk.left, right: mk.right, headmark: even ? mk.left : mk.right, info: this.info, asset: this.assetURL || null };
    const fill = (box, list) => {
      box.replaceChildren();
      let any = false;
      list.forEach((t, k) => {
        const sp = document.createElement('span');
        sp.className = ['l', 'c', 'r'][k];
        hfInto(sp, t, ctx);
        if (sp.textContent) any = true;
        box.appendChild(sp);
      });
      return any;
    };
    P.el.classList.toggle('even', !!even);
    // (wrapfigure's i and o: inside is the left on an odd page and the right on an even one)
    for (const el of P.el.querySelectorAll('.flt-wrap[data-side="i"], .flt-wrap[data-side="o"]')) {
      el.classList.remove('wrap-l', 'wrap-r');
      el.classList.add('wrap-' + resolvedWrap(el.dataset.side, !even, !!this.g.twoside));
    }
    P.el.dataset.n = ctx.page;
    const head = S ? fill(P.hd, S.head) : (P.hd.replaceChildren(), false);
    const foot = S ? fill(P.ft, S.foot) : (P.ft.replaceChildren(), false);
    const hr = S ? S.headrule : 0, fr = S ? S.footrule : 0;
    P.hd.classList.toggle('rule', hr > 0);
    P.ft.classList.toggle('rule', fr > 0);
    P.hd.style.setProperty('--rule', (hr * this.px) + 'px');
    P.ft.style.setProperty('--rule', (fr * this.px) + 'px');
    P.hd.hidden = !head && !(hr > 0);
    P.ft.hidden = !foot && !(fr > 0);
    // (the footer's centre is what the folio was: a page number the reader sees at its foot)
    P.folio.textContent = ctx.page;
    // the watermark, the page's colour and its border
    const W = this.page.wm;
    if (W && W.on && !(W.firstpage && k > 0)) {
      if (!P.wm) { P.wm = document.createElement('div'); P.wm.className = 'wmk'; P.wm.contentEditable = 'false'; P.wm.setAttribute('aria-hidden', 'true'); P.el.prepend(P.wm); }
      // (R1) a picture: the project's file at its width, scaled, about the page's middle
      const url = W.pic && this.assetURL ? this.assetURL(W.pic.file) : null;
      if (W.pic) {
        const w = (lenPtOf(W.pic.width, { w: this.g.pw, h: this.g.ph, tw: this.g.tw }) || 10 * 72.27 / 2.54) * (W.scale || 1) * this.px;
        let im = P.wm.querySelector('img');
        if (url) { if (!im || P.wm.childNodes.length > 1) { im = document.createElement('img'); im.alt = ''; P.wm.replaceChildren(im); } if (im.getAttribute('src') !== url) im.src = url; im.style.width = w.toFixed(1) + 'px'; }
        else P.wm.textContent = W.pic.file.slice(0, 200);
        P.wm.classList.add('pic');
      } else { P.wm.classList.remove('pic'); P.wm.textContent = plainTex(W.text || 'DRAFT').slice(0, 200); }
      P.wm.style.fontSize = (0.25 * this.g.pw * (W.scale || 1) * this.px).toFixed(1) + 'px';
      P.wm.style.transform = 'translate(-50%, -50%) rotate(' + (-(Number.isFinite(W.angle) ? W.angle : 45)) + 'deg)';
      P.wm.style.color = cssColor(W.color) || '#CCCCCC';
    } else if (P.wm) { P.wm.remove(); P.wm = null; }
    const C = this.page.color;
    P.el.style.background = C ? cssColor(C.css || C.color) : '';
    const B = this.page.border;
    if (B) {
      if (!P.bd) { P.bd = document.createElement('div'); P.bd.className = 'pbd'; P.bd.contentEditable = 'false'; P.bd.setAttribute('aria-hidden', 'true'); P.el.prepend(P.bd); }
      P.bd.style.inset = (B.inset * this.px).toFixed(2) + 'px';
      // (R1) a single line as the box's border; double, dashed, dotted and art as TikZ draws them
      const plain = !B.art && (!B.style || B.style === 'single');
      P.bd.style.borderWidth = plain ? Math.max(1, B.width * this.px).toFixed(2) + 'px' : '0';
      P.bd.style.borderColor = cssColor(B.color) || '#000';
      const key = plain ? '' : JSON.stringify([B.style, B.art, B.width, B.color, B.step, B.inset, this.g.pw, this.g.ph, this.px, !!pg.land]);
      if (P.bdKey !== key) { P.bdKey = key; P.bd.replaceChildren(...(plain ? [] : [this.borderSvg(B, !!pg.land)])); }
    } else if (P.bd) { P.bd.remove(); P.bd = null; P.bdKey = null; }
  }

  // (R1) A page border TikZ draws on the shipout background, as an SVG over the box at its inset:
  // the rectangle's path from its top left corner east, south, west and back, as TikZ's rectangle
  // makes it; double as TikZ's double (two lines of the width, 2 pt apart); dashed (on 3 pt off
  // 3 pt) and dotted (on the width off 2 pt) dashed from that corner; art marks every step of its
  // length from that corner, each turned to the path as decorations.markings turns it
  // (a landscape page of pdflscape is the portrait page turned: its border drawn upright and turned
  // with it, a quarter to the right)
  borderSvg(B, land) {
    const NS = 'http://www.w3.org/2000/svg', px = this.px;
    const W = (this.g.pw - 2 * B.inset) * px, H = (this.g.ph - 2 * B.inset) * px;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'pbd-svg');
    svg.setAttribute('width', (land ? H : W).toFixed(2)); svg.setAttribute('height', (land ? W : H).toFixed(2));
    svg.setAttribute('aria-hidden', 'true');
    const g0 = document.createElementNS(NS, 'g');
    if (land) g0.setAttribute('transform', 'translate(' + H.toFixed(2) + ',0) rotate(90)');
    svg.appendChild(g0);
    const color = cssColor(B.color) || '#000';
    const add = (name, a) => { const el = document.createElementNS(NS, name); for (const [k, v] of Object.entries(a)) el.setAttribute(k, v); g0.appendChild(el); return el; };
    const rect = (o) => 'M' + (-o).toFixed(2) + ',' + (-o).toFixed(2) + 'H' + (W + o).toFixed(2) + 'V' + (H + o).toFixed(2) + 'H' + (-o).toFixed(2) + 'Z';
    const lw = Math.max(0.1, B.width || 0.4) * px;
    if (B.art) {
      const P = 2 * (W + H), step = B.step || 0.0125, last = 1 - step / 2, r = Math.max(0.5, (B.width || 4) / 2) * px;
      // (a point and the path's direction at length d along it: east, south, west, north)
      const at = (d) => d <= W ? [d, 0, 0] : d <= W + H ? [W, d - W, 1] : d <= 2 * W + H ? [W - (d - W - H), H, 2] : [0, H - (d - 2 * W - H), 3];
      const shape = (B.art === 'dots') ? null : B.art === 'diamonds' ? [[r, 0], [0, r], [-r, 0], [0, -r]] : [90, 234, 18, 162, 306].map((a) => [r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)]);
      let d = '';
      for (let k = 0; k * step <= last + 1e-9 && k < 4000; k++) {
        const [x, y, side] = at(k * step * P);
        if (!shape) { add('circle', { cx: x.toFixed(2), cy: y.toFixed(2), r: r.toFixed(2), fill: color }); continue; }
        // (TikZ's x along the path, y to its left; the page's y runs down)
        const [tx, ty] = [[1, 0], [0, -1], [-1, 0], [0, 1]][side];
        d += shape.map(([a, b], i) => (i ? 'L' : 'M') + (x + a * tx - b * ty).toFixed(2) + ',' + (y - (a * ty + b * tx)).toFixed(2)).join('') + 'Z';
      }
      if (d) add('path', { d, fill: color });
      return svg;
    }
    if (B.style === 'double') {
      const o = (2 * px + lw) / 2;
      for (const k of [-o, o]) add('path', { d: rect(k), fill: 'none', stroke: color, 'stroke-width': lw.toFixed(2) });
      return svg;
    }
    const dash = B.style === 'dashed' ? [3 * px, 3 * px] : [lw, 2 * px];
    add('path', { d: rect(0), fill: 'none', stroke: color, 'stroke-width': lw.toFixed(2), 'stroke-dasharray': dash.map((x) => x.toFixed(2)).join(' ') });
    return svg;
  }

  // lineno: the lines of the page's paragraphs and headings numbered in the margin, from the plan
  // (where each piece sits, and where its lines are), running on from the page before, or from 1
  // on each page or at each section
  lineNumbers(P, pg, start) {
    const L = this.page.lineno || {};
    if (!P.ln) { P.ln = document.createElement('div'); P.ln.className = 'lnum'; P.ln.contentEditable = 'false'; P.ln.setAttribute('aria-hidden', 'true'); P.el.querySelector('.pb').appendChild(P.ln); }
    P.lnSig = start + '|' + P.chrome + P.sig;
    let n = start;
    const out = document.createDocumentFragment();
    const mod = Math.max(1, L.modulo || 1);
    const colX = (band, c) => (band ? c * (this.colW(band.k) + (this.g.colsep ?? 10)) * this.px : 0);
    this.eachLine(pg, (e, y, reset) => {
      if (reset) n = 1;
      if (n % mod === 0) {
        const d = document.createElement('span');
        d.textContent = String(n);
        d.style.top = y.toFixed(1) + 'px';
        // (the last of several columns has its numbers in the right margin, as lineno sets a
        // two column page's: in the gap they would stand on the other column's words)
        if (e.band && e.col === e.band.k - 1 && e.col > 0) { d.className = 'r'; d.style.left = (colX(e.band, e.col) + this.colW(e.band.k) * this.px).toFixed(1) + 'px'; }
        else if (e.band) d.style.left = colX(e.band, e.col).toFixed(1) + 'px';
        out.appendChild(d);
      }
      n++;
    });
    P.ln.replaceChildren(out);
  }
  // the lines a page's numbers go beside: fn(entry, y of the line's middle, whether a section
  // starts the count again there)
  eachLine(pg, fn) {
    const L = this.page.lineno || {};
    let y = 0, band = null;
    const colY = [];
    for (const e of pg.entries) {
      let top;
      if (e.band) {
        if (band !== e.band) { band = e.band; colY.length = 0; }
        top = (colY[e.col] ?? e.band.top) + e.sb;
        colY[e.col] = top + pieceHOf(e);
      } else {
        if (band) { y = band.top + band.h + (band.cols.flat()[0] && band.cols.flat()[0].it.region ? 12 * this.px : 0); band = null; }
        top = y + e.sb;
        y = top + pieceHOf(e);
      }
      const it = e.it;
      // (nolinenumbers: its lines have no number and are not counted)
      if (!(it.kind === 'p' || it.kind === 'h' || it.kind === 'title') || it.noLn) continue;
      const lines = it.lines ? it.lines.slice(e.a, e.b == null ? it.lines.length : e.b) : [{ t: 0, b: it.h }];
      const base = it.lines ? it.lines[e.a].t : 0;
      lines.forEach((l, j) => fn(e, top + (l.t + l.b) / 2 - base, j === 0 && L.mode === 'section' && it.kind === 'h' && e.a === 0));
    }
  }
  // the number each page's lines start at
  lineStarts(plan) {
    const L = this.page.lineno || {};
    const out = [];
    let n = 1;
    for (const pg of plan) {
      if (L.mode === 'page') n = 1;
      out.push(n);
      this.eachLine(pg, (e, y, reset) => { if (reset) n = 1; n++; });
    }
    return out;
  }

  makePage() {
    const el = document.createElement('div');
    el.className = 'page';
    const pb = document.createElement('div');
    pb.className = 'pb';
    const flow = document.createElement('div');
    flow.className = 'flow';
    const fns = document.createElement('div');
    fns.className = 'fns';
    fns.hidden = true;
    const rule = document.createElement('div');
    rule.className = 'fnrule';
    rule.contentEditable = 'false';
    const folio = document.createElement('div');
    folio.className = 'folio';
    folio.contentEditable = 'false';
    // the header and the footer: three places each (src/ui/headerfooter.js edits them)
    const hd = document.createElement('div');
    hd.className = 'hd';
    hd.contentEditable = 'false';
    hd.hidden = true;
    const ft = document.createElement('div');
    ft.className = 'ft';
    ft.contentEditable = 'false';
    ft.hidden = true;
    pb.append(flow, fns);
    el.append(pb, hd, ft, folio);
    return { el, flow, fns, rule, folio, hd, ft, sig: null };
  }
}

const NO_MARKS = { left: '', right: '' };
// A page's flow made to hold els in order, its children that stay left where they are: a
// replaceChildren took every paragraph of the page out and put it back for one that changed,
// and the browser made each one's boxes again (a page of dev/bench/long laid out whole on every
// keystroke). Those not in els go; the rest are in els' order already but where an item moved
// or came, which goes in before the child standing at its place.
function placeChildren(parent, els) {
  const keep = new Set(els);
  for (let n = parent.firstChild; n;) { const next = n.nextSibling; if (!keep.has(n)) n.remove(); n = next; }
  let cur = parent.firstChild;
  for (const el of els) {
    if (cur === el) { cur = cur.nextSibling; continue; }
    parent.insertBefore(el, cur);
  }
  while (cur) { const next = cur.nextSibling; cur.remove(); cur = next; }
}
// (R1) The lines of a tabbing, in order: a line with \= (a \kill line, often) sets the stops where
// its fields end, each as wide as its text with its trailing space, as TeX measures them; a line
// after it has each field start at its stop (a field wider than its stop's room runs over the
// next, as TeX's does)
function tabStops(items, stops) {
  for (const it of items) {
    if (!it.tab) continue;
    const cells = [...it.el.children].filter((c) => c.classList.contains('y-tab'));
    for (const c of cells) c.style.width = '';
    if (it.tabSets) {
      const xs = [0];
      let x = 0;
      for (const c of cells.slice(0, -1)) { x += c.getBoundingClientRect().width; xs.push(x); }
      stops.set(it.tab, xs);
      continue;
    }
    const xs = stops.get(it.tab);
    if (!xs) continue;
    // (after \+ the line's fields start at a later stop: its first one there)
    const f = Math.min(it.tabFrom || 0, xs.length - 1);
    cells[0].style.marginLeft = f ? (xs[f] || 0).toFixed(2) + 'px' : '';
    cells.forEach((c, i) => { const k = i + f; if (i + 1 < cells.length && xs[k + 1] != null) c.style.width = Math.max(0, xs[k + 1] - (xs[k] || 0)).toFixed(2) + 'px'; });
  }
}
// (R1) A fill (\hfill, \dotfill, \hrulefill) takes what its line leaves, shared among the fills
// of that line, as TeX gives a fill all the line's stretch: measured with the paragraph set
// ragged (no justified spaces), each line's content against the text's right edge. A fill in a
// table's cell or a box is that box's (a fixed width there), and a right to left paragraph keeps
// the width it had.
// (one column: the page's, or a landscape page's (R1), where a wrapped figure stands as on any page)
const oneCol = (k) => k === 1 || k === 'L';

// amsmath's \intertext keeps one set of columns across it: TeX lines the = signs of the rows
// after the words up with those before. Each group of rows is drawn as a display of its own
// (src/render.js), centred alone, so their = signs stood apart: each group is made as wide on
// each side of its first alignment point as the widest group is there (in ems, so a zoom keeps it).
function alignRows(el) {
  const gs = [...el.querySelectorAll(':scope > .dm-rows')].map((g) => g.querySelector('.mtable')).filter(Boolean);
  if (gs.length < 2) return;
  for (const t of gs) { t.style.marginLeft = ''; t.style.marginRight = ''; }
  const m = gs.map((t) => {
    const l = t.querySelector(':scope > .col-align-l');
    if (!l) return null;
    const r = t.getBoundingClientRect(), x = l.getBoundingClientRect().left;
    return { t, L: x - r.left, R: r.right - x, em: parseFloat(getComputedStyle(t).fontSize) || 16 };
  });
  if (m.some((x) => !x)) return;
  const L = Math.max(...m.map((x) => x.L)), R = Math.max(...m.map((x) => x.R));
  for (const x of m) { x.t.style.marginLeft = (L - x.L) / x.em + 'em'; x.t.style.marginRight = (R - x.R) / x.em + 'em'; }
}

function fillLines(el) {
  // (a stranger's paragraph of thousands of fills: the first 200 measured, the rest as they were)
  const fills = [...el.querySelectorAll('.a-sp.fill')].filter((f) => !f.closest('td, th, .mp, .tex, .wrap-in')).slice(0, 200);
  if (!fills.length || getComputedStyle(el).direction === 'rtl') return;
  for (const f of fills) f.style.width = '0px';
  const ta = el.style.textAlign, tl = el.style.textAlignLast;
  el.style.textAlign = 'left'; el.style.textAlignLast = 'left';
  const cs = getComputedStyle(el), er = el.getBoundingClientRect();
  const right = er.right - (parseFloat(cs.paddingRight) || 0) - (parseFloat(cs.borderRightWidth) || 0);
  const rg = document.createRange();
  rg.selectNodeContents(el);
  // (R3) a wrapped figure in the paragraph, or what is left of one beside it (its empty float):
  // the lines beside it end at its side, and its words are no line's
  const wf = [...el.children].find((c) => c.classList.contains('wrap-in'));
  const wr = wf && wf.getBoundingClientRect(), wcs = wf && getComputedStyle(wf);
  const gw = el.classList.contains('has-ghost') && !el.classList.contains('ghost-l') ? parseFloat(el.style.getPropertyValue('--gw')) || 0 : 0;
  const gTop = er.top + (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.borderTopWidth) || 0), gBot = gTop + (parseFloat(el.style.getPropertyValue('--gh')) || 0);
  // (M7 of R3's review) the text flows round the float's margin box, not its border box: a line whose
  // box reaches into the figure's top or bottom margin is still set beside it, narrow
  const wTop = wf ? wr.top - (parseFloat(wcs.marginTop) || 0) : 0, wBot = wf ? wr.bottom + (parseFloat(wcs.marginBottom) || 0) : 0;
  const rightAt = (m, top = m, bot = m) => {
    if (wf && wf.classList.contains('wrap-r') && bot > wTop + 0.5 && top < wBot - 0.5) return Math.min(right, wr.left - (parseFloat(wcs.marginLeft) || 0));
    if (gw && m >= gTop && m <= gBot) return right - gw;
    return right;
  };
  const inWf = wf ? (r) => r.left >= wr.left - 0.5 && r.right <= wr.right + 0.5 && r.top >= wr.top - 0.5 && r.bottom <= wr.bottom + 0.5 : () => false;
  const rects = [...rg.getClientRects()].filter((r) => (r.width > 0 || r.height > 0) && !inWf(r)).slice(0, 20000);
  const lines = new Map();
  for (const f of fills) {
    const fr = f.getBoundingClientRect(), mid = (fr.top + fr.bottom) / 2;
    let key = null;
    for (const k of lines.keys()) if (Math.abs(k - mid) < 2) { key = k; break; }
    if (key === null) { key = mid; lines.set(key, { fills: [], top: fr.top, bottom: fr.bottom }); }
    lines.get(key).fills.push(f);
  }
  const widths = [];
  for (const L of lines.values()) {
    let end = -Infinity;
    const m = (L.top + L.bottom) / 2;
    for (const r of rects) if (r.top - 1 <= m && m <= r.bottom + 1 && r.right > end) end = r.right;
    const left = Math.max(0, rightAt(m, L.top, L.bottom) - end - 0.5);
    for (const f of L.fills) widths.push([f, left / L.fills.length]);
  }
  for (const [f, w] of widths) f.style.width = w.toFixed(2) + 'px';
  el.style.textAlign = ta; el.style.textAlignLast = tl;
}
// the height of a piece of an item, as the plan counts it
function pieceHOf(e) {
  const it = e.it;
  const top = e.a === 0 || !it.lines ? 0 : it.lines[e.a].t;
  const bot = e.b == null || !it.lines ? it.h : it.lines[e.b].t;
  return bot - top;
}
// the title and a float as wide as the page (figure*) run across a two column page
const spans = (it) => it.kind === 'title' || (it.isFloat && it.el.classList.contains('wide'));
// a heading's number, its label (Chapter) and its words, as a running head's mark takes them
function headParts(it) {
  let title = '';
  for (const n of it.el.childNodes) if (!(n.nodeType === 1 && (n.classList.contains('secnum') || n.classList.contains('chapl')))) title += n.textContent;
  return { num: it.hnum || '', label: it.hlabel || '', title: title.replace(/\s+/g, ' ').trim() };
}

// ---- numbers and the text of headers ------------------------------------------------------------
const ROMAN = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
export function fmtNum(n, fmt) {
  // (\pagenumbering{gobble}: no number at all, as TeX prints none)
  if (!Number.isFinite(n) || fmt === 'gobble') return '';
  if (fmt === 'roman' || fmt === 'Roman') {
    if (n <= 0 || n > 4999) return String(n);
    let s = '', x = n;
    for (const [v, r] of ROMAN) while (x >= v) { s += r; x -= v; }
    return fmt === 'Roman' ? s.toUpperCase() : s;
  }
  if (fmt === 'alph' || fmt === 'Alph') {
    if (n < 1 || n > 26) return String(n);
    const c = String.fromCharCode(96 + n);
    return fmt === 'Alph' ? c.toUpperCase() : c;
  }
  return String(n);
}
// a page's fields: \thepage its number, \pageref{LastPage} the last page's
export function fillFields(el, page, total) {
  for (const x of el.getElementsByClassName('fld')) {
    const v = x.dataset.fld === 'page' ? page : x.dataset.fld === 'pages' ? total : null;
    if (v != null && x.textContent !== v) x.textContent = v;
  }
}
// A header's TeX as text with its weight and shape, the page's numbers in: \thepage, LastPage,
// \leftmark and \rightmark, \today; \textbf, \textit, \emph and their declarations; other
// commands drop, their arguments stay. The text is the document's (maybe a stranger's): it is
// read in bounded steps and goes into the page as text only.
export function hfRuns(tex, ctx = {}) {
  const t = String(tex || '').slice(0, 600);
  const out = [];
  let cur = { b: false, i: false, sc: false, sf: false, tt: false, up: false };
  const stack = [];
  const push = (s) => { if (!s) return; const st = { ...cur }; const last = out[out.length - 1]; if (last && JSON.stringify(last.st) === JSON.stringify(st)) last.t += s; else out.push({ t: s, st }); };
  const WRAP = { textbf: 'b', textit: 'i', emph: 'i', textsl: 'i', textsc: 'sc', textsf: 'sf', texttt: 'tt', MakeUppercase: 'up', uppercase: 'up' };
  const DECL = { bfseries: 'b', bf: 'b', itshape: 'i', it: 'i', slshape: 'i', sl: 'i', em: 'i', scshape: 'sc', sc: 'sc', sffamily: 'sf', ttfamily: 'tt' };
  const today = () => { const d = new Date(); return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); };
  for (let i = 0, n = 0; i < t.length && n < 2000; n++) {
    const c = t[i];
    if (c === '\\') {
      const m = /^\\([A-Za-z@]+)\*?|^\\(.)/.exec(t.slice(i, i + 40));
      if (!m) { i++; continue; }
      i += m[0].length;
      const name = m[1];
      if (!name) { const ch = m[2]; push(ch === '\\' ? ' ' : ch === ' ' ? ' ' : '&%$#_{}'.includes(ch) ? ch : ''); continue; }
      // (TeX reads no space after a command's name: \thepage of prints 1of)
      while (t[i] === ' ' || t[i] === '\t' || t[i] === '\n') i++;
      const arg = () => { let j = i; while (t[j] === ' ') j++; if (t[j] !== '{') return null; let d = 0; for (let k = j; k < t.length; k++) { if (t[k] === '\\') { k++; continue; } if (t[k] === '{') d++; else if (t[k] === '}' && --d === 0) { i = k + 1; return t.slice(j + 1, k); } } i = t.length; return t.slice(j + 1); };
      if (name === 'thepage' || name === 'pagemark') push(ctx.page || '');
      else if (name === 'headmark') push(ctx.headmark != null ? ctx.headmark : ctx.right || '');
      else if (name === 'textasciitilde') push('~');
      else if (name === 'textasciicircum') push('^');
      else if (name === 'textbackslash') push('\\');
      else if (name === 'pageref') { const a = arg(); push(a != null && a.trim() === 'LastPage' ? ctx.total || '' : '??'); }
      else if (name === 'leftmark') push(ctx.left || '');
      else if (name === 'rightmark') push(ctx.right || '');
      else if (name === 'today') push(today());
      else if (/^the(?:title|author|date)$/.test(name) || name === 'jobname') { const I = ctx.info || {}; push(name === 'jobname' ? I.job || '' : I[name.slice(3)] || ''); }
      else if (name === 'LaTeX') push('LaTeX');
      else if (name === 'TeX') push('TeX');
      else if (name === 'ldots' || name === 'dots') push('…');
      else if (name === 'quad' || name === 'qquad' || name === 'hfill') push('  ');
      else if (WRAP[name]) { const a = arg(); if (a != null) { stack.push(cur); cur = { ...cur, [WRAP[name]]: true }; for (const r of hfRuns(a, ctx)) { cur = { ...cur, ...Object.fromEntries(Object.entries(r.st).filter(([, v]) => v)) }; push(r.t); cur = { ...stack[stack.length - 1], [WRAP[name]]: true }; } cur = stack.pop(); } }
      else if (DECL[name]) cur = { ...cur, [DECL[name]]: true };
      else if (/^(fancyplain|ifthenelse)$/.test(name)) { arg(); }
      // (G2) a picture in the header (a logo): its file and height, drawn as graphicx sets it
      else if (name === 'includegraphics') {
        let opts = '';
        if (t[i] === '[') { const z = t.indexOf(']', i); if (z > 0) { opts = t.slice(i + 1, z); i = z + 1; } }
        const file = arg();
        if (file != null) out.push({ t: '', st: { ...cur }, pic: { file: file.trim(), height: (/height\s*=\s*([^,\]]+)/.exec(opts) || [])[1] || null } });
      }
      continue;
    }
    if (c === '{') { stack.push(cur); i++; continue; }
    if (c === '}') { if (stack.length) cur = stack.pop(); i++; continue; }
    if (c === '~') { push(' '); i++; continue; }
    if (c === '-' && t[i + 1] === '-') { if (t[i + 2] === '-') { push('—'); i += 3; } else { push('–'); i += 2; } continue; }
    if (c === '`' && t[i + 1] === '`') { push('“'); i += 2; continue; }
    if (c === "'" && t[i + 1] === "'") { push('”'); i += 2; continue; }
    // (a comment to its line's end, as TeX reads it)
    if (c === '%') { const nl = t.indexOf('\n', i); i = nl < 0 ? t.length : nl + 1; while (t[i] === ' ' || t[i] === '\t') i++; continue; }
    if (c === '$') { i++; continue; }
    push(/\s/.test(c) ? ' ' : c);
    i++;
  }
  return out;
}
// a height graphicx reads (1cm, 12pt, 1.5\baselineskip) in points, at a 10 pt text's 12 pt line
function hfPicPt(h) {
  const m = /^\s*([\d.]*)\s*(\\baselineskip|\\normalbaselineskip|cm|mm|in|pt|bp|em|ex)\s*$/.exec(String(h || ''));
  if (!m) return 12;
  const f = m[1] === '' ? 1 : parseFloat(m[1]) || 1;
  return Math.max(1, Math.min(200, f * ({ cm: 28.4528, mm: 2.84528, in: 72.27, pt: 1, bp: 1.00375, em: 10, ex: 4.3 }[m[2]] || 12)));
}
function hfInto(el, tex, ctx) {
  for (const r of hfRuns(tex, ctx)) {
    if (r.pic) {
      const url = ctx.asset ? ctx.asset(r.pic.file) : null;
      const img = document.createElement(url ? 'img' : 'span');
      img.className = 'hf-pic';
      if (url) { img.src = url; img.alt = r.pic.file; } else img.textContent = '[' + r.pic.file + ']';
      img.style.height = 'calc(var(--pt) * ' + hfPicPt(r.pic.height) + 'px)';
      el.appendChild(img);
      continue;
    }
    const s = document.createElement('span');
    s.textContent = r.st.up ? r.t.toUpperCase() : r.t;
    if (r.st.b) s.style.fontWeight = 'bold';
    if (r.st.i) s.style.fontStyle = 'italic';
    if (r.st.sc) s.style.fontVariant = 'small-caps';
    if (r.st.tt) s.className = 'y-tt';
    if (r.st.sf) s.className = 'y-sf';
    el.appendChild(s);
  }
}
const plainTex = (t) => hfRuns(t, {}).map((r) => r.t).join('').trim();
// a mark written by hand as a running head shows it (\MakeUppercase in it as capitals)
const markText = (t) => hfRuns(t, {}).map((r) => (r.st.up ? r.t.toUpperCase() : r.t)).join('').replace(/\s+/g, ' ').trim();

// a colour as xcolor names it (red, gray!30, a dvipsnames name) or #RRGGBB, for the page's style;
// anything else gives nothing
const NAMED = Object.fromEntries([...BASE_COLORS, ...DVIPS_COLORS].map(([n, h]) => [n, '#' + h]));
export function cssColor(c) {
  c = String(c || '').trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(c)) return c;
  const mix = /^([A-Za-z]+)!(\d{1,3})(?:!([A-Za-z]+))?$/.exec(c);
  if (mix) {
    const a = NAMED[mix[1]], b = mix[3] ? NAMED[mix[3]] : '#FFFFFF';
    return a && b ? 'color-mix(in srgb, ' + a + ' ' + Math.min(100, +mix[2]) + '%, ' + b + ')' : '';
  }
  return NAMED[c] || '';
}

// Table rows as split units.
function rowBoxes(el, top, height) {
  const rows = [...el.querySelectorAll('tr:not(.lt-rh):not(.lt-rf)')];
  if (rows.length < 2) return null;
  const tops = rows.map((r) => r.getBoundingClientRect().top - top);
  return tops.map((t, k) => ({ t: k === 0 ? 0 : t, b: k === tops.length - 1 ? height : tops[k + 1] }));
}

// Cluster an element's glyph rects into line boxes relative to its top.
export function lineBoxes(el, top, height) {
  const rects = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode(n) {
      if (n.nodeType === 1) {
        const c = n.classList;
        if (c.contains('lbl')) return NodeFilter.FILTER_REJECT;
        if (c.contains('atom')) return NodeFilter.FILTER_ACCEPT;
        return NodeFilter.FILTER_SKIP;
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  const r = document.createRange();
  let n;
  while ((n = walker.nextNode())) {
    if (n.nodeType === 1) {
      for (const q of n.getClientRects()) if (q.height > 0) rects.push({ t: q.top - top, b: q.bottom - top });
      continue;
    }
    if (!n.data.length) continue;
    r.selectNodeContents(n);
    for (const q of r.getClientRects()) if (q.height > 0 && q.width >= 0) rects.push({ t: q.top - top, b: q.bottom - top });
  }
  if (!rects.length) return [{ t: 0, b: height }];
  rects.sort((a, b) => a.t - b.t);
  const lines = [];
  for (const q of rects) {
    const L = lines[lines.length - 1];
    const cy = (q.t + q.b) / 2;
    if (L && cy < L.b && cy > L.t) { L.t = Math.min(L.t, q.t); L.b = Math.max(L.b, q.b); L.cy = (L.t + L.b) / 2; }
    else if (L && ((L.t + L.b) / 2) >= q.t && ((L.t + L.b) / 2) <= q.b) { L.t = Math.min(L.t, q.t); L.b = Math.max(L.b, q.b); }
    else lines.push({ t: q.t, b: q.b });
  }
  // Convert glyph extents to line box boundaries.
  const out = [];
  for (let k = 0; k < lines.length; k++) {
    const t = k === 0 ? 0 : (lines[k - 1].b + lines[k].t) / 2;
    const b = k === lines.length - 1 ? height : (lines[k].b + lines[k + 1].t) / 2;
    out.push({ t, b });
  }
  return out;
}

function collectUnits(root) {
  const units = [];
  const walk = (node) => {
    for (let c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) {
        if (c.parentNode.classList && c.parentNode.classList.contains('t')) for (let i = 0; i < c.data.length; i++) units.push({ node: c, i });
        continue;
      }
      if (c.nodeType !== 1) continue;
      const cl = c.classList;
      if (cl.contains('lbl')) continue;
      if (cl.contains('atom') || cl.contains('chr')) { units.push({ el: c }); continue; }
      walk(c);
    }
  };
  walk(root);
  return units;
}

function unitY(u, top, r) {
  let q;
  if (u.node) {
    r.setStart(u.node, u.i); r.setEnd(u.node, u.i + 1);
    const rs = r.getClientRects();
    q = rs[0];
    if (!q || q.height === 0) return null;
  } else {
    q = u.el.getBoundingClientRect();
    if (!q || q.height === 0) return null;
  }
  return (q.top + q.bottom) / 2 - top;
}

function findUnit(units, y, top) {
  const r = document.createRange();
  let lo = 0, hi = units.length - 1, ans = units.length;
  const valAt = (i) => {
    for (let j = i; j < units.length; j++) { const v = unitY(units[j], top, r); if (v != null) return { v, j }; }
    return null;
  };
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const got = valAt(mid);
    if (!got) { hi = mid - 1; continue; }
    if (got.v >= y) { ans = got.j; hi = mid - 1; } else lo = got.j + 1;
  }
  if (ans >= units.length) return null;
  // never split right after an opening chrome unit at paragraph start
  return units[ans];
}
