/* Lecture d'un relevé PDF, texte ou CSV, sur l'appareil. Le relevé d'exemple est inventé. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setup } from './helpers.mjs';
import { pdfLines, textLines } from '../js/lib/pdf.js';
import { readStatement, csvLines, analyze } from '../js/logic/statement.js';

setup('fr');
const fixture = (ext) => new URL(`./fixtures/releve-exemple.${ext}`, import.meta.url);
const today = new Date(2026, 11, 20);

const sources = {
  pdf: async () => pdfLines(readFileSync(fixture('pdf'))),
  texte: async () => textLines(readFileSync(fixture('txt'), 'utf8')),
  csv: async () => csvLines(readFileSync(fixture('csv'), 'utf8')),
};

for (const [name, load] of Object.entries(sources)) {
  test(`relevé ${name} : revenus, charges et habitudes`, async () => {
    const ops = readStatement(await load(), { today });
    assert.equal(ops.length, 64);
    const r = analyze(ops);
    assert.equal(r.months, 2);
    assert.equal(r.regularMonthly, 3000);
    const charges = r.charges.map((c) => c.name.toLowerCase());
    for (const c of ['loyer', 'netflix', 'spotify', 'audible']) assert.ok(charges.some((x) => x.includes(c)), c);
    assert.equal(r.charges.length, 9);
  });
}

test('aucun numéro ni nom de personne ne sort du relevé', async () => {
  const r = analyze(readStatement(await sources.texte(), { today }));
  const names = [...r.incomeSources.map((x) => x.name), ...r.charges.map((c) => c.name)].join(' ');
  assert.ok(!/\d{4}/.test(names), names);
  assert.ok(!/exemple/i.test(names), 'le nom de la personne qui fait le virement est masqué');
});
