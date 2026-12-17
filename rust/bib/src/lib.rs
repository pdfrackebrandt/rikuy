//! The bibliography's reader (RUST-PLAN B5): src/bib.js parseBib over the .bib's UTF-16 units, the
//! same walk unit for unit. The same answer as the JavaScript: its whitespace (/\s/, Unicode's),
//! its regular expressions' windows (a type within 40 units of the @, a key within 300, a field's
//! name and its = within 100, a bare word at most 200 units), @string's macros (the twelve months
//! first, a later one over an earlier one, the names an object has: __proto__ never set and read as
//! Object.prototype, constructor read as Object until set), # joining, @comment and @preamble's own
//! brackets, an unclosed entry or value read to the end (the place past the end kept, as the
//! JavaScript's i). What the JavaScript builds from the answer (the Map's order when a key comes
//! twice, a field set twice, a field named __proto__, numeric names first) stays the JavaScript's:
//! src/bibnative.js builds the same objects in the same order of assignments.
//!
//! The calls: prep(n) makes room and returns where the n units go (0 when the module cannot grow);
//! run(n) reads them and returns how many 32-bit numbers it wrote at out(), or -1 when it will not
//! answer (a value past the piece limit, which the JavaScript then reads). The numbers, per entry:
//! s, e, key start, key end, type start, type end, the number of fields; per field: name start,
//! name end, the number of pieces; per piece two numbers: a stretch of the text (start, end), or
//! (-1 - k, 0) for the k-th constant (the months, then Object.prototype's and Object's strings).
//!
//! The allocator is a bump: one region from memory.grow, taken back whole at every prep.

#![no_std]

extern crate alloc;

use alloc::vec::Vec;
use core::alloc::{GlobalAlloc, Layout};
use core::arch::wasm32;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    wasm32::unreachable()
}

static mut BASE: usize = 0;
static mut TOP: usize = 0;
static mut END: usize = 0;

struct Bump;

unsafe impl GlobalAlloc for Bump {
    unsafe fn alloc(&self, l: Layout) -> *mut u8 {
        if BASE == 0 {
            BASE = wasm32::memory_size(0) * 65536;
            TOP = BASE;
            END = BASE;
        }
        let a = (TOP + l.align() - 1) & !(l.align() - 1);
        let Some(e) = a.checked_add(l.size()) else { return core::ptr::null_mut() };
        if e > END {
            let pages = (e - END).div_ceil(65536).max(16);
            if wasm32::memory_grow(0, pages) == usize::MAX {
                return core::ptr::null_mut();
            }
            END += pages * 65536;
        }
        TOP = e;
        a as *mut u8
    }
    unsafe fn dealloc(&self, p: *mut u8, l: Layout) {
        // (the last one given back: its room is taken again)
        if p as usize + l.size() == TOP {
            TOP = p as usize;
        }
    }
    unsafe fn realloc(&self, p: *mut u8, l: Layout, size: usize) -> *mut u8 {
        // (the last one grows where it is)
        if p as usize + l.size() == TOP {
            let Some(e) = (p as usize).checked_add(size) else { return core::ptr::null_mut() };
            if e > END {
                let pages = (e - END).div_ceil(65536).max(16);
                if wasm32::memory_grow(0, pages) == usize::MAX {
                    return core::ptr::null_mut();
                }
                END += pages * 65536;
            }
            TOP = e;
            return p;
        }
        let q = self.alloc(Layout::from_size_align_unchecked(size, l.align()));
        if !q.is_null() {
            core::ptr::copy_nonoverlapping(p, q, l.size().min(size));
        }
        q
    }
}

#[global_allocator]
static A: Bump = Bump;

static mut INPUT: usize = 0;
static mut OUT: usize = 0;

/// Room for n units; where they go, or 0. Everything the last run held is let go.
#[no_mangle]
pub unsafe extern "C" fn prep(n: usize) -> usize {
    if BASE != 0 {
        TOP = BASE;
    }
    OUT = 0;
    let Some(bytes) = n.checked_mul(2) else { return 0 };
    let p = A.alloc(Layout::from_size_align_unchecked(bytes.max(2), 8));
    if p.is_null() {
        return 0;
    }
    INPUT = p as usize;
    INPUT
}

#[no_mangle]
pub unsafe extern "C" fn out() -> usize {
    OUT
}

/// JavaScript's /\s/: WhiteSpace and LineTerminator
fn ws_unit(c: u16) -> bool {
    matches!(c, 0x09..=0x0D | 0x20 | 0xA0 | 0x1680 | 0x2000..=0x200A | 0x2028 | 0x2029 | 0x202F | 0x205F | 0x3000 | 0xFEFF)
}
fn alpha(c: u16) -> bool {
    matches!(c, 0x41..=0x5A | 0x61..=0x7A)
}
fn alnum(c: u16) -> bool {
    alpha(c) || matches!(c, 0x30..=0x39)
}
fn lower(c: u16) -> u16 {
    if matches!(c, 0x41..=0x5A) { c + 32 } else { c }
}

const MONTHS: [&[u8]; 12] = [b"jan", b"feb", b"mar", b"apr", b"may", b"jun", b"jul", b"aug", b"sep", b"oct", b"nov", b"dec"];
const PROTO: i32 = 12; // String(Object.prototype)
const CTOR: i32 = 13; // String(Object)
/// A value past this many pieces is the JavaScript's to read (a macro that doubles itself)
const PIECE_LIMIT: usize = 1 << 22;

#[derive(Clone, Copy)]
struct Piece(i32, i32);

struct Macro {
    s: u32,
    e: u32,
    // its pieces in the pool; a month: (u32::MAX, k)
    off: u32,
    len: u32,
    next: u32,
}

const NB: usize = 1024;

struct P<'a> {
    src: &'a [u16],
    n: usize,
    i: usize,
    macros: Vec<Macro>,
    heads: [u32; NB],
    pool: Vec<Piece>,
    ctor_set: bool,
    over: bool,
}

fn hash(src: &[u16], s: usize, e: usize) -> usize {
    let mut h: u32 = 2166136261;
    for &c in &src[s..e] {
        h = (h ^ lower(c) as u32).wrapping_mul(16777619);
    }
    h as usize & (NB - 1)
}
fn is_name(src: &[u16], s: usize, e: usize, w: &[u8]) -> bool {
    e - s == w.len() && src[s..e].iter().zip(w).all(|(&c, &b)| lower(c) == b as u16)
}

impl<'a> P<'a> {
    fn at(&self, i: usize) -> u16 {
        if i < self.n { self.src[i] } else { 0xFFFF_u16 }
    }
    fn has(&self, i: usize) -> bool {
        i < self.n
    }
    fn ws(&mut self) {
        while self.i < self.n && ws_unit(self.src[self.i]) {
            self.i += 1;
        }
    }
    fn same(&self, a: usize, ae: usize, b: usize, be: usize) -> bool {
        ae - a == be - b && (0..ae - a).all(|k| lower(self.src[a + k]) == lower(self.src[b + k]))
    }
    fn find(&self, s: usize, e: usize) -> Option<&Macro> {
        let mut k = self.heads[hash(self.src, s, e)];
        while k != u32::MAX {
            let m = &self.macros[k as usize];
            let hit = if m.s == u32::MAX { is_name(self.src, s, e, MONTHS[m.e as usize]) } else { self.same(m.s as usize, m.e as usize, s, e) };
            if hit {
                return Some(m);
            }
            k = m.next;
        }
        None
    }
    fn define(&mut self, s: usize, e: usize, off: u32, len: u32) {
        if is_name(self.src, s, e, b"__proto__") {
            return;
        }
        if is_name(self.src, s, e, b"constructor") {
            self.ctor_set = true;
        }
        let h = hash(self.src, s, e);
        let next = self.heads[h];
        self.heads[h] = self.macros.len() as u32;
        self.macros.push(Macro { s: s as u32, e: e as u32, off, len, next });
    }
    fn piece(&mut self, out: &mut Vec<Piece>, p: Piece) {
        if out.len() >= PIECE_LIMIT {
            self.over = true;
            return;
        }
        out.push(p);
    }
    fn range(&mut self, out: &mut Vec<Piece>, s: usize, e: usize) {
        // (String.prototype.slice: both ends clamped to the length; empty when they cross)
        let s = s.min(self.n);
        let e = e.min(self.n);
        if s < e {
            self.piece(out, Piece(s as i32, e as i32));
        }
    }
    /// readValue: its pieces put in out
    fn value(&mut self, out: &mut Vec<Piece>) {
        let n = self.n;
        self.ws();
        loop {
            self.ws();
            let c = self.at(self.i);
            if self.has(self.i) && c == b'{' as u16 {
                let s = self.i;
                let mut depth: i64 = 0;
                while self.i < n {
                    let d = self.src[self.i];
                    if d == b'\\' as u16 {
                        self.i += 2;
                        continue;
                    }
                    if d == b'{' as u16 {
                        depth += 1;
                    } else if d == b'}' as u16 {
                        depth -= 1;
                        if depth == 0 {
                            self.i += 1;
                            break;
                        }
                    }
                    self.i += 1;
                }
                self.range(out, s + 1, self.i.wrapping_sub(1));
            } else if self.has(self.i) && c == b'"' as u16 {
                self.i += 1;
                let s = self.i;
                let mut depth: i64 = 0;
                while self.i < n {
                    let d = self.src[self.i];
                    if d == b'\\' as u16 {
                        self.i += 2;
                        continue;
                    }
                    if d == b'{' as u16 {
                        depth += 1;
                    } else if d == b'}' as u16 {
                        depth -= 1;
                    } else if d == b'"' as u16 && depth == 0 {
                        break;
                    }
                    self.i += 1;
                }
                self.range(out, s, self.i);
                self.i += 1;
            } else {
                // /^[A-Za-z0-9_.:+\/-]+/ on the next 200 units
                let s = self.i;
                let lim = n.min(s.saturating_add(200));
                let mut e = s;
                while e < lim && {
                    let d = self.src[e];
                    alnum(d) || matches!(d, 0x5F | 0x2E | 0x3A | 0x2B | 0x2F | 0x2D)
                } {
                    e += 1;
                }
                if e == s {
                    break;
                }
                self.i = e;
                if self.src[s..e].iter().all(|&d| matches!(d, 0x30..=0x39)) {
                    self.range(out, s, e);
                } else if let Some(m) = self.find(s, e) {
                    let (off, len) = (m.off, m.len);
                    if off == u32::MAX {
                        self.piece(out, Piece(-1 - len as i32, 0));
                    } else {
                        for k in off..off + len {
                            let p = self.pool[k as usize];
                            self.piece(out, p);
                        }
                    }
                } else if is_name(self.src, s, e, b"__proto__") {
                    self.piece(out, Piece(-1 - PROTO, 0));
                } else if is_name(self.src, s, e, b"constructor") && !self.ctor_set {
                    self.piece(out, Piece(-1 - CTOR, 0));
                } else {
                    self.range(out, s, e);
                }
            }
            self.ws();
            if self.has(self.i) && self.at(self.i) == b'#' as u16 {
                self.i += 1;
                continue;
            }
            break;
        }
    }
}

/// Reads the n units at prep's place; the count of numbers at out(), or -1.
#[no_mangle]
pub unsafe extern "C" fn run(n: usize) -> i32 {
    if INPUT == 0 {
        return -1;
    }
    let src = core::slice::from_raw_parts(INPUT as *const u16, n);
    let mut out: Vec<i32> = Vec::with_capacity(n / 4 + 64);
    let mut p = P { src, n, i: 0, macros: Vec::new(), heads: [u32::MAX; NB], pool: Vec::new(), ctor_set: false, over: false };
    // the months, as the JavaScript's strings start: constants 0 to 11, under names of no text
    for (k, w) in MONTHS.iter().enumerate() {
        let mut h: u32 = 2166136261;
        for &b in w.iter() {
            h = (h ^ b as u32).wrapping_mul(16777619);
        }
        let h = h as usize & (NB - 1);
        let next = p.heads[h];
        p.heads[h] = p.macros.len() as u32;
        // (s, e: where the name would be; a month's name is matched by its letters below)
        p.macros.push(Macro { s: u32::MAX, e: k as u32, off: u32::MAX, len: k as u32, next });
    }
    let mut vals: Vec<Piece> = Vec::new();
    let mut fields: Vec<(u32, u32, u32, u32)> = Vec::new();
    while p.i < n {
        let Some(at) = src[p.i..].iter().position(|&c| c == b'@' as u16).map(|k| k + p.i) else { break };
        p.i = at + 1;
        // /^([A-Za-z]+)\s*([{(])/ on the next 40 units
        let ts = p.i;
        let lim = n.min(ts + 40);
        let mut k = ts;
        while k < lim && alpha(src[k]) {
            k += 1;
        }
        let te = k;
        if te == ts {
            continue;
        }
        while k < lim && ws_unit(src[k]) {
            k += 1;
        }
        if !(k < lim && (src[k] == b'{' as u16 || src[k] == b'(' as u16)) {
            continue;
        }
        let op = src[k];
        p.i = k + 1;
        let close = if op == b'{' as u16 { b'}' as u16 } else { b')' as u16 };
        if is_name(src, ts, te, b"comment") || is_name(src, ts, te, b"preamble") {
            let mut depth: i64 = 1;
            while p.i < n && depth > 0 {
                let c = src[p.i];
                if c == b'\\' as u16 {
                    p.i += 2;
                    continue;
                }
                if c == op {
                    depth += 1;
                } else if c == close {
                    depth -= 1;
                }
                p.i += 1;
            }
            continue;
        }
        if is_name(src, ts, te, b"string") {
            p.ws();
            // /^[A-Za-z0-9_:-]+/ on the next 100 units
            let ks = p.i;
            let lim = n.min(ks + 100);
            let mut ke = ks;
            while ke < lim && (alnum(src[ke]) || matches!(src[ke], 0x5F | 0x3A | 0x2D)) {
                ke += 1;
            }
            if ke == ks {
                continue;
            }
            p.i = ke;
            p.ws();
            if p.has(p.i) && src[p.i] == b'=' as u16 {
                p.i += 1;
            }
            let mut v: Vec<Piece> = Vec::new();
            p.value(&mut v);
            if p.over {
                return -1;
            }
            let off = p.pool.len();
            if off + v.len() > PIECE_LIMIT * 4 {
                return -1;
            }
            p.pool.extend_from_slice(&v);
            p.define(ks, ke, off as u32, v.len() as u32);
            p.ws();
            if p.has(p.i) && src[p.i] == close {
                p.i += 1;
            }
            continue;
        }
        p.ws();
        // /^[^,\s}]+/ on the next 300 units
        let ks = p.i;
        let lim = n.min(ks + 300);
        let mut ke = ks;
        while ke < lim && !(src[ke] == b',' as u16 || src[ke] == b'}' as u16 || ws_unit(src[ke])) {
            ke += 1;
        }
        if ke == ks {
            continue;
        }
        p.i = ke;
        vals.clear();
        fields.clear();
        loop {
            p.ws();
            if p.has(p.i) && src[p.i] == b',' as u16 {
                p.i += 1;
                p.ws();
            }
            if p.i >= n || src[p.i] == close {
                p.i += 1;
                break;
            }
            // /^([A-Za-z0-9_:+-]+)\s*=/ on the next 100 units
            let fs = p.i;
            let lim = n.min(fs + 100);
            let mut fe = fs;
            while fe < lim && (alnum(src[fe]) || matches!(src[fe], 0x5F | 0x3A | 0x2B | 0x2D)) {
                fe += 1;
            }
            let mut q = fe;
            while q < lim && ws_unit(src[q]) {
                q += 1;
            }
            if fe == fs || !(q < lim && src[q] == b'=' as u16) {
                while p.i < n && src[p.i] != b',' as u16 && src[p.i] != close {
                    p.i += 1;
                }
                continue;
            }
            p.i = q + 1;
            let v0 = vals.len();
            p.value(&mut vals);
            if p.over {
                return -1;
            }
            fields.push((fs as u32, fe as u32, v0 as u32, (vals.len() - v0) as u32));
        }
        out.extend_from_slice(&[at as i32, p.i as i32, ks as i32, ke as i32, ts as i32, te as i32, fields.len() as i32]);
        for &(fs, fe, v0, vn) in fields.iter() {
            out.extend_from_slice(&[fs as i32, fe as i32, vn as i32]);
            for k in v0..v0 + vn {
                let pc = vals[k as usize];
                out.push(pc.0);
                out.push(pc.1);
            }
        }
    }
    OUT = out.as_ptr() as usize;
    let c = out.len() as i32;
    core::mem::forget(out);
    c
}
