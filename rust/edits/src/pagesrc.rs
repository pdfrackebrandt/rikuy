use alloc::vec::Vec;

use crate::{
    blank_comments, eq_ascii, group_end, is_cmd_letter, is_js_ws, preamble_end,
    starts_with_ascii, GROUP_LIMIT,
};
use crate::preamble::{parse_kv_into, scan_packages};

struct Place {
    kind: i32, // 0 = pkg, 1 = call
    s: i32,
    e: i32,
    at_s: i32,
    at_e: i32,
    ls: i32,
    le: i32,
}

// Record layout per place (sorted by s ascending):
// [kind (0=pkg, 1=call), s, e, at_s (-1 if null), at_e, ls (-1 for call), le, kv_count,
//   then kv_count * 6 ints]
pub(crate) fn scan_geometry_places(src: &[u16], end_arg: i32) -> (Vec<i32>, Vec<u16>) {
    let end = if end_arg < -1 {
        preamble_end(src)
    } else {
        end_arg
    };
    if end < 0 {
        return (Vec::new(), Vec::new());
    }
    let end_u = src.len().min(end as usize);
    let mut places: Vec<Place> = Vec::new();

    // 1. First \usepackage{geometry} with exactly 1 package name == "geometry"
    let (pk_out, pk_pool) = scan_packages(src, end);
    let mut q = 0usize;
    while q < pk_out.len() {
        let cmd = pk_out[q];
        let s = pk_out[q + 1];
        let e = pk_out[q + 2];
        let ls = pk_out[q + 3];
        let le = pk_out[q + 4];
        let os = pk_out[q + 5];
        let oe = pk_out[q + 6];
        let ncount = pk_out[q + 9] as usize;
        if cmd == 0 && ncount == 1 {
            let ss = pk_out[q + 12] as usize;
            let se = pk_out[q + 13] as usize;
            if eq_ascii(&pk_pool[ss..se], b"geometry") {
                places.push(Place {
                    kind: 0,
                    s,
                    e,
                    at_s: os,
                    at_e: oe,
                    ls,
                    le,
                });
                break;
            }
        }
        q += 10 + ncount * 4;
    }

    // 2. All \geometry{...} calls in pre = stripComments(src.slice(0, end))
    let pre = blank_comments(&src[..end_u]);
    let mut pos = 0usize;
    let mut n = 0usize;
    while pos + 9 <= pre.len() && n < 200 {
        if pre[pos] != b'\\' as u16
            || !starts_with_ascii(&pre, pos + 1, b"geometry")
            || (pos + 9 < pre.len() && is_cmd_letter(pre[pos + 9]))
        {
            pos += 1;
            continue;
        }
        n += 1;
        let m_start = pos;
        let mut i = pos + 9;
        pos = i;
        while i < pre.len() && is_js_ws(pre[i]) && i - m_start < 40 {
            i += 1;
        }
        if i >= pre.len() || pre[i] != b'{' as u16 {
            continue;
        }
        let z = group_end(&pre, i, GROUP_LIMIT, true);
        if z < 0 {
            continue;
        }
        places.push(Place {
            kind: 1,
            s: m_start as i32,
            e: z,
            at_s: (i + 1) as i32,
            at_e: z - 1,
            ls: -1,
            le: -1,
        });
        pos = z as usize;
    }

    // Stable sort by s ascending (insertion sort; places.len() is tiny)
    for i in 1..places.len() {
        let mut j = i;
        while j > 0 && places[j - 1].s > places[j].s {
            places.swap(j - 1, j);
            j -= 1;
        }
    }

    let mut out = Vec::new();
    let mut pool = Vec::new();
    for p in places {
        out.push(p.kind);
        out.push(p.s);
        out.push(p.e);
        out.push(p.at_s);
        out.push(p.at_e);
        out.push(p.ls);
        out.push(p.le);
        let kvc_idx = out.len();
        out.push(0);
        if p.at_s >= 0 {
            let before = out.len();
            parse_kv_into(
                &src[p.at_s as usize..p.at_e as usize],
                p.at_s,
                &mut out,
                &mut pool,
            );
            out[kvc_idx] = ((out.len() - before) / 6) as i32;
        }
    }
    (out, pool)
}
