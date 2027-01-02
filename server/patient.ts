/**
 * Waits between tries, in ms: 8.4 s in all, and the game itself gives up after 20. A crowd after a
 * quiet hour finds the function next to the database asleep for up to seven seconds.
 */
const WAITS = [200, 400, 800, 1500, 2500, 3000]

/** The answers of a function that was never started. Nothing has run, so asking again writes nothing twice. */
const asleep = (status: number, said: string) => (status === 503 && said.includes('no fn-node available')) || (status === 502 && said.includes('function_unavailable'))

/** Asks again while the function behind it is still waking up, and only then. */
export async function patient(call: () => Promise<Response>, waits: readonly number[] = WAITS): Promise<Response> {
  for (let i = 0; ; i++) {
    const r = await call()
    if (r.ok || i >= waits.length || !asleep(r.status, await r.clone().text())) return r
    await new Promise((go) => setTimeout(go, waits[i]))
  }
}
