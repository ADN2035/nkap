/* Historique : recherche, filtre par catégorie, répartition depuis la paie. */

import { L } from '../lib/i18n.js';
import { h } from '../lib/dom.js';
import { money, money0, dayMonth, dayLabel, normalize } from '../lib/format.js';
import * as vault from '../data/vault.js';
import { CATEGORIES, INCOME_CATEGORY, getCategory } from '../data/model.js';
import { snapshot } from '../logic/budget.js';
import { pageHeader, txRow, dot, sectionLabel } from './common.js';

let query = '';
let filter = '';

export function historyView() {
  const s = vault.getState();
  const snap = snapshot(s);
  const list = h('div', { class: 'history-list' });

  const chips = h('div', { class: 'chips scroll-x', role: 'group', 'aria-label': L('Filtrer par catégorie', 'Filter by category') });
  function renderChips() {
    chips.replaceChildren(
      ...[{ id: '', label: L('Tout', 'All') }, ...CATEGORIES, INCOME_CATEGORY].map((c) =>
        h('button', {
          class: `chip${filter === c.id ? ' active' : ''}`,
          type: 'button',
          'aria-pressed': String(filter === c.id),
          onclick: () => {
            filter = c.id;
            renderChips();
            renderList();
          },
        }, c.id && dot(c.color), c.label)));
  }

  function renderList() {
    const q = normalize(query);
    const items = s.transactions
      .filter((t) => (!filter || t.category === filter) && (!q || normalize(t.description).includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    if (!items.length) {
      list.replaceChildren(h('p', { class: 'empty', text: s.transactions.length ? L('Aucun résultat.', 'No results.') : L('Rien pour le moment. Note ta première dépense depuis « Aujourd’hui ».', 'Nothing yet. Note your first expense from “Today”.') }));
      return;
    }
    const groups = new Map();
    for (const t of items) {
      if (!groups.has(t.date)) groups.set(t.date, []);
      groups.get(t.date).push(t);
    }
    list.replaceChildren(
      ...[...groups].map(([date, txs]) =>
        h('section', { class: 'day-group' }, sectionLabel(dayLabel(date)), h('div', { class: 'group' }, txs.map((t) => txRow(t, s))))));
  }

  const search = h('input', {
    class: 'input search',
    type: 'search',
    placeholder: L('Rechercher', 'Search'),
    'aria-label': L('Rechercher dans l’historique', 'Search history'),
    value: query,
    oninput: (e) => {
      query = e.target.value;
      renderList();
    },
  });

  renderChips();
  renderList();
  return h('div', { class: 'view' }, pageHeader(L('Historique', 'History')), breakdown(snap), search, chips, list);
}

function breakdown(snap) {
  const parts = Object.entries(snap.byCategory)
    .map(([id, total]) => ({ ...getCategory(id), total }))
    .sort((a, b) => b.total - a.total);
  if (!parts.length) return null;
  const top = parts.slice(0, 4);
  return h('section', { class: 'card breakdown' },
    h('p', { class: 'breakdown-label', text: L(`Depuis le ${dayMonth(snap.period.start)}`, `Since ${dayMonth(snap.period.start)}`) }),
    h('p', { class: 'breakdown-value' }, money0(snap.spent), h('span', { class: 'breakdown-unit', text: L(' dépensés', ' spent') })),
    h('div', { class: 'stack-bar', role: 'img', 'aria-label': parts.map((p) => `${p.label} ${money(p.total)}`).join(', ') },
      parts.map((p) => h('span', { style: { flexGrow: String(p.total), background: p.color } }))),
    h('ul', { class: 'legend' },
      top.map((p) => h('li', {}, dot(p.color), h('span', { class: 'legend-label', text: p.label }), h('span', { class: 'legend-value', text: money(p.total) })))));
}
