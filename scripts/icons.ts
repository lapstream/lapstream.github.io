// Makes the icons that can't be SVG from public/favicon.svg. Run by hand when the logo changes:
// node scripts/icons.ts
import { readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const svg = readFileSync('public/favicon.svg', 'utf8')
const png = (source: string, size: number) => sharp(Buffer.from(source), { density: 72 * (size / 64) * 2 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer()

// Phones round the corners themselves, and show black through any that are already cut.
const square = svg.replace(' rx="14"', '')
if (square === svg) throw new Error("favicon.svg's background isn't as expected")
writeFileSync('public/apple-touch-icon.png', await png(square, 180))

// An .ico file is a header, a 16-byte entry for each image, then the images, which can be PNGs.
const sizes = [16, 32, 48]
const images = await Promise.all(sizes.map((size) => png(svg, size)))
const header = Buffer.alloc(6 + 16 * sizes.length)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(sizes.length, 4)
let offset = header.length
sizes.forEach((size, i) => {
  const entry = 6 + 16 * i
  header.writeUInt8(size, entry)
  header.writeUInt8(size, entry + 1)
  header.writeUInt16LE(1, entry + 4)
  header.writeUInt16LE(32, entry + 6)
  header.writeUInt32LE(images[i].length, entry + 8)
  header.writeUInt32LE(offset, entry + 12)
  offset += images[i].length
})
writeFileSync('public/favicon.ico', Buffer.concat([header, ...images]))
