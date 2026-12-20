//! Segregated power-of-2 free-list allocator over wasm32::memory_grow.
//! O(1) alloc/dealloc/realloc with zero external crates and zero leaks across
//! persistent incremental parser slots.

use core::alloc::{GlobalAlloc, Layout};
use core::arch::wasm32;
use core::ptr;

const MIN_SHIFT: usize = 4; // 16 bytes
const NUM_BUCKETS: usize = 26; // 16 B .. 512 MiB
const HEADER: usize = 8; // 8-byte aligned header storing bucket index

static mut BUCKETS: [usize; NUM_BUCKETS] = [0; NUM_BUCKETS];
static mut BUMP_CUR: usize = 0;
static mut BUMP_END: usize = 0;

#[inline]
fn bucket_for(total: usize) -> usize {
    let min_sz = 1usize << MIN_SHIFT;
    if total <= min_sz {
        return 0;
    }
    let ceil_log2 = (usize::BITS - (total - 1).leading_zeros()) as usize;
    ceil_log2 - MIN_SHIFT
}

#[inline]
fn bucket_size(b: usize) -> usize {
    1usize << (b + MIN_SHIFT)
}

unsafe fn bump_alloc(bytes: usize) -> usize {
    if BUMP_CUR == 0 {
        let base = wasm32::memory_size(0) * 65536;
        BUMP_CUR = base;
        BUMP_END = base;
    }
    let aligned = (BUMP_CUR + 7) & !7;
    let Some(end) = aligned.checked_add(bytes) else {
        return 0;
    };
    if end > BUMP_END {
        let need = end - BUMP_END;
        let pages = need.div_ceil(65536).max(8);
        if wasm32::memory_grow(0, pages) == usize::MAX {
            return 0;
        }
        BUMP_END += pages * 65536;
    }
    BUMP_CUR = end;
    aligned
}

pub struct FreeListAlloc;

unsafe impl GlobalAlloc for FreeListAlloc {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        let need = layout.size().max(1);
        let align = layout.align().max(8);
        // Header sits at ptr - 8; for align <= 8, block_start + 8 is 8-byte aligned.
        let total = need.saturating_add(HEADER).saturating_add(align - 8);
        let b = bucket_for(total);
        if b >= NUM_BUCKETS {
            return ptr::null_mut();
        }
        let head = BUCKETS[b];
        let raw = if head != 0 {
            BUCKETS[b] = *(head as *const usize);
            head
        } else {
            let sz = bucket_size(b);
            let p = bump_alloc(sz);
            if p == 0 {
                return ptr::null_mut();
            }
            p
        };
        let payload = if align <= 8 {
            raw + HEADER
        } else {
            let p = (raw + HEADER + align - 1) & !(align - 1);
            // Store raw block address and bucket just before payload
            *((p - 8) as *mut u32) = b as u32;
            *((p - 4) as *mut u32) = raw as u32;
            return p as *mut u8;
        };
        *((payload - 8) as *mut u32) = b as u32;
        *((payload - 4) as *mut u32) = raw as u32;
        payload as *mut u8
    }

    unsafe fn dealloc(&self, ptr: *mut u8, _layout: Layout) {
        if ptr.is_null() {
            return;
        }
        let p = ptr as usize;
        let b = *((p - 8) as *const u32) as usize;
        let raw = *((p - 4) as *const u32) as usize;
        if b < NUM_BUCKETS && raw != 0 {
            *(raw as *mut usize) = BUCKETS[b];
            BUCKETS[b] = raw;
        }
    }

    unsafe fn realloc(&self, ptr: *mut u8, layout: Layout, new_size: usize) -> *mut u8 {
        if ptr.is_null() {
            return self.alloc(Layout::from_size_align_unchecked(new_size, layout.align()));
        }
        let p = ptr as usize;
        let b = *((p - 8) as *const u32) as usize;
        let raw = *((p - 4) as *const u32) as usize;
        let avail = bucket_size(b).saturating_sub(p - raw);
        if new_size <= avail {
            return ptr;
        }
        let new_ptr = self.alloc(Layout::from_size_align_unchecked(new_size, layout.align()));
        if !new_ptr.is_null() {
            ptr::copy_nonoverlapping(ptr, new_ptr, layout.size().min(new_size));
            self.dealloc(ptr, layout);
        }
        new_ptr
    }
}
