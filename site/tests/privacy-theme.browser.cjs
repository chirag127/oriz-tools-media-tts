async page => {
  const base = 'http://127.0.0.1:4525';
  const browser = page.context().browser();
  const errors = [];
  const prepare = async context => {
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === base ? route.continue() : route.abort();
    });
    await context.addInitScript(() => {
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => [],
          addEventListener() {},
          removeEventListener() {},
          cancel() {},
          speak() { throw new Error('Speech must not run in this fixture'); },
        },
      });
    });
  };
  const blocked = await browser.newContext({ colorScheme: 'dark', serviceWorkers: 'block' });
  let state;
  try {
    await prepare(blocked);
    await blocked.addInitScript(() => {
      window.__storageFixture = { reads: 0, writes: 0 };
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (...args) {
        window.__storageFixture.writes++;
        return setItem.apply(this, args);
      };
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          window.__storageFixture.reads++;
          throw new DOMException('Fixture storage blocked', 'SecurityError');
        },
      });
    });
    const app = await blocked.newPage();
    app.on('pageerror', error => errors.push(error.message));
    await app.goto(base);
    await app.locator('[data-oriz-header]').waitFor();
    state = await app.evaluate(() => ({
      dark: document.documentElement.classList.contains('dark'),
      scheme: document.documentElement.style.colorScheme,
      systemDark: matchMedia('(prefers-color-scheme: dark)').matches,
      ...window.__storageFixture,
    }));
    if (!state.systemDark || state.dark || state.scheme !== 'light' || !state.reads || state.writes !== 0)
      throw new Error(`Blocked-storage startup: ${JSON.stringify(state)}`);
  } finally {
    await blocked.close();
  }

  const offline = await browser.newContext();
  try {
    await prepare(offline);
    const app = await offline.newPage();
    app.on('pageerror', error => errors.push(error.message));
    await app.goto(base);
    await app.evaluate(() => navigator.serviceWorker.ready);
    await app.reload();
    await app.waitForFunction(() => !!navigator.serviceWorker.controller);
    const notice = app.getByRole('link', { name: 'Third-party notices' });
    if (await notice.getAttribute('href') !== '/third-party-notices.txt') throw new Error('Notice link missing');
    await notice.click();
    if (new URL(app.url()).pathname !== '/third-party-notices.txt') throw new Error('Online notice navigation failed');
    const onlineText = await app.locator('body').innerText();
    if (!onlineText.includes('Third-party notices') || !onlineText.includes('Copyright (c) Meta Platforms, Inc. and affiliates.'))
      throw new Error('Online notice did not return the license text');
    await app.goBack();
    await offline.setOffline(true);
    await notice.click();
    if (new URL(app.url()).pathname !== '/third-party-notices.txt') throw new Error('Offline notice navigation failed');
    const text = await app.locator('body').innerText();
    if (!text.includes('Third-party notices') || !text.includes('Copyright (c) Meta Platforms, Inc. and affiliates.'))
      throw new Error('Offline notice did not return the license text');
    if (errors.length) throw new Error(errors.join('; '));
    return { blockedStorage: 'PASS', storageReads: state.reads, startupWrites: state.writes, onlineNotice: 'PASS', offlineNotice: 'PASS' };
  } finally {
    await offline.close();
  }
}
