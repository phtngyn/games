import { CircleX, Trophy, X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'

import { formatGameDuration } from '@/ui/game/format-game-duration'

export type GameResultData = {
  outcome: 'completed' | 'lost' | 'won'
  title: string
  summary?: string
  durationMs: number
  stats: ReadonlyArray<{ label: string; value: number | string }>
}

export type GameResultProps = {
  open: boolean
  result: GameResultData
  onClose: () => void
  onLeave: () => void
  onPlayAgain: () => void
  leaveLabel?: string
  playAgainLabel?: string
}

export function GameResult({
  leaveLabel = 'Leave game',
  onClose,
  onLeave,
  onPlayAgain,
  open,
  playAgainLabel = 'Play again',
  result,
}: GameResultProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={result.summary ? descriptionId : undefined}
      onCancel={onClose}
      onClose={onClose}
      className="m-auto mt-auto w-full max-w-lg rounded-t-3xl border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/45 sm:my-auto sm:w-[calc(100%-2rem)] sm:max-w-sm sm:rounded-3xl"
    >
      <div className="relative p-6 pt-8 text-center sm:p-7">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Close results"
        >
          <X className="size-5" />
        </button>
        {result.outcome === 'lost' ? (
          <CircleX className="mx-auto size-11 text-game-negative" />
        ) : (
          <Trophy className="mx-auto size-11 text-amber-500" />
        )}
        <h2 id={titleId} className="mt-3 text-2xl font-bold tracking-tight">
          {result.title}
        </h2>
        {result.summary ? (
          <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
            {result.summary}
          </p>
        ) : null}

        <dl className="mt-6 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-muted p-3">
            <dt className="text-xs text-muted-foreground">Time</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums">
              {formatGameDuration(result.durationMs)}
            </dd>
          </div>
          {result.stats.map((stat) => (
            <div key={stat.label} className="rounded-xl bg-muted p-3">
              <dt className="text-xs text-muted-foreground">{stat.label}</dt>
              <dd className="mt-1 truncate text-lg font-bold">{stat.value}</dd>
            </div>
          ))}
        </dl>

        <button
          type="button"
          onClick={onPlayAgain}
          className="mt-6 w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground"
        >
          {playAgainLabel}
        </button>
        <button
          type="button"
          onClick={onLeave}
          className="mt-2 w-full rounded-xl border px-4 py-3 font-semibold"
        >
          {leaveLabel}
        </button>
      </div>
    </dialog>
  )
}
