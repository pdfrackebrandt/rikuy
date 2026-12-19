//! Small pure functions in Rust (RUST-PLAN B8):
//! - src/problems.js: scrub + single-pass scanner + O(log L) line index (findProblems, missingFigures)
//! - src/tex.js: parseTeXLog
//! - src/spell/words.js: wordsIn
//! - src/scripts.js: scriptsIn
//!
//! All inputs cross as UTF-16 code units (same indexing as JavaScript strings).
//! The allocator is a bump: one region from memory.grow, reclaimed on every prep().

#![no_std]

extern crate alloc;

use alloc::vec::Vec;
use core::alloc::{GlobalAlloc, Layout};
use core::arch::wasm32;

#[path = "../../runs/src/unitables.rs"]
mod unitables;

mod problems;
mod scripts;
mod texlog;
mod words;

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
        let Some(e) = a.checked_add(l.size()) else {
            return core::ptr::null_mut();
        };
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
        if p as usize + l.size() == TOP {
            TOP = p as usize;
        }
    }
    unsafe fn realloc(&self, p: *mut u8, l: Layout, size: usize) -> *mut u8 {
        if p as usize + l.size() == TOP {
            let Some(e) = (p as usize).checked_add(size) else {
                return core::ptr::null_mut();
            };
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
static mut OUT_PTR: usize = 0;
static mut STR_PTR: usize = 0;
static mut STR_LEN: usize = 0;

// Shared Unicode class lookup from rust/runs/src/unitables.rs:
// 1 = \p{L}, 2 = \p{M}, 3 = \p{N}, 0 = other.
#[inline]
pub(crate) fn uni_class(cp: u32) -> u8 {
    if cp < 128 {
        return match cp as u8 {
            b'A'..=b'Z' | b'a'..=b'z' => 1,
            b'0'..=b'9' => 3,
            _ => 0,
        };
    }
    let runs = &unitables::RUNS;
    let mut lo = 0usize;
    let mut hi = runs.len();
    let key = (cp << 2) | 3;
    while lo < hi {
        let mid = (lo + hi) >> 1;
        if runs[mid] <= key {
            lo = mid + 1;
        } else {
            hi = mid;
        }
    }
    if lo == 0 {
        0
    } else {
        (runs[lo - 1] & 3) as u8
    }
}

// JavaScript /\s/ over UTF-16 code units.
#[inline]
pub(crate) fn is_js_ws(c: u16) -> bool {
    if c <= 0x20 {
        return c == 0x20 || (c >= 0x09 && c <= 0x0D);
    }
    if c < 0xA0 {
        return false;
    }
    matches!(
        c,
        0x00A0
            | 0x1680
            | 0x2000..=0x200A
            | 0x2028
            | 0x2029
            | 0x202F
            | 0x205F
            | 0x3000
            | 0xFEFF
    )
}

#[inline]
pub(crate) fn is_line_term(c: u16) -> bool {
    c == 0x0A || c == 0x0D || c == 0x2028 || c == 0x2029
}

#[inline]
pub(crate) fn is_ascii_alpha(c: u16) -> bool {
    (c >= b'A' as u16 && c <= b'Z' as u16) || (c >= b'a' as u16 && c <= b'z' as u16)
}

#[inline]
pub(crate) fn is_ascii_digit(c: u16) -> bool {
    c >= b'0' as u16 && c <= b'9' as u16
}

#[inline]
pub(crate) fn is_ascii_alnum(c: u16) -> bool {
    is_ascii_alpha(c) || is_ascii_digit(c)
}

#[inline]
pub(crate) fn is_word_char(c: u16) -> bool {
    is_ascii_alnum(c) || c == b'_' as u16
}

#[inline]
pub(crate) fn decode_cp(s: &[u16], i: usize) -> (u32, usize) {
    let u = s[i];
    if (0xD800..=0xDBFF).contains(&u) && i + 1 < s.len() {
        let v = s[i + 1];
        if (0xDC00..=0xDFFF).contains(&v) {
            let cp = 0x10000 + (((u as u32 - 0xD800) << 10) | (v as u32 - 0xDC00));
            return (cp, 2);
        }
    }
    (u as u32, 1)
}

#[no_mangle]
pub extern "C" fn prep(n: usize) -> usize {
    unsafe {
        if BASE == 0 {
            BASE = wasm32::memory_size(0) * 65536;
            END = BASE;
        }
        TOP = BASE;
        OUT_PTR = 0;
        STR_PTR = 0;
        STR_LEN = 0;
        let bytes = match n.checked_mul(2) {
            Some(b) => b,
            None => return 0,
        };
        let p = A.alloc(Layout::from_size_align_unchecked(bytes.max(2), 2));
        if p.is_null() {
            INPUT = 0;
            return 0;
        }
        INPUT = p as usize;
        INPUT
    }
}

#[no_mangle]
pub extern "C" fn out() -> usize {
    unsafe { OUT_PTR }
}

#[no_mangle]
pub extern "C" fn str_out() -> usize {
    unsafe { STR_PTR }
}

#[no_mangle]
pub extern "C" fn str_len() -> usize {
    unsafe { STR_LEN }
}

unsafe fn set_out_i32(mut v: Vec<i32>) -> i32 {
    let len = v.len();
    if len > i32::MAX as usize {
        return -1;
    }
    OUT_PTR = v.as_mut_ptr() as usize;
    core::mem::forget(v);
    len as i32
}

unsafe fn set_str_u16(mut v: Vec<u16>) {
    STR_LEN = v.len();
    STR_PTR = v.as_mut_ptr() as usize;
    core::mem::forget(v);
}

#[no_mangle]
pub extern "C" fn scan_problems(n: usize) -> i32 {
    unsafe {
        if INPUT == 0 {
            return -1;
        }
        let s = core::slice::from_raw_parts(INPUT as *const u16, n);
        let out = problems::run(s);
        set_out_i32(out)
    }
}

#[no_mangle]
pub extern "C" fn parse_tex_log(n: usize) -> i32 {
    unsafe {
        if INPUT == 0 {
            return -1;
        }
        let s = core::slice::from_raw_parts(INPUT as *const u16, n);
        let (out, strs) = texlog::run(s);
        set_str_u16(strs);
        set_out_i32(out)
    }
}

#[no_mangle]
pub extern "C" fn scan_words(n: usize) -> i32 {
    unsafe {
        if INPUT == 0 {
            return -1;
        }
        let s = core::slice::from_raw_parts(INPUT as *const u16, n);
        let out = words::run(s);
        set_out_i32(out)
    }
}

#[no_mangle]
pub extern "C" fn count_scripts(n: usize) -> i32 {
    unsafe {
        if INPUT == 0 {
            return -1;
        }
        let s = core::slice::from_raw_parts(INPUT as *const u16, n);
        let out = scripts::run(s);
        set_out_i32(out)
    }
}
