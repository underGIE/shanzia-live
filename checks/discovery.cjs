const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const publicDir = path.resolve(__dirname, '../public');
const type = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};
const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(publicDir, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(publicDir + path.sep)) {
    res.writeHead(403).end();
    return;
  }
  try {
    const content = await fs.readFile(file);
    res.setHeader('Content-Type', type[path.extname(file)] || 'application/octet-stream');
    res.end(content);
  } catch {
    res.writeHead(404).end();
  }
});
async function main() {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      hasTouch: true,
      isMobile: true,
      locale: 'he-IL',
    });
    const errors = [],
      external = [];
    const host = 'http://127.0.0.1:' + server.address().port;
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (!r.url().startsWith(host)) external.push(r.url());
    });
    // Observe the final, mixed signal. All synthesis and playback still use the original Web Audio nodes.
    await page.addInitScript(() => {
      window.audioRuns = [];
      const original = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (destination, ...args) {
        if (destination === this.context.destination) {
          const ctx = this.context,
            analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          original.call(this, analyser);
          original.call(analyser, destination);
          window.audioRuns.push({ ctx, analyser });
          return destination;
        }
        return original.call(this, destination, ...args);
      };
    });
    const to = async (route) => {
      await page.goto(host + '/#' + route);
      await page.waitForFunction((route) => {
        const arg = route.split('/')[1];
        if (!arg || arg === 'all' || arg === 'saved')
          return document.querySelector('.ds-filters [aria-current]')?.getAttribute('href') === '#' + route;
        return document.querySelector('.ds-card[aria-hidden="false"]')?.dataset.id === arg;
      }, route);
    };
    const active = () => page.locator('.ds-card[aria-hidden="false"]');
    const id = () => active().getAttribute('data-id');
    await to('discover');
    assert.equal(await page.locator('.ds-card').count(), 4);
    assert.equal(await page.evaluate(() => window.audioRuns.length), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    const primary = await active().locator('.ds-stage').boundingBox();
    const nav = await page.locator('#nav').boundingBox();
    assert(primary.y + primary.height <= nav.y, 'stage link within first mobile viewport');
    if (process.env.DISCOVERY_SCREENSHOT) await page.screenshot({ path: process.env.DISCOVERY_SCREENSHOT });
    await page.locator('.ds-header [href="#intro"]').tap();
    await page.waitForURL('**/#intro');
    await page.locator('main [data-route="intro"] video').waitFor({state:'attached'});
    await to('discover');
    const first = await id();
    await active().locator('[data-play]').tap();
    await page.waitForFunction(() =>
      window.audioRuns.some(({ ctx, analyser }) => {
        const d = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(d);
        return ctx.state === 'running' && d.some((x) => Math.abs(x) > 0.001);
      }),
    );
    await page.waitForFunction(() => document.querySelectorAll('.ds-lit').length > 0);
    const input = await page.context().newCDPSession(page);
    async function swipe(x1, y1, x2, y2) {
      await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] });
      for (let n = 1; n <= 8; n++) {
        await input.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: x1 + ((x2 - x1) * n) / 8, y: y1 + ((y2 - y1) * n) / 8 }],
        });
        await new Promise((resolve) => setTimeout(resolve, 18));
      }
      await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    const art = await active().locator('.ds-art').boundingBox();
    await swipe(43, art.y + 55, 342, art.y + 55);
    await page.waitForFunction(
      (id) => document.querySelector('.ds-card[aria-hidden="false"]').dataset.id !== id,
      first,
    );
    assert.equal(await page.evaluate(() => audioRuns.every((x) => x.ctx.state === 'closed')), true);
    await page.locator('[data-rail]').focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(
      (id) => document.querySelector('.ds-card[aria-hidden="false"]').dataset.id === id,
      first,
    );
    await active().locator('[data-save]').tap();
    await page.locator('.ds-filters [href="#discover/saved"]').tap();
    await page.locator('.ds-filters [aria-current][href="#discover/saved"]').waitFor();
    assert.equal(await page.locator('.ds-card').count(), 1);
    assert.equal(await id(), first);
    await page.reload();
    await active().waitFor();
    assert.equal(await id(), first);
    await active().locator('[data-save]').tap();
    await page.locator('.ds-empty').waitFor();
    await page.locator('[data-empty]').tap();
    await active().waitFor();
    await to('discover/ember');
    assert.equal(await id(), 'ember');
    await page.waitForFunction(() => {
      const r = document.querySelector('.ds-rail').getBoundingClientRect(),
        a = document.querySelector('.ds-card[aria-hidden="false"]').getBoundingClientRect();
      return Math.abs(r.right - a.right) < 3;
    });
    await active().locator('[data-play]').tap();
    await page.waitForFunction(() => document.querySelector('.ds-playing'));
    await page.waitForFunction(
      () => document.querySelector('[data-status]').textContent.includes('הסתיימה'),
      {},
      { timeout: 13000 },
    );
    assert.equal(await page.evaluate(() => audioRuns.at(-1).ctx.state), 'closed');
    await active().locator('.ds-story summary').tap();
    await active().locator('.ds-story[open]').waitFor();
    assert(await active().locator('.ds-story a[href*="creativecommons.org"]').count());
    await page.evaluate(() => window.scrollTo(0, 0));
    await swipe(145, 490, 145, 224);
    await page.waitForFunction(() => scrollY > 15);
    await active().locator('.ds-story summary').tap();
    await page.evaluate(() => window.scrollTo(0, 0));
    await active().locator('.ds-stage').tap();
    await page.waitForURL('**/#stage/ember');
    await page.locator('.mu-room, .mu-shell, [data-route="stage"] h1').first().waitFor();
    assert((await page.locator('#main').innerText()).includes('Ember Switch'));
    await to('discover/harbour');
    await active().locator('[href="#jukebox/harbour"]').tap();
    await page.waitForURL('**/#jukebox/harbour');
    await page.waitForFunction(() =>
      document.querySelector('#main').textContent.includes('Harbour After Dark'),
    );
    await to('discover/ember');
    await active().locator('.ds-story summary').tap();
    await active().locator('[href="#cinema"]').tap();
    await page.waitForURL('**/#cinema');
    await page.waitForFunction(() => document.querySelector('#main').textContent.includes('UNESCO'));
    await to('discover/all');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await page.locator('.ds-card').count(), 12);
    for (const w of [320, 390, 1024]) {
      await page.setViewportSize({ width: w, height: 844 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    }
    await page.locator('[data-rail]').focus();
    await page.keyboard.press('End');
    assert.equal(await id(), 'last');
    await active().locator('[data-play]').click();
    await page.waitForFunction(() => document.querySelector('.ds-playing'));
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(() => audioRuns.at(-1).ctx.state === 'closed');
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    console.log(
      'Passed original audio, exact excerpt end, active instruments, real horizontal/vertical touch, stage/jukebox/cinema links, bookmarks, restoration, reduced motion, widths 320–1024 and silent background/exit.',
    );
  } finally {
    await browser.close();
  }
}
main()
  .then(() => server.close())
  .catch((error) => {
    console.error(error);
    server.close();
    process.exitCode = 1;
  });
