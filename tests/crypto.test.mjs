/* Le coffre : chiffrement AES-GCM, mot de passe et clé de secours. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';
import { createVault, openWithPassword, openWithRecovery, decryptJSON } from '../js/lib/crypto.js';

setup('fr');
const state = { transactions: [{ amount: 28, description: 'Deliveroo' }] };

test('le coffre ne contient rien de lisible', async () => {
  const { file } = await createVault('un mot de passe de test', state);
  const raw = JSON.stringify(file);
  assert.ok(!raw.includes('Deliveroo'));
  assert.ok(!raw.includes('28'.padStart(3, ':')));
});

test('le bon mot de passe ouvre, le mauvais est refusé, la clé de secours sauve', async () => {
  const { file, recoveryKey } = await createVault('un mot de passe de test', state);
  const dek = await openWithPassword(file, 'un mot de passe de test');
  assert.deepEqual(await decryptJSON(dek, file.data), state);
  await assert.rejects(openWithPassword(file, 'pas le bon'), /Mot de passe incorrect/);
  const fromRecovery = await openWithRecovery(file, recoveryKey.toLowerCase().replace(/-/g, ' '));
  assert.deepEqual(await decryptJSON(fromRecovery, file.data), state);
});
