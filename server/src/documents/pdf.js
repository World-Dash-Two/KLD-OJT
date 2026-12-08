/**
 * PDF writer for the institutional documents.
 *
 * Kept on the server rather than the client because these letters can run to
 * several pages (the Memorandum of Agreement is fourteen articles), need a
 * consistent letterhead and running footer, and are stored once issued. The
 * browser-side writer in `src/lib/pdf.ts` stays for one-page previews.
 *
 * A4, Times-Roman for body copy and Times-Bold for headings, which is what the
 * office's own forms use.
 */
import { INSTITUTION } from './templates.js'

const PAGE = { width: 595, height: 842, margin: 64 }
const BODY_SIZE = 11
const LINE_HEIGHT = 16
const HEADING_SIZE = 12

/** Escapes the characters that would terminate a PDF string literal. */
/**
 * Typographic characters the templates use, mapped onto the closest Latin-1 code
 * point.
 *
 * The forms are written with curly quotes and en dashes. The standard fonts here
 * are single-byte and most readers ignore /Encoding, so writing those code points
 * raw produced a literal '?' in the text layer. Folding them keeps the wording
 * readable in every reader at the cost of a straight quote.
 */
const LATIN1_FOLD = new Map([
  ['\u2018', "'"], ['\u2019', "'"],
  ['\u201C', '"'], ['\u201D', '"'],
  ['\u2013', '-'], ['\u2014', '-'],
  ['\u2026', '...'], ['\u00A0', ' '],
])

function escapeText(value) {
  let text = String(value)
  for (const [from, to] of LATIN1_FOLD) text = text.split(from).join(to)
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    // Anything still outside Latin-1 becomes '?' rather than emitting bytes that
    // would corrupt the string.
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
}

/**
 * Wraps text to a character count.
 *
 * A crude average-width metric is used deliberately: a real metrics table would
 * mean embedding font data, and the difference here is a slightly early wrap, not
 * a broken page.
 */
function wrap(text, maxChars) {
  const words = String(text).split(/\s+/).filter(Boolean)
  const lines = []
  let current = ''
  for (const word of words) {
    if (!current.length) current = word
    else if ((current + ' ' + word).length <= maxChars) current += ' ' + word
    else {
      lines.push(current)
      current = word
    }
  }
  if (current.length) lines.push(current)
  return lines.length ? lines : ['']
}

/** Single-byte encoding, so string length equals byte count for offsets. */
function toBytes(text) {
  const bytes = new Uint8Array(text.length)
  for (let index = 0; index < text.length; index += 1) {
    bytes[index] = text.charCodeAt(index) & 0xff
  }
  return bytes
}

/**
 * Lays the blocks out into pages, returning an array of drawing command strings.
 *
 * Pagination is explicit rather than delegated to a library: content is measured
 * as it is emitted, and a page break is inserted when the next block would cross
 * the bottom margin. That keeps the letterhead and footer on every page.
 */
function paginate(blocks, options) {
  const pages = []
  let commands = []
  let y = PAGE.height - PAGE.margin

  const bodyWidth = PAGE.width - PAGE.margin * 2
  const charsPerLine = Math.floor(bodyWidth / (BODY_SIZE * 0.5))

  const emitText = (text, { size = BODY_SIZE, font = 'F1', x = PAGE.margin, indent = 0 } = {}) => {
    commands.push(
      `BT /${font} ${size} Tf ${(x + indent).toFixed(1)} ${y.toFixed(1)} Td (${escapeText(text)}) Tj ET`,
    )
  }

  /**
   * Begins a new page.
   *
   * The previous version pushed `commands` before the page began, so page one held
   * only whatever had been emitted beforehand — in practice nothing but the
   * footer, and every later page was one behind the content. The page in progress
   * is flushed here, then drawing starts on a clean one.
   */
  const startPage = () => {
    // Flush whatever was drawn on the page just finished.
    if (commands.length || pages.length) pages.push({ commands })
    commands = []
    y = PAGE.height - PAGE.margin

    // Letterhead on the first page only; continuations get a short running header.
    // The test is `=== 0` because the page being drawn is not yet in `pages`.
    if (pages.length === 0) {
      emitText(INSTITUTION.name, { size: 13, font: 'F2', x: PAGE.margin })
      y -= 16
      emitText('Office of Student Industry Relations', { size: 10 })
      y -= 13
      emitText(INSTITUTION.address, { size: 9 })
      y -= 12
      emitText(INSTITUTION.website, { size: 9 })
      y -= 14
      commands.push(
        `${PAGE.margin} ${y.toFixed(1)} m ${(PAGE.width - PAGE.margin).toFixed(1)} ${y.toFixed(1)} l S`,
      )
      y -= 30
    } else {
      // A continuation of a long instrument gets a short running header instead of
      // the full letterhead. Page one must never show it: the first pass through
      // startPage() runs before any page exists, which is not a continuation.
      emitText(options.continuationLabel ?? 'Continued', { size: 9 })
      y -= 24
    }
  }

  const need = (height) => {
    if (y - height < PAGE.margin + 40) {
      startPage()
    }
  }

  startPage()

  for (const block of blocks) {
    switch (block.kind) {
      case 'title': {
        need(40)
        // Centred: estimate the width from the character count.
        const approx = block.text.length * 13 * 0.55
        const x = Math.max(PAGE.margin, (PAGE.width - approx) / 2)
        emitText(block.text, { size: 13, font: 'F2', x })
        y -= 30
        break
      }
      case 'heading': {
        need(18 * block.lines.filter(Boolean).length + 10)
        for (const line of block.lines) {
          if (!line) { y -= 8; continue }
          emitText(line, { size: BODY_SIZE, font: 'F2' })
          y -= LINE_HEIGHT
        }
        y -= 6
        break
      }
      case 'article': {
        need(30)
        y -= 6
        emitText(block.text, { size: HEADING_SIZE, font: 'F2' })
        y -= LINE_HEIGHT + 2
        break
      }
      case 'paragraph': {
        for (const line of wrap(block.text, charsPerLine)) {
          need(LINE_HEIGHT)
          emitText(line)
          y -= LINE_HEIGHT
        }
        y -= 6
        break
      }
      case 'bullet': {
        for (const [index, line] of wrap(block.text, charsPerLine - 4).entries()) {
          need(LINE_HEIGHT)
          if (index === 0) emitText('•', { indent: 8 })
          emitText(line, { indent: 22 })
          y -= LINE_HEIGHT
        }
        y -= 4
        break
      }
      case 'table': {
        need(20 + block.rows.length * LINE_HEIGHT)
        if (block.caption) {
          emitText(block.caption, { font: 'F2' })
          y -= LINE_HEIGHT
        }
        for (const [label, value] of block.rows) {
          need(LINE_HEIGHT)
          emitText(`${label}:`, { font: 'F2', indent: 12 })
          const valueLines = wrap(value, charsPerLine - 30)
          emitText(valueLines[0], { indent: 190 })
          y -= LINE_HEIGHT
          for (const extra of valueLines.slice(1)) {
            need(LINE_HEIGHT)
            emitText(extra, { indent: 190 })
            y -= LINE_HEIGHT
          }
        }
        y -= 8
        break
      }
      case 'closing': {
        need(60)
        y -= 14
        emitText(block.text)
        y -= 26
        break
      }
      case 'signature': {
        need(60 + block.lines.length * 54)
        if (block.label) {
          emitText(block.label, { font: 'F2' })
          y -= LINE_HEIGHT + 14
        }
        for (const entry of block.lines) {
          need(60)
          if (entry.rule) emitText('_______________________________')
          else emitText('')
          y -= LINE_HEIGHT
          emitText(entry.name || ' ', { font: 'F2' })
          y -= LINE_HEIGHT - 3
          if (entry.position) {
            emitText(entry.position, { size: 9 })
            y -= LINE_HEIGHT - 4
          }
          if (entry.email) {
            emitText(entry.email, { size: 9 })
            y -= LINE_HEIGHT - 4
          }
          if (entry.caption) {
            emitText(entry.caption, { size: 9 })
            y -= LINE_HEIGHT - 4
          }
          y -= 18
        }
        y -= 8
        break
      }
      case 'signatureField': {
        need(LINE_HEIGHT + 8)
        emitText(block.text)
        y -= LINE_HEIGHT + 4
        break
      }
      case 'spacer': {
        y -= 24
        break
      }
      case 'pageBreak': {
        // The acknowledgment must start its own page: a notary signs a page, not a
        // paragraph halfway down one.
        y = PAGE.margin
        need(LINE_HEIGHT)
        break
      }
      default:
        break
    }
  }

  pages.push({ commands })
  return pages
}

/** Assembles page command streams and a footer into a complete PDF. */
export function renderPdf(blocks, options = {}) {
  const pages = paginate(blocks, options)
  const totalPages = pages.length

  const pageContents = pages.map((page, index) => {
    const commands = [...page.commands]
    // Footer: page x of y, centred near the bottom margin.
    const footer = `Page ${index + 1} of ${totalPages}`
    const approx = footer.length * 9 * 0.5
    const x = (PAGE.width - approx) / 2
    commands.push(`BT /F1 9 Tf ${x.toFixed(1)} ${(PAGE.margin - 20).toFixed(1)} Td (${escapeText(footer)}) Tj ET`)
    return commands.join('\n')
  })

  /**
   * Object layout:
   *   1 catalog, 2 page tree, 3-4 fonts,
   *   then per page: page object and content stream,
   *   then the font descriptors are referenced from each page.
   */
  const fontObjects = [
    '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>',
  ]

  const pageObjectNumbers = []
  const contentObjectNumbers = []
  // 1 catalog, 2 pages, 3 F1, 4 F2 → content and page pairs follow.
  let nextObjectNumber = 5
  for (let index = 0; index < pageContents.length; index += 1) {
    contentObjectNumbers.push(nextObjectNumber)
    pageObjectNumbers.push(nextObjectNumber + 1)
    nextObjectNumber += 2
  }

  const objects = []
  objects.push('<< /Type /Catalog /Pages 2 0 R >>')
  const kids = pageObjectNumbers.map(number => `${number} 0 R`).join(' ')
  objects.push(`<< /Type /Pages /Kids [${kids}] /Count ${pageObjectNumbers.length} >>`)
  objects.push(fontObjects[0])
  objects.push(fontObjects[1])

  pageContents.forEach((content, index) => {
    const contentBytes = toBytes(content)
    objects.push(`<< /Length ${contentBytes.length} >>\nstream\n${content}\nendstream`)
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjectNumbers[index]} 0 R >>`,
    )
  })

  let pdf = '%PDF-1.4\n'
  const offsets = []
  objects.forEach((body, index) => {
    // Every character written is single-byte, so string length is the byte offset.
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`
  })

  const xrefStart = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`

  return toBytes(pdf)
}
