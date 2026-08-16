import { lazy } from 'react'

import type { GameDefinition } from '@/games/game-definition'
import { TriviaLogo } from '@/games/trivia/trivia-logo'

export const lebenInDeutschland = {
  id: 'leben-in-deutschland',
  path: 'leben-in-deutschland',
  title: 'Leben in Deutschland',
  description: 'Practice the official questions for the test.',
  Icon: TriviaLogo,
  Screen: lazy(() => import('./screen')),
} satisfies GameDefinition
