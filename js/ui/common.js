/* Composants partagés : en-têtes, lignes de transaction, choix de catégorie, édition d'une transaction. */

import { L } from '../lib/i18n.js';
import { h, icon, openSheet } from '../lib/dom.js';
import { money, signed } from '../lib/format.js';
import * as vault from '../data/vault.js';
import { CATEGORIES, INCOME_CATEGORY, JARS, getCategory, getJar, jarName } from '../data/model.js';
import { updateTx, removeTx, resplit } from '../data/ledger.js';
import { txJar } from '../logic/budget.js';
import { learnKey } from '../logic/parser.js';
import { formSheet } from './forms.js';
import { nav } from './nav.js';

export function pageHeader(title, { back, action, subtitle } = {}) {
  return h('header', { class: 'page-header' },
    back && h('button', { class: 'back', type: 'button', onclick: () => nav.back() }, icon('chevronLeft'), back),
    h('div', { class: 'page-title-row' }, h('h1', { class: 'large-title', text: title }), action),
    subtitle && h('p', { class: 'page-subtitle', text: subtitle }));
}

/** Une sous-page avec retour (réglages, listes). */
export function subView(title, intro, body, back = L('Réglages', 'Settings')) {
  return () => h('div', { class: 'view' }, pageHeader(title, { back }), intro && h('p', { class: 'page-intro', text: intro }), body());
}

export function sectionLabel(text) {
  return h('h2', { class: 'section-label', text });
}

export function dot(color, className = 'dot') {
  return h('span', { class: className, style: { background: color }, 'aria-hidden': 'true' });
}

export function txRow(tx, s) {
  if (tx.type === 'transfer') {
    return h('button', { class: 'row row-tx', type: 'button', onclick: () => editTransaction(tx.id) },
      h('span', { class: 'tx-dot tx-dot-move', 'aria-hidden': 'true' }, icon('move', 'icon icon-xs')),
      h('span', { class: 'row-main' },
        h('span', { class: 'row-title', text: tx.description || L('Virement entre pots', 'Transfer between jars') }),
        h('span', { class: 'row-sub', text: `${jarName(tx.from)} → ${jarName(tx.to)}` })),
      h('span', { class: 'row-value is-quiet', text: money(tx.amount) }));
  }
  const cat = getCategory(tx.category);
  const isIncome = tx.type === 'income';
  const account = s.accounts.length > 1 ? s.accounts.find((a) => a.id === tx.accountId)?.name : null;
  const where = isIncome
    ? (tx.splitMode && tx.splitMode !== 'pots' ? L(`tout en ${jarName(tx.splitMode)}`, `all in ${jarName(tx.splitMode)}`) : L('réparti dans tes pots', 'split into your jars'))
    : jarName(txJar(tx));
  const meta = [isIncome ? null : cat.label, where, account, tx.planned && (tx.auto ? L('compté le jour venu', 'counted on the day') : L('prévu', 'planned')), tx.provision && L('réserve', 'reserve')]
    .filter(Boolean).join(' · ');
  return h('button', { class: 'row row-tx', type: 'button', onclick: () => editTransaction(tx.id) },
    dot(cat.color, 'tx-dot'),
    h('span', { class: 'row-main' },
      h('span', { class: 'row-title', text: tx.description || cat.label }),
      h('span', { class: 'row-sub', text: meta })),
    h('span', { class: `row-value${isIncome ? ' is-income' : ''}`, text: isIncome ? signed(tx.amount) : money(tx.amount) }));
}

/** Change une catégorie et retient le choix pour les prochaines saisies. */
export function setCategory(txId, category) {
  vault.update((s) => {
    const tx = s.transactions.find((t) => t.id === txId);
    if (!tx) return;
    tx.category = category;
    const key = learnKey(tx.description);
    if (key) s.learned[key] = category;
  });
}

/** Choix d'une catégorie, rangées par pot : on voit d'où sort l'argent. */
export function categoryPicker(current, onPick) {
  openSheet((close) =>
    h('div', { class: 'sheet-body' },
      h('h2', { class: 'sheet-title', text: L('Catégorie', 'Category') }),
      JARS.map((j) => {
        const cats = CATEGORIES.filter((c) => c.jar === j.id);
        if (!cats.length) return null;
        return h('section', { class: 'picker-group' },
          h('p', { class: 'picker-label' }, dot(j.color), L(`Pot ${j.label}`, `${j.label} jar`)),
          h('div', { class: 'category-grid' },
            cats.map((c) =>
              h('button', {
                class: `category-option${c.id === current ? ' active' : ''}`,
                type: 'button',
                onclick: () => { onPick(c.id); close(); },
              }, dot(c.color), h('span', { text: c.label })))));
      }),
      h('button', { class: 'btn btn-plain', type: 'button', onclick: close }, L('Annuler', 'Cancel'))));
}

const jarSelect = (label, key) => ({ key, label, type: 'select', options: JARS.map((j) => ({ value: j.id, label: j.label })) });

export function editTransaction(txId) {
  const s = vault.getState();
  const tx = s.transactions.find((t) => t.id === txId);
  if (!tx) return;

  if (tx.type === 'transfer') {
    formSheet({
      title: L('Virement entre pots', 'Transfer between jars'),
      fields: [
        { key: 'amount', label: L('Montant', 'Amount'), type: 'money', required: true },
        jarSelect(L('Depuis', 'From'), 'from'),
        jarSelect(L('Vers', 'To'), 'to'),
        { key: 'date', label: L('Date', 'Date'), type: 'date', required: true },
      ],
      values: tx,
      onSubmit: (v) => vault.update((st) => updateTx(st, txId, v)),
      onDelete: () => vault.update((st) => removeTx(st, txId)),
    });
    return;
  }

  const isIncome = tx.type === 'income';
  const fields = [
    { key: 'description', label: L('Description', 'Description'), type: 'text' },
    { key: 'amount', label: L('Montant', 'Amount'), type: 'money', required: true },
    isIncome
      ? { key: 'splitMode', label: L('Répartition', 'Split'), type: 'select', options: [{ value: 'pots', label: L('Selon mes pots', 'By my jars') }, ...JARS.map((j) => ({ value: j.id, label: L(`Tout en ${j.label}`, `All in ${j.label}`) }))] }
      : { key: 'category', label: L('Catégorie', 'Category'), type: 'select', options: CATEGORIES.map((c) => ({ value: c.id, label: `${c.label} (${getJar(c.jar).short || getJar(c.jar).label})` })) },
    { key: 'date', label: L('Date', 'Date'), type: 'date', required: true },
    s.accounts.length
      ? { key: 'accountId', label: L('Compte', 'Account'), type: 'select', options: s.accounts.map((a) => ({ value: a.id, label: a.name })) }
      : null,
  ].filter(Boolean);

  formSheet({
    title: isIncome ? L('Revenu', 'Income') : L('Dépense', 'Expense'),
    fields,
    values: { ...tx, splitMode: tx.splitMode || 'pots' },
    onSubmit: (v) => {
      vault.update((st) => {
        if (!isIncome && v.category !== tx.category) {
          const key = learnKey(v.description || tx.description);
          if (key) st.learned[key] = v.category;
        }
        const { splitMode, ...rest } = v;
        updateTx(st, txId, { ...rest, category: isIncome ? INCOME_CATEGORY.id : v.category, ...(isIncome ? {} : { jar: undefined }) });
        const t = st.transactions.find((x) => x.id === txId);
        if (isIncome && t && splitMode !== (t.splitMode || 'pots')) resplit(st, t, splitMode);
      });
    },
    onDelete: () => vault.update((st) => removeTx(st, txId)),
  });
}
