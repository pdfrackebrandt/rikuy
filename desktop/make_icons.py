#!/usr/bin/env python3
"""Make the Tauri 2 desktop bundle icons from Rikuy's own clean-room app icon.

The source is build/icons/icon-512.png, drawn by build/icons/make.py (the italic R of Rikuy's
wordmark and its caret; no outside asset). This script only rescales that PNG and packs the
Windows .ico and macOS .icns containers, so every desktop icon is the same mark as the PWA's.

Writes desktop/src-tauri/icons/ (the names Tauri 2's bundler reads, wired in
desktop/src-tauri/tauri.conf.json bundle.icon):

  32x32.png          Windows/Linux window & small icon
  128x128.png        Linux/macOS icon
  128x128@2x.png     256 px, Retina
  icon.png           512 px, the source Tauri and Linux desktops use
  icon.ico           Windows: 16, 24, 32, 48, 64, 128 and 256 px
  icon.icns          macOS: 16 px to 1024 px (512 @2x)

Usage:
  python3 desktop/make_icons.py           regenerate the icons (Python standard library only)
  python3 desktop/make_icons.py --check   verify the icons (standard library only)

The icons are generated output. .github/workflows/desktop.yml runs this script before
bundling (and checks the result), so a build never fails on a missing icon and needs nothing
beyond Python 3. The PNG codec and bicubic resampler below use only the standard library, so the
output is the same on every runner.
"""
import os, struct, sys, zlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, 'build', 'icons', 'icon-512.png')
OUT = os.path.join(HERE, 'src-tauri', 'icons')
PNG_MAGIC = b'\x89PNG\r\n\x1a\n'

PNGS = {'32x32.png': 32, '128x128.png': 128, '128x128@2x.png': 256, 'icon.png': 512}
ICO_SIZES = [16, 24, 32, 48, 64, 128, 256]
# ICNS chunk type -> pixel size (PNG payloads, read by macOS 10.7 and later)
ICNS_TYPES = {b'icp4': 16, b'icp5': 32, b'icp6': 64, b'ic07': 128, b'ic08': 256, b'ic09': 512,
              b'ic10': 1024, b'ic11': 32, b'ic12': 64, b'ic13': 256, b'ic14': 512}



def read_png(path):
    d = open(path, 'rb').read()
    assert d[:8] == b'\x89PNG\r\n\x1a\n'
    i, idat, hdr = 8, b'', None
    while i < len(d):
        n = struct.unpack('>I', d[i:i+4])[0]; t = d[i+4:i+8]
        if t == b'IHDR': hdr = struct.unpack('>IIBBBBB', d[i+8:i+21])
        elif t == b'IDAT': idat += d[i+8:i+8+n]
        i += 12 + n
    w, h, depth, ctype, comp, filt, inter = hdr
    assert (depth, ctype, inter) == (8, 6, 0), hdr
    raw = zlib.decompress(idat)
    bpp, stride = 4, w * 4
    rows, prev = [], bytearray(stride)
    p = 0
    for y in range(h):
        f = raw[p]; line = bytearray(raw[p+1:p+1+stride]); p += 1 + stride
        for x in range(stride):
            a = line[x-bpp] if x >= bpp else 0
            b = prev[x]
            c = prev[x-bpp] if x >= bpp else 0
            if f == 1: line[x] = (line[x] + a) & 255
            elif f == 2: line[x] = (line[x] + b) & 255
            elif f == 3: line[x] = (line[x] + (a + b) // 2) & 255
            elif f == 4:
                pp = a + b - c
                pa, pb, pc = abs(pp - a), abs(pp - b), abs(pp - c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                line[x] = (line[x] + pr) & 255
        rows.append(line); prev = line
    return w, h, rows

def write_png(w, h, rows):
    def chunk(t, b):
        return struct.pack('>I', len(b)) + t + b + struct.pack('>I', zlib.crc32(t + b) & 0xffffffff)
    raw = b''.join(b'\x00' + bytes(r) for r in rows)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))

def _cubic(t):
    t = abs(t); a = -0.5
    if t < 1: return (a + 2) * t**3 - (a + 3) * t**2 + 1
    if t < 2: return a * t**3 - 5 * a * t**2 + 8 * a * t - 4 * a
    return 0.0

def _weights(src, dst):
    # PIL-style bicubic with antialiasing support when downscaling
    scale = src / dst
    fs = scale if scale > 1 else 1.0
    support = 2.0 * fs
    out = []
    for xx in range(dst):
        center = (xx + 0.5) * scale
        xmin = max(0, int(center - support + 0.5))
        xmax = min(src, int(center + support + 0.5))
        ws = [_cubic((x + 0.5 - center) / fs) for x in range(xmin, xmax)]
        s = sum(ws)
        out.append((xmin, [w / s for w in ws]))
    return out

def resize(w, h, rows, size):
    if size == w: return rows
    # premultiply
    pm = []
    for r in rows:
        o = []
        for x in range(w):
            rr, g, b, a = r[4*x:4*x+4]
            o.append((rr * a, g * a, b * a, a * 255))
        pm.append(o)
    wx = _weights(w, size)
    # horizontal
    tmp = []
    for y in range(h):
        row = pm[y]; o = []
        for xmin, ws in wx:
            acc = [0.0, 0.0, 0.0, 0.0]
            for k, wt in enumerate(ws):
                px = row[xmin + k]
                for c in range(4): acc[c] += px[c] * wt
            o.append(acc)
        tmp.append(o)
    wy = _weights(h, size)
    out = []
    for ymin, ws in wy:
        line = bytearray()
        for x in range(size):
            acc = [0.0, 0.0, 0.0, 0.0]
            for k, wt in enumerate(ws):
                px = tmp[ymin + k][x]
                for c in range(4): acc[c] += px[c] * wt
            a = acc[3] / 255.0
            A = max(0, min(255, int(round(a))))
            if a > 0:
                rgb = [max(0, min(255, int(round(v / a)))) for v in acc[:3]]
            else:
                rgb = [0, 0, 0]
            line += bytes(rgb + [A])
        out.append(line)
    return out

def png_size(data):
    """(width, height) from a PNG's IHDR, or raise ValueError."""
    if data[:8] != PNG_MAGIC or data[12:16] != b'IHDR':
        raise ValueError('not a PNG')
    return struct.unpack('>II', data[16:24])


def ico_entries(data):
    """[(width, height, payload_bytes)] of a Windows .ico."""
    reserved, kind, count = struct.unpack('<HHH', data[:6])
    if reserved != 0 or kind != 1 or count == 0:
        raise ValueError('not an ICO')
    out = []
    for k in range(count):
        e = data[6 + 16 * k:22 + 16 * k]
        w, h = e[0] or 256, e[1] or 256
        size, off = struct.unpack('<II', e[8:16])
        out.append((w, h, data[off:off + size]))
    return out


def icns_entries(data):
    """[(type, payload_bytes)] of an .icns file."""
    if data[:4] != b'icns':
        raise ValueError('not an ICNS')
    total = struct.unpack('>I', data[4:8])[0]
    if total != len(data):
        raise ValueError('ICNS length mismatch')
    out, i = [], 8
    while i < len(data):
        t = data[i:i + 4]
        n = struct.unpack('>I', data[i + 4:i + 8])[0]
        if n < 8 or i + n > len(data):
            raise ValueError('bad ICNS chunk')
        out.append((t, data[i + 8:i + n]))
        i += n
    return out


def check():
    problems = []
    for name, size in PNGS.items():
        p = os.path.join(OUT, name)
        if not os.path.exists(p):
            problems.append(name + ' missing'); continue
        try:
            if png_size(open(p, 'rb').read()) != (size, size):
                problems.append(f'{name} is not {size}x{size}')
        except (ValueError, struct.error) as e:
            problems.append(f'{name}: {e}')
    p = os.path.join(OUT, 'icon.ico')
    if not os.path.exists(p):
        problems.append('icon.ico missing')
    else:
        try:
            have = sorted(w for w, h, _ in ico_entries(open(p, 'rb').read()))
            for s in ICO_SIZES:
                if s not in have:
                    problems.append(f'icon.ico lacks {s}x{s}')
        except (ValueError, struct.error, IndexError) as e:
            problems.append(f'icon.ico: {e}')
    p = os.path.join(OUT, 'icon.icns')
    if not os.path.exists(p):
        problems.append('icon.icns missing')
    else:
        try:
            have = {t for t, _ in icns_entries(open(p, 'rb').read())}
            for t in (b'ic07', b'ic08', b'ic09', b'ic10'):
                if t not in have:
                    problems.append('icon.icns lacks ' + t.decode())
        except (ValueError, struct.error) as e:
            problems.append(f'icon.icns: {e}')
    for m in problems:
        print('desktop icons:', m, file=sys.stderr)
    if problems:
        print('run: python3 desktop/make_icons.py', file=sys.stderr)
        return 1
    print('desktop icons: ok (' + ', '.join(sorted(os.listdir(OUT))) + ')')
    return 0


def make_ico(frames):
    """A Windows .ico holding PNG-compressed frames (Vista and later), written directly so the
    encoding is fixed."""
    head = struct.pack('<HHH', 0, 1, len(frames))
    off = 6 + 16 * len(frames)
    entries, blobs = b'', b''
    for size, data in frames:
        entries += struct.pack('<BBBBHHII', size % 256, size % 256, 0, 0, 1, 32, len(data), off)
        blobs += data
        off += len(data)
    return head + entries + blobs


def make_icns(chunks):
    body = b''.join(t + struct.pack('>I', len(d) + 8) + d for t, d in chunks)
    return b'icns' + struct.pack('>I', len(body) + 8) + body


def generate():
    w, h, rows = read_png(SRC)
    if (w, h) != (512, 512):
        sys.exit(f'{SRC} is {w}x{h}, expected 512x512')

    os.makedirs(OUT, exist_ok=True)
    cache = {}

    def png(size):
        if size not in cache:
            cache[size] = write_png(size, size, rows if size == 512 else resize(w, h, rows, size))
        return cache[size]

    files = {name: png(size) for name, size in PNGS.items()}
    files['icon.ico'] = make_ico([(s, png(s)) for s in ICO_SIZES])
    order = [b'icp4', b'icp5', b'ic11', b'icp6', b'ic12', b'ic07', b'ic13', b'ic08', b'ic14', b'ic09', b'ic10']
    files['icon.icns'] = make_icns([(t, png(ICNS_TYPES[t])) for t in order])
    for name in sorted(files):
        with open(os.path.join(OUT, name), 'wb') as f:
            f.write(files[name])
        print(name, len(files[name]), 'bytes')
    return check()


if __name__ == '__main__':
    sys.exit(check() if '--check' in sys.argv[1:] else generate())
