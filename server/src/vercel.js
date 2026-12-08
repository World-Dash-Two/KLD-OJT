import { createApp } from './app.js'
import { connect, isConnected } from './db.js'

/**
 * Serverless entry point for Vercel.
 *
 * On a normal server the process boots once, connects to Mongo, seeds if empty and
 * then listens. A serverless function has no such life: it is created on demand,
 * frozen between requests, and several copies may exist at once. So the work that
 * used to happen at boot happens here, once per cold start, and never inside the
 * request handler's hot path.
 *
 * `vercel.json` routes every `/api/*` request into this one function rather than
 * one function per route. That keeps the Express app exactly as it is — same
 * middleware order, same error handler, same tests — instead of re-deriving the
 * routing table in a second configuration file that would inevitably drift from
 * the first.
 */

let app = null
let initialising = null

async function initialise() {
  await connect()

  const { User } = await import('./models.js')
  if ((await User.estimatedDocumentCount()) === 0) {
    // Only ever seeds an empty database, so a real deployment with students in it
    // is never overwritten.
    const { seedDatabase } = await import('./seed.js')
    const credentials = await seedDatabase({ quiet: true })
    console.log(`Seeded demo accounts: ${credentials.studentEmail}, ${credentials.coordinatorEmail}`)
  }

  return createApp()
}

export default async function handler(request, response) {
  if (!app) {
    // Concurrent cold requests share one initialisation instead of racing each
    // other into seeding the same empty collections.
    initialising = initialising ?? initialise()
    try {
      app = await initialising
    } catch (error) {
      initialising = null
      console.error('[api] Failed to initialise:', error.message)
      response.status(503).json({
        error: 'The server could not reach its database. Check MONGODB_URI in the Vercel project settings.',
      })
      return
    }
  }

  if (!isConnected()) {
    // A warm container can outlive its Mongo connection.
    await connect().catch(() => {})
  }

  return app(request, response)
}
