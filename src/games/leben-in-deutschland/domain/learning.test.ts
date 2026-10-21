import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  DAY,
  isLearnerState,
  mergeAttempts,
  parseQuestions,
  orderedQuestions,
  repeatMistake,
  studyRating,
  toggleSavedQuestion,
  reviewsFrom,
  type Attempt,
} from './learning'

const start = Date.UTC(2026, 9, 21, 10)
const attempt = (
  id: string,
  at: number,
  rating: Attempt['rating'] = 'remembered',
  mode: Attempt['mode'] = 'study',
): Attempt => ({ id, itemId: 'q:81', rating, mode, at })
describe('personal learning schedule', () => {
  it('keeps the actual 310 answered general/Bayern questions', () => {
    const data: unknown = JSON.parse(
      readFileSync('public/games/trivia/leben-in-deutschland-catalog.json', 'utf8'),
    )
    const questions = parseQuestions(data)
    expect(questions).toHaveLength(310)
    expect(questions.filter((q) => q.bundesland === 'bayern')).toHaveLength(10)
  })
  it('counts study days in the learner’s Berlin timezone', () => {
    const at = Date.UTC(2026, 9, 21, 22, 30)
    const reviews = reviewsFrom([
      attempt('first-attempt', at),
      attempt('second-attempt', at + 2 * 60 * 60_000),
    ])
    expect(reviews.get('q:81')?.days).toHaveLength(1)
  })
  it('does not award repeated same-day clicks extra recall days', () => {
    const state = reviewsFrom([
      attempt('first-attempt', start),
      attempt('second-attempt', start + 1000),
    ])
    expect(state.get('q:81')?.days).toHaveLength(1)
    expect(state.get('q:81')?.interval).toBe(1)
  })
  it('extends intervals after later recall and resets after help or a lapse', () => {
    const history = [
      attempt('first-attempt', start),
      attempt('second-attempt', start + DAY),
      attempt('third-attempt', start + 4 * DAY),
    ]
    expect(reviewsFrom(history).get('q:81')?.interval).toBe(7)
    expect(reviewsFrom(history).get('q:81')?.days).toHaveLength(3)
    const helped = reviewsFrom([
      ...history,
      attempt('helped-attempt', start + 5 * DAY, 'help'),
    ]).get('q:81')
    expect(helped?.days).toHaveLength(0)
    expect(helped?.due).toBe(start + 6 * DAY)
    const failed = reviewsFrom([
      ...history,
      attempt('failed-attempt', start + 5 * DAY, 'again'),
    ]).get('q:81')
    expect(failed?.due).toBe(start + 5 * DAY + 600_000)
    expect(failed?.lapses).toBe(1)
  })
  it('keeps exam recognition out of recall mastery', () => {
    expect(reviewsFrom([attempt('exam-attempt', start, 'remembered', 'exam')]).size).toBe(0)
  })
  it('uses objective grading and treats guessed correct answers as uncertain', () => {
    const q = { id: 81, question: 'Who?', answers: ['A', 'B', 'C', 'D'], correct_answer: 'B' }
    expect(studyRating(q, 'A', false)).toBe('again')
    expect(studyRating(q, 'B', true)).toBe('help')
    expect(studyRating(q, 'B', false)).toBe('remembered')
  })
  it('keeps older self-assessments out of quiz mastery, but schedules exam mistakes', () => {
    expect(reviewsFrom([attempt('legacy-attempt', start, 'remembered', 'recall')]).size).toBe(0)
    expect(reviewsFrom([attempt('exam-failure', start, 'again', 'exam')]).get('q:81')?.due).toBe(
      start + 600_000,
    )
  })
  it('keeps all questions while prioritizing due reviews, and can isolate weak questions', () => {
    const questions = [1, 81, 2].map((id) => ({
      id,
      question: 'Q',
      answers: ['A', 'B', 'C', 'D'],
      correct_answer: 'A',
    }))
    const history = [attempt('wrong-attempt', start, 'again')]
    expect(orderedQuestions(questions, history, start + DAY).map((q) => q.id)[0]).toBe(81)
    expect(orderedQuestions(questions, history, start + DAY)).toHaveLength(3)
    expect(orderedQuestions(questions, history, start + DAY, true).map((q) => q.id)).toEqual([81])
  })
  it('repeats a mistake after other questions without creating an endless loop', () => {
    const next = repeatMistake([1, 2, 3, 4, 5], 0)
    expect(next).toEqual([1, 2, 3, 4, 1, 5])
    expect(repeatMistake(next, 4)).toEqual(next)
    expect(repeatMistake([1, 2], 0)).toEqual([1, 2])
  })
  it('toggles saved questions without mutating the original list', () => {
    const saved = [81]
    expect(toggleSavedQuestion(saved, 28)).toEqual([81, 28])
    expect(saved).toEqual([81])
    expect(toggleSavedQuestion(saved, 81)).toEqual([])
    expect(toggleSavedQuestion(saved, 301)).toEqual([81])
  })
  it('accepts older profiles and validates saved question IDs', () => {
    expect(isLearnerState({ dailyTarget: 12, session: null })).toBe(true)
    expect(isLearnerState({ dailyTarget: 12, session: null, bookmarks: [1, 81, 311] })).toBe(true)
    for (const bookmarks of [[301], [81, 81], ['81'], [0], [1.5]])
      expect(isLearnerState({ dailyTarget: 12, session: null, bookmarks })).toBe(false)
  })
  it('deduplicates offline replay and rejects malformed resumed sessions', () => {
    const a = attempt('first-attempt', start)
    expect(mergeAttempts([a], [a])).toEqual([a])
    expect(
      isLearnerState({ dailyTarget: 12, session: { items: [], answers: [null], kind: 'learn' } }),
    ).toBe(false)
    expect(isLearnerState({ dailyTarget: 12, session: null })).toBe(true)
  })
})
