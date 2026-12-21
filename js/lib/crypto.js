/* Chiffrement du coffre avec WebCrypto.

   - Une clé de données (DEK, AES-GCM 256 bits) chiffre tout l'état de l'application.
   - Au départ, le coffre n'a pas de mot de passe : la DEK, non exportable, ne vit que sur l'appareil
     (« coffre local »). Quand l'utilisateur protège son budget, une nouvelle DEK est créée puis
     enveloppée deux fois : par une clé tirée du mot de passe (PBKDF2-SHA256) et par une clé tirée
     de la clé de secours. L'une ou l'autre suffit pour ouvrir le coffre.
   - Le fichier du coffre ne contient donc que des données chiffrées et des clés enveloppées. */
import { L } from './i18n.js';

const enc = new TextEncoder();
const dec = new TextDecoder();

export const FORMAT = 'mon-budget-coffre';
const PASSWORD_ITERATIONS = 600_000;
const RECOVERY_ITERATIONS = 100_000; // la clé de secours a déjà 160 bits d'entropie
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // base32 de Crockford : pas de I, L, O, U

const random = (n) => crypto.getRandomValues(new Uint8Array(n));

export function toB64(buffer) {
  const bytes = new Uint8Array(buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

export function fromB64(str) {
  const s = atob(str);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function deriveKek(secret, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey']
  );
}

async function wrapDek(dek, kek) {
  const iv = random(12);
  const data = await crypto.subtle.wrapKey('raw', dek, kek, { name: 'AES-GCM', iv });
  return { iv: toB64(iv), data: toB64(data) };
}

function unwrapDek(wrapped, kek, extractable) {
  return crypto.subtle.unwrapKey(
    'raw',
    fromB64(wrapped.data),
    kek,
    { name: 'AES-GCM', iv: fromB64(wrapped.iv) },
    { name: 'AES-GCM' },
    extractable,
    ['encrypt', 'decrypt']
  );
}

/** Clé de secours lisible : 32 caractères en 8 groupes, ex. « K7QF-2M9X-… ». */
function newRecoveryKey() {
  let out = '';
  let value = 0;
  let bits = 0;
  for (const byte of random(20)) {
    value = ((value & 0xff) << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return out.match(/.{4}/g).join('-');
}

/** Tolère les tirets, espaces, minuscules et confusions O/0, I/L/1. */
export function normalizeRecoveryKey(input) {
  return String(input)
    .toUpperCase()
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/[^0-9A-Z]/g, '');
}

export async function encryptJSON(dek, value) {
  const iv = random(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, dek, enc.encode(JSON.stringify(value)));
  return { iv: toB64(iv), ct: toB64(ct) };
}

export async function decryptJSON(dek, data) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(data.iv) }, dek, fromB64(data.ct));
  return JSON.parse(dec.decode(pt));
}

async function passwordEntry(dek, password) {
  const salt = random(16);
  const kek = await deriveKek(password, salt, PASSWORD_ITERATIONS);
  return { salt: toB64(salt), iterations: PASSWORD_ITERATIONS, ...(await wrapDek(dek, kek)) };
}

/** Coffre local, sans mot de passe : la clé ne peut pas quitter l'appareil (non exportable). */
export async function createLocalVault(state) {
  const dek = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const file = { format: FORMAT, version: 1, updatedAt: Date.now(), keys: {}, data: await encryptJSON(dek, state) };
  return { file, dek };
}

/** Le coffre a-t-il un mot de passe et une clé de secours ? */
export const isProtected = (f) => Boolean(f?.keys?.password && f?.keys?.recovery);

/** Crée un coffre protégé. Renvoie le fichier, la DEK (exportable, en mémoire seulement) et la clé de secours. */
export async function createVault(password, state) {
  const dek = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const recoveryKey = newRecoveryKey();
  const rsalt = random(16);
  const rkek = await deriveKek(normalizeRecoveryKey(recoveryKey), rsalt, RECOVERY_ITERATIONS);
  const file = {
    format: FORMAT,
    version: 1,
    updatedAt: Date.now(),
    keys: {
      password: await passwordEntry(dek, password),
      recovery: { salt: toB64(rsalt), iterations: RECOVERY_ITERATIONS, ...(await wrapDek(dek, rkek)) },
    },
    data: await encryptJSON(dek, state),
  };
  return { file, dek, recoveryKey };
}

export async function openWithPassword(file, password, extractable = false) {
  const entry = file.keys.password;
  const kek = await deriveKek(password, fromB64(entry.salt), entry.iterations);
  try {
    return await unwrapDek(entry, kek, extractable);
  } catch {
    throw new Error(L('Mot de passe incorrect.', 'Wrong password.'));
  }
}

export async function openWithRecovery(file, recoveryKey) {
  const entry = file.keys.recovery;
  const kek = await deriveKek(normalizeRecoveryKey(recoveryKey), fromB64(entry.salt), entry.iterations);
  try {
    return await unwrapDek(entry, kek, true);
  } catch {
    throw new Error(L('Clé de secours incorrecte.', 'Wrong recovery key.'));
  }
}

/** Remplace le mot de passe (la DEK doit être exportable, donc issue de la clé de secours). */
export async function withNewPassword(file, dek, password) {
  return { ...file, keys: { ...file.keys, password: await passwordEntry(dek, password) } };
}

/** Copie non exportable de la DEK, à garder sur l'appareil : impossible d'en lire les octets. */
export async function toDeviceKey(dek) {
  const raw = await crypto.subtle.exportKey('raw', dek);
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

/** Fichier de coffre ouvrable ailleurs (sauvegarde, Drive) : il faut un mot de passe. */
export const isVaultFile = (f) => Boolean(f && f.format === FORMAT && isProtected(f) && f.data?.ct);
