import { ArrowRight, Bookmark, RefreshCw, SlidersHorizontal } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'

import { useShellBar } from '@/app/shell/shell-bar-context'
import { shuffle } from '@/games/trivia/domain/trivia'
import { useSound } from '@/platform/audio/sound-context'

import { useLearning } from './application/use-learning'
import {
  orderedQuestions,
  parseQuestions,
  repeatMistake,
  reviewsFrom,
  studyRating,
  type Question,
} from './domain/learning'
import { PROGRESS_KEY, restoreProgress, type Progress } from './domain/progress'
import { StudySettings } from './study-settings'

type State =
  | { name: 'loading' }
  | { name: 'error'; message: string }
  | { name: 'ready'; questions: Question[] }

function AnswerButton({
  answer,
  position,
  correct,
  selected,
  onSelect,
}: {
  answer: string
  position: number
  correct: string
  selected: string | null
  onSelect: (answer: string) => void
}) {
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
      aria-keyshortcuts={String(position)}
      className={`flex min-h-14 items-center gap-2 rounded-xl border bg-card px-4 py-3 text-left text-sm font-semibold transition focus-visible:ring-2 focus-visible:outline-none disabled:cursor-default ${tone}`}
    >
      <kbd aria-hidden="true" className="w-4 shrink-0 text-xs opacity-70">
        {position}
      </kbd>
      <span>{answer}</span>
    </button>
  )
}

function readProgress(questions: Question[]) {
  try {
    return restoreProgress(
      questions,
      null,
      JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null'),
    )
  } catch {
    return null
  }
}

function Game({ questions }: { questions: Question[] }) {
  const sound = useSound()
  const setShellBar = useShellBar()
  const learning = useLearning()
  const { attempts, state, saveState, toggleBookmark, record, sync, syncKey, status } = learning
  const [progress, setProgress] = useState<Progress>(
    () =>
      readProgress(questions) ??
      restoreProgress(questions, state.session) ?? {
        ids: orderedQuestions(questions, attempts, Date.now()).map((q) => q.id),
        index: 0,
        score: 0,
        selected: null,
        onlyWeak: false,
        onlySaved: false,
      },
  )
  const [settings, setSettings] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const answerList = useRef<HTMLDivElement>(null)
  const hadSavedProgress = useRef(readProgress(questions) !== null)
  const interacted = useRef(false)
  const hydrated = useRef(false)
  const advancing = useRef(false)
  const reviews = useMemo(() => reviewsFrom(attempts), [attempts])
  const weakCount = [...reviews.values()].filter(
    (r) => r.days.length < 3 && (r.lapses > 0 || r.days.length === 0),
  ).length
  const savedQuestions = useMemo(
    () => questions.filter((q) => state.bookmarks?.includes(q.id)),
    [questions, state.bookmarks],
  )
  const round = questions.find((q) => q.id === progress.ids[progress.index])
  const answered = progress.selected !== null
  const answeredCorrectly = answered && progress.selected === round?.correct_answer
  const answers = useMemo(() => {
    const currentId = progress.ids[progress.index]
    const question = questions.find((q) => q.id === currentId)
    return question ? shuffle(question.answers) : []
  }, [questions, progress.ids, progress.index])
  useEffect(() => {
    if (!hydrated.current && status.startsWith('Mit ')) {
      hydrated.current = true
      if (!hadSavedProgress.current && !interacted.current && state.session?.score !== undefined) {
        const saved = restoreProgress(questions, state.session)
        if (saved) setProgress(saved)
      }
    }
  }, [questions, state.session, status])
  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress))
    } catch {
      /* D1 sync remains available. */
    }
  }, [progress])
  useEffect(() => {
    advancing.current = false
  }, [progress.index, progress.ids])
  const persist = useCallback(
    (next: Progress) => {
      interacted.current = true
      setProgress(next)
      saveState({
        ...state,
        session: {
          kind: 'learn',
          items: next.ids.map((id) => `q:${id}`),
          index: next.index,
          completed: next.index,
          startedAt: Date.now(),
          answers: [],
          score: next.score,
          selected: next.selected,
          onlyWeak: next.onlyWeak,
          onlySaved: next.onlySaved,
        },
      })
    },
    [saveState, state],
  )
  const choose = useCallback(
    (answer: string) => {
      if (!round || progress.selected !== null) return
      const correct = answer === round.correct_answer
      persist({ ...progress, selected: answer, score: progress.score + (correct ? 1 : 0) })
      sound.play(correct ? 'success' : 'error')
    },
    [persist, progress, round, sound],
  )
  const advance = useCallback(
    (unsure: boolean) => {
      if (!round || progress.selected === null || advancing.current) return
      advancing.current = true
      const rating = studyRating(round, progress.selected, unsure)
      record(`q:${round.id}`, 'study', rating, progress.selected)
      const eligible = progress.onlySaved
        ? progress.ids.filter((id, i) => i <= progress.index || state.bookmarks?.includes(id))
        : progress.ids
      let ids =
        rating === 'again' && (!progress.onlySaved || state.bookmarks?.includes(round.id))
          ? repeatMistake(eligible, progress.index)
          : eligible
      let index = progress.index + 1
      let score = progress.score
      if (index >= ids.length) {
        const latest = [
          ...attempts,
          {
            id: crypto.randomUUID(),
            itemId: `q:${round.id}`,
            mode: 'study' as const,
            rating,
            at: Date.now(),
          },
        ]
        ids = (
          progress.onlySaved
            ? savedQuestions
            : orderedQuestions(questions, latest, Date.now(), progress.onlyWeak)
        ).map((q) => q.id)
        index = 0
        score = 0
      }
      persist({ ...progress, ids, index, score, selected: null })
      sound.play('navigate')
    },
    [attempts, persist, progress, questions, record, round, savedQuestions, sound, state.bookmarks],
  )
  const next = useCallback(() => advance(false), [advance])
  const guessed = useCallback(() => advance(true), [advance])
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        settings ||
        answers.length === 0 ||
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return

      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.matches('input, textarea, select'))
      )
        return

      if (!answered && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
        const buttons = answerList.current?.querySelectorAll('button')
        if (!buttons?.length) return

        const current = [...buttons].findIndex((button) => button === document.activeElement)
        const direction = event.key === 'ArrowDown' ? 1 : -1
        const start = current === -1 && direction === -1 ? 0 : current
        const position = (start + direction + buttons.length) % buttons.length
        event.preventDefault()
        buttons[position].focus()
        return
      }

      if (event.repeat) return

      if (event.key === 'Enter') {
        // A focused answer or other button handles Enter natively.
        if (
          !answered ||
          (target instanceof Element &&
            target.closest(
              'a[href], button:not(:disabled), summary, [role="button"], [role="link"]',
            ))
        )
          return
        event.preventDefault()
        next()
        return
      }

      if (answered || !/^[1-4]$/.test(event.key)) return
      const button = answerList.current?.querySelectorAll('button')[Number(event.key) - 1]
      if (!button) return
      event.preventDefault()
      if (button === document.activeElement) button.click()
      else button.focus()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [answered, answers.length, next, settings])
  const start = useCallback(
    (mode: 'all' | 'weak' | 'saved') => {
      const onlyWeak = mode === 'weak'
      const onlySaved = mode === 'saved'
      persist({
        ids: (onlySaved
          ? savedQuestions
          : orderedQuestions(questions, attempts, Date.now(), onlyWeak)
        ).map((q) => q.id),
        index: 0,
        score: 0,
        selected: null,
        onlyWeak,
        onlySaved,
      })
      setSettings(false)
      sound.play('navigate')
    },
    [attempts, persist, questions, savedQuestions, sound],
  )
  const reset = useCallback(
    () => start(progress.onlySaved ? 'saved' : progress.onlyWeak ? 'weak' : 'all'),
    [progress.onlySaved, progress.onlyWeak, start],
  )
  const allQuestions = useCallback(() => start('all'), [start])
  const weakQuestions = useCallback(() => start('weak'), [start])
  const savedPractice = useCallback(() => start('saved'), [start])
  const bookmarkCurrent = useCallback(() => {
    if (round) toggleBookmark(round.id)
  }, [round, toggleBookmark])
  const bookmarkFromList = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => toggleBookmark(Number(event.currentTarget.value)),
    [toggleBookmark],
  )
  const practiceSavedQuestion = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      persist({
        ids: [Number(event.currentTarget.value)],
        index: 0,
        score: 0,
        selected: null,
        onlyWeak: false,
        onlySaved: true,
      })
      setSettings(false)
    },
    [persist],
  )
  const toggleSettings = useCallback(() => setSettings((value) => !value), [])
  const synchronize = useCallback(() => {
    void sync()
  }, [sync])
  const copyKey = useCallback(() => {
    void navigator.clipboard.writeText(syncKey).then(
      () => setCopyStatus('Sync key copied.'),
      () => setCopyStatus('Could not copy the sync key.'),
    )
  }, [syncKey])
  useEffect(() => {
    setShellBar({
      leading: undefined,
      trailing: (
        <>
          <button
            type="button"
            onClick={toggleSettings}
            className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted"
            aria-label="Study settings"
            aria-expanded={settings}
          >
            <SlidersHorizontal className="size-4" />
          </button>
          <button
            type="button"
            onClick={reset}
            data-cuelume-toggle="page"
            className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted"
            aria-label="Reset game"
          >
            <RefreshCw className="size-4" />
          </button>
        </>
      ),
    })
    return () => setShellBar(null)
  }, [reset, setShellBar, settings, toggleSettings])
  return (
    <section className="flex min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col py-6">
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
        <span className="font-semibold">
          Leben in Deutschland
          {progress.onlySaved ? ' · Saved' : progress.onlyWeak ? ' · Review' : ''}
        </span>
        <span>
          {progress.score} correct · {progress.ids.length ? progress.index + 1 : 0} /{' '}
          {progress.ids.length}
        </span>
      </div>
      {settings && (
        <StudySettings
          progress={progress}
          weakCount={weakCount}
          savedQuestions={savedQuestions}
          status={status}
          copyStatus={copyStatus}
          allQuestions={allQuestions}
          weakQuestions={weakQuestions}
          savedPractice={savedPractice}
          practiceSavedQuestion={practiceSavedQuestion}
          bookmarkFromList={bookmarkFromList}
          synchronize={synchronize}
          copyKey={copyKey}
        />
      )}
      <div className="flex flex-1 flex-col justify-center py-8">
        {round ? (
          <>
            {round.images?.map((image, i) => (
              <figure key={image.url} className="mb-5">
                <img
                  src={image.data_uri}
                  alt={`Illustration ${i + 1} for this question`}
                  className="max-h-56 w-full rounded-xl object-contain"
                />
                {(round.images?.length ?? 0) > 1 && (
                  <figcaption className="mt-1 text-center text-xs text-muted-foreground">
                    Bild {i + 1}
                  </figcaption>
                )}
              </figure>
            ))}
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-muted-foreground">
                Frage {round.id}
                {round.bundesland ? ' · Bayern' : ' · Allgemein'}
              </p>
              <button
                type="button"
                onClick={bookmarkCurrent}
                aria-pressed={state.bookmarks?.includes(round.id) ?? false}
                aria-label={
                  state.bookmarks?.includes(round.id) ? 'Remove saved question' : 'Save question'
                }
                title={state.bookmarks?.includes(round.id) ? 'Saved question' : 'Save for later'}
                className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <Bookmark
                  className={`size-4 ${state.bookmarks?.includes(round.id) ? 'fill-current text-foreground' : ''}`}
                />
              </button>
            </div>
            <h1 className="mt-3 text-2xl leading-tight font-bold tracking-tight">
              {round.question}
            </h1>
            <div ref={answerList} className="mt-8 grid gap-2.5">
              {answers.map((answer, index) => (
                <AnswerButton
                  key={answer}
                  answer={answer}
                  position={index + 1}
                  correct={round.correct_answer}
                  selected={progress.selected}
                  onSelect={choose}
                />
              ))}
            </div>
            <div className="mt-6">
              <div className="flex items-center justify-between gap-4">
                <output className="text-sm font-semibold">
                  {answered ? (answeredCorrectly ? 'Richtig.' : 'Nicht ganz.') : ''}
                </output>
                <button
                  type="button"
                  onClick={next}
                  disabled={!answered}
                  aria-keyshortcuts="Enter"
                  className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground ${answered ? '' : 'invisible'}`}
                >
                  Next
                  <kbd aria-hidden="true" className="hidden text-xs opacity-70 sm:inline">
                    Enter
                  </kbd>
                  <ArrowRight className="size-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={guessed}
                disabled={!answeredCorrectly}
                className={`mt-1 min-h-11 text-xs text-muted-foreground ${answeredCorrectly ? '' : 'invisible'}`}
              >
                Geraten? Morgen wiederholen →
              </button>
            </div>
          </>
        ) : (
          <div className="text-center">
            <p className="text-sm text-muted-foreground">
              {progress.onlySaved
                ? 'No saved questions. Bookmark a question to add it to your list.'
                : 'No mistakes or uncertain questions to review.'}
            </p>
            <button
              type="button"
              onClick={allQuestions}
              className="mt-4 min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              All questions
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

export default function LebenInDeutschlandScreen() {
  const [state, setState] = useState<State>({ name: 'loading' })
  const load = useCallback(() => {
    const controller = new AbortController()
    void fetch('/games/trivia/leben-in-deutschland-catalog.json', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error()
        return parseQuestions(await response.json())
      })
      .then((questions) => setState({ name: 'ready', questions }))
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === 'AbortError'))
          setState({ name: 'error', message: 'Could not load the questions.' })
      })
    return () => controller.abort()
  }, [])
  useEffect(load, [load])
  if (state.name === 'loading')
    return (
      <div className="grid min-h-[70dvh] place-items-center text-sm text-muted-foreground">
        Loading questions…
      </div>
    )
  if (state.name === 'error')
    return <div className="grid min-h-[70dvh] place-items-center text-sm">{state.message}</div>
  return <Game questions={state.questions} />
}
