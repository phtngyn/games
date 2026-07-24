/* eslint-disable react-perf/jsx-no-new-function-as-prop, react-perf/jsx-no-new-object-as-prop */
import {
  ArrowLeft,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Delete,
  Lightbulb,
  LockKeyhole,
  RefreshCw,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'

import { useShellBar } from '@/app/shell/shell-bar-context'
import { answersMatch, normalizeAnswer } from '@/games/crossword/domain/answer'
import { nextClueIndex } from '@/games/crossword/domain/clue-navigation'
import type { Cell, Direction, Puzzle } from '@/games/crossword/domain/crossword'
import { enterAtSelection, eraseAtSelection } from '@/games/crossword/domain/input'
import { isLevelId, LEVELS, levelById, type LevelId } from '@/games/crossword/domain/levels'
import { areAllCellsLocked } from '@/games/crossword/domain/progress'
import { getPuzzle } from '@/games/crossword/domain/puzzles'
import { useSound } from '@/platform/audio/sound-context'
import {
  GameResult,
  useGameNavigationGuard,
  VirtualKeyboard,
  type GameResultData,
  type VirtualKeyboardAction,
} from '@/ui/game'

const cellKey = (row: number, col: number) => `${row}:${col}`
const deleteAction: VirtualKeyboardAction = {
  value: 'BACKSPACE',
  label: <Delete className="size-5" />,
  accessibleLabel: 'Delete letter',
}
const checkAction: VirtualKeyboardAction = {
  value: 'CHECK',
  label: 'Check',
}

function LevelSelector({ onSelect }: { onSelect: (level: LevelId) => void }) {
  const selectLevel = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (isLevelId(event.currentTarget.value)) onSelect(event.currentTarget.value)
    },
    [onSelect],
  )

  return (
    <section className="grid min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] place-items-center py-8">
      <div className="w-full">
        <div className="mb-10">
          <h1 className="text-5xl leading-none font-black tracking-[-0.065em]">Crossword</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            A fresh Vietnamese crossword whenever you want.
          </p>
        </div>
        <p className="mb-2.5 text-xs font-medium text-muted-foreground">Level</p>
        <div className="grid gap-2.5" aria-label="Choose level">
          {LEVELS.map((level) => (
            <button
              key={level.id}
              type="button"
              value={level.id}
              onClick={selectLevel}
              data-cuelume-toggle="page"
              data-cuelume-hover="tick"
              className="group flex min-h-20 items-center justify-between rounded-xl border bg-card p-4 text-left transition-colors hover:border-foreground/30 hover:bg-muted focus-visible:ring-2 focus-visible:outline-none"
            >
              <span>
                <span className="block text-2xl font-bold tracking-tight">{level.label}</span>
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  {level.description}
                </span>
              </span>
              <span className="grid size-8 place-items-center rounded-lg border text-sm text-muted-foreground transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
                →
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

type Notice = { id: number; message: string; success: boolean }

function CrosswordGame({ levelId, onBack }: { levelId: LevelId; onBack: () => void }) {
  const [seed, setSeed] = useState(
    () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now(),
  )
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [lockedCells, setLockedCells] = useState<Set<string>>(() => new Set())
  const [selected, setSelected] = useState<Cell | null>(null)
  const [direction, setDirection] = useState<Direction>('across')
  const [activeEntryIndex, setActiveEntryIndex] = useState(0)
  const [checked, setChecked] = useState(false)
  const [hintCount, setHintCount] = useState(0)
  const [revealedCount, setRevealedCount] = useState(0)
  const [checkCount, setCheckCount] = useState(0)
  const [durationMs, setDurationMs] = useState<number | null>(null)
  const [resultsOpen, setResultsOpen] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const startedAt = useRef(performance.now())
  const setShellBar = useShellBar()
  const sound = useSound()
  useGameNavigationGuard(Boolean(puzzle) && durationMs === null)
  const notify = useCallback((message: string, success: boolean) => {
    setNotice((current) => ({ id: (current?.id ?? 0) + 1, message, success }))
  }, [])

  const resetState = useCallback((nextPuzzle?: Puzzle) => {
    setAnswers({})
    setLockedCells(new Set())
    setSelected(nextPuzzle?.firstCell ?? null)
    setDirection(nextPuzzle?.entries[0]?.direction ?? 'across')
    setActiveEntryIndex(0)
    setChecked(false)
    setHintCount(0)
    setRevealedCount(0)
    setCheckCount(0)
    setDurationMs(null)
    setResultsOpen(false)
    setNotice(null)
  }, [])
  const newPuzzle = useCallback(() => {
    setPuzzle(null)
    resetState()
    setSeed(crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now())
    sound.play('release')
  }, [resetState, sound])
  const requestHint = useCallback(() => {
    if (!puzzle || durationMs !== null) return
    const cells = puzzle.grid.flatMap((row, rowIndex) =>
      row.flatMap((cell, colIndex) =>
        cell ? [{ key: cellKey(rowIndex, colIndex), solution: cell.solution }] : [],
      ),
    )
    const correct = cells
      .filter(({ key, solution }) => answers[key] && answersMatch(answers[key] ?? '', solution))
      .map(({ key }) => key)
    const nextLocked = new Set([...lockedCells, ...correct])
    const revealCandidates = cells.filter(({ key }) => !nextLocked.has(key))
    const reveal =
      (hintCount + 1) % 10 === 0
        ? revealCandidates[Math.floor(Math.random() * revealCandidates.length)]
        : undefined
    if (reveal) {
      nextLocked.add(reveal.key)
      setAnswers((current) => ({ ...current, [reveal.key]: normalizeAnswer(reveal.solution) }))
      setRevealedCount((count) => count + 1)
    }
    const newlyLocked = correct.filter((key) => !lockedCells.has(key)).length
    setHintCount((count) => count + 1)
    setLockedCells(nextLocked)
    notify(
      reveal
        ? 'A random letter was revealed and locked.'
        : newlyLocked
          ? `${newlyLocked} correct ${newlyLocked === 1 ? 'letter was' : 'letters were'} locked.`
          : 'No new correct letters to lock.',
      Boolean(reveal || newlyLocked),
    )
    sound.play(reveal || newlyLocked ? 'success' : 'error')
  }, [answers, durationMs, hintCount, lockedCells, notify, puzzle, sound])

  useEffect(() => {
    const controller = new AbortController()
    setLoadError(false)
    void getPuzzle(seed, levelId, controller.signal)
      .then((next) => {
        startedAt.current = performance.now()
        setPuzzle(next)
        resetState(next)
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true)
      })
    return () => controller.abort()
  }, [levelId, resetState, seed])

  useEffect(() => {
    setShellBar({
      leading: (
        <button
          type="button"
          onClick={onBack}
          data-cuelume-toggle="page"
          className="flex min-h-11 items-center gap-2 rounded-full pr-3 focus-visible:ring-2 focus-visible:outline-none"
        >
          <ArrowLeft className="size-[1.125rem] text-muted-foreground" />
          <strong className="text-sm tracking-[-0.025em]">Crossword</strong>
        </button>
      ),
      trailing: (
        <>
          {durationMs !== null ? (
            <button
              type="button"
              onClick={() => setResultsOpen(true)}
              className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted"
              aria-label="Show results"
            >
              <BarChart3 className="size-[1.125rem]" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={requestHint}
            disabled={!puzzle}
            data-cuelume-toggle="page"
            className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted disabled:opacity-40"
            aria-label="Hint"
          >
            <Lightbulb className="size-[1.125rem]" />
          </button>
          <button
            type="button"
            onClick={newPuzzle}
            data-cuelume-toggle="page"
            className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted"
            aria-label="New puzzle"
          >
            <RefreshCw className="size-[1.125rem]" />
          </button>
        </>
      ),
    })
    return () => setShellBar(null)
  }, [durationMs, newPuzzle, onBack, puzzle, requestHint, setShellBar])

  const activeEntry = useMemo(() => {
    if (!puzzle) return undefined
    return puzzle.entries[activeEntryIndex] ?? puzzle.entries[0]
  }, [activeEntryIndex, puzzle])
  const solved = Boolean(
    puzzle?.entries.every((entry) =>
      entry.cells.every((cell, index) =>
        answersMatch(answers[cellKey(cell.row, cell.col)] ?? '', entry.answer[index] ?? ''),
      ),
    ),
  )
  useEffect(() => {
    const timeout = notice ? window.setTimeout(() => setNotice(null), 2400) : undefined
    return () => {
      if (timeout !== undefined) window.clearTimeout(timeout)
    }
  }, [notice])
  useEffect(() => {
    if (solved && durationMs === null) {
      setDurationMs(performance.now() - startedAt.current)
      setResultsOpen(true)
      sound.play('success')
    }
  }, [durationMs, solved, sound])

  const move = useCallback(
    (offset: number, requestedDirection: Direction) => {
      if (!puzzle || !selected) return
      const entry =
        puzzle.entries.find(
          (candidate) =>
            candidate.direction === requestedDirection &&
            candidate.cells.some(
              (cell) => cell.row === selected.row && cell.col === selected.col,
            ),
        ) ?? activeEntry
      if (!entry) return
      setDirection(entry.direction)
      setActiveEntryIndex(puzzle.entries.indexOf(entry))
      const index = entry.cells.findIndex(
        (cell) => cell.row === selected.row && cell.col === selected.col,
      )
      for (let next = index + offset; next >= 0 && next < entry.cells.length; next += offset) {
        const cell = entry.cells[next]
        if (cell && !lockedCells.has(cellKey(cell.row, cell.col))) {
          setSelected(cell)
          break
        }
      }
    },
    [activeEntry, lockedCells, puzzle, selected],
  )
  const enterLetter = useCallback(
    (letter: string) => {
      if (!activeEntry || !selected || durationMs !== null) return
      const next = enterAtSelection({
        answers,
        cells: activeEntry.cells,
        letter,
        lockedCells,
        selected,
      })
      setAnswers(next.answers)
      setSelected(next.selected)
      setChecked(false)
      setNotice(null)
      sound.play('tick')
    },
    [activeEntry, answers, durationMs, lockedCells, selected, sound],
  )
  const erase = useCallback(() => {
    if (!activeEntry || !selected || durationMs !== null) return
    const next = eraseAtSelection({
      answers,
      cells: activeEntry.cells,
      lockedCells,
      selected,
    })
    setAnswers(next.answers)
    setSelected(next.selected)
    setChecked(false)
    setNotice(null)
    sound.play('tick')
  }, [activeEntry, answers, durationMs, lockedCells, selected, sound])
  const check = useCallback(() => {
    if (durationMs !== null) return
    setCheckCount((count) => count + 1)
    setChecked(true)
    notify(solved ? 'Puzzle complete!' : 'Some letters are still incorrect.', solved)
    sound.play(solved ? 'success' : 'error')
  }, [durationMs, notify, solved, sound])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Backspace' || event.key === 'Delete') {
        event.preventDefault()
        erase()
      } else if (event.key === 'ArrowLeft') {
        move(-1, 'across')
      } else if (event.key === 'ArrowRight') {
        move(1, 'across')
      } else if (event.key === 'ArrowUp') {
        move(-1, 'down')
      } else if (event.key === 'ArrowDown') {
        move(1, 'down')
      } else if (/^\p{L}$/u.test(event.key)) enterLetter(event.key)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enterLetter, erase, move])

  if (loadError)
    return (
      <section className="grid min-h-[70dvh] place-items-center text-center">
        <div>
          <h1 className="text-lg font-semibold">Puzzle unavailable</h1>
          <p className="mt-2 text-sm text-muted-foreground">The dictionary could not be loaded.</p>
          <button
            type="button"
            className="mt-4 rounded-lg bg-primary px-4 py-2 text-primary-foreground"
            onClick={newPuzzle}
          >
            Try again
          </button>
        </div>
      </section>
    )
  if (!puzzle || !activeEntry)
    return (
      <div className="grid min-h-[70dvh] place-items-center text-sm text-muted-foreground">
        Generating a new puzzle…
      </div>
    )

  const selectEntry = (index: number) => {
    const entry = puzzle.entries[index]
    if (!entry) return
    setActiveEntryIndex(index)
    setDirection(entry.direction)
    setSelected(entry.cells[0] ?? null)
  }
  const selectCell = (cell: Cell) => {
    let entry: (typeof puzzle.entries)[number] | undefined
    if (selected?.row === cell.row && selected.col === cell.col) {
      entry = puzzle.entries.find(
        (candidate) =>
          candidate.direction !== direction &&
          candidate.cells.some((item) => item.row === cell.row && item.col === cell.col),
      )
    } else {
      entry = puzzle.entries.find((item) =>
        item.cells.some((candidate) => candidate.row === cell.row && candidate.col === cell.col),
      )
    }
    if (entry) {
      setActiveEntryIndex(puzzle.entries.indexOf(entry))
      setDirection(entry.direction)
    }
    setSelected(cell)
  }
  const gridStyle = {
    aspectRatio: `${puzzle.width} / ${puzzle.height}`,
    gridTemplateColumns: `repeat(${puzzle.width}, minmax(0, 1fr))`,
  }
  const result: GameResultData | null =
    durationMs === null
      ? null
      : {
          outcome: 'completed',
          title: 'Puzzle complete!',
          summary: levelById(levelId).label,
          durationMs,
          stats: [
            { label: 'Words', value: puzzle.entries.length },
            { label: 'Hints', value: hintCount },
            { label: 'Letters revealed', value: revealedCount },
            { label: 'Checks', value: checkCount },
          ],
        }

  return (
    <section className="relative flex min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col gap-2 pb-2">
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div
          className="grid w-full max-w-[min(100%,32rem,55dvh)] gap-px border-2 border-zinc-950 bg-zinc-500 dark:border-zinc-500"
          style={gridStyle}
          aria-label="Crossword grid"
        >
          {puzzle.grid.flatMap((row, rowIndex) =>
            row.map((cell, colIndex) => {
              const key = cellKey(rowIndex, colIndex)
              if (!cell)
                return <span className="aspect-square bg-zinc-950 dark:bg-black" key={key} />
              const isSelected = selected?.row === rowIndex && selected.col === colIndex
              const active = activeEntry.cells.some(
                (item) => item.row === rowIndex && item.col === colIndex,
              )
              const wrong =
                checked && answers[key] && !answersMatch(answers[key] ?? '', cell.solution)
              const locked = lockedCells.has(key)
              const tone = wrong
                ? 'bg-game-negative text-game-negative-foreground'
                : isSelected
                  ? 'bg-game-focus text-game-focus-foreground ring-2 ring-game-focus ring-inset'
                  : active
                    ? 'bg-game-active text-game-active-foreground'
                    : locked
                      ? 'bg-game-positive text-game-positive-foreground'
                      : 'bg-white text-zinc-950 dark:bg-zinc-800 dark:text-white'
              return (
                <button
                  type="button"
                  key={key}
                  onClick={() => selectCell({ row: rowIndex, col: colIndex })}
                  className={[
                    'relative grid aspect-square place-items-center p-0 text-[clamp(.65rem,4vw,1.35rem)] font-semibold',
                    isSelected && 'z-10',
                    tone,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-label={`Row ${rowIndex + 1}, column ${colIndex + 1}`}
                  aria-current={isSelected ? 'true' : undefined}
                >
                  {cell.number ? (
                    <span className="absolute top-px left-0.5 text-[clamp(.35rem,1.5vw,.55rem)] leading-none">
                      {cell.number}
                    </span>
                  ) : null}
                  {answers[key] ?? ''}
                  {locked ? (
                    <LockKeyhole className="absolute right-px bottom-px size-2.5 opacity-60" />
                  ) : null}
                </button>
              )
            }),
          )}
        </div>
      </div>

      <output className="min-h-5 text-center text-xs font-medium" aria-live="polite">
        {notice?.message ?? ''}
      </output>
      <div className="grid min-h-20 grid-cols-[2.75rem_1fr_2.75rem] items-center rounded-xl bg-muted py-3">
        <button
          type="button"
          className="grid size-11 place-items-center"
          onClick={() =>
            selectEntry(nextClueIndex(activeEntryIndex, -1, puzzle.entries.length))
          }
          aria-label="Previous clue"
        >
          <ChevronLeft />
        </button>
        <div className="px-1 text-center">
          <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
            {activeEntry.number} {activeEntry.direction} · {activeEntry.displayLength}
          </p>
          <p className="text-sm leading-5">{activeEntry.clue}</p>
          {areAllCellsLocked(activeEntry.cells, lockedCells) ? (
            <p className="truncate text-sm font-bold text-emerald-700 dark:text-emerald-300">
              {activeEntry.word}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          className="grid size-11 place-items-center"
          onClick={() => selectEntry(nextClueIndex(activeEntryIndex, 1, puzzle.entries.length))}
          aria-label="Next clue"
        >
          <ChevronRight />
        </button>
      </div>
      <VirtualKeyboard
        onKey={(key) => {
          if (key === 'BACKSPACE') erase()
          else if (key === 'CHECK') check()
          else enterLetter(key)
        }}
        leadingAction={checkAction}
        trailingAction={deleteAction}
      />

      {result ? (
        <GameResult
          open={resultsOpen}
          result={result}
          onClose={() => setResultsOpen(false)}
          onPlayAgain={newPuzzle}
          onLeave={onBack}
          playAgainLabel="New puzzle"
          leaveLabel="Back to levels"
        />
      ) : null}
    </section>
  )
}

export default function CrosswordScreen() {
  const [levelId, setLevelId] = useState<LevelId | null>(null)
  return levelId ? (
    <CrosswordGame levelId={levelId} onBack={() => setLevelId(null)} />
  ) : (
    <LevelSelector onSelect={setLevelId} />
  )
}
