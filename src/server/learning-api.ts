import {
  DEFAULT_STATE,
  isAttempt,
  isLearnerState,
  isRecord,
  type Attempt,
} from '../games/leben-in-deutschland/domain/learning'

export interface Statement {
  bind(...values: (string | number)[]): Statement
  all(): Promise<{ results: unknown[] }>
  run(): Promise<{ meta: { changes: number } }>
}
export interface Database {
  prepare(sql: string): Statement
  batch(statements: Statement[]): Promise<{ meta: { changes: number } }[]>
}
const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
export function validItem(id: string): boolean {
  if (['m:wahlkette', 'm:grundrechte', 'm:wiedervereinigung'].includes(id)) return true
  if (!/^q:\d+$/.test(id)) return false
  const n = Number(id.slice(2))
  return id === `q:${n}` && ((n >= 1 && n <= 300) || (n >= 311 && n <= 320))
}
export async function learningApi(
  request: Request,
  db: Database,
  storage: 'd1' | 'local' = 'd1',
): Promise<Response> {
  const key = (request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '').toLowerCase()
  if (!/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(key))
    return json({ error: 'A private sync key is required.' }, 401)
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  const learner = [...new Uint8Array(hash)].map((n) => n.toString(16).padStart(2, '0')).join('')
  const path = new URL(request.url).pathname
  if (path !== '/api/learning') return json({ error: 'Not found' }, 404)
  if (request.method === 'GET') {
    const [history, saved] = await Promise.all([
      db
        .prepare(
          'SELECT id, item_id AS itemId, mode, rating, attempted_at AS at, answer FROM learning_attempts WHERE learner = ? ORDER BY attempted_at, id',
        )
        .bind(learner)
        .all(),
      db.prepare('SELECT value, revision FROM learner_state WHERE learner = ?').bind(learner).all(),
    ])
    const row = saved.results[0]
    let state = DEFAULT_STATE
    let revision = 0
    if (row !== undefined) {
      if (!isRecord(row) || typeof row.value !== 'string' || typeof row.revision !== 'number')
        throw new Error('Invalid stored state')
      const decoded: unknown = JSON.parse(row.value)
      if (!isLearnerState(decoded)) throw new Error('Invalid stored state')
      state = decoded
      revision = row.revision
    }
    if (!history.results.every(isAttempt)) throw new Error('Invalid stored history')
    return json({
      attempts: history.results,
      state,
      revision,
      storage,
    })
  }
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const origin = request.headers.get('Origin')
  if (origin && origin !== new URL(request.url).origin)
    return json({ error: 'Invalid origin' }, 403)
  const raw = await request.text()
  if (raw.length > 150_000) return json({ error: 'Request too large' }, 413)
  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return json({ error: 'Invalid JSON' }, 400)
  }
  if (!isRecord(body)) return json({ error: 'Invalid request' }, 400)
  const b = body
  if (
    !Array.isArray(b.attempts) ||
    b.attempts.length > 100 ||
    !b.attempts.every((a) => isAttempt(a) && validItem(a.itemId) && a.at <= Date.now() + 300_000) ||
    !isLearnerState(b.state) ||
    (!b.state.session?.items.every(validItem) && b.state.session !== null) ||
    !Number.isInteger(b.revision) ||
    Number(b.revision) < 0
  )
    return json({ error: 'Invalid learning data' }, 400)
  const revision = Number(b.revision)
  const statements = b.attempts.map((a: Attempt) =>
    db
      .prepare(
        'INSERT OR IGNORE INTO learning_attempts (learner, id, item_id, mode, rating, attempted_at, answer) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(learner, a.id, a.itemId, a.mode, a.rating, a.at, a.answer ?? ''),
  )
  // Optimistic concurrency protects a resumed session from an older device's save.
  statements.push(
    revision === 0
      ? db
          .prepare(
            'INSERT OR IGNORE INTO learner_state (learner, value, revision) VALUES (?, ?, 1)',
          )
          .bind(learner, JSON.stringify(b.state))
      : db
          .prepare(
            'UPDATE learner_state SET value = ?, revision = revision + 1 WHERE learner = ? AND revision = ?',
          )
          .bind(JSON.stringify(b.state), learner, revision),
  )
  const results = await db.batch(statements)
  return json({
    accepted: b.attempts.map((a: Attempt) => a.id),
    conflict: results.at(-1)?.meta.changes !== 1,
    revision: revision + 1,
  })
}
