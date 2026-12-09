/**
 * Builds the Figma development plugin.
 *
 * Figma's REST API is read-only — nothing outside Figma can write nodes into a
 * file. A plugin runs inside Figma itself, so this bundles the wireframe JSON
 * into one `code.js` the plugin can execute. Output is written to
 * `wireframe/figma-plugin/`, which the user imports via
 * Plugins → Development → Import plugin from manifest.
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.join(ROOT, 'figma-plugin')
fs.mkdirSync(OUT, { recursive: true })

const doc = JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, 'kld-wireframe.fig.json'), 'utf8')))

const manifest = {
  name: 'KLD Intern Portal Wireframes',
  id: 'kld-intern-portal-wireframes-local',
  api: '1.0.0',
  main: 'code.js',
  editorType: ['figma'],
  documentAccess: 'dynamic-page',
  networkAccess: { allowedDomains: ['none'] },
}

const plugin = `
// ---------------------------------------------------------------- generated
// Wireframe document, inlined so the plugin needs no network access.
const DOC = ${doc};

const WANTED = ['Manrope', 'Inter']

async function pickFont(style) {
  for (const family of WANTED) {
    try {
      const font = { family, style }
      await figma.loadFontAsync(font)
      return font
    } catch (error) { /* family or style missing, try the next */ }
  }
  // Last resort: the default Figma font is always present.
  await figma.loadFontAsync({ family: 'Roboto', style: 'Regular' })
  return { family: 'Roboto', style: 'Regular' }
}

const STYLE_OF_WEIGHT = weight =>
  weight >= 800 ? 'ExtraBold'
  : weight >= 700 ? 'Bold'
  : weight >= 600 ? 'SemiBold'
  : weight >= 500 ? 'Medium'
  : 'Regular'

const solid = (color, opacity) => ({
  type: 'SOLID',
  color: { r: color.r, g: color.g, b: color.b },
  opacity: opacity === undefined || opacity === null ? 1 : opacity,
})

/** Wraps the raw text so Figma does not draw one endless line. */
function wrapText(content, size, width) {
  if (!width) return content
  const maxChars = Math.max(4, width / (size * 0.545))
  return content.split('\\n').map(paragraph => {
    const lines = []
    let line = ''
    for (const word of paragraph.split(/\\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + word : word
      if (next.length > maxChars && line) { lines.push(line); line = word } else { line = next }
    }
    lines.push(line)
    return lines.join('\\n')
  }).join('\\n')
}

/** Builds one node from the JSON and appends it to the given parent. */
async function build(node, parent) {
  if (node.type === 'TEXT') {
    const t = node.text
    const font = await pickFont(STYLE_OF_WEIGHT(t.fontWeight))
    const layer = figma.createText()
    layer.name = node.name
    layer.fontName = font
    layer.characters = wrapText(t.characters, t.fontSize, node.width)
    layer.fontSize = t.fontSize
    layer.fills = [solid(t.fill)]
    layer.textAlignHorizontal = t.align === 'CENTER' ? 'CENTER' : 'LEFT'
    if (node.width) {
      layer.resize(node.width, layer.height)
      layer.textAutoResize = 'HEIGHT'
    } else {
      layer.textAutoResize = 'WIDTH_AND_HEIGHT'
    }
    layer.x = node.x
    layer.y = node.y
    parent.appendChild(layer)
    return layer
  }

  const isFrame = node.type === 'FRAME'
  const layer = isFrame ? figma.createFrame() : figma.createRectangle()
  layer.name = node.name
  layer.resize(Math.max(node.width || 1, 0.01), Math.max(node.height || 1, 0.01))
  layer.x = node.x
  layer.y = node.y
  layer.fills = (node.fills || []).map(f => solid(f.color, f.opacity))
  if (node.strokes && node.strokes.length) {
    layer.strokes = node.strokes.map(s => solid(s.color))
    layer.strokeWeight = node.strokeWeight || 1
    layer.strokeAlign = 'INSIDE'
  } else {
    layer.strokes = []
  }
  if (node.cornerRadius) layer.cornerRadius = node.cornerRadius
  if (node.opacity !== undefined && node.opacity !== null) layer.opacity = node.opacity
  if (isFrame) {
    layer.clipsContent = false
    layer.layoutMode = 'NONE'
  }
  parent.appendChild(layer)
  for (const child of node.children || []) await build(child, layer)
  return layer
}

async function main() {
  const page = figma.createPage()
  page.name = 'Wireframes'
  figma.currentPage = page

  const screens = DOC.document.children[0].children
  let count = 0

  for (const screen of screens) {
    const frame = figma.createFrame()
    frame.name = screen.name
    frame.resize(screen.width, screen.height)
    frame.x = screen.x
    frame.y = screen.y
    frame.fills = [solid({ r: 0.953, g: 0.941, b: 0.910 })]
    frame.clipsContent = true
    page.appendChild(frame)
    for (const child of screen.children) await build(child, frame)
    count += 1
    figma.notify('Imported ' + count + ' of ' + screens.length + ' — ' + screen.name)
  }

  figma.viewport.scrollAndZoomIntoView(page.children)
  figma.notify('Done — ' + count + ' wireframe screens imported.', { timeout: 6000 })
  figma.closePlugin()
}

main().catch(error => {
  figma.notify('Import failed: ' + error.message, { error: true, timeout: 15000 })
  figma.closePlugin()
})
`

fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2))
fs.writeFileSync(path.join(OUT, 'code.js'), plugin)
const kb = n => `${(n / 1024).toFixed(0)} KB`
console.log(`wrote figma-plugin/manifest.json and figma-plugin/code.js (${kb(plugin.length)})`)
