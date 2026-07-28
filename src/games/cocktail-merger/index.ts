import { lazy } from 'react'

import { CocktailMergerLogo } from '@/games/cocktail-merger/template/cocktail-merger-logo'
import type { GameDefinition } from '@/games/game-definition'

export const cocktailMerger = {
  id: 'cocktail-merger',
  path: 'cocktail-merger',
  title: 'Cocktail Merger',
  description: 'Slide, shoot, and merge your way to the ultimate tropical drink.',
  Icon: CocktailMergerLogo,
  Screen: lazy(() => import('./template/cocktail-merger-template')),
} satisfies GameDefinition
