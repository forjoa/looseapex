// Shared launcher for the browser checks: real GPU (ANGLE on GL/EGL), not SwiftShader.
import { chromium } from 'playwright'

export async function launch({ width = 1280, height = 720, url = 'http://localhost:4173/', software = false, real = false, ...ctx } = {}) {
  const browser = await chromium.launch({
    channel: 'chromium',
    args: [...(software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu']), '--autoplay-policy=no-user-gesture-required'],
  })
  const context = await browser.newContext({ viewport: { width, height }, ...ctx })
  // Whatever is plugged into this computer stays out of it: a real wheel would take over a touch check.
  if (!real) await context.addInitScript(() => (navigator.getGamepads = () => []))
  const page = await context.newPage()
  const problems = []
  // The bot that tools add to the page brings three.js along a second time. The game has it once.
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('Multiple instances of Three.js') && problems.push(`${m.type()}: ${m.text()}`))
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
  // Leaving a page cancels what it was still fetching: that is no failure.
  page.on('requestfailed', (r) => r.failure()?.errorText.includes('ABORTED') || problems.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`))
  await page.goto(url)
  return { browser, context, page, problems }
}
