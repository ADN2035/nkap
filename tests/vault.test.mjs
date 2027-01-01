/* Le coffre, avec une petite IndexedDB simulée : rien de ce qui est noté ne doit se perdre. */

import test from 'node:test';
import assert from 'node:assert/strict';

const disk = new Map();
let failures = []; // erreurs à lever aux prochaines transactions
let opened = 0;

globalThis.indexedDB = {
  open() {
    opened++;
    const req = {};
    const db = {
      transaction() {
        const failure = failures.shift();
        if (failure) throw new DOMException('simulée', failure);
        const tx = {};
        setTimeout(() => tx.oncomplete(), 0);
        tx.objectStore = () => ({
          get: (k) => ({ result: disk.get(k) }),
          put: (v, k) => (disk.set(k, v), {}),
          delete: (k) => (disk.delete(k), {}),
          clear: () => (disk.clear(), {}),
        });
        return tx;
      },
    };
    setTimeout(() => { req.result = db; req.onsuccess(); }, 0);
    return req;
  },
};

globalThis.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };

// Deux exemplaires du module : deux fenêtres ouvertes sur le même budget.
const a = await import('../js/data/vault.js?fenetre=a');
const b = await import('../js/data/vault.js?fenetre=b');
const { defaultState } = await import('../js/data/model.js');
const add = (v, id) => v.update((s) => s.skipped.push({ id }));
const ids = (v) => v.getState().skipped.map((x) => x.id);

test('deux fenêtres ouvertes : ce que l’une note n’est pas écrasé par l’autre', async () => {
  await a.createLocal(defaultState({ currency: 'CAD' }));
  await b.tryAutoUnlock();
  await add(a, 'un');
  assert.equal(await b.refreshFromDevice(), 'updated');
  await add(b, 'deux');
  await a.refreshFromDevice();
  assert.deepEqual(ids(a), ['un', 'deux']);
  assert.equal(await a.refreshFromDevice(), 'same');
});

test('budget protégé dans une fenêtre : l’autre suit, puis retrouve tout par la sauvegarde', async () => {
  const key = await a.protect('motdepasse-invente', true);
  assert.equal(await b.refreshFromDevice(), 'updated');
  assert.equal(b.isProtected(), true);
  const backup = a.backupText();
  await a.wipeDevice();
  assert.equal(await b.refreshFromDevice(), 'replaced');
  assert.equal(b.getState(), null);
  b.loadBackup(backup);
  await b.recover(key, 'autre-motdepasse', true);
  assert.deepEqual(ids(b), ['un', 'deux']);
});

test('connexion coupée par Android : l’enregistrement rouvre le stockage et réussit', async () => {
  const before = opened;
  failures = ['InvalidStateError'];
  let result = 'rien';
  b.onSave((e) => (result = e));
  await add(b, 'trois');
  assert.equal(result, null);
  assert.ok(opened > before);
  await a.tryAutoUnlock();
  assert.deepEqual(ids(a), ['un', 'deux', 'trois']);
});

test('plus de place : l’échec est signalé, et la note suivante rattrape tout', async () => {
  failures = ['QuotaExceededError'];
  let result = null;
  b.onSave((e) => (result = e));
  await add(b, 'quatre');
  assert.equal(result?.name, 'QuotaExceededError');
  assert.equal(await b.refreshFromDevice(), 'same', 'la note pas encore enregistrée reste en mémoire');
  await add(b, 'cinq');
  assert.equal(result, null);
  await a.refreshFromDevice();
  assert.deepEqual(ids(a), ['un', 'deux', 'trois', 'quatre', 'cinq']);
});
