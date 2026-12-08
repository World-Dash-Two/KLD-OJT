import 'dotenv/config'
import { connect } from './db.js'
import { createApp } from './app.js'

export { createApp }

/**
 * Starts the process when this file is run directly.
 *
 * Everything about the application itself lives in `app.js`. This file only
 * decides how it is started: connect, seed an empty database, and listen. Tests
 * import `createApp` and skip all of it.
 */
if (process.env.NODE_ENV !== 'test') {
  const port = Number(process.env.PORT ?? 4000)
  connect()
    .then(async () => {
      /**
       * Seed on first boot if there are no users. Without this, an in-memory
       * database would start empty and the demo accounts would not exist, which
       * makes "cannot sign in" look like a bug. On a real Atlas database this is
       * a no-op after the first run, and it never overwrites existing data.
       */
      const { User } = await import('./models.js')
      if ((await User.estimatedDocumentCount()) === 0) {
        console.log('Empty database — seeding demo data…')
        const { seedDatabase } = await import('./seed.js')
        const credentials = await seedDatabase({ quiet: true })
        console.log(`\n  Sign in with:\n    student:     ${credentials.studentEmail} / ${credentials.studentPassword}\n    coordinator: ${credentials.coordinatorEmail} / ${credentials.coordinatorPassword}\n`)
      }
      createApp().listen(port, '0.0.0.0', () => {
        console.log(`API listening on http://localhost:${port}`)
      })
    })
    .catch(error => {
      console.error('Failed to start:', error.message)
      process.exit(1)
    })
}
