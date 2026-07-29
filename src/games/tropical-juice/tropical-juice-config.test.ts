import { describe, expect, it } from 'vitest'

import { createOrder, juicesForOrder } from './tropical-juice-config'

describe('juice orders', () => {
  it('contains the requested one to three juices and totals their rewards', () => {
    expect(createOrder(7, [2, 4, 3])).toEqual({
      id: 7,
      tiers: [2, 4, 3],
      reward: 1_440,
      timeLimitSeconds: 100,
    })
  })

  it('makes later orders larger, more varied, and faster', () => {
    expect(createOrder(1, undefined, 0, () => 0.99)).toEqual({
      id: 1,
      tiers: [5, 5],
      reward: 1_440,
      timeLimitSeconds: 100,
    })
    expect(createOrder(2, undefined, 1, () => 0.99)).toEqual({
      id: 2,
      tiers: [7, 7, 7, 7],
      reward: 3_840,
      timeLimitSeconds: 65,
    })
  })

  it('matches an order only when every juice is on the board at once', () => {
    const order = createOrder(1, [2, 4, 3])

    expect(
      juicesForOrder(order, [
        { id: 10, tier: 2 },
        { id: 11, tier: 4 },
      ]),
    ).toBeNull()
    expect(
      juicesForOrder(order, [
        { id: 10, tier: 2 },
        { id: 11, tier: 4 },
        { id: 12, tier: 3 },
        { id: 13, tier: 5 },
      ]),
    ).toEqual([10, 11, 12])
  })

  it('requires separate board pieces for repeated juices', () => {
    const order = createOrder(1, [3, 3])

    expect(juicesForOrder(order, [{ id: 10, tier: 3 }])).toBeNull()
    expect(
      juicesForOrder(order, [
        { id: 10, tier: 3 },
        { id: 11, tier: 3 },
      ]),
    ).toEqual([10, 11])
  })
})
