// Preloaded (node --import ./test/diffrust.mjs test/<suite>.test.mjs) by test/diff.test.mjs: the suite
// then runs with the Rust diff (rust/diff, RUST-PLAN B4) answering every diff src/diff.js diffSeq
// is asked for (the JavaScript first steps off), so test/share, test/review and test/word hold the
// Rust to their own answers too. At the end it says how many diffs the Rust answered, on stderr.
import fs from 'fs';
import { setNativeDiff } from '../src/diff.js';
import { loadDiff, nativeDiff, diffStats } from '../src/diffnative.js';
const file = process.env.DIFF_WASM || new URL('../tex/vendor/diff/rikuy-diff.wasm.b64', import.meta.url).pathname;
if (!(await loadDiff(Buffer.from(fs.readFileSync(file, 'utf8'), 'base64')))) throw new Error('test/diffrust.mjs: the module did not load');
setNativeDiff(nativeDiff, 0, 0);
process.on('exit', () => { process.stderr.write('rust diff: ' + diffStats.calls + ' calls, ' + diffStats.traps + ' traps\n'); });
