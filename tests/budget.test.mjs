/* Répartition en pots, soldes, charges comptées le jour venu. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, sampleState, busyState, note, DEC_20 } from './helpers.mjs';
import { splitIncome, snapshot, sum } from '../js/logic/budget.js';
import { postDueCharges } from '../js/data/ledger.js';
import { DEFAULT_JARS } from '../js/data/model.js';

setup('fr');

test('un revenu est réparti selon les pourcentages, au centime près', () => {
  assert.deepEqual(splitIncome(3000, DEFAULT_JARS), { necessites: 1650, securite: 300, liberte: 300, education: 300, plaisir: 300, dons: 150 });
  const odd = splitIncome(1234.57, DEFAULT_JARS);
  assert.equal(Math.round(Object.values(odd).reduce((a, b) => a + b, 0) * 100), 123457);
});

test('« Reçu 300 $ pour mon matelas » va entier dans le pot Sécurité', () => {
  const s = sampleState();
  const tx = note(s, 'Reçu 300 $ pour mon matelas', '2026-12-05');
  assert.equal(tx.splitMode, 'securite');
  assert.deepEqual(tx.split, { securite: 300 });
});

test('les soldes des pots font la somme des entrées moins les dépenses', () => {
  const s = busyState();
  const snap = snapshot(s, DEC_20);
  const balances = sum(Object.values(snap.jars), (j) => j.balance);
  const income = sum(s.transactions.filter((t) => t.type === 'income'), (t) => t.amount);
  const spent = sum(s.transactions.filter((t) => t.type === 'expense'), (t) => t.amount);
  assert.equal(balances, Math.round((income - spent) * 100) / 100);
  for (const j of Object.values(snap.jars)) assert.ok(j.available <= j.balance, `${j.id} : le disponible ne dépasse jamais le solde`);
});

test('une charge fixe est comptée une seule fois par mois', () => {
  const s = busyState();
  const before = s.transactions.filter((t) => t.planned === 'rent').length;
  postDueCharges(s, new Date(2026, 11, 25));
  postDueCharges(s, new Date(2026, 11, 26));
  assert.equal(before, 1);
  assert.equal(s.transactions.filter((t) => t.planned === 'rent').length, 1);
});

test('une charge ajoutée le jour même est prise sur son pot tout de suite, une seule fois', async () => {
  const { EDITORS } = await import('../js/ui/editors.js');
  const s = { ...sampleState(), charges: [] };
  const value = { name: 'Loyer', amount: 700, day: new Date().getDate() };
  EDITORS.charges.save(s, value);
  EDITORS.charges.save(s, value, s.charges[0]);
  assert.deepEqual(s.transactions.map((t) => t.amount), [700]);
});
