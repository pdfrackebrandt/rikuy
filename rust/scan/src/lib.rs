//! The source scanner (RUST-PLAN B1): a text's comments made spaces, and where its preamble
//! ends. The same answers as src/scan.js `blank` and `preambleEnd`. The JavaScript stays the
//! fallback and the reference. No allocator: two buffers grown with memory.grow, reused.

#![no_std]

use core::arch::wasm32;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    wasm32::unreachable()
}

struct Buf {
    ptr: *mut u16,
    cap: usize,
    len: usize,
}

static mut IN: Buf = Buf { ptr: core::ptr::null_mut(), cap: 0, len: 0 };
static mut OUT: Buf = Buf { ptr: core::ptr::null_mut(), cap: 0, len: 0 };

/// Grow the module's memory and point `b` at the new pages. The old pages stay, so a buffer
/// already filled is not moved.
unsafe fn ensure(b: *mut Buf, n: usize) {
    if n <= (*b).cap {
        return;
    }
    let bytes = n.saturating_mul(2).saturating_add(8);
    let pages = bytes.div_ceil(65536).max(1);
    let prev = wasm32::memory_grow(0, pages);
    if prev == usize::MAX {
        (*b).ptr = core::ptr::null_mut();
        (*b).cap = 0;
        return;
    }
    (*b).ptr = (prev * 65536) as *mut u16;
    (*b).cap = (pages * 65536) / 2;
}

unsafe fn slice<'a>(b: &Buf) -> &'a [u16] {
    if b.ptr.is_null() || b.len == 0 {
        return &[];
    }
    core::slice::from_raw_parts(b.ptr, b.len)
}

fn find_from(s: &[u16], ch: u16, from: usize) -> isize {
    let mut i = from;
    while i < s.len() {
        if s[i] == ch {
            return i as isize;
        }
        i += 1;
    }
    -1
}

/// JavaScript `\s` without the `u` flag: WhiteSpace, line terminators, and the Zs spaces
/// the specification lists. A rare space this misses makes the oracle fail, which is the point.
fn js_space(c: u16) -> bool {
    matches!(c,
        0x09 | 0x0A | 0x0B | 0x0C | 0x0D | 0x20 | 0xA0 | 0x1680 | 0x2028 | 0x2029 | 0x202F | 0x205F | 0x3000 | 0xFEFF
    ) || (0x2000..=0x200A).contains(&c)
}

fn put(out: &mut [u16], w: &mut usize, c: u16) {
    if *w < out.len() {
        out[*w] = c;
    }
    *w += 1;
}

/// `blank` in src/scan.js. `cap` is the caller's `n`. A comment past `cap` is spaces to its
/// newline, so the answer can be longer than `cap`. A backslash keeps the next code unit.
fn blank_into(src: &[u16], cap: usize, out: &mut [u16]) -> usize {
    let n = cap.min(src.len());
    let mut nb = find_from(src, b'\\' as u16, 0);
    let mut np = find_from(src, b'%' as u16, 0);
    let mut i = 0usize;
    let mut from = 0usize;
    let mut w = 0usize;
    while i < n {
        if nb >= 0 && (nb as usize) < i {
            nb = find_from(src, b'\\' as u16, i);
        }
        if np >= 0 && (np as usize) < i {
            np = find_from(src, b'%' as u16, i);
        }
        let k = if nb < 0 { np } else if np < 0 { nb } else { nb.min(np) };
        if k < 0 || (k as usize) >= n {
            break;
        }
        if k == nb {
            i = (k as usize).saturating_add(2);
            continue;
        }
        let ku = k as usize;
        let j = find_from(src, b'\n' as u16, ku);
        let e = if j < 0 { n } else { j as usize };
        while from < ku {
            let c = src.get(from).copied().unwrap_or(0);
            put(out, &mut w, c);
            from += 1;
        }
        let mut s = ku;
        while s < e {
            put(out, &mut w, b' ' as u16);
            s += 1;
        }
        from = e;
        i = e;
    }
    if i < n {
        i = n;
    }
    // slice() stops at the string: a backslash at the last unit sets i one past it
    let end = i.min(src.len());
    while from < end {
        let c = src.get(from).copied().unwrap_or(0);
        put(out, &mut w, c);
        from += 1;
    }
    w
}

/// Room for `n` code units of input. The caller writes them, then calls `scan_blank`.
#[no_mangle]
pub unsafe extern "C" fn scan_in(n: u32) -> *mut u16 {
    ensure(&raw mut IN, n as usize);
    if IN.ptr.is_null() {
        return core::ptr::null_mut();
    }
    IN.len = n as usize;
    IN.ptr
}

/// Blank the first `cap` code units of the input into the output buffer. Returns its length,
/// or `u32::MAX` when the module could not grow.
#[no_mangle]
pub unsafe extern "C" fn scan_blank(cap: u32) -> u32 {
    let src = slice(&*core::ptr::addr_of!(IN));
    let n = (cap as usize).min(src.len());
    // count, then write: a comment past `cap` can make the answer longer than `cap`
    let need = blank_into(src, n, &mut []);
    ensure(&raw mut OUT, need.max(1));
    if OUT.ptr.is_null() {
        return u32::MAX;
    }
    let out = core::slice::from_raw_parts_mut(OUT.ptr, OUT.cap);
    let got = blank_into(src, n, out);
    OUT.len = got;
    got as u32
}

#[no_mangle]
pub unsafe extern "C" fn scan_out() -> *const u16 {
    OUT.ptr
}

/// Where the preamble ends: the first `\begin{document}` outside a comment, in the first
/// 200,000 code units, or -1. Whitespace between `\begin` and `{` is JavaScript's `\s`.
#[no_mangle]
pub unsafe extern "C" fn scan_preamble_end() -> i32 {
    let src_all = slice(&*core::ptr::addr_of!(IN));
    let n = src_all.len().min(200_000);
    let need = blank_into(src_all, n, &mut []);
    ensure(&raw mut OUT, need.max(1));
    if OUT.ptr.is_null() {
        return -2;
    }
    let out = core::slice::from_raw_parts_mut(OUT.ptr, OUT.cap);
    let got = blank_into(src_all, n, out);
    OUT.len = got;
    let s = core::slice::from_raw_parts(OUT.ptr, got);
    find_begin_document(s)
}

fn find_begin_document(s: &[u16]) -> i32 {
    let begin: [u16; 6] = [b'\\' as u16, b'b' as u16, b'e' as u16, b'g' as u16, b'i' as u16, b'n' as u16];
    let doc: [u16; 10] = [b'{' as u16, b'd' as u16, b'o' as u16, b'c' as u16, b'u' as u16, b'm' as u16, b'e' as u16, b'n' as u16, b't' as u16, b'}' as u16];
    let mut i = 0;
    while i + begin.len() + doc.len() <= s.len() {
        if s[i..].starts_with(&begin) {
            let mut j = i + begin.len();
            while j < s.len() && js_space(s[j]) {
                j += 1;
            }
            if j + doc.len() <= s.len() && s[j..j + doc.len()] == doc {
                return i as i32;
            }
        }
        i += 1;
    }
    -1
}
