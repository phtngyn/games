import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { DEFAULT_STATE } from '../games/leben-in-deutschland/domain/learning'
import { learningApi, type Database } from './learning-api'
import { sqliteDatabase } from './local-database'

const key = '11111111-1111-4111-8111-111111111111'
let sqlite: DatabaseSync
let db: Database
const request = (method = 'GET', body?: unknown, token = key) =>
  new Request('https://games.test/api/learning', {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
const a = {
  id: 'test-attempt-0001',
  itemId: 'q:81',
  mode: 'study',
  answer: 'der Bundestag',
  rating: 'remembered',
  at: Date.UTC(2026, 1, 1),
}
describe('learning persistence with real SQLite migrations', () => {
  beforeEach(() => {
    sqlite = new DatabaseSync(':memory:')
    sqlite.exec(readFileSync('migrations/0001_learning.sql', 'utf8'))
    sqlite.exec(readFileSync('migrations/0002_study_mode.sql', 'utf8'))
    db = sqliteDatabase(sqlite)
  })
  afterEach(() => sqlite.close())
  it('preserves old attempts and learner sessions when applying the study-mode migration', () => {
    const old = new DatabaseSync(':memory:')
    try {
      old.exec(readFileSync('migrations/0001_learning.sql', 'utf8'))
      old
        .prepare('INSERT INTO learning_attempts VALUES (?, ?, ?, ?, ?, ?)')
        .run('owner', 'legacy-attempt', 'q:81', 'recall', 'remembered', 1000)
      old
        .prepare('INSERT INTO learner_state (learner, value) VALUES (?, ?)')
        .run('owner', JSON.stringify(DEFAULT_STATE))
      old.exec(readFileSync('migrations/0002_study_mode.sql', 'utf8'))
      expect(old.prepare('SELECT id, mode, answer FROM learning_attempts').all()).toEqual([
        { id: 'legacy-attempt', mode: 'recall', answer: '' },
      ])
      expect(old.prepare('SELECT value FROM learner_state').get()?.value).toBe(
        JSON.stringify(DEFAULT_STATE),
      )
    } finally {
      old.close()
    }
  })
  it('rejects unauthenticated and invalid item writes', async () => {
    expect((await learningApi(request('GET', undefined, ''), db)).status).toBe(401)
    expect(
      (
        await learningApi(
          request('POST', {
            state: DEFAULT_STATE,
            revision: 0,
            attempts: [{ ...a, itemId: 'q:301' }],
          }),
          db,
        )
      ).status,
    ).toBe(400)
    expect(
      (
        await learningApi(
          request('POST', {
            state: DEFAULT_STATE,
            revision: 0,
            attempts: [{ ...a, itemId: 'q:311' }],
          }),
          db,
        )
      ).status,
    ).toBe(200)
  })
  it('saves attempts idempotently, survives reload, and isolates private learner keys', async () => {
    const payload = { state: DEFAULT_STATE, revision: 0, attempts: [a] }
    expect((await learningApi(request('POST', payload), db)).status).toBe(200)
    await learningApi(request('POST', { ...payload, revision: 1 }), db)
    const loaded: unknown = await (await learningApi(request(), db)).json()
    expect(loaded).toMatchObject({ attempts: [a], state: DEFAULT_STATE, revision: 2 })
    const other: unknown = await (
      await learningApi(request('GET', undefined, '22222222-2222-4222-8222-222222222222'), db)
    ).json()
    expect(other).toMatchObject({ attempts: [], revision: 0 })
  })
  it('keeps new attempts while rejecting an older device session revision', async () => {
    await learningApi(
      request('POST', { state: { ...DEFAULT_STATE, dailyTarget: 20 }, revision: 0, attempts: [] }),
      db,
    )
    const result: unknown = await (
      await learningApi(request('POST', { state: DEFAULT_STATE, revision: 0, attempts: [a] }), db)
    ).json()
    expect(result).toMatchObject({ conflict: true, accepted: [a.id] })
    const loaded: unknown = await (await learningApi(request(), db)).json()
    expect(loaded).toMatchObject({ attempts: [a], state: { dailyTarget: 20 }, revision: 1 })
  })
  it('persists saved questions independently of round resets and answer history', async () => {
    const bookmarked = { ...DEFAULT_STATE, bookmarks: [81, 311] }
    expect(
      (await learningApi(request('POST', { state: bookmarked, revision: 0, attempts: [] }), db))
        .status,
    ).toBe(200)
    const reset = { ...bookmarked, session: null }
    await learningApi(request('POST', { state: reset, revision: 1, attempts: [a] }), db)
    expect(await (await learningApi(request(), db)).json()).toMatchObject({
      state: { bookmarks: [81, 311], session: null },
      attempts: [a],
    })
    await learningApi(
      request('POST', { state: { ...reset, bookmarks: [311] }, revision: 2, attempts: [] }),
      db,
    )
    expect(await (await learningApi(request(), db)).json()).toMatchObject({
      state: { bookmarks: [311] },
      attempts: [a],
    })
  })
  it('rejects invalid saved question IDs before saving', async () => {
    expect(
      (
        await learningApi(
          request('POST', {
            state: { ...DEFAULT_STATE, bookmarks: [301] },
            revision: 0,
            attempts: [],
          }),
          db,
        )
      ).status,
    ).toBe(400)
  })
  it('rolls back a failed local batch instead of partially saving it', async () => {
    await expect(
      db.batch([
        db.prepare('INSERT INTO learner_state (learner, value) VALUES (?, ?)').bind('test', '{}'),
        db.prepare('INSERT INTO missing_table (id) VALUES (?)').bind('broken'),
      ]),
    ).rejects.toThrow()
    expect(sqlite.prepare('SELECT * FROM learner_state').all()).toEqual([])
  })
  it('rejects malformed sessions and cross-origin writes without throwing', async () => {
    expect(
      (
        await learningApi(
          request('POST', {
            state: { dailyTarget: 12, session: { answers: [null] } },
            revision: 0,
            attempts: [],
          }),
          db,
        )
      ).status,
    ).toBe(400)
    const cross = request('POST', { state: DEFAULT_STATE, revision: 0, attempts: [] })
    cross.headers.set('Origin', 'https://other.test')
    expect((await learningApi(cross, db)).status).toBe(403)
  })
})
