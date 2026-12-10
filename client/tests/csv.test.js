import { describe, expect, it } from 'vitest'
import { escapeCsvCell, toCsv } from '../src/utils/csv'

describe('escapeCsvCell', () => {
  it('renders null and undefined as empty cells', () => {
    expect(escapeCsvCell(null)).toBe('')
    expect(escapeCsvCell(undefined)).toBe('')
  })

  it('leaves plain values alone', () => {
    expect(escapeCsvCell('PCB-001')).toBe('PCB-001')
    expect(escapeCsvCell(42)).toBe('42')
    expect(escapeCsvCell(0)).toBe('0')
  })

  it.each(['=SUM(A1:A2)', '+1', '-1', '@cmd', '\tx'])('neutralises formula-like string %j', (value) => {
    expect(escapeCsvCell(value).startsWith("'")).toBe(true)
  })

  it('keeps negative numbers numeric', () => {
    expect(escapeCsvCell(-5)).toBe('-5')
  })

  it('quotes cells containing commas, quotes or newlines', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"')
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""')
    expect(escapeCsvCell('line1\nline2')).toBe('"line1\nline2"')
  })

  it('guards and quotes together', () => {
    expect(escapeCsvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"')
  })
})

describe('toCsv', () => {
  const columns = [
    { header: 'SKU', value: (r) => r.sku },
    { header: 'Name, full', value: (r) => r.name },
    { header: 'Qty', value: (r) => r.qty }
  ]

  it('writes a header row and one line per row with CRLF endings', () => {
    const csv = toCsv(
      [
        { sku: 'A-1', name: 'Bolt', qty: 3 },
        { sku: 'B-2', name: 'Nut, hex', qty: null }
      ],
      columns
    )
    expect(csv).toBe('SKU,"Name, full",Qty\r\nA-1,Bolt,3\r\nB-2,"Nut, hex",')
  })

  it('returns only the header for no rows', () => {
    expect(toCsv([], columns)).toBe('SKU,"Name, full",Qty')
  })
})
