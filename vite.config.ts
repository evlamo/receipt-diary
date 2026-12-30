import react from '@vitejs/plugin-react'
import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

/** What the built page may load: its own files and nothing else. The browser refuses every other address, whatever the code asks for. */
const RULES = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self'", "font-src 'self'",
  "connect-src 'self'", "worker-src 'self'", "manifest-src 'self'", "form-action 'none'", "base-uri 'none'",
].join('; ')

const rules: Plugin = {
  name: 'page-rules',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: RULES }, injectTo: 'head-prepend' },
    { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
  ],
}

/** Everything that ends up in the built page. Their licenses ask for the text to come along. */
const USED = ['react', 'react-dom', 'scheduler', 'idb', '@fontsource/share-tech-mono']
const licenses: Plugin = {
  name: 'licenses',
  apply: 'build',
  generateBundle() {
    const line = '='.repeat(72)
    const parts = [['Receipts', readFileSync('LICENSE', 'utf8')], ...USED.map((name) => {
      const dir = `node_modules/${name}`
      const file = readdirSync(dir).find((f) => /^licen[cs]e/i.test(f))
      if (!file) throw new Error(`${name} has no license file`)
      return [`${name} ${(JSON.parse(readFileSync(`${dir}/package.json`, 'utf8')) as { version: string }).version}`, readFileSync(`${dir}/${file}`, 'utf8')]
    })]
    this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: parts.map(([name, text]) => `${line}\n${name}\n${line}\n\n${text!.trim()}\n`).join('\n') })
  },
}

export default defineConfig({
  plugins: [react(), rules, licenses],
  // Every address in the build is relative, so the page runs from any folder on any file host.
  base: './',
  // The rules above allow nothing inline.
  build: { target: 'es2023', assetsInlineLimit: 0 },
  server: { port: 4397, strictPort: true },
})
