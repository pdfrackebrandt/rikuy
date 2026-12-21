//! Command/label search & ranking engine (RUST-PLAN B-UI Phase 2).
//!
//! Matches src/commands.js search() 1-for-1:
//! - Case folding, NFD combining diacritic stripping (U+0300..U+036F),
//!   non-[a-z0-9+] -> space, [a-z][0-9] split, trim
//! - Up to 8 query words
//! - Word-start prefix matching, exact-name/first-word bonuses, word-count penalty
//! - Initials matching ("toc", "tc")
//! - In-order subsequence matching from first letter ("tbl", "insrt", "eqn")
//! - Recency boost (8 - min(4, r) / 2, tracked as integer score2 = score * 2)
//! - Deterministic tie-breaking by (score2 desc, order asc, cmd_idx asc)

use alloc::vec::Vec;
use crate::{rd_i32, rd_u16, rd_u32, set_out, wr_i32, wr_u32};

/// Fold UTF-8 bytes (already NFD-normalized by caller if non-ASCII) into ASCII [a-z0-9+ ]
/// with combining marks U+0300..U+036F removed, non-[a-z0-9+] collapsed to single spaces,
/// [a-z][0-9] split by a space, and leading/trailing spaces trimmed.
fn fold_bytes(src: &[u8], out: &mut Vec<u8>) {
    out.clear();
    let mut i = 0;
    let n = src.len();
    let mut pending_space = false;

    while i < n {
        let b = src[i];
        // Strip UTF-8 encoding of U+0300..U+036F:
        // U+0300..U+033F => 0xCC 0x80..0xBF
        // U+0340..U+036F => 0xCD 0x80..0xAF
        if i + 1 < n {
            let b1 = src[i + 1];
            if (b == 0xCC && (0x80..=0xBF).contains(&b1))
                || (b == 0xCD && (0x80..=0xAF).contains(&b1))
            {
                i += 2;
                continue;
            }
        }
        i += 1;

        let ch = if b.is_ascii_uppercase() { b + 32 } else { b };
        if ch.is_ascii_lowercase() || ch.is_ascii_digit() || ch == b'+' {
            if pending_space && !out.is_empty() {
                out.push(b' ');
            } else if ch.is_ascii_digit() {
                if let Some(&prev) = out.last() {
                    if prev.is_ascii_lowercase() {
                        out.push(b' ');
                    }
                }
            }
            pending_space = false;
            out.push(ch);
        } else if !out.is_empty() {
            pending_space = true;
        }
    }
}

/// True iff w's letters appear in order in p, starting from p's first letter, with w.len() >= 2.
#[inline]
fn in_order(w: &[u8], p: &[u8]) -> bool {
    if w.len() < 2 || p.is_empty() || p[0] != w[0] {
        return false;
    }
    let mut k = 0;
    for &ch in p {
        if ch == w[k] {
            k += 1;
            if k == w.len() {
                return true;
            }
        }
    }
    false
}

/// Score a single folded command name against query words.
fn score_name(
    f: &[u8],
    words: &[&[u8]],
    words_joined: &[u8],
    own: i32,
    parts_buf: &mut Vec<(usize, usize)>,
) -> i32 {
    if f.is_empty() {
        return 0;
    }
    parts_buf.clear();
    let mut start = 0;
    for (idx, &b) in f.iter().enumerate() {
        if b == b' ' {
            parts_buf.push((start, idx));
            start = idx + 1;
        }
    }
    parts_buf.push((start, f.len()));
    let n_parts = parts_buf.len();
    let n_words = words.len();

    // 1. Word-start prefix match for every query word
    let mut all_prefix = true;
    for &w in words {
        let mut found = false;
        for &(a, b) in parts_buf.iter() {
            if f[a..b].starts_with(w) {
                found = true;
                break;
            }
        }
        if !found {
            all_prefix = false;
            break;
        }
    }
    if all_prefix {
        let p0 = &f[parts_buf[0].0..parts_buf[0].1];
        let whole = if f == words_joined {
            4
        } else if p0.starts_with(words[0]) {
            2
        } else {
            1
        };
        let pen = (n_parts as i32 - n_words as i32).min(4);
        return whole * 10 + own - pen;
    }

    // 2. Initials match: single query word of len >= 2 matching first letters of parts from start
    if n_words == 1 && words[0].len() >= 2 && n_parts >= words[0].len() {
        let w = words[0];
        let mut ok = true;
        for (j, &wb) in w.iter().enumerate() {
            let (a, b) = parts_buf[j];
            if a >= b || f[a] != wb {
                ok = false;
                break;
            }
        }
        if ok {
            return 8 + own;
        }
    }

    // 3. Subsequence / fuzzy in-order match from word's first letter
    let mut all_fuzzy = true;
    for &w in words {
        let mut found = false;
        for &(a, b) in parts_buf.iter() {
            let p = &f[a..b];
            if p.starts_with(w) || in_order(w, p) {
                found = true;
                break;
            }
        }
        if !found {
            all_fuzzy = false;
            break;
        }
    }
    if all_fuzzy {
        let pen = (n_parts as i32 - n_words as i32).min(3);
        return 4 + own - pen;
    }

    0
}

pub fn run(buf: &[u8]) -> i32 {
    if buf.len() < 12 {
        return -1;
    }
    let max_hits = rd_u32(buf, 0) as usize;
    let q_len = rd_u32(buf, 4) as usize;
    let n_cmds = rd_u32(buf, 8) as usize;
    if 12 + q_len > buf.len() {
        return -1;
    }

    let mut q_folded = Vec::with_capacity(q_len);
    fold_bytes(&buf[12..12 + q_len], &mut q_folded);

    let mut words: Vec<&[u8]> = Vec::with_capacity(8);
    for w in q_folded.split(|&b| b == b' ') {
        if !w.is_empty() {
            words.push(w);
            if words.len() == 8 {
                break;
            }
        }
    }

    if words.is_empty() || max_hits == 0 || n_cmds == 0 {
        let mut out = Vec::with_capacity(4);
        wr_u32(&mut out, 0);
        set_out(out);
        return 0;
    }

    let mut words_joined = Vec::with_capacity(q_folded.len());
    for (i, w) in words.iter().enumerate() {
        if i > 0 {
            words_joined.push(b' ');
        }
        words_joined.extend_from_slice(w);
    }

    let mut pos = 12 + q_len;
    let mut name_buf = Vec::with_capacity(64);
    let mut parts_buf: Vec<(usize, usize)> = Vec::with_capacity(16);
    // (cmd_idx, score2, order)
    let mut hits: Vec<(u32, i32, i32)> = Vec::new();

    for cmd_idx in 0..n_cmds {
        if pos + 10 > buf.len() {
            return -1;
        }
        let order = rd_i32(buf, pos);
        let recent_idx = rd_i32(buf, pos + 4);
        let n_names = rd_u16(buf, pos + 8) as usize;
        pos += 10;

        let mut best: i32 = 0;
        for name_i in 0..n_names {
            if pos + 2 > buf.len() {
                return -1;
            }
            let nlen = rd_u16(buf, pos) as usize;
            pos += 2;
            if pos + nlen > buf.len() {
                return -1;
            }
            let raw = &buf[pos..pos + nlen];
            pos += nlen;

            fold_bytes(raw, &mut name_buf);
            let own = if name_i == 0 { 5 } else { 0 };
            let sc = score_name(&name_buf, &words, &words_joined, own, &mut parts_buf);
            if sc > best {
                best = sc;
            }
        }

        if best > 0 {
            let bonus2 = if recent_idx >= 0 {
                16 - recent_idx.min(4)
            } else {
                0
            };
            let score2 = best * 2 + bonus2;
            hits.push((cmd_idx as u32, score2, order));
        }
    }

    hits.sort_unstable_by(|a, b| {
        b.1.cmp(&a.1)
            .then_with(|| a.2.cmp(&b.2))
            .then_with(|| a.0.cmp(&b.0))
    });
    if hits.len() > max_hits {
        hits.truncate(max_hits);
    }

    let mut out = Vec::with_capacity(4 + hits.len() * 8);
    wr_u32(&mut out, hits.len() as u32);
    for (idx, score2, _) in hits {
        wr_u32(&mut out, idx);
        wr_i32(&mut out, score2);
    }
    set_out(out);
    0
}
