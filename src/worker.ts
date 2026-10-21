import { learningApi, type Database } from './server/learning-api'

type Environment = { LEARNING_DB: Database; ASSETS: { fetch(request: Request): Promise<Response> } }
export default {
  async fetch(request: Request, env: Environment): Promise<Response> {
    if (new URL(request.url).pathname.startsWith('/api/')) {
      try {
        return await learningApi(request, env.LEARNING_DB)
      } catch {
        return Response.json(
          { error: 'Progress could not be synced. Your device will retry.' },
          { status: 503, headers: { 'Cache-Control': 'no-store' } },
        )
      }
    }
    return env.ASSETS.fetch(request)
  },
}
