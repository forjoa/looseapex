// The numbers of the last days, as text. It only reads. Usage: LOOSEAPEX_KEY=... node tools/report.ts [days]
// The key is the one in the link of the owner's page. SERVER=http://localhost:8787 asks a board on this machine.
import { sorted, type Report } from '../server/report.ts'

const key = process.env.LOOSEAPEX_KEY
if (!key) {
  console.error('LOOSEAPEX_KEY is missing: it is the key= in the link of the numbers page')
  process.exit(1)
}
const r = await fetch(`${process.env.SERVER ?? 'https://looseapex.vercel.app'}/api/numbers?${new URLSearchParams({ key, json: '1', days: process.argv[2] ?? '30' })}`)
if (!r.ok) {
  console.error(r.status === 404 ? 'no: is the key right?' : `the server says ${r.status}`)
  process.exit(1)
}
const { report } = (await r.json()) as { report: Report }
console.log(`${report.from} to ${report.to}, UTC days`)
for (const t of report.tables) {
  console.log(`\n${t.title.toUpperCase()}${t.note ? `\n${t.note}` : ''}`)
  const rows = [t.head, ...sorted(t).map((row) => row.map(String))]
  const wide = t.head.map((_, i) => Math.max(...rows.map((row) => row[i].length)))
  for (const row of t.rows.length ? rows : [['nothing yet']]) console.log(`  ${row.map((c, i) => (i ? c.padStart(wide[i]) : c.padEnd(wide[i] ?? 0))).join('  ')}`)
}
