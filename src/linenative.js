// Line-breaking & paragraph height engine in Rust (rust/line, built to
// tex/vendor/line/rikuy-line.wasm.b64, base64 text; RUST-PLAN B11).
//
// Accepts a pre-measured font advance table (ASCII 0x20..=0x7E, Latin-1 0xA0..=0xFF,
// optional sorted Unicode extra pairs, fallback/CJK/tab/stretch/shrink scalars) and
// a batch of paragraphs, returning line counts, pixel heights, and optional UTF-16
// line break offsets in a single flat buffer crossing.
//
// Implements BOTH:
// - Greedy line-breaking (FLAG_KP = 0): CSS/Chromium overflow-wrap: break-word / anywhere,
//   normal whitespace collapsing and white-space: pre-wrap.
// - Knuth-Plass optimal line-breaking (FLAG_KP = 1): TeX box-glue-penalty model.
//
// Until the module is loaded, or where it fails, breakParagraphs runs the JavaScript
// reference implementation (breakParagraphsJS), which test/line_rust.test.mjs holds the
// Rust module to bit-for-bit. A WebAssembly trap disables the module for the session
// (lineStats.traps) and JavaScript answers from then on.

export const LINE_FLAG_KP = 1;
export const LINE_FLAG_PRE_WRAP = 2;
export const LINE_FLAG_WANT_BREAKS = 4;
export const LINE_FLAG_BREAK_ANYWHERE = 8;

export const ADV_LEN = 196;
const EXTRA_MAX = 512;

let x = null;
let lastMetrics = null;
export const lineStats = { calls: 0, traps: 0, paras: 0, chars: 0, greedy: 0, kp: 0 };
export const lineOn = () => !!x;

const off = () => { x = null; lastMetrics = null; lineStats.traps++; };

// Common Unicode punctuation & spaces measured alongside ASCII and Latin-1.
export const COMMON_EXTRA_CPS = [
  0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200A,
  0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2015,
  0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E,
  0x2020, 0x2021, 0x2022, 0x2026, 0x2030, 0x2032, 0x2033, 0x2039, 0x203A,
  0x2212, 0x2217, 0x2264, 0x2265, 0x2260, 0x00D7,
].sort((a, b) => a - b);

// Build a font advance table from a measureChar(ch) -> widthPx callback.
export function makeAdvanceTable(measureChar, opts = {}) {
  const adv = new Float64Array(ADV_LEN);
  for (let cp = 0x20; cp <= 0x7E; cp++) {
    adv[cp - 0x20] = +measureChar(String.fromCharCode(cp)) || 0;
  }
  for (let cp = 0xA0; cp <= 0xFF; cp++) {
    adv[95 + (cp - 0xA0)] = +measureChar(String.fromCharCode(cp)) || 0;
  }
  adv[191] = opts.fallbackW != null ? +opts.fallbackW : (adv[0x6E - 0x20] || 6);
  adv[192] = opts.cjkW != null ? +opts.cjkW : (opts.fontSize != null ? +opts.fontSize : adv[0x4D - 0x20] * 1.15);
  adv[193] = opts.tabSpaces != null ? +opts.tabSpaces : 4.0;
  adv[194] = opts.spaceStretch != null ? +opts.spaceStretch : 0.5;
  adv[195] = opts.spaceShrink != null ? +opts.spaceShrink : (1.0 / 3.0);

  const cps = (opts.extraCps || COMMON_EXTRA_CPS).slice().sort((a, b) => a - b);
  const uniq = [];
  for (const cp of cps) {
    if (cp >= 0x20 && cp <= 0x7E) continue;
    if (cp >= 0xA0 && cp <= 0xFF) continue;
    if (uniq.length && uniq[uniq.length - 1] === cp) continue;
    if (uniq.length >= EXTRA_MAX) break;
    uniq.push(cp);
  }
  const extraCp = new Uint32Array(uniq.length);
  const extraW = new Float64Array(uniq.length);
  for (let i = 0; i < uniq.length; i++) {
    extraCp[i] = uniq[i];
    extraW[i] = +measureChar(String.fromCodePoint(uniq[i])) || adv[191];
  }
  return { adv, extraCp, extraW };
}

// Measure a browser font via an offscreen 2D Canvas context (fast, ~0.3 ms).
export function measureFontCanvas(fontCss, opts = {}) {
  const c = typeof OffscreenCanvas === 'function'
    ? new OffscreenCanvas(1, 1)
    : document.createElement('canvas');
  const ctx = c && c.getContext ? c.getContext('2d') : null;
  if (!ctx) return null;
  ctx.font = fontCss;
  const cjkSample = ctx.measureText('中').width;
  return makeAdvanceTable((ch) => ctx.measureText(ch).width, {
    ...opts,
    cjkW: opts.cjkW != null ? opts.cjkW : cjkSample,
  });
}

// ---- Character classification (bit-exact mirror of rust/line/src/lib.rs) ----

function isCombining(cp) {
  return (cp >= 0x0300 && cp <= 0x036F)
    || (cp >= 0x1AB0 && cp <= 0x1AFF)
    || (cp >= 0x1DC0 && cp <= 0x1DFF)
    || (cp >= 0x20D0 && cp <= 0x20FF)
    || (cp >= 0xFE20 && cp <= 0xFE2F);
}

function isZeroWidth(cp) {
  return isCombining(cp)
    || cp === 0x200B
    || cp === 0x200C
    || cp === 0x200D
    || cp === 0xFEFF
    || cp === 0x00AD;
}

function isCjk(cp) {
  return (cp >= 0x3040 && cp <= 0x30FF)
    || (cp >= 0x3400 && cp <= 0x4DBF)
    || (cp >= 0x4E00 && cp <= 0x9FFF)
    || (cp >= 0xAC00 && cp <= 0xD7AF)
    || (cp >= 0xF900 && cp <= 0xFAFF)
    || (cp >= 0xFF00 && cp <= 0xFFEF)
    || (cp >= 0x20000 && cp <= 0x2FA1F);
}

function isCollapsibleWs(u) {
  return u === 0x20 || u === 0x09 || u === 0x0A || u === 0x0D || u === 0x0C;
}

function isBreakAfterPunct(cp) {
  return cp === 0x2D || cp === 0x2013 || cp === 0x2014;
}

function charWidth(metrics, cp) {
  if (isZeroWidth(cp)) return 0.0;
  const adv = metrics.adv;
  if (cp >= 0x20 && cp <= 0x7E) return adv[cp - 0x20];
  if (cp >= 0xA0 && cp <= 0xFF) return adv[95 + (cp - 0xA0)];
  const ecp = metrics.extraCp;
  if (ecp && ecp.length > 0) {
    let lo = 0, hi = ecp.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (ecp[mid] < cp) lo = mid + 1;
      else hi = mid;
    }
    if (lo < ecp.length && ecp[lo] === cp) return metrics.extraW[lo];
  }
  return isCjk(cp) ? adv[192] : adv[191];
}

function decodeCp(str, sStart, sEnd, i) {
  const u = str.charCodeAt(sStart + i);
  if (u >= 0xD800 && u <= 0xDBFF && i + 1 < sEnd - sStart) {
    const u2 = str.charCodeAt(sStart + i + 1);
    if (u2 >= 0xDC00 && u2 <= 0xDFFF) {
      return [0x10000 + (((u - 0xD800) << 10) | (u2 - 0xDC00)), i + 2];
    }
  }
  return [u, i + 1];
}

function nextCluster(metrics, str, sStart, sEnd, i) {
  const len = sEnd - sStart;
  const [cp, j0] = decodeCp(str, sStart, sEnd, i);
  const w = charWidth(metrics, cp);
  let j = j0;
  while (j < len) {
    const [cp2, j2] = decodeCp(str, sStart, sEnd, j);
    if (isCombining(cp2)) j = j2;
    else break;
  }
  return [cp, j, w];
}

function lineAvail(lineIdx, boxW, firstIndent, hangIndent) {
  const raw = lineIdx === 0 ? boxW - firstIndent : boxW - hangIndent;
  return raw > 0.0 ? raw : 0.0;
}

function tokenizeNormal(metrics, str, sStart, sEnd) {
  const out = [];
  const n = sEnd - sStart;
  let i = 0;
  while (i < n && isCollapsibleWs(str.charCodeAt(sStart + i))) i++;
  const sw = metrics.adv[0];
  while (i < n) {
    if (isCollapsibleWs(str.charCodeAt(sStart + i))) {
      const spStart = i;
      while (i < n && isCollapsibleWs(str.charCodeAt(sStart + i))) i++;
      if (i < n) {
        out.push({ kind: 1, start: spStart, end: i, width: sw, softHyph: false, flagged: false });
      }
      continue;
    }
    const wStart = i;
    let wWidth = 0.0;
    let softHyph = false;
    let flagged = false;
    while (i < n && !isCollapsibleWs(str.charCodeAt(sStart + i))) {
      const [cp, j, cw] = nextCluster(metrics, str, sStart, sEnd, i);
      if (cp === 0x200B) {
        if (i > wStart) break;
        i = j;
        break;
      }
      if (cp === 0x00AD) {
        i = j;
        softHyph = true;
        flagged = true;
        break;
      }
      if (isCjk(cp)) {
        if (i > wStart) break;
        wWidth += cw;
        i = j;
        break;
      }
      wWidth += cw;
      i = j;
      if (isBreakAfterPunct(cp)) {
        flagged = true;
        break;
      }
    }
    if (i > wStart) {
      out.push({ kind: 0, start: wStart, end: i, width: wWidth, softHyph, flagged });
    }
  }
  return out;
}

function tokenizePrewrap(metrics, str, sStart, sEnd) {
  const out = [];
  const n = sEnd - sStart;
  let i = 0;
  const sw = metrics.adv[0];
  while (i < n) {
    const u = str.charCodeAt(sStart + i);
    if (u === 0x20) {
      out.push({ kind: 1, start: i, end: i + 1, width: sw, softHyph: false, flagged: false });
      i++;
      continue;
    }
    if (u === 0x09) {
      out.push({ kind: 2, start: i, end: i + 1, width: 0.0, softHyph: false, flagged: false });
      i++;
      continue;
    }
    const wStart = i;
    let wWidth = 0.0;
    let softHyph = false;
    let flagged = false;
    while (i < n && str.charCodeAt(sStart + i) !== 0x20 && str.charCodeAt(sStart + i) !== 0x09) {
      const [cp, j, cw] = nextCluster(metrics, str, sStart, sEnd, i);
      if (cp === 0x200B) {
        if (i > wStart) break;
        i = j;
        break;
      }
      if (cp === 0x00AD) {
        i = j;
        softHyph = true;
        flagged = true;
        break;
      }
      if (isCjk(cp)) {
        if (i > wStart) break;
        wWidth += cw;
        i = j;
        break;
      }
      wWidth += cw;
      i = j;
      if (isBreakAfterPunct(cp)) {
        flagged = true;
        break;
      }
    }
    if (i > wStart) {
      out.push({ kind: 0, start: wStart, end: i, width: wWidth, softHyph, flagged });
    }
  }
  return out;
}

function breakWordClusters(metrics, str, sStart, sEnd, segOff, wStart, wEnd, boxW, firstIndent, hangIndent, st, wantBreaks, breaks) {
  let i = wStart;
  while (i < wEnd) {
    const avail = lineAvail(st.lineIdx, boxW, firstIndent, hangIndent);
    const [, j, cw] = nextCluster(metrics, str, sStart, sEnd, i);
    if (st.hasContent && st.lineX + cw > avail) {
      if (wantBreaks) {
        breaks.push(segOff + st.lineStart, segOff + st.lineEnd);
      }
      st.lineIdx++;
      st.lineStart = i;
      st.lineEnd = j;
      st.lineX = cw;
      st.hasContent = true;
    } else {
      if (!st.hasContent) {
        st.lineStart = i;
        st.hasContent = true;
      }
      st.lineEnd = j;
      st.lineX += cw;
    }
    i = j;
  }
}

function greedySegment(metrics, str, sStart, sEnd, segOff, preWrap, breakAnywhere, boxW, firstIndent, hangIndent, st, wantBreaks, breaks) {
  if (preWrap) {
    const toks = tokenizePrewrap(metrics, str, sStart, sEnd);
    if (toks.length === 0) {
      if (wantBreaks) breaks.push(segOff, segOff);
      st.lineIdx++;
      return;
    }
    const tabSp = metrics.adv[193] > 0 ? metrics.adv[193] : 4.0;
    const tabW = tabSp * metrics.adv[0];
    st.lineStart = 0; st.lineEnd = 0; st.lineX = 0.0; st.hasContent = false;
    for (let ti = 0; ti < toks.length; ti++) {
      const t = toks[ti];
      const avail = lineAvail(st.lineIdx, boxW, firstIndent, hangIndent);
      if (t.kind === 1) {
        if (!st.hasContent) { st.lineStart = t.start; st.hasContent = true; }
        st.lineEnd = t.end;
        st.lineX += t.width;
        continue;
      }
      if (t.kind === 2) {
        const adv = tabW > 0.0 ? (Math.floor(st.lineX / tabW) + 1.0) * tabW - st.lineX : 0.0;
        if (!st.hasContent) { st.lineStart = t.start; st.hasContent = true; }
        st.lineEnd = t.end;
        st.lineX += adv;
        continue;
      }
      if (st.hasContent && st.lineX + t.width > avail) {
        if (breakAnywhere && t.width > avail) {
          breakWordClusters(metrics, str, sStart, sEnd, segOff, t.start, t.end, boxW, firstIndent, hangIndent, st, wantBreaks, breaks);
          continue;
        }
        if (wantBreaks) breaks.push(segOff + st.lineStart, segOff + st.lineEnd);
        st.lineIdx++;
        st.lineStart = t.start; st.lineEnd = t.start; st.lineX = 0.0; st.hasContent = false;
      }
      const avail2 = lineAvail(st.lineIdx, boxW, firstIndent, hangIndent);
      if (!st.hasContent && t.width > avail2) {
        breakWordClusters(metrics, str, sStart, sEnd, segOff, t.start, t.end, boxW, firstIndent, hangIndent, st, wantBreaks, breaks);
      } else {
        if (!st.hasContent) { st.lineStart = t.start; st.hasContent = true; }
        st.lineEnd = t.end;
        st.lineX += t.width;
      }
    }
    if (st.hasContent) {
      if (wantBreaks) breaks.push(segOff + st.lineStart, segOff + st.lineEnd);
      st.lineIdx++;
    }
    return;
  }

  const toks = tokenizeNormal(metrics, str, sStart, sEnd);
  if (toks.length === 0) return;
  st.lineStart = 0; st.lineEnd = 0; st.lineX = 0.0; st.hasContent = false;
  let pendingSpaceW = 0.0;
  for (let ti = 0; ti < toks.length; ti++) {
    const t = toks[ti];
    if (t.kind === 1) {
      if (st.hasContent) pendingSpaceW = t.width;
      continue;
    }
    const avail = lineAvail(st.lineIdx, boxW, firstIndent, hangIndent);
    if (st.hasContent && st.lineX + pendingSpaceW + t.width > avail) {
      if (breakAnywhere && t.width > avail) {
        st.lineX += pendingSpaceW;
        pendingSpaceW = 0.0;
        breakWordClusters(metrics, str, sStart, sEnd, segOff, t.start, t.end, boxW, firstIndent, hangIndent, st, wantBreaks, breaks);
        continue;
      }
      if (wantBreaks) breaks.push(segOff + st.lineStart, segOff + st.lineEnd);
      st.lineIdx++;
      st.lineStart = t.start; st.lineEnd = t.start; st.lineX = 0.0; st.hasContent = false;
      pendingSpaceW = 0.0;
    }
    const avail2 = lineAvail(st.lineIdx, boxW, firstIndent, hangIndent);
    if (!st.hasContent && t.width > avail2) {
      breakWordClusters(metrics, str, sStart, sEnd, segOff, t.start, t.end, boxW, firstIndent, hangIndent, st, wantBreaks, breaks);
    } else {
      if (!st.hasContent) { st.lineStart = t.start; st.hasContent = true; }
      else st.lineX += pendingSpaceW;
      pendingSpaceW = 0.0;
      st.lineEnd = t.end;
      st.lineX += t.width;
    }
  }
  if (st.hasContent) {
    if (wantBreaks) breaks.push(segOff + st.lineStart, segOff + st.lineEnd);
    st.lineIdx++;
  }
}

const KP_BOX = 0, KP_GLUE = 1, KP_PENALTY = 2;
const KP_INF_PEN = 10000.0, KP_NEG_INF_PEN = -10000.0, KP_FLAGGED_DEMERIT = 3000.0;

function kpSolve(items, sumW, sumY, sumZ, baseLine, boxW, firstIndent, hangIndent, tolerance) {
  const nodes = [{ itemIdx: 0, lineNum: 0, demerits: 0.0, flagged: false, afterW: 0.0, afterY: 0.0, afterZ: 0.0, prev: -1 }];
  let active = [0];
  const n = items.length;

  for (let i = 0; i < n; i++) {
    const it = items[i];
    const isLegal = it.kind === KP_PENALTY ? it.penalty < KP_INF_PEN
      : it.kind === KP_GLUE ? (i > 0 && items[i - 1].kind === KP_BOX)
      : false;
    if (!isLegal) continue;

    const forced = it.kind === KP_PENALTY && it.penalty <= KP_NEG_INF_PEN;
    const penW = it.kind === KP_PENALTY ? it.w : 0.0;
    const pen = it.kind === KP_PENALTY ? it.penalty : 0.0;
    const flg = it.kind === KP_PENALTY && it.flagged;

    const nextActive = [];
    const bestByLine = [];

    let k = i + 1;
    while (k < n) {
      const kk = items[k];
      if (kk.kind === KP_GLUE || (kk.kind === KP_PENALTY && kk.penalty > KP_NEG_INF_PEN)) k++;
      else break;
    }
    const aw = sumW[k], ay = sumY[k], az = sumZ[k];

    for (let ai = 0; ai < active.length; ai++) {
      const aIdx = active[ai];
      const a = nodes[aIdx];
      const avail = lineAvail(baseLine + a.lineNum, boxW, firstIndent, hangIndent);
      const actual = sumW[i] - a.afterW + penW;
      let r;
      if (actual < avail) {
        const st = sumY[i] - a.afterY;
        r = st > 0.0 ? (avail - actual) / st : 1e9;
      } else if (actual > avail) {
        const sh = sumZ[i] - a.afterZ;
        r = sh > 0.0 ? (avail - actual) / sh : -1e9;
      } else {
        r = 0.0;
      }

      const deactivate = r < -1.0 || forced;
      if (!deactivate) nextActive.push(aIdx);

      if (r >= -1.0 && r <= tolerance) {
        const ar = r < 0.0 ? -r : r;
        const bRaw = 100.0 * ar * ar * ar;
        const b = bRaw > 10000.0 ? 10000.0 : bRaw;
        let d;
        if (pen >= 0.0) { const t = 1.0 + b + pen; d = t * t; }
        else if (pen > KP_NEG_INF_PEN) { const t = 1.0 + b; d = t * t - pen * pen; }
        else { const t = 1.0 + b; d = t * t; }
        if (a.flagged && flg) d += KP_FLAGGED_DEMERIT;
        const totalD = a.demerits + d;
        const ln = a.lineNum + 1;

        let found = false;
        for (let bi = 0; bi < bestByLine.length; bi++) {
          if (bestByLine[bi][0] === ln) {
            const slotIdx = bestByLine[bi][1];
            if (totalD < nodes[slotIdx].demerits) {
              nodes[slotIdx] = { itemIdx: i, lineNum: ln, demerits: totalD, flagged: flg, afterW: aw, afterY: ay, afterZ: az, prev: aIdx };
            }
            found = true;
            break;
          }
        }
        if (!found) {
          const newIdx = nodes.length;
          nodes.push({ itemIdx: i, lineNum: ln, demerits: totalD, flagged: flg, afterW: aw, afterY: ay, afterZ: az, prev: aIdx });
          bestByLine.push([ln, newIdx]);
        }
      }
    }

    for (let bi = 0; bi < bestByLine.length; bi++) nextActive.push(bestByLine[bi][1]);
    active = nextActive;
    if (active.length === 0) return null;
  }

  let best = -1;
  for (let ai = 0; ai < active.length; ai++) {
    const idx = active[ai];
    if (nodes[idx].itemIdx === n - 1) {
      if (best < 0 || nodes[idx].demerits < nodes[best].demerits) best = idx;
    }
  }
  return best < 0 ? null : { nodes, endNode: best };
}

function kpSegment(metrics, str, sStart, sEnd, segOff, preWrap, breakAnywhere, boxW, firstIndent, hangIndent, st, wantBreaks, breaks) {
  if (preWrap) {
    greedySegment(metrics, str, sStart, sEnd, segOff, true, breakAnywhere, boxW, firstIndent, hangIndent, st, wantBreaks, breaks);
    return;
  }
  const toks = tokenizeNormal(metrics, str, sStart, sEnd);
  if (toks.length === 0) return;

  const a0 = lineAvail(st.lineIdx, boxW, firstIndent, hangIndent);
  const a1 = lineAvail(st.lineIdx + 1, boxW, firstIndent, hangIndent);
  const maxAvail = a0 > a1 ? a0 : a1;
  if (maxAvail <= 0.0) {
    greedySegment(metrics, str, sStart, sEnd, segOff, false, breakAnywhere, boxW, firstIndent, hangIndent, st, wantBreaks, breaks);
    return;
  }

  const hw = metrics.adv[0x2D - 0x20];
  const sk = metrics.adv[194] > 0 ? metrics.adv[194] : 0.5;
  const zk = metrics.adv[195] > 0 ? metrics.adv[195] : (1.0 / 3.0);
  const items = [];

  for (let ti = 0; ti < toks.length; ti++) {
    const t = toks[ti];
    if (t.kind === 1) {
      items.push({ kind: KP_GLUE, w: t.width, y: t.width * sk, z: t.width * zk, penalty: 0.0, flagged: false, start: t.start, end: t.end });
      continue;
    }
    if (t.width > maxAvail) {
      let ci = t.start;
      const ce = t.end;
      while (ci < ce) {
        const [, cj, cw] = nextCluster(metrics, str, sStart, sEnd, ci);
        items.push({ kind: KP_BOX, w: cw, y: 0.0, z: 0.0, penalty: 0.0, flagged: false, start: ci, end: cj });
        if (cj < ce) {
          items.push({ kind: KP_PENALTY, w: 0.0, y: 0.0, z: 0.0, penalty: 50.0, flagged: false, start: cj, end: cj });
        }
        ci = cj;
      }
    } else {
      items.push({ kind: KP_BOX, w: t.width, y: 0.0, z: 0.0, penalty: 0.0, flagged: false, start: t.start, end: t.end });
    }
    if (ti + 1 < toks.length && toks[ti + 1].kind === 0) {
      items.push({
        kind: KP_PENALTY,
        w: t.softHyph ? hw : 0.0,
        y: 0.0, z: 0.0,
        penalty: t.flagged ? 50.0 : 0.0,
        flagged: t.flagged,
        start: t.end, end: t.end,
      });
    }
  }

  const segEnd = toks[toks.length - 1].end;
  items.push({ kind: KP_GLUE, w: 0.0, y: 1e9, z: 0.0, penalty: 0.0, flagged: false, start: segEnd, end: segEnd });
  items.push({ kind: KP_PENALTY, w: 0.0, y: 0.0, z: 0.0, penalty: KP_NEG_INF_PEN, flagged: false, start: segEnd, end: segEnd });

  const m = items.length;
  const sumW = new Float64Array(m + 1);
  const sumY = new Float64Array(m + 1);
  const sumZ = new Float64Array(m + 1);
  let sw = 0.0, sy = 0.0, sz = 0.0;
  for (let i = 0; i < m; i++) {
    const it = items[i];
    if (it.kind === KP_BOX || it.kind === KP_GLUE) {
      sw += it.w; sy += it.y; sz += it.z;
    }
    sumW[i + 1] = sw; sumY[i + 1] = sy; sumZ[i + 1] = sz;
  }

  const solved = kpSolve(items, sumW, sumY, sumZ, st.lineIdx, boxW, firstIndent, hangIndent, 2.0)
    || kpSolve(items, sumW, sumY, sumZ, st.lineIdx, boxW, firstIndent, hangIndent, 10.0);

  if (!solved) {
    greedySegment(metrics, str, sStart, sEnd, segOff, false, breakAnywhere, boxW, firstIndent, hangIndent, st, wantBreaks, breaks);
    return;
  }

  const chain = [];
  let cur = solved.endNode;
  while (cur > 0) {
    const nd = solved.nodes[cur];
    chain.push(nd.itemIdx);
    cur = nd.prev;
  }
  chain.reverse();

  if (!wantBreaks) {
    st.lineIdx += chain.length;
    return;
  }

  let startItem = 0;
  for (let ci = 0; ci < chain.length; ci++) {
    const brkIdx = chain[ci];
    let sIdx = startItem;
    while (sIdx < brkIdx && items[sIdx].kind !== KP_BOX) sIdx++;
    let eIdx = brkIdx;
    while (eIdx > sIdx && items[eIdx - 1].kind !== KP_BOX) eIdx--;
    const ls = sIdx < m ? items[sIdx].start : segEnd;
    const le = eIdx > sIdx ? items[eIdx - 1].end : ls;
    breaks.push(segOff + ls, segOff + le);
    st.lineIdx++;
    startItem = brkIdx + 1;
  }
}

// JavaScript reference implementation (bit-exact oracle for rust/line).
export function breakParagraphsJS(metrics, paras) {
  const pc = paras.length;
  const counts = new Uint32Array(pc * 3);
  const heights = new Float64Array(pc);
  const breaks = [];

  for (let p = 0; p < pc; p++) {
    const para = paras[p];
    const str = para.text || '';
    const ln = str.length;
    const flags = para.flags || 0;
    const boxW = para.boxWidth;
    const lineH = para.lineHeight;
    const firstInd = para.firstIndent || 0.0;
    const hangInd = para.hangIndent || 0.0;
    const padV = para.padV || 0.0;

    const useKp = (flags & LINE_FLAG_KP) !== 0;
    const preWrap = (flags & LINE_FLAG_PRE_WRAP) !== 0;
    const wantBreaks = (flags & LINE_FLAG_WANT_BREAKS) !== 0;
    const breakAnywhere = (flags & LINE_FLAG_BREAK_ANYWHERE) !== 0;

    const brkStart = breaks.length >>> 1;
    const st = { lineIdx: 0, lineStart: 0, lineEnd: 0, lineX: 0.0, hasContent: false };

    if (ln > 0) {
      if (preWrap) {
        let segS = 0, i = 0;
        while (i < ln) {
          const u = str.charCodeAt(i);
          if (u === 0x0A || u === 0x0D) {
            greedySegment(metrics, str, segS, i, segS, true, breakAnywhere, boxW, firstInd, hangInd, st, wantBreaks, breaks);
            if (u === 0x0D && i + 1 < ln && str.charCodeAt(i + 1) === 0x0A) i += 2;
            else i += 1;
            segS = i;
          } else {
            i++;
          }
        }
        greedySegment(metrics, str, segS, ln, segS, true, breakAnywhere, boxW, firstInd, hangInd, st, wantBreaks, breaks);
      } else if (useKp) {
        kpSegment(metrics, str, 0, ln, 0, false, breakAnywhere, boxW, firstInd, hangInd, st, wantBreaks, breaks);
      } else {
        greedySegment(metrics, str, 0, ln, 0, false, breakAnywhere, boxW, firstInd, hangInd, st, wantBreaks, breaks);
      }
    }

    const brkLen = (breaks.length >>> 1) - brkStart;
    counts[p * 3] = st.lineIdx;
    counts[p * 3 + 1] = brkStart;
    counts[p * 3 + 2] = brkLen;
    heights[p] = st.lineIdx * lineH + padV;
  }

  return { counts, heights, breaks: new Uint32Array(breaks) };
}

// ---- Native Rust/Wasm batch call ----

function uploadMetrics(metrics) {
  if (lastMetrics === metrics) return;
  const advView = new Float64Array(x.memory.buffer, x.adv_ptr(), ADV_LEN);
  advView.set(metrics.adv);
  const ecp = metrics.extraCp;
  const ew = metrics.extraW;
  const n = ecp && ew ? Math.min(ecp.length, ew.length, EXTRA_MAX) : 0;
  if (n > 0) {
    new Uint32Array(x.memory.buffer, x.extra_cp_ptr(), n).set(ecp.subarray(0, n));
    new Float64Array(x.memory.buffer, x.extra_w_ptr(), n).set(ew.subarray(0, n));
  }
  x.set_extra_len(n);
  lastMetrics = metrics;
}

// Native Wasm batch line breaker; returns { counts, heights, breaks } or null if unavailable/trapped.
export function nativeBreakParagraphs(metrics, paras) {
  if (!x || !metrics || !metrics.adv || !Array.isArray(paras)) return null;
  try {
    uploadMetrics(metrics);
    const pc = paras.length;
    let totalU16 = 0;
    let kpCount = 0;
    for (let p = 0; p < pc; p++) {
      const s = paras[p].text || '';
      totalU16 += s.length;
      if (((paras[p].flags || 0) & LINE_FLAG_KP) !== 0) kpCount++;
    }
    if (!x.prep_batch(totalU16, pc)) return null;

    const mem = x.memory.buffer;
    const textBuf = new Uint16Array(mem, x.text_ptr(), totalU16);
    const spansBuf = new Uint32Array(mem, x.spans_ptr(), pc * 3);
    const geomBuf = new Float64Array(mem, x.geom_ptr(), pc * 5);

    let offU16 = 0;
    for (let p = 0; p < pc; p++) {
      const para = paras[p];
      const s = para.text || '';
      const ln = s.length;
      for (let i = 0; i < ln; i++) textBuf[offU16 + i] = s.charCodeAt(i);
      spansBuf[p * 3] = offU16;
      spansBuf[p * 3 + 1] = ln;
      spansBuf[p * 3 + 2] = para.flags || 0;
      geomBuf[p * 5] = para.boxWidth;
      geomBuf[p * 5 + 1] = para.lineHeight;
      geomBuf[p * 5 + 2] = para.firstIndent || 0.0;
      geomBuf[p * 5 + 3] = para.hangIndent || 0.0;
      geomBuf[p * 5 + 4] = para.padV || 0.0;
      offU16 += ln;
    }

    const totalBrkPairs = x.run_batch(totalU16, pc);
    if (totalBrkPairs === 0xFFFFFFFF) return null;

    const outMem = x.memory.buffer;
    const counts = new Uint32Array(new Uint32Array(outMem, x.out_counts(), pc * 3));
    const heights = new Float64Array(new Float64Array(outMem, x.out_heights(), pc));
    const breaks = totalBrkPairs > 0
      ? new Uint32Array(new Uint32Array(outMem, x.out_breaks(), totalBrkPairs * 2))
      : new Uint32Array(0);

    lineStats.calls++;
    lineStats.paras += pc;
    lineStats.chars += totalU16;
    lineStats.kp += kpCount;
    lineStats.greedy += (pc - kpCount);
    return { counts, heights, breaks };
  } catch (err) {
    off();
    return null;
  }
}

// Unified entry point: uses Rust/Wasm when loaded, falls back to JavaScript otherwise.
export function breakParagraphs(metrics, paras) {
  return nativeBreakParagraphs(metrics, paras) || breakParagraphsJS(metrics, paras);
}

// Load the WebAssembly module. Resolves to true when ready.
// (o.exports: tests' hook to inject a trapping export)
export async function loadLine(bytes, o) {
  try {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = o && o.exports ? o.exports : instance.exports;
    for (const f of [
      'adv_ptr', 'extra_cp_ptr', 'extra_w_ptr', 'set_extra_len',
      'prep_batch', 'text_ptr', 'spans_ptr', 'geom_ptr',
      'run_batch', 'out_counts', 'out_heights', 'out_breaks',
    ]) {
      if (typeof e[f] !== 'function') return false;
    }
    if (!(e.memory instanceof WebAssembly.Memory)) return false;
    x = e;
    lastMetrics = null;
    return true;
  } catch (err) {
    x = null;
    lastMetrics = null;
    return false;
  }
}

export function unloadLine() { x = null; lastMetrics = null; }
