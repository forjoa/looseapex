import { neon } from '@neondatabase/serverless'
import { handle } from './handler.ts'

const db = neon(process.env.DATABASE_URL ?? 'postgresql://missing:missing@localhost/missing')

export default { fetch: (request: Request) => handle(request, (text, params) => db.query(text, params) as Promise<Record<string, unknown>[]>) }
