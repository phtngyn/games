import { useCallback, useEffect, useRef, useState } from 'react'

import {
  DEFAULT_STATE,
  isAttempt,
  isLearnerState,
  isRecord,
  mergeAttempts,
  toggleSavedQuestion,
  type Attempt,
  type LearnerState,
  type Rating,
} from '../domain/learning'

const STORAGE = 'games:leben-in-deutschland:learning:v1'
type Local = {
  key: string
  attempts: Attempt[]
  pending: Attempt[]
  state: LearnerState
  dirty: boolean
  revision: number
}
const fresh = (): Local => ({
  key: crypto.randomUUID(),
  attempts: [],
  pending: [],
  state: DEFAULT_STATE,
  dirty: false,
  revision: 0,
})
function restore(): Local {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(STORAGE) ?? 'null')
    if (isRecord(x)) {
      const s = x
      if (
        typeof s.key === 'string' &&
        Array.isArray(s.attempts) &&
        s.attempts.every(isAttempt) &&
        Array.isArray(s.pending) &&
        s.pending.every(isAttempt) &&
        isLearnerState(s.state) &&
        typeof s.revision === 'number' &&
        Number.isInteger(s.revision) &&
        typeof s.dirty === 'boolean'
      )
        return {
          key: s.key,
          attempts: s.attempts,
          pending: s.pending,
          state: s.state,
          revision: s.revision,
          dirty: s.dirty,
        }
    }
  } catch {
    /* A usable local session is still available without storage. */
  }
  return fresh()
}
export function useLearning() {
  const [local, setLocal] = useState(restore)
  const live = useRef(local)
  const busy = useRef(false)
  const connected = useRef(false)
  const storage = useRef('D1')
  const [status, setStatus] = useState('Verbindung wird geprüft …')
  const [storageError, setStorageError] = useState(false)
  const update = useCallback((fn: (old: Local) => Local) => {
    const next = fn(live.current)
    live.current = next
    setLocal(next)
    try {
      localStorage.setItem(STORAGE, JSON.stringify(next))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }, [])
  const sync = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    const key = live.current.key
    const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
    try {
      if (!connected.current) {
        const response = await fetch('/api/learning', { headers })
        if (!response.ok) throw new Error('unavailable')
        const remote: unknown = await response.json()
        if (!isRecord(remote)) throw new Error('invalid response')
        const r = remote
        if (
          !Array.isArray(r.attempts) ||
          !r.attempts.every(isAttempt) ||
          !isLearnerState(r.state) ||
          typeof r.revision !== 'number' ||
          !Number.isInteger(r.revision)
        )
          throw new Error('invalid response')
        if (live.current.key !== key) return
        const { attempts, state, revision } = r
        update((s) => ({
          ...s,
          attempts: mergeAttempts(attempts, s.attempts),
          state: s.dirty ? s.state : state,
          revision,
        }))
        connected.current = true
        storage.current = r.storage === 'local' ? 'lokaler Datenbank' : 'D1'
      }
      while (live.current.key === key && (live.current.pending.length || live.current.dirty)) {
        const snapshot = live.current
        const attempts = snapshot.pending.slice(0, 100)
        // Batches depend on the previous server revision and must stay sequential.
        // eslint-disable-next-line no-await-in-loop
        const response = await fetch('/api/learning', {
          method: 'POST',
          headers,
          body: JSON.stringify({ attempts, state: snapshot.state, revision: snapshot.revision }),
        })
        if (!response.ok) throw new Error('save failed')
        // Each acknowledgement supplies the revision needed by the next batch.
        // eslint-disable-next-line no-await-in-loop
        const result: unknown = await response.json()
        if (
          !isRecord(result) ||
          !Array.isArray(result.accepted) ||
          !result.accepted.every((id: unknown) => typeof id === 'string') ||
          typeof result.revision !== 'number' ||
          !Number.isInteger(result.revision) ||
          typeof result.conflict !== 'boolean'
        )
          throw new Error('invalid acknowledgement')
        const { accepted, revision } = result
        if (live.current.key !== key) return
        update((s) => ({
          ...s,
          pending: s.pending.filter((a) => !accepted.includes(a.id)),
          dirty: s.state !== snapshot.state,
          revision,
        }))
        if (result.conflict) {
          connected.current = false
          setStatus('Anderes Gerät hat gespeichert. Erneut synchronisieren.')
          return
        }
      }
      setStatus(`Mit ${storage.current} synchronisiert`)
    } catch {
      setStatus('Auf diesem Gerät gespeichert · D1 wird erneut versucht')
    } finally {
      busy.current = false
    }
  }, [update])
  useEffect(() => {
    void sync()
    const retry = () => {
      void sync()
    }
    window.addEventListener('online', retry)
    const timer = window.setInterval(retry, 30_000)
    return () => {
      window.removeEventListener('online', retry)
      window.clearInterval(timer)
    }
  }, [sync])
  useEffect(() => {
    if (local.dirty || local.pending.length) void sync()
  }, [local, sync])
  useEffect(() => {
    void sync()
  }, [local.key, sync])
  const saveState = useCallback(
    (state: LearnerState) => update((s) => ({ ...s, state, dirty: true })),
    [update],
  )
  const toggleBookmark = useCallback(
    (questionId: number) => {
      update((s) => ({
        ...s,
        state: { ...s.state, bookmarks: toggleSavedQuestion(s.state.bookmarks ?? [], questionId) },
        dirty: true,
      }))
    },
    [update],
  )
  const record = useCallback(
    (itemId: string, mode: Attempt['mode'], rating: Rating, answer?: string) => {
      const attempt: Attempt = {
        id: crypto.randomUUID(),
        itemId,
        mode,
        rating,
        answer,
        at: Date.now(),
      }
      update((s) => ({
        ...s,
        attempts: mergeAttempts(s.attempts, [attempt]),
        pending: [...s.pending, attempt],
      }))
    },
    [update],
  )
  const changeKey = useCallback(
    (key: string) => {
      if (live.current.pending.length || live.current.dirty || busy.current) return false
      connected.current = false
      update(() => ({ ...fresh(), key: key.toLowerCase() }))
      return true
    },
    [update],
  )
  return {
    attempts: local.attempts,
    state: local.state,
    saveState,
    toggleBookmark,
    record,
    sync,
    status: storageError ? 'Gerätespeicher nicht verfügbar · D1-Sicherung prüfen' : status,
    syncKey: local.key,
    changeKey,
    pending: local.pending.length,
  }
}
