/* Les montants, les dates et les pluriels suivent la langue. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';
import { setLang } from '../js/lib/i18n.js';
import { money, dayMonth, plural, dayOrdinal } from '../js/lib/format.js';
import { JARS } from '../js/data/model.js';

test('en français', () => {
  setup('fr');
  assert.equal(money(1234.5), '1\u00a0234,50\u00a0$');
  assert.equal(money(28), '28\u00a0$');
  assert.equal(dayMonth('2026-12-01'), '1er décembre');
  assert.equal(plural(0, 'jour', 'jours'), '0 jour');
  assert.equal(JARS.find((j) => j.id === 'plaisir').label, 'Plaisir');
});

test('en anglais', () => {
  setup('en');
  assert.equal(money(1234.5), '$1,234.50');
  assert.equal(dayMonth('2026-12-01'), 'December 1');
  assert.equal(plural(0, 'day', 'days'), '0 days');
  assert.equal(dayOrdinal(22), '22nd');
  assert.equal(JARS.find((j) => j.id === 'plaisir').label, 'Fun');
  setLang('fr', { remember: false });
});
