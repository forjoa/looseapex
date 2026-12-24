// Neon Function `db`, next to the database. Runs queries for the board's production
// deployment on Vercel and nobody else: Vercel signs every request with a short-lived
// identity token, this checks it. There is no shared password anywhere.
import { createPublicKey, verify } from 'node:crypto'

const ISS = 'https://oidc.vercel.com/forjoas-projects'
const SUB = 'owner:forjoas-projects:project:looseapex:environment:production'
const PROJECT = 'prj_WCxjgtpfHp6zDc6tA77kU4PQ6nyM'
let keys = []

const part = (s) => JSON.parse(Buffer.from(s, 'base64url'))

export async function trusted(token, now = Date.now() / 1000) {
  try {
    const [head, body, sig] = token.split('.')
    const { alg, kid } = part(head)
    if (alg !== 'RS256') return false
    if (!keys.some((k) => k.kid === kid)) keys = (await (await fetch(`${ISS}/.well-known/jwks`)).json()).keys
    const jwk = keys.find((k) => k.kid === kid)
    if (!jwk || !verify('sha256', `${head}.${body}`, createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(sig, 'base64url'))) return false
    const c = part(body)
    return c.iss === ISS && c.sub === SUB && c.project_id === PROJECT && c.exp > now && !(c.nbf > now + 60)
  } catch {
    return false
  }
}

export default {
  async fetch(request) {
    if (!(await trusted(request.headers.get('authorization')?.slice(7) ?? ''))) return new Response('no', { status: 401 })
    const db = process.env.DATABASE_URL
    const r = await fetch(`https://${new URL(db).hostname.replace(/^[^.]+/, 'api')}/sql`, {
      method: 'POST', headers: { 'Neon-Connection-String': db }, body: await request.text(),
    })
    return new Response(await r.text(), { status: r.status, headers: { 'content-type': 'application/json' } })
  },
}
