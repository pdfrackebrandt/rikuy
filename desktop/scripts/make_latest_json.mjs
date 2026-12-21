#!/usr/bin/env node
// Builds the Tauri v2 updater manifest (latest.json) for a Rikuy desktop release from the
// bundle files a release job collected, with each platform's updater signature (.sig) and a
// download URL on GitHub Releases.
//
//   node desktop/scripts/make_latest_json.mjs --dir <artifacts> --version 0.26.0 [options]
//
// Options:
//   --dir <dir>        folder holding the bundles and their .sig files (searched recursively)
//   --version <v>      release version, with or without a leading "v" (default: package.json)
//   --tag <tag>        release tag used in the URLs (default: v<version>)
//   --repo <o/r>       GitHub repository (default: pdfrackebrandt/rikuy)
//   --base-url <url>   download base instead of https://github.com/<repo>/releases/download/<tag>
//   --notes <text>     release notes (default: "Rikuy <version>")
//   --pub-date <iso>   publication date (default: now, or SOURCE_DATE_EPOCH when set)
//   --out <file>       write here instead of stdout
//   --require-all      fail unless all four platforms are present
//
// Platforms and the updater artifact each one installs from (Tauri v2):
//   darwin-aarch64, darwin-x86_64   <App>.app.tar.gz   (macOS updater bundle)
//   windows-x86_64                 *-setup.exe (NSIS), else *.msi
//   linux-x86_64                   *.AppImage
// A universal macOS bundle (named "universal") serves both darwin-aarch64 and darwin-x86_64.
// Output schema (static JSON read by tauri-plugin-updater):
//   { "version": "0.26.0", "notes": "...", "pub_date": "2026-12-21T00:00:00Z",
//     "platforms": { "linux-x86_64": { "signature": "<contents of .sig>", "url": "https://..." } } }
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PLATFORMS = ['darwin-aarch64', 'darwin-x86_64', 'windows-x86_64', 'linux-x86_64'];
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.isFile()) out.push(p);
  }
  return out;
}

const isArm = (n) => /(^|[_.-])(aarch64|arm64)([_.-]|$)/i.test(n);
const isX64 = (n) => /(^|[_.-])(x64|x86_64|amd64)([_.-]|$)/i.test(n);
const isUniversal = (n) => /universal/i.test(n);

// Which platforms a bundle file can update (empty when it is not an updater artifact).
export function platformsFor(name) {
  const n = path.basename(name);
  if (/\.app\.tar\.gz$/i.test(n)) {
    if (isUniversal(n)) return ['darwin-aarch64', 'darwin-x86_64'];
    if (isArm(n)) return ['darwin-aarch64'];
    if (isX64(n)) return ['darwin-x86_64'];
    return [];
  }
  if (/-setup\.exe$/i.test(n) || /\.msi$/i.test(n)) {
    if (isArm(n)) return []; // windows-aarch64 is outside the four release targets
    return ['windows-x86_64'];
  }
  if (/\.appimage$/i.test(n)) {
    if (isArm(n)) return [];
    return ['linux-x86_64'];
  }
  return [];
}

// Preference when several candidates exist for one platform: NSIS setup over MSI on Windows.
const rank = (name) => (/\.msi$/i.test(path.basename(name)) ? 1 : 0);

export function buildManifest({ dir, version, tag, repo = 'pdfrackebrandt/rikuy', baseUrl, notes, pubDate, requireAll = false }) {
  version = String(version || '').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+([-+][0-9A-Za-z.-]+)?$/.test(version)) throw new Error('invalid version: ' + version);
  tag = tag || 'v' + version;
  const base = (baseUrl || `https://github.com/${repo}/releases/download/${tag}`).replace(/\/+$/, '');
  const files = walk(dir);
  const sigs = new Map(files.filter((f) => f.endsWith('.sig')).map((f) => [f.slice(0, -4), f]));
  const chosen = {};
  for (const f of files) {
    if (f.endsWith('.sig') || !sigs.has(f)) continue; // only signed updater artifacts
    for (const p of platformsFor(f)) {
      const cur = chosen[p];
      if (!cur || rank(f) < rank(cur) || (rank(f) === rank(cur) && path.basename(f).localeCompare(path.basename(cur)) < 0)) chosen[p] = f;
    }
  }
  const platforms = {};
  for (const p of PLATFORMS) {
    const f = chosen[p];
    if (!f) continue;
    const signature = fs.readFileSync(sigs.get(f), 'utf8').trim();
    if (!signature) throw new Error('empty signature: ' + sigs.get(f));
    platforms[p] = { signature, url: base + '/' + encodeURIComponent(path.basename(f)) };
  }
  const missing = PLATFORMS.filter((p) => !platforms[p]);
  if (!Object.keys(platforms).length) throw new Error('no signed updater artifacts found in ' + dir);
  if (requireAll && missing.length) throw new Error('missing signed updater artifacts for: ' + missing.join(', '));
  let date = pubDate;
  if (!date) date = new Date(process.env.SOURCE_DATE_EPOCH ? Number(process.env.SOURCE_DATE_EPOCH) * 1000 : Date.now()).toISOString();
  date = new Date(date).toISOString().replace(/\.\d{3}Z$/, 'Z');
  return { manifest: { version, notes: notes || `Rikuy ${version}`, pub_date: date, platforms }, missing };
}

// Checks a parsed manifest against the Tauri v2 static JSON schema. Returns a list of problems.
export function validateManifest(m) {
  const bad = [];
  if (!m || typeof m !== 'object') return ['manifest is not an object'];
  if (typeof m.version !== 'string' || !/^\d+\.\d+\.\d+/.test(m.version)) bad.push('version missing or not semver');
  if (m.notes !== undefined && typeof m.notes !== 'string') bad.push('notes must be a string');
  if (m.pub_date !== undefined && Number.isNaN(Date.parse(m.pub_date))) bad.push('pub_date is not a date');
  if (!m.platforms || typeof m.platforms !== 'object') bad.push('platforms missing');
  else for (const [k, v] of Object.entries(m.platforms)) {
    if (!/^(darwin|windows|linux)-(x86_64|aarch64|i686|armv7)$/.test(k)) bad.push('unknown platform key ' + k);
    if (!v || typeof v.url !== 'string' || !/^https:\/\//.test(v.url)) bad.push(k + ': url must be https');
    if (!v || typeof v.signature !== 'string' || !v.signature) bad.push(k + ': signature missing');
  }
  return bad;
}

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new Error('unexpected argument: ' + a);
    const k = a.slice(2);
    if (k === 'require-all') { o.requireAll = true; continue; }
    if (i + 1 >= argv.length) throw new Error('missing value for ' + a);
    o[k] = argv[++i];
  }
  return o;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const o = parseArgs(process.argv.slice(2));
    if (!o.dir) throw new Error('--dir <artifacts> is required');
    const version = o.version || JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
    const { manifest, missing } = buildManifest({
      dir: o.dir, version, tag: o.tag, repo: o.repo, baseUrl: o['base-url'], notes: o.notes,
      pubDate: o['pub-date'], requireAll: !!o.requireAll,
    });
    const problems = validateManifest(manifest);
    if (problems.length) throw new Error('invalid manifest: ' + problems.join('; '));
    const text = JSON.stringify(manifest, null, 2) + '\n';
    if (o.out) fs.writeFileSync(o.out, text); else process.stdout.write(text);
    if (missing.length) console.error('make_latest_json: no signed artifact for ' + missing.join(', '));
  } catch (e) {
    console.error('make_latest_json: ' + e.message);
    process.exit(1);
  }
}
