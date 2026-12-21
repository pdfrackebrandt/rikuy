// Oracle tests for rust/line (RUST-PLAN B11):
// holds Rust/Wasm (tex/vendor/line/rikuy-line.wasm.b64) bit-for-bit identical to
// breakParagraphsJS across greedy and Knuth-Plass modes, edge cases, repo documents,
// 350+ seeded random paragraphs, planted wrong answers, and planted Wasm traps.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isHybridEligible, syntheticLines } from '../src/layout.js';
import {
  loadLine, unloadLine, lineOn, lineStats,
  makeAdvanceTable, breakParagraphs, breakParagraphsJS, nativeBreakParagraphs,
  LINE_FLAG_KP, LINE_FLAG_PRE_WRAP, LINE_FLAG_WANT_BREAKS, LINE_FLAG_BREAK_ANYWHERE,
} from '../src/linenative.js';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const WASM_B64 = path.join(ROOT, 'tex/vendor/line/rikuy-line.wasm.b64');
const WASM = Buffer.from(fs.readFileSync(WASM_B64, 'utf8'), 'base64');

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}
function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }

// Realistic proportional font advance table (Computer Modern / Times-like at 13.33px)
function synthMetrics(opts = {}) {
  const narrow = new Set(['i', 'l', 'I', 'j', 'f', 't', 'r', '.', ',', ';', ':', '!', '|', "'", '(', ')', '[', ']']);
  const wide = new Set(['m', 'w', 'M', 'W', 'Q', 'O', 'G', 'D', '@', '%', '&', '—']);
  return makeAdvanceTable((ch) => {
    if (ch === ' ') return 3.6;
    if (ch === ' ') return 3.6;
    if (ch === '-') return 4.4;
    if (ch === '–') return 6.6;
    if (ch === '—') return 13.3;
    if (narrow.has(ch)) return 3.8;
    if (wide.has(ch)) return 10.2;
    const cp = ch.codePointAt(0);
    if (cp >= 0x41 && cp <= 0x5A) return 8.8;
    if (cp >= 0x30 && cp <= 0x39) return 6.7;
    return 6.4;
  }, { fontSize: 13.333, fallbackW: 6.8, cjkW: 13.333, ...opts });
}

const ok = await loadLine(WASM);
assert.equal(ok, true, 'loadLine failed');
assert.equal(lineOn(), true);

const metrics = synthMetrics();
let checks = 0;

function checkBatch(m, paras, label) {
  const js = breakParagraphsJS(m, paras);
  const rs = nativeBreakParagraphs(m, paras);
  assert.ok(rs, label + ': native returned null');
  assert.deepStrictEqual(Array.from(rs.counts), Array.from(js.counts), label + ': counts mismatch');
  assert.deepStrictEqual(Array.from(rs.heights), Array.from(js.heights), label + ': heights mismatch');
  assert.deepStrictEqual(Array.from(rs.breaks), Array.from(js.breaks), label + ': breaks mismatch');
  // Invariant check: no break splits a UTF-16 surrogate pair
  for (let p = 0; p < paras.length; p++) {
    const s = paras[p].text || '';
    const off = rs.counts[p * 3 + 1];
    const len = rs.counts[p * 3 + 2];
    for (let k = 0; k < len; k++) {
      const a = rs.breaks[(off + k) * 2];
      const b = rs.breaks[(off + k) * 2 + 1];
      assert.ok(a <= b && b <= s.length, label + ': break range out of bounds');
      if (a > 0 && a < s.length) {
        const prev = s.charCodeAt(a - 1), cur = s.charCodeAt(a);
        assert.ok(!(prev >= 0xD800 && prev <= 0xDBFF && cur >= 0xDC00 && cur <= 0xDFFF), label + ': split surrogate at start');
      }
      if (b > 0 && b < s.length) {
        const prev = s.charCodeAt(b - 1), cur = s.charCodeAt(b);
        assert.ok(!(prev >= 0xD800 && prev <= 0xDBFF && cur >= 0xDC00 && cur <= 0xDFFF), label + ': split surrogate at end');
      }
    }
  }
  checks += paras.length;
  return rs;
}

// 1. Edge cases across Greedy, Knuth-Plass, pre-wrap, break-anywhere
const edgeTexts = [
  '',
  ' ',
  '   \t\n\r\n  ',
  'A',
  'Hello world.',
  'supercalifragilisticexpialidocious',
  'https://example.com/very/long/unbreakable/url/path/with/many/segments/for/testing',
  'well-known state-of-the-art non-linear self-consistent',
  'en–dash and em—dash and “curly quotes” with ellipsis…',
  'soft­hy­phen­a­tion test­ing long­word­break­ing',
  'zero​width​space​breaking​opportunities',
  'non breaking space keeps together',
  'combining é à̈ ñ ộ marks stay attached',
  'astral 𝐀𝐁𝐂𝐃𝐄 emoji 😀🚀📚🔬 surrogates',
  '中文排版测试与Latin mixed 日本語テスト 한국어',
  'line1\nline2\r\nline3\rline4\n\n',
  '\tindented\t\twith\ttabs\tand   trailing   spaces   ',
  'a  b   c    d',
];

const edgeParas = [];
for (const text of edgeTexts) {
  for (const boxWidth of [0, -10, 12, 40, 120, 460]) {
    for (const flags of [
      LINE_FLAG_WANT_BREAKS,
      LINE_FLAG_KP | LINE_FLAG_WANT_BREAKS,
      LINE_FLAG_PRE_WRAP | LINE_FLAG_WANT_BREAKS,
      LINE_FLAG_BREAK_ANYWHERE | LINE_FLAG_WANT_BREAKS,
      0,
      LINE_FLAG_KP,
    ]) {
      edgeParas.push({
        text,
        boxWidth,
        lineHeight: 16.0,
        firstIndent: boxWidth > 50 ? 20.0 : 0.0,
        hangIndent: boxWidth > 80 ? 15.0 : 0.0,
        padV: 4.0,
        flags,
      });
    }
  }
}
checkBatch(metrics, edgeParas, 'edge-cases');

// 2. Verify concrete semantics on known cases
{
  const r = checkBatch(metrics, [
    { text: '', boxWidth: 400, lineHeight: 16, padV: 2, flags: LINE_FLAG_WANT_BREAKS },
    { text: '   \n\t ', boxWidth: 400, lineHeight: 16, padV: 2, flags: LINE_FLAG_WANT_BREAKS },
    { text: '\n', boxWidth: 400, lineHeight: 16, padV: 0, flags: LINE_FLAG_PRE_WRAP | LINE_FLAG_WANT_BREAKS },
    { text: 'Hello world', boxWidth: 400, lineHeight: 16, firstIndent: 20, padV: 3, flags: LINE_FLAG_WANT_BREAKS },
    { text: 'abcd', boxWidth: 0, lineHeight: 16, padV: 0, flags: LINE_FLAG_WANT_BREAKS },
  ], 'semantics');
  assert.equal(r.counts[0], 0, 'empty para has 0 lines');
  assert.equal(r.heights[0], 2, 'empty para height = padV');
  assert.equal(r.counts[3], 0, 'whitespace-only normal para has 0 lines');
  assert.equal(r.counts[6], 2, 'pre-wrap single LF has 2 lines');
  assert.equal(r.counts[9], 1, 'short para has 1 line');
  assert.equal(r.heights[3], 19, 'height = 1 * 16 + 3');
  assert.equal(r.counts[12], 4, 'boxWidth=0 breaks 4 chars into 4 lines without hanging');
}

// 3. Knuth-Plass vs Greedy difference & validity on classic prose
{
  const prose = 'In olden times when wishing still helped one, there lived a king whose daughters were all beautiful; and the youngest was so beautiful that the sun itself, which has seen so much, was astonished whenever it shone in her face.';
  const res = checkBatch(metrics, [
    { text: prose, boxWidth: 260, lineHeight: 16, firstIndent: 20, flags: LINE_FLAG_WANT_BREAKS },
    { text: prose, boxWidth: 260, lineHeight: 16, firstIndent: 20, flags: LINE_FLAG_KP | LINE_FLAG_WANT_BREAKS },
  ], 'kp-vs-greedy');
  assert.ok(res.counts[0] >= 4 && res.counts[3] >= 4, 'prose wraps to multiple lines');
  // Reconstruct words from KP breaks and ensure zero words lost
  const kpOff = res.counts[4], kpLen = res.counts[5];
  const kpLines = [];
  for (let k = 0; k < kpLen; k++) {
    kpLines.push(prose.slice(res.breaks[(kpOff + k) * 2], res.breaks[(kpOff + k) * 2 + 1]));
  }
  assert.equal(kpLines.join(' ').replace(/\s+/g, ' ').trim(), prose, 'KP preserves all text');
}

// 4. Repository sample .tex prose paragraphs
{
  const sampleDir = path.join(ROOT, 'sample');
  const sampleParas = [];
  if (fs.existsSync(sampleDir)) {
    for (const f of fs.readdirSync(sampleDir)) {
      if (!f.endsWith('.tex')) continue;
      const raw = fs.readFileSync(path.join(sampleDir, f), 'utf8');
      for (const block of raw.split(/\n\s*\n/)) {
        const t = block.replace(/%.*$/gm, '').replace(/\s+/g, ' ').trim();
        if (t.length >= 30 && t.length <= 1500) {
          sampleParas.push({ text: t, boxWidth: 460, lineHeight: 16, firstIndent: 20, flags: LINE_FLAG_WANT_BREAKS });
          sampleParas.push({ text: t, boxWidth: 460, lineHeight: 16, firstIndent: 20, flags: LINE_FLAG_KP | LINE_FLAG_WANT_BREAKS });
        }
      }
    }
  }
  assert.ok(sampleParas.length >= 20, 'expected repo sample paragraphs');
  checkBatch(metrics, sampleParas, 'repo-samples');
}

// 5. 360 seeded random paragraphs across diverse scripts, flags, widths, and indents
{
  const r = rng(0xB11C0DE);
  const words = [
    'the', 'equilibrium', 'hypothesis', 'distribution', 'convergence', 'asymptotic',
    'non-parametric', 'well-posed', 'counter­factual', 'micro​economics',
    'café', 'naïve', 'étude', 'ạ̈', '𝐀𝐁',
    '中文测试', '日本語', 'en–dash', 'em—dash',
    'https://rikuy.rackebrandt.pe/very-long-identifier-without-spaces-1234567890',
    'a', 'in', 'of', 'to', 'and', '100%', '(2026)',
  ];
  const seps = [' ', ' ', ' ', '  ', '\t', '\n', '\r\n', ' '];
  const fuzzParas = [];
  for (let i = 0; i < 360; i++) {
    const wc = 1 + Math.floor(r() * 45);
    let text = '';
    for (let w = 0; w < wc; w++) {
      if (w > 0) text += pick(r, seps);
      text += pick(r, words);
    }
    const boxWidth = [0, 30, 80, 180, 320, 460][Math.floor(r() * 6)];
    const firstIndent = r() < 0.4 ? Math.floor(r() * 30) : (r() < 0.2 ? -15 : 0);
    const hangIndent = r() < 0.3 ? Math.floor(r() * 25) : 0;
    const flags = (r() < 0.5 ? LINE_FLAG_KP : 0)
      | (r() < 0.25 ? LINE_FLAG_PRE_WRAP : 0)
      | (r() < 0.8 ? LINE_FLAG_WANT_BREAKS : 0)
      | (r() < 0.2 ? LINE_FLAG_BREAK_ANYWHERE : 0);
    fuzzParas.push({
      text,
      boxWidth,
      lineHeight: 15.5 + Math.floor(r() * 6) * 0.5,
      firstIndent,
      hangIndent,
      padV: r() < 0.5 ? 0 : 6.0,
      flags,
    });
  }
  checkBatch(metrics, fuzzParas, 'seeded-fuzz-360');
}

// 6. Custom metrics upload check (metrics identity change)
{
  const metrics2 = synthMetrics({ tabSpaces: 8, spaceStretch: 0.75, spaceShrink: 0.25 });
  checkBatch(metrics2, [
    { text: '\tfoo\tbar', boxWidth: 120, lineHeight: 18, flags: LINE_FLAG_PRE_WRAP | LINE_FLAG_WANT_BREAKS },
    { text: 'The quick brown fox jumps over the lazy dog again and again.', boxWidth: 140, lineHeight: 18, flags: LINE_FLAG_KP | LINE_FLAG_WANT_BREAKS },
  ], 'custom-metrics');
}

// 7. Planted wrong answer is caught
{
  const sample = [{ text: 'Hello world from Rikuy line breaker.', boxWidth: 100, lineHeight: 16, flags: LINE_FLAG_WANT_BREAKS }];
  const js = breakParagraphsJS(metrics, sample);
  const bad = nativeBreakParagraphs(metrics, sample);
  bad.heights[0] += 16;
  let caught = false;
  try {
    assert.deepStrictEqual(Array.from(bad.heights), Array.from(js.heights));
  } catch {
    caught = true;
  }
  assert.equal(caught, true, 'planted wrong answer must be caught');
  checks++;
}

// 8. Planted Wasm trap disables module and falls back cleanly to JS
{
  const { instance } = await WebAssembly.instantiate(WASM, {});
  const trapExports = {
    ...instance.exports,
    run_batch() { throw new WebAssembly.RuntimeError('planted trap'); },
  };
  const loaded = await loadLine(WASM, { exports: trapExports });
  assert.equal(loaded, true);
  assert.equal(lineOn(), true);
  const trapsBefore = lineStats.traps;
  const sample = [{ text: 'Fallback after trap works.', boxWidth: 80, lineHeight: 16, flags: LINE_FLAG_WANT_BREAKS }];
  const res = breakParagraphs(metrics, sample);
  const exp = breakParagraphsJS(metrics, sample);
  assert.equal(lineOn(), false, 'module disabled after trap');
  assert.equal(lineStats.traps, trapsBefore + 1, 'trap counted');
  assert.deepStrictEqual(Array.from(res.counts), Array.from(exp.counts));
  assert.deepStrictEqual(Array.from(res.heights), Array.from(exp.heights));
  assert.deepStrictEqual(Array.from(res.breaks), Array.from(exp.breaks));
  unloadLine();
  checks++;
}

// 9. Hybrid layout eligibility gate & syntheticLines helper (B11b)
{
  const makeSpan = (text, cls = 't', tag = 'SPAN', childElementCount = 0, cssText = '') => ({
    nodeType: 1,
    tagName: tag,
    className: cls,
    childElementCount,
    style: { cssText },
    textContent: text,
    nextSibling: null,
  });
  const makePara = ({
    kind = 'p',
    classes = ['it', 'p', 'ind'],
    ctx = 'p',
    dir = '',
    styleProps = [],
    children = [makeSpan('Plain academic paragraph text for hybrid eligibility.')],
    fnIdx = [],
    rowSplit = false,
    wrapFloat = null,
    wrapOf = null,
    ghost = null,
    isFloat = false,
    fill = false,
  } = {}) => {
    for (let i = 0; i < children.length - 1; i++) children[i].nextSibling = children[i + 1];
    const style = { cssText: styleProps.length ? styleProps.join(';') : '', length: styleProps.length };
    styleProps.forEach((p, i) => { style[i] = p.split(':')[0].trim(); });
    return {
      kind,
      fnIdx,
      rowSplit,
      wrapFloat,
      wrapOf,
      ghost,
      isFloat,
      fill,
      el: {
        classList: classes,
        dataset: { ctx },
        dir,
        style,
        firstChild: children[0] || null,
      },
    };
  };

  assert.equal(isHybridEligible(makePara()), true, 'plain indented paragraph is eligible');
  assert.equal(isHybridEligible(makePara({ classes: ['it', 'p', 'cont', 'al-left', 'nohy'] })), true, 'allowed plain classes are eligible');
  assert.equal(isHybridEligible(makePara({ styleProps: ['margin-top: 12px'] })), true, 'margin-top alone is eligible');
  assert.equal(isHybridEligible(makePara({ children: [makeSpan('Part one '), { nodeType: 3, data: 'part two', nextSibling: null }] })), true, 'plain spans + text nodes are eligible');

  assert.equal(isHybridEligible(makePara({ kind: 'h' })), false, 'heading is excluded');
  assert.equal(isHybridEligible(makePara({ rowSplit: true })), false, 'rowSplit is excluded');
  assert.equal(isHybridEligible(makePara({ wrapFloat: {} })), false, 'wrapFloat is excluded');
  assert.equal(isHybridEligible(makePara({ wrapOf: {} })), false, 'wrapOf is excluded');
  assert.equal(isHybridEligible(makePara({ ghost: {} })), false, 'ghost is excluded');
  assert.equal(isHybridEligible(makePara({ isFloat: true })), false, 'isFloat is excluded');
  assert.equal(isHybridEligible(makePara({ fill: true })), false, 'fill is excluded');
  assert.equal(isHybridEligible(makePara({ fnIdx: [0] })), false, 'footnote-bearing paragraph is excluded');
  assert.equal(isHybridEligible(makePara({ ctx: 'li' })), false, 'list item is excluded');
  assert.equal(isHybridEligible(makePara({ dir: 'rtl' })), false, 'RTL paragraph is excluded');
  assert.equal(isHybridEligible(makePara({ classes: ['it', 'p', 'hang'] })), false, 'hanging indent class is excluded');
  assert.equal(isHybridEligible(makePara({ classes: ['it', 'p', 'bx'] })), false, 'tcolorbox class is excluded');
  assert.equal(isHybridEligible(makePara({ classes: ['it', 'p', 'pad-after'] })), false, 'pad-after class is excluded');
  assert.equal(isHybridEligible(makePara({ styleProps: ['line-height: 20px'] })), false, 'custom line-height is excluded');
  assert.equal(isHybridEligible(makePara({ children: [makeSpan('bold', 'y y-bf')] })), false, 'bold span is excluded');
  assert.equal(isHybridEligible(makePara({ children: [makeSpan('', 'a-sp fill')] })), false, 'hfill span is excluded');
  assert.equal(isHybridEligible(makePara({ children: [makeSpan('x', 't ph')] })), false, 'placeholder span is excluded');
  assert.equal(isHybridEligible(makePara({ children: [makeSpan('   ', 't')] })), false, 'whitespace-only paragraph is excluded');
  checks += 22;

  assert.equal(syntheticLines(0, 16), null);
  assert.equal(syntheticLines(1, 16), null);
  assert.deepStrictEqual(syntheticLines(3, 16), [{ t: 0, b: 16 }, { t: 16, b: 32 }, { t: 32, b: 48 }]);
  checks += 3;
}

console.log(`line_rust.test.mjs: ${checks} checks passed (calls=${lineStats.calls}, paras=${lineStats.paras}, greedy=${lineStats.greedy}, kp=${lineStats.kp}, traps=${lineStats.traps})`);
