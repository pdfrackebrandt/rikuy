//! Hardened ZIP reader and writer (central directory validation, ZIP64 GHSA-px8p-9vwx-vf98
//! guard, pre-inflation and streaming size caps, IEEE CRC-32 verification, raw DEFLATE).

use core::ptr;
use crate::{
    aux_ptr, grow_aux, grow_out, out_ptr, set_aux_len,
    crc::crc32,
    deflate::deflate_into_out,
    inflate::{inflate_into_out, HuffTable},
};

pub const ERR_OOM: i32 = -1;
pub const ERR_CORRUPT: i32 = -2;
pub const ERR_BAD_ZIP64: i32 = -3;
pub const ERR_TOO_MANY_ENTRIES: i32 = -4;
pub const ERR_TOO_LARGE_TOTAL: i32 = -5;
pub const ERR_UNSUPPORTED_METHOD: i32 = -6;
pub const ERR_ENCRYPTED: i32 = -7;

#[inline(always)]
fn u16le(b: &[u8], i: usize) -> u16 {
    u16::from_le_bytes([b[i], b[i + 1]])
}

#[inline(always)]
fn u32le(b: &[u8], i: usize) -> u32 {
    u32::from_le_bytes([b[i], b[i + 1], b[i + 2], b[i + 3]])
}

#[inline(always)]
fn u64le(b: &[u8], i: usize) -> u64 {
    u64::from_le_bytes([
        b[i], b[i + 1], b[i + 2], b[i + 3], b[i + 4], b[i + 5], b[i + 6], b[i + 7],
    ])
}

#[inline(always)]
unsafe fn put_u16(p: *mut u8, v: u16) {
    let b = v.to_le_bytes();
    *p = b[0];
    *p.add(1) = b[1];
}

#[inline(always)]
unsafe fn put_u32(p: *mut u8, v: u32) {
    let b = v.to_le_bytes();
    *p = b[0];
    *p.add(1) = b[1];
    *p.add(2) = b[2];
    *p.add(3) = b[3];
}

/// Parse ZIP64 extra field (tag 0x0001) for a central directory entry.
/// Returns Some((uncomp, comp, local_off)) or None if missing/truncated.
fn parse_zip64_extra(
    extra: &[u8],
    uncomp32: u32,
    comp32: u32,
    off32: u32,
) -> Option<(u64, u64, u64)> {
    let mut q = 0usize;
    while q + 4 <= extra.len() {
        let tag = u16le(extra, q);
        let sz = u16le(extra, q + 2) as usize;
        q += 4;
        if q + sz > extra.len() {
            return None;
        }
        if tag == 1 {
            let f = &extra[q..q + sz];
            let mut o = 0usize;
            let uncomp = if uncomp32 == 0xffff_ffff {
                if o + 8 > f.len() { return None; }
                let v = u64le(f, o);
                o += 8;
                v
            } else {
                uncomp32 as u64
            };
            let comp = if comp32 == 0xffff_ffff {
                if o + 8 > f.len() { return None; }
                let v = u64le(f, o);
                o += 8;
                v
            } else {
                comp32 as u64
            };
            let off = if off32 == 0xffff_ffff {
                if o + 8 > f.len() { return None; }
                let v = u64le(f, o);
                o += 8;
                v
            } else {
                off32 as u64
            };
            let _ = o;
            return Some((uncomp, comp, off));
        }
        q += sz;
    }
    None
}

pub const PARTIAL_ERR_BIT: i32 = 0x4000_0000;

pub unsafe fn zip_read(data: &[u8], max_entries: u32, max_total: u64, partial_ok: bool) -> i32 {
    let n = data.len();
    if n < 22 {
        return ERR_CORRUPT;
    }

    // Locate End of Central Directory (EOCD, 0x06054b50)
    let lo = n.saturating_sub(22 + 65535);
    let mut eocd = usize::MAX;
    let mut i = n - 22;
    loop {
        if data[i] == 0x50 && data[i + 1] == 0x4b && data[i + 2] == 5 && data[i + 3] == 6 {
            let cmt_len = u16le(data, i + 20) as usize;
            if i + 22 + cmt_len == n {
                eocd = i;
                break;
            }
            if eocd == usize::MAX {
                eocd = i;
            }
        }
        if i == lo {
            break;
        }
        i -= 1;
    }
    if eocd == usize::MAX {
        return ERR_CORRUPT;
    }

    let mut cd_count = u16le(data, eocd + 10) as u64;
    let mut cd_off = u32le(data, eocd + 16) as u64;
    let cd_size32 = u32le(data, eocd + 12);

    // Handle ZIP64 EOCD if needed
    if cd_count == 0xffff || cd_off == 0xffff_ffff || cd_size32 == 0xffff_ffff {
        if eocd < 20 || u32le(data, eocd - 20) != 0x0706_4b50 {
            return ERR_BAD_ZIP64;
        }
        let z64_off = u64le(data, eocd - 12);
        if z64_off > (n as u64) || (z64_off as usize) + 56 > n {
            return ERR_BAD_ZIP64;
        }
        let z = z64_off as usize;
        if u32le(data, z) != 0x0606_4b50 {
            return ERR_BAD_ZIP64;
        }
        cd_count = u64le(data, z + 32);
        cd_off = u64le(data, z + 48);
    }

    if cd_count > max_entries as u64 {
        return ERR_TOO_MANY_ENTRIES;
    }
    let count = cd_count as usize;
    if count == 0 {
        set_aux_len(0);
        return 0;
    }
    if cd_off > n as u64 {
        return ERR_CORRUPT;
    }

    // Pass 1: Validate every central directory entry BEFORE inflating anything
    let mut p = cd_off as usize;
    let mut declared_total: u64 = 0;
    for _ in 0..count {
        if p + 46 > n || u32le(data, p) != 0x0201_4b50 {
            return ERR_CORRUPT;
        }
        let gp = u16le(data, p + 8);
        let method = u16le(data, p + 10);
        let comp32 = u32le(data, p + 20);
        let uncomp32 = u32le(data, p + 24);
        let nl = u16le(data, p + 28) as usize;
        let xl = u16le(data, p + 30) as usize;
        let cl = u16le(data, p + 32) as usize;
        let off32 = u32le(data, p + 42);

        let next = match p.checked_add(46).and_then(|v| v.checked_add(nl)).and_then(|v| v.checked_add(xl)).and_then(|v| v.checked_add(cl)) {
            Some(v) if v <= n => v,
            _ => return ERR_CORRUPT,
        };

        let (uncomp, comp, l_off) = if comp32 == 0xffff_ffff || uncomp32 == 0xffff_ffff || off32 == 0xffff_ffff {
            match parse_zip64_extra(&data[p + 46 + nl..p + 46 + nl + xl], uncomp32, comp32, off32) {
                Some(v) => v,
                None => return ERR_BAD_ZIP64,
            }
        } else {
            (uncomp32 as u64, comp32 as u64, off32 as u64)
        };

        if (gp & 1) != 0 {
            return ERR_ENCRYPTED;
        }
        if method != 0 && method != 8 {
            return ERR_UNSUPPORTED_METHOD;
        }
        declared_total = declared_total.saturating_add(uncomp);
        if declared_total > max_total {
            return ERR_TOO_LARGE_TOTAL;
        }
        if l_off > n as u64 || comp > n as u64 {
            return ERR_CORRUPT;
        }
        p = next;
    }

    // Reserve AUX for entry index: 5 u32s per entry = 20 bytes/entry
    let aux_bytes = match count.checked_mul(20) {
        Some(v) => v,
        None => return ERR_OOM,
    };
    if !grow_aux(aux_bytes, 0) {
        return ERR_OOM;
    }

    // Pre-size OUT from declared_total (clamped to 64 MiB upfront)
    let hint_out = (declared_total.min(64 * 1024 * 1024) as usize).max(4096);
    if !grow_out(hint_out, 0) {
        return ERR_OOM;
    }

    let mut lit = HuffTable::empty();
    let mut dist = HuffTable::empty();
    let mut cl_tbl = HuffTable::empty();

    // Pass 2: Extract & verify every entry
    let mut p = cd_off as usize;
    let mut out_pos = 0usize;
    let mut actual_total: u64 = 0;

    for idx in 0..count {
        let gp = u16le(data, p + 8);
        let method = u16le(data, p + 10);
        let want_crc = u32le(data, p + 16);
        let comp32 = u32le(data, p + 20);
        let uncomp32 = u32le(data, p + 24);
        let nl = u16le(data, p + 28) as usize;
        let xl = u16le(data, p + 30) as usize;
        let cl = u16le(data, p + 32) as usize;
        let off32 = u32le(data, p + 42);

        let name_off = p + 46;
        let (uncomp, comp, l_off) = if comp32 == 0xffff_ffff || uncomp32 == 0xffff_ffff || off32 == 0xffff_ffff {
            match parse_zip64_extra(&data[name_off + nl..name_off + nl + xl], uncomp32, comp32, off32) {
                Some(v) => v,
                None => return ERR_BAD_ZIP64,
            }
        } else {
            (uncomp32 as u64, comp32 as u64, off32 as u64)
        };
        p = name_off + nl + xl + cl;

        let loff = l_off as usize;
        if loff + 30 > n || u32le(data, loff) != 0x0403_4b50 {
            if partial_ok && idx > 0 { set_aux_len(idx * 20); return PARTIAL_ERR_BIT | (idx as i32); }
            return ERR_CORRUPT;
        }
        let l_nl = u16le(data, loff + 26) as usize;
        let l_xl = u16le(data, loff + 28) as usize;
        let dstart = match loff.checked_add(30).and_then(|v| v.checked_add(l_nl)).and_then(|v| v.checked_add(l_xl)) {
            Some(v) => v,
            None => return ERR_CORRUPT,
        };
        let comp_sz = comp as usize;
        let dend = match dstart.checked_add(comp_sz) {
            Some(v) if v <= n => v,
            _ => return ERR_CORRUPT,
        };

        let is_dir = nl > 0 && data[name_off + nl - 1] == b'/';
        let entry_flags: u32 = (if is_dir { 1 } else { 0 }) | (if (gp & 0x0800) != 0 { 2 } else { 0 });

        let rem = (max_total - actual_total).min(usize::MAX as u64) as usize;
        let data_off = out_pos;
        let produced: usize;

        let mut entry_err = false;
        if method == 0 {
            if comp != uncomp {
                entry_err = true;
                produced = 0;
            } else if comp_sz > rem {
                return ERR_TOO_LARGE_TOTAL;
            } else {
                if comp_sz > 0 {
                    if !grow_out(out_pos + comp_sz, out_pos) {
                        return ERR_OOM;
                    }
                    ptr::copy_nonoverlapping(data.as_ptr().add(dstart), out_ptr().add(out_pos), comp_sz);
                }
                produced = comp_sz;
            }
        } else {
            // method == 8
            match inflate_into_out(&data[dstart..dend], out_pos, rem, &mut lit, &mut dist, &mut cl_tbl) {
                Ok(w) => {
                    produced = w;
                    if (produced as u64) != uncomp {
                        entry_err = true;
                    }
                }
                Err(ERR_OOM) => return ERR_OOM,
                Err(ERR_TOO_LARGE_TOTAL) => return ERR_TOO_LARGE_TOTAL,
                Err(_) => {
                    entry_err = true;
                    produced = 0;
                }
            }
        }

        if !entry_err {
            // Verify CRC-32
            let slice = if produced > 0 {
                core::slice::from_raw_parts(out_ptr().add(data_off), produced)
            } else {
                &[]
            };
            if crc32(slice) != want_crc {
                entry_err = true;
            }
        }

        if entry_err {
            if partial_ok && idx > 0 {
                set_aux_len(idx * 20);
                return PARTIAL_ERR_BIT | (idx as i32);
            }
            return ERR_CORRUPT;
        }

        out_pos += produced;
        actual_total += produced as u64;

        let rec = (aux_ptr() as *mut u32).add(idx * 5);
        *rec = name_off as u32;
        *rec.add(1) = nl as u32;
        *rec.add(2) = data_off as u32;
        *rec.add(3) = produced as u32;
        *rec.add(4) = entry_flags;
    }

    set_aux_len(aux_bytes);
    count as i32
}

/// Write a standard ZIP archive from packed input in `in_data`:
///   u32 count
///   count * { u32 name_len, u32 data_len, u32 level, [u8; name_len], [u8; data_len] }
pub unsafe fn zip_write(in_data: &[u8], dos_time: u32, dos_date: u32) -> i32 {
    if in_data.len() < 4 {
        return ERR_CORRUPT;
    }
    let count = u32le(in_data, 0) as usize;
    if count > 65535 {
        return ERR_TOO_MANY_ENTRIES;
    }

    // Reserve AUX for central directory metadata: 7 u32s per entry = 28 bytes/entry
    let aux_bytes = match count.checked_mul(28) {
        Some(v) => v,
        None => return ERR_OOM,
    };
    if count > 0 && !grow_aux(aux_bytes, 0) {
        return ERR_OOM;
    }

    // Estimate initial OUT size
    let init_out = in_data.len().saturating_add(count * 96 + 64).min(64 * 1024 * 1024);
    if !grow_out(init_out.max(4096), 0) {
        return ERR_OOM;
    }

    let time16 = (dos_time & 0xffff) as u16;
    let date16 = (dos_date & 0xffff) as u16;

    let mut inp = 4usize;
    let mut out_pos = 0usize;

    // Pass 1: Write local file headers + data
    for idx in 0..count {
        if inp + 12 > in_data.len() {
            return ERR_CORRUPT;
        }
        let nl = u32le(in_data, inp) as usize;
        let dl = u32le(in_data, inp + 4) as usize;
        let level = u32le(in_data, inp + 8);
        inp += 12;
        if nl > 65535 || inp + nl + dl > in_data.len() {
            return ERR_CORRUPT;
        }
        let name_off = inp;
        let data_off = inp + nl;
        inp += nl + dl;

        let raw = &in_data[data_off..data_off + dl];
        let crc = crc32(raw);

        let local_off = out_pos;
        let hdr_len = 30 + nl;
        if !grow_out(out_pos + hdr_len + dl, out_pos) {
            return ERR_OOM;
        }

        // Write compressed or stored payload starting at out_pos + hdr_len
        let payload_start = out_pos + hdr_len;
        let (method, comp_len) = if level > 0 && dl >= 8 {
            match deflate_into_out(raw, payload_start) {
                Ok(Some(cl)) => (8u16, cl),
                Ok(None) => {
                    if !grow_out(payload_start + dl, payload_start) {
                        return ERR_OOM;
                    }
                    ptr::copy_nonoverlapping(raw.as_ptr(), out_ptr().add(payload_start), dl);
                    (0u16, dl)
                }
                Err(code) => return code,
            }
        } else {
            if dl > 0 {
                ptr::copy_nonoverlapping(raw.as_ptr(), out_ptr().add(payload_start), dl);
            }
            (0u16, dl)
        };

        // Write Local File Header (30 bytes + name)
        let h = out_ptr().add(local_off);
        put_u32(h, 0x0403_4b50);
        put_u16(h.add(4), 20); // version needed 2.0
        put_u16(h.add(6), 0x0800); // UTF-8 flag
        put_u16(h.add(8), method);
        put_u16(h.add(10), time16);
        put_u16(h.add(12), date16);
        put_u32(h.add(14), crc);
        put_u32(h.add(18), comp_len as u32);
        put_u32(h.add(22), dl as u32);
        put_u16(h.add(26), nl as u16);
        put_u16(h.add(28), 0); // extra len
        if nl > 0 {
            ptr::copy_nonoverlapping(in_data.as_ptr().add(name_off), h.add(30), nl);
        }

        out_pos = payload_start + comp_len;

        // Record CD metadata in AUX
        let rec = (aux_ptr() as *mut u32).add(idx * 7);
        *rec = local_off as u32;
        *rec.add(1) = crc;
        *rec.add(2) = comp_len as u32;
        *rec.add(3) = dl as u32;
        *rec.add(4) = method as u32;
        *rec.add(5) = name_off as u32;
        *rec.add(6) = nl as u32;
    }

    // Pass 2: Central Directory
    let cd_start = out_pos;
    for idx in 0..count {
        let rec = (aux_ptr() as *const u32).add(idx * 7);
        let local_off = *rec;
        let crc = *rec.add(1);
        let comp_len = *rec.add(2);
        let uncomp_len = *rec.add(3);
        let method = *rec.add(4) as u16;
        let name_off = *rec.add(5) as usize;
        let nl = *rec.add(6) as usize;

        let need = out_pos + 46 + nl;
        if !grow_out(need, out_pos) {
            return ERR_OOM;
        }
        let h = out_ptr().add(out_pos);
        put_u32(h, 0x0201_4b50);
        put_u16(h.add(4), 20); // version made by
        put_u16(h.add(6), 20); // version needed
        put_u16(h.add(8), 0x0800); // UTF-8
        put_u16(h.add(10), method);
        put_u16(h.add(12), time16);
        put_u16(h.add(14), date16);
        put_u32(h.add(16), crc);
        put_u32(h.add(20), comp_len);
        put_u32(h.add(24), uncomp_len);
        put_u16(h.add(28), nl as u16);
        put_u16(h.add(30), 0); // extra len
        put_u16(h.add(32), 0); // comment len
        put_u16(h.add(34), 0); // disk start
        put_u16(h.add(36), 0); // internal attr
        put_u32(h.add(38), 0); // external attr
        put_u32(h.add(42), local_off);
        if nl > 0 {
            ptr::copy_nonoverlapping(in_data.as_ptr().add(name_off), h.add(46), nl);
        }
        out_pos += 46 + nl;
    }

    let cd_size = out_pos - cd_start;

    // End of Central Directory (22 bytes)
    if !grow_out(out_pos + 22, out_pos) {
        return ERR_OOM;
    }
    let e = out_ptr().add(out_pos);
    put_u32(e, 0x0605_4b50);
    put_u16(e.add(4), 0);
    put_u16(e.add(6), 0);
    put_u16(e.add(8), count as u16);
    put_u16(e.add(10), count as u16);
    put_u32(e.add(12), cd_size as u32);
    put_u32(e.add(16), cd_start as u32);
    put_u16(e.add(20), 0);
    out_pos += 22;

    out_pos as i32
}
