// Bundles the board into one function, in Vercel's Build Output format. Run by Vercel on every push.
import { mkdirSync, writeFileSync } from 'node:fs'
import { build } from 'vite'

const out = '.vercel/output'
const fn = `${out}/functions/api.func`
await build({
  configFile: false, logLevel: 'warn',
  ssr: { noExternal: true, target: 'node' },
  build: { ssr: 'server/vercel.ts', outDir: fn, emptyOutDir: true, minify: false, target: 'node24', rolldownOptions: { output: { entryFileNames: 'index.mjs', codeSplitting: false } } },
})
writeFileSync(`${fn}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs24.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, supportsResponseStreaming: true, maxDuration: 30, regions: ['fra1'] }))
mkdirSync(`${out}/static`, { recursive: true })
writeFileSync(`${out}/static/index.html`, '<!doctype html><meta http-equiv="refresh" content="0;url=https://forjoa.github.io/looseapex/"><title>looseapex</title><a href="https://forjoa.github.io/looseapex/">looseapex</a>\n')
writeFileSync(`${out}/config.json`, JSON.stringify({ version: 3, routes: [{ handle: 'filesystem' }, { src: '/api/(.*)', dest: '/api' }] }))
