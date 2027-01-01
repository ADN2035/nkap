/* Le coffre : état déchiffré en mémoire, enregistrement chiffré sur l'appareil, synchronisation Drive.

   Sur l'appareil (IndexedDB) :
   - « vault » : le fichier chiffré (même contenu que sur Drive).
   - « deviceKey » : copie non exportable de la clé. Toujours présente pour un coffre local
     (sans mot de passe) ; pour un coffre protégé, seulement si « rester déverrouillé » est coché.
   - « driveEnabled », « driveFileId » : réglages de synchronisation. */

import { L } from '../lib/i18n.js';
import * as idb from '../lib/idb.js';
import * as C from '../lib/crypto.js';
import * as drive from './drive.js';
import { migrate } from './model.js';

let file = null; // fichier chiffré courant
let dek = null; // clé de données (en mémoire)
let state = null; // état déchiffré
let pending = null; // fichier à ouvrir (venu de Drive ou d'une sauvegarde)
let driveOn = false;
let sync = { status: 'off', lastSync: null, error: null };
let saveChain = Promise.resolve();
let pushTimer = null;
let syncing = null;
const listeners = new Set();
let onDisk = null; // empreinte (iv) du fichier tel qu'il est sur l'appareil
let onSaveError = null;
// Prévient les autres fenêtres de Nkap (onglet et application installée partagent le même budget).
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('nkap') : null;
channel?.unref?.(); // sous Node, ne retient pas le processus

export const getState = () => state;
export const getSync = () => ({ ...sync });
export const hasPending = () => Boolean(pending);
export const driveConfigured = () => drive.isConfigured();
export const isProtected = () => C.isProtected(file);

/** Un coffre est sur l'appareil, mais sans mot de passe ni clé : il ne peut plus être ouvert. */
export async function isLost() {
  const [f, key] = await Promise.all([idb.get('vault'), idb.get('deviceKey')]);
  return Boolean(f && !C.isProtected(f) && !key);
}

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of [...listeners]) {
    try {
      fn();
    } catch (e) {
      console.error(e);
    }
  }
}

/** `fn(erreur)` est appelée quand un enregistrement échoue, `fn(null)` quand il réussit. */
export const onSave = (fn) => (onSaveError = fn);

/** Demande à Android de ne pas effacer le budget quand la place manque. Sans effet si c'est déjà accordé. */
export async function keepStorage() {
  try {
    return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false;
  } catch {
    return false;
  }
}

/** Reprend le budget de l'appareil si une autre fenêtre l'a changé. Renvoie « same », « updated » ou
    « replaced » (effacé, verrouillé ou protégé autrement : il faut rouvrir). */
export async function refreshFromDevice() {
  if (!state) return 'same';
  await saveChain;
  const [f, key] = await Promise.all([idb.get('vault'), idb.get('deviceKey')]);
  if (!state) return 'same';
  if (!f) return forget();
  // Comparé à ce qu'on a écrit, pas à la mémoire : une note pas encore enregistrée ne doit pas être écartée.
  if (f.data.iv === onDisk) return 'same';
  for (const k of [dek, key].filter(Boolean)) {
    try {
      const next = migrate(await C.decryptJSON(k, f.data));
      state = next;
      file = f;
      onDisk = f.data.iv;
      dek = k;
      emit();
      return 'updated';
    } catch {
      /* clé d'avant la protection : on essaie l'autre */
    }
  }
  return forget();
}

function forget() {
  file = dek = state = null;
  return 'replaced';
}

/** `fn(résultat)` est appelée quand une autre fenêtre a changé le budget. */
export function onOtherWindow(fn) {
  channel?.addEventListener('message', () => refreshFromDevice().then(fn, () => {}));
}

function setSync(patch) {
  sync = { ...sync, ...patch };
  emit();
}

export async function hasLocalVault() {
  return Boolean(pending) || Boolean(await idb.get('vault'));
}

async function writeFile() {
  const f = file;
  await idb.set('vault', f);
  onDisk = f.data.iv;
}

async function afterOpen(remember, deviceKey) {
  pending = null;
  await writeFile();
  if (remember) await idb.set('deviceKey', deviceKey);
  else await idb.del('deviceKey');
  driveOn = Boolean(await idb.get('driveEnabled')) && drive.isConfigured();
  sync = { status: driveOn ? (drive.hasToken() ? 'idle' : 'needs-auth') : 'off', lastSync: null, error: null };
  if (driveOn && drive.hasToken()) syncNow().catch(() => {});
}

/** Ouverture automatique si l'appareil a gardé la clé. */
export async function tryAutoUnlock() {
  const [f, key] = await Promise.all([idb.get('vault'), idb.get('deviceKey')]);
  if (!f || !key) return false;
  try {
    state = migrate(await C.decryptJSON(key, f.data));
    file = f;
    dek = key;
    await afterOpen(true, key);
    return true;
  } catch (e) {
    console.warn('Ouverture automatique impossible.', e);
    return false;
  }
}

/** Crée un coffre local, sans mot de passe : on entre dans l'application tout de suite. */
export async function createLocal(initialState) {
  const r = await C.createLocalVault(initialState);
  file = r.file;
  dek = r.dek;
  state = initialState;
  await afterOpen(true, r.dek);
  emit();
}

/** Protège le budget ouvert par un mot de passe. Renvoie la clé de secours à montrer à l'utilisateur.
    Une nouvelle clé de données est créée : l'ancienne, non exportable, ne pouvait pas être enveloppée. */
export async function protect(password, remember) {
  if (!state) throw new Error(L('Aucun budget ouvert.', 'No budget is open.'));
  await saveChain;
  const r = await C.createVault(password, state);
  file = r.file;
  dek = r.dek;
  await writeFile();
  if (remember) await idb.set('deviceKey', await C.toDeviceKey(r.dek));
  else await idb.del('deviceKey');
  channel?.postMessage('saved');
  emit();
  return r.recoveryKey;
}

export async function unlock(password, remember) {
  const f = pending || (await idb.get('vault'));
  if (!f) throw new Error(L('Aucun coffre sur cet appareil.', 'No vault on this device.'));
  const key = await C.openWithPassword(f, password, false);
  state = migrate(await C.decryptJSON(key, f.data));
  file = f;
  dek = key;
  await afterOpen(remember, key);
  emit();
}

/** Mot de passe oublié : ouvre avec la clé de secours et pose un nouveau mot de passe. */
export async function recover(recoveryKey, newPassword, remember) {
  const f = pending || (await idb.get('vault'));
  if (!f) throw new Error(L('Aucun coffre sur cet appareil.', 'No vault on this device.'));
  const key = await C.openWithRecovery(f, recoveryKey);
  state = migrate(await C.decryptJSON(key, f.data));
  file = await C.withNewPassword(f, key, newPassword);
  dek = key;
  await afterOpen(remember, remember ? await C.toDeviceKey(key) : null);
  await save();
  emit();
}

/** Enregistre l'état courant, chiffré. Les enregistrements sont mis en file pour garder l'ordre. */
export function save() {
  saveChain = saveChain
    .then(async () => {
      if (!state || !dek) return;
      state.updatedAt = Date.now();
      file = { ...file, updatedAt: state.updatedAt, data: await C.encryptJSON(dek, state) };
      await writeFile();
      channel?.postMessage('saved');
      onSaveError?.(null);
      schedulePush();
    })
    .catch((e) => {
      console.error("Échec de l'enregistrement.", e);
      onSaveError?.(e);
    });
  return saveChain;
}

/** Modifie l'état puis l'enregistre. */
export function update(mutate) {
  if (!state) return Promise.resolve();
  mutate(state);
  emit();
  return save();
}

export async function lock() {
  if (!isProtected()) throw new Error(L('Protège d’abord ton budget par un mot de passe.', 'Protect your budget with a password first.'));
  await saveChain;
  await idb.del('deviceKey');
  file = dek = state = null;
  emit();
}

export async function wipeDevice() {
  await saveChain;
  drive.signOut();
  await idb.clear();
  channel?.postMessage('saved');
  file = dek = state = pending = null;
  driveOn = false;
  emit();
}

/* ---------- Sauvegardes ---------- */

export function backupText() {
  if (!isProtected()) throw new Error(L('Protège d’abord ton budget par un mot de passe.', 'Protect your budget with a password first.'));
  return JSON.stringify(file, null, 2);
}

export function loadBackup(text) {
  let f;
  try {
    f = JSON.parse(text);
  } catch {
    throw new Error(L("Ce fichier n'est pas lisible.", 'This file can’t be read.'));
  }
  if (!C.isVaultFile(f)) throw new Error(L("Ce fichier n'est pas un coffre Nkap.", 'This file isn’t an Nkap vault.'));
  pending = f;
}

/* ---------- Google Drive ---------- */

function schedulePush() {
  if (!driveOn) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => syncNow().catch(() => {}), 1500);
}

/** Active Drive pour le coffre ouvert. À appeler depuis un clic. */
export async function enableDrive() {
  if (!isProtected()) throw new Error(L('Protège d’abord ton budget par un mot de passe.', 'Protect your budget with a password first.'));
  await drive.signIn();
  await idb.set('driveEnabled', true);
  driveOn = true;
  await syncNow({ interactive: true });
}

export async function disableDrive() {
  await idb.set('driveEnabled', false);
  await idb.del('driveFileId');
  driveOn = false;
  setSync({ status: 'off', error: null });
}

/** Depuis l'accueil : récupère le coffre sur Drive, à ouvrir ensuite avec le mot de passe. */
export async function fetchFromDrive() {
  await drive.signIn();
  const remote = await drive.findVault();
  if (!remote) throw new Error(L('Aucun coffre Nkap sur ce Google Drive.', 'No Nkap vault on this Google Drive.'));
  const f = await drive.download(remote.id);
  if (!C.isVaultFile(f)) throw new Error(L('Le fichier trouvé sur Drive est illisible.', 'The file found on Drive can’t be read.'));
  pending = f;
  await idb.set('driveEnabled', true);
  await idb.set('driveFileId', remote.id);
}

export function syncNow(options) {
  if (!syncing) syncing = doSync(options).finally(() => (syncing = null));
  return syncing;
}

async function doSync({ interactive = false } = {}) {
  if (!driveOn || !state || !isProtected()) return;
  if (!navigator.onLine) return setSync({ status: 'offline' });
  if (!drive.hasToken()) {
    if (!interactive) return setSync({ status: 'needs-auth' });
    await drive.signIn();
  }
  setSync({ status: 'syncing', error: null });
  try {
    await saveChain;
    let id = await idb.get('driveFileId');
    let remote = id ? await drive.getMeta(id) : null;
    if (!remote) remote = await drive.findVault();
    if (remote) {
      const rf = await drive.download(remote.id);
      let remoteState;
      try {
        remoteState = await C.decryptJSON(dek, rf.data);
      } catch {
        throw new Error(
          L("Ce Google Drive contient déjà un autre coffre. Ouvre-le depuis l'accueil, ou supprime-le du Drive.",
            'This Google Drive already holds another vault. Open it from the welcome screen, or delete it from Drive.')
        );
      }
      if ((rf.updatedAt || 0) > (file.updatedAt || 0)) {
        state = migrate(remoteState);
        file = rf;
        await writeFile();
        emit();
      } else if ((rf.updatedAt || 0) < (file.updatedAt || 0)) {
        await drive.upload(remote.id, file);
      }
      id = remote.id;
    } else {
      id = (await drive.upload(null, file)).id;
    }
    await idb.set('driveFileId', id);
    setSync({ status: 'idle', lastSync: Date.now(), error: null });
  } catch (e) {
    setSync(e.code === 'auth' ? { status: 'needs-auth' } : { status: 'error', error: e.message });
    if (interactive) throw e;
  }
}
