//! Pure preamble and source readers in Rust (RUST-PLAN B9 Phase 1):
//! - src/preamble.js: packages, parseKV, docClass, lastCall, defines
//! - src/pagesrc.js:  geometryPlaces (and geometryKeys)
//! - src/looks.js:    titleLines, readFormat (and readHeadLooks)
//! - src/styles.js:   thmMakersIn
//! - src/lists.js:    listSetup
//! - src/refsrc.js:   cmdCalls (accelerates refsSetup, bibSetup, bodyCalls, etc.)
//!
//! All inputs cross as UTF-16 code units (same indexing as JavaScript strings).
//! The allocator is a bump: one region from memory.grow, reclaimed on every prep().

#![no_std]

extern crate alloc;

use alloc::vec::Vec;
use core::alloc::{GlobalAlloc, Layout};
use core::arch::wasm32;

mod lists;
mod looks;
mod pagesrc;
mod preamble;
mod refsrc;
mod styles;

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
static mut WORK_BASE: usize = 0;
static mut AUX: usize = 0;
static mut OUT_PTR: usize = 0;
static mut STR_PTR: usize = 0;
static mut STR_LEN: usize = 0;

pub(crate) const MAX_PRE: usize = 200_000;
pub(crate) const GROUP_LIMIT: usize = 4_000;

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
pub(crate) fn is_cmd_letter(c: u16) -> bool {
    is_ascii_alpha(c) || c == b'@' as u16
}

#[inline]
pub(crate) fn starts_with_ascii(s: &[u16], pos: usize, pat: &[u8]) -> bool {
    if pos + pat.len() > s.len() {
        return false;
    }
    let mut i = 0;
    while i < pat.len() {
        if s[pos + i] != pat[i] as u16 {
            return false;
        }
        i += 1;
    }
    true
}

#[inline]
pub(crate) fn eq_ascii(s: &[u16], pat: &[u8]) -> bool {
    if s.len() != pat.len() {
        return false;
    }
    let mut i = 0;
    while i < pat.len() {
        if s[i] != pat[i] as u16 {
            return false;
        }
        i += 1;
    }
    true
}

#[inline]
pub(crate) fn trim_bounds(s: &[u16], mut a: usize, mut b: usize) -> (usize, usize) {
    while a < b && is_js_ws(s[a]) {
        a += 1;
    }
    while b > a && is_js_ws(s[b - 1]) {
        b -= 1;
    }
    (a, b)
}

#[inline]
pub(crate) fn skip_ws_one_nl(t: &[u16], mut i: usize) -> usize {
    let mut nl = 0usize;
    while i < t.len() && is_js_ws(t[i]) {
        if t[i] == b'\n' as u16 {
            nl += 1;
            if nl > 1 {
                break;
            }
        }
        i += 1;
    }
    i
}

#[inline]
pub(crate) fn push_str(pool: &mut Vec<u16>, s: &[u16]) -> (i32, i32) {
    let start = pool.len() as i32;
    pool.extend_from_slice(s);
    (start, pool.len() as i32)
}

// Blank comments (% to \n) in t[..n], preserving UTF-16 offsets (exact parity with src/scan.js).
pub(crate) fn blank_comments(t: &[u16]) -> Vec<u16> {
    let n = t.len();
    let mut out = Vec::with_capacity(n);
    let mut i = 0usize;
    while i < n {
        let c = t[i];
        if c == b'\\' as u16 {
            out.push(c);
            if i + 1 < n {
                out.push(t[i + 1]);
            }
            i += 2;
        } else if c == b'%' as u16 {
            while i < n && t[i] != b'\n' as u16 {
                out.push(b' ' as u16);
                i += 1;
            }
        } else {
            out.push(c);
            i += 1;
        }
    }
    out
}

// First \begin\s*{document} in the first 200,000 chars (comments blanked), or -1.
pub(crate) fn preamble_end(src: &[u16]) -> i32 {
    let n = src.len().min(MAX_PRE);
    let pre = blank_comments(&src[..n]);
    let mut i = 0usize;
    while i + 6 <= pre.len() {
        if pre[i] == b'\\' as u16 && starts_with_ascii(&pre, i + 1, b"begin") {
            let mut j = i + 6;
            while j < pre.len() && is_js_ws(pre[j]) {
                j += 1;
            }
            if starts_with_ascii(&pre, j, b"{document}") {
                return i as i32;
            }
            i += 6;
        } else {
            i += 1;
        }
    }
    -1
}

// Balanced group at i ({...} or [...]), returning end index (after closing delim) or -1.
// bracket_skips_brace: true for preamble.js groupEnd, false for looks.js group / styles.js grp.
pub(crate) fn group_end(t: &[u16], i: usize, limit: usize, bracket_skips_brace: bool) -> i32 {
    if i >= t.len() {
        return -1;
    }
    let open = t[i];
    let close = if open == b'[' as u16 {
        b']' as u16
    } else {
        b'}' as u16
    };
    let mut d = 0i32;
    let z = t.len().min(i.saturating_add(limit));
    let mut k = i;
    while k < z {
        let c = t[k];
        if c == b'\\' as u16 {
            k += 2;
            continue;
        }
        if bracket_skips_brace && open == b'[' as u16 && c == b'{' as u16 {
            let e = group_end(t, k, limit, true);
            if e < 0 {
                return -1;
            }
            k = e as usize;
            continue;
        }
        if c == open {
            d += 1;
        } else if c == close {
            d -= 1;
            if d == 0 {
                return (k + 1) as i32;
            }
        }
        k += 1;
    }
    -1
}

#[inline]
pub(crate) fn last_nl_before(t: &[u16], pos: usize) -> usize {
    if pos == 0 {
        return 0;
    }
    let mut k = pos;
    while k > 0 {
        k -= 1;
        if t[k] == b'\n' as u16 {
            return k + 1;
        }
    }
    0
}

#[inline]
pub(crate) fn next_nl_from(t: &[u16], mut pos: usize) -> i32 {
    while pos < t.len() {
        if t[pos] == b'\n' as u16 {
            return pos as i32;
        }
        pos += 1;
    }
    -1
}

#[inline]
pub(crate) fn resolve_pre_slice(src: &[u16], end_arg: i32) -> (i32, usize) {
    let end = if end_arg < -1 {
        preamble_end(src)
    } else {
        end_arg
    };
    let slice_len = if end < 0 {
        src.len().min(MAX_PRE)
    } else {
        src.len().min(end as usize)
    };
    (end, slice_len)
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
        AUX = 0;
        let bytes = match n.checked_mul(2) {
            Some(b) => b,
            None => return 0,
        };
        let p = A.alloc(Layout::from_size_align_unchecked(bytes.max(2), 2));
        if p.is_null() {
            return 0;
        }
        INPUT = p as usize;
        WORK_BASE = TOP;
        INPUT
    }
}

#[no_mangle]
pub extern "C" fn reuse() -> usize {
    unsafe {
        TOP = WORK_BASE;
        OUT_PTR = 0;
        STR_PTR = 0;
        STR_LEN = 0;
        AUX = 0;
        INPUT
    }
}

#[no_mangle]
pub extern "C" fn prep_aux(n: usize) -> usize {
    unsafe {
        let bytes = match n.checked_mul(2) {
            Some(b) => b,
            None => return 0,
        };
        let p = A.alloc(Layout::from_size_align_unchecked(bytes.max(2), 2));
        if p.is_null() {
            return 0;
        }
        AUX = p as usize;
        AUX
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

#[inline]
unsafe fn input_slice(n: usize) -> &'static [u16] {
    core::slice::from_raw_parts(INPUT as *const u16, n)
}

#[inline]
unsafe fn aux_slice(n: usize) -> &'static [u16] {
    core::slice::from_raw_parts(AUX as *const u16, n)
}

#[inline]
unsafe fn publish(out_vec: Vec<i32>, str_vec: Vec<u16>) -> i32 {
    let c = out_vec.len() as i32;
    OUT_PTR = out_vec.as_ptr() as usize;
    STR_PTR = str_vec.as_ptr() as usize;
    STR_LEN = str_vec.len();
    core::mem::forget(out_vec);
    core::mem::forget(str_vec);
    c
}

#[no_mangle]
pub extern "C" fn scan_packages(n: usize, end: i32) -> i32 {
    unsafe {
        let src = input_slice(n);
        let (o, s) = preamble::scan_packages(src, end);
        publish(o, s)
    }
}

#[no_mangle]
pub extern "C" fn scan_kv(n: usize, base_offset: i32) -> i32 {
    unsafe {
        let slice = input_slice(n);
        let mut o = Vec::new();
        let mut s = Vec::new();
        preamble::parse_kv_into(slice, base_offset, &mut o, &mut s);
        publish(o, s)
    }
}

#[no_mangle]
pub extern "C" fn scan_doc_class(n: usize) -> i32 {
    unsafe {
        let src = input_slice(n);
        let (o, s) = preamble::scan_doc_class(src);
        publish(o, s)
    }
}

#[no_mangle]
pub extern "C" fn scan_last_call(n: usize, cmd_len: usize, end: i32) -> i32 {
    unsafe {
        let src = input_slice(n);
        let cmd = aux_slice(cmd_len);
        let o = preamble::scan_last_call(src, cmd, end);
        publish(o, Vec::new())
    }
}

#[no_mangle]
pub extern "C" fn scan_defines(n: usize, name_len: usize, kind: i32, end: i32) -> i32 {
    unsafe {
        let src = input_slice(n);
        let name = aux_slice(name_len);
        if preamble::scan_defines(src, name, kind, end) {
            1
        } else {
            0
        }
    }
}

#[no_mangle]
pub extern "C" fn scan_geometry_places(n: usize, end: i32) -> i32 {
    unsafe {
        let src = input_slice(n);
        let (o, s) = pagesrc::scan_geometry_places(src, end);
        publish(o, s)
    }
}

#[no_mangle]
pub extern "C" fn scan_title_lines(n: usize, end: i32) -> i32 {
    unsafe {
        let src = input_slice(n);
        let (o, s) = looks::scan_title_lines(src, end);
        publish(o, s)
    }
}

#[no_mangle]
pub extern "C" fn scan_format(n: usize) -> i32 {
    unsafe {
        let fmt = input_slice(n);
        let (o, s) = looks::scan_format(fmt);
        publish(o, s)
    }
}

#[no_mangle]
pub extern "C" fn scan_thm_makers(n: usize) -> i32 {
    unsafe {
        let src = input_slice(n);
        let (o, s) = styles::scan_thm_makers(src);
        publish(o, s)
    }
}

#[no_mangle]
pub extern "C" fn scan_list_setup(n: usize, end: i32) -> i32 {
    unsafe {
        let src = input_slice(n);
        let (o, s) = lists::scan_list_setup(src, end);
        publish(o, s)
    }
}

#[no_mangle]
pub extern "C" fn scan_cmd_calls(
    n: usize,
    name_len: usize,
    arg_n: i32,
    a: i32,
    b: i32,
    opt: i32,
) -> i32 {
    unsafe {
        let t = input_slice(n);
        let name = aux_slice(name_len);
        let o = refsrc::scan_cmd_calls(t, name, arg_n, a, b, opt != 0);
        publish(o, Vec::new())
    }
}
