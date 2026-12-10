import { describe, expect, it } from 'vitest'
import { niceScale } from '../src/utils/chartScale'
import { formatCompactAmount } from '../src/utils/currency'

describe('niceScale', () => {
  it('rounds the monthly cost max (~$1.6M) up to $2M with 500K steps', () => {
    expect(niceScale(1_610_000, 4)).toEqual({
      max: 2_000_000,
      ticks: [2_000_000, 1_500_000, 1_000_000, 500_000, 0]
    })
  })

  it('keeps yen ticks round (same data x150)', () => {
    const { max, ticks } = niceScale(1_610_000 * 150, 4)
    expect(max).toBe(300_000_000)
    expect(ticks).toEqual([300_000_000, 225_000_000, 150_000_000, 75_000_000, 0])
  })

  it('never puts the max below the data', () => {
    for (const v of [1, 9, 10, 11, 99, 101, 2500, 7_777, 123_456_789]) {
      expect(niceScale(v).max).toBeGreaterThanOrEqual(v)
    }
  })

  it('returns no ticks for empty data instead of fractional labels', () => {
    expect(niceScale(0)).toEqual({ max: 1, ticks: [] })
    expect(niceScale(NaN).ticks).toEqual([])
    expect(niceScale(-5).ticks).toEqual([])
  })
})

describe('formatCompactAmount', () => {
  it('formats axis ticks in the display currency', () => {
    expect(formatCompactAmount(1_500_000, 'USD')).toBe('$1.5M')
    expect(formatCompactAmount(500_000, 'USD')).toBe('$500K')
    expect(formatCompactAmount(225_000_000, 'JPY')).toBe('¥225M')
    expect(formatCompactAmount(0, 'USD')).toBe('$0')
  })
})
