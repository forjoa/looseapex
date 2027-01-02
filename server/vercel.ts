import { handle } from './handler.ts'
import { patient } from './patient.ts'

/** The Neon function in gateway.mjs. It only answers to this project's identity, so the address is no secret. */
const GATEWAY = 'https://br-small-cake-bgn5k88n-db.compute.c-9.eu-central-1.aws.neon.tech/'

export default {
  fetch(request: Request) {
    const token = request.headers.get('x-vercel-oidc-token') ?? process.env.VERCEL_OIDC_TOKEN ?? ''
    return handle(request, async (query, params) => {
      const r = await patient(() => fetch(GATEWAY, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ query, params }), signal: AbortSignal.timeout(15_000) }))
      if (!r.ok) throw new Error(`database ${r.status}: ${(await r.text()).slice(0, 300)}`)
      return (await r.json()).rows
    })
  },
}
