import { ArrowRight, Check, ChevronDown } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react'

import { createRounds, type TriviaQuestion } from '@/games/trivia/domain/trivia'
import { useSound } from '@/platform/audio/sound-context'

type GameState =
  | { name: 'loading' }
  | { message: string; name: 'error' }
  | { name: 'playing'; questions: TriviaQuestion[] }

type Level = TriviaQuestion['difficulty'] | 'mix'
type GameConfig = { categories: string[]; level: Level }
const CATEGORY_STORAGE_KEY = 'games:trivia:categories'

const levels: { label: string; value: Level }[] = [
  { label: 'Easy', value: 'easy' },
  { label: 'Medium', value: 'medium' },
  { label: 'Hard', value: 'hard' },
  { label: 'Mix', value: 'mix' },
]

function isLevel(value: string): value is Level {
  return value === 'easy' || value === 'medium' || value === 'hard' || value === 'mix'
}

function loadSelectedCategories(categories: string[]) {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(CATEGORY_STORAGE_KEY) ?? 'null')
    if (!Array.isArray(stored) || !stored.every((category) => typeof category === 'string')) {
      return new Set(categories)
    }
    const available = new Set(categories)
    return new Set(stored.filter((category) => available.has(category)))
  } catch {
    return new Set(categories)
  }
}

function GameSetup({
  categories,
  onStart,
}: {
  categories: string[]
  onStart: (config: GameConfig) => void
}) {
  const sound = useSound()
  const [level, setLevel] = useState<Level>('mix')
  const [selectedCategories, setSelectedCategories] = useState(() =>
    loadSelectedCategories(categories),
  )
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const allSelected = selectedCategories.size === categories.length
  useEffect(() => {
    try {
      const selected = categories.filter((category) => selectedCategories.has(category))
      window.localStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(selected))
    } catch {
      // Selection still works when storage is unavailable.
    }
  }, [categories, selectedCategories])
  const selectLevel = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (!isLevel(event.currentTarget.value)) return
      sound.play('select')
      setLevel(event.currentTarget.value)
    },
    [sound],
  )
  const toggleCategory = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const category = event.currentTarget.value
      sound.play('select')
      setSelectedCategories((current) => {
        const next = new Set(current)
        if (next.has(category)) next.delete(category)
        else next.add(category)
        return next
      })
    },
    [sound],
  )
  const toggleAll = useCallback(() => {
    sound.play('select')
    setSelectedCategories((current) =>
      current.size === categories.length ? new Set() : new Set(categories),
    )
  }, [categories, sound])
  const toggleCategoriesOpen = useCallback(() => {
    sound.play('navigate')
    setCategoriesOpen((current) => !current)
  }, [sound])
  const start = useCallback(() => {
    if (selectedCategories.size === 0) return
    sound.play('navigate')
    onStart({ categories: [...selectedCategories], level })
  }, [level, onStart, selectedCategories, sound])

  return (
    <section className="py-8">
      <div className="mb-10">
        <h1 className="text-5xl leading-none font-black tracking-[-0.065em]">Trivia</h1>
        <p className="mt-3 text-sm text-muted-foreground">Choose your challenge.</p>
      </div>

      <p className="mb-2.5 text-xs font-medium text-muted-foreground">Difficulty</p>
      <div className="grid grid-cols-4 rounded-xl bg-muted p-1" aria-label="Choose difficulty">
        {levels.map((option) => (
          <button
            key={option.value}
            type="button"
            value={option.value}
            onClick={selectLevel}
            aria-pressed={level === option.value}
            className={`min-h-10 rounded-lg px-2 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none ${level === option.value ? 'bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={toggleCategoriesOpen}
        aria-expanded={categoriesOpen}
        className="mt-4 flex min-h-14 w-full items-center justify-between rounded-xl border bg-card px-4 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:outline-none"
      >
        <span>
          <span className="block text-sm font-semibold">Categories</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {allSelected
              ? `All ${categories.length}`
              : `${selectedCategories.size} of ${categories.length} selected`}
          </span>
        </span>
        <ChevronDown
          className={`size-4 text-muted-foreground transition-transform ${categoriesOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {categoriesOpen && (
        <div className="mt-2 rounded-xl border bg-card p-2">
          <div className="mb-2 flex justify-end">
            <button
              type="button"
              onClick={toggleAll}
              aria-pressed={allSelected}
              className="min-h-8 rounded-lg px-2.5 text-xs font-semibold transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:outline-none"
            >
              {allSelected ? 'Clear all' : 'Select all'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5" aria-label="Choose categories">
            {categories.map((category) => {
              const selected = selectedCategories.has(category)
              return (
                <button
                  key={category}
                  type="button"
                  value={category}
                  onClick={toggleCategory}
                  aria-pressed={selected}
                  className="flex min-h-10 items-center justify-between gap-2 rounded-lg bg-muted/60 px-2.5 text-left text-xs font-medium transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:outline-none"
                >
                  <span className="line-clamp-2">{category}</span>
                  <span
                    className={`grid size-4 shrink-0 place-items-center rounded border ${selected ? 'border-foreground bg-foreground text-background' : 'text-transparent'}`}
                    aria-hidden="true"
                  >
                    <Check className="size-3" />
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={start}
        disabled={selectedCategories.size === 0}
        className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-opacity focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
      >
        Start
        <ArrowRight className="size-4" />
      </button>
    </section>
  )
}

function AnswerButton({
  answer,
  correctAnswer,
  onSelect,
  selectedAnswer,
}: {
  answer: string
  correctAnswer: string
  onSelect: (answer: string) => void
  selectedAnswer: string | null
}) {
  const revealed = selectedAnswer !== null
  const isCorrect = answer === correctAnswer
  const isSelected = answer === selectedAnswer
  const tone = revealed
    ? isCorrect
      ? 'border-game-positive bg-game-positive text-game-positive-foreground'
      : isSelected
        ? 'border-game-negative bg-game-negative text-game-negative-foreground'
        : 'opacity-45'
    : 'hover:border-foreground/30 hover:bg-muted'
  const select = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => onSelect(event.currentTarget.value),
    [onSelect],
  )

  return (
    <button
      type="button"
      value={answer}
      onClick={select}
      disabled={revealed}
      className={`min-h-14 rounded-xl border bg-card px-4 py-3 text-left text-sm font-semibold transition focus-visible:ring-2 focus-visible:outline-none disabled:cursor-default ${tone}`}
    >
      {answer}
    </button>
  )
}

function TriviaGame({
  level,
  onChangeSettings,
  questions,
}: {
  level: Level
  onChangeSettings: () => void
  questions: TriviaQuestion[]
}) {
  const [rounds, setRounds] = useState(() => createRounds(questions))
  const [roundIndex, setRoundIndex] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [answered, setAnswered] = useState(0)
  const round = rounds[roundIndex]
  const sound = useSound()

  const selectAnswer = useCallback(
    (answer: string) => {
      if (!round || selectedAnswer !== null) return
      setSelectedAnswer(answer)
      setAnswered((current) => current + 1)
      if (answer === round.correct_answer) {
        setScore((current) => current + 1)
        sound.play('success')
      } else {
        sound.play('error')
      }
    },
    [round, selectedAnswer, sound],
  )

  const next = useCallback(() => {
    sound.play('navigate')
    if (roundIndex >= rounds.length - 1) {
      setRounds(createRounds(questions))
      setRoundIndex(0)
    } else {
      setRoundIndex((current) => current + 1)
    }
    setSelectedAnswer(null)
  }, [questions, roundIndex, rounds.length, sound])
  const changeSettings = useCallback(() => {
    sound.play('navigate')
    onChangeSettings()
  }, [onChangeSettings, sound])

  if (!round) return null

  return (
    <section className="flex min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col py-6">
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
        <button
          type="button"
          onClick={changeSettings}
          className="rounded-full bg-muted px-2.5 py-1 font-semibold capitalize transition-colors hover:bg-border focus-visible:ring-2 focus-visible:outline-none"
          aria-label="Change difficulty and categories"
        >
          {level}
        </button>
        <span>
          {score} correct · {answered} answered
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-center py-8">
        <p className="text-xs font-semibold text-muted-foreground">{round.category}</p>
        <h1 className="mt-3 text-3xl leading-tight font-bold tracking-tight">{round.question}</h1>

        <div className="mt-8 grid gap-2.5">
          {round.answers.map((answer) => (
            <AnswerButton
              key={answer}
              answer={answer}
              correctAnswer={round.correct_answer}
              onSelect={selectAnswer}
              selectedAnswer={selectedAnswer}
            />
          ))}
        </div>

        <div className="mt-6 min-h-12">
          {selectedAnswer !== null && (
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-semibold">
                {selectedAnswer === round.correct_answer ? 'Correct.' : 'Not quite.'}
              </p>
              <button
                type="button"
                onClick={next}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground focus-visible:ring-2 focus-visible:outline-none"
              >
                Next
                <ArrowRight className="size-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default function TriviaScreen() {
  const [state, setState] = useState<GameState>({ name: 'loading' })
  const [config, setConfig] = useState<GameConfig | null>(null)
  const clearConfig = useCallback(() => setConfig(null), [])
  const categories = useMemo(
    () =>
      state.name === 'playing'
        ? [...new Set(state.questions.map((question) => question.category))].toSorted()
        : [],
    [state],
  )
  const filteredQuestions = useMemo(() => {
    if (state.name !== 'playing' || config === null) return []
    const selectedCategories = new Set(config.categories)
    return state.questions.filter(
      (question) =>
        selectedCategories.has(question.category) &&
        (config.level === 'mix' || question.difficulty === config.level),
    )
  }, [config, state])

  const loadGame = useCallback(() => {
    const controller = new AbortController()
    setState({ name: 'loading' })
    void fetch('/games/trivia/questions.json', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Question request failed: ${response.status}`)
        const data: unknown = await response.json()
        return parseQuestions(data)
      })
      .then((questions) => setState({ name: 'playing', questions }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setState({ message: 'Could not load the questions.', name: 'error' })
      })
    return () => controller.abort()
  }, [])

  useEffect(loadGame, [loadGame])

  if (state.name === 'loading') {
    return (
      <div className="grid min-h-[70dvh] place-items-center text-sm text-muted-foreground">
        Loading questions…
      </div>
    )
  }
  if (state.name === 'error') {
    return (
      <div className="grid min-h-[70dvh] place-items-center text-center">
        <div>
          <p className="text-sm text-muted-foreground">{state.message}</p>
          <button type="button" onClick={loadGame} className="mt-4 text-sm font-semibold underline">
            Try again
          </button>
        </div>
      </div>
    )
  }
  if (config === null) return <GameSetup categories={categories} onStart={setConfig} />
  return (
    <TriviaGame level={config.level} questions={filteredQuestions} onChangeSettings={clearConfig} />
  )
}

function parseQuestions(data: unknown): TriviaQuestion[] {
  if (!Array.isArray(data) || !data.every(isTriviaQuestion)) {
    throw new Error('Invalid trivia question data')
  }
  return data
}

function isTriviaQuestion(value: unknown): value is TriviaQuestion {
  if (typeof value !== 'object' || value === null) return false
  if (!('category' in value) || typeof value.category !== 'string') return false
  if (!('question' in value) || typeof value.question !== 'string') return false
  if (!('correct_answer' in value) || typeof value.correct_answer !== 'string') return false
  if (!('incorrect_answers' in value) || !Array.isArray(value.incorrect_answers)) return false
  if (!value.incorrect_answers.every((answer) => typeof answer === 'string')) return false
  if (!('type' in value) || (value.type !== 'boolean' && value.type !== 'multiple')) return false
  return (
    'difficulty' in value &&
    (value.difficulty === 'easy' || value.difficulty === 'medium' || value.difficulty === 'hard')
  )
}
