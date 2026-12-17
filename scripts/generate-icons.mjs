// Generates the PWA icons from one simple design using only Node built-ins.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const iconsDir = resolve(root, 'public/icons')

const BLUE = [37, 99, 235]
const WHITE = [255, 255, 255]

const CARD = { x: 92, y: 123, w: 328, h: 266, r: 32 }
const LINES = [
  { x: 140, y: 194, w: 232, h: 24, r: 12 },
  { x: 140, y: 244, w: 232, h: 24, r: 12 },
  { x: 140, y: 294, w: 144, h: 24, r: 12 },
]

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#2563eb"/>
  <rect x="${CARD.x}" y="${CARD.y}" width="${CARD.w}" height="${CARD.h}" rx="${CARD.r}" fill="#ffffff"/>
${LINES.map(
  (line) =>
    `  <rect x="${line.x}" y="${line.y}" width="${line.w}" height="${line.h}" rx="${line.r}" fill="#2563eb"/>`,
).join('\n')}
</svg>
`

function insideRoundedRect(px, py, { x, y, w, h, r }) {
  if (px < x || px > x + w || py < y || py > y + h) return false
  const cx = Math.min(Math.max(px, x + r), x + w - r)
  const cy = Math.min(Math.max(py, y + r), y + h - r)
  const dx = px - cx
  const dy = py - cy
  return dx * dx + dy * dy <= r * r
}

function colorAt(px, py) {
  if (!insideRoundedRect(px, py, CARD)) return BLUE
  if (LINES.some((line) => insideRoundedRect(px, py, line))) return BLUE
  return WHITE
}

function renderIcon(size) {
  const samples = 4
  const pixels = Buffer.alloc(size * size * 4)
  const scale = 512 / size

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let red = 0
      let green = 0
      let blue = 0

      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const px = (x + (sx + 0.5) / samples) * scale
          const py = (y + (sy + 0.5) / samples) * scale
          const [r, g, b] = colorAt(px, py)
          red += r
          green += g
          blue += b
        }
      }

      const offset = (y * size + x) * 4
      const total = samples * samples
      pixels[offset] = Math.round(red / total)
      pixels[offset + 1] = Math.round(green / total)
      pixels[offset + 2] = Math.round(blue / total)
      pixels[offset + 3] = 255
    }
  }

  return pixels
}

const crcTable = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) === 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])))
  return Buffer.concat([length, typeBuffer, data, crc])
}

function encodePng(size, pixels) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8 // bit depth
  header[9] = 6 // RGBA
  header[10] = 0
  header[11] = 0
  header[12] = 0

  const rowLength = size * 4 + 1
  const raw = Buffer.alloc(rowLength * size)
  for (let y = 0; y < size; y += 1) {
    raw[y * rowLength] = 0 // no filter
    pixels.copy(raw, y * rowLength + 1, y * size * 4, (y + 1) * size * 4)
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    signature,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync(iconsDir, { recursive: true })

const outputs = [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['icon-maskable-512.png', 512],
  ['apple-touch-icon.png', 180],
  ['favicon-64.png', 64],
]

for (const [filename, size] of outputs) {
  writeFileSync(resolve(iconsDir, filename), encodePng(size, renderIcon(size)))
}

writeFileSync(resolve(iconsDir, 'icon.svg'), SVG)
console.log(`Generated ${outputs.length} PNG icons and icon.svg in public/icons`)
