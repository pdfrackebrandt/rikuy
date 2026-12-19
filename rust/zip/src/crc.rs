//! Slicing-by-4 IEEE 802.3 CRC-32 (lazily initialized, zero binary bloat).

static mut CRC_T: [[u32; 256]; 4] = [[0; 256]; 4];
static mut CRC_INIT: bool = false;

unsafe fn init_crc() {
    if CRC_INIT {
        return;
    }
    let mut i = 0usize;
    while i < 256 {
        let mut c = i as u32;
        let mut k = 0;
        while k < 8 {
            c = if (c & 1) != 0 { 0xedb8_8320 ^ (c >> 1) } else { c >> 1 };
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

pub unsafe fn crc32(data: &[u8]) -> u32 {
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
