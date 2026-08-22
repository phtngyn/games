import { ArrowRight, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react'

import { shuffle } from '@/games/trivia/domain/trivia'
import { useShellBar } from '@/app/shell/shell-bar-context'
import { useSound } from '@/platform/audio/sound-context'

type Image = { data_uri: string; url: string }
type Question = {
  id: number
  question: string
  answers: string[]
  correct_answer: string
  bundesland?: string
  images?: Image[]
}
type State = { name: 'loading' } | { name: 'error'; message: string } | { name: 'ready'; questions: Question[] }
const PROGRESS_KEY = 'games:leben-in-deutschland:progress'

type SavedProgress = { ids: number[]; index: number; score: number }

function AnswerButton({ answer, correct, selected, onSelect }: { answer: string; correct: string; selected: string | null; onSelect: (answer: string) => void }) {
  const revealed = selected !== null
  const isCorrect = answer === correct
  const isSelected = answer === selected
  const tone = revealed
    ? isCorrect
      ? 'border-game-positive bg-game-positive text-game-positive-foreground'
      : isSelected
        ? 'border-game-negative bg-game-negative text-game-negative-foreground'
        : 'opacity-45'
    : 'hover:border-foreground/30 hover:bg-muted'
  const select = useCallback((event: MouseEvent<HTMLButtonElement>) => onSelect(event.currentTarget.value), [onSelect])
  return <button type="button" value={answer} onClick={select} disabled={revealed} className={`min-h-14 rounded-xl border bg-card px-4 py-3 text-left text-sm font-semibold transition focus-visible:ring-2 focus-visible:outline-none disabled:cursor-default ${tone}`}>{answer}</button>
}

function Game({ questions }: { questions: Question[] }) {
  const sound = useSound()
  const setShellBar = useShellBar()
  const [rounds, setRounds] = useState(() => restoreRounds(questions))
  const [index, setIndex] = useState(() => restoreProgress()?.index ?? 0)
  const [selected, setSelected] = useState<string | null>(null)
  const [score, setScore] = useState(() => restoreProgress()?.score ?? 0)
  const round = rounds[index]
  const answers = useMemo(() => (round ? shuffle(round.answers) : []), [round])
  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify({ ids: rounds.map((question) => question.id), index, score }))
    } catch {
      // Gameplay continues when storage is unavailable.
    }
  }, [index, rounds, score])
  const choose = useCallback((answer: string) => {
    if (!round || selected !== null) return
    setSelected(answer)
    if (answer === round.correct_answer) {
      setScore((current) => current + 1)
      sound.play('success')
    } else sound.play('error')
  }, [round, selected, sound])
  const next = useCallback(() => {
    sound.play('release')
    if (index === rounds.length - 1) {
      setRounds(shuffle(questions))
      setIndex(0)
      setScore(0)
    } else setIndex((current) => current + 1)
    setSelected(null)
  }, [index, questions, rounds.length, sound])
  const reset = useCallback(() => {
    sound.play('release')
    setRounds(shuffle(questions))
    setIndex(0)
    setSelected(null)
    setScore(0)
  }, [questions, sound])
  useEffect(() => {
    setShellBar({
      leading: undefined,
      trailing: <button type="button" onClick={reset} data-cuelume-toggle="page" className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Reset game"><RefreshCw className="size-4" /></button>,
    })
    return () => setShellBar(null)
  }, [reset, setShellBar])
  if (!round) return null
  const image = round.images?.[0]?.data_uri
  return <section className="flex min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col py-6">
    <div className="flex items-center justify-between text-xs font-medium text-muted-foreground"><span className="font-semibold">Leben in Deutschland</span><span>{score} correct · {index + 1} / {rounds.length}</span></div>
    <div className="flex flex-1 flex-col justify-center py-8">
      {image && <img src={image} alt="Illustration for this question" className="mb-5 max-h-56 w-full rounded-xl object-contain" />}
      <p className="text-xs font-semibold text-muted-foreground">Frage {round.id}{round.bundesland ? ` · ${round.bundesland}` : ' · Allgemein'}</p>
      <h1 className="mt-3 text-2xl leading-tight font-bold tracking-tight">{round.question}</h1>
      <div className="mt-8 grid gap-2.5">{answers.map((answer) => <AnswerButton key={answer} answer={answer} correct={round.correct_answer} selected={selected} onSelect={choose} />)}</div>
      <div className="mt-6 min-h-12">{selected !== null && <div className="flex items-center justify-between gap-4"><p className="text-sm font-semibold">{selected === round.correct_answer ? 'Richtig.' : 'Nicht ganz.'}</p><button type="button" onClick={next} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Next <ArrowRight className="size-4" /></button></div>}</div>
    </div>
  </section>
}

function restoreProgress(): SavedProgress | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null')
    if (!value || typeof value !== 'object' || !('ids' in value) || !Array.isArray(value.ids) || !value.ids.every((id) => typeof id === 'number')) return null
    if (!('index' in value) || typeof value.index !== 'number' || !('score' in value) || typeof value.score !== 'number') return null
    return { ids: value.ids, index: value.index, score: value.score }
  } catch {
    return null
  }
}

function restoreRounds(questions: Question[]): Question[] {
  const saved = restoreProgress()
  if (!saved || saved.ids.length !== questions.length || saved.index < 0 || saved.index >= questions.length) return shuffle(questions)
  const byId = new Map(questions.map((question) => [question.id, question]))
  const rounds = saved.ids.map((id) => byId.get(id))
  return rounds.every((question): question is Question => question !== undefined) ? rounds : shuffle(questions)
}

export default function LebenInDeutschlandScreen() {
  const [state, setState] = useState<State>({ name: 'loading' })
  const load = useCallback(() => {
    const controller = new AbortController()
    void fetch('/games/trivia/leben-in-deutschland-catalog.json', { signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error(); return parseQuestions(await response.json()) })
      .then((questions) =>
        setState({
          name: 'ready',
          questions: questions.filter((question) => question.correct_answer),
        }),
      )
      .catch(() => setState({ name: 'error', message: 'Could not load the questions.' }))
    return () => controller.abort()
  }, [])
  useEffect(load, [load])
  if (state.name === 'loading') return <div className="grid min-h-[70dvh] place-items-center text-sm text-muted-foreground">Loading questions…</div>
  if (state.name === 'error') return <div className="grid min-h-[70dvh] place-items-center text-sm">{state.message}</div>
  return <Game questions={state.questions} />
}

function parseQuestions(value: unknown): Question[] {
  if (!Array.isArray(value)) throw new Error()
  const questions = value.filter((item): item is Question => typeof item === 'object' && item !== null && typeof item.id === 'number' && typeof item.question === 'string' && Array.isArray(item.answers) && typeof item.correct_answer === 'string' && item.answers.length === 4)
  if (questions.length === 0) throw new Error()
  return questions
}
