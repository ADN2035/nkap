/* Réglages : pots et monnaie, budget, relevé, comptes, synchronisation, copilote, sécurité. */

import { L, LANGS, getLang, setLang } from '../lib/i18n.js';
import { h, icon, toast, confirmSheet, openSheet } from '../lib/dom.js';
import { money, money0, plural, todayISO, currencySymbol, dayMonth } from '../lib/format.js';
import * as vault from '../data/vault.js';
import { JARS, CURRENCIES } from '../data/model.js';
import { monthlyCharges, monthlyReserves } from '../logic/budget.js';
import { APP_VERSION } from '../config.js';
import { pageHeader, sectionLabel, subView } from './common.js';
import { listEditor, incomeEditor } from './editors.js';
import { openJarSheet, currencyPicker, changeCurrency } from './jars.js';
import { protectSheet, requireProtection } from './onboarding.js';
import { startImport } from './importer.js';
import { nav } from './nav.js';

function row({ title, value, sub, onclick, chevron = true, destructive = false, control }) {
  const tag = onclick ? 'button' : 'div';
  return h(tag, { class: `row${destructive ? ' is-destructive' : ''}`, type: onclick ? 'button' : null, onclick },
    h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: title }), sub && h('span', { class: 'row-sub', text: sub })),
    value !== undefined && h('span', { class: 'row-value', text: value }),
    control,
    onclick && chevron && icon('chevronRight', 'icon chevron'));
}

function group(label, rows, footnote) {
  return h('section', { class: 'settings-group' },
    label && sectionLabel(label),
    h('div', { class: 'group' }, rows.filter(Boolean)),
    footnote && h('p', { class: 'group-foot', text: footnote }));
}

export function settingsView() {
  const s = vault.getState();
  const sync = vault.getSync();
  const protectedVault = vault.isProtected();
  const currency = CURRENCIES.find((c) => c.code === s.settings.currency);

  const advice = h('input', { type: 'checkbox', class: 'switch', checked: Boolean(s.settings.claudeAdvice), 'aria-label': L('Avis de Claude', 'Claude’s opinion') });
  advice.addEventListener('change', () => vault.update((st) => { st.settings.claudeAdvice = advice.checked; }));

  return h('div', { class: 'view' },
    pageHeader(L('Réglages', 'Settings')),

    group(L('Mes pots', 'My jars'), [
      row({ title: L('Répartition', 'Split'), value: JARS.map((j) => s.settings.jars[j.id] || 0).join(' · '), onclick: openJarSheet }),
      row({ title: L('Monnaie', 'Currency'), value: `${currency?.label || s.settings.currency} (${currencySymbol(s.settings.currency)})`, onclick: () => currencyPicker(s.settings.currency, changeCurrency) }),
      row({ title: L('Langue', 'Language'), value: LANGS.find((l) => l.code === getLang()).label, onclick: languagePicker }),
    ]),

    group(L('Mon budget', 'My budget'), [
      row({ title: L('Revenu régulier', 'Regular income'), value: s.income.fixed ? money(s.income.fixed) : L('Facultatif', 'Optional'), onclick: () => nav.push(subView(L('Revenu régulier', 'Regular income'), null, incomeEditor)) }),
      row({ title: L('Charges fixes', 'Fixed charges'), value: s.charges.length ? L(`${plural(s.charges.length, 'ligne', 'lignes')} · ${money0(monthlyCharges(s))}`, `${plural(s.charges.length, 'item', 'items')} · ${money0(monthlyCharges(s))}`) : L('Aucune', 'None'), onclick: () => nav.push(subView(L('Charges fixes', 'Fixed charges'), L('Ce qui part chaque mois. Je les prends sur leur pot le jour où elles passent.', 'What goes out every month. I take them from their jar on the day they go out.'), () => listEditor('charges'))) }),
      row({ title: L('Dépenses annuelles', 'Yearly expenses'), value: s.annual.length ? L(`${money0(monthlyReserves(s))} / mois`, `${money0(monthlyReserves(s))} / month`) : L('Aucune', 'None'), onclick: () => nav.push(subView(L('Dépenses annuelles', 'Yearly expenses'), L('Noël, vacances, impôts… Un douzième est mis de côté chaque mois dans le pot choisi.', 'Christmas, vacation, taxes… One twelfth is set aside every month in the chosen jar.'), () => listEditor('annual'))) }),
      row({ title: L('Mes comptes', 'My accounts'), value: s.accounts.length ? plural(s.accounts.length, L('compte', 'account'), L('comptes', 'accounts')) : L('Aucun', 'None'), onclick: () => nav.push(subView(L('Comptes', 'Accounts'), L(`Pour recaler un solde, dis-le simplement : « J’ai ${money(1243)} sur le compte chèques ».`, `To correct a balance, just say it: “I have ${money(1243)} in chequing”.`), () => listEditor('accounts'))) }),
    ]),

    group(L('Relevé bancaire', 'Bank statement'), [
      row({ title: L('Importer un relevé', 'Import a statement'), sub: s.profile ? L(`Dernier import le ${dayMonth(new Date(s.profile.importedAt))}`, `Last import on ${dayMonth(new Date(s.profile.importedAt))}`) : L('PDF ou CSV de ta banque', 'PDF or CSV from your bank'), onclick: startImport }),
    ], L('Lu sur cet appareil, jamais envoyé, jamais conservé. Seuls quelques totaux sont gardés, chiffrés.', 'Read on this device, never sent, never kept. Only a few totals are kept, encrypted.')),

    group(L('Synchronisation', 'Sync'), [driveRow(sync)], vault.driveConfigured()
      ? L('Le fichier sur Drive est chiffré : Google ne peut pas le lire.', 'The file on Drive is encrypted: Google can’t read it.')
      : L('Google Drive n’est pas encore configuré sur ce site. Tes données restent sur cet appareil.', 'Google Drive isn’t set up on this site yet. Your data stays on this device.')),

    group(L('Copilote', 'Copilot'), [
      row({ title: L('Avis de Claude', 'Claude’s opinion'), sub: L('Avec ton abonnement, sans coût en plus', 'With your own subscription, at no extra cost'), control: advice }),
    ], L('Ajoute un bouton qui prépare un résumé chiffré, sans données personnelles, à coller toi-même dans Claude. Rien n’est envoyé sans toi.', 'Adds a button that prepares a summary of numbers, with no personal data, for you to paste into Claude yourself. Nothing is sent without you.')),

    group(L('Données et sécurité', 'Data and security'), [
      !protectedVault && row({ title: L('Protéger mon budget', 'Protect my budget'), sub: L('Mot de passe et clé de secours', 'Password and recovery key'), onclick: () => protectSheet() }),
      row({ title: L('Exporter une sauvegarde chiffrée', 'Export an encrypted backup'), onclick: () => requireProtection(L('Une sauvegarde doit pouvoir s’ouvrir sur un autre appareil : il lui faut un mot de passe.', 'A backup must open on another device: it needs a password.'), exportBackup), chevron: false }),
      protectedVault && row({ title: L('Verrouiller maintenant', 'Lock now'), onclick: lockNow, chevron: false }),
      row({ title: L('Effacer cet appareil', 'Erase this device'), onclick: wipe, chevron: false, destructive: true }),
    ], protectedVault
      ? L('Chiffrement AES-256 sur ton appareil. Jamais de numéro de compte.', 'AES-256 encryption on your device. Never an account number.')
      : L('Ton budget est chiffré avec une clé propre à cet appareil. Sans mot de passe, il serait perdu si les données du navigateur étaient effacées.', 'Your budget is encrypted with a key unique to this device. Without a password, it would be lost if the browser data were erased.')),

    h('p', { class: 'version', text: `Nkap ${APP_VERSION}` }));
}

/** Français ou anglais : chaque langue est écrite dans sa propre langue. */
function languagePicker() {
  openSheet((close) =>
    h('div', { class: 'sheet-body' },
      h('h2', { class: 'sheet-title', text: L('Langue', 'Language') }),
      h('div', { class: 'group' },
        LANGS.map((l) =>
          h('button', {
            class: 'row',
            type: 'button',
            lang: l.code,
            onclick: () => {
              close();
              if (l.code === getLang()) return;
              setLang(l.code);
              nav.restart(); // la barre d'onglets et l'écran courant sont redessinés dans la nouvelle langue
              nav.go('settings');
            },
          },
          h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: l.label })),
          l.code === getLang() && icon('check', 'icon row-check')))),
      h('button', { class: 'btn btn-plain', type: 'button', onclick: close }, L('Annuler', 'Cancel'))));
}

function driveRow(sync) {
  if (!vault.driveConfigured()) return row({ title: 'Google Drive', value: L('Non disponible', 'Not available') });
  const labels = {
    off: L('Désactivé', 'Off'),
    idle: sync.lastSync ? L('À jour', 'Up to date') : L('Activé', 'On'),
    syncing: L('Synchronisation…', 'Syncing…'),
    'needs-auth': L('À reconnecter', 'Reconnect'),
    offline: L('Hors ligne', 'Offline'),
    error: L('Erreur', 'Error'),
  };
  return row({
    title: 'Google Drive',
    value: labels[sync.status] || '',
    sub: sync.status === 'error' ? sync.error : null,
    onclick: () => driveSheet(sync),
  });
}

function driveSheet(sync) {
  openSheet((close) => {
    const run = (fn) => async () => {
      close();
      try {
        await fn();
        toast(L('Google Drive est à jour.', 'Google Drive is up to date.'));
      } catch (e) {
        toast(e.message);
      }
    };
    const on = sync.status !== 'off';
    return h('div', { class: 'sheet-body' },
      h('h2', { class: 'sheet-title', text: 'Google Drive' }),
      h('p', { class: 'sheet-text', text: on
        ? L('Ton coffre chiffré est enregistré dans ton Drive. Ouvre Nkap sur un autre appareil, touche « J’ai déjà un budget », puis « Depuis Google Drive ».', 'Your encrypted vault is saved in your Drive. Open Nkap on another device and choose “I already have a budget”, then “From Google Drive”.')
        : L('Enregistre ton coffre chiffré dans ton Google Drive pour retrouver ton budget sur ton téléphone et ton ordinateur.', 'Save your encrypted vault in your Google Drive to find your budget on your phone and your computer.') }),
      h('div', { class: 'stack' },
        on
          ? h('button', { class: 'btn btn-primary', type: 'button', onclick: run(() => vault.syncNow({ interactive: true })) }, L('Synchroniser maintenant', 'Sync now'))
          : h('button', { class: 'btn btn-primary', type: 'button', onclick: () => { close(); requireProtection(L('Sur Drive, ton budget doit pouvoir s’ouvrir sur tes autres appareils : il lui faut un mot de passe.', 'On Drive, your budget must open on your other devices: it needs a password.'), () => vault.enableDrive().then(() => toast(L('Google Drive est à jour.', 'Google Drive is up to date.')), (e) => toast(e.message))); } }, L('Activer Google Drive', 'Turn on Google Drive')),
        on && h('button', { class: 'btn btn-destructive-plain', type: 'button', onclick: () => { close(); vault.disableDrive(); } }, L('Désactiver sur cet appareil', 'Turn off on this device')),
        h('button', { class: 'btn btn-plain', type: 'button', onclick: close }, L('Fermer', 'Close'))));
  });
}

function exportBackup() {
  const blob = new Blob([vault.backupText()], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `nkap-${todayISO()}.coffre.json` });
  a.click();
  URL.revokeObjectURL(a.href);
  toast(L('Sauvegarde chiffrée enregistrée.', 'Encrypted backup saved.'));
}

async function lockNow() {
  await vault.lock();
  nav.restart();
}

async function wipe() {
  const s = vault.getState();
  const drive = vault.getSync().status !== 'off';
  const ok = await confirmSheet({
    title: L('Effacer cet appareil ?', 'Erase this device?'),
    message: drive
      ? L('Les données de cet appareil seront supprimées. Ton coffre reste sur Google Drive.', 'This device’s data will be deleted. Your vault stays on Google Drive.')
      : L(`Toutes tes données (${plural(s.transactions.length, 'opération', 'opérations')}) seront supprimées définitivement de cet appareil. Exporte une sauvegarde avant si besoin.`, `All your data (${plural(s.transactions.length, 'transaction', 'transactions')}) will be permanently deleted from this device. Export a backup first if needed.`),
    confirmLabel: L('Effacer', 'Erase'),
    destructive: true,
  });
  if (!ok) return;
  await vault.wipeDevice();
  nav.restart();
}
