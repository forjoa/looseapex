import assert from 'node:assert/strict'
import { test } from 'node:test'
import { patient } from '../server/patient.ts'

const said = (status: number, text: string) => () => new Response(text, { status })
const asleep = said(503, 'no fn-node available'), failed = said(502, '{"code":"function_unavailable","message":"the function failed to start"}'), fine = said(200, '{"rows":[]}')
const run = async (answers: (() => Response)[], waits = [0, 0, 0]) => { let n = 0; const r = await patient(async () => answers[Math.min(n++, answers.length - 1)](), waits); return [r.status, await r.text(), n] }

test('patient: a database that is waking up is asked again until it answers', async () => {
  assert.deepEqual(await run([asleep, failed, fine]), [200, '{"rows":[]}', 3])
  assert.deepEqual(await run([fine]), [200, '{"rows":[]}', 1])
})
test('patient: it gives up in the end, with the answer still readable', async () => {
  assert.deepEqual(await run([asleep]), [503, 'no fn-node available', 4])
})
test('patient: anything that may have run is never repeated', async () => {
  for (const r of [said(500, 'oops'), said(503, 'busy'), said(502, 'bad gateway'), said(401, 'no'), said(400, 'no fn-node available')]) assert.equal((await run([r, fine]))[2], 1)
  let n = 0
  await assert.rejects(patient(async () => { n++; throw new Error('timeout') }, [0, 0]))
  assert.equal(n, 1)
})
