import handler from '../server/src/vercel.js'

/**
 * Vercel's function entry point for the API.
 *
 * It is a three-line adapter on purpose. Vercel looks for functions in `api/` and
 * the Express application lives in `server/src/` because it also has to be
 * startable on its own. Keeping the adapter here means nothing about the routing,
 * middleware or error handling is duplicated for the hosted build — this file
 * forwards the request and returns nothing else.
 *
 * `vercel.json` sends every `/api/*` path into this one function, so Express sees
 * the original URL and matches it as it always has.
 */
export default handler
