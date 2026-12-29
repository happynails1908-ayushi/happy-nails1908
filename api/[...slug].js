import { routeApiRequest } from '../server/handlers.js'

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
    const query = Object.fromEntries(url.searchParams.entries())
    let body = req.body
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body)
      } catch {
        body = {}
      }
    }
    const result = await routeApiRequest({
      pathname: url.pathname,
      method: req.method,
      body: body || {},
      query,
      headers: req.headers,
    })
    for (const [k, v] of Object.entries(result.headers || {})) {
      res.setHeader(k, v)
    }
    if (result.isBinary) {
      res.status(result.status).send(result.body)
      return
    }
    res.status(result.status).json(result.body)
  } catch (err) {
    console.error('Vercel API error:', err)
    res.status(500).json({ error: 'Internal server error' })
  }
}
