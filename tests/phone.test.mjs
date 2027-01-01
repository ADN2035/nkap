/* Ce qui compte sur un téléphone : ouverture hors connexion, geste « retour », dictée, budget jamais écrasé. */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { setup } from './helpers.mjs';
import { parse, joinTranscripts } from '../js/logic/parser.js';
import { defaultState } from '../js/data/model.js';
import { backButton } from '../js/lib/back.js';

const ROOT = path.join(import.meta.dirname, '..');
const SCOPE = 'https://exemple.test/nkap/';

/* ---------- Service worker, dans un faux navigateur ---------- */

function worker(edition, stores = new Map()) {
  const net = { up: true, calls: [], missing: null };
  const abs = (r) => new URL(typeof r === 'string' ? r : r.url, SCOPE).href;
  const open = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      put: async (r, res) => void store.set(abs(r), res),
      match: async (r, { ignoreSearch } = {}) => {
        const key = ignoreSearch ? abs(r).split('?')[0] : abs(r);
        return store.get(key)?.clone();
      },
    };
  };
  const on = {};
  const self = {
    registration: { scope: SCOPE },
    location: new URL(SCOPE),
    clients: { claim: async () => {} },
    skipped: false,
    skipWaiting() { this.skipped = true; },
    addEventListener: (type, fn) => (on[type] = fn),
  };
  const context = {
    self, URL, Promise, Set, Error,
    caches: { open: async (n) => open(n), keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n) },
    fetch: async (r) => {
      const url = abs(r);
      net.calls.push(url);
      if (!net.up) throw new TypeError('Failed to fetch');
      if (net.missing && url.includes(net.missing)) return new Response('', { status: 404 });
      return new Response(`${edition} ${new URL(url).pathname}`);
    },
  };
  const code = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').replace("EDITION = 'locale'", `EDITION = '${edition}'`);
  vm.runInNewContext(code, context);
  const fire = async (type, data = {}) => {
    let result;
    on[type]({ ...data, waitUntil: (p) => (result = p), respondWith: (p) => (result = p) });
    return result;
  };
  const get = (url, mode = 'no-cors') => fire('fetch', { request: { url: abs(url), method: 'GET', mode } });
  return { self, net, stores, fire, get };
}

test('la liste du service worker contient tous les fichiers de l’application', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const files = fs.readdirSync(path.join(ROOT, 'js'), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => `./js/${f}`);
  for (const f of files) assert.ok(sw.includes(`'${f}'`), `${f} manque dans ASSETS`);
  for (const [, f] of sw.matchAll(/^ {2}'\.\/(.+)',$/gm)) assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} n’existe pas`);
});

test('hors connexion, l’application installée s’ouvre en entier sans réseau', async () => {
  const w = worker('v1');
  await w.fire('install');
  await w.fire('activate');
  w.net.up = false;
  w.net.calls.length = 0;
  assert.equal(await (await w.get('./', 'navigate')).text(), 'v1 /nkap/');
  assert.equal(await (await w.get('./js/main.js')).text(), 'v1 /nkap/js/main.js');
  assert.deepEqual(w.net.calls, [], 'aucune attente du réseau');
});

test('une mise à jour incomplète échoue, et n’est appliquée que sur demande', async () => {
  const w = worker('v2');
  w.net.missing = 'js/main.js';
  await assert.rejects(w.fire('install'));
  w.net.missing = null;
  await w.fire('install');
  assert.equal(w.self.skipped, false);
  await w.fire('message', { data: 'activate' });
  assert.equal(w.self.skipped, true);
});

test('le ménage des anciennes versions ne touche pas aux autres applications de la même adresse', async () => {
  const w = worker('v2', new Map([['nkap-v4', new Map()], ['carnet-app:/mes-notes/:abc', new Map()], ['carnet-partage', new Map()]]));
  await w.fire('install');
  await w.fire('activate');
  assert.deepEqual([...w.stores.keys()].sort(), ['carnet-app:/mes-notes/:abc', 'carnet-partage', 'nkap-v2']);
});

/* ---------- Geste « retour » ---------- */

function fakeWindow() {
  const stack = [null];
  let at = 0;
  let listener;
  const go = (n) => queueMicrotask(() => { if (at + n < 0) return (win.closed = true); at += n; listener(); });
  const win = {
    closed: false,
    addEventListener: (_, fn) => (listener = fn),
    history: {
      get state() { return stack[at]; },
      pushState: (s) => { stack.splice(++at, Infinity, s); },
      go,
    },
  };
  return win;
}
const settle = () => new Promise((r) => setTimeout(r, 5));

test('« retour » remonte d’un écran à la fois, puis ferme l’application', async () => {
  const win = fakeWindow();
  let depth = 0;
  const sync = backButton({ depth: () => depth, pop: () => depth--, win });
  depth = 1; sync(); // onglet Réglages
  depth = 2; sync(); // Charges fixes
  win.history.go(-1); await settle();
  assert.equal(depth, 1);
  win.history.go(-1); await settle();
  assert.equal(depth, 0);
  assert.equal(win.closed, false);
  win.history.go(-1); await settle();
  assert.equal(win.closed, true);
});

test('revenir par l’interface ne laisse pas de « retour » à vide', async () => {
  const win = fakeWindow();
  let depth = 0;
  const sync = backButton({ depth: () => depth, pop: () => depth--, win });
  depth = 2; sync();
  depth = 0; sync();
  depth = 1; sync(); // changement d'avis pendant le retour
  await settle();
  assert.equal(depth, 1);
  assert.equal(win.history.state.nkap, 1);
  depth = 0; sync(); await settle();
  assert.equal(win.history.state, null);
});

/* ---------- Dictée ---------- */

test('dictée : montants et mots tels qu’Android les écrit', () => {
  setup('fr', 'CAD');
  const s = defaultState({ currency: 'CAD' });
  const check = (text, amount, category) => {
    const r = parse(text, s);
    assert.equal(r.amount, amount, text);
    assert.equal(r.category, category, text);
  };
  check('12 $ 50 de café', 12.5, 'sorties');
  check('12 dollars 50 café', 12.5, 'sorties');
  check('1 500 $ 75 de loyer', 1500.75, 'logement');
  check('12,50 $ de café', 12.5, 'sorties');
  check('j’ai payé 45 $ d’essence', 45, 'transport');
  check('80 $ à l’épicerie', 80, 'courses');
  check('30 $ de bière', 30, 'sorties');
  check('100 $ 3 billets de concert', 100, 'loisirs');
});

test('dictée : un début répété par Chrome n’est pas compté deux fois', () => {
  assert.equal(joinTranscripts(['28', '28 dollars', '28 dollars Tim Hortons']), '28 dollars Tim Hortons');
  assert.equal(joinTranscripts(['28 dollars', ' chez Tim Hortons']), '28 dollars chez Tim Hortons');
  assert.equal(joinTranscripts([]), '');
});
