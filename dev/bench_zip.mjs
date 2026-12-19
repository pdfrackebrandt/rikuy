// Benchmark for RUST-PLAN B7: JavaScript (fflate / JSZip / parseXmlJS) vs Rust (rust/zip).
// Run: node dev/bench_zip.mjs
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { zipSync, unzipSync } from 'fflate';
import JSZip from 'jszip';
import { loadZip, nativeUnzipRaw, nativeZipRaw, nativeParseXml } from '../src/zipnative.js';
import { LIMITS, parseXmlJS } from '../src/docx.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WASM = Buffer.from(fs.readFileSync(path.join(ROOT, 'tex/vendor/zip/rikuy-zip.wasm.b64'), 'utf8'), 'base64');
if (!(await loadZip(WASM))) throw new Error('failed to load rikuy-zip.wasm');

function median(xs) {
  const a = [...xs].sort((x, y) => x - y);
  return a[a.length >> 1];
}

async function bench(label, rounds, fnJS, fnRust) {
  // Warmup
  await fnJS(); await fnRust();
  const tJ = [], tR = [];
  for (let i = 0; i < rounds; i++) {
    // Alternate order to remove drift
    if (i & 1) {
      let t0 = performance.now(); await fnRust(); tR.push(performance.now() - t0);
      t0 = performance.now(); await fnJS(); tJ.push(performance.now() - t0);
    } else {
      let t0 = performance.now(); await fnJS(); tJ.push(performance.now() - t0);
      t0 = performance.now(); await fnRust(); tR.push(performance.now() - t0);
    }
  }
  const mJ = median(tJ), mR = median(tR);
  console.log(`${label.padEnd(42)} | JS: ${mJ.toFixed(2).padStart(7)} ms | Rust: ${mR.toFixed(2).padStart(7)} ms | speedup: ${(mJ / mR).toFixed(2)}x`);
}

// Synthetic realistic Word document.xml (1 MB and 5 MB)
const para = '<w:p w:rsidR="00A1B2C3"><w:pPr><w:pStyle w:val="Normal"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">The quick brown fox &amp; friends jumped over &lt;10&gt; lazy dogs in Oxford.</w:t></w:r></w:p>\n';
const xml1M = '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + para.repeat(5000) + '</w:body></w:document>';
const xml5M = '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + para.repeat(25000) + '</w:body></w:document>';

const enc = new TextEncoder();
const docBytes1M = enc.encode(xml1M);
const entries = [
  { name: '[Content_Types].xml', data: enc.encode('<?xml version="1.0"?><Types/>'), level: 6 },
  { name: 'word/document.xml', data: docBytes1M, level: 6 },
  { name: 'word/styles.xml', data: enc.encode('<w:styles>' + '<w:style w:type="paragraph" w:styleId="S"><w:name w:val="Normal"/></w:style>'.repeat(200) + '</w:styles>'), level: 6 },
];
const ffObj = Object.fromEntries(entries.map((e) => [e.name, [e.data, { level: e.level }]]));
const zipBytes = zipSync(ffObj);

console.log('Node', process.version, '| xml1M:', (xml1M.length / 1e6).toFixed(2), 'MB | xml5M:', (xml5M.length / 1e6).toFixed(2), 'MB | zip:', (zipBytes.length / 1e3).toFixed(1), 'KB');

await bench('parseXml (1 MB document.xml)', 11,
  () => parseXmlJS(xml1M, LIMITS, false),
  () => nativeParseXml(xml1M, LIMITS, false));

await bench('parseXml (5 MB document.xml)', 7,
  () => parseXmlJS(xml5M, LIMITS, false),
  () => nativeParseXml(xml5M, LIMITS, false));

await bench('unzip (1 MB docx, vs fflate)', 11,
  () => unzipSync(zipBytes),
  () => nativeUnzipRaw(zipBytes, { maxEntries: 4000, maxTotal: LIMITS.total }));

await bench('unzip (1 MB docx, vs JSZip)', 11,
  async () => { const z = await JSZip.loadAsync(zipBytes); for (const n of Object.keys(z.files)) await z.files[n].async('uint8array'); },
  () => nativeUnzipRaw(zipBytes, { maxEntries: 4000, maxTotal: LIMITS.total }));

await bench('zip (1 MB docx, vs fflate)', 11,
  () => zipSync(ffObj),
  () => nativeZipRaw(entries));

await bench('zip (1 MB docx, vs JSZip)', 11,
  async () => { const z = new JSZip(); for (const e of entries) z.file(e.name, e.data); await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }); },
  () => nativeZipRaw(entries));
