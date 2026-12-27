// The board on this machine, with a throwaway database in memory. Usage: node server/dev.ts [port]
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { handle, type Sql } from './handler.ts'

export async function memoryDb(): Promise<Sql> {
  const db = new PGlite()
  await db.exec(readFileSync(new URL('schema.sql', import.meta.url), 'utf8'))
  return async (text, params) => (await db.query<Record<string, unknown>>(text, params)).rows
}

if (import.meta.main) {
  const sql = await memoryDb()
  const port = Number(process.argv[2] ?? 8787)
  createServer(async (req, res) => {
    const parts: Buffer[] = []
    for await (const p of req) parts.push(p as Buffer)
    const body = req.method === 'POST' ? { body: Buffer.concat(parts) } : {}
    if (req.url === '/api/beat') console.log(`beat ${Buffer.concat(parts)}`)
    const r = await handle(new Request(`http://localhost:${port}${req.url}`, { method: req.method, ...body }), sql)
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text())
  }).listen(port, () => console.log(`board on http://localhost:${port}`))
}
