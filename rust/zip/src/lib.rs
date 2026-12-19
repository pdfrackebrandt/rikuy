//! Rikuy's zip and XML core in Rust (RUST-PLAN B7):
//! hardened ZIP reader & writer (central directory validation, ZIP64 guard, size caps,
//! slicing-by-4 IEEE CRC-32, raw DEFLATE inflate & deflate) and hardened XML reader.
//!
//! No dependencies, no allocator: three growable linear-memory regions (IN, OUT, AUX).

#![no_std]

mod crc;
mod deflate;
mod inflate;
mod xml;
mod zip;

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
static mut AUX_BASE: usize = 0;
static mut AUX_CAP: usize = 0;
static mut AUX_LEN: usize = 0;

const MAX_BUF: usize = 512 * 1024 * 1024;

unsafe fn grow_region(base: *mut usize, cap: *mut usize, need: usize, keep: usize) -> bool {
    let want_min = if need == 0 { 1 } else { need };
    if want_min <= *cap && *base != 0 {
        return true;
    }
    if want_min > MAX_BUF {
        return false;
    }
    let top = wasm32::memory_size(0) * 65536;
    if *base != 0 && *base + *cap == top {
        let target = want_min.max((*cap).saturating_mul(2)).min(MAX_BUF).max(want_min);
        let extra_pages = (target - *cap).div_ceil(65536);
        if wasm32::memory_grow(0, extra_pages) == usize::MAX {
            return false;
        }
        *cap += extra_pages * 65536;
        return true;
    }
    let target = want_min.max((*cap).saturating_mul(2)).max(65536).min(MAX_BUF).max(want_min);
    let pages = target.div_ceil(65536);
    let prev = wasm32::memory_grow(0, pages);
    if prev == usize::MAX {
        return false;
    }
    let new_base = prev * 65536;
    if keep > 0 && *base != 0 {
        ptr::copy_nonoverlapping(*base as *const u8, new_base as *mut u8, keep);
    }
    *base = new_base;
    *cap = pages * 65536;
    true
}

pub unsafe fn grow_out(need: usize, keep: usize) -> bool {
    grow_region(&raw mut OUT_BASE, &raw mut OUT_CAP, need, keep)
}

pub unsafe fn grow_aux(need: usize, keep: usize) -> bool {
    grow_region(&raw mut AUX_BASE, &raw mut AUX_CAP, need, keep)
}

#[inline(always)]
pub unsafe fn out_ptr() -> *mut u8 {
    OUT_BASE as *mut u8
}

#[inline(always)]
pub unsafe fn aux_ptr() -> *mut u8 {
    AUX_BASE as *mut u8
}

#[inline(always)]
pub unsafe fn set_aux_len(n: usize) {
    AUX_LEN = n;
}

// ---- exports --------------------------------------------------------------------------

#[no_mangle]
pub unsafe extern "C" fn prep(n: usize) -> usize {
    if !grow_region(&raw mut IN_BASE, &raw mut IN_CAP, n, 0) {
        return 0;
    }
    IN_BASE
}

#[no_mangle]
pub unsafe extern "C" fn out() -> usize {
    OUT_BASE
}

#[no_mangle]
pub unsafe extern "C" fn aux() -> usize {
    AUX_BASE
}

#[no_mangle]
pub unsafe extern "C" fn aux_len() -> usize {
    AUX_LEN
}

#[no_mangle]
pub unsafe extern "C" fn crc32_buf(n: usize) -> u32 {
    if n == 0 || IN_BASE == 0 || n > IN_CAP {
        return crc::crc32(&[]);
    }
    let data = core::slice::from_raw_parts(IN_BASE as *const u8, n);
    crc::crc32(data)
}

#[no_mangle]
pub unsafe extern "C" fn zip_read(
    n: usize,
    max_entries: u32,
    max_total_lo: u32,
    max_total_hi: u32,
    partial_ok: u32,
) -> i32 {
    if IN_BASE == 0 || n > IN_CAP {
        return zip::ERR_CORRUPT;
    }
    let max_total = (max_total_lo as u64) | ((max_total_hi as u64) << 32);
    let data = core::slice::from_raw_parts(IN_BASE as *const u8, n);
    zip::zip_read(data, max_entries, max_total, partial_ok != 0)
}

#[no_mangle]
pub unsafe extern "C" fn zip_write(n: usize, dos_time: u32, dos_date: u32) -> i32 {
    if IN_BASE == 0 || n > IN_CAP {
        return zip::ERR_CORRUPT;
    }
    let data = core::slice::from_raw_parts(IN_BASE as *const u8, n);
    zip::zip_write(data, dos_time, dos_date)
}

#[no_mangle]
pub unsafe extern "C" fn xml_parse(
    u16_len: usize,
    max_xml: u32,
    max_depth: u32,
    strict: u32,
) -> i32 {
    let byte_len = match u16_len.checked_mul(2) {
        Some(v) => v,
        None => return xml::ERR_XML_TOO_LARGE,
    };
    if IN_BASE == 0 || byte_len > IN_CAP {
        return xml::ERR_OOM;
    }
    let src = if u16_len == 0 {
        &[]
    } else {
        core::slice::from_raw_parts(IN_BASE as *const u16, u16_len)
    };
    xml::xml_parse(src, max_xml, max_depth, strict != 0)
}
