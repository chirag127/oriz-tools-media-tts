async page => {
  const base = 'http://127.0.0.1:4525';
  const context = await page.context().browser().newContext();
  const app = await context.newPage();
  const errors = [];
  app.on('pageerror', error => errors.push(error.stack || error.message));
  let pending;
  let requested;
  let messages;
  let rewriteCalls = 0;
  let nextRequest = new Promise(resolve => { requested = resolve; });
  let providerCalls = 0;
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== base) {
      providerCalls++;
      return route.abort();
    }
    // The development-only Astro toolbar accesses storage outside the app.
    // Omit that tooling module so the blocked-storage fixture tests the shipped UI.
    if (url.pathname === '/@id/astro/runtime/client/dev-toolbar/entrypoint.js') {
      return route.fulfill({ contentType: 'application/javascript', body: '' });
    }
    if (/oriz-ai/.test(url.pathname)) {
      return route.fulfill({ contentType: 'application/javascript', body: 'export function createAiClient() { return { chat({ messages }) { return { text: fetch("/__fixture_rewrite", { method: "POST", body: JSON.stringify(messages) }).then(response => { if (!response.ok) throw new Error("Fixture provider unavailable"); return response.text(); }) }; } }; }' });
    }
    if (url.pathname === '/__fixture_rewrite') {
      rewriteCalls++;
      messages = route.request().postDataJSON();
      pending = route;
      requested();
      return;
    }
    return route.continue();
  });
  const start = async text => {
    nextRequest = new Promise(resolve => { requested = resolve; });
    await app.getByRole('textbox', { name: 'Text to speak' }).fill(text);
    await app.getByRole('button', { name: 'AI rewrite' }).click();
    await Promise.race([nextRequest, new Promise((_, reject) => setTimeout(() => reject(new Error('Rewrite fixture not requested')), 5000))]);
  };
  const resolve = async (body = 'Rewritten A.', status = 200) => {
    await pending.fulfill({ contentType: 'text/plain', status, body });
    await app.getByRole('button', { name: 'AI rewrite' }).waitFor();
  };
  try {
    await app.goto(base);
    const input = app.getByRole('textbox', { name: 'Text to speak' });
    await input.waitFor();
    const rewrite = app.getByRole('button', { name: 'AI rewrite' });
    if (rewriteCalls !== 0) throw new Error('Rewrite ran without a user action');
    const disclosure = app.locator('#ai-privacy');
    if (!await disclosure.isVisible() || !/may send the current text to external AI providers/.test(await disclosure.innerText()) || !/on-device AI service/.test(await disclosure.innerText())) throw new Error('AI processing disclosure missing');
    if (await rewrite.getAttribute('aria-describedby') !== 'ai-privacy') throw new Error('AI disclosure not associated with action');
    if (await app.getByText('Nothing uploaded', { exact: false }).count() || await app.getByText('No upload', { exact: true }).count()) throw new Error('Misleading no-upload claim remains');
    await app.setViewportSize({ width: 375, height: 812 });
    const bounds = await rewrite.boundingBox();
    if (!bounds || bounds.x < 0 || bounds.x + bounds.width > 375) throw new Error('AI action is outside mobile viewport');
    await start('Original A.');
    await input.fill('Newer B.');
    await resolve();
    if (await input.inputValue() !== 'Newer B.') throw new Error('Late rewrite overwrote newer edit: ' + await input.inputValue());
    await app.getByText('Text changed while AI was rewriting.', { exact: false }).waitFor();

    await start('Original A.');
    await input.fill('Temporary B.');
    await input.fill('Original A.');
    await resolve();
    if (await input.inputValue() !== 'Original A.') throw new Error('Edit-and-revert revision was overwritten');

    await app.getByRole('combobox', { name: 'Rewrite target' }).selectOption('short and punchy');
    await start('Original A.');
    const expectedMessages = [
      { role: 'system', content: 'Rewrite the user\'s text to be more natural when read aloud by a text-to-speech voice, tuned for "short and punchy". Keep meaning. Expand abbreviations, spell out symbols, fix run-ons, add natural sentence breaks. Return ONLY the rewritten text, no preamble.' },
      { role: 'user', content: 'Original A.' },
    ];
    if (JSON.stringify(messages) !== JSON.stringify(expectedMessages)) throw new Error('Rewrite lost the target, system instruction, or input text');
    await resolve();
    if (await input.inputValue() !== 'Rewritten A.') throw new Error('Unchanged input did not accept rewrite');

    await start('Keep this text.');
    await resolve('Unavailable', 503);
    await app.getByText('AI is busy right now — core text-to-speech still works.', { exact: true }).waitFor();
    if (await input.inputValue() !== 'Keep this text.') throw new Error('Failed rewrite changed input');
    if (!await rewrite.isEnabled()) throw new Error('Failed rewrite blocked retry');

    await start('Keep empty reply out.');
    await resolve('   ');
    await app.getByText('AI is busy right now — core text-to-speech still works.', { exact: true }).waitFor();
    if (await input.inputValue() !== 'Keep empty reply out.') throw new Error('Empty rewrite changed input');

    await start('Original A.');
    await app.locator('input[type=file]').setInputFiles({ name: 'synthetic.txt', mimeType: 'text/plain', buffer: Buffer.from('Imported B.') });
    await app.waitForFunction(() => document.querySelector('textarea').value === 'Imported B.');
    await resolve();
    if (await input.inputValue() !== 'Imported B.') throw new Error('Late rewrite overwrote imported text');

    await app.addInitScript(() => Object.defineProperty(window, 'localStorage', { configurable: true, get() { const error = new Error('Fixture storage blocked'); error.name = 'SecurityError'; throw error; } }));
    await app.reload();
    await input.fill('Storage blocked, editing still works.');
    const rate = app.getByRole('slider', { name: 'Rate' });
    await rate.press('ArrowRight');
    if (await rate.getAttribute('aria-valuenow') !== '1.05') throw new Error('Blocked storage prevented setting change');
    if (await input.inputValue() !== 'Storage blocked, editing still works.') throw new Error('Blocked storage lost input');
    if (errors.length) throw new Error('Page errors: ' + errors.join('; '));
    if (providerCalls) throw new Error('Unexpected external requests: ' + providerCalls);
    return { staleEdit: 'PASS', editAndRevert: 'PASS', unchangedInput: 'PASS', nativeMessages: 'PASS', lazyRewrite: 'PASS', failedRewrite: 'PASS', emptyRewrite: 'PASS', fileImport: 'PASS', blockedStorageMountAndSave: 'PASS', aiDisclosure: 'PASS', mobileRewriteAction: 'PASS', providerCalls };
  } finally {
    await context.close();
  }
}
