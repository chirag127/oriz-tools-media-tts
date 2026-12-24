async page => {
  const base = 'http://127.0.0.1:4525';
  const context = await page.context().browser().newContext();
  const app = await context.newPage();
  const errors = [];
  app.on('pageerror', error => errors.push(error.stack || error.message));
  let pending;
  let requested;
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
    if (/oz-ai/.test(url.pathname)) {
      return route.fulfill({ contentType: 'application/javascript', body: 'export async function complete(text) { const response = await fetch("/__fixture_rewrite", { method: "POST", body: text }); return response.text(); }' });
    }
    if (url.pathname === '/__fixture_rewrite') {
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
  const resolve = async () => {
    await pending.fulfill({ contentType: 'text/plain', body: 'Rewritten A.' });
    await app.getByRole('button', { name: 'AI rewrite' }).waitFor();
  };
  try {
    await app.goto(base);
    const input = app.getByRole('textbox', { name: 'Text to speak' });
    await input.waitFor();
    const rewrite = app.getByRole('button', { name: 'AI rewrite' });
    const disclosure = app.locator('#ai-privacy');
    if (!await disclosure.isVisible() || !/sends the current text to external AI providers/.test(await disclosure.innerText())) throw new Error('AI upload disclosure missing');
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

    await start('Original A.');
    await resolve();
    if (await input.inputValue() !== 'Rewritten A.') throw new Error('Unchanged input did not accept rewrite');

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
    return { staleEdit: 'PASS', editAndRevert: 'PASS', unchangedInput: 'PASS', fileImport: 'PASS', blockedStorageMountAndSave: 'PASS', aiDisclosure: 'PASS', mobileRewriteAction: 'PASS', providerCalls };
  } finally {
    await context.close();
  }
}
