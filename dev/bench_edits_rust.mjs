// Benchmark JS vs Rust (rust/edits, Wasm crossing included) — Node 24 medians
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';

import { packages, parseKV, docClass, lastCall, defines, stripComments, setNativePreamble } from '../src/preamble.js';
import { geometryPlaces, setNativePageSrc } from '../src/pagesrc.js';
import { titleLines, readFormat, readHeadLooks, defaultLook, setNativeLooks } from '../src/looks.js';
import { thmMakersIn, setNativeStyles } from '../src/styles.js';
import { listSetup, setNativeLists } from '../src/lists.js';
import { cmdCalls, refsSetup, setNativeRefSrc } from '../src/refsrc.js';
import {
  loadEdits, nativePackages, nativeParseKV, nativeDocClass, nativeLastCall, nativeDefines,
  nativeGeometryPlaces, nativeTitleLines, nativeReadFormat, nativeThmMakersIn,
  nativeListSetup, nativeCmdCalls,
} from '../src/editsnative.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wasmBytes = Buffer.from(fs.readFileSync(path.join(ROOT, 'tex/vendor/edits/rikuy-edits.wasm.b64'), 'utf8'), 'base64');
await loadEdits(wasmBytes);

function wireAll(on) {
  setNativePreamble(on ? { packages: nativePackages, parseKV: nativeParseKV, docClass: nativeDocClass, lastCall: nativeLastCall, defines: nativeDefines } : null);
  setNativePageSrc(on ? { geometryPlaces: nativeGeometryPlaces } : null);
  setNativeLooks(on ? { titleLines: nativeTitleLines, readFormat: nativeReadFormat } : null);
  setNativeStyles(on ? { thmMakersIn: nativeThmMakersIn } : null);
  setNativeLists(on ? { listSetup: nativeListSetup } : null);
  setNativeRefSrc(on ? { cmdCalls: nativeCmdCalls } : null);
}

// Build a realistic heavy preamble (~28 KB, ~450 lines)
const heavyPre = [
  '\\documentclass[11pt,a4paper,twoside]{article}',
  ...Array.from({ length: 80 }, (_, i) => `\\usepackage[opt${i}=val${i}, flag${i}]{pkg${i}, subpkg${i}} % comment ${i}`),
  '\\usepackage[margin=2.5cm,top=2cm,bottom=2cm,headheight=14pt]{geometry}',
  ...Array.from({ length: 20 }, (_, i) => `\\geometry{left=${20 + i}mm, right=${20 + i}mm}`),
  ...Array.from({ length: 60 }, (_, i) => `\\newcommand*{\\mycmd${i}}[1]{\\textbf{#1}}`),
  ...Array.from({ length: 25 }, (_, i) => `\\titleformat{\\section}[hang]{\\normalfont\\Large\\bfseries\\color{accent}}{\\thesection}{1em}{}[\\titlerule]`),
  ...Array.from({ length: 25 }, (_, i) => `\\titlespacing*{\\section}{0pt}{12pt plus 2pt}{6pt}`),
  ...Array.from({ length: 30 }, (_, i) => `\\declaretheorem[name={Theorem ${i}},sibling=equation,style=plain]{thm${i}}`),
  ...Array.from({ length: 30 }, (_, i) => `\\setlist[enumerate,${(i % 4) + 1}]{label=\\arabic*.,leftmargin=*,itemsep=${i}pt}`),
  ...Array.from({ length: 30 }, (_, i) => `\\setcounter{secnumdepth}{${i % 4}}\\counterwithin{equation}{section}`),
  '\\begin{document}\nHello world.\n\\end{document}',
].join('\n');

const kvBig = Array.from({ length: 200 }, (_, i) => `key${i}={val${i},sub${i}}`).join(', ');
const preBlanked = stripComments(heavyPre.slice(0, heavyPre.indexOf('\\begin{document}')));

function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  return s[(s.length / 2) | 0];
}

function bench(name, fn, iters = 200, rounds = 11) {
  // Warmup
  wireAll(false); for (let i = 0; i < 20; i++) fn();
  wireAll(true);  for (let i = 0; i < 20; i++) fn();
  const jsT = [], rsT = [];
  for (let r = 0; r < rounds; r++) {
    wireAll(false);
    let t0 = performance.now();
    for (let i = 0; i < iters; i++) fn();
    jsT.push((performance.now() - t0) / iters);

    wireAll(true);
    t0 = performance.now();
    for (let i = 0; i < iters; i++) fn();
    rsT.push((performance.now() - t0) / iters);
  }
  const jm = median(jsT), rm = median(rsT);
  console.log(`${name.padEnd(28)} JS: ${jm.toFixed(4)} ms | Rust: ${rm.toFixed(4)} ms | ${(jm / rm).toFixed(2)}x`);
}

console.log(`Heavy preamble: ${heavyPre.length} chars (${heavyPre.split('\n').length} lines)`);
bench('packages', () => packages(heavyPre));
bench('parseKV (200 keys)', () => parseKV(kvBig, 0, kvBig.length), 400);
bench('docClass', () => docClass(heavyPre));
bench('lastCall(geometry)', () => lastCall(heavyPre, 'geometry'));
bench('defines(mycmd59)', () => defines(heavyPre, 'mycmd59', 'command'));
bench('geometryPlaces', () => geometryPlaces(heavyPre));
bench('titleLines', () => titleLines(heavyPre));
bench('readHeadLooks', () => readHeadLooks(heavyPre, 'article'));
bench('thmMakersIn', () => thmMakersIn(heavyPre));
bench('listSetup', () => listSetup(heavyPre));
bench('cmdCalls(setcounter)', () => cmdCalls(preBlanked, 'setcounter', 2));
bench('refsSetup', () => refsSetup(heavyPre, false), 100);
