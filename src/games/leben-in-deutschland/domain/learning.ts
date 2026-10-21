import { shuffle } from '../../trivia/domain/trivia'

export type Question = {
  id: number
  question: string
  answers: string[]
  correct_answer: string
  bundesland?: string
  images?: { data_uri: string; url: string }[]
}
export type Rating = 'again' | 'help' | 'remembered'
export type Attempt = {
  id: string
  itemId: string
  mode: 'recall' | 'mission' | 'exam' | 'study'
  answer?: string
  rating: Rating
  at: number
}
export type Review = {
  itemId: string
  due: number
  interval: number
  days: string[]
  lapses: number
}
export type Session = {
  items: string[]
  index: number
  completed: number
  startedAt: number
  kind: 'learn' | 'exam'
  answers: { questionId: number; answer: string }[]
  score?: number
  selected?: string | null
  onlyWeak?: boolean
  onlySaved?: boolean
}
export type LearnerState = { session: Session | null; dailyTarget: number; bookmarks?: number[] }
export const DAY = 86_400_000
export const DEFAULT_STATE: LearnerState = { session: null, dailyTarget: 12 }
const intervals = [1, 3, 7, 14, 30, 60]
export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
export function isRating(value: unknown): value is Rating {
  return value === 'again' || value === 'help' || value === 'remembered'
}
export function isAttempt(a: unknown): a is Attempt {
  return (
    isRecord(a) &&
    typeof a.id === 'string' &&
    /^[\w-]{10,80}$/.test(a.id) &&
    typeof a.itemId === 'string' &&
    /^(q:\d{1,3}|m:[a-z-]{1,40})$/.test(a.itemId) &&
    (a.mode === 'recall' || a.mode === 'mission' || a.mode === 'exam' || a.mode === 'study') &&
    (a.answer === undefined || (typeof a.answer === 'string' && a.answer.length < 2000)) &&
    isRating(a.rating) &&
    typeof a.at === 'number' &&
    Number.isFinite(a.at) &&
    a.at > 0
  )
}
export function isLearnerState(s: unknown): s is LearnerState {
  if (
    !isRecord(s) ||
    typeof s.dailyTarget !== 'number' ||
    !Number.isInteger(s.dailyTarget) ||
    s.dailyTarget < 4 ||
    s.dailyTarget > 30
  )
    return false
  if (
    s.bookmarks !== undefined &&
    (!Array.isArray(s.bookmarks) ||
      s.bookmarks.length > 310 ||
      new Set(s.bookmarks).size !== s.bookmarks.length ||
      !s.bookmarks.every(isStudyQuestionId))
  )
    return false
  if (s.session === null) return true
  const x = s.session
  return (
    isRecord(x) &&
    (x.kind === 'learn' || x.kind === 'exam') &&
    (x.score === undefined ||
      (typeof x.score === 'number' &&
        Number.isInteger(x.score) &&
        x.score >= 0 &&
        x.score <= 1000)) &&
    (x.selected === undefined || x.selected === null || typeof x.selected === 'string') &&
    (x.onlyWeak === undefined || typeof x.onlyWeak === 'boolean') &&
    (x.onlySaved === undefined || typeof x.onlySaved === 'boolean') &&
    Array.isArray(x.answers) &&
    x.answers.length <= 33 &&
    x.answers.every(
      (a: unknown) =>
        isRecord(a) &&
        typeof a.questionId === 'number' &&
        Number.isInteger(a.questionId) &&
        typeof a.answer === 'string' &&
        a.answer.length < 2000,
    ) &&
    Array.isArray(x.items) &&
    x.items.length <= 1000 &&
    x.items.every(
      (i: unknown) => typeof i === 'string' && /^(q:\d{1,3}|m:[a-z-]{1,40})$/.test(i),
    ) &&
    typeof x.index === 'number' &&
    Number.isInteger(x.index) &&
    x.index >= 0 &&
    x.index <= x.items.length &&
    typeof x.completed === 'number' &&
    Number.isInteger(x.completed) &&
    x.completed >= 0 &&
    x.completed <= x.items.length &&
    typeof x.startedAt === 'number' &&
    Number.isFinite(x.startedAt) &&
    x.startedAt > 0
  )
}
export function mergeAttempts(...groups: readonly Attempt[][]): Attempt[] {
  return [...new Map(groups.flat().map((a) => [a.id, a])).values()].toSorted(
    (a, b) => a.at - b.at || a.id.localeCompare(b.id),
  )
}
export function reviewsFrom(attempts: readonly Attempt[]): Map<string, Review> {
  const reviews = new Map<string, Review>()
  for (const a of mergeAttempts([...attempts])) {
    // Exam mistakes trigger review, but exam hits and old self-ratings cannot increase mastery.
    if (a.mode !== 'study' && !(a.mode === 'exam' && a.rating === 'again')) continue
    const old = reviews.get(a.itemId)
    const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(a.at)
    let days = old?.days ?? []
    let interval = old?.interval ?? 0
    if (a.rating === 'remembered') {
      if (!days.includes(day)) {
        days = [...days, day]
        interval = intervals[Math.min(days.length - 1, intervals.length - 1)] ?? 60
      }
    } else {
      days = []
      interval = 0
    }
    reviews.set(a.itemId, {
      itemId: a.itemId,
      due:
        a.at +
        (a.rating === 'again'
          ? 10 * 60_000
          : a.rating === 'help'
            ? DAY
            : Math.max(1, interval) * DAY),
      interval,
      days,
      lapses: (old?.lapses ?? 0) + (a.rating === 'again' ? 1 : 0),
    })
  }
  return reviews
}
export function parseQuestions(value: unknown): Question[] {
  if (!Array.isArray(value)) throw new Error('Invalid question catalogue')
  const questions = value.filter(
    (q): q is Question =>
      !!q &&
      typeof q === 'object' &&
      typeof q.id === 'number' &&
      typeof q.question === 'string' &&
      Array.isArray(q.answers) &&
      q.answers.length === 4 &&
      q.answers.every((a: unknown) => typeof a === 'string') &&
      typeof q.correct_answer === 'string' &&
      q.answers.includes(q.correct_answer) &&
      (!q.bundesland || q.bundesland === 'bayern'),
  )
  if (questions.length !== 310 || new Set(questions.map((q) => q.id)).size !== 310)
    throw new Error('Expected 310 answered Bayern questions')
  return questions
}

export function studyRating(question: Question, answer: string, unsure: boolean): Rating {
  return answer !== question.correct_answer ? 'again' : unsure ? 'help' : 'remembered'
}

export function orderedQuestions(
  questions: readonly Question[],
  attempts: readonly Attempt[],
  now: number,
  onlyWeak = false,
): Question[] {
  const reviews = reviewsFrom(attempts)
  if (onlyWeak)
    return shuffle(
      questions.filter((q) => {
        const r = reviews.get(`q:${q.id}`)
        return r && r.days.length < 3 && (r.lapses > 0 || r.days.length === 0)
      }),
    )
  const due = questions.filter((q) => (reviews.get(`q:${q.id}`)?.due ?? Infinity) <= now)
  const fresh = questions.filter((q) => !reviews.has(`q:${q.id}`))
  const later = questions.filter((q) => (reviews.get(`q:${q.id}`)?.due ?? 0) > now)
  return [...shuffle(due), ...shuffle(fresh), ...shuffle(later)]
}
export function repeatMistake(ids: readonly number[], index: number): number[] {
  const current = ids[index]
  if (
    current === undefined ||
    ids.length - index - 1 < 2 ||
    ids.filter((id) => id === current).length >= 2
  )
    return [...ids]
  const insertAt = Math.min(index + 4, ids.length)
  return [...ids.slice(0, insertAt), current, ...ids.slice(insertAt)]
}

export function isStudyQuestionId(id: unknown): id is number {
  return (
    typeof id === 'number' &&
    Number.isInteger(id) &&
    ((id >= 1 && id <= 300) || (id >= 311 && id <= 320))
  )
}
export function toggleSavedQuestion(ids: readonly number[], id: number): number[] {
  if (!isStudyQuestionId(id)) return [...ids]
  return ids.includes(id) ? ids.filter((saved) => saved !== id) : [...ids, id]
}
