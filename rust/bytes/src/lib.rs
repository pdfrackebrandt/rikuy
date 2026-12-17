//! The TeX worker's byte work in Rust (RUST-PLAN B6): SHA-256, synchronous gunzip (RFC 1952 +
//! RFC 1951), and Type 1 font cipher restoration (T1X1 -> .pfb, charstring + eexec).
//!
//! No dependencies, no allocator: two growable linear-memory regions (input and output) taken with
//! memory.grow, growing in place when at the top of memory.
//!
//! Exports:
//!   prep(n)        -> pointer to at least n bytes of input buffer (0 on OOM)
//!   out()          -> pointer to the output buffer written by the last call
//!   sha256(n)      -> 64 (lowercase ASCII hex written at out()), or -1 on OOM
//!   gunzip(n)      -> uncompressed length (>= 0) at out(), -1 on OOM, -2 on invalid gzip
//!   t1x_restore(n) -> restored .pfb length (>= 0) at out(), -1 on OOM, -2 on invalid T1X1

#![no_std]

use core::arch::wasm32;
use core::ptr;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    wasm32::unreachable()
}

// ---- memory buffers -------------------------------------------------------------------

static mut IN_BASE: usize = 0;
static mut IN_CAP: usize = 0;
static mut OUT_BASE: usize = 0;
static mut OUT_CAP: usize = 0;

unsafe fn grow_in(need: usize) -> bool {
    let want_min = if need == 0 { 1 } else { need };
    if want_min <= IN_CAP && IN_BASE != 0 {
        return true;
    }
    let top = wasm32::memory_size(0) * 65536;
    if IN_BASE != 0 && IN_BASE + IN_CAP == top {
        let target = want_min.max(IN_CAP.saturating_mul(2));
        let extra_pages = (target - IN_CAP).div_ceil(65536);
        if wasm32::memory_grow(0, extra_pages) == usize::MAX {
            return false;
        }
        IN_CAP += extra_pages * 65536;
        return true;
    }
    let target = want_min.max(IN_CAP.saturating_mul(2)).max(65536);
    let pages = target.div_ceil(65536);
    let prev = wasm32::memory_grow(0, pages);
    if prev == usize::MAX {
        return false;
    }
    IN_BASE = prev * 65536;
    IN_CAP = pages * 65536;
    true
}

unsafe fn grow_out(need: usize, keep: usize) -> bool {
    let want_min = if need == 0 { 1 } else { need };
    if want_min <= OUT_CAP && OUT_BASE != 0 {
        return true;
    }
    // Cap at 512 MiB to prevent runaway allocation on hostile streams
    if want_min > 512 * 1024 * 1024 {
        return false;
    }
    let top = wasm32::memory_size(0) * 65536;
    if OUT_BASE != 0 && OUT_BASE + OUT_CAP == top {
        let target = want_min.max(OUT_CAP.saturating_mul(2)).min(512 * 1024 * 1024);
        let target = target.max(want_min);
        let extra_pages = (target - OUT_CAP).div_ceil(65536);
        if wasm32::memory_grow(0, extra_pages) == usize::MAX {
            return false;
        }
        OUT_CAP += extra_pages * 65536;
        return true;
    }
    let target = want_min.max(OUT_CAP.saturating_mul(2)).max(65536).min(512 * 1024 * 1024);
    let target = target.max(want_min);
    let pages = target.div_ceil(65536);
    let prev = wasm32::memory_grow(0, pages);
    if prev == usize::MAX {
        return false;
    }
    let new_base = prev * 65536;
    if keep > 0 && OUT_BASE != 0 {
        ptr::copy_nonoverlapping(OUT_BASE as *const u8, new_base as *mut u8, keep);
    }
    OUT_BASE = new_base;
    OUT_CAP = pages * 65536;
    true
}

#[no_mangle]
pub unsafe extern "C" fn prep(n: usize) -> usize {
    if !grow_in(n) {
        return 0;
    }
    IN_BASE
}

#[no_mangle]
pub unsafe extern "C" fn out() -> usize {
    OUT_BASE
}

// ---- SHA-256 (FIPS 180-4) -------------------------------------------------------------

const SHA_K: [u32; 64] = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

#[inline(always)]
fn sha256_compress(state: &mut [u32; 8], block: &[u8; 64]) {
    let mut w = [0u32; 64];
    for i in 0..16 {
        let j = i * 4;
        w[i] = u32::from_be_bytes([block[j], block[j + 1], block[j + 2], block[j + 3]]);
    }
    for i in 16..64 {
        let x = w[i - 15];
        let y = w[i - 2];
        let s0 = x.rotate_right(7) ^ x.rotate_right(18) ^ (x >> 3);
        let s1 = y.rotate_right(17) ^ y.rotate_right(19) ^ (y >> 10);
        w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
    }

    let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut h] = *state;
    for i in 0..64 {
        let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
        let ch = (e & f) ^ ((!e) & g);
        let t1 = h
            .wrapping_add(s1)
            .wrapping_add(ch)
            .wrapping_add(SHA_K[i])
            .wrapping_add(w[i]);
        let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
        let maj = (a & b) ^ (a & c) ^ (b & c);
        let t2 = s0.wrapping_add(maj);

        h = g;
        g = f;
        f = e;
        e = d.wrapping_add(t1);
        d = c;
        c = b;
        b = a;
        a = t1.wrapping_add(t2);
    }

    state[0] = state[0].wrapping_add(a);
    state[1] = state[1].wrapping_add(b);
    state[2] = state[2].wrapping_add(c);
    state[3] = state[3].wrapping_add(d);
    state[4] = state[4].wrapping_add(e);
    state[5] = state[5].wrapping_add(f);
    state[6] = state[6].wrapping_add(g);
    state[7] = state[7].wrapping_add(h);
}

#[no_mangle]
pub unsafe extern "C" fn sha256(n: usize) -> i32 {
    if n > 0 && (IN_BASE == 0 || n > IN_CAP) {
        return -1;
    }
    if !grow_out(64, 0) {
        return -1;
    }
    let data = if n == 0 {
        &[][..]
    } else {
        core::slice::from_raw_parts(IN_BASE as *const u8, n)
    };

    let mut state: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
        0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ];

    let mut off = 0usize;
    while off + 64 <= n {
        let blk = &*(data.as_ptr().add(off) as *const [u8; 64]);
        sha256_compress(&mut state, blk);
        off += 64;
    }

    let rem = n - off;
    let mut tail = [0u8; 64];
    if rem > 0 {
        tail[..rem].copy_from_slice(&data[off..]);
    }
    tail[rem] = 0x80;
    if rem >= 56 {
        sha256_compress(&mut state, &tail);
        tail = [0u8; 64];
    }
    let bits = (n as u64).wrapping_mul(8);
    tail[56..64].copy_from_slice(&bits.to_be_bytes());
    sha256_compress(&mut state, &tail);

    const HEX: &[u8; 16] = b"0123456789abcdef";
    let dst = core::slice::from_raw_parts_mut(OUT_BASE as *mut u8, 64);
    for i in 0..8 {
        let v = state[i];
        let o = i * 8;
        dst[o] = HEX[((v >> 28) & 0xf) as usize];
        dst[o + 1] = HEX[((v >> 24) & 0xf) as usize];
        dst[o + 2] = HEX[((v >> 20) & 0xf) as usize];
        dst[o + 3] = HEX[((v >> 16) & 0xf) as usize];
        dst[o + 4] = HEX[((v >> 12) & 0xf) as usize];
        dst[o + 5] = HEX[((v >> 8) & 0xf) as usize];
        dst[o + 6] = HEX[((v >> 4) & 0xf) as usize];
        dst[o + 7] = HEX[(v & 0xf) as usize];
    }
    64
}

// ---- CRC-32 (IEEE 802.3, slicing-by-4) ------------------------------------------------

static mut CRC_INIT: bool = false;
static mut CRC_T: [[u32; 256]; 4] = [[0u32; 256]; 4];

unsafe fn init_crc() {
    if CRC_INIT {
        return;
    }
    let mut i = 0usize;
    while i < 256 {
        let mut c = i as u32;
        let mut k = 0;
        while k < 8 {
            c = if (c & 1) != 0 { 0xedb88320 ^ (c >> 1) } else { c >> 1 };
            k += 1;
        }
        CRC_T[0][i] = c;
        i += 1;
    }
    let mut i = 0usize;
    while i < 256 {
        let mut c = CRC_T[0][i];
        let mut s = 1usize;
        while s < 4 {
            c = CRC_T[0][(c & 0xff) as usize] ^ (c >> 8);
            CRC_T[s][i] = c;
            s += 1;
        }
        i += 1;
    }
    CRC_INIT = true;
}

unsafe fn crc32(data: &[u8]) -> u32 {
    init_crc();
    let mut c = 0xffff_ffffu32;
    let mut i = 0usize;
    let n = data.len();
    while i + 4 <= n {
        let v = u32::from_le_bytes([data[i], data[i + 1], data[i + 2], data[i + 3]]) ^ c;
        c = CRC_T[3][(v & 0xff) as usize]
            ^ CRC_T[2][((v >> 8) & 0xff) as usize]
            ^ CRC_T[1][((v >> 16) & 0xff) as usize]
            ^ CRC_T[0][((v >> 24) & 0xff) as usize];
        i += 4;
    }
    while i < n {
        c = CRC_T[0][((c ^ data[i] as u32) & 0xff) as usize] ^ (c >> 8);
        i += 1;
    }
    !c
}

// ---- RFC 1951 DEFLATE + RFC 1952 GZIP -------------------------------------------------

const PRIMARY_BITS: u32 = 9;
const PRIMARY_SIZE: usize = 1 << PRIMARY_BITS; // 512
const PRIMARY_MASK: u64 = (PRIMARY_SIZE as u64) - 1;
const SUB_FLAG: u32 = 0x8000_0000;
const SUB_CAP: usize = 1024;

struct HuffTable {
    primary: [u32; PRIMARY_SIZE],
    sub: [u32; SUB_CAP],
}

impl HuffTable {
    const fn empty() -> Self {
        Self {
            primary: [0u32; PRIMARY_SIZE],
            sub: [0u32; SUB_CAP],
        }
    }

    fn build(&mut self, lengths: &[u8], allow_empty: bool) -> bool {
        let mut bl_count = [0u16; 16];
        let mut max_bits = 0usize;
        let mut sym_count = 0usize;
        for &l in lengths {
            if l > 15 {
                return false;
            }
            if l > 0 {
                let lu = l as usize;
                bl_count[lu] += 1;
                if lu > max_bits {
                    max_bits = lu;
                }
                sym_count += 1;
            }
        }
        if sym_count == 0 {
            if !allow_empty {
                return false;
            }
            self.primary.fill(0);
            return true;
        }

        // Verify Kraft inequality: never over-subscribed; incomplete only allowed for 1-symbol trees
        let mut left: i32 = 1;
        for bits in 1..=max_bits {
            left <<= 1;
            left -= bl_count[bits] as i32;
            if left < 0 {
                return false;
            }
        }
        if left > 0 && !(sym_count == 1 && max_bits == 1) {
            return false;
        }

        let mut next_code = [0u32; 16];
        let mut code = 0u32;
        for bits in 1..=max_bits {
            code = (code + bl_count[bits - 1] as u32) << 1;
            next_code[bits] = code;
        }

        self.primary.fill(0);

        // First pass: find max bit length per 9-bit primary prefix for codes > 9 bits
        let mut sub_max = [0u8; PRIMARY_SIZE];
        let mut codes_rev = [0u16; 320];
        for (sym, &l) in lengths.iter().enumerate() {
            if l == 0 {
                continue;
            }
            let lu = l as usize;
            let c = next_code[lu];
            next_code[lu] += 1;
            let rev = (c.reverse_bits() >> (32 - lu)) as u16;
            codes_rev[sym] = rev;
            if lu > PRIMARY_BITS as usize {
                let p = (rev as usize) & (PRIMARY_SIZE - 1);
                if l > sub_max[p] {
                    sub_max[p] = l;
                }
            }
        }

        // Allocate subtables
        let mut sub_used = 0usize;
        for p in 0..PRIMARY_SIZE {
            let m = sub_max[p];
            if m > 0 {
                let sb = (m as u32) - PRIMARY_BITS;
                let sz = 1usize << sb;
                if sub_used + sz > SUB_CAP {
                    return false;
                }
                self.sub[sub_used..sub_used + sz].fill(0);
                self.primary[p] = SUB_FLAG | ((sub_used as u32) << 8) | sb;
                sub_used += sz;
            }
        }

        // Second pass: populate primary and secondary tables
        for (sym, &l) in lengths.iter().enumerate() {
            if l == 0 {
                continue;
            }
            let lu = l as usize;
            let rev = codes_rev[sym] as usize;
            if lu <= PRIMARY_BITS as usize {
                let entry = ((sym as u32) << 8) | (l as u32);
                let step = 1usize << lu;
                let mut idx = rev;
                while idx < PRIMARY_SIZE {
                    self.primary[idx] = entry;
                    idx += step;
                }
            } else {
                let p = rev & (PRIMARY_SIZE - 1);
                let pe = self.primary[p];
                let sub_off = ((pe & !SUB_FLAG) >> 8) as usize;
                let sb = (pe & 0xff) as usize;
                let sz = 1usize << sb;
                let sub_len = lu - PRIMARY_BITS as usize;
                let entry = ((sym as u32) << 8) | (sub_len as u32);
                let step = 1usize << sub_len;
                let mut idx = rev >> PRIMARY_BITS;
                while idx < sz {
                    self.sub[sub_off + idx] = entry;
                    idx += step;
                }
            }
        }
        true
    }
}

struct BitReader<'a> {
    data: &'a [u8],
    pos: usize,
    bits: u64,
    nbits: u32,
}

impl<'a> BitReader<'a> {
    #[inline(always)]
    fn new(data: &'a [u8], pos: usize) -> Self {
        Self { data, pos, bits: 0, nbits: 0 }
    }

    #[inline(always)]
    fn refill(&mut self) {
        if self.nbits <= 32 && self.pos + 4 <= self.data.len() {
            let p = self.pos;
            let v = u32::from_le_bytes([
                self.data[p],
                self.data[p + 1],
                self.data[p + 2],
                self.data[p + 3],
            ]) as u64;
            self.bits |= v << self.nbits;
            self.nbits += 32;
            self.pos = p + 4;
        } else {
            while self.nbits <= 56 && self.pos < self.data.len() {
                self.bits |= (self.data[self.pos] as u64) << self.nbits;
                self.nbits += 8;
                self.pos += 1;
            }
        }
    }

    #[inline(always)]
    fn read_bits(&mut self, n: u32) -> Option<u32> {
        if n == 0 {
            return Some(0);
        }
        if self.nbits < n {
            self.refill();
            if self.nbits < n {
                return None;
            }
        }
        let v = (self.bits & ((1u64 << n) - 1)) as u32;
        self.bits >>= n;
        self.nbits -= n;
        Some(v)
    }

    #[inline(always)]
    fn align_byte(&mut self) {
        let drop = self.nbits & 7;
        self.bits >>= drop;
        self.nbits -= drop;
    }

    /// Return current exact byte position in data, rewinding any whole bytes still in bit buffer.
    #[inline(always)]
    fn byte_pos(&mut self) -> usize {
        self.align_byte();
        let buffered_bytes = (self.nbits >> 3) as usize;
        let p = self.pos - buffered_bytes;
        self.pos = p;
        self.bits = 0;
        self.nbits = 0;
        p
    }

    #[inline(always)]
    fn decode(&mut self, tbl: &HuffTable) -> Option<u32> {
        if self.nbits < 15 {
            self.refill();
        }
        let e = tbl.primary[(self.bits & PRIMARY_MASK) as usize];
        if (e & SUB_FLAG) == 0 {
            let bl = e & 0xff;
            if bl == 0 || self.nbits < bl {
                return None;
            }
            self.bits >>= bl;
            self.nbits -= bl;
            return Some(e >> 8);
        }
        if self.nbits < PRIMARY_BITS {
            return None;
        }
        self.bits >>= PRIMARY_BITS;
        self.nbits -= PRIMARY_BITS;
        let sub_off = ((e & !SUB_FLAG) >> 8) as usize;
        let sb = e & 0xff;
        let se = tbl.sub[sub_off + ((self.bits & ((1u64 << sb) - 1)) as usize)];
        let bl = se & 0xff;
        if bl == 0 || self.nbits < bl {
            return None;
        }
        self.bits >>= bl;
        self.nbits -= bl;
        Some(se >> 8)
    }
}

const CL_ORDER: [usize; 19] = [
    16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15,
];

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

fn build_fixed_tables(lit: &mut HuffTable, dist: &mut HuffTable) {
    let mut ll = [0u8; 288];
    let mut i = 0;
    while i <= 143 { ll[i] = 8; i += 1; }
    while i <= 255 { ll[i] = 9; i += 1; }
    while i <= 279 { ll[i] = 7; i += 1; }
    while i <= 287 { ll[i] = 8; i += 1; }
    lit.build(&ll, false);
    let dl = [5u8; 32];
    dist.build(&dl, false);
}

#[no_mangle]
pub unsafe extern "C" fn gunzip(n: usize) -> i32 {
    if n < 18 || IN_BASE == 0 || n > IN_CAP {
        return -2;
    }
    let data = core::slice::from_raw_parts(IN_BASE as *const u8, n);

    // Hint initial output buffer from trailing ISIZE (clamped to 64 MiB so a hostile ISIZE
    // cannot force a huge allocation upfront).
    let hint_isize = u32::from_le_bytes([data[n - 4], data[n - 3], data[n - 2], data[n - 1]]) as usize;
    let init_cap = hint_isize.min(64 * 1024 * 1024).max(n.saturating_mul(2).min(64 * 1024 * 1024)).max(4096);
    if !grow_out(init_cap, 0) {
        return -1;
    }

    let mut pos = 0usize;
    let mut out_len = 0usize;
    let mut lit = HuffTable::empty();
    let mut dist = HuffTable::empty();
    let mut cl_tbl = HuffTable::empty();

    // Support one or more concatenated RFC 1952 gzip members
    while pos < n {
        if pos + 18 > n {
            return -2;
        }
        if data[pos] != 0x1f || data[pos + 1] != 0x8b || data[pos + 2] != 8 {
            return -2;
        }
        let flg = data[pos + 3];
        if (flg & 0xe0) != 0 {
            return -2;
        }
        pos += 10; // ID1, ID2, CM, FLG, MTIME(4), XFL, OS

        if (flg & 0x04) != 0 {
            // FEXTRA
            if pos + 2 > n {
                return -2;
            }
            let xlen = u16::from_le_bytes([data[pos], data[pos + 1]]) as usize;
            pos += 2;
            if pos + xlen > n {
                return -2;
            }
            pos += xlen;
        }
        if (flg & 0x08) != 0 {
            // FNAME
            while pos < n && data[pos] != 0 {
                pos += 1;
            }
            if pos >= n {
                return -2;
            }
            pos += 1;
        }
        if (flg & 0x10) != 0 {
            // FCOMMENT
            while pos < n && data[pos] != 0 {
                pos += 1;
            }
            if pos >= n {
                return -2;
            }
            pos += 1;
        }
        if (flg & 0x02) != 0 {
            // FHCRC
            if pos + 2 > n {
                return -2;
            }
            pos += 2;
        }

        let member_start = out_len;
        let mut br = BitReader::new(data, pos);

        loop {
            let bfinal = match br.read_bits(1) {
                Some(v) => v,
                None => return -2,
            };
            let btype = match br.read_bits(2) {
                Some(v) => v,
                None => return -2,
            };

            if btype == 0 {
                // Stored block
                let bp = br.byte_pos();
                if bp + 4 > n {
                    return -2;
                }
                let len = u16::from_le_bytes([data[bp], data[bp + 1]]) as usize;
                let nlen = u16::from_le_bytes([data[bp + 2], data[bp + 3]]) as usize;
                if (len ^ nlen) != 0xffff {
                    return -2;
                }
                let start = bp + 4;
                if start + len > n {
                    return -2;
                }
                if len > 0 {
                    if out_len + len > OUT_CAP && !grow_out(out_len + len, out_len) {
                        return -1;
                    }
                    ptr::copy_nonoverlapping(
                        data.as_ptr().add(start),
                        (OUT_BASE as *mut u8).add(out_len),
                        len,
                    );
                    out_len += len;
                }
                br = BitReader::new(data, start + len);
            } else if btype == 1 || btype == 2 {
                if btype == 1 {
                    build_fixed_tables(&mut lit, &mut dist);
                } else {
                    let hlit = match br.read_bits(5) {
                        Some(v) => (v as usize) + 257,
                        None => return -2,
                    };
                    let hdist = match br.read_bits(5) {
                        Some(v) => (v as usize) + 1,
                        None => return -2,
                    };
                    let hclen = match br.read_bits(4) {
                        Some(v) => (v as usize) + 4,
                        None => return -2,
                    };
                    if hlit > 286 || hdist > 32 {
                        return -2;
                    }
                    let mut cl_lens = [0u8; 19];
                    for i in 0..hclen {
                        cl_lens[CL_ORDER[i]] = match br.read_bits(3) {
                            Some(v) => v as u8,
                            None => return -2,
                        };
                    }
                    if !cl_tbl.build(&cl_lens, false) {
                        return -2;
                    }
                    let total = hlit + hdist;
                    let mut lens = [0u8; 318];
                    let mut idx = 0usize;
                    while idx < total {
                        let sym = match br.decode(&cl_tbl) {
                            Some(v) => v,
                            None => return -2,
                        };
                        if sym < 16 {
                            lens[idx] = sym as u8;
                            idx += 1;
                        } else if sym == 16 {
                            if idx == 0 {
                                return -2;
                            }
                            let rep = match br.read_bits(2) {
                                Some(v) => (v as usize) + 3,
                                None => return -2,
                            };
                            if idx + rep > total {
                                return -2;
                            }
                            let prev = lens[idx - 1];
                            for _ in 0..rep {
                                lens[idx] = prev;
                                idx += 1;
                            }
                        } else if sym == 17 {
                            let rep = match br.read_bits(3) {
                                Some(v) => (v as usize) + 3,
                                None => return -2,
                            };
                            if idx + rep > total {
                                return -2;
                            }
                            for _ in 0..rep {
                                lens[idx] = 0;
                                idx += 1;
                            }
                        } else if sym == 18 {
                            let rep = match br.read_bits(7) {
                                Some(v) => (v as usize) + 11,
                                None => return -2,
                            };
                            if idx + rep > total {
                                return -2;
                            }
                            for _ in 0..rep {
                                lens[idx] = 0;
                                idx += 1;
                            }
                        } else {
                            return -2;
                        }
                    }
                    if lens[256] == 0 {
                        return -2;
                    }
                    if !lit.build(&lens[..hlit], false) {
                        return -2;
                    }
                    if !dist.build(&lens[hlit..total], true) {
                        return -2;
                    }
                }

                // Decode symbols
                loop {
                    let sym = match br.decode(&lit) {
                        Some(v) => v,
                        None => return -2,
                    };
                    if sym < 256 {
                        if out_len >= OUT_CAP && !grow_out(out_len + 1, out_len) {
                            return -1;
                        }
                        *(OUT_BASE as *mut u8).add(out_len) = sym as u8;
                        out_len += 1;
                    } else if sym == 256 {
                        break;
                    } else if sym <= 285 {
                        let li = (sym - 257) as usize;
                        let extra_l = match br.read_bits(LEN_EXTRA[li] as u32) {
                            Some(v) => v as usize,
                            None => return -2,
                        };
                        let length = (LEN_BASE[li] as usize) + extra_l;
                        let dsym = match br.decode(&dist) {
                            Some(v) => v,
                            None => return -2,
                        };
                        if dsym >= 30 {
                            return -2;
                        }
                        let di = dsym as usize;
                        let extra_d = match br.read_bits(DIST_EXTRA[di] as u32) {
                            Some(v) => v as usize,
                            None => return -2,
                        };
                        let distance = (DIST_BASE[di] as usize) + extra_d;
                        let member_len = out_len - member_start;
                        if distance == 0 || distance > member_len {
                            return -2;
                        }
                        if out_len + length > OUT_CAP && !grow_out(out_len + length, out_len) {
                            return -1;
                        }
                        let base = OUT_BASE as *mut u8;
                        let dst = base.add(out_len);
                        let src = base.add(out_len - distance);
                        if distance >= length {
                            ptr::copy_nonoverlapping(src, dst, length);
                        } else if distance == 1 {
                            ptr::write_bytes(dst, *src, length);
                        } else {
                            let mut k = 0usize;
                            while k < length {
                                *dst.add(k) = *src.add(k);
                                k += 1;
                            }
                        }
                        out_len += length;
                    } else {
                        return -2;
                    }
                }
            } else {
                return -2;
            }

            if bfinal != 0 {
                break;
            }
        }

        let bp = br.byte_pos();
        if bp + 8 > n {
            return -2;
        }
        let want_crc = u32::from_le_bytes([data[bp], data[bp + 1], data[bp + 2], data[bp + 3]]);
        let want_isize = u32::from_le_bytes([data[bp + 4], data[bp + 5], data[bp + 6], data[bp + 7]]);
        let member_bytes = core::slice::from_raw_parts(
            (OUT_BASE as *const u8).add(member_start),
            out_len - member_start,
        );
        if ((out_len - member_start) as u32) != want_isize {
            return -2;
        }
        if crc32(member_bytes) != want_crc {
            return -2;
        }
        pos = bp + 8;
    }

    if out_len > i32::MAX as usize {
        return -1;
    }
    out_len as i32
}

// ---- Type 1 font cipher restoration (T1X1 -> .pfb) ------------------------------------

#[inline(always)]
fn read_uvar(data: &[u8], i: &mut usize) -> Option<usize> {
    let mut n = 0usize;
    let mut sh = 0u32;
    loop {
        if *i >= data.len() || sh >= 35 {
            return None;
        }
        let c = data[*i];
        *i += 1;
        n = n.checked_add(((c & 0x7f) as usize).checked_shl(sh)?)?;
        if (c & 0x80) == 0 {
            return Some(n);
        }
        sh += 7;
    }
}

#[inline(always)]
fn t1_enc(buf: &mut [u8], mut r: u32) {
    for b in buf.iter_mut() {
        let c = (*b ^ ((r >> 8) as u8)) as u32;
        *b = c as u8;
        r = c.wrapping_add(r).wrapping_mul(52845).wrapping_add(22719) & 0xffff;
    }
}

#[no_mangle]
pub unsafe extern "C" fn t1x_restore(n: usize) -> i32 {
    if n < 5 || IN_BASE == 0 || n > IN_CAP {
        return -2;
    }
    let data = core::slice::from_raw_parts(IN_BASE as *const u8, n);
    if &data[0..4] != b"T1X1" {
        return -2;
    }

    let mut i = 4usize;
    let seg_count = match read_uvar(data, &mut i) {
        Some(v) => v,
        None => return -2,
    };

    // First pass: validate structure and compute exact output size
    let segs_start = i;
    let mut total = 0usize;
    for _ in 0..seg_count {
        if i >= n {
            return -2;
        }
        let t = data[i];
        i += 1;
        let seg_len = match read_uvar(data, &mut i) {
            Some(v) => v,
            None => return -2,
        };
        let nr = match read_uvar(data, &mut i) {
            Some(v) => v,
            None => return -2,
        };
        let mut prev = 0usize;
        for _ in 0..nr {
            let gap = match read_uvar(data, &mut i) {
                Some(v) => v,
                None => return -2,
            };
            let rlen = match read_uvar(data, &mut i) {
                Some(v) => v,
                None => return -2,
            };
            let a = match prev.checked_add(gap) {
                Some(v) => v,
                None => return -2,
            };
            let end = match a.checked_add(rlen) {
                Some(v) => v,
                None => return -2,
            };
            if t == 2 && end > seg_len {
                return -2;
            }
            prev = end;
        }
        if i.checked_add(seg_len).map_or(true, |e| e > n) {
            return -2;
        }
        i += seg_len;
        let add = if t == 3 { 2 } else { match seg_len.checked_add(6) { Some(v) => v, None => return -2 } };
        total = match total.checked_add(add) {
            Some(v) => v,
            None => return -2,
        };
    }

    if total > i32::MAX as usize {
        return -1;
    }
    if !grow_out(total, 0) {
        return -1;
    }
    let out = core::slice::from_raw_parts_mut(OUT_BASE as *mut u8, total);

    // Second pass: write segments and re-apply Type 1 ciphers
    let mut i = segs_start;
    let mut o = 0usize;
    for _ in 0..seg_count {
        let t = data[i];
        i += 1;
        let seg_len = read_uvar(data, &mut i).unwrap_or(0);
        let nr = read_uvar(data, &mut i).unwrap_or(0);
        let ranges_start = i;
        for _ in 0..nr {
            let _ = read_uvar(data, &mut i);
            let _ = read_uvar(data, &mut i);
        }
        let d_start = i;
        i += seg_len;

        out[o] = 0x80;
        out[o + 1] = t;
        if t == 3 {
            o += 2;
            continue;
        }
        let le = (seg_len as u32).to_le_bytes();
        out[o + 2] = le[0];
        out[o + 3] = le[1];
        out[o + 4] = le[2];
        out[o + 5] = le[3];
        o += 6;
        out[o..o + seg_len].copy_from_slice(&data[d_start..d_start + seg_len]);
        if t == 2 {
            let mut ri = ranges_start;
            let mut prev = 0usize;
            for _ in 0..nr {
                let gap = read_uvar(data, &mut ri).unwrap_or(0);
                let rlen = read_uvar(data, &mut ri).unwrap_or(0);
                let a = prev + gap;
                t1_enc(&mut out[o + a..o + a + rlen], 4330);
                prev = a + rlen;
            }
            t1_enc(&mut out[o..o + seg_len], 55665);
        }
        o += seg_len;
    }

    total as i32
}
