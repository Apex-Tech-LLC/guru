// Run after npm run build with D1_TEST_PORT allocated by devkit.ports.free_port().
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
(async () => {
  const port = Number(process.env.D1_TEST_PORT);
  assert(port > 0 && (port < 8000 || port > 8999), 'Allocate a temporary port before running.');
  const { preview } = await import('vite');
  const server = await preview({ configFile: false, base: '/guru/', preview: { host: '127.0.0.1', port, strictPort: true, open: false } });
  let browser;
  try {
    browser = await chromium.launch({ headless: true, channel: 'msedge' });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const raw = fs.readFileSync('tests/unit/data/fixtures/v1-small.json', 'utf8');
    await page.addInitScript(raw => {
      if (!localStorage.getItem('guru.data.v2')) localStorage.setItem('guru.data.v1', raw);
      localStorage.setItem('guru.beta', JSON.stringify({ unlocked: true, onboarded: true }));
    }, raw);
    const base = `http://127.0.0.1:${port}/guru/`;
    await page.goto(base + '#/people');
    await page.getByRole('heading', { name: 'People', exact: true }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('guru.data.v1')), raw);
    await page.getByRole('button', { name: 'Add Person', exact: true }).first().click();
    await page.locator('#p-name').fill('Rowan Made Up');
    await page.locator('#p-role').selectOption('friend');
    await page.getByRole('button', { name: 'Verify Match', exact: true }).click();
    await page.getByRole('button', { name: 'Save without a birthday', exact: true }).click();
    await page.locator('#note').waitFor();
    const contactBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('guru.data.v2')).people.find(p => p.name === 'Rowan Made Up').lastContact);
    await page.locator('#note').fill('Agreed to choose a day next week.');
    await page.getByRole('button', { name: 'Save note', exact: true }).click();
    await page.reload();
    await page.getByText('Agreed to choose a day next week.', { exact: true }).waitFor();
    const person = await page.evaluate(() => JSON.parse(localStorage.getItem('guru.data.v2')).people.find(p => p.name === 'Rowan Made Up'));
    assert.equal(person.lastContact, contactBefore); assert.equal(person.followUps.length, 0);
    await page.goto(base + '#/plan');
    await page.locator('#goal-week').fill('A made up weekly goal');
    await page.getByRole('button', { name: 'Add goal', exact: true }).click();
    await page.getByText('A made up weekly goal', { exact: true }).waitFor();
    await page.locator('#goal-week').fill('Keep this unfinished goal');
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) { if (key === 'guru.data.v2') throw new DOMException('Full', 'QuotaExceededError'); return original.call(this, key, value); };
    });
    await page.getByRole('button', { name: 'Add goal', exact: true }).click();
    await page.getByRole('alert').getByText(/cannot save because this browser is full/).waitFor();
    assert.equal(await page.locator('#goal-week').inputValue(), 'Keep this unfinished goal');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('guru.data.v2')).goals.length), 1);
    assert.equal(await page.evaluate(() => localStorage.getItem('guru.data.v1')), raw);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ workflow: 'v1 migration, add person, note, reload, goal, failed goal save', result: 'pass', originalV1Unchanged: true, failedFormRetained: true }));
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.httpServer.close(resolve));
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
