import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const OUT = 'public/icons'
await mkdir(OUT, { recursive: true })

function svg(size, maskable = false) {
  const rx = maskable ? 0 : Math.round(size * 0.22)
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${size}" height="${size}" rx="${rx}" fill="#ff3b30"/>
  <text x="50%" y="${Math.round(size * 0.545)}" text-anchor="middle" dominant-baseline="middle"
    font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="${Math.round(size * 0.5)}"
    font-weight="700" fill="#ffffff">¥</text>
</svg>`
}

const jobs = [
  [192, 'icon-192.png', false],
  [512, 'icon-512.png', false],
  [512, 'icon-maskable-512.png', true],
  [180, 'apple-touch-icon.png', false],
]

for (const [size, file, maskable] of jobs) {
  await sharp(Buffer.from(svg(size, maskable))).png().toFile(`${OUT}/${file}`)
  console.log(`✓ ${file}`)
}
