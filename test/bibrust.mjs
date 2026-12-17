// Preloaded (node --import ./test/bibrust.mjs test/<suite>.test.mjs) by test/bib.test.mjs: the suite
// then runs with the Rust bibliography reader (rust/bib, RUST-PLAN B5) answering every parseBib
// call (min = 0), so test/model.test.mjs holds the Rust to its own answers too. At the end it says
// how many .bib reads the Rust answered, on stderr.
import fs from 'fs';
import { setNativeBib } from '../src/bib.js';
import { loadBib, nativeParseBib, bibStats } from '../src/bibnative.js';
const file = process.env.BIB_WASM || new URL('../tex/vendor/bib/rikuy-bib.wasm.b64', import.meta.url).pathname;
if (!(await loadBib(Buffer.from(fs.readFileSync(file, 'utf8'), 'base64')))) throw new Error('test/bibrust.mjs: the module did not load');
setNativeBib(nativeParseBib, 0);
process.on('exit', () => { process.stderr.write('rust bib: ' + bibStats.calls + ' calls, ' + bibStats.entries + ' entries, ' + bibStats.traps + ' traps\n'); });
