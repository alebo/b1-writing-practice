import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const build = spawnSync(process.execPath, ['scripts/build.mjs'], { stdio: 'inherit' });
if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);

const contentTypes = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  svg: 'image/svg+xml',
};
const server = createServer(async (request, response) => {
  const path = request.url === '/b1-writing-practice/' ? '/b1-writing-practice/index.html' : request.url;
  const match = /^\/b1-writing-practice\/(\w[\w.-]*\.(html|css|js|json|svg))$/.exec(path);
  try {
    if (!match) throw new Error('Unknown resource');
    const data = await readFile(new URL(`../dist/${match[1]}`, import.meta.url));
    response.writeHead(200, { 'Content-Type': contentTypes[match[2]] }).end(data);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolve);
});

let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const url = `http://127.0.0.1:${server.address().port}/b1-writing-practice/`;
  const text = page.getByRole('textbox', { name: 'Dein Text' });
  const exam = page.getByRole('button', { name: 'Prüfungssimulation', exact: true });
  const practice = page.getByRole('button', { name: 'Freies Üben', exact: true });
  const review = page.getByRole('region', { name: 'Text überprüfen' });
  await page.goto(url);
  const setPicker = page.getByLabel('Übungssatz');
  const startSimulation = page.getByRole('button', { name: 'Simulation starten' });
  await startSimulation.waitFor();
  assert.equal(await setPicker.inputValue(), 'simulation-1');
  assert.deepEqual(
    (await setPicker.locator('option').allTextContents()).slice(0, 5),
    ['Simulation 1', 'Simulation 2', 'Simulation 3', 'Simulation 4', 'Simulation 5'],
  );
  await setPicker.selectOption('simulation-5');
  await startSimulation.click();
  await page.getByRole('heading', { name: 'Eine Freundin um Hilfe bitten' }).waitFor();
  await page.getByRole('button', { name: /Aufgabe 3 Formelle E-Mail/ }).click();
  await page.getByRole('heading', { name: 'Sich bedanken und um Rücksendung bitten' }).waitFor();
  await practice.click();
  await setPicker.selectOption('everyday');
  await page.getByRole('heading', { name: 'Ein Nachmittag im Repair-Café' }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await text.fill('Hallo Lena!');
  assert.equal(await page.locator('#word-count').textContent(), '2 Wörter');
  await page.getByRole('button', { name: /Aufgabe 2 Diskussionsbeitrag/ }).click();
  await text.fill('Ich stimme teilweise zu.');
  await page.getByText('Mustertext ansehen').click();
  assert.ok(await page.locator('#example').isVisible());
  await page.reload();
  await text.waitFor();
  assert.equal(await text.inputValue(), 'Ich stimme teilweise zu.');
  await page.getByLabel('Übungssatz').selectOption('work-learning');
  assert.equal(await text.inputValue(), '');
  await page.getByLabel('Übungssatz').selectOption('everyday');
  assert.equal(await text.inputValue(), 'Ich stimme teilweise zu.');

  await exam.click();
  assert.equal(await text.isVisible(), false);
  await page.getByRole('button', { name: 'Simulation starten' }).click();
  assert.equal(await review.isVisible(), false);
  assert.equal(await text.inputValue(), '');
  await text.fill('Ein unabhängiger Entwurf.');
  await page.reload();
  await text.waitFor();
  assert.equal(await text.inputValue(), 'Ein unabhängiger Entwurf.');
  assert.match(await page.getByRole('timer').textContent(), /^(60:00|59:\d\d)$/);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Abgeben' }).click();
  await review.waitFor();
  assert.equal(await text.getAttribute('readonly'), '');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Texte herunterladen' }).click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), 'b1-everyday-exam.txt');
  const report = await readFile(await download.path(), 'utf8');
  assert.match(report, /Ein unabhängiger Entwurf/);
  assert.doesNotMatch(report, /Hallo Lena!/);
  await practice.click();
  assert.equal(await text.inputValue(), 'Ich stimme teilweise zu.');

  await page.evaluate(() => {
    const key = 'b1-writing-studio:v1:exam:everyday';
    const saved = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ ...saved, finished: false, deadline: Date.now() - 1000 }));
    localStorage.setItem('b1-writing-studio:v1:selection', JSON.stringify({ mode: 'exam', set: 'everyday' }));
  });
  await page.reload();
  await page.getByText('Simulation beendet', { exact: true }).waitFor();
  assert.equal(await text.getAttribute('readonly'), '');
  assert.deepEqual(errors, []);
  console.log('Browser checks passed: project URL, mobile layout, drafts, exam timer, review and download.');
} finally {
  await browser?.close();
  server.close();
}
