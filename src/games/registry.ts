import { crossword } from '@/games/crossword'
import type { GameDefinition } from '@/games/game-definition'
import { tropicalJuice } from '@/games/tropical-juice'
import { wordle } from '@/games/wordle'

export const games = [
  wordle,
  crossword,
  tropicalJuice,
] satisfies readonly GameDefinition[]
