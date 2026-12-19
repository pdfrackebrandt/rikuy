//! src/spell/words.js wordsIn: single-pass UTF-16 word scanner.

use alloc::vec::Vec;
use crate::{decode_cp, is_js_ws, uni_class};

const MAX_WORD: usize = 64;
pub const NEEDS_CASE_FLAG: i32 = 0x4000_0000;

#[inline]
fn is_lead_trim(c: u16) -> bool {
    matches!(
        c,
        0x0028 // (
            | 0x0022 // "
            | 0x201C // “
            | 0x2018 // ‘
            | 0x0027 // '
            | 0x005B // [
            | 0x007B // {
            | 0x003C // <
    )
}

#[inline]
fn is_trail_trim(c: u16) -> bool {
    matches!(
        c,
        0x0029 // )
            | 0x0022 // "
            | 0x201D // ”
            | 0x2019 // ’
            | 0x0027 // '
            | 0x005D // ]
            | 0x007D // }
            | 0x003E // >
            | 0x002E // .
            | 0x002C // ,
            | 0x003B // ;
            | 0x003A // :
            | 0x0021 // !
            | 0x003F // ?
    )
}

#[inline]
fn is_word_core(cp: u32) -> bool {
    if cp == 0x00AD {
        return true;
    }
    let cl = uni_class(cp);
    cl == 1 || cl == 2
}

#[inline]
fn is_word_joiner(c: u16) -> bool {
    c == 0x0027 || c == 0x2019 || c == 0x002D || c == 0x2010
}

// ADDRESS = /:\/\/|^www\.|@|[\\/_=]|\p{L}\.\p{L}{2,}/u
fn is_address(s: &[u16]) -> bool {
    let n = s.len();
    // ^www\.
    if n >= 4
        && s[0] == b'w' as u16
        && s[1] == b'w' as u16
        && s[2] == b'w' as u16
        && s[3] == b'.' as u16
    {
        return true;
    }
    let mut i = 0;
    let mut prev_letter = false;
    while i < n {
        let u = s[i];
        if u == b'@' as u16
            || u == b'\\' as u16
            || u == b'/' as u16
            || u == b'_' as u16
            || u == b'=' as u16
        {
            return true;
        }
        if u == b':' as u16 && i + 2 < n && s[i + 1] == b'/' as u16 && s[i + 2] == b'/' as u16 {
            return true;
        }
        if u == b'.' as u16 && prev_letter {
            // Check \p{L}{2,} right after '.'
            let mut k = i + 1;
            if k < n {
                let (cp1, w1) = decode_cp(s, k);
                if uni_class(cp1) == 1 {
                    k += w1;
                    if k < n {
                        let (cp2, _) = decode_cp(s, k);
                        if uni_class(cp2) == 1 {
                            return true;
                        }
                    }
                }
            }
            prev_letter = false;
            i += 1;
            continue;
        }
        let (cp, w) = decode_cp(s, i);
        prev_letter = uni_class(cp) == 1;
        i += w;
    }
    false
}

pub fn run(s: &[u16]) -> Vec<i32> {
    let n = s.len();
    let mut out = Vec::with_capacity((n / 4).min(4096));
    let mut pos = 0;
    while pos < n {
        while pos < n && is_js_ws(s[pos]) {
            pos += 1;
        }
        if pos >= n {
            break;
        }
        let cs = pos;
        while pos < n && !is_js_ws(s[pos]) {
            pos += 1;
        }
        let ce = pos;
        if ce - cs > 2 * MAX_WORD {
            continue;
        }
        // Trim leading and trailing punctuation
        let mut ts = cs;
        while ts < ce && is_lead_trim(s[ts]) {
            ts += 1;
        }
        let mut te = ce;
        while te > ts && is_trail_trim(s[te - 1]) {
            te -= 1;
        }
        if te - ts > 3 && is_address(&s[ts..te]) {
            continue;
        }
        // Scan WORD = /[\p{L}\p{M}\u00AD]+(?:['’\-‐][\p{L}\p{M}\u00AD]+)*/gu inside [cs, ce)
        let mut i = cs;
        while i < ce {
            let (cp, w) = decode_cp(s, i);
            if !is_word_core(cp) {
                i += w;
                continue;
            }
            let ws = i;
            let mut has_non_ascii = cp >= 128;
            let mut has_upper = cp >= b'A' as u32 && cp <= b'Z' as u32;
            let mut has_lower = cp >= b'a' as u32 && cp <= b'z' as u32;
            i += w;
            loop {
                while i < ce {
                    let (cp2, w2) = decode_cp(s, i);
                    if !is_word_core(cp2) {
                        break;
                    }
                    if cp2 >= 128 {
                        has_non_ascii = true;
                    } else if cp2 >= b'A' as u32 && cp2 <= b'Z' as u32 {
                        has_upper = true;
                    } else if cp2 >= b'a' as u32 && cp2 <= b'z' as u32 {
                        has_lower = true;
                    }
                    i += w2;
                }
                if i < ce && is_word_joiner(s[i]) && i + 1 < ce {
                    let (cp2, w2) = decode_cp(s, i + 1);
                    if is_word_core(cp2) {
                        if s[i] >= 128 || cp2 >= 128 {
                            has_non_ascii = true;
                        }
                        if cp2 >= b'A' as u32 && cp2 <= b'Z' as u32 {
                            has_upper = true;
                        } else if cp2 >= b'a' as u32 && cp2 <= b'z' as u32 {
                            has_lower = true;
                        }
                        i += 1 + w2;
                        continue;
                    }
                }
                break;
            }
            let we = i;
            let wlen = we - ws;
            if wlen < 2 || wlen > MAX_WORD {
                continue;
            }
            // /\p{N}/u.test(text[ws - 1] || '') || /\p{N}/u.test(text[we] || '')
            if ws > 0 && uni_class(s[ws - 1] as u32) == 3 {
                continue;
            }
            if we < n && uni_class(s[we] as u32) == 3 {
                continue;
            }
            if !has_non_ascii {
                if has_upper && !has_lower {
                    continue;
                }
                out.push(ws as i32);
                out.push(we as i32);
            } else {
                out.push(ws as i32);
                out.push((we as i32) | NEEDS_CASE_FLAG);
            }
        }
    }
    out
}
