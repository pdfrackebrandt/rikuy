// Oracle test suite for RUST-PLAN B7: zip and XML in Rust (rust/zip -> tex/vendor/zip/rikuy-zip.wasm.b64).
// Compares Rust CRC-32, ZIP read/write, and XML parsing against Node zlib, fflate, JSZip, and
// src/docx.js's JavaScript reference (unzipJS, zipJS, parseXmlJS), plus hostile inputs, planted
// wrong answer, and planted Wasm trap fallback.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { zipSync, unzipSync } from 'fflate';
import JSZip from 'jszip';
import {
  loadZip, zipOn, zipOff, zipStats, ZipError,
  nativeCrc32, nativeUnzipRaw, nativeZipRaw, nativeParseXml,
} from '../src/zipnative.js';
import {
  LIMITS, setNativeZip, unzip, unzipJS, zip, zipJS, parseXml, parseXmlJS, serialize, text,
} from '../src/docx.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WASM = Buffer.from(fs.readFileSync(path.join(ROOT, 'tex/vendor/zip/rikuy-zip.wasm.b64'), 'utf8'), 'base64');

let passed = 0;
async function ok(name, fn) {
  await fn();
  passed++;
  console.log('ok', passed, '-', name);
}

// Seeded PRNG (xorshift32)
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17; s >>>= 0;
    s ^= s << 5; s >>>= 0;
    return s;
  };
}

function sameBytes(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

const loaded = await loadZip(WASM);
assert.equal(loaded, true, 'loadZip must succeed');
assert.equal(zipOn(), true, 'zipOn must be true');
setNativeZip({ unzipRaw: nativeUnzipRaw, zipRaw: nativeZipRaw, parseXml: nativeParseXml });

// 1. CRC-32 oracle against Node zlib.crc32
await ok('CRC-32 matches Node zlib.crc32 across boundary sizes and 60 random buffers', () => {
  const r = rng(0x13579bdf);
  for (const n of [0, 1, 2, 3, 4, 5, 7, 8, 15, 16, 31, 64, 255, 1024, 65536]) {
    const b = new Uint8Array(n);
    for (let i = 0; i < n; i++) b[i] = r() & 0xff;
    assert.equal(nativeCrc32(b), zlib.crc32(b) >>> 0, 'len ' + n);
  }
  for (let k = 0; k < 60; k++) {
    const n = r() % 4096;
    const b = new Uint8Array(n);
    for (let i = 0; i < n; i++) b[i] = r() & 0xff;
    assert.equal(nativeCrc32(b), zlib.crc32(b) >>> 0, 'rand ' + k);
  }
});

// 2. ZIP read/write interop with fflate and JSZip
await ok('ZIP read/write matches fflate and JSZip across empty, stored, deflated, UTF-8, and directories', async () => {
  // Empty archive
  const emptyRust = nativeZipRaw([]);
  assert.deepEqual(nativeUnzipRaw(emptyRust), []);
  assert.deepEqual(Object.keys(unzipSync(emptyRust)), []);
  const emptyJz = await JSZip.loadAsync(emptyRust);
  assert.deepEqual(Object.keys(emptyJz.files), []);

  // Empty archive from JSZip
  const jzEmptyBytes = await new JSZip().generateAsync({ type: 'uint8array' });
  assert.deepEqual(nativeUnzipRaw(jzEmptyBytes), []);

  // Rich archive: UTF-8 names, empty file, stored media, compressible text, random incompressible binary
  const r = rng(0x2468ace0);
  const randBin = new Uint8Array(4096);
  for (let i = 0; i < randBin.length; i++) randBin[i] = r() & 0xff;
  const enc = new TextEncoder();
  const files = [
    { name: 'main.tex', data: enc.encode('\\documentclass{article}\n'.repeat(200)), level: 6 },
    { name: 'empty.txt', data: new Uint8Array(0), level: 6 },
    { name: 'figs/gráfica-日本語-🧪.png', data: randBin, level: 0 },
    { name: 'data/incompressible.bin', data: randBin, level: 6 }, // falls back to stored
    { name: 'sub/notes.xml', data: enc.encode('<root><p>Hello &amp; world</p></root>'.repeat(50)), level: 6 },
  ];

  // Rust write -> Rust read, fflate read, JSZip read
  const rustZip = nativeZipRaw(files, { mtime: new Date(Date.UTC(2000, 0, 1)) });
  const rustRead = nativeUnzipRaw(rustZip);
  assert.equal(rustRead.length, files.length);
  const ffRead = unzipSync(rustZip);
  const jzRead = await JSZip.loadAsync(rustZip);
  for (let i = 0; i < files.length; i++) {
    assert.equal(rustRead[i].name, files[i].name);
    assert.ok(sameBytes(rustRead[i].data, files[i].data), 'rust->rust ' + files[i].name);
    assert.ok(sameBytes(ffRead[files[i].name], files[i].data), 'rust->fflate ' + files[i].name);
    const jb = await jzRead.files[files[i].name].async('uint8array');
    assert.ok(sameBytes(jb, files[i].data), 'rust->jszip ' + files[i].name);
  }

  // fflate write (levels 0, 1, 6, 9) -> Rust read
  for (const level of [0, 1, 6, 9]) {
    const obj = {};
    for (const f of files) obj[f.name] = [f.data, { level }];
    const ffZip = zipSync(obj);
    const got = nativeUnzipRaw(ffZip);
    assert.equal(got.length, files.length);
    const map = new Map(got.map((e) => [e.name, e.data]));
    for (const f of files) assert.ok(sameBytes(map.get(f.name), f.data), 'fflate(L' + level + ')->rust ' + f.name);
  }

  // JSZip write (with directory entry + DEFLATE + STORE) -> Rust read
  const jz = new JSZip();
  jz.folder('dir');
  for (const f of files) jz.file(f.name, f.data, { compression: f.level ? 'DEFLATE' : 'STORE' });
  const jzBytes = await jz.generateAsync({ type: 'uint8array' });
  const gotJz = nativeUnzipRaw(jzBytes);
  const dirEntry = gotJz.find((e) => e.name === 'dir/');
  assert.ok(dirEntry && dirEntry.dir, 'directory entry flagged');
  const mapJz = new Map(gotJz.filter((e) => !e.dir).map((e) => [e.name, e.data]));
  for (const f of files) assert.ok(sameBytes(mapJz.get(f.name), f.data), 'jszip->rust ' + f.name);
});

// 3. 80 seeded random multi-file ZIP round-trips
await ok('80 seeded random multi-file ZIP archives round-trip byte-for-byte against fflate', () => {
  const r = rng(0x9e3779b9);
  for (let t = 0; t < 80; t++) {
    const nf = 1 + (r() % 10);
    const entries = [];
    const ffObj = {};
    for (let k = 0; k < nf; k++) {
      const name = (k % 3 === 0 ? 'dir' + k + '/café_' : 'f') + k + '.dat';
      const len = r() % 4096;
      const data = new Uint8Array(len);
      const mode = r() % 3;
      if (mode === 0) {
        // repetitive (compressible)
        const pat = (r() % 16) + 1;
        for (let i = 0; i < len; i++) data[i] = ((i % pat) * 17 + k) & 0xff;
      } else if (mode === 1) {
        // random (incompressible)
        for (let i = 0; i < len; i++) data[i] = r() & 0xff;
      } else {
        // runs of zeros + text
        for (let i = 0; i < len; i++) data[i] = (i % 64 < 40) ? 0x61 : (r() & 0x7f);
      }
      const level = (r() & 1) ? 6 : 0;
      entries.push({ name, data, level });
      ffObj[name] = [data, { level }];
    }
    // Rust -> fflate
    const rz = nativeZipRaw(entries);
    const ffOut = unzipSync(rz);
    for (const e of entries) assert.ok(sameBytes(ffOut[e.name], e.data), 't=' + t + ' ' + e.name);
    // fflate -> Rust
    const fz = zipSync(ffObj);
    const rOut = nativeUnzipRaw(fz);
    const rMap = new Map(rOut.map((e) => [e.name, e.data]));
    for (const e of entries) assert.ok(sameBytes(rMap.get(e.name), e.data), 'ff->r t=' + t + ' ' + e.name);
  }
});

// 4. Hostile and malformed ZIP inputs (0 traps)
await ok('hostile and malformed ZIP inputs rejected cleanly with 0 Wasm traps', () => {
  const trapsBefore = zipStats.traps;
  // Empty, short, garbage
  for (const bad of [new Uint8Array(0), new Uint8Array(10), new TextEncoder().encode('not a zip archive at all!!')]) {
    assert.throws(() => nativeUnzipRaw(bad), (e) => e instanceof ZipError && e.code === 'CORRUPT');
  }

  // Build valid base zip for mutation tests
  const base = nativeZipRaw([
    { name: '[Content_Types].xml', data: new TextEncoder().encode('<Types/>'), level: 0 },
    { name: 'word/document.xml', data: new TextEncoder().encode('<w:document><w:body><w:p>Hello world repeated '.repeat(20) + '</w:p></w:body></w:document>'), level: 6 },
  ]);

  // Corrupt CRC in CD
  {
    const b = base.slice();
    const cd = b.indexOf(0x50, 20);
    // Find CD signature 0x02014b50
    let p = -1;
    for (let i = 0; i <= b.length - 4; i++) if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 1 && b[i + 3] === 2) { p = i; break; }
    assert.ok(p > 0);
    b[p + 16] ^= 0xff; // corrupt CRC
    assert.throws(() => nativeUnzipRaw(b), (e) => e instanceof ZipError && e.code === 'CORRUPT');
  }

  // Unsupported method (99)
  {
    const b = base.slice();
    let p = -1;
    for (let i = 0; i <= b.length - 4; i++) if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 1 && b[i + 3] === 2) { p = i; break; }
    b[p + 10] = 99; b[p + 11] = 0;
    assert.throws(() => nativeUnzipRaw(b), (e) => e instanceof ZipError && e.code === 'UNSUPPORTED_METHOD');
  }

  // Encrypted flag (GP bit 0)
  {
    const b = base.slice();
    let p = -1;
    for (let i = 0; i <= b.length - 4; i++) if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 1 && b[i + 3] === 2) { p = i; break; }
    b[p + 8] |= 1;
    assert.throws(() => nativeUnzipRaw(b), (e) => e instanceof ZipError && e.code === 'ENCRYPTED');
  }

  // GHSA-px8p-9vwx-vf98: ZIP64 0xFFFFFFFF marker with no ZIP64 extra field
  {
    const b = base.slice();
    let p = -1;
    for (let i = 0; i <= b.length - 4; i++) if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 1 && b[i + 3] === 2) { p = i; break; }
    b[p + 24] = 0xff; b[p + 25] = 0xff; b[p + 26] = 0xff; b[p + 27] = 0xff;
    assert.throws(() => nativeUnzipRaw(b), (e) => e instanceof ZipError && e.code === 'BAD_ZIP64');
    assert.throws(() => unzip(b), /ZIP64/);
  }

  // Zip bomb by declared uncompressed size
  {
    const b = base.slice();
    let p = -1;
    for (let i = 0; i <= b.length - 4; i++) if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 1 && b[i + 3] === 2) { p = i; break; }
    // Declare 500 MB (> LIMITS.total 400 MB)
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    dv.setUint32(p + 24, 500_000_000, true);
    assert.throws(() => nativeUnzipRaw(b, { maxEntries: 4000, maxTotal: LIMITS.total }), (e) => e instanceof ZipError && e.code === 'TOO_LARGE_TOTAL');
    assert.throws(() => unzip(b), /unpack to more than/);
  }

  // Too many entries
  assert.throws(() => nativeUnzipRaw(base, { maxEntries: 1, maxTotal: LIMITS.total }), (e) => e instanceof ZipError && e.code === 'TOO_MANY_ENTRIES');
  assert.throws(() => unzip(base, { ...LIMITS, entries: 1 }), /too many parts/);

  // Path traversal & DTD refusal through docx.unzip
  const trav = nativeZipRaw([
    { name: '[Content_Types].xml', data: new TextEncoder().encode('<Types/>'), level: 0 },
    { name: 'word/document.xml', data: new TextEncoder().encode('<w:document/>'), level: 0 },
    { name: '../evil.xml', data: new TextEncoder().encode('<x/>'), level: 0 },
    { name: '/root.xml', data: new TextEncoder().encode('<x/>'), level: 0 },
  ]);
  const m = unzip(trav);
  assert.equal(m.has('../evil.xml'), false);
  assert.equal(m.has('/root.xml'), false);
  assert.equal(m.has('word/document.xml'), true);

  const dtdZip = nativeZipRaw([
    { name: '[Content_Types].xml', data: new TextEncoder().encode('<Types/>'), level: 0 },
    { name: 'word/document.xml', data: new TextEncoder().encode('<!DOCTYPE x><w:document/>'), level: 0 },
  ]);
  assert.throws(() => unzip(dtdZip), /DTD/);

  assert.equal(zipStats.traps, trapsBefore, 'zero Wasm traps on hostile inputs');
});

// 5. XML parser oracle: edge cases + 300 seeded random documents
await ok('XML parser matches parseXmlJS identically across edge cases and 300 seeded random docs', () => {
  const edgeCases = [
    '',
    '   \n\t  ',
    'plain text only',
    '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="urn:test"><w:body><w:p w:rsid="1" single=\'a&amp;b\' empty="">Hello &lt;world&gt; &quot;&apos;&#65;&#x42;&#X42;&#x1F600;&#0;&#x110000;&unknown;&amp &123;</w:p></w:body></w:document>',
    '<!-- comment --><a/>   <!-- unclosed comment',
    '<![CDATA[raw <tag> &amp; text]]><a><![CDATA[inside]]></a>',
    '<root>   <![CDATA[   ]]>   </root>',
    '<a><b><c>text</a>', // mismatched close in non-strict mode
    '<a></stray><b>ok</b></a>',
    '<a x="1>2" y=\'3<4\' bare attr=unquoted z="ok"/>',
    '<a attr="unclosed',
    '<?pi unclosed',
    '<root>CRLF\r\nline2\r\nemoji 🚀 and café</root>',
  ];
  for (const s of edgeCases) {
    assert.deepEqual(nativeParseXml(s, LIMITS, false), parseXmlJS(s, LIMITS, false), 'edge non-strict: ' + s.slice(0, 40));
  }

  // Hostile XML: DTD, depth, size, strict malformed
  const trapsBefore = zipStats.traps;
  assert.throws(() => nativeParseXml('<!DOCTYPE a><a/>', LIMITS, false), /DTD/);
  assert.throws(() => nativeParseXml('<a><!ENTITY x "y"></a>', LIMITS, false), /DTD/);
  assert.throws(() => nativeParseXml('<a>'.repeat(401), LIMITS, false), /too deeply/);
  assert.doesNotThrow(() => nativeParseXml('<a>'.repeat(400) + '</a>'.repeat(400), LIMITS, false));
  assert.throws(() => nativeParseXml('<a/>', { ...LIMITS, xml: 3 }, false), /too large/);
  assert.throws(() => nativeParseXml('<a><b></a>', LIMITS, true), /not well formed XML/);
  assert.throws(() => nativeParseXml('<a><b></b>', LIMITS, true), /not well formed XML/);
  assert.throws(() => nativeParseXml('</a>', LIMITS, true), /not well formed XML/);
  assert.equal(zipStats.traps, trapsBefore);

  // 300 seeded random XML documents (both strict=false and strict=true)
  const r = rng(0x517cc1b7);
  const tags = ['w:p', 'w:r', 'w:t', 'w:tbl', 'm:oMath', 'a', 'b', 'item'];
  const ents = ['&amp;', '&lt;', '&gt;', '&quot;', '&apos;', '&#65;', '&#x3b1;', '&#x1f600;', '&bogus;', '&no_semi'];
  const chunks = ['hello ', 'world', '  \r\n ', 'café', '∑', '🚀', ...ents];

  function genWellFormed(depth) {
    const tag = tags[r() % tags.length];
    let attrs = '';
    const na = r() % 4;
    for (let i = 0; i < na; i++) {
      const q = (r() & 1) ? '"' : "'";
      const val = chunks[r() % chunks.length] + (r() & 1 ? '>' : '') + chunks[r() % chunks.length];
      attrs += ' a' + i + '=' + q + val.replaceAll(q, '') + q;
    }
    if (depth >= 5 || (r() % 4 === 0)) return '<' + tag + attrs + '/>';
    let inner = '';
    const nc = r() % 4;
    for (let i = 0; i < nc; i++) {
      const kind = r() % 6;
      if (kind === 0) inner += '<!-- c' + i + ' -->';
      else if (kind === 1) inner += '<![CDATA[' + chunks[r() % chunks.length] + ']]>';
      else if (kind === 2) inner += '<?pi x?>';
      else if (kind === 3) inner += chunks[r() % chunks.length];
      else inner += genWellFormed(depth + 1);
    }
    return '<' + tag + attrs + '>' + inner + '</' + tag + '>';
  }

  for (let i = 0; i < 300; i++) {
    const xml = '<?xml version="1.0"?>\n' + genWellFormed(0);
    const jsT = parseXmlJS(xml, LIMITS, true);
    const rsT = nativeParseXml(xml, LIMITS, true);
    assert.deepEqual(rsT, jsT, 'strict rand ' + i);
    // Also mutate into non-strict messy XML by dropping a random closing tag
    const messy = xml.replace(/<\/w:r>/, '');
    assert.deepEqual(nativeParseXml(messy, LIMITS, false), parseXmlJS(messy, LIMITS, false), 'messy rand ' + i);
  }
});

// 6. docx.zip / docx.unzip / serialize round-trip comparing JS and Rust
await ok('docx.zip and docx.unzip round-trip identically between JS and Rust', () => {
  const parts = new Map([
    ['word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Hello &amp; Rikuy</w:t></w:r></w:p></w:body></w:document>'],
    ['[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'],
    ['word/media/img.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4])],
  ]);
  const rBytes = zip(parts);
  const jBytes = zipJS(parts);
  const rUn = unzip(rBytes);
  const jUn = unzipJS(rBytes);
  const rFromJ = unzip(jBytes);
  for (const [k, v] of parts) {
    const want = typeof v === 'string' ? new TextEncoder().encode(v) : v;
    assert.ok(sameBytes(rUn.get(k), want), 'r->r ' + k);
    assert.ok(sameBytes(jUn.get(k), want), 'r->js ' + k);
    assert.ok(sameBytes(rFromJ.get(k), want), 'js->r ' + k);
  }
  const treeR = parseXml(text(rUn.get('word/document.xml')), LIMITS, true);
  const treeJ = parseXmlJS(text(jUn.get('word/document.xml')), LIMITS, true);
  assert.deepEqual(treeR, treeJ);
  assert.equal(serialize(treeR), serialize(treeJ));
});

// 7. Planted wrong answer caught by oracle + planted Wasm trap disables module and falls back to JS
await ok('planted wrong answer caught and planted Wasm trap falls back cleanly to JS', async () => {
  // Planted wrong answer
  const src = '<a x="1">hi</a>';
  const good = parseXmlJS(src);
  const planted = { ...good, c: [{ n: 'a', a: { x: 'WRONG' }, c: ['hi'] }] };
  assert.throws(() => assert.deepEqual(planted, good), 'oracle must catch planted wrong answer');

  // Planted Wasm trap
  const { instance } = await WebAssembly.instantiate(WASM, {});
  const trapsBefore = zipStats.traps;
  const okTrap = await loadZip(WASM, {
    exports: {
      ...instance.exports,
      xml_parse: () => { throw new WebAssembly.RuntimeError('unreachable'); },
    },
  });
  assert.equal(okTrap, true);
  assert.equal(zipOn(), true);
  // parseXml calls nativeParseXml -> traps -> disables module -> falls back to parseXmlJS!
  const res = parseXml(src);
  assert.deepEqual(res, good);
  assert.equal(zipStats.traps, trapsBefore + 1, 'trap recorded');
  assert.equal(zipOn(), false, 'module turned off for session after trap');

  // Restore valid module
  assert.equal(await loadZip(WASM), true);
  assert.equal(zipOn(), true);
});

console.log('ALL', passed, 'ZIP/XML ORACLE SUITES PASSED (stats:', JSON.stringify(zipStats), ')');
