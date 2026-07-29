import { lazy } from 'react'

import type { GameDefinition } from '@/games/game-definition'
import { TropicalJuiceLogo } from '@/games/tropical-juice/tropical-juice-logo'

export const tropicalJuice = {
  id: 'tropical-juice',
  path: 'tropical-juice',
  title: 'Tropical Juice',
  description: 'Serve colorful tropical drinks from a sunny beachside stand.',
  Icon: TropicalJuiceLogo,
  Screen: lazy(() => import('./screens/tropical-juice-screen')),
} satisfies GameDefinition
