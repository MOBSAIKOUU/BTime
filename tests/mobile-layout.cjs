// Optional WebKit regression check for populated mobile sessions.
// Start scripts/serve.cjs and set BTIME_PLAYWRIGHT_PATH if Playwright is not on NODE_PATH.
const assert = require('node:assert/strict');
const { webkit, devices } = require(process.env.BTIME_PLAYWRIGHT_PATH || 'playwright');
const origin = process.env.BTIME_TEST_ORIGIN || 'http://127.0.0.1:4173';

(async () => {
  const browser = await webkit.launch({ headless: true,
    ...(process.env.BTIME_BROWSER_PATH ? { executablePath: process.env.BTIME_BROWSER_PATH } : {}) });
  try {
    for (const viewport of [
      { width: 393, height: 852 }, { width: 390, height: 664 },
      { width: 320, height: 568 }, { width: 568, height: 320 }, { width: 844, height: 390 },
    ]) {
      for (const count of [0, 50]) {
        const context = await browser.newContext({ ...devices['iPhone 13'], viewport, serviceWorkers: 'block' });
        try {
          await context.addInitScript((count) => {
            const short = Array.from({ length: 20 }, (_, index) => ['R', 'U', "R'", "U'"][index % 4]).join(' ');
            const long = Array.from({ length: 100 }, (_, index) => ['Lw2', 'B2', 'U', '3Uw', "Rw'", '3Dw2'][index % 6]).join(' ');
            localStorage.setItem('bcube-timer-event', '333');
            localStorage.setItem('bcube-timer-theme', JSON.stringify('night'));
            for (const event of ['333', '222', '777']) {
              const scramble = event === '777' ? long : short;
              const key = event === '333' ? 'bcube-timer-history' : 'bcube-timer-history-' + event;
              localStorage.setItem(key, JSON.stringify(Array.from({ length: count }, (_, index) => ({
                id: String(index), baseTimeMs: (event === '777' ? 732000 : 12000) + index, result: 'ok', scramble,
              }))));
              localStorage.setItem('bcube-timer-scramble-' + event, scramble);
            }
          }, count);
          const page = await context.newPage();
          await page.goto(origin, { waitUntil: 'networkidle' });
          await page.evaluate(() => document.fonts.ready);
          let initialLayout;
          let shortScrambleFontSize;
          for (const event of ['333', '222', '777']) {
            await page.selectOption('#eventSelect', event);
            await page.waitForFunction((expectedCount) => {
              const list = document.getElementById('solveList');
              const rows = list.querySelectorAll('.solve-item').length;
              return !list.textContent.includes('Loading saved solves') &&
                (expectedCount ? rows > 0 && rows < expectedCount : rows === 0);
            }, count);
            const result = await page.evaluate(() => {
              const rect = (selector) => {
                const box = document.querySelector(selector).getBoundingClientRect();
                return { top: box.top, bottom: box.bottom, height: box.height };
              };
              const list = document.querySelector('#solveList');
              const text = document.querySelector('#scrambleText');
              return {
                viewport: innerHeight, pageHeight: document.documentElement.scrollHeight,
                timer: rect('#timerPanel'), display: rect('#timerDisplay'),
                timerState: rect('#timerState'), actions: rect('#solveActions'),
                scramble: rect('#scrambleText'), panel: rect('.scramble-panel'),
                history: rect('.history-panel'), stats: rect('.stats-panel'),
                statTops: [...document.querySelectorAll('.stat-row')].map(row => row.getBoundingClientRect().top),
                statsFit: [...document.querySelectorAll('.stat-row strong')].every(value => value.scrollWidth <= value.clientWidth),
                scrambleFontSize: parseFloat(getComputedStyle(text).fontSize),
                listHeight: list.clientHeight, listScrollHeight: list.scrollHeight,
                textHeight: text.clientHeight, textScrollHeight: text.scrollHeight,
                solves: document.querySelectorAll('.solve-item').length,
                saved: JSON.parse(localStorage.getItem(document.querySelector('#eventSelect').value === '333'
                  ? 'bcube-timer-history' : 'bcube-timer-history-' + document.querySelector('#eventSelect').value)).length,
              };
            });
            const label = `${viewport.width}x${viewport.height}, ${event}, ${count} saved solves`;
            assert.ok(count ? result.solves > 0 && result.solves < count : result.solves === 0, label);
            assert.equal(result.saved, count, `${label}: preserve stored history`);
            assert.ok(result.timer.height < result.viewport, `${label}: timer must not expand with solve count`);
            assert.ok(result.display.top >= result.timer.top && result.display.bottom <= result.timer.bottom,
              `${label}: timer digits stay inside the timer`);
            assert.ok(result.timerState.top >= result.timer.top && result.display.bottom <= result.actions.top + 1,
              `${label}: timer state, digits and actions fit without overlap`);
            assert.ok(result.scramble.bottom <= result.panel.bottom, `${label}: no clipped scramble`);
            assert.ok(result.scramble.bottom <= result.viewport, `${label}: full scramble visible without scrolling`);
            assert.ok(result.textScrollHeight <= result.textHeight + 1, `${label}: no internal scramble scrolling`);
            assert.ok(result.listHeight <= 121, `${label}: history remains bounded`);
            if (count === 50) assert.ok(result.listScrollHeight > result.listHeight, `${label}: history scrolls internally`);
            const layout = [result.panel, result.timer, result.stats, result.history];
            if (event === '333') {
              initialLayout = layout;
              shortScrambleFontSize = result.scrambleFontSize;
            } else {
              assert.deepEqual(layout, initialLayout, `${label}: switching events keeps both cards and stats in place`);
            }
            if (event === '777' && viewport.height <= 664) assert.ok(result.scrambleFontSize < shortScrambleFontSize,
              `${label}: the long scramble shrinks its own type`);
            assert.ok(result.statTops.every(top => top === result.statTops[0]), `${label}: stats fit on one row`);
            assert.ok(result.statsFit, `${label}: the full time fits in each stat`);
            assert.ok(result.pageHeight <= result.viewport + 1, `${label}: the dashboard does not scroll`);
            console.log('PASS', label, JSON.stringify({ pageHeight: result.pageHeight, timerHeight: result.timer.height }));
          }
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
