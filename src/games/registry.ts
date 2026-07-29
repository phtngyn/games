import { cocktailMerger } from '@/games/cocktail-merger'
import { crossword } from '@/games/crossword'
import type { GameDefinition } from '@/games/game-definition'
import { tropicalJuice } from '@/games/tropical-juice'
import { wordle } from '@/games/wordle'

export const games = [
  wordle,
  crossword,
  cocktailMerger,
  tropicalJuice,
] satisfies readonly GameDefinition[]
