import { LANE } from '@/games/tropical-juice/logic'

export const BOARD_IMAGE =
  '/games/tropical-juice/assets/board-background-close-perspective.png'
export const ASSET_ROOT = '/games/tropical-juice/assets/sprites'
export const COIN_IMAGE = '/games/tropical-juice/assets/ui/citrus-coin.png'

export const JUICE_LEVELS = [
  'red_berry_juice',
  'lemon_juice',
  'green_lime_juice',
  'pink_coconut_drink',
  'orange_juice',
  'mint_mojito',
  'dragonfruit_drink',
  'blueberry_punch',
  'pink_smoothie',
  'tropical_punch_pitcher',
] as const

export const BASE_JUICE_WIDTH = 10
const TABLE_NEAR_HALF_WIDTH = 46.5
const TABLE_FAR_HALF_WIDTH = 33.5
export const TROPICAL_RULES = {
  startingTierWeights: [1, 0, 0, 0],
  maxCocktails: Number.POSITIVE_INFINITY,
  overflowY: LANE.overflowY,
  radiusGrowth: 1.2,
  releaseShotAfter: 0.85,
} as const

export type BoardPoint = {
  left: number
  top: number
  scale: number
}

export type JuiceOrder = {
  id: number
  tier: number
  reward: number
}

export type MergeBurstData = {
  id: number
  left: number
  top: number
  points: number
}

export function createOrder(
  id: number,
  tier = 2 + Math.floor(Math.random() * 4),
): JuiceOrder {
  return { id, tier, reward: (tier + 1) * 120 }
}

export function juiceImage(tier: number) {
  return `${ASSET_ROOT}/${JUICE_LEVELS[tier]}.png`
}

export function projectToBoard(x: number, y: number): BoardPoint {
  const progress = Math.max(0, Math.min(1, y / LANE.length)) ** 1.04
  const halfWidth = mix(TABLE_NEAR_HALF_WIDTH, TABLE_FAR_HALF_WIDTH, progress)
  return {
    left: 50 + (x / LANE.halfWidth) * halfWidth,
    top: mix(74, 25, progress),
    scale: mix(1, 0.74, progress),
  }
}

export function pointerXToLane(clientX: number, boardBounds: DOMRect) {
  const screenPercent = (clientX - boardBounds.left) / boardBounds.width
  return ((screenPercent - 0.5) / (TABLE_NEAR_HALF_WIDTH / 100)) * LANE.halfWidth
}

function mix(from: number, to: number, progress: number) {
  return from + (to - from) * progress
}
