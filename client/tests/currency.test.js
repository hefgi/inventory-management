import { describe, expect, it } from 'vitest'
import { convertAmount, formatCurrency, formatCurrencyWithDecimals } from '../src/utils/currency'

describe('formatCurrency', () => {
  it('formats USD with thousands separators and no decimals', () => {
    expect(formatCurrency(1234567.89)).toBe('$1,234,568')
  })

  it('defaults to USD', () => {
    expect(formatCurrency(0)).toBe('$0')
  })

  it('converts to JPY at 150 and rounds to whole yen', () => {
    expect(formatCurrency(10)).toBe('$10')
    expect(formatCurrency(10, 'JPY')).toBe('¥1,500')
    expect(formatCurrency(0.333, 'JPY')).toBe('¥50')
  })
})

describe('formatCurrencyWithDecimals', () => {
  it('pads USD to the requested decimals', () => {
    expect(formatCurrencyWithDecimals(1234.5, 'USD', 2)).toBe('$1,234.50')
  })

  it('rounds USD to zero decimals by default', () => {
    expect(formatCurrencyWithDecimals(1234.5)).toBe('$1,235')
  })

  it('ignores decimals for JPY, which has no minor unit', () => {
    expect(formatCurrencyWithDecimals(1.5, 'JPY', 2)).toBe('¥225')
  })
})

describe('convertAmount', () => {
  it('returns USD amounts unchanged', () => {
    expect(convertAmount(12.34)).toBe(12.34)
    expect(convertAmount(12.34, 'USD')).toBe(12.34)
  })

  it('converts and rounds JPY', () => {
    expect(convertAmount(12.34, 'JPY')).toBe(1851)
  })

  it('treats unknown currencies as USD', () => {
    expect(convertAmount(5, 'EUR')).toBe(5)
  })
})
