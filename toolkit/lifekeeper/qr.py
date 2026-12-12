"""QR codes for short links, with nothing to install: byte mode, medium error correction (level M), versions 1 to 6,
so up to 106 bytes, plenty for a link on the home network. The steps follow ISO/IEC 18004 as Project Nayuki's
QR Code generator lays them out (MIT).

    qr.matrix("http://192.168.1.10:8799/abc")  # rows of True (dark) and False (light)
    qr.svg(link)                                # a picture for the window
    qr.terminal(link)                           # the same code in text, for a dark terminal
"""

# level M, by version: (error correction codewords in each block, number of blocks)
BLOCKS = {1: (10, 1), 2: (16, 1), 3: (26, 1), 4: (18, 2), 5: (24, 2), 6: (16, 4)}
ALIGNMENT = {1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34]}
MASKS = [
    lambda x, y: (x + y) % 2 == 0,
    lambda x, y: y % 2 == 0,
    lambda x, y: x % 3 == 0,
    lambda x, y: (x + y) % 3 == 0,
    lambda x, y: (x // 3 + y // 2) % 2 == 0,
    lambda x, y: x * y % 2 + x * y % 3 == 0,
    lambda x, y: (x * y % 2 + x * y % 3) % 2 == 0,
    lambda x, y: ((x + y) % 2 + x * y % 3) % 2 == 0,
]


def raw_codewords(version):
    """How many 8-bit codewords fit in the modules left after the fixed patterns."""
    modules = (16 * version + 128) * version + 64
    if version >= 2:
        count = version // 7 + 2
        modules -= (25 * count - 10) * count - 55
    return modules // 8


def capacity(version):
    """Bytes of text that fit: the data codewords, less 12 bits for the mode and the length."""
    ecc, blocks = BLOCKS[version]
    return ((raw_codewords(version) - ecc * blocks) * 8 - 12) // 8


def multiply(x, y):
    """Multiplication in GF(256) with the QR polynomial 0x11D."""
    z = 0
    for i in reversed(range(8)):
        z = (z << 1) ^ ((z >> 7) * 0x11D)
        z ^= ((y >> i) & 1) * x
    return z


def divisor(degree):
    """The Reed-Solomon generator polynomial of this degree, highest term left out."""
    result = [0] * (degree - 1) + [1]
    root = 1
    for _ in range(degree):
        for j in range(degree):
            result[j] = multiply(result[j], root)
            if j + 1 < degree:
                result[j] ^= result[j + 1]
        root = multiply(root, 0x02)
    return result


def remainder(data, generator):
    """The error correction codewords for one block."""
    result = [0] * len(generator)
    for byte in data:
        factor = byte ^ result.pop(0)
        result.append(0)
        for i, coefficient in enumerate(generator):
            result[i] ^= multiply(coefficient, factor)
    return result


def codewords(data, version):
    """The text as data codewords (mode, length, bytes, padding), each block's error correction, interleaved."""
    ecc, blocks = BLOCKS[version]
    room = raw_codewords(version) - ecc * blocks
    bits = []

    def put(value, length):
        bits.extend((value >> i) & 1 for i in reversed(range(length)))

    put(0b0100, 4)  # byte mode
    put(len(data), 8)
    for byte in data:
        put(byte, 8)
    put(0, min(4, room * 8 - len(bits)))
    put(0, -len(bits) % 8)
    pad = 0xEC
    while len(bits) < room * 8:
        put(pad, 8)
        pad ^= 0xEC ^ 0x11
    words = [int("".join(map(str, bits[i:i + 8])), 2) for i in range(0, len(bits), 8)]
    each = room // blocks  # at level M every block of versions 1 to 6 has the same length
    assert each * blocks == room
    split = [words[i * each:(i + 1) * each] for i in range(blocks)]
    generator = divisor(ecc)
    checks = [remainder(block, generator) for block in split]
    return [block[i] for i in range(each) for block in split] + [check[i] for i in range(ecc) for check in checks]


def format_bits(put, size, mask):
    """Level M and the mask, with their own error correction, in both places, plus the one always-dark module."""
    data = mask  # level M is 00
    rem = data
    for _ in range(10):
        rem = (rem << 1) ^ ((rem >> 9) * 0x537)
    bits = (data << 10 | rem) ^ 0x5412

    def bit(i):
        return (bits >> i) & 1 == 1

    for i in range(6):
        put(8, i, bit(i))
    put(8, 7, bit(6))
    put(8, 8, bit(7))
    put(7, 8, bit(8))
    for i in range(9, 15):
        put(14 - i, 8, bit(i))
    for i in range(8):
        put(size - 1 - i, 8, bit(i))
    for i in range(8, 15):
        put(8, size - 15 + i, bit(i))
    put(8, size - 8, True)


def penalty(rows):
    """How hard a masked code is to read (lower is better): long runs, 2x2 blocks, finder look-alikes, dark balance."""
    size = len(rows)
    score = 0
    for line in rows + [list(column) for column in zip(*rows)]:
        run, last = 0, None
        for dark in line:
            if dark == last:
                run += 1
            else:
                if run >= 5:
                    score += run - 2
                run, last = 1, dark
        if run >= 5:
            score += run - 2
        text = "".join("1" if dark else "0" for dark in line)
        for pattern in ("10111010000", "00001011101"):
            start = text.find(pattern)
            while start != -1:
                score += 40
                start = text.find(pattern, start + 1)
    for y in range(size - 1):
        for x in range(size - 1):
            if rows[y][x] == rows[y][x + 1] == rows[y + 1][x] == rows[y + 1][x + 1]:
                score += 3
    dark = sum(map(sum, rows))
    total = size * size
    score += ((abs(dark * 20 - total * 10) + total - 1) // total - 1) * 10
    return score


def matrix(text):
    """The QR code for this text: a list of rows, True for a dark module. The quiet zone around it isn't included."""
    data = text.encode("utf-8")
    version = next((v for v in BLOCKS if len(data) <= capacity(v)), None)
    if version is None:
        raise ValueError(f"Too long for a QR code here: {len(data)} bytes, at most {capacity(6)}")
    size = 17 + 4 * version
    modules = [[False] * size for _ in range(size)]
    fixed = [[False] * size for _ in range(size)]

    def put(x, y, dark):
        modules[y][x] = dark
        fixed[y][x] = True

    for i in range(size):  # timing patterns
        put(6, i, i % 2 == 0)
        put(i, 6, i % 2 == 0)
    for cx, cy in ((3, 3), (size - 4, 3), (3, size - 4)):  # finder patterns and their light borders
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                if 0 <= cx + dx < size and 0 <= cy + dy < size:
                    put(cx + dx, cy + dy, max(abs(dx), abs(dy)) not in (2, 4))
    centers = ALIGNMENT[version]
    for i, ax in enumerate(centers):
        for j, ay in enumerate(centers):
            if (i, j) in ((0, 0), (0, len(centers) - 1), (len(centers) - 1, 0)):
                continue  # where the finder patterns are
            for dy in range(-2, 3):
                for dx in range(-2, 3):
                    put(ax + dx, ay + dy, max(abs(dx), abs(dy)) != 1)
    format_bits(put, size, 0)  # keeps the format places free; drawn again once the mask is chosen

    words = codewords(data, version)
    index = 0
    right = size - 1
    while right >= 1:  # two columns at a time, zigzagging up and down from the bottom right
        if right == 6:
            right = 5
        for vertical in range(size):
            for j in range(2):
                x = right - j
                upward = ((right + 1) & 2) == 0
                y = size - 1 - vertical if upward else vertical
                if not fixed[y][x] and index < len(words) * 8:
                    modules[y][x] = ((words[index >> 3] >> (7 - (index & 7))) & 1) == 1
                    index += 1
        right -= 2

    best = None
    for mask, test in enumerate(MASKS):
        trial = [row[:] for row in modules]
        for y in range(size):
            for x in range(size):
                if not fixed[y][x] and test(x, y):
                    trial[y][x] = not trial[y][x]
        format_bits(lambda x, y, dark: trial[y].__setitem__(x, dark), size, mask)  # noqa: B023
        score = penalty(trial)
        if best is None or score < best[0]:
            best = (score, trial)
    return best[1]


def svg(text, border=4):
    """The code as an SVG picture: black on white with a quiet zone, sharp at any size."""
    rows = matrix(text)
    size = len(rows) + 2 * border
    path = "".join(f"M{x + border},{y + border}h1v1h-1z" for y, row in enumerate(rows) for x, dark in enumerate(row) if dark)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" shape-rendering="crispEdges">'
            f'<rect width="{size}" height="{size}" fill="#fff"/><path d="{path}" fill="#000"/></svg>')


def terminal(text, border=2):
    """The code as text, two rows per line, drawn for a dark terminal: the light modules are the filled ones."""
    rows = matrix(text)
    size = len(rows)
    light = [[True] * (size + 2 * border) for _ in range(border)]
    light += [[True] * border + [not dark for dark in row] + [True] * border for row in rows]
    light += [[True] * (size + 2 * border) for _ in range(border + 1)]  # one more, so the rows pair up
    chars = {(True, True): "█", (True, False): "▀", (False, True): "▄", (False, False): " "}
    return "\n".join("".join(chars[top, bottom] for top, bottom in zip(light[y], light[y + 1]))
                     for y in range(0, len(light) - 1, 2))
