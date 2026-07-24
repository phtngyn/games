import { describe, expect, it } from 'vite-plus/test'

import { nextClueIndex } from './clue-navigation.js'

describe('clue navigation', () => {
  it('cycles through every clue in both directions', () => {
    const forward = Array.from({ length: 5 }, (_, step) => nextClueIndex(0, step, 4))
    const backward = Array.from({ length: 5 }, (_, step) => nextClueIndex(0, -step, 4))

    expect(forward).toEqual([0, 1, 2, 3, 0])
    expect(backward).toEqual([0, 3, 2, 1, 0])
  })
})
