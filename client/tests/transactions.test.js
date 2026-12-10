import { describe, expect, it } from 'vitest'
import { formatTransactionId } from '../src/utils/transactions'

describe('formatTransactionId', () => {
  it('zero-pads numeric ids and keeps id 0', () => {
    expect(formatTransactionId(7)).toBe('007')
    expect(formatTransactionId(0)).toBe('000')
    expect(formatTransactionId(1234)).toBe('1234')
  })

  it('leaves long string ids unchanged', () => {
    expect(formatTransactionId('TXN-2025-0901')).toBe('TXN-2025-0901')
  })

  it('shows a dash only when the id is missing', () => {
    expect(formatTransactionId(null)).toBe('-')
    expect(formatTransactionId(undefined)).toBe('-')
    expect(formatTransactionId('')).toBe('-')
  })
})
