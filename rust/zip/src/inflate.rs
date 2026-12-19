//! Raw RFC 1951 DEFLATE inflater with 9-bit primary + secondary Huffman lookup tables.

use core::ptr;
use crate::{grow_out, out_ptr};

const PRIMARY_BITS: u32 = 9;
const PRIMARY_SIZE: usize = 1 << PRIMARY_BITS; // 512
const PRIMARY_MASK: u64 = (PRIMARY_SIZE as u64) - 1;
const SUB_FLAG: u32 = 0x8000_0000;
const SUB_CAP: usize = 1024;

pub struct HuffTable {
    primary: [u32; PRIMARY_SIZE],
    sub: [u32; SUB_CAP],
}

impl HuffTable {
    pub const fn empty() -> Self {
        Self {
            primary: [0u32; PRIMARY_SIZE],
            sub: [0u32; SUB_CAP],
        }
    }

    pub fn build(&mut self, lengths: &[u8], allow_empty: bool) -> bool {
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
    fn new(data: &'a [u8]) -> Self {
        Self { data, pos: 0, bits: 0, nbits: 0 }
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

/// Inflate raw DEFLATE stream `src` into `OUT` starting at `out_start`, never exceeding `max_out`
/// bytes for this entry. Returns `Ok(written_bytes)` or `Err(code)` (-1 OOM, -2 corrupt, -5 too large).
pub unsafe fn inflate_into_out(
    src: &[u8],
    out_start: usize,
    max_entry_out: usize,
    lit: &mut HuffTable,
    dist: &mut HuffTable,
    cl_tbl: &mut HuffTable,
) -> Result<usize, i32> {
    let mut br = BitReader::new(src);
    let mut produced = 0usize;

    loop {
        let bfinal = match br.read_bits(1) { Some(v) => v, None => return Err(-2) };
        let btype = match br.read_bits(2) { Some(v) => v, None => return Err(-2) };

        if btype == 0 {
            let p = br.byte_pos();
            if p + 4 > src.len() {
                return Err(-2);
            }
            let len = u16::from_le_bytes([src[p], src[p + 1]]) as usize;
            let nlen = u16::from_le_bytes([src[p + 2], src[p + 3]]) as usize;
            if (len ^ nlen) != 0xffff || p + 4 + len > src.len() {
                return Err(-2);
            }
            if produced.saturating_add(len) > max_entry_out {
                return Err(-5);
            }
            let total_need = out_start + produced + len;
            if !grow_out(total_need, out_start + produced) {
                return Err(-1);
            }
            if len > 0 {
                ptr::copy_nonoverlapping(
                    src.as_ptr().add(p + 4),
                    out_ptr().add(out_start + produced),
                    len,
                );
                produced += len;
            }
            br.pos = p + 4 + len;
        } else if btype == 1 || btype == 2 {
            if btype == 1 {
                build_fixed_tables(lit, dist);
            } else {
                let hlit = match br.read_bits(5) { Some(v) => (v as usize) + 257, None => return Err(-2) };
                let hdist = match br.read_bits(5) { Some(v) => (v as usize) + 1, None => return Err(-2) };
                let hclen = match br.read_bits(4) { Some(v) => (v as usize) + 4, None => return Err(-2) };
                if hlit > 286 || hdist > 30 {
                    return Err(-2);
                }
                let mut cl_lens = [0u8; 19];
                for i in 0..hclen {
                    cl_lens[CL_ORDER[i]] = match br.read_bits(3) { Some(v) => v as u8, None => return Err(-2) };
                }
                if !cl_tbl.build(&cl_lens, false) {
                    return Err(-2);
                }
                let total_codes = hlit + hdist;
                let mut lengths = [0u8; 316];
                let mut idx = 0usize;
                while idx < total_codes {
                    let sym = match br.decode(cl_tbl) { Some(v) => v, None => return Err(-2) };
                    if sym < 16 {
                        lengths[idx] = sym as u8;
                        idx += 1;
                    } else if sym == 16 {
                        if idx == 0 { return Err(-2); }
                        let rep = match br.read_bits(2) { Some(v) => (v as usize) + 3, None => return Err(-2) };
                        if idx + rep > total_codes { return Err(-2); }
                        let prev = lengths[idx - 1];
                        for _ in 0..rep { lengths[idx] = prev; idx += 1; }
                    } else if sym == 17 {
                        let rep = match br.read_bits(3) { Some(v) => (v as usize) + 3, None => return Err(-2) };
                        if idx + rep > total_codes { return Err(-2); }
                        for _ in 0..rep { lengths[idx] = 0; idx += 1; }
                    } else if sym == 18 {
                        let rep = match br.read_bits(7) { Some(v) => (v as usize) + 11, None => return Err(-2) };
                        if idx + rep > total_codes { return Err(-2); }
                        for _ in 0..rep { lengths[idx] = 0; idx += 1; }
                    } else {
                        return Err(-2);
                    }
                }
                if lengths[256] == 0 {
                    return Err(-2);
                }
                if !lit.build(&lengths[..hlit], false) {
                    return Err(-2);
                }
                if !dist.build(&lengths[hlit..total_codes], true) {
                    return Err(-2);
                }
            }

            loop {
                let sym = match br.decode(lit) { Some(v) => v, None => return Err(-2) };
                if sym < 256 {
                    if produced >= max_entry_out {
                        return Err(-5);
                    }
                    let pos = out_start + produced;
                    if !grow_out(pos + 1, pos) {
                        return Err(-1);
                    }
                    *out_ptr().add(pos) = sym as u8;
                    produced += 1;
                } else if sym == 256 {
                    break;
                } else {
                    let lidx = (sym - 257) as usize;
                    if lidx >= 29 {
                        return Err(-2);
                    }
                    let extra = match br.read_bits(LEN_EXTRA[lidx] as u32) { Some(v) => v as usize, None => return Err(-2) };
                    let mlen = (LEN_BASE[lidx] as usize) + extra;

                    let dsym = match br.decode(dist) { Some(v) => v as usize, None => return Err(-2) };
                    if dsym >= 30 {
                        return Err(-2);
                    }
                    let dextra = match br.read_bits(DIST_EXTRA[dsym] as u32) { Some(v) => v as usize, None => return Err(-2) };
                    let mdist = (DIST_BASE[dsym] as usize) + dextra;
                    if mdist == 0 || mdist > produced {
                        return Err(-2);
                    }
                    if produced.saturating_add(mlen) > max_entry_out {
                        return Err(-5);
                    }
                    let dst_off = out_start + produced;
                    if !grow_out(dst_off + mlen, dst_off) {
                        return Err(-1);
                    }
                    let base = out_ptr();
                    if mdist >= mlen {
                        ptr::copy_nonoverlapping(base.add(dst_off - mdist), base.add(dst_off), mlen);
                    } else if mdist == 1 {
                        let b = *base.add(dst_off - 1);
                        ptr::write_bytes(base.add(dst_off), b, mlen);
                    } else {
                        let mut k = 0usize;
                        while k < mlen {
                            *base.add(dst_off + k) = *base.add(dst_off - mdist + k);
                            k += 1;
                        }
                    }
                    produced += mlen;
                }
            }
        } else {
            return Err(-2);
        }

        if bfinal != 0 {
            break;
        }
    }

    Ok(produced)
}
