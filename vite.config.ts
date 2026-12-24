import { defineConfig, type Plugin } from 'vite'

/**
 * rapier3d-compat inlines its wasm as a base64 string. That costs ~0.5 MB gzip over
 * the raw file and blocks streaming compilation, so we swap the string for a fetch of
 * the .wasm that ships in the same package. If a future release changes shape the
 * build fails loudly instead of silently shipping the fat version.
 */
function rapierStreamedWasm(): Plugin {
  const inlined = /[\w$]+\.toByteArray\("AGFzbQ[^"]+"\)\.buffer/
  return {
    name: 'rapier-streamed-wasm',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('rapier3d-compat') || !id.split('?')[0].endsWith('rapier.mjs')) return
      if (!inlined.test(code)) this.error('rapier3d-compat no longer inlines wasm the way we expect')
      return {
        code:
          `import __wasmUrl from './rapier_wasm3d_bg.wasm?url';\n` +
          code.replace(inlined, 'fetch(__wasmUrl)'),
        map: null,
      }
    },
  }
}

export default defineConfig({
  // Relative base: the same build works on GitHub Pages (/looseapex/) and at a root domain.
  base: './',
  plugins: [rapierStreamedWasm()],
  optimizeDeps: { exclude: ['@dimforge/rapier3d-compat'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
})
