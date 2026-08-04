import { describe, expect, it } from 'vitest'

import {
  aim,
  createGame,
  LANE,
  radiusFor,
  randomStartingTier,
  shoot,
  step,
  type Cocktail,
  type CocktailMerger,
} from './tropical-juice-engine'

function cocktail(overrides: Partial<Cocktail> & Pick<Cocktail, 'id'>): Cocktail {
  const tier = overrides.tier ?? 0
  const { id, ...properties } = overrides
  return {
    id,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    tier,
    radius: radiusFor(tier),
    captured: false,
    settled: false,
    ...properties,
  }
}

function withCocktails(cocktails: Cocktail[], activeShotId: number | null = null): CocktailMerger {
  return {
    ...createGame(() => 0),
    cocktails,
    ready: false,
    activeShotId,
    nextId: Math.max(...cocktails.map(({ id }) => id), 0) + 1,
  }
}

describe('cocktail merger', () => {
  it('maps random rolls to the three starting tiers', () => {
    expect(randomStartingTier(() => 0.2)).toBe(0)
    expect(randomStartingTier(() => 0.7)).toBe(1)
    expect(randomStartingTier(() => 0.95)).toBe(2)
  })

  it('supports weighted starting pools with four tiers', () => {
    const weights = [0.52, 0.27, 0.14, 0.07]
    expect(randomStartingTier(() => 0.1, weights)).toBe(0)
    expect(randomStartingTier(() => 0.6, weights)).toBe(1)
    expect(randomStartingTier(() => 0.85, weights)).toBe(2)
    expect(randomStartingTier(() => 0.98, weights)).toBe(3)
  })

  it('can disable overflow and cocktail-count game over for endless play', () => {
    const game = createGame(() => 0, {
      maxCocktails: Number.POSITIVE_INFINITY,
      overflowY: null,
    })
    const crowded = {
      ...game,
      cocktails: Array.from({ length: 50 }, (_, index) =>
        cocktail({
          id: index + 1,
          tier: index % 10,
          x: (index % 5) * 80 - 160,
          y: 350 + Math.floor(index / 5) * 55,
          captured: true,
          settled: true,
        }),
      ),
    }

    expect(step(crowded, 1 / 90, () => 0).gameOver).toBe(false)
  })

  it('ends the game when the captured juice pile reaches the deadline', () => {
    const radius = radiusFor(0)
    const game = withCocktails([
      cocktail({
        id: 1,
        y: LANE.overflowY + radius - 1,
        captured: true,
        settled: true,
      }),
    ])

    expect(step(game, 1 / 90, () => 0).gameOver).toBe(true)
  })

  it('can release the launcher on a timer while the previous shot keeps moving', () => {
    let game = shoot(
      aim(
        createGame(() => 0, { releaseShotAfter: 0.25 }),
        180,
      ),
    )
    for (let index = 0; index < 40; index += 1) game = step(game, 1 / 60, () => 0)

    expect(game.ready).toBe(true)
    expect(game.activeShotId).toBeNull()
    expect(game.launcherX).toBe(0)
    expect(game.cocktails.some(({ settled }) => !settled)).toBe(true)
    expect(shoot(game).cocktails).toHaveLength(2)
  })

  it('aims, shoots, and unlocks the next cocktail after capture', () => {
    const aimed = aim(
      createGame(() => 0),
      120,
    )
    const fired = shoot(aimed)
    expect(fired.ready).toBe(false)
    expect(fired.cocktails[0]?.x).toBe(120)

    let game = fired
    for (let index = 0; index < 200; index += 1) game = step(game, 1 / 60, () => 0)
    expect(game.ready).toBe(true)
    expect(game.currentTier).toBe(0)
  })

  it('ignores shooting while a shot is active', () => {
    const fired = shoot(createGame(() => 0))
    expect(shoot(fired)).toBe(fired)
  })

  it('captures a drink when it joins the packed end-zone cluster', () => {
    const capturedRadius = radiusFor(1)
    const incomingRadius = radiusFor(0)
    const game = withCocktails(
      [
        cocktail({
          id: 1,
          tier: 1,
          radius: capturedRadius,
          y: LANE.endZoneStart + capturedRadius,
          captured: true,
          settled: true,
        }),
        cocktail({
          id: 2,
          y: LANE.endZoneStart - incomingRadius + 1,
          vy: 40,
        }),
      ],
      2,
    )

    const next = step(game, 1 / 90, () => 0)

    expect(next.cocktails.find(({ id }) => id === 2)?.captured).toBe(true)
  })

  it('gives far-end drinks a forgiving collision and a strong push', () => {
    const incoming = cocktail({
      id: 1,
      y: 700,
      vy: 900,
    })
    const target = cocktail({
      id: 2,
      tier: 1,
      y: 700 + (radiusFor(0) + radiusFor(1)) * 1.04,
      captured: true,
      settled: true,
    })

    const next = step(withCocktails([incoming, target], incoming.id), 1 / 90, () => 0)
    const pushed = next.cocktails.find(({ id }) => id === target.id)

    expect(pushed?.vy).toBeGreaterThan(580)
    expect(pushed?.settled).toBe(false)
  })

  it('keeps recoiling drinks on the player side of the board', () => {
    const game = withCocktails([cocktail({ id: 1, y: 2, vy: -400 })], 1)

    const next = step(game, 1 / 90, () => 0)
    const drink = next.cocktails[0]

    expect(drink?.y).toBe(0)
    expect(drink?.vy).toBe(0)
  })

  it('puts slow captured drinks to sleep so the cluster remains stable', () => {
    const radius = radiusFor(0)
    const game = withCocktails([
      cocktail({
        id: 1,
        y: LANE.endZoneStart + radius + 20,
        vx: 3,
        vy: 4,
        captured: true,
      }),
    ])

    const next = step(game, 1 / 90, () => 0)
    const drink = next.cocktails[0]

    expect(drink).toMatchObject({ vx: 0, vy: 0, settled: true })
  })

  it('shoots directly along the visible guide line', () => {
    let game = shoot(
      aim(
        createGame(() => 0),
        220,
      ),
    )
    const launchX = game.cocktails[0]?.x ?? 0

    for (let index = 0; index < 20; index += 1) game = step(game, 1 / 60, () => 0)

    const shot = game.cocktails.find(({ id }) => id === 1)
    expect(shot).toBeDefined()
    expect(shot?.x).toBeCloseTo(launchX, 8)
    expect(shot?.vx).toBe(0)
  })

  it('keeps the turn active while a drink is still moving in the cluster', () => {
    const moving = cocktail({
      id: 1,
      y: LANE.endZoneStart + 50,
      vy: 280,
      captured: true,
    })
    const game = step(withCocktails([moving], moving.id), 1 / 60, () => 0)

    expect(game.activeShotId).toBe(moving.id)
    expect(game.ready).toBe(false)
  })

  it('allows a clustered drink to recoil toward the player', () => {
    const clustered = cocktail({
      id: 1,
      y: LANE.endZoneStart + radiusFor(0) + 20,
      vy: -400,
      captured: true,
    })
    const game = step(withCocktails([clustered], clustered.id), 0.1, () => 0)

    expect(game.cocktails[0]?.y).toBeLessThan(LANE.endZoneStart + radiusFor(0))
  })
})
