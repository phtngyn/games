import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

import type { Plugin } from '@voidzero-dev/vite-plus-core'

import { learningApi } from './learning-api'
import { sqliteDatabase } from './local-database'

export function devLearning(): Plugin {
  return {
    name: 'local-learning-api',
    configureServer(server) {
      mkdirSync('.alchemy', { recursive: true })
      const sqlite = new DatabaseSync('.alchemy/learning-local.sqlite')
      const version = Number(sqlite.prepare('PRAGMA user_version').get()?.user_version)
      for (const file of readdirSync('migrations')
        .filter((f) => /^\d+.*\.sql$/.test(f))
        .toSorted()) {
        const nextVersion = Number(file.split('_')[0])
        if (nextVersion <= version) continue
        sqlite.exec('BEGIN')
        try {
          sqlite.exec(readFileSync(`migrations/${file}`, 'utf8'))
          sqlite.exec(`PRAGMA user_version = ${nextVersion}`)
          sqlite.exec('COMMIT')
        } catch (error) {
          sqlite.exec('ROLLBACK')
          sqlite.close()
          throw error
        }
      }
      const database = sqliteDatabase(sqlite)
      server.httpServer?.once('close', () => sqlite.close())
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/learning')) return next()
        const run = async () => {
          const chunks: Buffer[] = []
          let length = 0
          for await (const chunk of req) {
            length += chunk.length
            if (length > 150_000) {
              res.writeHead(413)
              res.end()
              return
            }
            chunks.push(Buffer.from(chunk))
          }
          const headers = new Headers()
          for (const [name, value] of Object.entries(req.headers))
            if (typeof value === 'string') headers.set(name, value)
          const response = await learningApi(
            new Request(`http://${req.headers.host}${req.url}`, {
              method: req.method,
              headers,
              ...(req.method === 'POST' ? { body: Buffer.concat(chunks).toString() } : {}),
            }),
            database,
            'local',
          )
          res.writeHead(response.status, Object.fromEntries(response.headers))
          res.end(await response.text())
        }
        void run().catch(() => {
          res.writeHead(503)
          res.end(JSON.stringify({ error: 'Local learning database unavailable' }))
        })
      })
    },
  }
}
