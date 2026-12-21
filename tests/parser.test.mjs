/* La saisie libre : français et anglais, quelle que soit la langue de l'interface. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, sampleState } from './helpers.mjs';
import { parse } from '../js/logic/parser.js';

setup('fr');
const s = sampleState();

const cases = [
  ['28 $ Deliveroo', 'expense', 28, 'sorties'],
  ['$28 DoorDash', 'expense', 28, 'sorties'],
  ['Je peux m’offrir un resto à 40 $ ?', 'question', 40, 'sorties'],
  ['Can I afford a $60 restaurant?', 'question', 60, 'sorties'],
  ['Reçu 1 500 $ de paie', 'income', 1500, null],
  ['Got paid $1,500', 'income', 1500, null],
  ["J'ai 1 243,50 $ sur le compte chèques", 'balance', 1243.5, null],
  ['I have $1,243 in chequing', 'balance', 1243, null],
  ['épicerie IGA 64,35', 'expense', 64.35, 'courses'],
  ['$64.35 groceries at Costco', 'expense', 64.35, 'courses'],
  ['livre Audible 20', 'expense', 20, 'education'],
  ['donated $20 to the food bank', 'expense', 20, 'dons'],
  ['payé 1,243.50 $ ikea', 'expense', 1243.5, 'shopping'],
];

for (const [text, intent, amount, category] of cases) {
  test(`« ${text} »`, () => {
    const r = parse(text, s);
    assert.equal(r.intent, intent);
    assert.equal(r.amount, amount);
    if (category) assert.equal(r.category, category);
  });
}

test('sans montant, la saisie est incomprise', () => {
  assert.equal(parse('baskets', s).intent, 'unknown');
});

test('le solde va au compte nommé', () => {
  assert.equal(parse("J'ai 900 $ sur le compte chèques", s).accountId, 'acc');
});
