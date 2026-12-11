// Exercise a CSS-only deploy with the same build and URLs used in production.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require(process.env.BTIME_PLAYWRIGHT_PATH || 'playwright');
const { buildStaticSite } = require('../scripts/build-static-site.cjs');

const source = path.join(__dirname, '..');
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'btime-release-'));
const firstSite = path.join(fixture, 'first');
const updatedSite = path.join(fixture, 'updated');
const updatedSource = path.join(fixture, 'source');
const types = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
  '.mjs': 'application/javascript', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png',
};

async function run() {
  const firstVersion = buildStaticSite(source, firstSite);
  fs.mkdirSync(updatedSource);
  for (const file of ['assets', 'license', 'LICENSE.md', 'index.html', 'guide.html', 'manifest.webmanifest', 'robots.txt', 'sitemap.xml', 'sw.js']) {
    fs.cpSync(path.join(source, file), path.join(updatedSource, file), { recursive: true });
  }
  fs.appendFileSync(path.join(updatedSource, 'assets/css/timer-app.css'), '\n:root { --release-test: updated; }\n');
  const newVersion = buildStaticSite(updatedSource, updatedSite);
  assert.notEqual(newVersion, firstVersion);

  let servedSite = firstSite;
  const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = path.resolve(servedSite, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(servedSite + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    response.setHeader('Cache-Control', 'no-cache');
    fs.createReadStream(file).pipe(response);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch({
      ...(process.env.BTIME_BROWSER_PATH ? { executablePath: process.env.BTIME_BROWSER_PATH } : {}),
    });
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(origin);
    await page.waitForFunction(() => navigator.serviceWorker.controller &&
      document.getElementById('offlineStatus').textContent.includes('Offline ready'));
    await page.locator('#menuToggle').click();
    await page.locator('#manualTimeToggle').check();
    await page.locator('#menuToggle').click();
    const display = page.locator('#timerDisplay');
    await display.fill('12.34');
    await display.press('Enter');
    await page.waitForFunction(() => document.body.dataset.historySaving === 'false' &&
      document.getElementById('solveList').textContent.includes('12.34'));

    const oldTab = await context.newPage();
    await oldTab.goto(origin);
    await oldTab.waitForFunction(() => document.getElementById('offlineStatus').textContent.includes('Offline ready'));
    servedSite = updatedSite;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    const update = page.locator('#refreshBTime');
    await update.waitFor({ state: 'visible' });
    await page.reload();
    const stylesheet = page.locator('link[href$="/timer-app.css"]');
    assert.ok((await stylesheet.getAttribute('href')).includes(firstVersion));
    await page.locator('#menuToggle').click();
    await page.locator('#manualTimeToggle').uncheck();
    await page.locator('#inspectionToggle').check();
    await page.locator('#menuToggle').click();
    await page.locator('#timerPanel').focus();
    await page.keyboard.press('Space');
    assert.ok(await update.isDisabled(), 'Inspection prevents a release switch');
    await page.locator('#menuToggle').click();
    await page.locator('#inspectionToggle').uncheck();
    await page.locator('#manualTimeToggle').check();
    await page.locator('#menuToggle').click();

    await update.click();
    await page.waitForFunction(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--release-test').trim() === 'updated');
    assert.ok((await stylesheet.getAttribute('href')).includes(newVersion));
    await page.waitForFunction(() => document.getElementById('solveList').textContent.includes('12.34'));
    assert.ok(await page.locator('#manualTimeToggle').isChecked());

    const oldTabUpdate = oldTab.locator('#refreshBTime');
    await oldTabUpdate.waitFor({ state: 'visible' });
    assert.match(await oldTabUpdate.textContent(), /finish updating/);
    const oldCss = `/assets/releases/${firstVersion}/css/timer-app.css`;
    assert.equal(await oldTab.evaluate(async (url) => (await fetch(url)).status, oldCss), 200);
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => document.getElementById('solveList').textContent.includes('12.34'));
    assert.ok((await stylesheet.getAttribute('href')).includes(newVersion));
    const guide = await page.goto(origin + '/guide.html');
    assert.equal(guide.status(), 200);
    assert.match(await page.locator('h1').textContent(), /BTime cube timer/);
    assert.deepEqual(errors, []);
    console.log('CSS-only build, update after reconnecting, previous-tab assets, offline reload and saved history passed');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => fs.rmSync(fixture, { recursive: true, force: true }));
