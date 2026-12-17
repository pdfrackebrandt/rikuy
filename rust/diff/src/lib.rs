//! Diff and three way merge (RUST-PLAN B4): the Myers diff of src/diff.js diffSeq, over two
//! sequences the JavaScript has already cut (lines, words, characters) and numbered, one number per
//! distinct item (src/diffnative.js: equal items get one number, so equality here is the
//! JavaScript's ===, with no hash that could collide). The same answer as src/diff.js myers and
//! backtrack: the same choice on every tie, MAXD (1500) and the whole replacement past it, and
//! the empty sides. Everything built on diffSeq (hunks, wordDiff, changes, src/share.js merge3's
//! line and word edits, src/wordsync.js alignRuns and textHunks) gets these ops; the JavaScript
//! stays the fallback and the reference (test/diff.test.mjs).
//!
//! The calls: prep(n, m) makes room and returns where the n + m numbers go (a's, then b's), 0 when
//! the module cannot grow; run(n, m) writes the ops (0 kept, 1 taken out of a, 2 put in from b), in
//! order, at ops() and returns how many, or -1.
//!
//! No allocator: one region taken with memory.grow, at least twice the old one when it has to grow.
//! The trace keeps each step's 2d + 3 diagonals, as the JavaScript's does: at most
//! (MAXD + 1)(MAXD + 3) numbers, 9 MB.

#![no_std]

use core::arch::wasm32;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    wasm32::unreachable()
}

const MAXD: usize = 1500;

static mut BASE: usize = 0;
static mut CAP: usize = 0;
// offsets in the region of the parts of the last prep
static mut OPS: usize = 0;
static mut V: usize = 0;
static mut TRACE: usize = 0;

/// Room for n bytes in the region (what it held is not kept). False when the module cannot grow.
unsafe fn room(n: usize) -> bool {
    if n <= CAP && BASE != 0 {
        return true;
    }
    let want = n.max(CAP.saturating_mul(2)).max(65536);
    let pages = want.saturating_add(8).div_ceil(65536);
    let prev = wasm32::memory_grow(0, pages);
    if prev == usize::MAX {
        return false;
    }
    BASE = prev * 65536;
    CAP = pages * 65536;
    true
}

const fn up(x: usize) -> usize {
    (x + 7) & !7
}

/// The steps the diff can take: min(n + m, MAXD)
fn dmax(n: usize, m: usize) -> usize {
    let max = n + m;
    if max < MAXD { max } else { MAXD }
}

/// Room for a diff of n and m items; where their numbers go (n + m 32-bit numbers), or 0.
#[no_mangle]
pub unsafe extern "C" fn prep(n: usize, m: usize) -> usize {
    let (Some(items), Some(ops)) = (n.checked_add(m).and_then(|t| t.checked_mul(4)), n.checked_add(m)) else { return 0 };
    let dm = dmax(n, m);
    let v = (2 * dm + 5) * 4;
    let tr = (dm + 1) * (dm + 3) * 4;
    let ins = up(items);
    let opsz = up(ops);
    let vsz = up(v);
    let Some(total) = ins.checked_add(opsz).and_then(|t| t.checked_add(vsz)).and_then(|t| t.checked_add(tr)) else { return 0 };
    if !room(total) {
        return 0;
    }
    OPS = BASE + ins;
    V = OPS + opsz;
    TRACE = V + vsz;
    BASE
}

#[no_mangle]
pub unsafe extern "C" fn ops() -> usize {
    OPS
}

/// The ops of a (the n numbers at prep's place) against b (the m after them), as src/diff.js
/// myers gives them; their count, or -1.
#[no_mangle]
pub unsafe extern "C" fn run(n: usize, m: usize) -> i32 {
    if BASE == 0 {
        return -1;
    }
    let a = core::slice::from_raw_parts(BASE as *const i32, n);
    let b = core::slice::from_raw_parts((BASE + n * 4) as *const i32, m);
    let out = core::slice::from_raw_parts_mut(OPS as *mut u8, n + m);
    myers(a, b, out) as i32
}

fn whole(n: usize, m: usize, out: &mut [u8]) -> usize {
    for o in out[..n].iter_mut() {
        *o = 1;
    }
    for o in out[n..n + m].iter_mut() {
        *o = 2;
    }
    n + m
}

unsafe fn myers(a: &[i32], b: &[i32], out: &mut [u8]) -> usize {
    let n = a.len();
    let m = b.len();
    if n == 0 || m == 0 {
        return whole(n, m, out);
    }
    let dm = dmax(n, m);
    // diagonal k lives at v[o + k]; only -dm-1 ..= dm+1 are ever read
    let o = (dm + 2) as isize;
    let v = core::slice::from_raw_parts_mut(V as *mut i32, 2 * dm + 5);
    for x in v.iter_mut() {
        *x = 0;
    }
    let trace = TRACE as *mut i32;
    let max = n + m;
    let mut d = 0usize;
    while d <= max {
        if d > MAXD {
            return whole(n, m, out);
        }
        // diagonals -d-1 ..= d+1 before step d, at d(d+2)
        let di = d as isize;
        let from = (o - di - 1) as usize;
        core::ptr::copy_nonoverlapping(v.as_ptr().add(from), trace.add(d * (d + 2)), 2 * d + 3);
        let mut k = -di;
        while k <= di {
            let mut x: isize = if k == -di || (k != di && v[(o + k - 1) as usize] < v[(o + k + 1) as usize]) {
                v[(o + k + 1) as usize] as isize
            } else {
                v[(o + k - 1) as usize] as isize + 1
            };
            let mut y = x - k;
            while (x as usize) < n && y >= 0 && (y as usize) < m && a[x as usize] == b[y as usize] {
                x += 1;
                y += 1;
            }
            v[(o + k) as usize] = x as i32;
            if x as usize >= n && y >= 0 && y as usize >= m {
                return backtrack(trace, n, m, d, out);
            }
            k += 2;
        }
        d += 1;
    }
    whole(n, m, out)
}

unsafe fn backtrack(trace: *const i32, n: usize, m: usize, dd: usize, out: &mut [u8]) -> usize {
    // written from the end back, then moved to the start
    let mut w = out.len();
    let mut x = n as isize;
    let mut y = m as isize;
    let mut d = dd;
    while d > 0 {
        let t = trace.add(d * (d + 2));
        let di = d as isize;
        let at = |k: isize| *t.offset(k + di + 1) as isize;
        let k = x - y;
        let prev_k = if k == -di || (k != di && at(k - 1) < at(k + 1)) { k + 1 } else { k - 1 };
        let px = at(prev_k);
        let py = px - prev_k;
        while x > px && y > py {
            w -= 1;
            out[w] = 0;
            x -= 1;
            y -= 1;
        }
        w -= 1;
        out[w] = if x == px { 2 } else { 1 };
        x = px;
        y = py;
        d -= 1;
    }
    while x > 0 && y > 0 {
        w -= 1;
        out[w] = 0;
        x -= 1;
        y -= 1;
    }
    let len = out.len() - w;
    out.copy_within(w.., 0);
    len
}
