import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { routeApiRequest } from './server/handlers.js'

function localApiPlugin() {
  return {
    name: 'local-api-middleware',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '')
      Object.assign(process.env, env)

      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next()
        try {
          const url = new URL(req.url, 'http://localhost')
          const chunks = []
          for await (const chunk of req) chunks.push(chunk)
          const raw = Buffer.concat(chunks).toString('utf8')
          let body = {}
          if (raw) {
            try {
              body = JSON.parse(raw)
            } catch {
              body = {}
            }
          }
          const result = await routeApiRequest({
            pathname: url.pathname,
            method: req.method,
            body,
            query: Object.fromEntries(url.searchParams.entries()),
            headers: req.headers,
          })
          res.statusCode = result.status
          for (const [k, v] of Object.entries(result.headers || {})) {
            res.setHeader(k, v)
          }
          if (result.isBinary) {
            res.end(result.body)
            return
          }
          res.end(JSON.stringify(result.body))
        } catch (err) {
          console.error('Local API error:', err)
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: err.message || 'Internal server error' }))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), localApiPlugin()],
  base: '/',
})
