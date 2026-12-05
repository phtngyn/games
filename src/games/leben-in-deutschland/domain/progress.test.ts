import { describe, expect, it } from 'vitest'

import type { Question, Session } from './learning'
import { restoreProgress } from './progress'

const questions: Question[] = [
  { id: 1, question: 'Question', answers: ['A', 'B', 'C', 'D'], correct_answer: 'A' },
]
const progress = { ids: [1], index: 0, score: 1, selected: 'A', onlySaved: true }

describe('round restoration', () => {
  it('preserves revealed answers and saved-only practice across reloads', () => {
    expect(restoreProgress(questions, null, progress)).toEqual({ ...progress, onlyWeak: false })
  })

  it('restores the same round from the synced session format', () => {
    const session: Session = {
      kind: 'learn',
      items: ['q:1'],
      index: 0,
      completed: 0,
      startedAt: 0,
      answers: [],
      score: 1,
      selected: 'A',
      onlySaved: true,
    }
    expect(restoreProgress(questions, session)).toEqual(restoreProgress(questions, null, progress))
  })

  it.each([
    ['5 %', '5%'],
    ['Bundestagswahl.', 'Bundestagswahl'],
  ])('restores the saved label %s as %s after a catalogue refresh', (previous, current) => {
    const updated = [
      { id: 1, question: 'Question', answers: [current, 'B', 'C', 'D'], correct_answer: current },
    ]
    const stored = { ...progress, selected: previous }
    expect(restoreProgress(updated, null, stored)).toEqual({
      ...stored,
      selected: current,
      onlyWeak: false,
    })
  })

  it('rejects stale catalogue IDs, invalid positions and answers', () => {
    for (const invalid of [{ ids: [301] }, { index: 1 }, { selected: 'missing' }, { score: -1 }]) {
      expect(restoreProgress(questions, null, { ...progress, ...invalid })).toBeNull()
    }
  })
})
