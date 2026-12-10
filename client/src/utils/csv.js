// Small CSV helpers for client-side exports (no dependencies).

// Cells starting with these characters are treated as formulas by Excel,
// Sheets and LibreOffice. Prefixing them with a quote keeps exported data
// inert (CSV/formula injection, OWASP).
const FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r']

export function escapeCsvCell(value) {
  if (value === null || value === undefined) return ''
  let text = String(value)
  // Only guard strings: negative numbers like -5 must stay numeric.
  if (typeof value === 'string' && FORMULA_PREFIXES.includes(text.charAt(0))) {
    text = `'${text}`
  }
  if (/[",\r\n]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`
  }
  return text
}

// columns: [{ header: string, value: (row) => any }]
export function toCsv(rows, columns) {
  const lines = [columns.map(col => escapeCsvCell(col.header)).join(',')]
  for (const row of rows) {
    lines.push(columns.map(col => escapeCsvCell(col.value(row))).join(','))
  }
  // CRLF line endings per RFC 4180.
  return lines.join('\r\n')
}

export function downloadCsv(filename, csv) {
  // The UTF-8 BOM makes Excel detect the encoding, so Japanese names render.
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
