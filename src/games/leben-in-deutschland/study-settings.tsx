import { Bookmark } from 'lucide-react'
import type { MouseEventHandler } from 'react'

import type { Question } from './domain/learning'
import type { Progress } from './domain/progress'

type Props = {
  progress: Progress
  weakCount: number
  savedQuestions: Question[]
  status: string
  copyStatus: string
  allQuestions: () => void
  weakQuestions: () => void
  savedPractice: () => void
  practiceSavedQuestion: MouseEventHandler<HTMLButtonElement>
  bookmarkFromList: MouseEventHandler<HTMLButtonElement>
  synchronize: () => void
  copyKey: () => void
}

export function StudySettings({
  progress,
  weakCount,
  savedQuestions,
  status,
  copyStatus,
  allQuestions,
  weakQuestions,
  savedPractice,
  practiceSavedQuestion,
  bookmarkFromList,
  synchronize,
  copyKey,
}: Props) {
  return (
    <div className="mt-4 rounded-xl border bg-card p-4 text-sm">
      <p className="font-semibold">Study settings</p>
      <p className="mt-2 text-xs text-muted-foreground">
        Due questions come first. Mistakes repeat after other questions; guessed answers return
        sooner.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={allQuestions}
          className="min-h-11 rounded-lg border px-3 text-xs font-semibold"
          aria-pressed={!progress.onlyWeak && !progress.onlySaved}
        >
          All 310 questions
        </button>
        <button
          type="button"
          onClick={weakQuestions}
          disabled={!weakCount}
          className="min-h-11 rounded-lg border px-3 text-xs font-semibold disabled:opacity-40"
          aria-pressed={progress.onlyWeak && !progress.onlySaved}
        >
          Mistakes & guesses · {weakCount}
        </button>
      </div>
      <button
        type="button"
        onClick={savedPractice}
        disabled={!savedQuestions.length}
        aria-pressed={progress.onlySaved}
        className="mt-2 min-h-11 rounded-lg border px-3 text-xs font-semibold disabled:opacity-40"
      >
        Saved questions · {savedQuestions.length}
      </button>
      <details className="mt-3 border-t pt-3">
        <summary className="cursor-pointer text-xs font-medium">
          Your saved list · {savedQuestions.length}
        </summary>
        {savedQuestions.length ? (
          <ul className="mt-2 divide-y">
            {savedQuestions.map((q) => (
              <li key={q.id} className="flex items-center gap-2 py-1">
                <button
                  type="button"
                  value={q.id}
                  onClick={practiceSavedQuestion}
                  className="min-h-11 flex-1 py-2 text-left text-xs"
                >
                  <span className="mb-1 block text-muted-foreground">Frage {q.id}</span>
                  <span className="line-clamp-2">{q.question}</span>
                </button>
                <button
                  type="button"
                  value={q.id}
                  onClick={bookmarkFromList}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                  aria-label={`Remove question ${q.id} from saved questions`}
                >
                  <Bookmark className="size-4 fill-current" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">
            Tap the bookmark beside a question to save it here.
          </p>
        )}
      </details>
      <p className="mt-3 text-xs text-muted-foreground">
        Restarting resets the round. Learning history and saved questions stay.
      </p>
      <details className="mt-3 border-t pt-3">
        <summary className="cursor-pointer text-xs font-medium">Saved progress</summary>
        <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">
          {status}
        </p>
        <div className="mt-2 flex gap-3">
          <button type="button" onClick={synchronize} className="min-h-11 text-xs font-semibold">
            Sync now
          </button>
          <button type="button" onClick={copyKey} className="min-h-11 text-xs font-semibold">
            Copy private sync key
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Keep the key private. Save a copy before clearing browser storage.
        </p>
        {copyStatus && (
          <p className="mt-2 text-xs" aria-live="polite">
            {copyStatus}
          </p>
        )}
      </details>
    </div>
  )
}
