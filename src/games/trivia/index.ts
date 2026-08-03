import { lazy } from 'react'

import type { GameDefinition } from '@/games/game-definition'
import { TriviaLogo } from '@/games/trivia/trivia-logo'

export const trivia = {
  id: 'trivia',
  path: 'trivia',
  title: 'Trivia',
  description: 'An endless mix of questions and subjects.',
  Icon: TriviaLogo,
  Screen: lazy(() => import('./screens/trivia-screen')),
} satisfies GameDefinition
