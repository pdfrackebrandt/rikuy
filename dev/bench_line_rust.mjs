// Benchmark & Chromium DOM oracle for rust/line (RUST-PLAN B11).
// Usage:
//   node dev/bench_line_rust.mjs             # Node 24 JS vs Rust/Wasm speed (1,500 & 3,000 paras)
//   node dev/bench_line_rust.mjs --chromium  # Also run real headless Chromium DOM measure() comparison

import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { execFileSync } from 'node:child_process';
import {
  loadLine, makeAdvanceTable, breakParagraphsJS, nativeBreakParagraphs,
  LINE_FLAG_KP, LINE_FLAG_PRE_WRAP, LINE_FLAG_WANT_BREAKS,
} from '../src/linenative.js';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const WASM = Buffer.from(fs.readFileSync(path.join(ROOT, 'tex/vendor/line/rikuy-line.wasm.b64'), 'utf8'), 'base64');

await loadLine(WASM);

function synthMetrics() {
  const narrow = new Set(['i', 'l', 'I', 'j', 'f', 't', 'r', '.', ',', ';', ':', '!', '|', "'", '(', ')', '[', ']']);
  const wide = new Set(['m', 'w', 'M', 'W', 'Q', 'O', 'G', 'D', '@', '%', '&', '—']);
  return makeAdvanceTable((ch) => {
    if (ch === ' ' || ch === ' ') return 3.6;
    if (ch === '-') return 4.4;
    if (ch === '–') return 6.6;
    if (ch === '—') return 13.3;
    if (narrow.has(ch)) return 3.8;
    if (wide.has(ch)) return 10.2;
    const cp = ch.codePointAt(0);
    if (cp >= 0x41 && cp <= 0x5A) return 8.8;
    if (cp >= 0x30 && cp <= 0x39) return 6.7;
    return 6.4;
  }, { fontSize: 13.333, fallbackW: 6.8, cjkW: 13.333 });
}

const SAMPLE_PARAS = [
  'In this paper we study the equilibrium properties of a dynamic economy with heterogeneous agents and incomplete markets. Under standard regularity conditions on the utility function and the transition kernel, there exists a unique stationary recursive competitive equilibrium.',
  'The empirical strategy exploits exogenous variation in local credit supply following the staggered implementation of interstate banking deregulation across states. We construct a panel dataset linking establishment-level employment records with county-level financial indicators.',
  'Consider a sequence of measurable functions converging almost everywhere on a finite measure space. By Egorov theorem, for every positive epsilon there exists a measurable subset of complement measure less than epsilon on which the convergence is uniform.',
  'Table 2 reports the baseline regression estimates across four specifications. Column 1 includes state and year fixed effects; Column 2 adds time-varying demographic controls; Column 3 introduces industry-by-year trends; and Column 4 restricts the sample to manufacturing firms.',
  'Our findings are robust to alternative definitions of the treatment window, placebo tests using pre-reform periods, and non-parametric matching estimators that balance the covariate distribution between treated and control counties.',
  'A central challenge in high-dimensional econometrics is conducting valid post-selection inference when the number of candidate instruments grows faster than the sample size. Orthogonalized moment conditions mitigate first-stage regularization bias.',
];

function buildDoc(n, flags) {
  const paras = new Array(n);
  for (let i = 0; i < n; i++) {
    const base = SAMPLE_PARAS[i % SAMPLE_PARAS.length];
    const text = i % 5 === 0 ? base + ' ' + SAMPLE_PARAS[(i + 2) % SAMPLE_PARAS.length] : base;
    paras[i] = {
      text,
      boxWidth: 460,
      lineHeight: 16.0,
      firstIndent: i % 4 === 0 ? 0 : 20.0,
      hangIndent: 0,
      padV: 0,
      flags,
    };
  }
  return paras;
}

function median(arr) {
  const s = arr.slice().sort((a, b) => a - b);
  return s[s.length >> 1];
}

function bench(name, fn, runs = 11) {
  fn(); fn(); // warmup
  const times = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    fn();
    times.push(performance.now() - t0);
  }
  return median(times);
}

const metrics = synthMetrics();
console.log('=== Node 24 Benchmark (medians of 11 runs, Wasm crossing included) ===');
for (const n of [1500, 3000]) {
  for (const [label, flags] of [
    ['Greedy (heights only)', 0],
    ['Greedy (heights + breaks)', LINE_FLAG_WANT_BREAKS],
    ['Knuth-Plass (heights only)', LINE_FLAG_KP],
    ['Knuth-Plass (heights + breaks)', LINE_FLAG_KP | LINE_FLAG_WANT_BREAKS],
  ]) {
    const paras = buildDoc(n, flags);
    const totalChars = paras.reduce((s, p) => s + p.text.length, 0);
    const jsMs = bench('js', () => breakParagraphsJS(metrics, paras));
    const rsMs = bench('rs', () => nativeBreakParagraphs(metrics, paras));
    const ratio = (jsMs / rsMs).toFixed(2);
    console.log(`  ${String(n).padStart(4)} paras (${(totalChars / 1024).toFixed(0)} KB) | ${label.padEnd(30)} | JS: ${jsMs.toFixed(2).padStart(6)} ms | Rust: ${rsMs.toFixed(2).padStart(5)} ms | ${ratio}x`);
  }
}

if (process.argv.includes('--chromium')) {
  console.log('\n=== Headless Chromium DOM measure() vs rust/line ===');
  const pyScript = `
import json, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

srv = subprocess.Popen([sys.executable, 'test/serve.py', '8799'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(40):
        try:
            urllib.request.urlopen('http://127.0.0.1:8799/', timeout=1)
            break
        except Exception:
            time.sleep(0.15)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1280, 'height': 900})
        page.goto('http://127.0.0.1:8799/', wait_until='networkidle')
        page.wait_for_function('() => window.rikuy && window.rikuy.line', timeout=15000)
        ok = page.evaluate('() => window.rikuy.line.load()')
        assert ok, 'app.line.load() failed'
        res = page.evaluate(r'''() => {
            const SAMPLE = [
              'In this paper we study the equilibrium properties of a dynamic economy with heterogeneous agents and incomplete markets. Under standard regularity conditions on the utility function and the transition kernel, there exists a unique stationary recursive competitive equilibrium.',
              'The empirical strategy exploits exogenous variation in local credit supply following the staggered implementation of interstate banking deregulation across states. We construct a panel dataset linking establishment-level employment records with county-level financial indicators.',
              'Consider a sequence of measurable functions converging almost everywhere on a finite measure space. By Egorov theorem, for every positive epsilon there exists a measurable subset of complement measure less than epsilon on which the convergence is uniform.',
              'Table 2 reports the baseline regression estimates across four specifications. Column 1 includes state and year fixed effects; Column 2 adds time-varying demographic controls; Column 3 introduces industry-by-year trends; and Column 4 restricts the sample to manufacturing firms.',
              'Our findings are robust to alternative definitions of the treatment window, placebo tests using pre-reform periods, and non-parametric matching estimators that balance the covariate distribution between treated and control counties.',
              'A central challenge in high-dimensional econometrics is conducting valid post-selection inference when the number of candidate instruments grows faster than the sample size. Orthogonalized moment conditions mitigate first-stage regularization bias.',
            ];
            const CHALLENGING = [
              'Office waffle official affluent offline conflictuffle affliction coefficient difference difficult fifth fifty figure final.',
              'AVATAR AWAY To Wave Va Vo We Yo Ty Tr Ta Te To Ya Ye Yo Pa Pe Po Wa We Wo.',
              'Super\\u00ADcali\\u00ADfragilistic\\u00ADexpiali\\u00ADdocious counter\\u00ADfactual micro\\u00ADeconometric non\\u00ADparametric.',
              'State-of-the-art well-known non-linear self-consistent long-run cross-sectional time-series difference-in-differences.',
              '\\u4E2D\u6587\u6392\u7248\u6D4B\u8BD5\u4E0E English mixed prose \u65E5\u672C\u8A9E\u30C6\u30B9\u30C8 and academic formatting in one paragraph.',
              '    def solve_equilibrium(beta, sigma, alpha):\\n        # pre-wrap code block with tabs and long line\\n\\treturn (1.0 / beta - 1.0 + alpha) ** (1.0 / sigma)',
            ];

            function makeTexts(n) {
              const arr = new Array(n);
              for (let i = 0; i < n; i++) {
                const base = SAMPLE[i % SAMPLE.length];
                arr[i] = i % 5 === 0 ? base + ' ' + SAMPLE[(i + 2) % SAMPLE.length] : base;
              }
              return arr;
            }

            function runProfile(label, texts, cssExtra, useKp, preWrap) {
              const host = document.createElement('div');
              host.className = 'flow';
              host.style.cssText = 'position:absolute;left:-9999px;top:0;width:460px;font-size:13.3333px;line-height:16px;' + cssExtra;
              document.body.appendChild(host);
              const cs = getComputedStyle(host);
              const fontCss = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
              const lineH = parseFloat(cs.lineHeight);
              const boxW = host.clientWidth;

              const tFont0 = performance.now();
              const metrics = window.rikuy.line.measureFontCanvas(fontCss);
              const fontMs = performance.now() - tFont0;

              // DOM measure() equivalent: append fragments + getBoundingClientRect()
              const tDom0 = performance.now();
              const frag = document.createDocumentFragment();
              const els = new Array(texts.length);
              for (let i = 0; i < texts.length; i++) {
                const el = document.createElement('div');
                el.className = 'it p' + (i % 4 !== 0 && !preWrap ? ' ind' : '');
                if (i % 4 !== 0 && !preWrap) el.style.textIndent = '20px';
                if (preWrap) el.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;hyphens:manual;font-variant-ligatures:none;tab-size:4;text-indent:0;';
                el.textContent = texts[i];
                els[i] = el;
                frag.appendChild(el);
              }
              host.appendChild(frag);
              const domHeights = new Float64Array(texts.length);
              const domLines = new Uint32Array(texts.length);
              for (let i = 0; i < els.length; i++) {
                const h = els[i].getBoundingClientRect().height;
                domHeights[i] = h;
                domLines[i] = Math.round(h / lineH);
              }
              const domMs = performance.now() - tDom0;

              // rust/line batch measurement
              const flags = (useKp ? 1 : 0) | (preWrap ? 2 : 0);
              const paras = texts.map((text, i) => ({
                text,
                boxWidth: boxW,
                lineHeight: lineH,
                firstIndent: (i % 4 !== 0 && !preWrap) ? 20 : 0,
                hangIndent: 0,
                padV: 0,
                flags,
              }));
              // warmup once
              window.rikuy.line.nativeBreakParagraphs(metrics, paras);
              const tRs0 = performance.now();
              const rs = window.rikuy.line.nativeBreakParagraphs(metrics, paras);
              const rsMs = performance.now() - tRs0;

              let exactLines = 0, within1 = 0, maxLineDiff = 0;
              let sumAbsPx = 0, maxAbsPx = 0;
              for (let i = 0; i < texts.length; i++) {
                const dl = domLines[i];
                const rl = rs.counts[i * 3];
                const ld = Math.abs(dl - rl);
                if (ld === 0) exactLines++;
                if (ld <= 1) within1++;
                if (ld > maxLineDiff) maxLineDiff = ld;
                const pd = Math.abs(domHeights[i] - rs.heights[i]);
                sumAbsPx += pd;
                if (pd > maxAbsPx) maxAbsPx = pd;
              }
              host.remove();
              return {
                label, n: texts.length, fontCss, boxW, lineH,
                fontMs: +fontMs.toFixed(2),
                domMs: +domMs.toFixed(2),
                rsMs: +rsMs.toFixed(2),
                speedup: +(domMs / rsMs).toFixed(1),
                exactPct: +((exactLines / texts.length) * 100).toFixed(2),
                within1Pct: +((within1 / texts.length) * 100).toFixed(2),
                maxLineDiff,
                meanAbsPx: +(sumAbsPx / texts.length).toFixed(2),
                maxAbsPx: +maxAbsPx.toFixed(2),
              };
            }

            const t1500 = makeTexts(1500);
            const t3000 = makeTexts(3000);
            return [
              runProfile('1500 paras | plain CSS (manual hyph, wrap, no kern/lig) | Greedy', t1500, 'hyphens:manual;text-wrap:wrap;font-kerning:none;font-variant-ligatures:none;', false, false),
              runProfile('3000 paras | plain CSS (manual hyph, wrap, no kern/lig) | Greedy', t3000, 'hyphens:manual;text-wrap:wrap;font-kerning:none;font-variant-ligatures:none;', false, false),
              runProfile('3000 paras | .nohyph CSS (manual hyph, pretty, kern/lig) | Greedy', t3000, 'hyphens:manual;text-wrap:pretty;font-kerning:normal;font-variant-ligatures:common-ligatures;', false, false),
              runProfile('3000 paras | .nohyph CSS (manual hyph, pretty, kern/lig) | KP', t3000, 'hyphens:manual;text-wrap:pretty;font-kerning:normal;font-variant-ligatures:common-ligatures;', true, false),
              runProfile('1500 paras | default .flow (auto hyph, pretty, kern/lig) | Greedy', t1500, 'hyphens:auto;text-wrap:pretty;font-kerning:normal;font-variant-ligatures:common-ligatures;', false, false),
              runProfile('3000 paras | default .flow (auto hyph, pretty, kern/lig) | Greedy', t3000, 'hyphens:auto;text-wrap:pretty;font-kerning:normal;font-variant-ligatures:common-ligatures;', false, false),
              runProfile('3000 paras | default .flow (auto hyph, pretty, kern/lig) | KP', t3000, 'hyphens:auto;text-wrap:pretty;font-kerning:normal;font-variant-ligatures:common-ligatures;', true, false),
              runProfile('600 paras | pre-wrap .it.tex code blocks | Greedy', Array.from({length: 600}, (_, i) => CHALLENGING[5]), 'font-family:monospace;', false, true),
              runProfile('600 paras | challenging (ligatures/kern/shy/CJK) | Greedy', Array.from({length: 600}, (_, i) => CHALLENGING[i % 5]), 'hyphens:manual;text-wrap:wrap;font-kerning:normal;font-variant-ligatures:common-ligatures;', false, false),
            ];
        }''')
        print(json.dumps(res, indent=2))
        browser.close()
finally:
    srv.terminate()
    srv.wait()
`;
  const out = execFileSync('python3', ['-c', pyScript], { cwd: ROOT, encoding: 'utf8' });
  const rows = JSON.parse(out);
  for (const r of rows) {
    console.log(`  ${r.label}`);
    console.log(`    DOM: ${r.domMs} ms | rust/line: ${r.rsMs} ms (${r.speedup}x faster, font table: ${r.fontMs} ms)`);
    console.log(`    Accuracy: exact=${r.exactPct}% | <=1 line=${r.within1Pct}% | maxLineDiff=${r.maxLineDiff} | meanPx=${r.meanAbsPx}px | maxPx=${r.maxAbsPx}px`);
  }
}
