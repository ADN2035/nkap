/* Éditeurs de listes (comptes, charges, dépenses annuelles, objectifs) et du revenu régulier.
   Tout est facultatif : on les remplit quand on veut, depuis Pots ou Réglages. */

import { L, isEnglish } from '../lib/i18n.js';
import { h, icon } from '../lib/dom.js';
import { money, money0, normalize, todayISO, monthName, capitalize, parseMoney, currencySymbol, dayOrdinal } from '../lib/format.js';
import * as vault from '../data/vault.js';
import { uid, suggestions, ACCOUNT_KINDS, accountKindLabel, JARS, jarName } from '../data/model.js';
import { monthlyCharges, monthlyReserves, chargeJar, snapshot, goalStatus } from '../logic/budget.js';
import { postDueCharges } from '../data/ledger.js';
import { guessCategory } from '../logic/parser.js';
import { formSheet } from './forms.js';

const accountOptions = (s) => [{ value: '', label: L('Compte principal', 'Main account') }, ...s.accounts.map((a) => ({ value: a.id, label: a.name }))];
const jarOptions = (ids) => JARS.filter((j) => !ids || ids.includes(j.id)).map((j) => ({ value: j.id, label: j.label }));

export const EDITORS = {
  accounts: {
    newTitle: L('Nouveau compte', 'New account'),
    editTitle: L('Compte', 'Account'),
    addLabel: L('Ajouter un compte', 'Add an account'),
    empty: L('Aucun compte pour le moment.', 'No accounts yet.'),
    items: (s) => s.accounts,
    row: (a) => ({ title: a.name, sub: accountKindLabel(a.kind), value: money(a.balance || 0) }),
    fields: () => [
      { key: 'name', label: L('Nom', 'Name'), type: 'text', required: true, placeholder: L('Compte chèques', 'Chequing') },
      { key: 'kind', label: L('Type', 'Type'), type: 'select', options: ACCOUNT_KINDS.map((k) => ({ value: k.id, label: k.label })) },
      { key: 'balance', label: L('Solde actuel', 'Current balance'), type: 'money', allowZero: true, allowNegative: true, hint: L('Juste le montant. Jamais de numéro de compte.', 'Just the amount. Never an account number.') },
    ],
    defaults: (s) => ({ kind: s.accounts.length ? 'epargne' : 'courant' }),
    save: (s, v, item) => {
      const balance = v.balance ?? 0;
      if (item) {
        if (balance !== item.balance) item.balanceDate = todayISO();
        Object.assign(item, v, { balance });
      } else s.accounts.push({ id: uid(), ...v, balance, balanceDate: todayISO() });
    },
    remove: (s, id) => { s.accounts = s.accounts.filter((a) => a.id !== id); },
  },

  charges: {
    newTitle: L('Nouvelle charge', 'New charge'),
    editTitle: L('Charge fixe', 'Fixed charge'),
    addLabel: L('Ajouter une charge', 'Add a charge'),
    empty: L('Aucune charge fixe.', 'No fixed charges.'),
    items: (s) => s.charges,
    row: (c) => ({ title: c.name, sub: L(`Le ${dayOrdinal(c.day || 1)} du mois · ${jarName(chargeJar(c))}`, `On the ${dayOrdinal(c.day || 1)} · ${jarName(chargeJar(c))}`), value: money(c.amount) }),
    fields: (s) => [
      { key: 'name', label: L('Nom', 'Name'), type: 'text', required: true },
      { key: 'amount', label: L('Montant par mois', 'Amount per month'), type: 'money', required: true },
      { key: 'day', label: L('Jour du prélèvement', 'Day it goes out'), type: 'day', required: true, hint: L('Je la compte toute seule ce jour-là, et je te préviens la veille.', 'I count it on that day by myself, and remind you the day before.') },
      s.accounts.length > 1 ? { key: 'accountId', label: L('Compte prélevé', 'Account charged'), type: 'select', options: accountOptions(s) } : null,
    ].filter(Boolean),
    defaults: () => ({ day: 1 }),
    save: (s, v, item) => {
      const value = { ...v, day: v.day || 1, accountId: v.accountId || null };
      if (!item || normalize(item.name) !== normalize(v.name)) {
        const guess = guessCategory(normalize(v.name), s.learned);
        value.category = guess === 'autres' ? 'logement' : guess;
      }
      if (item) Object.assign(item, value);
      else s.charges.push({ id: uid(), ...value, since: todayISO() });
      postDueCharges(s); // une charge qui passe aujourd'hui se voit tout de suite, pas à la prochaine ouverture
    },
    remove: (s, id) => { s.charges = s.charges.filter((c) => c.id !== id); },
    footer: (s) => s.charges.length > 0 && h('p', { class: 'editor-total', text: L(`Total : ${money(monthlyCharges(s))} par mois`, `Total: ${money(monthlyCharges(s))} a month`) }),
  },

  annual: {
    newTitle: L('Dépense annuelle', 'Yearly expense'),
    editTitle: L('Dépense annuelle', 'Yearly expense'),
    addLabel: L('Ajouter une dépense annuelle', 'Add a yearly expense'),
    empty: L('Rien de prévu pour le moment.', 'Nothing planned yet.'),
    items: (s) => s.annual,
    row: (a) => ({ title: a.name, sub: L(`${a.month ? `En ${monthName(a.month)} · ` : ''}${money(a.amount / 12)} par mois · ${jarName(a.jar || 'plaisir')}`, `${a.month ? `In ${capitalize(monthName(a.month))} · ` : ''}${money(a.amount / 12)} a month · ${jarName(a.jar || 'plaisir')}`), value: money(a.amount) }),
    fields: () => [
      { key: 'name', label: L('Nom', 'Name'), type: 'text', required: true },
      { key: 'amount', label: L('Budget pour l’année', 'Budget for the year'), type: 'money', required: true },
      { key: 'month', label: L('Mois', 'Month'), type: 'month' },
      { key: 'jar', label: L('Pris sur le pot', 'Taken from the jar'), type: 'select', options: jarOptions(['plaisir', 'necessites', 'education', 'dons']) },
    ],
    defaults: () => ({ jar: 'plaisir' }),
    save: (s, v, item) => {
      if (item) Object.assign(item, v);
      else s.annual.push({ id: uid(), ...v });
    },
    remove: (s, id) => { s.annual = s.annual.filter((a) => a.id !== id); },
    footer: (s) => s.annual.length > 0 && h('p', { class: 'editor-total', text: L(`Mis de côté dans tes pots : ${money(monthlyReserves(s))} par mois`, `Set aside in your jars: ${money(monthlyReserves(s))} a month`) }),
  },

  goals: {
    newTitle: L('Nouvel objectif', 'New goal'),
    editTitle: L('Objectif', 'Goal'),
    addLabel: L('Ajouter un objectif', 'Add a goal'),
    empty: L('Aucun objectif pour le moment.', 'No goals yet.'),
    items: (s) => s.goals,
    row: (g, s) => {
      const st = goalStatus(s, snapshot(s))[g.id];
      return { title: g.name, sub: L(`${Math.round((st?.progress || 0) * 100)} % · ${jarName(g.jar || 'liberte')}`, `${Math.round((st?.progress || 0) * 100)}% · ${jarName(g.jar || 'liberte')}`), value: money0(g.target) };
    },
    fields: () => [
      { key: 'name', label: L('Nom', 'Name'), type: 'text', required: true },
      { key: 'target', label: L('Montant visé', 'Target amount'), type: 'money', required: true },
      { key: 'jar', label: L('Financé par le pot', 'Funded by the jar'), type: 'select', options: jarOptions() },
      { key: 'saved', label: L('Déjà mis de côté ailleurs', 'Already saved elsewhere'), type: 'money', allowZero: true, hint: L('Ce que tu as déjà, hors de l’application (un livret, un CELI…).', 'What you already have outside the app (a savings account, a TFSA…).') },
      { key: 'deadline', label: L('Pour quand ?', 'By when?'), type: 'date' },
    ],
    defaults: (s, preset) => {
      const name = normalize(preset?.name || '');
      if (name.startsWith('matelas') || name.startsWith('emergency')) {
        // Trois mois de nécessités : la réserve qui évite d'être pris de court.
        const snap = snapshot(s);
        const needs = Math.max(monthlyCharges(s), snap.jars.necessites.monthly);
        return { jar: 'securite', saved: 0, target: needs > 0 ? Math.ceil((needs * 3) / 100) * 100 : null };
      }
      return { jar: preset?.jar || 'liberte', saved: 0 };
    },
    save: (s, v, item) => {
      const value = { ...v, saved: v.saved ?? 0 };
      if (item) Object.assign(item, value);
      else s.goals.push({ id: uid(), ...value });
    },
    remove: (s, id) => { s.goals = s.goals.filter((g) => g.id !== id); },
  },
};

export function openEditor(kind, item, preset) {
  const cfg = EDITORS[kind];
  const s = vault.getState();
  formSheet({
    title: item ? cfg.editTitle : cfg.newTitle,
    fields: cfg.fields(s),
    values: item || { ...(cfg.defaults?.(s, preset) || {}), ...(preset || {}) },
    onSubmit: (v) =>
      vault.update((st) => cfg.save(st, v, item ? cfg.items(st).find((x) => x.id === item.id) : null)),
    onDelete: item ? () => vault.update((st) => cfg.remove(st, item.id)) : null,
  });
}

/** Liste éditable qui se met à jour toute seule quand le coffre change. */
export function listEditor(kind) {
  const cfg = EDITORS[kind];
  const wrap = h('div', { class: 'editor' });

  function render() {
    const s = vault.getState();
    if (!s) return;
    const items = cfg.items(s);
    const taken = new Set(items.map((i) => normalize(i.name)));
    const proposed = suggestions(kind, s.settings.currency).filter((x) => !taken.has(normalize(x.name)));
    const parts = [
      items.length
        ? h('div', { class: 'group' },
            items.map((item) => {
              const r = cfg.row(item, s);
              return h('button', { class: 'row', type: 'button', onclick: () => openEditor(kind, item) },
                h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: r.title }), r.sub && h('span', { class: 'row-sub', text: r.sub })),
                h('span', { class: 'row-value', text: r.value }),
                icon('chevronRight', 'icon chevron'));
            }))
        : h('p', { class: 'editor-empty', text: cfg.empty }),
      cfg.footer?.(s),
      h('button', { class: 'btn btn-tinted btn-add', type: 'button', onclick: () => openEditor(kind, null) }, icon('plus'), cfg.addLabel),
      proposed.length > 0 &&
        h('div', { class: 'suggestions' },
          h('p', { class: 'suggestions-label', text: L('Suggestions', 'Suggestions') }),
          h('div', { class: 'chips wrap' },
            proposed.map((x) =>
              h('button', { class: 'chip', type: 'button', onclick: () => openEditor(kind, null, x) }, icon('plus', 'icon icon-xs'), x.name)))),
    ];
    wrap.replaceChildren(...parts.filter((p) => p instanceof Node)); // replaceChildren écrirait « undefined »
  }

  const unsubscribe = vault.onChange(() => {
    if (!wrap.isConnected) {
      unsubscribe();
      return;
    }
    render();
  });
  render();
  return wrap;
}

/** Revenu régulier et jour de paie, enregistrés à chaque modification. */
export function incomeEditor() {
  const s = vault.getState();
  const amount = h('input', {
    id: 'income-fixed',
    class: 'input input-large',
    type: 'text',
    inputmode: 'decimal',
    autocomplete: 'off',
    placeholder: '0',
    value: s.income.fixed ? (isEnglish() ? String(s.income.fixed) : String(s.income.fixed).replace('.', ',')) : '',
  });
  const error = h('p', { class: 'form-error', role: 'alert' });
  const payday = h('select', { id: 'income-payday', class: 'input', value: String(s.settings.payday || 1) },
    Array.from({ length: 31 }, (_, i) => h('option', { value: String(i + 1), text: L(`Le ${dayOrdinal(i + 1)} du mois`, `The ${dayOrdinal(i + 1)} of the month`) })));

  amount.addEventListener('change', () => {
    const v = parseMoney(amount.value);
    if (Number.isNaN(v) || (v !== null && v < 0)) {
      error.textContent = L('Montant invalide.', 'Invalid amount.');
      return;
    }
    error.textContent = '';
    vault.update((st) => { st.income.fixed = v ?? 0; });
  });
  payday.addEventListener('change', () => vault.update((st) => { st.settings.payday = Number(payday.value); }));

  return h('div', { class: 'income-editor' },
    h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'income-fixed', text: L('Revenu régulier net, par mois (facultatif)', 'Regular net income, per month (optional)') }),
      h('div', { class: 'input-suffix' }, amount, h('span', { text: currencySymbol() }))),
    error,
    h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'income-payday', text: L('Jour de paie', 'Payday') }), payday),
    h('p', { class: 'field-hint', text: L(`Le jour de paie, je te demande si elle est arrivée, puis je la répartis. Ton mois va de ce jour à la veille de la paie suivante. Les autres revenus se notent quand ils arrivent : « Reçu ${money(300)} de tutorat ».`, `On payday, I ask whether it has arrived, then I split it. Your month runs from that day to the day before the next payday. Other income is noted when it comes in: “Got ${money(300)} from tutoring”.`) }));
}
