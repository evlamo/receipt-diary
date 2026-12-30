import { expect, test, vi } from 'vitest'

/** The build script, run on a made-up disk that names folders the Windows way. It has never run on a real Windows computer. */
const disk: Record<string, string> = { 'dist/index.html': 'page', 'dist/sw.js': 'old', 'dist/assets/index.js': 'code', 'dist/assets/fonts/tech.woff2': 'letters' }
const written = vi.hoisted(() => ({}) as Record<string, string>)

vi.mock('node:fs', () => ({
  readdirSync: () => [...Object.keys(disk), 'dist/assets'].map((p) => {
    const parts = p.split('/')
    return { name: parts.at(-1), parentPath: parts.slice(0, -1).join('\\'), isFile: () => p in disk }
  }),
  readFileSync: (p: string) => {
    const text = disk[p.replaceAll('\\', '/')]
    if (text === undefined) throw new Error(`no such file, open ${p}`)
    return Buffer.from(text)
  },
  writeFileSync: (p: string, text: string) => { written[p] = text },
}))

test('the build lists its files with web addresses, also when folders are named the Windows way', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  await import('../../scripts/build-sw.ts')
  expect(Object.keys(written)).toEqual(['dist/sw.js'])
  expect(/^const FILES = (.*)$/m.exec(written['dist/sw.js']!)![1]).toBe('["./","assets/fonts/tech.woff2","assets/index.js"]')
})
