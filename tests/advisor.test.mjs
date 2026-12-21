/* Le copilote : verdict sur le disponible du pot, dans les deux langues. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, busyState, DEC_20 } from './helpers.mjs';
import { setLang } from '../js/lib/i18n.js';
import { defaultState } from '../js/data/model.js';
import { snapshot } from '../js/logic/budget.js';
import { parse } from '../js/logic/parser.js';
import { advise, claudePrompt } from '../js/logic/advisor.js';

setup('fr');
const s = busyState();
const snap = snapshot(s, DEC_20);
const ask = (text) => advise(s, snap, parse(text, s));

test('un 3e resto de la semaine est déconseillé', () => {
  const r = ask('Je peux m’offrir un resto à 40 $ ?');
  assert.equal(r.verdict, 'warn');
  assert.equal(r.title, 'Je te le déconseille.');
  assert.ok(r.lines.some((l) => l.includes('3e fois cette semaine')));
});

test('plus de la moitié du pot : pas cette fois, avec une alternative', () => {
  const r = ask('je peux acheter des baskets à 150 ?');
  assert.equal(r.verdict, 'no');
  assert.ok(r.suggestion);
});

test('un petit achat dans un pot bien rempli passe', () => {
  assert.equal(ask('je peux acheter un livre à 25 $ ?').verdict, 'ok');
});

test('une charge fixe est déjà prévue', () => {
  assert.equal(ask('je peux payer le loyer 700 ?').title, 'C’est déjà prévu.'.replace('’', "'"));
});

test('pots vides : le copilote demande d’abord un revenu', () => {
  const empty = defaultState({ currency: 'CAD' });
  assert.equal(advise(empty, snapshot(empty, DEC_20), parse('je peux resto 30 ?', empty)).verdict, 'unknown');
});

test('en anglais, la même voix', () => {
  setLang('en', { remember: false });
  const r = advise(s, snapshot(s, DEC_20), parse('Can I afford a $40 restaurant?', s));
  assert.equal(r.title, "I'd skip it.");
  setLang('fr', { remember: false });
});

test('le texte pour Claude ne contient ni compte, ni description, ni historique', () => {
  const req = parse('Je peux m’offrir un resto à 40 $ chez Mamie Clafoutis ?', s);
  const text = claudePrompt(s, snap, req, ask('Je peux m’offrir un resto à 40 $ ?'));
  for (const secret of ['Compte chèques', 'Deliveroo', 'Uber', 'Mamie', 'Clafoutis']) assert.ok(!text.includes(secret), secret);
});
