/* Coque de l'application : barre d'onglets, pile de vues, rafraîchissement quand le coffre change. */

import { h, mount, icon } from '../lib/dom.js';
import { backButton } from '../lib/back.js';
import * as vault from '../data/vault.js';
import { nav } from './nav.js';
import { L } from '../lib/i18n.js';
import { todayView } from './today.js';
import { historyView } from './history.js';
import { potsView } from './pots.js';
import { settingsView } from './settings.js';

const TABS = [
  { id: 'today', label: () => L('Aujourd’hui', 'Today'), icon: 'today', view: todayView },
  { id: 'history', label: () => L('Historique', 'History'), icon: 'history', view: historyView },
  { id: 'pots', label: () => L('Pots', 'Jars'), icon: 'jars', view: potsView },
  { id: 'settings', label: () => L('Réglages', 'Settings'), icon: 'settings', view: settingsView },
];

let tab = 'today';
let stack = [];
let current = null;
let content = null;
let bar = null;
let subscribed = false;
let syncBack = null;

const asView = (v) => (v instanceof Node ? { el: v } : v);

function render(resetScroll) {
  const factory = stack.at(-1) || TABS.find((t) => t.id === tab).view;
  const y = window.scrollY;
  current = asView(factory());
  content.replaceChildren(current.el);
  for (const b of bar.children) {
    const active = b.dataset.tab === tab;
    b.classList.toggle('active', active);
    if (active) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  window.scrollTo(0, resetScroll ? 0 : y);
}

function go(id) {
  tab = id;
  stack = [];
  render(true);
  syncBack?.();
}

/** Remonte d'un écran : la vue ouverte, puis l'onglet Aujourd'hui. */
function up() {
  if (stack.length) stack.pop();
  else tab = 'today';
  if (vault.getState() && content?.isConnected) render(true);
}

export function showApp() {
  content = h('main', { class: 'content' });
  bar = h('nav', { class: 'tabbar', 'aria-label': L('Navigation principale', 'Main navigation') },
    TABS.map((t) => h('button', { class: 'tab', type: 'button', dataset: { tab: t.id }, onclick: () => go(t.id) }, icon(t.icon), h('span', { text: t.label() }))));
  mount(h('div', { class: 'shell' }, content, bar));

  nav.register({
    go,
    push: (factory) => { stack.push(factory); render(true); syncBack(); },
    back: () => { stack.pop(); render(true); syncBack(); },
  });

  if (!subscribed) {
    subscribed = true;
    syncBack = backButton({ depth: () => stack.length + (tab === 'today' ? 0 : 1), pop: up });
    vault.onChange(() => {
      if (!vault.getState() || !content?.isConnected) return;
      if (current?.refresh) current.refresh();
      else render(false);
    });
  }
  go('today');
}
