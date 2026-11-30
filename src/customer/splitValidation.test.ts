import { describe, expect, it } from 'vitest'
import {
  distributeEqually,
  normalizeSharesToTotal,
  redistributeRemaining,
} from './splitValidation'

describe('distributeEqually', () => {
  it('splits evenly across the number of people', () => {
    const shares = distributeEqually(10_000, 4)
    expect(shares).toHaveLength(4)
    expect(shares.map((s) => Number(s.amount))).toEqual([2500, 2500, 2500, 2500])
    expect(shares[0].name).toBe('You')
  })

  it('gives leftover shillings to the first guests', () => {
    const shares = distributeEqually(10_001, 3)
    expect(shares.map((s) => Number(s.amount))).toEqual([3334, 3334, 3333])
  })
})

describe('redistributeRemaining', () => {
  it('adds a decreased guest share onto the primary splitter', () => {
    const equal = distributeEqually(9_000, 3)
    // Guest 2 drops from 3000 → 2000; primary should absorb +1000
    const edited = equal.map((s, i) => (i === 1 ? { ...s, amount: '2000' } : s))
    const next = redistributeRemaining(9_000, edited, 1)
    expect(next.map((s) => Number(s.amount))).toEqual([4000, 2000, 3000])
  })

  it('keeps primary edit and puts remainder on guest 2', () => {
    const equal = distributeEqually(9_000, 3)
    const edited = equal.map((s, i) => (i === 0 ? { ...s, amount: '2000' } : s))
    const next = redistributeRemaining(9_000, edited, 0)
    expect(next.map((s) => Number(s.amount))).toEqual([2000, 4000, 3000])
  })
})

describe('normalizeSharesToTotal', () => {
  it('lets the primary absorb rounding drift', () => {
    const normalized = normalizeSharesToTotal(
      [
        { amount: 3000 },
        { amount: 3000 },
        { amount: 3000 },
      ],
      9002,
    )
    expect(normalized.map((s) => s.amount)).toEqual([3002, 3000, 3000])
  })
})
