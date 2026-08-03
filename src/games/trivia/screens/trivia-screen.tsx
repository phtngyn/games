import { ArrowRight } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react'

import { createRounds, type TriviaQuestion } from '@/games/trivia/domain/trivia'
import { useSound } from '@/platform/audio/sound-context'

type GameState =
  | { name: 'loading' }
  | { message: string; name: 'error' }
  | { name: 'playing'; questions: TriviaQuestion[] }

type Level = TriviaQuestion['difficulty'] | 'mix'

const levels: { description: string; label: string; value: Level }[] = [
  { description: 'A relaxed start.', label: 'Easy', value: 'easy' },
  { description: 'A balanced challenge.', label: 'Medium', value: 'medium' },
  { description: 'For the sharpest minds.', label: 'Hard', value: 'hard' },
  { description: 'Anything can come next.', label: 'Mix', value: 'mix' },
]

function isLevel(value: string): value is Level {
  return value === 'easy' || value === 'medium' || value === 'hard' || value === 'mix'
}

function LevelSelector({ onSelect }: { onSelect: (level: Level) => void }) {
  const sound = useSound()
  const select = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (!isLevel(event.currentTarget.value)) return
      sound.play('release')
      onSelect(event.currentTarget.value)
    },
    [onSelect, sound],
  )

  return (
    <section className="grid min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] place-items-center py-8">
      <div className="w-full">
        <div className="mb-10">
          <h1 className="text-5xl leading-none font-black tracking-[-0.065em]">Trivia</h1>
          <p className="mt-3 text-sm text-muted-foreground">Choose your challenge.</p>
        </div>
        <p className="mb-2.5 text-xs font-medium text-muted-foreground">Difficulty</p>
        <div className="grid grid-cols-2 gap-2.5" aria-label="Choose difficulty">
          {levels.map((level) => (
            <button
              key={level.value}
              type="button"
              value={level.value}
              onClick={select}
              className="group flex min-h-24 flex-col justify-between rounded-xl border bg-card p-4 text-left transition-colors hover:border-foreground/30 hover:bg-muted focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="text-xl font-bold tracking-tight">{level.label}</span>
              <span className="text-xs text-muted-foreground">{level.description}</span>
            </button>
          ))}
        </div>
      </div>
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
  onChangeLevel,
  questions,
}: {
  level: Level
  onChangeLevel: () => void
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
    sound.play('release')
    if (roundIndex >= rounds.length - 1) {
      setRounds(createRounds(questions))
      setRoundIndex(0)
    } else {
      setRoundIndex((current) => current + 1)
    }
    setSelectedAnswer(null)
  }, [questions, roundIndex, rounds.length, sound])
  const changeLevel = useCallback(() => {
    sound.play('release')
    onChangeLevel()
  }, [onChangeLevel, sound])

  if (!round) return null

  return (
    <section className="flex min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col py-6">
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
        <button
          type="button"
          onClick={changeLevel}
          className="rounded-full bg-muted px-2.5 py-1 font-semibold capitalize transition-colors hover:bg-border focus-visible:ring-2 focus-visible:outline-none"
          aria-label="Change difficulty"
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
  const [level, setLevel] = useState<Level | null>(null)
  const clearLevel = useCallback(() => setLevel(null), [])
  const filteredQuestions = useMemo(() => {
    if (state.name !== 'playing' || level === null) return []
    return level === 'mix'
      ? state.questions
      : state.questions.filter((question) => question.difficulty === level)
  }, [level, state])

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
  if (level === null) return <LevelSelector onSelect={setLevel} />
  return (
    <TriviaGame
      key={level}
      level={level}
      questions={filteredQuestions}
      onChangeLevel={clearLevel}
    />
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
