// Minimal zero-dependency QR Code generator (ISO/IEC 18004, Byte mode, ECC Level L, Versions 1-14).
// Used for headless Linux / VPS terminal pairing without external packages.

// [totalCodewords, ecCodewordsPerBlock, group1Blocks, group1Data, group2Blocks, group2Data]
const SPEC = [
  null,
  [26, 7, 1, 19, 0, 0],     // V1  (21x21, max 17B)
  [44, 10, 1, 34, 0, 0],    // V2  (25x25, max 32B)
  [70, 15, 1, 55, 0, 0],    // V3  (29x29, max 53B)
  [100, 20, 1, 80, 0, 0],   // V4  (33x33, max 78B)
  [134, 26, 1, 108, 0, 0],  // V5  (37x37, max 106B)
  [172, 18, 2, 68, 0, 0],   // V6  (41x41, max 134B)
  [196, 20, 2, 78, 0, 0],   // V7  (45x45, max 154B)
  [242, 24, 2, 97, 0, 0],   // V8  (49x49, max 192B)
  [292, 30, 2, 116, 0, 0],  // V9  (53x53, max 230B)
  [346, 18, 2, 68, 2, 69],  // V10 (57x57, max 271B)
  [404, 20, 4, 81, 0, 0],   // V11 (61x61, max 321B)
  [466, 24, 2, 92, 2, 93],  // V12 (65x65, max 367B)
  [532, 26, 4, 107, 0, 0],  // V13 (69x69, max 425B)
  [581, 30, 3, 115, 1, 116] // V14 (73x73, max 458B)
]

const ALIGN = [
  [], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
  [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66]
]

const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
for (let i = 0, v = 1; i < 255; i++) {
  EXP[i] = v
  EXP[i + 255] = v
  LOG[v] = i
  v = v & 0x80 ? ((v << 1) ^ 0x11d) & 0xff : v << 1
}

function gfMul(a, b) {
  return a && b ? EXP[LOG[a] + LOG[b]] : 0
}

function rsGenerator(degree) {
  let poly = [1]
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0)
    const root = EXP[i]
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], root)
    }
    poly = next
  }
  return poly
}

function rsRemainder(data, ecLen) {
  const gen = rsGenerator(ecLen)
  const rem = new Uint8Array(ecLen)
  for (const byte of data) {
    const factor = byte ^ rem[0]
    rem.copyWithin(0, 1)
    rem[ecLen - 1] = 0
    for (let i = 0; i < ecLen; i++) rem[i] ^= gfMul(gen[i + 1], factor)
  }
  return rem
}

function encodeData(bytes) {
  let ver = 0
  for (let v = 1; v < SPEC.length; v++) {
    const [, , g1, d1, g2, d2] = SPEC[v]
    const cap = g1 * d1 + g2 * d2
    const headerBits = 4 + (v < 10 ? 8 : 16)
    if (headerBits + bytes.length * 8 <= cap * 8) { ver = v; break }
  }
  if (!ver) throw Error('QR payload too large')
  const [, ecLen, g1, d1, g2, d2] = SPEC[ver]
  const totalData = g1 * d1 + g2 * d2

  const bits = []
  const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1) }
  push(0b0100, 4) // Byte mode
  push(bytes.length, ver < 10 ? 8 : 16)
  for (const b of bytes) push(b, 8)
  const maxBits = totalData * 8
  push(0, Math.min(4, maxBits - bits.length))
  while (bits.length % 8) bits.push(0)
  for (let i = 0; bits.length < maxBits; i++) push(i % 2 ? 0x11 : 0xec, 8)

  const codewords = new Uint8Array(totalData)
  for (let i = 0; i < totalData; i++) {
    let b = 0
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j]
    codewords[i] = b
  }

  const dataBlocks = []
  const ecBlocks = []
  let offset = 0
  for (let i = 0; i < g1; i++) {
    const slice = codewords.subarray(offset, offset + d1)
    dataBlocks.push(slice)
    ecBlocks.push(rsRemainder(slice, ecLen))
    offset += d1
  }
  for (let i = 0; i < g2; i++) {
    const slice = codewords.subarray(offset, offset + d2)
    dataBlocks.push(slice)
    ecBlocks.push(rsRemainder(slice, ecLen))
    offset += d2
  }

  const out = []
  const maxD = Math.max(d1, d2)
  for (let i = 0; i < maxD; i++) {
    for (const block of dataBlocks) if (i < block.length) out.push(block[i])
  }
  for (let i = 0; i < ecLen; i++) {
    for (const block of ecBlocks) out.push(block[i])
  }
  return { ver, stream: out }
}

function bchFormat(mask) {
  // ECC level L = 01
  const data = (0b01 << 3) | mask
  let rem = data << 10
  for (let i = 14; i >= 10; i--) if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10)
  return ((data << 10) | rem) ^ 0x5412
}

function bchVersion(ver) {
  let rem = ver << 12
  for (let i = 17; i >= 12; i--) if ((rem >>> i) & 1) rem ^= 0x1f25 << (i - 12)
  return (ver << 12) | rem
}

const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2 + (r * c) % 3) === 0,
  (r, c) => (((r * c) % 2 + (r * c) % 3) % 2) === 0,
  (r, c) => (((r + c) % 2 + (r * c) % 3) % 2) === 0
]

function penalty(grid) {
  const n = grid.length
  let score = 0
  // Rule 1: runs of 5+
  for (let i = 0; i < n; i++) {
    let runR = 1, runC = 1
    for (let j = 1; j < n; j++) {
      if (grid[i][j] === grid[i][j - 1]) runR++
      else { if (runR >= 5) score += runR - 2; runR = 1 }
      if (grid[j][i] === grid[j - 1][i]) runC++
      else { if (runC >= 5) score += runC - 2; runC = 1 }
    }
    if (runR >= 5) score += runR - 2
    if (runC >= 5) score += runC - 2
  }
  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = grid[r][c]
      if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) score += 3
    }
  }
  // Rule 4: dark ratio
  let dark = 0
  for (const row of grid) for (const v of row) if (v) dark++
  score += Math.floor(Math.abs(dark * 100 / (n * n) - 50) / 5) * 10
  return score
}

export function qrMatrix(text) {
  const bytes = Buffer.from(text, 'utf8')
  const { ver, stream } = encodeData(bytes)
  const size = ver * 4 + 17
  const grid = Array.from({ length: size }, () => new Uint8Array(size))
  const fixed = Array.from({ length: size }, () => new Uint8Array(size))

  const set = (r, c, v) => {
    if (r >= 0 && r < size && c >= 0 && c < size) { grid[r][c] = v ? 1 : 0; fixed[r][c] = 1 }
  }
  const finder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6
        const border = r === 0 || r === 6 || c === 0 || c === 6
        const core = r >= 2 && r <= 4 && c >= 2 && c <= 4
        set(r0 + r, c0 + c, inside && (border || core))
      }
    }
  }
  finder(0, 0)
  finder(0, size - 7)
  finder(size - 7, 0)

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }

  // Alignment patterns (skip only the 3 corners occupied by finder patterns)
  const pos = ALIGN[ver]
  const last = pos[pos.length - 1]
  for (const r0 of pos) {
    for (const c0 of pos) {
      if ((r0 === 6 && c0 === 6) || (r0 === 6 && c0 === last) || (r0 === last && c0 === 6)) continue
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          set(r0 + r, c0 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1)
        }
      }
    }
  }

  // Reserve format info areas & dark module
  for (let i = 0; i < 9; i++) {
    if (!fixed[8][i]) set(8, i, 0)
    if (!fixed[i][8]) set(i, 8, 0)
  }
  for (let i = 0; i < 8; i++) {
    set(8, size - 1 - i, 0)
    set(size - 1 - i, 8, 0)
  }
  set(size - 8, 8, 1)

  // Version info for versions >= 7
  if (ver >= 7) {
    const bits = bchVersion(ver)
    for (let i = 0; i < 18; i++) {
      const bit = (bits >>> i) & 1
      const a = Math.floor(i / 3), b = size - 11 + (i % 3)
      set(a, b, bit)
      set(b, a, bit)
    }
  }

  // Place data bits in zigzag order
  const dataBits = []
  for (const byte of stream) for (let i = 7; i >= 0; i--) dataBits.push((byte >>> i) & 1)
  let idx = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let step = 0; step < size; step++) {
      const strip = right > 6 ? (size - 1 - right) / 2 : (size - 2 - right) / 2
      const r = strip % 2 === 0 ? size - 1 - step : step
      for (const c of [right, right - 1]) {
        if (!fixed[r][c]) grid[r][c] = idx < dataBits.length ? dataBits[idx++] : 0
      }
    }
  }

  // Evaluate all 8 masks and pick lowest penalty
  let best = null, bestScore = Infinity
  for (let m = 0; m < 8; m++) {
    const candidate = grid.map((row, r) => row.map((v, c) => (!fixed[r][c] && MASKS[m](r, c)) ? v ^ 1 : v))
    const fmt = bchFormat(m)
    for (let i = 0; i < 6; i++) candidate[8][i] = (fmt >>> (14 - i)) & 1
    candidate[8][7] = (fmt >>> 8) & 1
    candidate[8][8] = (fmt >>> 7) & 1
    candidate[7][8] = (fmt >>> 6) & 1
    for (let i = 0; i < 6; i++) candidate[5 - i][8] = (fmt >>> (5 - i)) & 1
    for (let i = 0; i < 8; i++) candidate[8][size - 1 - i] = (fmt >>> i) & 1
    for (let i = 0; i < 7; i++) candidate[size - 1 - i][8] = (fmt >>> (14 - i)) & 1
    const s = penalty(candidate)
    if (s < bestScore) { bestScore = s; best = candidate }
  }
  return best
}

// Render QR code to terminal using inverted Unicode half-blocks (white quiet zone, dark modules)
// so cameras scan reliably on both dark and light terminals.
export function renderTerminalQR(text) {
  const m = qrMatrix(text)
  const pad = 2
  const size = m.length + pad * 2
  const dark = (r, c) => {
    const mr = r - pad, mc = c - pad
    return mr >= 0 && mr < m.length && mc >= 0 && mc < m.length ? !!m[mr][mc] : false
  }
  const lines = []
  for (let r = 0; r < size; r += 2) {
    let line = ''
    for (let c = 0; c < size; c++) {
      // Invert so light terminal foreground draws the white quiet zone/light modules on dark terminals
      const topLight = !dark(r, c)
      const botLight = r + 1 < size ? !dark(r + 1, c) : true
      line += topLight && botLight ? '█' : topLight ? '▀' : botLight ? '▄' : ' '
    }
    lines.push(line)
  }
  return lines.join('\n')
}
