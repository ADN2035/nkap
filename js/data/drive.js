/* Google Drive : lecture et écriture du fichier du coffre (déjà chiffré).
   Scope « drive.file » : l'application ne voit que les fichiers qu'elle a créés. */

import { L } from '../lib/i18n.js';
import { GOOGLE_CLIENT_ID } from '../config.js';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FILE_NAME = 'Nkap (coffre chiffré).json';
const OLD_NAME = 'Mon Budget (coffre chiffré).json'; // nom d'avant : toujours retrouvé
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const TOKEN_KEY = 'monBudget.driveToken';

let token = null;
let expiresAt = 0;
let gisPromise = null;

export const isConfigured = () => Boolean(GOOGLE_CLIENT_ID);

function loadGis() {
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = resolve;
      s.onerror = () => {
        gisPromise = null;
        reject(new Error(L('Impossible de joindre Google.', 'Can’t reach Google.')));
      };
      document.head.append(s);
    });
  }
  return gisPromise;
}

/** À appeler tôt : la fenêtre de connexion doit s'ouvrir pendant le geste de l'utilisateur. */
export function preload() {
  if (isConfigured()) loadGis().catch(() => {});
}

function restore() {
  if (token) return;
  try {
    const t = JSON.parse(sessionStorage.getItem(TOKEN_KEY));
    if (t && t.expiresAt > Date.now()) ({ token, expiresAt } = t);
  } catch {
    /* rien à restaurer */
  }
}

export function hasToken() {
  restore();
  return Boolean(token) && Date.now() < expiresAt - 60_000;
}

/** Ouvre la connexion Google. Doit être appelé depuis un clic. */
export async function signIn() {
  if (!isConfigured()) throw new Error(L("Google Drive n'est pas configuré sur ce site.", 'Google Drive isn’t set up on this site.'));
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: SCOPE,
      callback: (r) => {
        if (r.error) {
          reject(new Error(L("Google a refusé l'accès.", 'Google denied access.')));
          return;
        }
        token = r.access_token;
        expiresAt = Date.now() + Number(r.expires_in || 3600) * 1000;
        sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ token, expiresAt }));
        resolve();
      },
      error_callback: (e) =>
        reject(new Error(e?.type === 'popup_closed' ? L('Connexion à Google annulée.', 'Google sign-in cancelled.') : L('Connexion à Google impossible.', 'Can’t sign in to Google.'))),
    });
    client.requestAccessToken({ prompt: '' });
  });
}

export function signOut() {
  if (token) window.google?.accounts?.oauth2?.revoke?.(token, () => {});
  token = null;
  expiresAt = 0;
  sessionStorage.removeItem(TOKEN_KEY);
}

function authError() {
  const e = new Error(L('Reconnexion à Google nécessaire.', 'Please reconnect to Google.'));
  e.code = 'auth';
  return e;
}

async function call(url, options = {}) {
  if (!hasToken()) throw authError();
  const res = await fetch(url, { ...options, headers: { ...options.headers, Authorization: `Bearer ${token}` } });
  if (res.status === 401) {
    signOut();
    throw authError();
  }
  if (!res.ok) throw new Error(L(`Google Drive a répondu ${res.status}.`, `Google Drive answered ${res.status}.`));
  return res;
}

export async function findVault() {
  const q = encodeURIComponent(`(name='${FILE_NAME}' or name='${OLD_NAME}') and trashed=false`);
  const res = await call(`${API}/files?q=${q}&spaces=drive&orderBy=modifiedTime desc&fields=files(id,modifiedTime)`);
  return (await res.json()).files?.[0] || null;
}

export async function getMeta(id) {
  try {
    const res = await call(`${API}/files/${encodeURIComponent(id)}?fields=id,trashed`);
    const meta = await res.json();
    return meta.trashed ? null : meta;
  } catch (e) {
    if (e.code === 'auth') throw e;
    return null; // fichier supprimé ou inaccessible
  }
}

export async function download(id) {
  const res = await call(`${API}/files/${encodeURIComponent(id)}?alt=media`);
  return res.json();
}

/** Crée le fichier (id vide) ou le remplace. Renvoie { id }. */
export async function upload(id, vaultFile) {
  const body = JSON.stringify(vaultFile);
  if (id) {
    const res = await call(`${UPLOAD}/files/${encodeURIComponent(id)}?uploadType=media&fields=id`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    return res.json();
  }
  const boundary = `mb${Math.random().toString(36).slice(2)}`;
  const meta = JSON.stringify({ name: FILE_NAME, mimeType: 'application/json' });
  const multipart =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
  const res = await call(`${UPLOAD}/files?uploadType=multipart&fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: multipart,
  });
  return res.json();
}
