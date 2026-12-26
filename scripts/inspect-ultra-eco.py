#!/usr/bin/env python3
"""Read-only inspector for 'Modo Ultra Economia' in PokeIdleMulti.dll inside PokeIdleDeck-v2026.11.20.exe."""
import os
import struct
import sys
import zlib

EXE = "/mnt/c/Users/tauan/Downloads/PokeIdleDeck-v2026.11.20.exe"
SIG = bytes.fromhex("8b1202b96a612038727b930214d7a03213f5b9e6efae3318ee3b2dce24b36aae")


def read_7bit_str(buf, pos):
    length = 0
    shift = 0
    while True:
        b = buf[pos]
        pos += 1
        length |= (b & 0x7F) << shift
        if not (b & 0x80):
            break
        shift += 7
    return buf[pos : pos + length].decode("utf-8", "replace"), pos + length


def extract_dll(data, target_name="PokeIdleMulti.dll"):
    idx = data.find(SIG)
    if idx < 8:
        raise RuntimeError("Single-file bundle signature not found")
    hdr_off = struct.unpack_from("<q", data, idx - 8)[0]
    major, minor, count = struct.unpack_from("<IIi", data, hdr_off)
    pos = hdr_off + 12
    _, pos = read_7bit_str(data, pos)
    if major >= 2:
        pos += 8 * 5
    for _ in range(count):
        off, size = struct.unpack_from("<qq", data, pos)
        pos += 16
        comp_size = struct.unpack_from("<q", data, pos)[0] if major >= 6 else 0
        if major >= 6:
            pos += 8
        pos += 1
        rel_path, pos = read_7bit_str(data, pos)
        if rel_path == target_name:
            chunk = data[off : off + comp_size] if comp_size > 0 else data[off : off + size]
            if comp_size > 0:
                for wbits in (15, -15, 31):
                    try:
                        return zlib.decompress(chunk, wbits)
                    except zlib.error:
                        continue
            return chunk
    raise RuntimeError(f"{target_name} not found in bundle")


def extract_dotnet_us(dll):
    bsjb = dll.find(b"BSJB")
    if bsjb < 0:
        return []
    ver_len = struct.unpack_from("<I", dll, bsjb + 12)[0]
    pos = bsjb + 16 + ver_len + 2
    n_streams = struct.unpack_from("<H", dll, pos)[0]
    pos += 2
    us = b""
    for _ in range(n_streams):
        off, size = struct.unpack_from("<II", dll, pos)
        pos += 8
        end = dll.index(b"\x00", pos)
        name = dll[pos:end].decode("ascii", "replace")
        pos = (end + 4) & ~3
        if name == "#US":
            us = dll[bsjb + off : bsjb + off + size]
            break
    out, pos, n = [], 1, len(us)
    while pos < n:
        b = us[pos]
        if (b & 0x80) == 0:
            length, pos = b, pos + 1
        elif (b & 0xC0) == 0x80:
            length, pos = ((b & 0x3F) << 8) | us[pos + 1], pos + 2
        elif (b & 0xE0) == 0xC0:
            length, pos = ((b & 0x1F) << 24) | (us[pos + 1] << 16) | (us[pos + 2] << 8) | us[pos + 3], pos + 4
        else:
            break
        if length <= 0 or pos + length > n:
            break
        raw = us[pos : pos + length]
        pos += length
        if len(raw) >= 2:
            out.append(raw[:-1].decode("utf-16le", "replace"))
    return out


def main():
    if not os.path.exists(EXE):
        print("EXE nao encontrado:", EXE)
        sys.exit(1)
    dll = extract_dll(open(EXE, "rb").read())
    print(f"PokeIdleMulti.dll: {len(dll)} bytes")
    kws = ("modo-ultra", "cfg-ultra", "disable-background", "__deckfps", "__deckspritems", "emulation.setemulatedmedia")
    for i, s in enumerate(extract_dotnet_us(dll)):
        if any(k in s.lower() for k in kws):
            print(f"  [US#{i}] {s!r}")


if __name__ == "__main__":
    main()
