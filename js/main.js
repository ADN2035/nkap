/* Point d'entrée : ouvre le coffre si possible, puis montre le bon écran. */

import * as vault from './data/vault.js';
import * as drive from './data/drive.js';
import { setCurrency } from './lib/format.js';
import { getLang } from './lib/i18n.js';
import { dueCharges } from './logic/budget.js';
import { postDueCharges } from './data/ledger.js';
import { nav } from './ui/nav.js';
import { showWelcome, showLock, showLost } from './ui/onboarding.js';
import { showApp } from './ui/shell.js';

// La monnaie suit l'état ouvert. Enregistré en premier : les vues formatent avec la bonne monnaie.
vault.onChange(() => {
  const s = vault.getState();
  if (s) setCurrency(s.settings.currency);
});

/** Les charges fixes passées depuis la dernière ouverture sont comptées toutes seules. */
function postCharges() {
  const s = vault.getState();
  if (s && dueCharges(s).length) vault.update((st) => postDueCharges(st));
}

async function route() {
  const s = vault.getState();
  if (!s) {
    if (await vault.isLost()) showLost();
    else if (await vault.hasLocalVault()) showLock();
    else showWelcome();
    return;
  }
  setCurrency(s.settings.currency);
  postCharges();
  showApp();
}

nav.register({ restart: route });
document.documentElement.lang = getLang();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
drive.preload();
window.addEventListener('online', () => vault.syncNow().catch(() => {}));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  postCharges();
  vault.syncNow().catch(() => {});
});

await vault.tryAutoUnlock();
route();
