/* Accueil (2 touches pour entrer : « Commencer », puis « C'est parti » sur l'écran des pots),
   protection par mot de passe (plus tard, en feuille), déverrouillage et récupération. */

import { L, setLang, isEnglish } from '../lib/i18n.js';
import { h, mount, logo, icon, busy, toast, openSheet, saveFile } from '../lib/dom.js';
import { setCurrency } from '../lib/format.js';
import * as vault from '../data/vault.js';
import { defaultState, detectCurrency, DEFAULT_JARS } from '../data/model.js';
import { pctTotal } from '../logic/budget.js';
import { jarEditor, currencyLine } from './jars.js';
import { nav } from './nav.js';

function screen(...children) {
  return h('div', { class: 'screen' }, ...children);
}

function passwordField(id, label, autocomplete) {
  const input = h('input', { id, class: 'input', type: 'password', autocomplete, required: true, minlength: '8' });
  return { input, el: h('div', { class: 'field' }, h('label', { class: 'field-label', for: id, text: label }), input) };
}

function rememberToggle(checked = true) {
  const input = h('input', { type: 'checkbox', class: 'switch', id: 'remember', checked });
  return {
    input,
    el: h('label', { class: 'toggle-row', for: 'remember' },
      h('span', { class: 'toggle-text' },
        h('span', { text: L('Rester déverrouillé sur cet appareil', 'Stay unlocked on this device') }),
        h('span', { class: 'toggle-sub', text: L('Plus besoin du mot de passe à chaque ouverture.', 'No need for the password every time you open it.') })),
      input),
  };
}

// Champ caché pour que les gestionnaires de mots de passe rangent bien l'identifiant.
const usernameHint = () =>
  h('input', { type: 'text', name: 'username', autocomplete: 'username', value: 'Nkap', hidden: true, 'aria-hidden': 'true', tabindex: '-1' });

/* ---------- Accueil ---------- */

export function showWelcome() {
  mount(screen(
    h('div', { class: 'welcome' },
      h('div', { class: 'brand-mark' }, logo()),
      h('h1', { class: 'display', text: 'Nkap' }),
      h('p', { class: 'lead', text: L('Savoir, avant de dépenser.', 'Know before you spend.') })),
    h('div', { class: 'screen-footer' },
      h('button', { class: 'btn btn-primary', type: 'button', onclick: showJars }, L('Commencer', 'Get started')),
      h('button', { class: 'btn btn-plain', type: 'button', onclick: openExisting }, L('J’ai déjà un budget', 'I already have a budget')),
      h('p', { class: 'fine', text: L('Tes chiffres restent chiffrés sur ton appareil. Personne d’autre ne peut les lire.', 'Your numbers stay encrypted on your device. No one else can read them.') }),
      // L'autre langue, écrite dans sa propre langue.
      h('button', { class: 'lang-switch', type: 'button', lang: isEnglish() ? 'fr' : 'en', onclick: () => { setLang(isEnglish() ? 'fr' : 'en'); showWelcome(); } },
        isEnglish() ? 'Français' : 'English'))));
}

function openExisting() {
  // Pas de filtre « accept » : Android griserait une sauvegarde passée par Drive ou un courriel. loadBackup() vérifie.
  const fileInput = h('input', { type: 'file', hidden: true });
  openSheet((close) => {
    const error = h('p', { class: 'form-error', role: 'alert' });
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      try {
        vault.loadBackup(await f.text());
        close();
        showLock();
      } catch (e) {
        error.textContent = e.message;
      }
    });
    return h('div', { class: 'sheet-body' },
      h('h2', { class: 'sheet-title', text: L('Retrouver ton budget', 'Find your budget') }),
      h('div', { class: 'stack' },
        vault.driveConfigured() &&
          h('button', {
            class: 'btn btn-primary',
            type: 'button',
            onclick: async (e) => {
              const restore = busy(e.currentTarget, L('Connexion à Google…', 'Connecting to Google…'));
              try {
                await vault.fetchFromDrive();
                close();
                showLock();
              } catch (err) {
                restore();
                error.textContent = err.message;
              }
            },
          }, L('Depuis Google Drive', 'From Google Drive')),
        h('button', { class: 'btn btn-tinted', type: 'button', onclick: () => fileInput.click() }, L('Ouvrir une sauvegarde', 'Open a backup')),
        fileInput,
        error,
        h('button', { class: 'btn btn-plain', type: 'button', onclick: close }, L('Annuler', 'Cancel'))));
  });
}

/* ---------- Les pots : le seul écran avant d'entrer ---------- */

function showJars() {
  const pcts = { ...DEFAULT_JARS };
  let currency = detectCurrency();
  setCurrency(currency);
  const go = h('button', { class: 'btn btn-primary', type: 'button' }, L('C’est parti', 'Let’s go'));
  const sync = () => (go.disabled = pctTotal(pcts) !== 100);

  go.addEventListener('click', async () => {
    const restore = busy(go, L('Je prépare tes pots…', 'Setting up your jars…'));
    try {
      await vault.createLocal(defaultState({ jars: pcts, currency }));
      nav.restart();
    } catch (err) {
      restore();
      toast(err.message);
    }
  });

  mount(screen(
    h('button', { class: 'back', type: 'button', onclick: showWelcome }, icon('chevronLeft'), L('Retour', 'Back')),
    h('div', { class: 'screen-head' },
      h('h1', { class: 'title1', text: L('Tes 6 pots', 'Your 6 jars') }),
      h('p', { class: 'lead-sm', text: L('Chaque dollar qui entre est réparti tout de suite. Voici une répartition éprouvée : garde-la, ou ajuste-la.', 'Every dollar that comes in is split right away. Here is a proven split: keep it, or adjust it.') })),
    jarEditor(pcts, { onChange: sync }),
    h('div', { class: 'screen-footer' },
      currencyLine(currency, (code) => { currency = code; setCurrency(code); }),
      go)));
  sync();
}

/* ---------- Protéger son budget (mot de passe + clé de secours) ---------- */

/** Feuille en deux temps. `reason` explique pourquoi on la demande ; `onDone` suit la protection. */
export function protectSheet({ reason, onDone } = {}) {
  let showingKey = false; // la clé de secours n'est montrée qu'une fois : un « retour » ne doit pas la faire disparaître
  openSheet((close) => {
    const body = h('div', { class: 'sheet-body' });
    const pw = passwordField('pw', L('Mot de passe', 'Password'), 'new-password');
    const pw2 = passwordField('pw2', L('Confirmation', 'Confirm'), 'new-password');
    const remember = rememberToggle(true);
    const error = h('p', { class: 'form-error', role: 'alert' });
    const submit = h('button', { class: 'btn btn-primary', type: 'submit' }, L('Protéger mon budget', 'Protect my budget'));

    const form = h('form', {
      class: 'stack-lg',
      novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        if (pw.input.value.length < 8) return void (error.textContent = L('Au moins 8 caractères.', 'At least 8 characters.'));
        if (pw.input.value !== pw2.input.value) return void (error.textContent = L('Les deux mots de passe ne correspondent pas.', 'The two passwords don’t match.'));
        error.textContent = '';
        const restore = busy(submit, L('Chiffrement…', 'Encrypting…'));
        try {
          const key = await vault.protect(pw.input.value, remember.input.checked);
          showingKey = true;
          body.replaceChildren(...recoveryStep(key, () => { close(); onDone?.(); }));
        } catch (err) {
          restore();
          error.textContent = err.message;
        }
      },
    }, usernameHint(), pw.el, pw2.el, remember.el, error, submit,
    h('button', { class: 'btn btn-plain', type: 'button', onclick: close }, L('Plus tard', 'Later')));

    body.append(
      h('div', { class: 'sheet-icon' }, icon('lock')),
      h('h2', { class: 'sheet-title', text: L('Protège ton budget', 'Protect your budget') }),
      h('p', { class: 'sheet-text', text: reason || L('Un mot de passe chiffre ton budget, et une clé de secours te sauve si tu l’oublies. Indispensable pour Google Drive, les sauvegardes et l’import de relevés.', 'A password encrypts your budget, and a recovery key saves you if you forget it. Required for Google Drive, backups and statement imports.') }),
      form);
    requestAnimationFrame(() => pw.input.focus());
    return body;
  }, { locked: () => showingKey });
}

function recoveryStep(key, done) {
  const confirm = h('input', { type: 'checkbox', class: 'checkbox', id: 'kept' });
  const next = h('button', { class: 'btn btn-primary', type: 'button', disabled: true, onclick: done }, L('Terminé', 'Done'));
  confirm.addEventListener('change', () => (next.disabled = !confirm.checked));
  const download = () => {
    const blob = new Blob([L(`Nkap — clé de secours\n\n${key}\n\nGarde-la en lieu sûr. Elle permet d'ouvrir ton budget si tu oublies ton mot de passe.\n`, `Nkap — recovery key\n\n${key}\n\nKeep it somewhere safe. It opens your budget if you forget your password.\n`)], { type: 'text/plain' });
    saveFile(blob, L('nkap-cle-de-secours.txt', 'nkap-recovery-key.txt'));
  };
  return [
    h('h2', { class: 'sheet-title', text: L('Ta clé de secours', 'Your recovery key') }),
    h('p', { class: 'sheet-text', text: L('Si tu oublies ton mot de passe, c’est le seul moyen de retrouver tes données. Personne ne pourra t’aider sans elle : c’est le prix d’une vraie confidentialité.', 'If you forget your password, this is the only way to get your data back. No one can help you without it: that’s the price of real privacy.') }),
    h('p', { class: 'recovery-key', text: key }),
    h('div', { class: 'row-buttons' },
      h('button', { class: 'btn btn-tinted', type: 'button', onclick: () => navigator.clipboard.writeText(key).then(() => toast(L('Clé copiée.', 'Key copied.')), () => toast(L('Copie impossible : recopie-la à la main.', 'Can’t copy: write it down by hand.'))) }, L('Copier', 'Copy')),
      h('button', { class: 'btn btn-tinted', type: 'button', onclick: download }, L('Enregistrer', 'Save'))),
    h('p', { class: 'fine', text: L('Range-la dans ton gestionnaire de mots de passe, ou imprime-la.', 'Keep it in your password manager, or print it.') }),
    h('label', { class: 'check-row', for: 'kept' }, confirm, h('span', { text: L('Je l’ai rangée en lieu sûr', 'I’ve put it somewhere safe') })),
    next,
  ];
}

/** Lance `then` tout de suite si le budget est protégé, sinon après la protection. */
export function requireProtection(reason, then) {
  if (vault.isProtected()) return then();
  protectSheet({ reason, onDone: then });
}

/* ---------- Budget perdu : coffre local dont la clé a disparu ---------- */

/** Le stockage de l'appareil ne répond pas : le budget est peut-être intact, on ne propose donc rien qui l'efface. */
export function showUnreadable() {
  mount(screen(
    h('div', { class: 'screen-head center' },
      h('div', { class: 'brand-mark small' }, logo()),
      h('h1', { class: 'title1', text: L('Je n’arrive pas à lire ton budget', 'I can’t read your budget') }),
      h('p', { class: 'lead-sm', text: L('Le stockage de cet appareil ne répond pas. Rien n’a été effacé. Ferme Nkap, rouvre-le, et vérifie qu’il reste de la place.', 'This device’s storage isn’t responding. Nothing was erased. Close Nkap, open it again, and check that there is space left.') })),
    h('div', { class: 'screen-footer' },
      h('button', { class: 'btn btn-primary', type: 'button', onclick: () => location.reload() }, L('Réessayer', 'Try again')))));
}

export function showLost() {
  mount(screen(
    h('div', { class: 'screen-head center' },
      h('div', { class: 'brand-mark small' }, logo()),
      h('h1', { class: 'title1', text: L('Ce budget ne s’ouvre plus', 'This budget can’t be opened anymore') }),
      h('p', { class: 'lead-sm', text: L('Il n’était pas protégé par un mot de passe, et la clé de cet appareil a été effacée (données du navigateur supprimées). Il ne peut plus être déchiffré.', 'It wasn’t protected by a password, and this device’s key was erased (browser data cleared). It can no longer be decrypted.') })),
    h('div', { class: 'screen-footer' },
      h('button', { class: 'btn btn-primary', type: 'button', onclick: async () => { await vault.wipeDevice(); nav.restart(); } }, L('Recommencer', 'Start over')),
      h('button', { class: 'btn btn-plain', type: 'button', onclick: openExisting }, L('Ouvrir une sauvegarde', 'Open a backup')))));
}

/* ---------- Déverrouillage ---------- */

export function showLock() {
  const pw = passwordField('pw', L('Mot de passe', 'Password'), 'current-password');
  const remember = rememberToggle(true);
  const error = h('p', { class: 'form-error', role: 'alert' });
  const submit = h('button', { class: 'btn btn-primary', type: 'submit' }, L('Déverrouiller', 'Unlock'));
  const fromElsewhere = vault.hasPending();

  const form = h('form', {
    class: 'stack-lg',
    novalidate: true,
    onsubmit: async (e) => {
      e.preventDefault();
      error.textContent = '';
      const restore = busy(submit, L('Déverrouillage…', 'Unlocking…'));
      try {
        await vault.unlock(pw.input.value, remember.input.checked);
        nav.restart();
      } catch (err) {
        restore();
        error.textContent = err.message;
        pw.input.select();
      }
    },
  },
  usernameHint(), pw.el, remember.el, error, submit,
  h('button', { class: 'btn btn-plain', type: 'button', onclick: showRecover }, L('Mot de passe oublié ?', 'Forgot your password?')));

  mount(screen(
    h('div', { class: 'screen-head center' },
      h('div', { class: 'brand-mark small' }, logo()),
      h('h1', { class: 'title1', text: fromElsewhere ? L('Ouvre ton coffre', 'Open your vault') : L('Bon retour.', 'Welcome back.') }),
      h('p', { class: 'lead-sm', text: L('Entre ton mot de passe pour ouvrir ton budget.', 'Enter your password to open your budget.') })),
    form));
  pw.input.focus();
}

function showRecover() {
  const keyInput = h('input', { id: 'rk', class: 'input mono', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'XXXX-XXXX-…' });
  const pw = passwordField('pw', L('Nouveau mot de passe', 'New password'), 'new-password');
  const pw2 = passwordField('pw2', L('Confirmation', 'Confirm'), 'new-password');
  const error = h('p', { class: 'form-error', role: 'alert' });
  const submit = h('button', { class: 'btn btn-primary', type: 'submit' }, L('Retrouver mon budget', 'Recover my budget'));

  const form = h('form', {
    class: 'stack-lg',
    novalidate: true,
    onsubmit: async (e) => {
      e.preventDefault();
      if (pw.input.value.length < 8) return void (error.textContent = L('Au moins 8 caractères pour le nouveau mot de passe.', 'At least 8 characters for the new password.'));
      if (pw.input.value !== pw2.input.value) return void (error.textContent = L('Les deux mots de passe ne correspondent pas.', 'The two passwords don’t match.'));
      error.textContent = '';
      const restore = busy(submit, L('Vérification…', 'Checking…'));
      try {
        await vault.recover(keyInput.value, pw.input.value, true);
        toast(L('Nouveau mot de passe enregistré.', 'New password saved.'));
        nav.restart();
      } catch (err) {
        restore();
        error.textContent = err.message;
      }
    },
  },
  h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'rk', text: L('Clé de secours', 'Recovery key') }), keyInput),
  usernameHint(), pw.el, pw2.el, error, submit);

  mount(screen(
    h('button', { class: 'back', type: 'button', onclick: showLock }, icon('chevronLeft'), L('Retour', 'Back')),
    h('div', { class: 'screen-head' },
      h('h1', { class: 'title1', text: L('Mot de passe oublié', 'Forgot password') }),
      h('p', { class: 'lead-sm', text: L('Entre ta clé de secours, puis choisis un nouveau mot de passe.', 'Enter your recovery key, then choose a new password.') })),
    form));
  keyInput.focus();
}
