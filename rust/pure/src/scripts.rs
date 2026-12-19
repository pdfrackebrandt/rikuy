//! src/scripts.js scriptsIn (count): proseOf + script counting.

use alloc::vec::Vec;
use crate::{decode_cp, is_ascii_alpha, is_js_ws, is_line_term, uni_class};

#[inline]
fn is_han(cp: u32) -> bool {
    matches!(
        cp,
        0x2E80..=0x2FDF
            | 0x3005..=0x3007
            | 0x3021..=0x3029
            | 0x3400..=0x4DBF
            | 0x4E00..=0x9FFF
            | 0xF900..=0xFAFF
    )
}

#[inline]
fn is_arabic(cp: u32) -> bool {
    matches!(
        cp,
        0x0600..=0x06FF
            | 0x0750..=0x077F
            | 0x08A0..=0x08FF
            | 0xFB50..=0xFDFF
            | 0xFE70..=0xFEFF
    )
}

// Returns 0..13 for INDIC + MORE scripts in BY_CHAR order, or 255 if none.
#[inline]
fn indic_or_more(cp: u32) -> u8 {
    match cp {
        0x0900..=0x0963 | 0x0966..=0x097F | 0xA8E0..=0xA8FF => 0, // devanagari
        0x0980..=0x09FF => 1,                                     // bengali
        0x0A00..=0x0A7F => 2,                                     // gurmukhi
        0x0A80..=0x0AFF => 3,                                     // gujarati
        0x0B00..=0x0B7F => 4,                                     // odia
        0x0B80..=0x0BFF => 5,                                     // tamil
        0x0C00..=0x0C7F => 6,                                     // telugu
        0x0C80..=0x0CFF => 7,                                     // kannada
        0x0D00..=0x0D7F => 8,                                     // malayalam
        0x3040..=0x30FF | 0x31F0..=0x31FF | 0xFF66..=0xFF9F => 9, // japanese
        0x1100..=0x11FF | 0x3130..=0x318F | 0xAC00..=0xD7AF => 10, // korean
        0x0590..=0x05FF | 0xFB1D..=0xFB4F => 11,                  // hebrew
        0x0E00..=0x0E7F => 12,                                    // thai
        0x0D80..=0x0DFF => 13,                                    // sinhala
        _ => 255,
    }
}

#[inline]
fn starts_with_ascii(s: &[u16], i: usize, pat: &[u8]) -> bool {
    if i + pat.len() > s.len() {
        return false;
    }
    for k in 0..pat.len() {
        if s[i + k] != pat[k] as u16 {
            return false;
        }
    }
    true
}

// proseOf(t) = stripComments(t)
//   .replace(/\\(begin|end)\s*\{[^}]{0,200}\}/g, ' ')
//   .replace(/\\[A-Za-z@]+\*?/g, ' ')
//   .replace(/\$\$[^$]*\$\$|\$[^$\n]*\$/g, ' ');
fn prose_of(src: &[u16]) -> Vec<u16> {
    let n = src.len();
    // Pass 1: stripComments + \(begin|end)\s*\{[^}]{0,200}\} + \[A-Za-z@]+\*?
    // First strip comments into buf1 so \begin across a removed comment matches JS exactly.
    let mut buf1 = Vec::with_capacity(n);
    let mut i = 0;
    while i < n {
        if src[i] == b'%' as u16 && (i == 0 || src[i - 1] != b'\\' as u16) {
            i += 1;
            while i < n && !is_line_term(src[i]) {
                i += 1;
            }
            continue;
        }
        buf1.push(src[i]);
        i += 1;
    }
    // Pass 2: replace \(begin|end)\s*\{[^}]{0,200}\} with ' '
    let mut buf2 = Vec::with_capacity(buf1.len());
    let m = buf1.len();
    i = 0;
    while i < m {
        if buf1[i] == b'\\' as u16 {
            let cmd_len = if starts_with_ascii(&buf1, i + 1, b"begin") {
                5
            } else if starts_with_ascii(&buf1, i + 1, b"end") {
                3
            } else {
                0
            };
            if cmd_len > 0 {
                let mut k = i + 1 + cmd_len;
                while k < m && is_js_ws(buf1[k]) {
                    k += 1;
                }
                if k < m && buf1[k] == b'{' as u16 {
                    k += 1;
                    let limit = (k + 200).min(m);
                    let mut close = None;
                    while k <= limit && k < m {
                        if buf1[k] == b'}' as u16 {
                            close = Some(k + 1);
                            break;
                        }
                        k += 1;
                    }
                    if let Some(end) = close {
                        buf2.push(b' ' as u16);
                        i = end;
                        continue;
                    }
                }
            }
        }
        buf2.push(buf1[i]);
        i += 1;
    }
    // Pass 3: replace \[A-Za-z@]+\*? with ' '
    buf1.clear();
    let m = buf2.len();
    i = 0;
    while i < m {
        if buf2[i] == b'\\' as u16 && i + 1 < m && (is_ascii_alpha(buf2[i + 1]) || buf2[i + 1] == b'@' as u16) {
            let mut k = i + 2;
            while k < m && (is_ascii_alpha(buf2[k]) || buf2[k] == b'@' as u16) {
                k += 1;
            }
            if k < m && buf2[k] == b'*' as u16 {
                k += 1;
            }
            buf1.push(b' ' as u16);
            i = k;
            continue;
        }
        buf1.push(buf2[i]);
        i += 1;
    }
    // Pass 4: replace \$\$[^$]*\$\$|\$[^$\n]*\$ with ' '
    buf2.clear();
    let m = buf1.len();
    i = 0;
    while i < m {
        if buf1[i] == b'$' as u16 {
            if i + 1 < m && buf1[i + 1] == b'$' as u16 {
                // $$[^$]*$$
                let mut k = i + 2;
                while k < m && buf1[k] != b'$' as u16 {
                    k += 1;
                }
                if k + 1 < m && buf1[k] == b'$' as u16 && buf1[k + 1] == b'$' as u16 {
                    buf2.push(b' ' as u16);
                    i = k + 2;
                    continue;
                }
                // Fallback to second alternative: $[^$\n]*$ matches "$$" itself!
                buf2.push(b' ' as u16);
                i += 2;
                continue;
            } else {
                // $[^$\n]*$
                let mut k = i + 1;
                while k < m && buf1[k] != b'$' as u16 && buf1[k] != b'\n' as u16 {
                    k += 1;
                }
                if k < m && buf1[k] == b'$' as u16 {
                    buf2.push(b' ' as u16);
                    i = k + 1;
                    continue;
                }
            }
        }
        buf2.push(buf1[i]);
        i += 1;
    }
    buf2
}

pub fn run(src: &[u16]) -> Vec<i32> {
    let prose = prose_of(src);
    // [chinese, arabic, letters, order_len, (idx, count) * order_len]
    let mut counts = [0i32; 17];
    let mut order = [0u8; 14];
    let mut order_len = 0usize;
    let n = prose.len();
    let mut i = 0;
    while i < n {
        let (cp, w) = decode_cp(&prose, i);
        i += w;
        if is_han(cp) {
            counts[0] += 1;
            counts[2] += 1;
        } else if is_arabic(cp) {
            if uni_class(cp) == 1 {
                counts[1] += 1;
                counts[2] += 1;
            }
        } else {
            let idx = indic_or_more(cp);
            if idx != 255 {
                let cl = uni_class(cp);
                if cl == 1 || cl == 2 {
                    if counts[3 + idx as usize] == 0 {
                        order[order_len] = idx;
                        order_len += 1;
                    }
                    counts[3 + idx as usize] += 1;
                    counts[2] += 1;
                }
            } else if uni_class(cp) == 1 {
                counts[2] += 1;
            }
        }
    }
    let mut out = Vec::with_capacity(4 + order_len * 2);
    out.push(counts[0]);
    out.push(counts[1]);
    out.push(counts[2]);
    out.push(order_len as i32);
    for k in 0..order_len {
        let idx = order[k] as usize;
        out.push(idx as i32);
        out.push(counts[3 + idx]);
    }
    out
}
