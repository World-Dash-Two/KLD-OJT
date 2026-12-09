/**
 * Turns kld-wireframe.fig.json into SVG.
 *
 * Figma cannot open the JSON directly — its "Import file" only accepts a real
 * `.fig`, which is an undocumented binary the browser only produces. SVG is the
 * interchange format Figma *does* import, and it keeps one group per named
 * layer, so the import still arrives as an editable layer tree.
 *
 * Two outputs:
 *   svg/NN-name.svg        one file per screen — import these into Figma
 *   kld-wireframe-all.svg  every screen on one canvas, for viewing in a browser
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'kld-wireframe.fig.json'), 'utf8'))
const screens = doc.document.children[0].children

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const rgb = c => `rgb(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)})`

/** Greedy wrap using a Manrope-ish average advance, so SVG lines match the PNGs. */
function wrap(text, size, width) {
  const lines = []
  for (const paragraph of String(text).split('\n')) {
    if (!width) { lines.push(paragraph); continue }
    const max = width / (size * 0.545)
    let line = ''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (next.length > max && line) { lines.push(line); line = word } else { line = next }
    }
    lines.push(line)
  }
  return lines
}

function node(n) {
  const opacity = n.fills?.[0]?.opacity
  const op = opacity !== undefined && opacity < 1 ? ` opacity="${opacity}"` : ''

  if (n.type === 'TEXT') {
    const t = n.text
    const size = t.fontSize
    const lines = wrap(t.characters, size, n.width)
    const lh = size * 1.35
    const anchor = t.align === 'CENTER' ? 'middle' : 'start'
    const x = t.align === 'CENTER' ? n.x + (n.width ?? 0) / 2 : n.x
    const spans = lines.map((line, i) =>
      `<tspan x="${x.toFixed(2)}" y="${(n.y + size * 0.95 + i * lh).toFixed(2)}">${esc(line)}</tspan>`).join('')
    return `<g id="${esc(n.name)}" data-name="${esc(n.name)}"><title>${esc(n.name)}</title><text font-family="Manrope, Helvetica, Arial, sans-serif" font-size="${size}" font-weight="${t.fontWeight}" fill="${rgb(t.fill)}" text-anchor="${anchor}" xml:space="preserve">${spans}</text></g>`
  }

  const f = n.fills?.[0]
  const fill = f ? rgb(f.color) : 'none'
  const stroke = n.strokes?.[0]
  const strokeAttrs = stroke ? ` stroke="${rgb(stroke.color)}" stroke-width="${n.strokeWeight ?? 1}"` : ''
  const radius = n.cornerRadius ? ` rx="${n.cornerRadius}" ry="${n.cornerRadius}"` : ''
  // Frames hold children in frame-relative coordinates, so they become a
  // translated group with their own box at 0,0. Rectangles and text are
  // absolute and are emitted in place.
  const kids = (n.children ?? []).map(node).join('')
  if (kids) {
    return `<g id="${esc(n.name)}" data-name="${esc(n.name)}" transform="translate(${n.x},${n.y})"${op}><title>${esc(n.name)}</title>` +
      (n.width && n.height ? `<rect x="0" y="0" width="${n.width}" height="${n.height}"${radius} fill="${fill}"${strokeAttrs}/>` : '') +
      `${kids}</g>`
  }
  const self = n.width && n.height
    ? `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}"${radius} fill="${fill}"${strokeAttrs}/>`
    : ''
  return `<g id="${esc(n.name)}" data-name="${esc(n.name)}"${op}><title>${esc(n.name)}</title>${self}</g>`
}

const wrapSvg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`

fs.mkdirSync(path.join(ROOT, 'svg'), { recursive: true })

const files = []
screens.forEach((s, i) => {
  const slug = s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const body = `<rect width="${s.width}" height="${s.height}" fill="#F3F0E8"/>${s.children.map(node).join('')}`
  const file = path.join(ROOT, 'svg', `${slug}.svg`)
  fs.writeFileSync(file, wrapSvg(s.width, s.height, body))
  files.push(file)
})

// One canvas with every screen, in the same order and spacing as the JSON.
const GAP = 80
const all = screens.map(s => {
  const body = `<rect x="0" y="0" width="${s.width}" height="${s.height}" fill="#F3F0E8"/>` +
    s.children.map(node).join('')
  return `<g id="${esc(s.name)}" data-name="${esc(s.name)}" transform="translate(${s.x},${s.y})"><title>${esc(s.name)}</title>${body}</g>`
})
const maxX = Math.max(...screens.map(s => s.x + s.width))
const maxY = Math.max(...screens.map(s => s.y + s.height)) - GAP + 40
fs.writeFileSync(path.join(ROOT, 'kld-wireframe-all.svg'), wrapSvg(maxX, maxY, all.join('')))

console.log(`wrote ${files.length} SVGs + kld-wireframe-all.svg`)
