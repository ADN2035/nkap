/* La question du moment : une seule, au bon moment. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, sampleState, busyState } from './helpers.mjs';
import { snapshot } from '../js/logic/budget.js';
import { nextQuestion } from '../js/logic/nudges.js';

setup('fr');

test('le jour de paie, si elle n’est pas notée', () => {
  const s = sampleState();
  s.income.fixed = 3000;
  const now = new Date(2026, 11, 1, 9);
  const q = nextQuestion(s, snapshot(s, now), now);
  assert.equal(q.title.replace(/\s/g, ' '), 'Ta paie de 3 000 $ est arrivée ?');
  assert.equal(q.primary.action, 'payday');
});

test('le soir, quand rien n’est noté aujourd’hui', () => {
  const s = busyState();
  s.accounts[0].balanceDate = '2026-12-15';
  const now = new Date(2026, 11, 16, 19);
  assert.equal(nextQuestion(s, snapshot(s, now), now).key, 'evening:2026-12-16');
});

test('une question écartée ne revient pas', () => {
  const s = busyState();
  s.accounts[0].balanceDate = '2026-12-15';
  const now = new Date(2026, 11, 16, 19);
  s.dismissed['evening:2026-12-16'] = '2026-12-16';
  assert.equal(nextQuestion(s, snapshot(s, now), now), null);
});

test('budget vide : rien d’autre que la paie', () => {
  const s = sampleState();
  const now = new Date(2026, 11, 18, 20);
  assert.equal(nextQuestion(s, snapshot(s, now), now), null);
});
