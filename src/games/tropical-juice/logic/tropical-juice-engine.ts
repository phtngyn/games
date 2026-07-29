export const TIER_COUNT = 10

export type Cocktail = {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  tier: number
  radius: number
  captured: boolean
  settled: boolean
}

export type MergeEvent = {
  id: number
  cocktailId: number
  x: number
  y: number
  tier: number
  points: number
}

export type CocktailMergerRules = {
  startingTierWeights: readonly number[]
  maxCocktails: number
  overflowY: number | null
  radiusGrowth: number
  releaseShotAfter: number | null
}

export type CocktailMerger = {
  cocktails: readonly Cocktail[]
  score: number
  bestTier: number
  currentTier: number
  nextTier: number
  launcherX: number
  ready: boolean
  activeShotId: number | null
  activeShotTime: number
  readyIn: number
  gameOver: boolean
  nextId: number
  eventId: number
  mergeEvents: readonly MergeEvent[]
  rules: CocktailMergerRules
}

export type Random = () => number

export const LANE = {
  halfWidth: 330,
  length: 1_000,
  launchY: 0,
  endZoneStart: 690,
  endStopY: 955,
  overflowY: 224,
} as const

const BASE_RADIUS = 33
const RADIUS_GROWTH = 1.115
const SHOT_SPEED = 1_160
const MAX_SPEED = 1_480
const BALL_RESTITUTION = 0.5
const WALL_RESTITUTION = 0.44
const END_RESTITUTION = 0.18
const COLLISION_FRICTION = 0.16
const COLLISION_REACH = 1.08
const MERGE_MOMENTUM = 0.52
const READY_DELAY = 0.12
const MAX_STEP = 1 / 90
const SLEEP_SPEED = 7.5
const END_GLIDE_START = 585
const DEFAULT_RULES: CocktailMergerRules = {
  startingTierWeights: [0.62, 0.28, 0.1],
  maxCocktails: 42,
  overflowY: LANE.overflowY,
  radiusGrowth: RADIUS_GROWTH,
  releaseShotAfter: null,
}

export function radiusFor(tier: number, growth = RADIUS_GROWTH) {
  return BASE_RADIUS * growth ** Math.min(tier, TIER_COUNT - 1)
}

export function randomStartingTier(
  random: Random,
  weights: readonly number[] = DEFAULT_RULES.startingTierWeights,
) {
  const totalWeight = weights.reduce((total, weight) => total + Math.max(0, weight), 0)
  if (totalWeight <= 0) return 0
  const roll = random() * totalWeight
  let accumulated = 0
  for (let tier = 0; tier < weights.length; tier += 1) {
    accumulated += Math.max(0, weights[tier] ?? 0)
    if (roll < accumulated) return tier
  }
  return Math.max(0, weights.length - 1)
}

export function createGame(
  random: Random = Math.random,
  ruleOverrides: Partial<CocktailMergerRules> = {},
): CocktailMerger {
  const rules = { ...DEFAULT_RULES, ...ruleOverrides }
  return {
    cocktails: [],
    score: 0,
    bestTier: 0,
    currentTier: randomStartingTier(random, rules.startingTierWeights),
    nextTier: randomStartingTier(random, rules.startingTierWeights),
    launcherX: 0,
    ready: true,
    activeShotId: null,
    activeShotTime: 0,
    readyIn: 0,
    gameOver: false,
    nextId: 1,
    eventId: 1,
    mergeEvents: [],
    rules,
  }
}

export function aim(game: CocktailMerger, x: number): CocktailMerger {
  if (!game.ready || game.gameOver) return game
  const inset = radiusFor(game.currentTier, game.rules.radiusGrowth) + 4
  return { ...game, launcherX: clamp(x, -LANE.halfWidth + inset, LANE.halfWidth - inset) }
}

export function shoot(game: CocktailMerger): CocktailMerger {
  if (!game.ready || game.gameOver || game.activeShotId !== null) return game
  const launchY = LANE.launchY + radiusFor(game.currentTier, game.rules.radiusGrowth) * 0.35
  const cocktail = makeCocktail(
    game.nextId,
    game.launcherX,
    launchY,
    game.currentTier,
    0,
    SHOT_SPEED,
    false,
    game.rules.radiusGrowth,
  )
  return {
    ...game,
    cocktails: [...game.cocktails, cocktail],
    ready: false,
    activeShotId: cocktail.id,
    activeShotTime: 0,
    nextId: game.nextId + 1,
    mergeEvents: [],
  }
}

export function step(game: CocktailMerger, seconds: number, random: Random = Math.random) {
  let result: CocktailMerger = { ...game, mergeEvents: [] }
  let remaining = Math.min(Math.max(seconds, 0), 0.1)

  while (remaining > 0) {
    const dt = Math.min(remaining, MAX_STEP)
    result = physicsStep(result, dt, random)
    remaining -= dt
  }

  return result
}

function physicsStep(game: CocktailMerger, dt: number, random: Random): CocktailMerger {
  const moving = game.cocktails.map((cocktail) => integrate(cocktail, dt))
  const removed = new Set<number>()
  const additions: Cocktail[] = []
  const events: MergeEvent[] = []
  let nextId = game.nextId
  let eventId = game.eventId
  let score = game.score
  let bestTier = game.bestTier
  let activeShotId = game.activeShotId
  let activeShotTime = game.activeShotTime

  for (let iteration = 0; iteration < 5; iteration += 1) {
    for (let i = 0; i < moving.length; i += 1) {
      const first = moving[i]
      if (removed.has(first.id)) continue
      for (let j = i + 1; j < moving.length; j += 1) {
        const second = moving[j]
        if (removed.has(second.id) || !overlaps(first, second)) continue

        propagateCapture(first, second)

        if (first.tier === second.tier) {
          removed.add(first.id)
          removed.add(second.id)
          const tier = Math.min(first.tier + 1, TIER_COUNT - 1)
          const firstMass = mass(first)
          const secondMass = mass(second)
          const totalMass = firstMass + secondMass
          const merged = constrain(
            makeCocktail(
              nextId,
              (first.x * firstMass + second.x * secondMass) / totalMass,
              (first.y * firstMass + second.y * secondMass) / totalMass,
              tier,
              ((first.vx * firstMass + second.vx * secondMass) / totalMass) * MERGE_MOMENTUM,
              ((first.vy * firstMass + second.vy * secondMass) / totalMass) * MERGE_MOMENTUM,
              first.captured || second.captured,
              game.rules.radiusGrowth,
            ),
          )
          additions.push(merged)
          const points = (tier + 1) * 25
          events.push({
            id: eventId,
            cocktailId: merged.id,
            x: merged.x,
            y: merged.y,
            tier,
            points,
          })
          score += points
          bestTier = Math.max(bestTier, tier)
          if (activeShotId === first.id || activeShotId === second.id) activeShotId = nextId
          nextId += 1
          eventId += 1
          break
        }

        collide(first, second)
      }
    }
  }

  const cocktails = [...moving.filter((cocktail) => !removed.has(cocktail.id)), ...additions]
  const active = cocktails.find((cocktail) => cocktail.id === activeShotId)
  let ready = game.ready
  let readyIn = game.readyIn
  let currentTier = game.currentTier
  let nextTier = game.nextTier
  let launcherX = game.launcherX

  if (activeShotId !== null) {
    activeShotTime += dt
    const timedRelease =
      game.rules.releaseShotAfter !== null &&
      activeShotTime >= game.rules.releaseShotAfter
    if (!active || active.settled || timedRelease) {
      activeShotId = null
      readyIn = READY_DELAY
    }
  } else if (!ready && activeShotId === null) {
    readyIn -= dt
    if (readyIn <= 0) {
      currentTier = nextTier
      nextTier = randomStartingTier(random, game.rules.startingTierWeights)
      ready = true
      readyIn = 0
      activeShotTime = 0
      launcherX = 0
    }
  }

  const overflow =
    game.rules.overflowY !== null &&
    cocktails.some(
      (cocktail) =>
        cocktail.captured &&
        game.rules.overflowY !== null &&
        cocktail.y - cocktail.radius < game.rules.overflowY,
    )
  const gameOver =
    game.gameOver || overflow || cocktails.length > game.rules.maxCocktails

  return {
    ...game,
    cocktails,
    score,
    bestTier,
    currentTier,
    nextTier,
    launcherX,
    ready: gameOver ? false : ready,
    activeShotId: gameOver ? null : activeShotId,
    activeShotTime,
    readyIn,
    gameOver,
    nextId,
    eventId,
    mergeEvents: [...game.mergeEvents, ...events],
  }
}

function makeCocktail(
  id: number,
  x: number,
  y: number,
  tier: number,
  vx: number,
  vy: number,
  captured = false,
  radiusGrowth = RADIUS_GROWTH,
): Cocktail {
  return {
    id,
    x,
    y,
    tier,
    vx,
    vy,
    captured,
    settled: false,
    radius: radiusFor(tier, radiusGrowth),
  }
}

function integrate(cocktail: Cocktail, dt: number): Cocktail {
  const endFactor = smoothstep(END_GLIDE_START, LANE.endStopY, cocktail.y)
  const drag = mix(0.76, 1.35, endFactor)
  const damping = Math.exp(-drag * dt)
  const next = {
    ...cocktail,
    x: cocktail.x + cocktail.vx * dt,
    y: cocktail.y + cocktail.vy * dt,
    vx: cocktail.vx * damping,
    vy: cocktail.vy * damping,
  }
  const speed = Math.hypot(next.vx, next.vy)
  if (next.captured && speed < SLEEP_SPEED) {
    next.vx = 0
    next.vy = 0
    next.settled = true
  } else if (speed >= SLEEP_SPEED * 1.25) {
    next.settled = false
  }
  if (speed > MAX_SPEED) {
    next.vx *= MAX_SPEED / speed
    next.vy *= MAX_SPEED / speed
  }
  return constrain(next)
}

function constrain(cocktail: Cocktail): Cocktail {
  const left = -LANE.halfWidth + cocktail.radius
  const right = LANE.halfWidth - cocktail.radius
  if (cocktail.x < left) {
    cocktail.x = left
    if (cocktail.vx < 0) cocktail.vx *= -WALL_RESTITUTION
  } else if (cocktail.x > right) {
    cocktail.x = right
    if (cocktail.vx > 0) cocktail.vx *= -WALL_RESTITUTION
  }
  if (cocktail.y < 0) {
    cocktail.y = 0
    if (cocktail.vy < 0) cocktail.vy = 0
  }
  const captureFloor = LANE.endZoneStart + cocktail.radius
  if (!cocktail.captured && cocktail.y >= captureFloor) cocktail.captured = true
  const farLimit = LANE.endStopY - cocktail.radius
  if (cocktail.y > farLimit) {
    cocktail.y = farLimit
    if (cocktail.vy > 0) cocktail.vy *= -END_RESTITUTION
    cocktail.vx *= 0.72
    cocktail.captured = true
    cocktail.settled = false
  }
  return cocktail
}

function overlaps(first: Cocktail, second: Cocktail) {
  const distance = Math.hypot(second.x - first.x, second.y - first.y)
  return distance < (first.radius + second.radius) * COLLISION_REACH
}

function collide(first: Cocktail, second: Cocktail) {
  const dx = second.x - first.x
  const dy = second.y - first.y
  const distance = Math.max(Math.hypot(dx, dy), 0.001)
  const nx = dx / distance
  const ny = dy / distance
  const overlap = (first.radius + second.radius) * COLLISION_REACH - distance
  const firstInverseMass = 1 / mass(first)
  const secondInverseMass = 1 / mass(second)
  const inverseMass = firstInverseMass + secondInverseMass
  const correction = (Math.max(overlap - 0.04, 0) / inverseMass) * 0.76
  first.x -= correction * nx * firstInverseMass
  first.y -= correction * ny * firstInverseMass
  second.x += correction * nx * secondInverseMass
  second.y += correction * ny * secondInverseMass
  first.settled = false
  second.settled = false

  const relativeX = second.vx - first.vx
  const relativeY = second.vy - first.vy
  const relativeSpeed = relativeX * nx + relativeY * ny
  if (relativeSpeed < 0) {
    const impulse = (-(1 + BALL_RESTITUTION) * relativeSpeed) / inverseMass
    first.vx -= impulse * nx * firstInverseMass
    first.vy -= impulse * ny * firstInverseMass
    second.vx += impulse * nx * secondInverseMass
    second.vy += impulse * ny * secondInverseMass

    let tangentX = relativeX - relativeSpeed * nx
    let tangentY = relativeY - relativeSpeed * ny
    const tangentLength = Math.hypot(tangentX, tangentY)
    if (tangentLength > 0.0001) {
      tangentX /= tangentLength
      tangentY /= tangentLength
      const tangentSpeed = relativeX * tangentX + relativeY * tangentY
      const friction = clamp(
        -tangentSpeed / inverseMass,
        -impulse * COLLISION_FRICTION,
        impulse * COLLISION_FRICTION,
      )
      first.vx -= friction * tangentX * firstInverseMass
      first.vy -= friction * tangentY * firstInverseMass
      second.vx += friction * tangentX * secondInverseMass
      second.vy += friction * tangentY * secondInverseMass
    }
  }
  constrain(first)
  constrain(second)
}

function propagateCapture(first: Cocktail, second: Cocktail) {
  if (!first.captured && !second.captured) return
  if (first.y + first.radius >= LANE.endZoneStart) first.captured = true
  if (second.y + second.radius >= LANE.endZoneStart) second.captured = true
}

function mass(cocktail: Cocktail) {
  return Math.PI * cocktail.radius * cocktail.radius
}

function smoothstep(edge0: number, edge1: number, value: number) {
  const progress = clamp((value - edge0) / (edge1 - edge0), 0, 1)
  return progress * progress * (3 - 2 * progress)
}

function mix(from: number, to: number, progress: number) {
  return from + (to - from) * progress
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, value))
}
