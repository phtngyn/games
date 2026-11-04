import * as Cloudflare from '@alchemy.run/cloudflare'
import * as Alchemy from 'alchemy'
import * as Effect from 'effect/Effect'

export default Alchemy.Stack(
  'Games',
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
  },
  Effect.gen(function* () {
    const learning = yield* Cloudflare.D1.Database('Learning', {
      migrations: './migrations',
      primaryLocationHint: 'weur',
    })
    const website = yield* Cloudflare.Website.Vite('Website', {
      main: './src/worker.ts',
      env: { LEARNING_DB: learning },
      assets: {
        notFoundHandling: 'single-page-application',
        runWorkerFirst: ['/api/*'],
      },
      domain: 'games.phtngyn.dev',
    })

    return {
      url: website.url,
    }
  }),
)
