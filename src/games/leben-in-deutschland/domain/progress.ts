import type { Question, Session } from './learning'

export const PROGRESS_KEY = 'games:leben-in-deutschland:progress'
export type Progress = {
  ids: number[]
  index: number
  score: number
  selected: string | null
  onlyWeak: boolean
  onlySaved: boolean
}

function comparableAnswer(answer: string) {
  return answer
    .toLowerCase()
    .replace(/[\s"„“”]/g, '')
    .replace(/\.$/, '')
}

export function restoreProgress(
  questions: Question[],
  saved?: Session | null,
  stored: unknown = null,
): Progress | null {
  try {
    const value: unknown = saved
      ? {
          ids: saved.items.map((id) => Number(id.slice(2))),
          index: saved.index,
          score: saved.score ?? 0,
          selected: saved.selected ?? null,
          onlyWeak: saved.onlyWeak ?? false,
          onlySaved: saved.onlySaved ?? false,
        }
      : stored
    if (
      !value ||
      typeof value !== 'object' ||
      !('ids' in value) ||
      !Array.isArray(value.ids) ||
      !value.ids.length ||
      value.ids.length > 1000
    )
      return null
    const available = new Set(questions.map((q) => q.id))
    if (!value.ids.every((id: unknown) => typeof id === 'number' && available.has(id))) return null
    if (
      !('index' in value) ||
      typeof value.index !== 'number' ||
      !Number.isInteger(value.index) ||
      value.index < 0 ||
      value.index >= value.ids.length
    )
      return null
    if (
      !('score' in value) ||
      typeof value.score !== 'number' ||
      !Number.isInteger(value.score) ||
      value.score < 0
    )
      return null
    let selected = 'selected' in value && typeof value.selected === 'string' ? value.selected : null
    const currentId = value.ids[value.index]
    const current = questions.find((q) => q.id === currentId)
    if (selected && current && !current.answers.includes(selected)) {
      // Older rounds store the answer text from the catalogue available at selection time.
      const key = comparableAnswer(selected)
      const matches = current.answers.filter((answer) => comparableAnswer(answer) === key)
      if (matches.length !== 1) return null
      selected = matches[0]
    }
    return {
      ids: value.ids,
      index: value.index,
      score: value.score,
      selected,
      onlyWeak: 'onlyWeak' in value && value.onlyWeak === true,
      onlySaved: 'onlySaved' in value && value.onlySaved === true,
    }
  } catch {
    return null
  }
}
