import { readFile, writeFile } from 'node:fs/promises'

// Ordered after AstroPWA so its generated worker already exists.
export default function retireAiCacheIntegration() {
  return {
    name: 'tts-retire-ai-cache',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const retirement = await readFile(new URL('../../public/retire-ai-cache.js', import.meta.url), 'utf8')
        const worker = new URL('sw.js', dir)
        const generated = await readFile(worker, 'utf8')
        await writeFile(worker, `${generated}\n${retirement}`)
      },
    },
  }
}
