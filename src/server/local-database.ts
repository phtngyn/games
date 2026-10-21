import type { DatabaseSync } from 'node:sqlite'

import type { Database, Statement } from './learning-api'

type Result = { meta: { changes: number } }
// Local development/test adapter. Production uses the D1 binding directly.
export function sqliteDatabase(sqlite: DatabaseSync): Database {
  const executions = new WeakMap<Statement, () => Result>()
  const wrap = (sql: string, values: (string | number)[] = []): Statement => {
    const execute = () => ({
      meta: { changes: Number(sqlite.prepare(sql).run(...values).changes) },
    })
    const statement: Statement = {
      bind: (...next) => wrap(sql, next),
      all: () => Promise.resolve({ results: sqlite.prepare(sql).all(...values) }),
      run: () => Promise.resolve(execute()),
    }
    executions.set(statement, execute)
    return statement
  }
  return {
    prepare: (sql) => wrap(sql),
    batch(statements) {
      sqlite.exec('BEGIN')
      try {
        // Execute synchronously, so concurrent dev requests cannot interleave a transaction.
        const results = statements.map((statement) => {
          const execute = executions.get(statement)
          if (!execute) throw new Error('Unknown local statement')
          return execute()
        })
        sqlite.exec('COMMIT')
        return Promise.resolve(results)
      } catch (error) {
        sqlite.exec('ROLLBACK')
        return Promise.reject(error)
      }
    },
  }
}
