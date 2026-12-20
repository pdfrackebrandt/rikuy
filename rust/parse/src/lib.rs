//! Rikuy's incremental LaTeX parser in Rust (RUST-PLAN B2b).
//!
//! Full parseJS parity plus 8 persistent spliced slots that re-parse only the
//! touched top-level children of the `document` environment on an edit and shift
//! downstream child offsets in place.

#![no_std]

extern crate alloc;

mod alloc_impl;
mod parser;
mod tables;

use alloc::vec::Vec;
use core::arch::wasm32;

use alloc_impl::FreeListAlloc;
use parser::{ChildMeta, DocMeta, Parser};
use tables::Tables;

#[global_allocator]
static ALLOC: FreeListAlloc = FreeListAlloc;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    wasm32::unreachable()
}

const NUM_SLOTS: usize = 8;

struct Slot {
    text: Vec<u16>,
    parsed: bool,
    user_ver: u64,
    doc: DocMeta,
    children: Vec<ChildMeta>,
}

impl Slot {
    const fn new() -> Self {
        Self {
            text: Vec::new(),
            parsed: false,
            user_ver: 0,
            doc: DocMeta::empty(),
            children: Vec::new(),
        }
    }

    fn clear(&mut self) {
        self.text.clear();
        self.parsed = false;
        self.user_ver = 0;
        self.doc = DocMeta::empty();
        self.children.clear();
    }
}

static mut TABLES: Tables = Tables::new();
static mut INPUT: Vec<u16> = Vec::new();
static mut BYTES8: Vec<u8> = Vec::new();
static mut OUT: Vec<i32> = Vec::new();
static mut SLOTS: [Slot; NUM_SLOTS] = [
    Slot::new(),
    Slot::new(),
    Slot::new(),
    Slot::new(),
    Slot::new(),
    Slot::new(),
    Slot::new(),
    Slot::new(),
];

#[no_mangle]
pub unsafe extern "C" fn parse_text(n: u32) -> *mut u16 {
    let n = n as usize;
    let buf = &mut *(&raw mut INPUT);
    if buf.len() < n {
        buf.resize(n, 0);
    }
    buf.as_mut_ptr()
}

#[no_mangle]
pub unsafe extern "C" fn parse_text8(n: u32) -> *mut u8 {
    let n = n as usize;
    let buf = &mut *(&raw mut BYTES8);
    if buf.len() < n {
        buf.resize(n, 0);
    }
    buf.as_mut_ptr()
}

#[no_mangle]
pub unsafe extern "C" fn parse_utf8(nb: u32, units: u32) -> i32 {
    let nb = nb as usize;
    let units = units as usize;
    let b8 = &*(&raw const BYTES8);
    if nb > b8.len() {
        return -1;
    }
    let inp = &mut *(&raw mut INPUT);
    if inp.len() < units {
        inp.resize(units, 0);
    }
    let mut k = 0usize;
    let mut q = 0usize;
    while k < nb {
        let c = b8[k] as u32;
        if c < 0x80 {
            if q >= units {
                return -1;
            }
            inp[q] = c as u16;
            q += 1;
            k += 1;
            continue;
        }
        let (mut cp, len) = if (c & 0xE0) == 0xC0 {
            (c & 0x1F, 2usize)
        } else if (c & 0xF0) == 0xE0 {
            (c & 0x0F, 3usize)
        } else if (c & 0xF8) == 0xF0 {
            (c & 0x07, 4usize)
        } else {
            return -1;
        };
        if k + len > nb {
            return -1;
        }
        for t in 1..len {
            let d = b8[k + t] as u32;
            if (d & 0xC0) != 0x80 {
                return -1;
            }
            cp = (cp << 6) | (d & 0x3F);
        }
        k += len;
        if cp >= 0x10000 {
            if q + 2 > units {
                return -1;
            }
            cp -= 0x10000;
            inp[q] = (0xD800 + (cp >> 10)) as u16;
            inp[q + 1] = (0xDC00 + (cp & 0x3FF)) as u16;
            q += 2;
        } else {
            if q >= units {
                return -1;
            }
            inp[q] = cp as u16;
            q += 1;
        }
    }
    if q == units { units as i32 } else { -1 }
}

#[no_mangle]
pub unsafe extern "C" fn parse_tables(n: u32) -> i32 {
    let n = n as usize;
    let inp = &*(&raw const INPUT);
    if n > inp.len() {
        return 0;
    }
    let tables = &mut *(&raw mut TABLES);
    if tables.load_tables(&inp[..n]) {
        // Invalidate all slots since tables changed
        let slots = &mut *(&raw mut SLOTS);
        for s in slots.iter_mut() {
            s.parsed = false;
        }
        1
    } else {
        0
    }
}

#[no_mangle]
pub unsafe extern "C" fn parse_user(n: u32) -> i32 {
    let n = n as usize;
    let inp = &*(&raw const INPUT);
    if n > inp.len() {
        return 0;
    }
    let tables = &mut *(&raw mut TABLES);
    if tables.load_user(&inp[..n]) { 1 } else { 0 }
}

#[no_mangle]
pub unsafe extern "C" fn parse_out() -> *const i32 {
    let out = &*(&raw const OUT);
    out.as_ptr()
}

/// Stateless whole-document parse of INPUT[0..n].
/// Output format: identical to core_parse (no mode prefix).
#[no_mangle]
pub unsafe extern "C" fn parse_whole(n: u32) -> i32 {
    let n = n as usize;
    let tables = &*(&raw const TABLES);
    let inp = &*(&raw const INPUT);
    if !tables.ok || n > inp.len() {
        return -1;
    }
    let out = &mut *(&raw mut OUT);
    out.clear();
    let want = 1024 + n / 4;
    if out.capacity() < want {
        out.reserve(want - out.len());
    }
    let mut p = Parser::new(&inp[..n], tables, out, false);
    p.run();
    if p.bail {
        return -1;
    }
    out.len() as i32
}

unsafe fn full_parse_slot(slot: &mut Slot, tables: &Tables, out: &mut Vec<i32>) -> i32 {
    out.clear();
    let want = 1024 + slot.text.len() / 4;
    if out.capacity() < want {
        out.reserve(want - out.len());
    }
    // Mode 0 = full tree
    out.push(0);
    let mut p = Parser::new(&slot.text, tables, out, true);
    p.run();
    if p.bail {
        slot.parsed = false;
        slot.children.clear();
        slot.doc = DocMeta::empty();
        return -1;
    }
    slot.doc = p.doc;
    slot.children = p.children;
    slot.user_ver = tables.user_ver;
    slot.parsed = true;
    out.len() as i32
}

/// Load INPUT[0..n] into slot, parse whole, and cache document children for future splices.
/// Output starts with mode = 0 (full tree).
#[no_mangle]
pub unsafe extern "C" fn slot_set(slot_id: u32, n: u32) -> i32 {
    let sid = slot_id as usize;
    let n = n as usize;
    let tables = &*(&raw const TABLES);
    let inp = &*(&raw const INPUT);
    if !tables.ok || sid >= NUM_SLOTS || n > inp.len() {
        return -1;
    }
    let slot = &mut (*(&raw mut SLOTS))[sid];
    slot.text.clear();
    slot.text.extend_from_slice(&inp[..n]);
    let out = &mut *(&raw mut OUT);
    full_parse_slot(slot, tables, out)
}

/// Apply splice (start, deleted, inserted) where inserted units sit in INPUT[0..inserted].
/// Output starts with mode = 1 (incremental delta) or mode = 0 (full tree fallback).
#[no_mangle]
pub unsafe extern "C" fn slot_splice(
    slot_id: u32,
    start: u32,
    deleted: u32,
    inserted: u32,
) -> i32 {
    let sid = slot_id as usize;
    let st = start as usize;
    let del = deleted as usize;
    let ins = inserted as usize;
    let tables = &*(&raw const TABLES);
    let inp = &*(&raw const INPUT);
    if !tables.ok || sid >= NUM_SLOTS || ins > inp.len() {
        return -1;
    }
    let slot = &mut (*(&raw mut SLOTS))[sid];
    if st + del > slot.text.len() {
        return -1;
    }

    // Splice slot.text in place
    let old_len = slot.text.len();
    let new_len = old_len - del + ins;
    if ins > del {
        slot.text.resize(new_len, 0);
        slot.text.copy_within(st + del..old_len, st + ins);
    } else if ins < del {
        slot.text.copy_within(st + del..old_len, st + ins);
        slot.text.truncate(new_len);
    }
    if ins > 0 {
        slot.text[st..st + ins].copy_from_slice(&inp[..ins]);
    }

    let out = &mut *(&raw mut OUT);

    // Attempt incremental re-parse if slot is valid and userSigs unchanged
    if slot.parsed && slot.user_ver == tables.user_ver && slot.doc.incr_ok() {
        if let Some((lo, hi, delta, new_doc_es, new_doc_e, new_children)) = Parser::run_doc_incr(
            &slot.text,
            tables,
            out,
            &slot.doc,
            &slot.children,
            start as i32,
            deleted as i32,
            inserted as i32,
        ) {
            slot.doc.doc_es = new_doc_es;
            slot.doc.doc_e = new_doc_e;
            // Shift downstream children and splice in new_children
            if delta != 0 {
                for c in &mut slot.children[hi..] {
                    c.s += delta;
                    c.e += delta;
                }
            }
            slot.children.splice(lo..hi, new_children);
            return out.len() as i32;
        }
    }

    // Fallback to full re-parse of the slot
    full_parse_slot(slot, tables, out)
}

#[no_mangle]
pub unsafe extern "C" fn slot_drop(slot_id: u32) {
    let sid = slot_id as usize;
    if sid < NUM_SLOTS {
        (*(&raw mut SLOTS))[sid].clear();
    }
}
