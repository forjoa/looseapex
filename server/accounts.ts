import { createCipheriv, createDecipheriv, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto'
import { account as A } from '../src/config/account.ts'
import { cleanName, handleOf } from '../src/sim/player-name.ts'
import { KEY, limit, playerOf, Refusal, type Sql } from './common.ts'
import { renamed, tables } from './league.ts'

/** 32 MB and a tenth of a second for every guess. */
const COST: ScryptOptions = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) => scrypt(password.normalize('NFKC'), salt, 64, COST, (e, out) => (e ? no(e) : ok(out))))

/**
 * The key that owns a player's runs, locked with the password. Half of what the password makes
 * says whether it was right, the other half opens the lock. Neither the password nor the key is
 * written down anywhere: a copy of the database opens nothing.
 */
async function lock(key: string, password: string) {
  const [salt, iv] = [randomBytes(16), randomBytes(12)]
  const secret = await derive(password, salt)
  const c = createCipheriv('aes-256-gcm', secret.subarray(32), iv)
  const sealed = Buffer.concat([iv, c.update(key, 'utf8'), c.final(), c.getAuthTag()])
  return { salt: salt.toString('base64'), proof: secret.subarray(0, 32).toString('base64'), sealed: sealed.toString('base64') }
}
async function unlock(row: Record<string, unknown>, password: string) {
  const secret = await derive(password, Buffer.from(String(row.salt), 'base64'))
  if (!timingSafeEqual(secret.subarray(0, 32), Buffer.from(String(row.proof), 'base64'))) return null
  const all = Buffer.from(String(row.sealed), 'base64')
  const d = createDecipheriv('aes-256-gcm', secret.subarray(32), all.subarray(0, 12))
  d.setAuthTag(all.subarray(-16))
  return Buffer.concat([d.update(all.subarray(12, -16)), d.final()]).toString('utf8')
}

const passwordOf = (v: unknown, name = '') => {
  if (typeof v !== 'string' || v.length < A.shortest || v.length > A.longest) throw new Refusal(400, 'password')
  if (name && handleOf(v) === handleOf(name)) throw new Refusal(400, 'password')
  return v
}
const saveOf = async (sql: Sql, player: string) => {
  const [s] = await sql('select rev, data from saves where player = $1', [player])
  return { rev: s ? Number(s.rev) : 0, data: s ? String(s.data) : null }
}

export async function act(sql: Sql, body: Record<string, unknown>, from: string) {
  await tables(sql)
  if (body.do === 'open') {
    limit(`open ${from}`, 10, 600_000)
    const handle = handleOf(String(body.name ?? ''))
    // On every server at once, unlike the count above: ten wrong ones, and this name rests for a while.
    const [{ n }] = await sql("select count(*)::int as n from tries where handle = $1 and at > now() - interval '15 minutes'", [handle])
    if (Number(n) >= A.tries) throw new Refusal(429, 'slow down')
    const [row] = await sql('select a.* from handles h join accounts a on a.player = h.player where h.handle = $1', [handle])
    const password = typeof body.password === 'string' ? body.password.slice(0, A.longest) : ''
    // Somebody who is not here takes as long to refuse as a wrong password.
    const key = row ? await unlock(row, password) : (await derive(password, randomBytes(16)), null)
    if (!key) {
      await sql("with old as (delete from tries where at < now() - interval '1 day') insert into tries (handle) values ($1)", [handle])
      throw new Refusal(403, 'wrong')
    }
    const player = playerOf(key)
    const [pilot] = await sql('select name from pilots where player = $1', [player])
    return { key, name: pilot.name, ...(await saveOf(sql, player)) }
  }

  if (typeof body.key !== 'string' || !KEY.test(body.key)) throw new Refusal(400, 'bad request')
  const player = playerOf(body.key)
  const [mine] = await sql('select 1 from accounts where player = $1', [player])
  switch (body.do) {
    case 'create': {
      limit(`account ${from}`, 5, 3_600_000)
      if (mine) throw new Refusal(409, 'have one')
      const name = cleanName(body.name)
      if (!name) throw new Refusal(400, 'name')
      const { salt, proof, sealed } = await lock(body.key, passwordOf(body.password, name))
      await renamed(sql, player, name)
      await sql('insert into accounts (player, salt, proof, sealed) values ($1, $2, $3, $4) on conflict do nothing', [player, salt, proof, sealed])
      return { name }
    }
    case 'name': {
      limit(`name ${from}`, 10, 3_600_000)
      const name = cleanName(body.name)
      if (!name) throw new Refusal(400, 'name')
      const [known] = await sql('select 1 from pilots where player = $1', [player])
      if (!known) throw new Refusal(404, 'nobody')
      await renamed(sql, player, name, false)
      return { name }
    }
    case 'password': {
      // Whoever holds the key is already in: this is also the way back for a forgotten password.
      limit(`account ${from}`, 5, 3_600_000)
      if (!mine) throw new Refusal(404, 'nobody')
      const { salt, proof, sealed } = await lock(body.key, passwordOf(body.password))
      await sql('update accounts set salt = $2, proof = $3, sealed = $4 where player = $1', [player, salt, proof, sealed])
      return {}
    }
    case 'load':
      if (!mine) throw new Refusal(404, 'nobody')
      return saveOf(sql, player)
    case 'save': {
      if (!mine) throw new Refusal(404, 'nobody')
      const { rev, data } = body
      if (!Number.isSafeInteger(rev) || typeof data !== 'string' || data.length > A.room) throw new Refusal(400, 'bad request')
      // Only on top of what this device has seen: another one may have saved meanwhile.
      const [done] = rev === 0
        ? await sql('insert into saves (player, rev, data) values ($1, 1, $2) on conflict do nothing returning rev', [player, data])
        : await sql('update saves set rev = rev + 1, data = $3, at = now() where player = $1 and rev = $2 returning rev', [player, rev, data])
      return done ? { rev: Number(done.rev) } : { behind: true, ...(await saveOf(sql, player)) }
    }
  }
  throw new Refusal(400, 'bad request')
}
