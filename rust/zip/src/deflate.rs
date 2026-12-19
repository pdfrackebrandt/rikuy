//! Raw RFC 1951 DEFLATE compressor: 32 KiB LZ77 hash-chain + fixed Huffman coding.
//! Zero external crates, no allocator; writes directly into OUT.
//! Uses 0 as empty sentinel (stores pos + 1) so HEAD/PREV live in zero-init .bss (0 bytes in wasm).

use core::ptr;
use crate::{grow_out, out_ptr};

const WSIZE: usize = 32768;
const WMASK: usize = WSIZE - 1;
const HASH_BITS: usize = 13;
const HASH_SIZE: usize = 1 << HASH_BITS;
const HASH_MASK: usize = HASH_SIZE - 1;
const MAX_CHAIN: usize = 24;
const NICE_LEN: usize = 64;

static mut HEAD: [u32; HASH_SIZE] = [0; HASH_SIZE];
static mut PREV: [u32; WSIZE] = [0; WSIZE];

const LEN_BASE: [u16; 29] = [
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
    35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
];
const LEN_EXTRA: [u8; 29] = [
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2,
    3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const DIST_BASE: [u16; 30] = [
    1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
    257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DIST_EXTRA: [u8; 30] = [
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
    7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
];

#[inline(always)]
fn hash3(b0: u8, b1: u8, b2: u8) -> usize {
    let v = (b0 as u32) | ((b1 as u32) << 8) | ((b2 as u32) << 16);
    ((v.wrapping_mul(0x1e35_a7bd)) >> (32 - HASH_BITS)) as usize & HASH_MASK
}

struct BitWriter {
    out_start: usize,
    written: usize,
    max_written: usize,
    bits: u64,
    nbits: u32,
    oom: bool,
    overflow: bool,
}

impl BitWriter {
    #[inline(always)]
    fn new(out_start: usize, max_written: usize) -> Self {
        Self { out_start, written: 0, max_written, bits: 0, nbits: 0, oom: false, overflow: false }
    }

    #[inline(always)]
    unsafe fn put_bits(&mut self, val: u32, n: u32) {
        self.bits |= (val as u64) << self.nbits;
        self.nbits += n;
        while self.nbits >= 8 {
            if self.written >= self.max_written {
                self.overflow = true;
                self.nbits = 0;
                self.bits = 0;
                return;
            }
            let pos = self.out_start + self.written;
            if !grow_out(pos + 1, pos) {
                self.oom = true;
                return;
            }
            *out_ptr().add(pos) = (self.bits & 0xff) as u8;
            self.written += 1;
            self.bits >>= 8;
            self.nbits -= 8;
        }
    }

    #[inline(always)]
    unsafe fn flush(&mut self) {
        if self.nbits > 0 && !self.oom && !self.overflow {
            if self.written >= self.max_written {
                self.overflow = true;
                return;
            }
            let pos = self.out_start + self.written;
            if !grow_out(pos + 1, pos) {
                self.oom = true;
                return;
            }
            *out_ptr().add(pos) = (self.bits & 0xff) as u8;
            self.written += 1;
            self.bits = 0;
            self.nbits = 0;
        }
    }

    #[inline(always)]
    unsafe fn put_fixed_lit(&mut self, sym: u32) {
        let (code, bits) = if sym <= 143 {
            (0x30 + sym, 8u32)
        } else if sym <= 255 {
            (0x190 + (sym - 144), 9u32)
        } else if sym <= 279 {
            (sym - 256, 7u32)
        } else {
            (0xc0 + (sym - 280), 8u32)
        };
        let rev = code.reverse_bits() >> (32 - bits);
        self.put_bits(rev, bits);
    }

    #[inline(always)]
    unsafe fn put_fixed_dist(&mut self, dsym: u32) {
        let rev = dsym.reverse_bits() >> 27;
        self.put_bits(rev, 5);
    }
}

#[inline(always)]
fn len_code(mlen: usize) -> usize {
    if mlen == 258 {
        return 28;
    }
    let mut lo = 0usize;
    let mut hi = 27usize;
    while lo < hi {
        let mid = (lo + hi + 1) >> 1;
        if (LEN_BASE[mid] as usize) <= mlen {
            lo = mid;
        } else {
            hi = mid - 1;
        }
    }
    lo
}

#[inline(always)]
fn dist_code(mdist: usize) -> usize {
    let mut lo = 0usize;
    let mut hi = 29usize;
    while lo < hi {
        let mid = (lo + hi + 1) >> 1;
        if (DIST_BASE[mid] as usize) <= mdist {
            lo = mid;
        } else {
            hi = mid - 1;
        }
    }
    lo
}

pub unsafe fn deflate_into_out(src: &[u8], out_start: usize) -> Result<Option<usize>, i32> {
    let n = src.len();
    if n < 8 {
        return Ok(None);
    }
    if !grow_out(out_start + n, out_start) {
        return Err(-1);
    }

    ptr::write_bytes(&raw mut HEAD as *mut u32, 0, HASH_SIZE);

    let mut bw = BitWriter::new(out_start, n);
    // BFINAL = 1, BTYPE = 01 (fixed Huffman)
    bw.put_bits(0b011, 3);

    let head = &raw mut HEAD as *mut u32;
    let prev = &raw mut PREV as *mut u32;

    let mut pos = 0usize;
    while pos < n {
        if bw.oom { return Err(-1); }
        if bw.overflow { return Ok(None); }

        let mut best_len = 0usize;
        let mut best_dist = 0usize;

        if pos + 3 <= n {
            let h = hash3(src[pos], src[pos + 1], src[pos + 2]);
            let mut cur = *head.add(h);
            *prev.add(pos & WMASK) = cur;
            *head.add(h) = (pos + 1) as u32;

            let max_len = (n - pos).min(258);
            let min_pos = pos.saturating_sub(WSIZE);
            let mut steps = 0usize;

            while cur != 0 && steps < MAX_CHAIN {
                let c = (cur - 1) as usize;
                if c < min_pos || c >= pos {
                    break;
                }
                if best_len < 3 || src[c + best_len] == src[pos + best_len] {
                    let mut l = 0usize;
                    while l < max_len && src[c + l] == src[pos + l] {
                        l += 1;
                    }
                    if l >= 3 && l > best_len {
                        best_len = l;
                        best_dist = pos - c;
                        if best_len >= NICE_LEN || best_len == max_len {
                            break;
                        }
                    }
                }
                let next = *prev.add(c & WMASK);
                if next >= cur {
                    break;
                }
                cur = next;
                steps += 1;
            }
        }

        if best_len >= 3 {
            let lc = len_code(best_len);
            bw.put_fixed_lit(257 + lc as u32);
            let lex = LEN_EXTRA[lc] as u32;
            if lex > 0 {
                bw.put_bits((best_len - LEN_BASE[lc] as usize) as u32, lex);
            }
            let dc = dist_code(best_dist);
            bw.put_fixed_dist(dc as u32);
            let dex = DIST_EXTRA[dc] as u32;
            if dex > 0 {
                bw.put_bits((best_dist - DIST_BASE[dc] as usize) as u32, dex);
            }
            let end = (pos + best_len).min(n.saturating_sub(2));
            let mut p = pos + 1;
            while p < end {
                let h = hash3(src[p], src[p + 1], src[p + 2]);
                *prev.add(p & WMASK) = *head.add(h);
                *head.add(h) = (p + 1) as u32;
                p += 1;
            }
            pos += best_len;
        } else {
            bw.put_fixed_lit(src[pos] as u32);
            pos += 1;
        }
    }

    bw.put_fixed_lit(256);
    bw.flush();

    if bw.oom {
        return Err(-1);
    }
    if bw.overflow || bw.written >= n {
        return Ok(None);
    }
    Ok(Some(bw.written))
}
