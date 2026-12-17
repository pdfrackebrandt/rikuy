//! The model's text runs (RUST-PLAN B3): a text node's characters as the page shows them, each
//! with its source range, and the words of a run as src/model.js countWords counts them. The
//! same answers as src/model.js textRun and countWords's pattern; the JavaScript stays the
//! fallback and the reference (test/runs.test.mjs).
//!
//! A source is put once into one of a few slots (a file's text, as the builder reads it), and a
//! text node is asked by its offsets: (slot, start, end, German). The answer is two buffers, the
//! characters (UTF-16) and the source range of each, two 32-bit numbers per code unit, which the
//! JavaScript appends to the segment it is building.
//!
//! The word classes (\p{L}, \p{N}, \p{M}) are a table generated from node (dev/unitables.mjs into
//! unitables.rs), so one Unicode version is pinned in every browser; test/runs.test.mjs makes it
//! again and compares.
//!
//! RUST-PLAN B10a: a slot keeps its source, and the next version of it (a keystroke, a paste, an
//! undo) comes as a splice (src_splice), so only what the edit put in crosses; and the script
//! count of src/scripts.js textLang (the letters of a document's prose, and how many of them are
//! Chinese, kana, Hangul, Arabic and Hebrew) over the text put at words_in (scripts).
//!
//! No allocator: regions taken with memory.grow. A buffer that has to grow takes a region at
//! least twice its old one; the old one is not used again (at most as much again as the largest).

#![no_std]

use core::arch::wasm32;

mod unitables;
use unitables::RUNS;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    wasm32::unreachable()
}

#[derive(Clone, Copy)]
struct Buf {
    ptr: *mut u8,
    /// bytes
    cap: usize,
    /// elements put (code units for a text)
    len: usize,
}

const EMPTY: Buf = Buf { ptr: core::ptr::null_mut(), cap: 0, len: 0 };

const SLOTS: usize = 4;
static mut SRC: [Buf; SLOTS] = [EMPTY; SLOTS];
static mut OUT_T: Buf = EMPTY;
static mut OUT_M: Buf = EMPTY;
static mut WORDS: Buf = EMPTY;

/// A region of at least n bytes, or null when the module cannot grow.
unsafe fn take(n: usize) -> (*mut u8, usize) {
    let pages = n.saturating_add(8).div_ceil(65536).max(1);
    let prev = wasm32::memory_grow(0, pages);
    if prev == usize::MAX {
        return (core::ptr::null_mut(), 0);
    }
    ((prev * 65536) as *mut u8, pages * 65536)
}

/// Room for n bytes in b (what it held is not kept). False when the module cannot grow.
unsafe fn ensure(b: *mut Buf, n: usize) -> bool {
    if n <= (*b).cap && !(*b).ptr.is_null() {
        return true;
    }
    let (p, c) = take(n.max((*b).cap.saturating_mul(2)).max(1));
    if p.is_null() {
        return false;
    }
    (*b).ptr = p;
    (*b).cap = c;
    (*b).len = 0;
    true
}

/// Room for n bytes in b, its first keep bytes kept. False when the module cannot grow (b is then as
/// it was).
unsafe fn ensure_keep(b: *mut Buf, n: usize, keep: usize) -> bool {
    if n <= (*b).cap && !(*b).ptr.is_null() {
        return true;
    }
    let (p, c) = take(n.max((*b).cap.saturating_mul(2)).max(1));
    if p.is_null() {
        return false;
    }
    if keep > 0 && !(*b).ptr.is_null() {
        core::ptr::copy_nonoverlapping((*b).ptr, p, keep.min((*b).cap));
    }
    (*b).ptr = p;
    (*b).cap = c;
    true
}

/// Room for a source of n code units in a slot, and for the answers about it. The address to
/// write the text at, or 0 (the JavaScript then runs).
#[no_mangle]
pub unsafe extern "C" fn src_in(slot: u32, n: u32) -> u32 {
    let (slot, n) = (slot as usize, n as usize);
    if slot >= SLOTS || n > 0x0FFF_FFFF {
        return 0;
    }
    let b = core::ptr::addr_of_mut!(SRC[slot]);
    (*b).len = 0;
    // (a text node's characters are never more than its code units)
    if !ensure(b, 2 * n) || !ensure(core::ptr::addr_of_mut!(OUT_T), 2 * n) || !ensure(core::ptr::addr_of_mut!(OUT_M), 8 * n) {
        return 0;
    }
    (*b).len = n;
    (*b).ptr as u32
}

/// An edit of the slot's source (B10a): del units from start taken out, and room for ins units
/// there, the units after them moved along. The address to write the ins units at, or 0 when the
/// edit is no edit of the source or the module cannot grow (the slot is then empty, and the
/// JavaScript puts the source whole).
#[no_mangle]
pub unsafe extern "C" fn src_splice(slot: u32, start: u32, del: u32, ins: u32) -> u32 {
    let (slot, start, del, ins) = (slot as usize, start as usize, del as usize, ins as usize);
    if slot >= SLOTS {
        return 0;
    }
    let b = core::ptr::addr_of_mut!(SRC[slot]);
    let len = (*b).len;
    if (*b).ptr.is_null() || start > len || del > len - start || ins > 0x0FFF_FFFF {
        (*b).len = 0;
        return 0;
    }
    let now = len - del + ins;
    if now > 0x0FFF_FFFF || !ensure_keep(b, 2 * now, 2 * len) || !ensure(core::ptr::addr_of_mut!(OUT_T), 2 * now) || !ensure(core::ptr::addr_of_mut!(OUT_M), 8 * now) {
        (*b).len = 0;
        return 0;
    }
    let p = (*b).ptr as *mut u16;
    let tail = len - start - del;
    if ins != del && tail > 0 {
        core::ptr::copy(p.add(start + del), p.add(start + ins), tail);
    }
    (*b).len = now;
    p.add(start) as u32
}

#[no_mangle]
pub unsafe extern "C" fn out_t() -> u32 {
    OUT_T.ptr as u32
}

#[no_mangle]
pub unsafe extern "C" fn out_m() -> u32 {
    OUT_M.ptr as u32
}

struct Out<'a> {
    t: &'a mut [u16],
    m: &'a mut [i32],
    w: usize,
}

impl Out<'_> {
    #[inline]
    fn ch(&mut self, c: u16, s: usize, e: usize) {
        // (never past the end: the room is the node's length, and each character takes a unit)
        if self.w < self.t.len() {
            self.t[self.w] = c;
            self.m[2 * self.w] = s as i32;
            self.m[2 * self.w + 1] = e as i32;
        }
        self.w += 1;
    }
}

#[inline]
fn ws(c: u16) -> bool {
    c == 0x20 || c == 0x09 || c == 0x0A || c == 0x0D
}

/// German shorthands after a double quote: the character, 0 for nothing, or none.
fn umlaut(d: u16) -> Option<u16> {
    Some(match d {
        0x61 => 0xE4,   // a
        0x6F => 0xF6,   // o
        0x75 => 0xFC,   // u
        0x41 => 0xC4,   // A
        0x4F => 0xD6,   // O
        0x55 => 0xDC,   // U
        0x73 => 0xDF,   // s
        0x60 => 0x201E, // grave accent: the low opening quote
        0x27 => 0x201C, // apostrophe: the high closing quote
        0x2D => 0,      // - a hyphenation point
        0x3D => 0x2D,   // = a hyphen
        0x7C => 0,      // | a ligature break
        _ => return None,
    })
}

/// src/model.js textRun: the characters of [s, e) of src, each with its source range.
fn run(src: &[u16], s: usize, e: usize, de: bool, o: &mut Out) {
    let at = |i: usize| -> u16 { if i < src.len() { src[i] } else { 0xFFFF } };
    let mut k = s;
    while k < e {
        let c = src[k];
        if ws(c) {
            let mut j = k;
            while j < e && ws(src[j]) {
                j += 1;
            }
            o.ch(0x20, k, j);
            k = j;
            continue;
        }
        if c == 0x2D && k + 1 < e && at(k + 1) == 0x2D {
            if k + 2 < e && at(k + 2) == 0x2D {
                o.ch(0x2014, k, k + 3);
                k += 3;
            } else {
                o.ch(0x2013, k, k + 2);
                k += 2;
            }
            continue;
        }
        if c == 0x60 {
            if k + 1 < e && at(k + 1) == 0x60 { o.ch(0x201C, k, k + 2); k += 2; } else { o.ch(0x2018, k, k + 1); k += 1; }
            continue;
        }
        if c == 0x27 {
            if k + 1 < e && at(k + 1) == 0x27 { o.ch(0x201D, k, k + 2); k += 2; } else { o.ch(0x2019, k, k + 1); k += 1; }
            continue;
        }
        if (c == 0x3F || c == 0x21) && k + 1 < e && at(k + 1) == 0x60 {
            o.ch(if c == 0x3F { 0xBF } else { 0xA1 }, k, k + 2);
            k += 2;
            continue;
        }
        if c == 0x22 {
            if de && k + 1 < e {
                if let Some(u) = umlaut(at(k + 1)) {
                    if u != 0 {
                        o.ch(u, k, k + 2);
                    }
                    k += 2;
                    continue;
                }
            }
            o.ch(0x201D, k, k + 1);
            k += 1;
            continue;
        }
        if (0xD800..0xDC00).contains(&c) && k + 1 < e {
            o.ch(c, k, k + 2);
            o.ch(at(k + 1), k, k + 2);
            k += 2;
            continue;
        }
        o.ch(c, k, k + 1);
        k += 1;
    }
}

/// The characters of [s, e) of the slot's source: how many (the units at out_t, their ranges at
/// out_m), or -1 when the offsets are not the source's (the JavaScript then runs).
#[no_mangle]
pub unsafe extern "C" fn text_run(slot: u32, s: u32, e: u32, de: u32) -> i32 {
    let (slot, s, e) = (slot as usize, s as usize, e as usize);
    if slot >= SLOTS {
        return -1;
    }
    let b = SRC[slot];
    if e > b.len || b.ptr.is_null() && b.len > 0 {
        return -1;
    }
    if s >= e {
        return 0;
    }
    let src = core::slice::from_raw_parts(b.ptr as *const u16, b.len);
    let n = e - s;
    let mut o = Out {
        t: core::slice::from_raw_parts_mut(OUT_T.ptr as *mut u16, n),
        m: core::slice::from_raw_parts_mut(OUT_M.ptr as *mut i32, 2 * n),
        w: 0,
    };
    run(src, s, e, de != 0, &mut o);
    if o.w > n {
        return -1;
    }
    o.w as i32
}

/// Room for a text of n code units whose words are counted; its address, or 0.
#[no_mangle]
pub unsafe extern "C" fn words_in(n: u32) -> u32 {
    let n = n as usize;
    if n > 0x0FFF_FFFF || !ensure(core::ptr::addr_of_mut!(WORDS), 2 * n) {
        return 0;
    }
    WORDS.len = n;
    WORDS.ptr as u32
}

/// 1 for \p{L}, 3 for \p{N}, 2 for \p{M}, 0 for the rest (the table: runs of start << 2 | class).
fn class(cp: u32) -> u32 {
    if cp < 0x80 {
        return if (0x30..=0x39).contains(&cp) { 3 } else if (0x41..=0x5A).contains(&cp) || (0x61..=0x7A).contains(&cp) { 1 } else { 0 };
    }
    // the last run that starts at or before cp
    let (mut lo, mut hi) = (0usize, RUNS.len());
    while hi - lo > 1 {
        let mid = (lo + hi) / 2;
        if RUNS[mid] >> 2 <= cp { lo = mid; } else { hi = mid; }
    }
    RUNS[lo] & 3
}

/// countWords's pattern, /[\p{L}\p{N}][\p{L}\p{N}\p{M}\u200C\u200D'’-]*/gu: how many matches in
/// the text put at words_in. A lone surrogate is a code point of no class, as in the pattern.
fn count(t: &[u16]) -> u32 {
    let mut n = 0u32;
    let mut inw = false;
    let mut k = 0;
    while k < t.len() {
        let mut cp = t[k] as u32;
        k += 1;
        if (0xD800..0xDC00).contains(&cp) && k < t.len() && (0xDC00..0xE000).contains(&(t[k] as u32)) {
            cp = 0x10000 + ((cp - 0xD800) << 10) + (t[k] as u32 - 0xDC00);
            k += 1;
        }
        let c = class(cp);
        if inw && (c != 0 || cp == 0x200C || cp == 0x200D || cp == 0x27 || cp == 0x2019 || cp == 0x2D) {
            continue;
        }
        inw = c & 1 == 1;
        if inw {
            n += 1;
        }
    }
    n
}

#[no_mangle]
pub unsafe extern "C" fn words() -> i32 {
    if WORDS.ptr.is_null() && WORDS.len > 0 {
        return -1;
    }
    let t = if WORDS.len == 0 { &[][..] } else { core::slice::from_raw_parts(WORDS.ptr as *const u16, WORDS.len) };
    count(t) as i32
}

/// src/scripts.js textLang's count over the text put at words_in, code point by code point as
/// its for..of goes: the letters (\p{L}), and of them kana, Hangul, Han, Arabic and Hebrew, tested
/// in that order as its patterns are (each of them a set of BMP ranges: an astral letter, whose
/// two units neither pattern takes, is a letter of none).
static mut COUNTS: [i32; 6] = [0; 6];

#[inline]
fn within(cp: u32, r: &[(u32, u32)]) -> bool {
    r.iter().any(|&(a, b)| cp >= a && cp <= b)
}

const KANA: [(u32, u32); 3] = [(0x3040, 0x30FF), (0x31F0, 0x31FF), (0xFF66, 0xFF9F)];
const HANGUL: [(u32, u32); 3] = [(0x1100, 0x11FF), (0x3130, 0x318F), (0xAC00, 0xD7AF)];
const HAN: [(u32, u32); 6] = [(0x2E80, 0x2FDF), (0x3005, 0x3007), (0x3021, 0x3029), (0x3400, 0x4DBF), (0x4E00, 0x9FFF), (0xF900, 0xFAFF)];
const ARABIC: [(u32, u32); 5] = [(0x0600, 0x06FF), (0x0750, 0x077F), (0x08A0, 0x08FF), (0xFB50, 0xFDFF), (0xFE70, 0xFEFF)];
const HEBREW: [(u32, u32); 2] = [(0x0590, 0x05FF), (0xFB1D, 0xFB4F)];

/// The address of six 32-bit numbers (letters, Han, kana, Hangul, Arabic, Hebrew), or 0.
#[no_mangle]
pub unsafe extern "C" fn scripts() -> u32 {
    if WORDS.ptr.is_null() && WORDS.len > 0 {
        return 0;
    }
    let t = if WORDS.len == 0 { &[][..] } else { core::slice::from_raw_parts(WORDS.ptr as *const u16, WORDS.len) };
    let (mut letters, mut han, mut kana, mut hangul, mut arabic, mut hebrew) = (0i32, 0i32, 0i32, 0i32, 0i32, 0i32);
    let mut k = 0;
    while k < t.len() {
        let mut cp = t[k] as u32;
        k += 1;
        if (0xD800..0xDC00).contains(&cp) && k < t.len() && (0xDC00..0xE000).contains(&(t[k] as u32)) {
            cp = 0x10000 + ((cp - 0xD800) << 10) + (t[k] as u32 - 0xDC00);
            k += 1;
        }
        if class(cp) != 1 {
            continue;
        }
        letters += 1;
        if cp > 0xFFFF {
            continue;
        }
        if within(cp, &KANA) {
            kana += 1;
        } else if within(cp, &HANGUL) {
            hangul += 1;
        } else if within(cp, &HAN) {
            han += 1;
        } else if within(cp, &ARABIC) {
            arabic += 1;
        } else if within(cp, &HEBREW) {
            hebrew += 1;
        }
    }
    let c = core::ptr::addr_of_mut!(COUNTS);
    *c = [letters, han, kana, hangul, arabic, hebrew];
    c as u32
}
