/* Les pourcentages des 6 pots : modèles tout faits, ajustement fin, monnaie.
   Utilisé au tout premier écran et dans les réglages. */

import { L } from '../lib/i18n.js';
import { h, icon, openSheet, toast } from '../lib/dom.js';
import { currencySymbol, setCurrency } from '../lib/format.js';
import * as vault from '../data/vault.js';
import { JARS, JAR_PRESETS, CURRENCIES } from '../data/model.js';
import { pctTotal } from '../logic/budget.js';

const samePcts = (a, b) => JARS.every((j) => (Number(a[j.id]) || 0) === (Number(b[j.id]) || 0));

/** Éditeur des pourcentages. `pcts` est modifié sur place ; `onChange` est appelé à chaque changement. */
export function jarEditor(pcts, { onChange, startOpen = false } = {}) {
  let open = startOpen;
  const wrap = h('div', { class: 'jar-editor' });

  function set(id, value) {
    pcts[id] = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
    render();
    onChange?.(pcts);
  }

  function render() {
    const total = pctTotal(pcts);
    const presets = h('div', { class: 'chips wrap preset-chips', role: 'group', 'aria-label': L('Modèles', 'Presets') },
      JAR_PRESETS.map((p) =>
        h('button', {
          class: `chip${samePcts(p.pcts, pcts) ? ' active' : ''}`,
          type: 'button',
          title: p.text,
          onclick: () => {
            Object.assign(pcts, p.pcts);
            render();
            onChange?.(pcts);
          },
        }, p.label)));

    const rows = h('div', { class: 'group jar-rows' },
      JARS.map((j) => {
        const value = h('input', {
          class: 'pct-input',
          type: 'text',
          inputmode: 'numeric',
          'aria-label': L(`Pourcentage ${j.label}`, `${j.label} percentage`),
          value: String(pcts[j.id] || 0),
          onchange: (e) => set(j.id, e.target.value),
        });
        return h('div', { class: 'row jar-row' },
          h('span', { class: 'jar-swatch', style: { background: j.color }, 'aria-hidden': 'true' }),
          h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: j.label }), h('span', { class: 'row-sub', text: j.hint })),
          open
            ? h('span', { class: 'stepper' },
                h('button', { class: 'step', type: 'button', 'aria-label': L(`Moins pour ${j.label}`, `Less for ${j.label}`), onclick: () => set(j.id, (pcts[j.id] || 0) - 1) }, '−'),
                value, h('span', { class: 'pct-sign', text: '%' }),
                h('button', { class: 'step', type: 'button', 'aria-label': L(`Plus pour ${j.label}`, `More for ${j.label}`), onclick: () => set(j.id, (pcts[j.id] || 0) + 1) }, '+'))
            : h('span', { class: 'jar-pct', text: L(`${pcts[j.id] || 0} %`, `${pcts[j.id] || 0}%`) }));
      }));

    const totalLine = h('p', { class: `jar-total${total === 100 ? '' : ' is-off'}`, role: 'status' },
      total === 100 ? L('Total : 100 %', 'Total: 100%') : L(`Total : ${total} % · ${total < 100 ? `il manque ${100 - total} %` : `${total - 100} % de trop`}`, `Total: ${total}% · ${total < 100 ? `${100 - total}% missing` : `${total - 100}% too much`}`));

    wrap.replaceChildren(
      presets,
      rows,
      open
        ? totalLine
        : h('button', { class: 'btn btn-plain btn-inline', type: 'button', onclick: () => { open = true; render(); } }, L('Ajuster les pourcentages', 'Adjust the percentages')));
  }
  render();
  return wrap;
}

/** Ligne « Monnaie : $ · Changer ». */
export function currencyLine(current, onPick) {
  const label = () => {
    const c = CURRENCIES.find((x) => x.code === current);
    return `${c ? c.label : current} (${currencySymbol(current)})`;
  };
  const value = h('span', { class: 'currency-value', text: label() });
  return h('p', { class: 'currency-line' },
    L('Monnaie : ', 'Currency: '), value, ' · ',
    h('button', {
      class: 'link',
      type: 'button',
      onclick: () => currencyPicker(current, (code) => {
        current = code;
        value.textContent = label();
        onPick(code);
      }),
    }, L('Changer', 'Change')));
}

export function currencyPicker(current, onPick) {
  openSheet((close) =>
    h('div', { class: 'sheet-body' },
      h('h2', { class: 'sheet-title', text: L('Ta monnaie', 'Your currency') }),
      h('div', { class: 'group' },
        CURRENCIES.map((c) =>
          h('button', { class: 'row', type: 'button', onclick: () => { onPick(c.code); close(); } },
            h('span', { class: 'row-main' }, h('span', { class: 'row-title', text: c.label })),
            h('span', { class: 'row-value', text: currencySymbol(c.code) }),
            c.code === current && icon('check', 'icon row-check')))),
      h('button', { class: 'btn btn-plain', type: 'button', onclick: close }, L('Annuler', 'Cancel'))));
}

/** Réglages : modifier la répartition. Ne touche pas aux revenus déjà répartis. */
export function openJarSheet() {
  const s = vault.getState();
  const pcts = { ...s.settings.jars };
  openSheet((close) => {
    const save = h('button', { class: 'btn btn-primary', type: 'button' }, L('Enregistrer', 'Save'));
    const sync = () => (save.disabled = pctTotal(pcts) !== 100);
    save.addEventListener('click', () => {
      vault.update((st) => { st.settings.jars = { ...pcts }; });
      toast(L('Répartition enregistrée.', 'Split saved.'));
      close();
    });
    const body = h('div', { class: 'sheet-body' },
      h('h2', { class: 'sheet-title', text: L('Tes pots', 'Your jars') }),
      h('p', { class: 'sheet-text', text: L('S’applique aux prochains revenus. Ceux déjà notés gardent leur répartition.', 'Applies to future income. Income already noted keeps its split.') }),
      jarEditor(pcts, { onChange: sync, startOpen: true }),
      h('div', { class: 'stack' }, save, h('button', { class: 'btn btn-plain', type: 'button', onclick: close }, L('Annuler', 'Cancel'))));
    sync();
    return body;
  });
}

export function changeCurrency(code) {
  setCurrency(code);
  vault.update((st) => { st.settings.currency = code; });
}

