import { crossword } from '@/games/crossword'
import type { GameDefinition } from '@/games/game-definition'
import { lebenInDeutschland } from '@/games/leben-in-deutschland'
import { trivia } from '@/games/trivia'
import { tropicalJuice } from '@/games/tropical-juice'
import { wordle } from '@/games/wordle'

export const games = [
  wordle,
  crossword,
  trivia,
  lebenInDeutschland,
  tropicalJuice,
] satisfies readonly GameDefinition[]
