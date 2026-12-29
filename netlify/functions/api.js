import { routeApiRequest } from '../../server/handlers.js'

export async function handler(event) {
  try {
    let body = {}
    if (event.body) {
      try {
        body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body)
      } catch {
        body = {}
      }
    }
    const result = await routeApiRequest({
      pathname: event.path,
      method: event.httpMethod,
      body,
      query: event.queryStringParameters || {},
      headers: event.headers || {},
    })
    if (result.isBinary) {
      return {
        statusCode: result.status,
        headers: result.headers,
        isBase64Encoded: true,
        body: Buffer.from(result.body).toString('base64'),
      }
    }
    return {
      statusCode: result.status,
      headers: result.headers,
      body: JSON.stringify(result.body),
    }
  } catch (err) {
    console.error('Netlify API error:', err)
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Internal server error' }),
    }
  }
}
