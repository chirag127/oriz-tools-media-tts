import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import retireAiCacheIntegration from '../src/lib/retire-ai-cache-integration.mjs'
import { describe, expect, it } from 'vitest'

const source = readFileSync(new URL('../public/retire-ai-cache.js', import.meta.url), 'utf8')

function fixture(origin: string, scope: string, workerSource = source) {
  const responses = new Map([
    ['oz-ai-calls', new Response('Synthetic provider reply')],
    ['page-assets', new Response('Offline page')],
    ['unrelated-history', new Response('Keep me')],
  ])
  let activate: (event: { waitUntil: (work: Promise<boolean>) => void }) => void
  const pending: Promise<boolean>[] = []
  const deleted: string[] = []
  runInNewContext(workerSource, {
    self: {
      location: { origin },
      registration: { scope },
      addEventListener(type: string, listener: typeof activate) {
        if (type === 'activate') activate = listener
      },
    },
    caches: {
      async delete(name: string) {
        deleted.push(name)
        return responses.delete(name)
      },
    },
  })
  return {
    responses,
    deleted,
    async activate() {
      activate!({ waitUntil: work => pending.push(work) })
      await Promise.all(pending)
    },
  }
}

describe('standalone TTS cache retirement', () => {
  it('preserves generated worker behavior and attaches scoped retirement after generation', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'tts-worker-'))
    try {
      const worker = join(dir, 'sw.js')
      await writeFile(worker, 'self.generatedAssets = true;')
      await retireAiCacheIntegration().hooks['astro:build:done']({ dir: pathToFileURL(`${dir}/`) })
      const generated = await readFile(worker, 'utf8')
      expect(generated.startsWith('self.generatedAssets = true;')).toBe(true)
      const app = fixture('https://tts.oriz.in', 'https://tts.oriz.in/', generated)
      await app.activate()
      expect(app.deleted).toEqual(['oz-ai-calls'])
      expect(await app.responses.get('page-assets')!.text()).toBe('Offline page')
      expect(await app.responses.get('unrelated-history')!.text()).toBe('Keep me')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('does not create a replacement worker when generation is missing', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'tts-worker-'))
    try {
      await expect(retireAiCacheIntegration().hooks['astro:build:done']({ dir: pathToFileURL(`${dir}/`) })).rejects.toThrow()
      await expect(readFile(join(dir, 'sw.js'))).rejects.toThrow()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
  it('retires only the old provider response cache during activation, including repeat activation', async () => {
    const app = fixture('https://tts.oriz.in', 'https://tts.oriz.in/')
    expect(await app.responses.get('oz-ai-calls')!.clone().text()).toBe('Synthetic provider reply')
    expect(app.deleted).toEqual([])
    await app.activate()
    expect(app.responses.has('oz-ai-calls')).toBe(false)
    expect(await app.responses.get('page-assets')!.text()).toBe('Offline page')
    expect(await app.responses.get('unrelated-history')!.text()).toBe('Keep me')
    await app.activate()
    expect(app.deleted).toEqual(['oz-ai-calls', 'oz-ai-calls'])
  })

  it.each([
    ['https://oriz.in', 'https://oriz.in/'],
    ['https://tts.oriz.in', 'https://tts.oriz.in/tools/'],
    ['http://localhost:4525', 'http://localhost:4525/'],
  ])('preserves caches outside the standalone deployment: %s %s', async (origin, scope) => {
    const app = fixture(origin, scope)
    await app.activate()
    expect(app.deleted).toEqual([])
    expect(await app.responses.get('oz-ai-calls')!.text()).toBe('Synthetic provider reply')
  })
})
