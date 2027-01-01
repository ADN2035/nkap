/* Point d'entrée : ouvre le coffre si possible, puis montre le bon écran. */

import * as vault from './data/vault.js';
import * as drive from './data/drive.js';
import { setCurrency } from './lib/format.js';
import { L, getLang } from './lib/i18n.js';
import { toast } from './lib/dom.js';
import { dueCharges } from './logic/budget.js';
import { postDueCharges } from './data/ledger.js';
import { nav } from './ui/nav.js';
import { showWelcome, showLock, showLost, showUnreadable } from './ui/onboarding.js';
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
  vault.keepStorage(); // redemandé à chaque ouverture : Android l'accorde surtout une fois l'appli installée
  postCharges();
  showApp();
}

nav.register({ restart: route });
document.documentElement.lang = getLang();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    // Une nouvelle version téléchargée prend la place de l'ancienne quand on ne regarde pas.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') reg.waiting?.postMessage('activate');
      else reg.update().catch(() => {});
    });
  }).catch(() => {});
}
vault.onSave((error) => {
  if (error) toast(L('Pas enregistré. Libère de la place sur l’appareil, puis note-le à nouveau.', 'Not saved. Free up some space on the device, then note it again.'));
});
vault.onOtherWindow((result) => {
  if (result === 'replaced') route();
});
drive.preload();
window.addEventListener('online', () => vault.syncNow().catch(() => {}));
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return;
  // D'abord reprendre ce qu'une autre fenêtre a noté, sinon on l'écraserait.
  if ((await vault.refreshFromDevice().catch(() => 'same')) === 'replaced') return route();
  postCharges();
  vault.syncNow().catch(() => {});
});

try {
  await vault.tryAutoUnlock();
  await route();
} catch (e) {
  console.error(e);
  showUnreadable();
}
