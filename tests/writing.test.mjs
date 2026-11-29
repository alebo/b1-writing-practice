import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { countWords, exportAttempt, formats, formatTime, newAttempt, readAttempt, secondsLeft } from '../app/writing.js';

const sets = JSON.parse(await readFile(new URL('../content/tests/goethe-b1-writing/sets/sets.json', import.meta.url)));

test('every set follows the three adult Goethe B1 writing formats', () => {
  assert.equal(new Set(sets.map(set => set.id)).size, sets.length);
  assert.equal(formats.reduce((total, format) => total + format.minutes, 0), 60);
  for (const set of sets) {
    assert.equal(set.tasks.length, formats.length);
    set.tasks.forEach((task, index) => {
      assert.match(task.title, /\S/);
      assert.match(task.situation, /\S/);
      assert.equal(task.points.length, index === 0 ? 3 : 1);
      assert.equal(Boolean(task.quote), index === 1);
      assert.ok(Math.abs(countWords(task.example) - formats[index].words) <= 15, task.title);
    });
  }
});

test('word count recognizes German text, hyphenated words and names', () => {
  assert.equal(countWords('  E-Mail, Grüße! D’Angelo — 16 Uhr\n'), 5);
  assert.equal(countWords('  – … \n'), 0);
});

test('a countdown uses the deadline and stays at zero after expiry', () => {
  assert.equal(secondsLeft(3_600_000, 1), 3600);
  assert.equal(secondsLeft(3_600_000, 3_599_990), 1);
  assert.equal(secondsLeft(3_600_000, 3_601_000), 0);
  assert.equal(formatTime(3600), '60:00');
  assert.equal(formatTime(59), '00:59');
});

test('attempt loading handles valid state and rejects corrupt saves', () => {
  assert.deepEqual(readAttempt('invalid'), newAttempt());
  assert.deepEqual(readAttempt('{"index":4,"answers":[]}'), newAttempt());
  const attempt = { ...newAttempt(), index: 1, answers: ['', 'Mein Entwurf', ''], deadline: 17 };
  assert.deepEqual(readAttempt(JSON.stringify(attempt)), attempt);
});

test('download pairs each answer with its original task and word count', () => {
  const attempt = { ...newAttempt(), answers: ['Hallo Lena!', '   ', 'Guten Tag'] };
  const set = sets.find(item => item.id === 'everyday');
  const output = exportAttempt(set, attempt, 'exam');
  assert.match(output, /Prüfungssimulation/);
  assert.match(output, /Repair-Café[\s\S]*Antwort \(2 Wörter\)\nHallo Lena!/);
  assert.match(output, /autofreier Sonntag[\s\S]*Nicht bearbeitet/);
  assert.match(output, /Stadtbibliothek[\s\S]*Guten Tag/);
});
