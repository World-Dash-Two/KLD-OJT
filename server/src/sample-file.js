/**
 * Builds a tiny but genuinely valid one-page PDF, used to give the seeded demo
 * records real bytes.
 *
 * Why bother: the seed script used to set a filename on the demo requirements
 * without storing anything, so the student screen showed a clickable file that
 * downloaded nothing and the coordinator's review dialog could not show the
 * document it was asking them to approve. Writing an actual PDF keeps the demo
 * honest — every download in it produces a file that opens.
 *
 * The structure below is the minimum a reader accepts: catalog, page tree, one
 * page, a content stream and a Helvetica font, followed by a correct xref table.
 * The xref offsets must be byte-accurate or viewers refuse the file, so they are
 * computed from the assembled parts rather than written by hand.
 */
export function buildSamplePdf(title, subtitle = 'KLD Intern Portal - sample record') {
  const lines = [
    { text: title, size: 18, y: 760 },
    { text: subtitle, size: 11, y: 735 },
    { text: 'This PDF stands in for a scanned document in the demo data.', size: 11, y: 700 },
    { text: 'Upload a real scan from the student screen to replace it.', size: 11, y: 682 },
  ]

  // Escape the characters that would end the PDF string early.
  const escape = (value) => String(value).replace(/([\\()])/g, '\\$1')

  const content = [
    'BT',
    ...lines.map(line => `/F1 ${line.size} Tf 60 ${line.y} Td (${escape(line.text)}) Tj`),
    'ET',
  ].join('\n')

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ' +
      '/Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]

  let pdf = '%PDF-1.4\n'
  const offsets = []
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'))
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`
  })

  const xrefStart = Buffer.byteLength(pdf, 'latin1')
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`
  pdf += `startxref\n${xrefStart}\n%%EOF\n`

  return Buffer.from(pdf, 'latin1')
}
