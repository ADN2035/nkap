/* Pots : ce que contient chacun des 6 pots, les objectifs qu'ils financent, les réserves annuelles.
   On peut ajuster la répartition et déplacer de l'argent d'un pot à l'autre. */

import { L } from '../lib/i18n.js';
import { h, icon, toast } from '../lib/dom.js';
import { money, money0, monthYear, dayMonth } from '../lib/format.js';
import * as vault from '../data/vault.js';
import { JARS, jarName } from '../data/model.js';
import { makeTransfer, addTx } from '../data/ledger.js';
import { snapshot, goalStatus } from '../logic/budget.js';
import { pageHeader } from './common.js';
import { openEditor } from './editors.js';
import { formSheet } from './forms.js';
import { openJarSheet } from './jars.js';

const GOAL_JARS = ['securite', 'liberte'];

export function potsView() {
  const s = vault.getState();
  const snap = snapshot(s);
  const status = goalStatus(s, snap);
  const split = JARS.map((j) => snap.jars[j.id].pct).join(' · ');

  return h('div', { class: 'view' },
    pageHeader(L('Pots', 'Jars'), {
      action: h('button', { class: 'pill-button', type: 'button', onclick: openJarSheet }, L('Ajuster', 'Adjust')),
      subtitle: L(`Chaque revenu est réparti : ${split} %.`, `Every income is split: ${split}%.`),
    }),
    snap.empty && h('article', { class: 'card empty-card' },
      h('p', { class: 'empty-title', text: L('Tes pots se remplissent à chaque revenu.', 'Your jars fill up with every income.') }),
      h('p', { class: 'empty-text', text: L(`Note ce qui entre depuis Aujourd’hui, par exemple « Reçu ${money(1500)} de salaire » : je le répartis tout de suite.`, `Note what comes in from Today, for example “Got paid ${money(1500)}”: I split it right away.`) })),
    h('div', { class: 'stack' }, JARS.map((j) => jarCard(s, snap, status, j))),
    h('div', { class: 'stack pots-actions' },
      h('button', { class: 'btn btn-tinted', type: 'button', onclick: () => moveMoney(snap) }, icon('move'), L('Déplacer de l’argent', 'Move money'))),
    snap.skipped > 0 && h('p', { class: 'group-foot center', text: L(`Depuis le ${dayMonth(snap.period.start)}, tu as renoncé à ${money(snap.skipped)}. C’est autant qui reste dans tes pots.`, `Since ${dayMonth(snap.period.start)}, you’ve passed on ${money(snap.skipped)}. That much stays in your jars.`) }));
}

function jarCard(s, snap, status, j) {
  const jar = snap.jars[j.id];
  const goals = s.goals.filter((g) => (g.jar || 'liberte') === j.id);
  const annual = s.annual.filter((a) => (a.jar || 'plaisir') === j.id);
  const details = [
    jar.pending > 0 && L(`${money(jar.pending)} de charges à venir`, `${money(jar.pending)} of upcoming charges`),
    jar.reserved > 0 && L(`${money(jar.reserved)} en réserve`, `${money(jar.reserved)} in reserve`),
    jar.in > 0 && L(`${money0(jar.in)} reçus depuis la paie`, `${money0(jar.in)} received since payday`),
    jar.out > 0 && L(`${money0(jar.out)} dépensés`, `${money0(jar.out)} spent`),
  ].filter(Boolean);

  return h('article', { class: 'card jar-card', style: { '--jar': j.color } },
    h('div', { class: 'jar-head' },
      h('span', { class: 'jar-swatch', 'aria-hidden': 'true' }),
      h('h2', { class: 'jar-name', text: j.label }),
      h('span', { class: 'jar-badge', text: L(`${jar.pct} %`, `${jar.pct}%`) })),
    h('p', { class: `jar-amount${jar.available < 0 ? ' is-negative' : ''}` }, money(jar.available),
      h('span', { class: 'jar-unit', text: jar.available === jar.balance ? '' : L(' disponibles', ' available') })),
    h('p', { class: 'jar-hint', text: details.length ? details.join(' · ') : j.hint }),

    goals.length > 0 && h('div', { class: 'jar-goals' }, goals.map((g) => goalRow(g, status[g.id]))),
    annual.length > 0 && h('div', { class: 'jar-reserves' },
      annual.map((a) => {
        const r = snap.reserves[a.id];
        return h('button', { class: 'reserve-row', type: 'button', onclick: () => openEditor('annual', a) },
          h('span', { text: a.name }),
          h('span', { class: 'reserve-value', text: `${money0(r.reserved)} / ${money0(a.amount)}` }));
      })),
    GOAL_JARS.includes(j.id) &&
      h('button', {
        class: 'link jar-add',
        type: 'button',
        onclick: () => openEditor('goals', null, j.id === 'securite' && !goals.length ? { name: L('Matelas de sécurité', 'Emergency fund'), jar: 'securite' } : { jar: j.id }),
      }, icon('plus', 'icon icon-xs'), j.id === 'securite' && !goals.length ? L('Créer mon matelas de sécurité', 'Create my emergency fund') : L('Ajouter un objectif', 'Add a goal')));
}

function goalRow(g, st) {
  const pct = Math.round((st?.progress || 0) * 100);
  const done = st && st.left === 0;
  const line = done
    ? L('Atteint. Bravo.', 'Reached. Well done.')
    : st?.late && st.neededMonthly
      ? L(`En retard : il faudrait ${money0(st.neededMonthly)} par mois`, `Behind: it would take ${money0(st.neededMonthly)} a month`)
      : st?.eta
        ? L(`Atteint en ${monthYear(st.eta)} à ce rythme`, `Reached in ${monthYear(st.eta)} at this pace`)
        : L('Se remplit avec tes prochains revenus', 'Fills up with your next income');
  return h('button', { class: `goal-row${done ? ' is-done' : ''}`, type: 'button', onclick: () => openEditor('goals', g) },
    h('div', { class: 'goal-row-head' },
      h('span', { class: 'goal-row-name', text: g.name }),
      h('span', { class: 'goal-row-pct', text: L(`${pct} %`, `${pct}%`) })),
    h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) },
      h('span', { class: 'progress-fill', style: { width: `${pct}%` } })),
    h('p', { class: 'goal-row-sub', text: L(`${money0(st?.saved || 0)} sur ${money0(g.target)} · ${line}`, `${money0(st?.saved || 0)} of ${money0(g.target)} · ${line}`) }));
}

/** Déplacer de l'argent d'un pot à l'autre (par exemple quand le matelas est plein). */
export function moveMoney(snap, preset = {}) {
  const options = JARS.map((j) => ({ value: j.id, label: `${j.label} (${money0(snap.jars[j.id].available)})` }));
  formSheet({
    title: L('Déplacer de l’argent', 'Move money'),
    intro: L('Les pots sont virtuels : rien ne bouge sur tes comptes.', 'Jars are virtual: nothing moves in your accounts.'),
    fields: [
      { key: 'amount', label: L('Montant', 'Amount'), type: 'money', required: true },
      { key: 'from', label: L('Depuis', 'From'), type: 'select', options },
      { key: 'to', label: L('Vers', 'To'), type: 'select', options },
    ],
    values: { from: preset.from || 'plaisir', to: preset.to || 'securite', amount: preset.amount ?? null },
    submitLabel: L('Déplacer', 'Move'),
    onSubmit: ({ amount, from, to }) => {
      if (from === to) return toast(L('Choisis deux pots différents.', 'Choose two different jars.'));
      vault.update((st) => addTx(st, makeTransfer(from, to, amount, L('Virement entre pots', 'Transfer between jars'))));
      toast(L(`${money(amount)} déplacés vers ${jarName(to)}.`, `${money(amount)} moved to ${jarName(to)}.`));
    },
  });
}
