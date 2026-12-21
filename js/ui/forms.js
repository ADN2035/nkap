/* Formulaires en feuille modale, décrits par une liste de champs.

   Types : text, money, select, date, day (1–31), month (1–12).
   Options d'un champ : key, label, type, required, allowZero, allowNegative, placeholder, hint, options. */

import { L } from '../lib/i18n.js';
import { h, openSheet } from '../lib/dom.js';
import { parseMoney, monthName, capitalize, dayOrdinal } from '../lib/format.js';
import { isEnglish } from '../lib/i18n.js';

function control(field, value) {
  const id = `f-${field.key}`;
  switch (field.type) {
    case 'money':
      return h('input', {
        id,
        class: 'input',
        type: 'text',
        inputmode: 'decimal',
        autocomplete: 'off',
        placeholder: field.placeholder || '0',
        value: value === null || value === undefined ? '' : isEnglish() ? String(value) : String(value).replace('.', ','),
      });
    case 'select':
      return h('select', { id, class: 'input', value: value ?? field.options[0]?.value ?? '' },
        field.options.map((o) => h('option', { value: o.value, text: o.label })));
    case 'day':
      return h('select', { id, class: 'input', value: value ? String(value) : '' },
        h('option', { value: '', text: L('Non précisé', 'Not set') }),
        Array.from({ length: 31 }, (_, i) => h('option', { value: String(i + 1), text: L(`Le ${i + 1}`, `The ${dayOrdinal(i + 1)}`) })));
    case 'month':
      return h('select', { id, class: 'input', value: value ? String(value) : '' },
        h('option', { value: '', text: L('Non précisé', 'Not set') }),
        Array.from({ length: 12 }, (_, i) => h('option', { value: String(i + 1), text: capitalize(monthName(i + 1)) })));
    case 'date':
      return h('input', { id, class: 'input', type: 'date', value: value || '' });
    default:
      return h('input', { id, class: 'input', type: 'text', autocomplete: 'off', placeholder: field.placeholder || '', value: value || '' });
  }
}

function read(field, el) {
  const raw = el.value.trim();
  if (field.type === 'money') return parseMoney(raw);
  if (field.type === 'day' || field.type === 'month') return raw ? Number(raw) : null;
  if (field.type === 'date') return raw || null;
  return raw;
}

function check(field, v) {
  if (field.type === 'money') {
    if (Number.isNaN(v)) return L(`${field.label} : montant invalide.`, `${field.label}: invalid amount.`);
    if (v === null) return field.required ? L(`${field.label} : à renseigner.`, `${field.label}: required.`) : null;
    if (v < 0 && !field.allowNegative) return L(`${field.label} : le montant doit être positif.`, `${field.label}: the amount must be positive.`);
    if (v === 0 && field.required && !field.allowZero) return L(`${field.label} : le montant doit être supérieur à 0.`, `${field.label}: the amount must be more than 0.`);
    return null;
  }
  if (field.required && (v === '' || v === null)) return L(`${field.label} : à renseigner.`, `${field.label}: required.`);
  return null;
}

export function formSheet({ title, intro, fields, values = {}, submitLabel = L('Enregistrer', 'Save'), onSubmit, onDelete, deleteLabel = L('Supprimer', 'Delete') }) {
  openSheet((close) => {
    const controls = {};
    const error = h('p', { class: 'form-error', role: 'alert' });
    const rows = fields.map((f) => {
      const el = control(f, values[f.key]);
      controls[f.key] = el;
      return h('div', { class: 'field' },
        h('label', { class: 'field-label', for: el.id, text: f.label }),
        el,
        f.hint && h('p', { class: 'field-hint', text: f.hint }));
    });

    const form = h('form', {
      class: 'sheet-form',
      novalidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        const out = {};
        for (const f of fields) {
          const v = read(f, controls[f.key]);
          const problem = check(f, v);
          if (problem) {
            error.textContent = problem;
            controls[f.key].focus();
            return;
          }
          out[f.key] = v;
        }
        onSubmit(out);
        close();
      },
    },
    rows,
    error,
    h('div', { class: 'stack' },
      h('button', { class: 'btn btn-primary', type: 'submit' }, submitLabel),
      onDelete && h('button', { class: 'btn btn-destructive-plain', type: 'button', onclick: () => { onDelete(); close(); } }, deleteLabel),
      h('button', { class: 'btn btn-plain', type: 'button', onclick: close }, L('Annuler', 'Cancel'))));

    requestAnimationFrame(() => {
      const first = form.querySelector('input:not([type=date])');
      if (first && !first.value && window.matchMedia('(pointer: fine)').matches) first.focus();
    });

    return h('div', { class: 'sheet-body' },
      h('h2', { class: 'sheet-title', text: title }),
      intro && h('p', { class: 'sheet-text', text: intro }),
      form);
  });
}
